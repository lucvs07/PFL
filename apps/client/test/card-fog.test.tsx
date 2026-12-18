// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { getCard } from '@pfl/engine';
import { CardTile } from '../src/components/CardTile';
import { CardHand } from '../src/screens/match/CardHand';
import { makeRhythm, makeView } from './fixtures';

afterEach(cleanup);

describe('névoa tática', () => {
  it('a carta sob névoa troca os detalhes do tooltip por um aviso, mas continua jogável', () => {
    const card = getCard('electric_thunder_screen');
    const { container } = render(<CardTile card={card} fogged onClick={() => {}} />);
    const tip = container.querySelector('[role="tooltip"]')!;
    expect(tip.textContent).toContain('Névoa tática: detalhes ocultos nesta jogada.');
    expect(tip.textContent).not.toContain('Requisitos');
    expect(container.querySelector('.card-fog')!.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('.card-face')!.getAttribute('aria-disabled')).toBeNull();
  });

  it('sem névoa o tooltip é o de sempre', () => {
    const { container } = render(<CardTile card={getCard('electric_thunder_screen')} onClick={() => {}} />);
    expect(container.querySelector('[role="tooltip"]')!.textContent).toContain('Requisitos');
    expect(container.querySelector('.card-fog')).toBeNull();
  });

  it('CardHand aplica a névoa só na carta indicada por fogKey', () => {
    const view = makeView({
      phase: 'PLAYCALL', hand: ['electric_thunder_screen', 'normal_tackle'], playable: ['electric_thunder_screen', 'normal_tackle', 'basic_run'],
      rhythm: makeRhythm({ momentum: -60, dominant: 'B', tier: 1 }),
    });
    const { container } = render(<CardHand view={view} canPick={() => true} onPick={() => {}} fogKey="hand-1-normal_tackle" />);
    const fogged = container.querySelectorAll('.card-fog');
    expect(fogged).toHaveLength(1);
    expect(fogged[0].closest('.card-tile')!.textContent).toContain(getCard('normal_tackle').name);
    expect(screen.getAllByRole('tooltip').filter((t) => t.textContent?.includes('Névoa tática'))).toHaveLength(1);
  });
});
