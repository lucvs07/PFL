// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ZoneStrip } from '../src/screens/match/ZoneStrip';
import { makeRhythm } from './fixtures';

afterEach(cleanup);

const withCaptains = () =>
  makeRhythm({
    captains: {
      A: { offense: { species: 63, xFactor: 'TELEPATHIC_POCKET', progress: 1, inZone: false }, defense: null },
      B: { offense: null, defense: { species: 95, xFactor: 'INTIMIDATE_RUSH', progress: 2, inZone: true } },
    },
  });

describe('<ZoneStrip>', () => {
  it('não renderiza nada sem capitães', () => {
    const { container } = render(<ZoneStrip rhythm={makeRhythm()} />);
    expect(container.firstChild).toBeNull();
  });

  it('mostra o progresso em texto e a zona com o nome do perk', () => {
    const { container } = render(<ZoneStrip rhythm={withCaptains()} />);
    const chips = container.querySelectorAll('.zone-chip');
    expect(chips).toHaveLength(2);
    expect(chips[0].textContent).toContain('progresso 1 de 2');
    expect(chips[0].className).not.toContain('is-in-zone');
    expect(chips[1].className).toContain('is-in-zone');
    expect(chips[1].textContent).toContain('Intimidate Rush');
    expect(chips[1].textContent).toContain('na zona');
  });

  it('o clique abre e fecha a descrição do perk', () => {
    render(<ZoneStrip rhythm={withCaptains()} />);
    const chip = screen.getAllByRole('button')[0];
    expect(chip.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(chip);
    expect(chip.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('tooltip').textContent).toContain('A leitura certa da defesa vale como neutra.');
    expect(screen.getByRole('tooltip').textContent).toContain('2 passes completos seguidos');
    fireEvent.click(chip);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('Escape fecha a descrição', () => {
    render(<ZoneStrip rhythm={withCaptains()} />);
    const chip = screen.getAllByRole('button')[0];
    fireEvent.click(chip);
    fireEvent.keyDown(chip, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});
