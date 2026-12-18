// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PulseGauge } from '../src/screens/match/PulseGauge';
import { makeRhythm } from './fixtures';

afterEach(cleanup);
const names = { A: 'Trovões', B: 'Pedreiras' };

describe('<PulseGauge>', () => {
  it('neutro: zero dos dois lados e meter com texto acessível', () => {
    const { container } = render(<PulseGauge rhythm={makeRhythm()} you="A" names={names} />);
    expect(container.querySelector('.pulse-end-A')!.textContent).toBe('0');
    expect(container.querySelector('.pulse-end-B')!.textContent).toBe('0');
    const meter = screen.getByRole('meter');
    expect(meter.getAttribute('aria-valuenow')).toBe('0');
    expect(meter.getAttribute('aria-valuetext')).toBe('Momentum neutro');
    expect(container.firstElementChild!.className).toContain('is-tier-0');
    expect(screen.getByRole('status').textContent).toBe('Equilíbrio.');
  });

  it('momentum do A: preenche a metade do A, mostra o valor e o nível', () => {
    const { container } = render(<PulseGauge rhythm={makeRhythm({ momentum: 65, dominant: 'A', tier: 1 })} you="B" names={names} />);
    expect(container.querySelector('.pulse-end-A')!.textContent).toBe('65');
    expect(container.querySelector('.pulse-half-A')!.getAttribute('style')).toContain('--r: 0.65');
    expect(container.querySelector('.pulse-half-B')!.getAttribute('style')).toContain('--r: 0');
    expect(container.firstElementChild!.className).toContain('is-tier-1');
    expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe('Momentum 65 a favor de Trovões, nível 1');
  });

  it('nível 2 pressionado: marca a classe e usa o texto de caldeirão', () => {
    const { container } = render(<PulseGauge rhythm={makeRhythm({ momentum: -90, dominant: 'B', tier: 2 })} you="A" names={names} />);
    expect(container.firstElementChild!.className).toContain('is-tier-2');
    expect(container.firstElementChild!.className).toContain('is-pressed-you');
    expect(screen.getByRole('status').textContent).toContain('Caldeirão hostil contra você');
  });
});
