// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { withTransition } from '../src/app/transition';

afterEach(() => {
  delete (window as { matchMedia?: unknown }).matchMedia;
});

type Doc = Document & { startViewTransition?: unknown };

describe('withTransition', () => {
  it('sem suporte a startViewTransition aplica a atualização direto', () => {
    const update = vi.fn();
    withTransition(update, {} as Doc);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('com suporte, a atualização roda dentro da transição', () => {
    const update = vi.fn();
    const start = vi.fn((cb: () => void) => cb());
    withTransition(update, { startViewTransition: start } as unknown as Doc);
    expect(start).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('em reduced não abre transição, mas aplica a atualização', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
    const update = vi.fn();
    const start = vi.fn();
    withTransition(update, { startViewTransition: start } as unknown as Doc);
    expect(start).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
  });
});
