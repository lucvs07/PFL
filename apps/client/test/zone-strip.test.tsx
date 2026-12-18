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

const withFourCaptains = () =>
  makeRhythm({
    captains: {
      A: {
        offense: { species: 63, xFactor: 'TELEPATHIC_POCKET', progress: 1, inZone: false },
        defense: { species: 94, xFactor: 'PREDATOR_HAWK', progress: 0, inZone: false },
      },
      B: {
        offense: { species: 59, xFactor: 'OVERDRIVE_BREAKTHROUGH', progress: 2, inZone: true },
        defense: { species: 95, xFactor: 'INTIMIDATE_RUSH', progress: 2, inZone: true },
      },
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

  it('agrupa capitães por time e oferece rótulo curto e completo', () => {
    const { container } = render(<ZoneStrip rhythm={withFourCaptains()} />);
    expect(container.querySelectorAll('.zone-group-A .zone-chip')).toHaveLength(2);
    expect(container.querySelectorAll('.zone-group-B .zone-chip')).toHaveLength(2);
    expect(container.querySelector('.zone-role-short')?.textContent).toBe('ATQ');
    expect(container.querySelector('.zone-role-full')?.textContent).toBe('Ataque');
  });

  it('o clique abre e fecha a descrição do perk e mantém no máximo 1 aberto por vez', () => {
    render(<ZoneStrip rhythm={withCaptains()} />);
    const [chipA, chipB] = screen.getAllByRole('button');
    expect(chipA.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(chipA);
    expect(chipA.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('tooltip')).toHaveLength(1);
    expect(screen.getByRole('tooltip').textContent).toContain('A leitura certa da defesa vale como neutra.');
    expect(screen.getByRole('tooltip').textContent).toContain('2 passes completos seguidos');
    fireEvent.click(chipB);
    expect(chipA.getAttribute('aria-expanded')).toBe('false');
    expect(chipB.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('tooltip')).toHaveLength(1);
    expect(screen.getByRole('tooltip').textContent).toContain('Intimidate Rush');
    fireEvent.click(chipB);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('Escape, clique fora e o botão Fechar encerram a descrição', () => {
    render(<ZoneStrip rhythm={withCaptains()} />);
    const chip = screen.getAllByRole('button')[0];

    fireEvent.click(chip);
    fireEvent.keyDown(chip, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();

    fireEvent.click(chip);
    expect(screen.getByRole('tooltip')).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('tooltip')).toBeNull();

    fireEvent.click(chip);
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});
