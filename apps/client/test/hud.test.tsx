// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { Hud } from '../src/screens/match/Hud';
import { makeView } from './fixtures';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const names = { A: 'Time A', B: 'Time B' };
const hud = (a: number, settled: boolean) => (
  <Hud view={makeView({ score: { A: a, B: 0 } })} names={names} seconds={null} settled={settled} />
);

describe('<Hud> piscar ao mudar', () => {
  it('não pisca na montagem', () => {
    const { container } = render(hud(0, true));
    expect(container.querySelector('.is-changed')).toBeNull();
  });

  it('o placar não pisca enquanto a jogada anima e pisca quando ela assenta', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(hud(0, true));
    rerender(hud(7, false));
    expect(container.querySelector('.hud-scores.is-changed')).toBeNull();
    rerender(hud(7, true));
    expect(container.querySelector('.hud-scores.is-changed')).not.toBeNull();
    act(() => void vi.advanceTimersByTime(600));
    expect(container.querySelector('.hud-scores.is-changed')).toBeNull();
  });

  it('sem a prop settled, pisca na hora (padrão true)', () => {
    const { container, rerender } = render(<Hud view={makeView({ score: { A: 0, B: 0 } })} names={names} seconds={null} />);
    rerender(<Hud view={makeView({ score: { A: 3, B: 0 } })} names={names} seconds={null} />);
    expect(container.querySelector('.hud-scores.is-changed')).not.toBeNull();
  });
});
