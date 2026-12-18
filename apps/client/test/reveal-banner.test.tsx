// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { RevealBanner } from '../src/screens/match/RevealBanner';
import { initialMatchState, revealSide, type MatchClientState } from '../src/match/matchState';
import { READ_SYMBOL } from '../src/lib/names';
import { rememberPick, takePick } from '../src/lib/motion';
import { makeView } from './fixtures';

afterEach(cleanup);

describe('<RevealBanner>', () => {
  it('não mostra nada sem revelação', () => {
    const { container } = render(<RevealBanner reveal={null} />);
    expect(container.firstChild).toBeNull();
  });

  it.each([
    ['RIGHT', 'reveal-right'],
    ['NEUTRAL', 'reveal-neutral'],
    ['WRONG', 'reveal-wrong'],
  ] as const)('leitura %s: classe de cor e carimbo com o símbolo', (read, cls) => {
    const { container } = render(<RevealBanner reveal={{ offense: 'basic_run', defense: 'basic_defense', read }} />);
    expect(container.querySelector('.reveal')!.classList.contains(cls)).toBe(true);
    const stamp = container.querySelector('.reveal-read.reveal-stamp')!;
    expect(stamp).not.toBeNull();
    expect(stamp.textContent).toContain(READ_SYMBOL[read]);
  });

  it('chute (sem leitura): sem carimbo', () => {
    const { container } = render(<RevealBanner reveal={{ offense: 'punt', defense: 'basic_defense', read: null }} />);
    expect(container.querySelector('.reveal-stamp')).toBeNull();
    expect(container.querySelector('.reveal')!.classList.contains('reveal-kick')).toBe(true);
  });
});

describe('<RevealBanner> carta jogada', () => {
  const reveal = { offense: 'basic_run', defense: 'basic_defense', read: 'RIGHT' as const };
  const rect = { left: 200, top: 300 } as DOMRect;
  let animate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    takePick();
    animate = vi.fn().mockReturnValue({});
    (Element.prototype as { animate?: unknown }).animate = animate;
  });
  afterEach(() => {
    delete (Element.prototype as { animate?: unknown }).animate;
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it('a carta do próprio jogador voa da mão (ataque)', () => {
    rememberPick(rect);
    const { container } = render(<RevealBanner reveal={reveal} side="offense" />);
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.instances[0]).toBe(container.querySelector('.reveal-offense'));
  });

  it('a carta do próprio jogador voa da mão (defesa)', () => {
    rememberPick(rect);
    const { container } = render(<RevealBanner reveal={reveal} side="defense" />);
    expect(animate.mock.instances[0]).toBe(container.querySelector('.reveal-defense'));
  });

  it('sem retângulo guardado, ou sem side, ou em reduced: a carta só aparece', () => {
    render(<RevealBanner reveal={reveal} side="offense" />);
    cleanup();
    rememberPick(rect);
    render(<RevealBanner reveal={reveal} />);
    cleanup();
    rememberPick(rect);
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
    render(<RevealBanner reveal={reveal} side="offense" />);
    expect(animate).not.toHaveBeenCalled();
  });

  it('em troca de posse, revealSide usa o palco pré-jogada e voa para o slot certo', () => {
    // jogador A atacou e sofreu turnover: view pós-jogada já diz side='defense', mas animation.stage.offenseTeam é 'A'
    const postTurnoverView = makeView({ you: 'A', offense: 'B', side: 'defense' });
    const state: MatchClientState = {
      ...initialMatchState(),
      view: postTurnoverView,
      animation: {
        seq: 1,
        events: [],
        startedAt: 0,
        endsAt: 1000,
        steps: [],
        stage: { turnId: 1, offenseTeam: 'A', ballOn: 50, yardsToGo: 10, lineups: { offense: {}, defense: {} }, fatigue: { A: {}, B: {} } },
        rhythmBefore: null,
      },
    };
    const side = revealSide(state, postTurnoverView);
    expect(side).toBe('offense');
    rememberPick(rect);
    const { container } = render(<RevealBanner reveal={reveal} side={side} />);
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.instances[0]).toBe(container.querySelector('.reveal-offense'));
  });
});
