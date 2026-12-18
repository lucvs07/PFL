import { describe, expect, it } from 'vitest';
import { PHASE_SECONDS, PULSE_PLAYCALL_CUT_SECONDS } from '@pfl/protocol';
import {
  PRESSED_PLAYCALL_SECONDS, foggedCardKey, gaugeModel, pressureFor, shakeActive, timeoutState, zoneChips,
} from '../src/rhythm/viewModel';
import { makeRhythm, makeView } from './fixtures';

const names = { A: 'Trovões', B: 'Pedreiras' };

describe('gaugeModel', () => {
  it('neutro: zero dos dois lados e "Equilíbrio."', () => {
    const g = gaugeModel(makeRhythm(), 'A', names);
    expect(g).toMatchObject({ valueA: 0, valueB: 0, ratioA: 0, ratioB: 0, tier: 0, youPressed: false, themPressed: false });
    expect(g.statusText).toBe('Equilíbrio.');
    expect(g.valueText).toBe('Momentum neutro');
  });

  it.each([
    [49, 0, 0.49, 0, 'Momentum 49 a favor de Trovões, sem pressão'],
    [50, 1, 0.5, 0, 'Momentum 50 a favor de Trovões, nível 1'],
    [80, 2, 0.8, 0, 'Momentum 80 a favor de Trovões, nível 2'],
    [-79, 1, 0, 0.79, 'Momentum 79 a favor de Pedreiras, nível 1'],
    [100, 2, 1, 0, 'Momentum 100 a favor de Trovões, nível 2'],
    [-100, 2, 0, 1, 'Momentum 100 a favor de Pedreiras, nível 2'],
  ])('momentum %i: nível %i, razão A %f, razão B %f', (momentum, tier, ratioA, ratioB, valueText) => {
    const dominant = tier === 0 ? null : momentum > 0 ? 'A' : 'B';
    const g = gaugeModel(makeRhythm({ momentum, dominant, tier: tier as 0 | 1 | 2 }), 'A', names);
    expect(g.ratioA).toBeCloseTo(ratioA);
    expect(g.ratioB).toBeCloseTo(ratioB);
    expect(g.valueA).toBe(Math.max(0, momentum));
    expect(g.valueB).toBe(Math.max(0, -momentum));
    expect(g.valueText).toBe(valueText);
  });

  it('o texto de estado depende de quem é o pressionado e do nível', () => {
    const six = PHASE_SECONDS.PLAYCALL - PULSE_PLAYCALL_CUT_SECONDS;
    expect(PRESSED_PLAYCALL_SECONDS).toBe(six);
    const bDominates1 = makeRhythm({ momentum: -60, dominant: 'B', tier: 1 });
    expect(gaugeModel(bDominates1, 'A', names).statusText).toBe(`Pressão tática contra você: ${six} s para jogar.`);
    expect(gaugeModel(bDominates1, 'B', names).statusText).toBe(`Seu time pressiona: o adversário tem ${six} s.`);
    const bDominates2 = makeRhythm({ momentum: -90, dominant: 'B', tier: 2 });
    expect(gaugeModel(bDominates2, 'A', names).statusText).toBe('Caldeirão hostil contra você: corridas e pressão da linha pioram.');
    expect(gaugeModel(bDominates2, 'B', names).statusText).toBe('Caldeirão hostil contra o adversário.');
    expect(gaugeModel(bDominates2, 'A', names)).toMatchObject({ youPressed: true, themPressed: false });
    expect(gaugeModel(bDominates2, 'B', names)).toMatchObject({ youPressed: false, themPressed: true });
  });
});

