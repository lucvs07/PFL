// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { StatBars } from '../src/components/StatBars';
import { statRatio } from '../src/lib/design';

afterEach(cleanup);

const stats = { hp: 45, attack: 49, defense: 49, spAttack: 65, spDefense: 65, speed: 45 };

describe('<StatBars>', () => {
  it('cada barra tem largura cheia e a razão em --r (transform, nunca width)', () => {
    const { container } = render(<StatBars stats={stats} />);
    const fills = [...container.querySelectorAll<HTMLElement>('.stat-fill')];
    expect(fills).toHaveLength(6);
    expect(fills[0].style.getPropertyValue('--r')).toBe(String(statRatio(45)));
    expect(fills[3].style.getPropertyValue('--r')).toBe(String(statRatio(65)));
    for (const f of fills) expect(f.style.width).toBe('');
  });

  it('cada linha traz o índice em --i para o escalonamento', () => {
    const { container } = render(<StatBars stats={stats} />);
    const rows = [...container.querySelectorAll<HTMLElement>('.stat-row')];
    expect(rows.map((r) => r.style.getPropertyValue('--i'))).toEqual(['0', '1', '2', '3', '4', '5']);
  });

  it('mantém o medidor acessível com o valor real', () => {
    const { container } = render(<StatBars stats={stats} />);
    const meter = container.querySelectorAll('[role="meter"]')[1];
    expect(meter.getAttribute('aria-valuenow')).toBe('49');
  });

  it('trocar o valor remonta a linha (a animação repete ao trocar de espécie)', () => {
    const { container, rerender } = render(<StatBars stats={stats} />);
    const before = container.querySelector('.stat-fill');
    rerender(<StatBars stats={{ ...stats, hp: 100 }} />);
    expect(container.querySelector('.stat-fill')).not.toBe(before);
  });
});
