import { describe, it, expect } from 'vitest';
import { clampMomentum, initialRhythm, pulseTier, TIMEOUTS_PER_MATCH } from '../src/rhythm';
import { PERKS, XFACTOR_IDS } from '../src/xfactors';

describe('pulseTier', () => {
  it.each([
    [0, null, 0],
    [49, null, 0],
    [-49, null, 0],
    [50, 'A', 1],
    [79, 'A', 1],
    [80, 'A', 2],
    [100, 'A', 2],
    [-50, 'B', 1],
    [-79, 'B', 1],
    [-80, 'B', 2],
    [-100, 'B', 2],
  ])('momentum %i → dominante %s, nível %i', (momentum, dominant, tier) => {
    expect(pulseTier(momentum)).toEqual({ dominant, tier });
  });
});

describe('clampMomentum', () => {
  it('limita a [-100, 100]', () => {
    expect(clampMomentum(140)).toBe(100);
    expect(clampMomentum(-140)).toBe(-100);
    expect(clampMomentum(37)).toBe(37);
  });
});

describe('initialRhythm', () => {
  it('começa neutro, sem zona e com 2 timeouts por time', () => {
    const r = initialRhythm();
    expect(r.momentum).toBe(0);
    expect(r.streak).toEqual({ team: null, count: 0 });
    expect(r.timeouts).toEqual({ A: TIMEOUTS_PER_MATCH, B: TIMEOUTS_PER_MATCH });
    expect(r.calledThisSnap).toEqual({ A: false, B: false });
    for (const k of ['A', 'B'] as const) {
      expect(r.zone[k].offense).toEqual({ progress: 0, inZone: false });
      expect(r.zone[k].defense).toEqual({ progress: 0, inZone: false });
    }
  });
});

describe('PERKS', () => {
  it('cobre os 8 X-Factors, 4 ofensivos e 4 defensivos', () => {
    expect(XFACTOR_IDS).toHaveLength(8);
    expect(XFACTOR_IDS.filter((id) => PERKS[id].side === 'offense')).toHaveLength(4);
    expect(XFACTOR_IDS.filter((id) => PERKS[id].side === 'defense')).toHaveLength(4);
    expect(PERKS.TELEPATHIC_POCKET).toEqual({ side: 'offense', position: 'QB' });
    expect(PERKS.PREDATOR_HAWK).toEqual({ side: 'defense', position: 'S' });
  });
});
