// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useBurst } from '../src/app/useBurst';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useBurst', () => {
  it('liga por N ms quando a chave aparece e desliga sozinho', () => {
    const { result, rerender } = renderHook(({ k }: { k: string | null }) => useBurst(k, 240), { initialProps: { k: null as string | null } });
    expect(result.current).toBe(false);
    rerender({ k: '7' });
    expect(result.current).toBe(true);
    act(() => void vi.advanceTimersByTime(239));
    expect(result.current).toBe(true);
    act(() => void vi.advanceTimersByTime(2));
    expect(result.current).toBe(false);
  });

  it('a mesma chave não repete; outra chave dispara de novo; null desliga na hora', () => {
    const { result, rerender } = renderHook(({ k }: { k: string | null }) => useBurst(k, 240), { initialProps: { k: '7' as string | null } });
    act(() => void vi.advanceTimersByTime(300));
    rerender({ k: '7' });
    expect(result.current).toBe(false);
    rerender({ k: '8' });
    expect(result.current).toBe(true);
    rerender({ k: null });
    expect(result.current).toBe(false);
  });
});