describe('pressureFor, shakeActive e foggedCardKey', () => {
  const pressedView = (over = {}) =>
    makeView({
      you: 'A', phase: 'PLAYCALL', turnId: 7, side: 'offense',
      hand: ['electric_thunder_screen', 'normal_tackle', 'fighting_submission'],
      rhythm: makeRhythm({ momentum: -90, dominant: 'B', tier: 2 }),
      ...over,
    });

  it('pressureFor aponta o pressionado', () => {
    expect(pressureFor(makeRhythm({ momentum: -90, dominant: 'B', tier: 2 }), 'A')).toEqual({ tier: 2, youPressed: true });
    expect(pressureFor(makeRhythm({ momentum: -90, dominant: 'B', tier: 2 }), 'B')).toEqual({ tier: 2, youPressed: false });
    expect(pressureFor(makeRhythm(), 'A')).toEqual({ tier: 0, youPressed: false });
  });

  it('o tremor só vale no nível 2, pressionado, em PLAYCALL', () => {
    expect(shakeActive(pressedView())).toBe(true);
    expect(shakeActive(pressedView({ phase: 'FORMATION' }))).toBe(false);
    expect(shakeActive(pressedView({ rhythm: makeRhythm({ momentum: -60, dominant: 'B', tier: 1 }) }))).toBe(false);
    expect(shakeActive(pressedView({ you: 'B' }))).toBe(false);
  });

  it('a névoa vale no nível 1 ou 2, pressionado, em PLAYCALL, numa carta da mão (nunca básica), estável por turno', () => {
    const view = pressedView();
    const key = foggedCardKey(view);
    expect(key).toMatch(/^hand-\d+-/);
    expect(foggedCardKey(view)).toBe(key);
    expect(foggedCardKey(pressedView({ turnId: 8 }))).not.toBe(key);
    expect(foggedCardKey(pressedView({ rhythm: makeRhythm({ momentum: -60, dominant: 'B', tier: 1 }) }))).not.toBeNull();
    expect(foggedCardKey(pressedView({ rhythm: makeRhythm() }))).toBeNull();
    expect(foggedCardKey(pressedView({ phase: 'PACKAGE' }))).toBeNull();
    expect(foggedCardKey(pressedView({ hand: [] }))).toBeNull();
  });
});

describe('timeoutState', () => {
  const view = (over = {}) => makeView({ phase: 'FORMATION', you: 'A', ...over });

  it('habilita em FORMATION e PACKAGE com timeouts e sem uso no snap', () => {
    expect(timeoutState(view(), false).enabled).toBe(true);
    expect(timeoutState(view({ phase: 'PACKAGE' }), false).enabled).toBe(true);
  });

  it('explica por que está desabilitado', () => {
    expect(timeoutState(view({ phase: 'PLAYCALL' }), false)).toMatchObject({ enabled: false, reason: 'Disponível entre as jogadas' });
    expect(timeoutState(view(), true)).toMatchObject({ enabled: false, reason: 'Disponível entre as jogadas' });
    expect(timeoutState(view({ rhythm: makeRhythm({ timeouts: { A: 0, B: 2 } }) }), false)).toMatchObject({ enabled: false, reason: 'Sem timeouts' });
    expect(timeoutState(view({ rhythm: makeRhythm({ calledThisSnap: { A: true, B: false } }) }), false)).toMatchObject({
      enabled: false,
      reason: 'Você já chamou timeout neste snap',
    });
  });

  it('descreve o efeito pelo momentum do adversário e pelos capitães dele na zona', () => {
    const rivalLeads = makeRhythm({ momentum: -70, dominant: 'B', tier: 1 });
    expect(timeoutState(view({ rhythm: rivalLeads }), false).effect).toBe('Corta o momentum dele pela metade.');
    expect(timeoutState(view(), false).effect).toBe('Sem efeito agora. Guarde o timeout.');
    const rivalZone = makeRhythm({
      captains: { A: { offense: null, defense: null }, B: { offense: { species: 63, xFactor: 'TELEPATHIC_POCKET', progress: 2, inZone: true }, defense: null } },
    });
    expect(timeoutState(view({ rhythm: rivalZone }), false).effect).toBe('Tira os capitães dele da zona.');
    expect(timeoutState(view({ rhythm: { ...rivalZone, momentum: -70, dominant: 'B', tier: 1 } }), false).effect).toBe(
      'Corta o momentum dele pela metade e tira os capitães dele da zona.',
    );
  });
});

describe('zoneChips', () => {
  it('lista só os capitães que existem, A antes de B, ataque antes de defesa', () => {
    const r = makeRhythm({
      captains: {
        A: { offense: { species: 63, xFactor: 'TELEPATHIC_POCKET', progress: 1, inZone: false }, defense: null },
        B: { offense: null, defense: { species: 95, xFactor: 'INTIMIDATE_RUSH', progress: 2, inZone: true } },
      },
    });
    expect(zoneChips(r)).toEqual([
      { team: 'A', side: 'offense', species: 63, xFactor: 'TELEPATHIC_POCKET', progress: 1, inZone: false },
      { team: 'B', side: 'defense', species: 95, xFactor: 'INTIMIDATE_RUSH', progress: 2, inZone: true },
    ]);
    expect(zoneChips(makeRhythm())).toEqual([]);
  });
});
