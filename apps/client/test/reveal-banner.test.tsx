// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { RevealBanner } from '../src/screens/match/RevealBanner';
import { READ_SYMBOL } from '../src/lib/names';
import { rememberPick, takePick } from '../src/lib/motion';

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
});
