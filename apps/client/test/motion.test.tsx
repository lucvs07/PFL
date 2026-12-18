// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { flyFrom, rememberPick, reducedMotion, takePick, useChangeFlash } from '../src/lib/motion';

const rect = (left: number, top: number) => ({ left, top }) as DOMRect;

function stubMatchMedia(reduce: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({ matches: reduce }) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  vi.useRealTimers();
  delete (window as { matchMedia?: unknown }).matchMedia;
  delete (Element.prototype as { animate?: unknown }).animate;
});

describe('reducedMotion', () => {
  it('lê prefers-reduced-motion', () => {
    stubMatchMedia(true);
    expect(reducedMotion()).toBe(true);
    stubMatchMedia(false);
    expect(reducedMotion()).toBe(false);
  });
});

describe('flyFrom', () => {
  it('anima do retângulo de origem até onde o elemento está (translate → none, em steps)', () => {
    const animate = vi.fn().mockReturnValue({});
    (Element.prototype as { animate?: unknown }).animate = animate;
    const el = document.createElement('div');
    expect(flyFrom(el, rect(200, 300))).not.toBeNull();
    const [frames, options] = animate.mock.calls[0];
    expect(frames).toEqual([{ transform: 'translate(200px, 300px)' }, { transform: 'none' }]);
    expect(options).toMatchObject({ duration: 240, easing: 'steps(4, end)' });
  });

  it('sem Element.animate (jsdom, navegador antigo) não faz nada e não quebra', () => {
    expect(flyFrom(document.createElement('div'), rect(200, 300))).toBeNull();
  });

  it('com movimento reduzido não anima', () => {
    const animate = vi.fn();
    (Element.prototype as { animate?: unknown }).animate = animate;
    stubMatchMedia(true);
    expect(flyFrom(document.createElement('div'), rect(200, 300))).toBeNull();
    expect(animate).not.toHaveBeenCalled();
  });

  it('se o elemento já está no lugar, não anima', () => {
    const animate = vi.fn();
    (Element.prototype as { animate?: unknown }).animate = animate;
    expect(flyFrom(document.createElement('div'), rect(0, 0))).toBeNull();
    expect(animate).not.toHaveBeenCalled();
  });
});

describe('carta escolhida (rememberPick / takePick)', () => {
  beforeEach(() => void takePick());

  it('é consumida uma vez', () => {
    rememberPick(rect(1, 2), 1000);
    expect(takePick(1500)).toEqual(rect(1, 2));
    expect(takePick(1500)).toBeNull();
  });

  it('expira depois de 60 s e some mesmo assim', () => {
    rememberPick(rect(1, 2), 1000);
    expect(takePick(1000 + 60_001)).toBeNull();
    expect(takePick(1000)).toBeNull();
  });

  it('sem retângulo guardado devolve null', () => {
    expect(takePick()).toBeNull();
  });
});

describe('useChangeFlash', () => {
  it('não pisca na montagem; pisca ao mudar e apaga depois de ms', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useChangeFlash(v, true, 600), { initialProps: { v: 0 } });
    expect(result.current).toBe(false);
    rerender({ v: 1 });
    expect(result.current).toBe(true);
    act(() => void vi.advanceTimersByTime(600));
    expect(result.current).toBe(false);
  });

  it('só pisca quando active fica verdadeiro (não adianta o resultado)', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v, a }) => useChangeFlash(v, a, 600), { initialProps: { v: 0, a: false } });
    rerender({ v: 7, a: false });
    expect(result.current).toBe(false);
    rerender({ v: 7, a: true });
    expect(result.current).toBe(true);
  });

  it('desativar no meio do piscar não deixa a classe presa', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v, a }) => useChangeFlash(v, a, 600), { initialProps: { v: 0, a: true } });
    rerender({ v: 1, a: true });
    rerender({ v: 1, a: false });
    act(() => void vi.advanceTimersByTime(600));
    expect(result.current).toBe(false);
  });
});
