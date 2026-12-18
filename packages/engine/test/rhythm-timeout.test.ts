import { describe, it, expect } from 'vitest';
import { applyTimeout, initialRhythm, modifiersFor, rhythmView } from '../src/rhythm';
import type { Captains, RhythmState, TeamKey } from '../src/model';

const captains: Record<TeamKey, Captains | undefined> = {
  A: { offense: { species: 63, xFactor: 'TELEPATHIC_POCKET' }, defense: { species: 95, xFactor: 'INTIMIDATE_RUSH' } },
  B: { offense: { species: 25, xFactor: 'OVERDRIVE_BREAKTHROUGH' }, defense: { species: 66, xFactor: 'ENFORCER_STOMP' } },
};
const state = (patch: Partial<RhythmState> = {}): RhythmState => ({ ...initialRhythm(), ...patch });

describe('applyTimeout', () => {
  it('gasta um timeout, marca o snap e corta pela metade o momentum que favorece o rival', () => {
    const step = applyTimeout(state({ momentum: -80 }), 'A', captains);
    expect(step.rhythm.momentum).toBe(-40);
    expect(step.rhythm.timeouts).toEqual({ A: 1, B: 2 });
    expect(step.rhythm.calledThisSnap).toEqual({ A: true, B: false });
    expect(step.events).toEqual([
      { t: 'TIMEOUT_CALLED', team: 'A', remaining: 1 },
      { t: 'MOMENTUM', delta: 40, value: -40, reason: 'TIMEOUT' },
      { t: 'PULSE_TIER', dominant: null, tier: 0 },
    ]);
  });

  it('arredonda em direção a zero', () => {
    expect(applyTimeout(state({ momentum: -75 }), 'A', captains).rhythm.momentum).toBe(-37);
    expect(applyTimeout(state({ momentum: 75 }), 'B', captains).rhythm.momentum).toBe(37);
  });

  it('não corta o momentum que favorece quem chama nem o neutro', () => {
    for (const m of [60, 0]) {
      const step = applyTimeout(state({ momentum: m }), 'A', captains);
      expect(step.rhythm.momentum).toBe(m);
      expect(step.events.map((e) => e.t)).toEqual(['TIMEOUT_CALLED']);
    }
  });

  it('zera a sequência do rival, mas não a de quem chama', () => {
    const rival = applyTimeout(state({ momentum: -20, streak: { team: 'B', count: 2 } }), 'A', captains).rhythm;
    expect(rival.streak).toEqual({ team: null, count: 0 });
    const own = applyTimeout(state({ momentum: 20, streak: { team: 'A', count: 2 } }), 'A', captains).rhythm;
    expect(own.streak).toEqual({ team: 'A', count: 2 });
  });

  it('tira os dois capitães do rival da zona, e só os dele', () => {
    const r = state({ momentum: -60 });
    r.zone.B.offense = { progress: 2, inZone: true };
    r.zone.B.defense = { progress: 2, inZone: true };
    r.zone.A.offense = { progress: 2, inZone: true };
    const step = applyTimeout(r, 'A', captains);
    expect(step.rhythm.zone.B.offense).toEqual({ progress: 0, inZone: false });
    expect(step.rhythm.zone.B.defense).toEqual({ progress: 0, inZone: false });
    expect(step.rhythm.zone.A.offense.inZone).toBe(true);
    expect(step.events).toContainEqual({ t: 'ZONE_EXIT', team: 'B', side: 'offense', species: 25, cause: 'TIMEOUT' });
    expect(step.events).toContainEqual({ t: 'ZONE_EXIT', team: 'B', side: 'defense', species: 66, cause: 'TIMEOUT' });
  });

  it('não altera o estado de entrada', () => {
    const before = state({ momentum: -80 });
    const copy = structuredClone(before);
    applyTimeout(before, 'A', captains);
    expect(before).toEqual(copy);
  });
});

describe('modifiersFor', () => {
  it('sem pulse nem zona é neutro', () => {
    expect(modifiersFor(initialRhythm(), 'A', captains)).toEqual({ pressed: null, perks: {} });
  });

  it('só o nível 2 marca o lado pressionado', () => {
    expect(modifiersFor(state({ momentum: 79 }), 'A', captains).pressed).toBeNull();
    // A domina com 80: o B é o pressionado
    expect(modifiersFor(state({ momentum: 80 }), 'A', captains).pressed).toBe('defense');
    expect(modifiersFor(state({ momentum: 80 }), 'B', captains).pressed).toBe('offense');
    expect(modifiersFor(state({ momentum: -90 }), 'A', captains).pressed).toBe('offense');
  });

  it('repassa só os capitães em zona, cada um no seu lado da jogada', () => {
    const r = state();
    r.zone.A.offense = { progress: 2, inZone: true };
    r.zone.B.defense = { progress: 2, inZone: true };
    r.zone.B.offense = { progress: 2, inZone: true }; // B não ataca neste snap: não entra
    expect(modifiersFor(r, 'A', captains).perks).toEqual({
      offense: { species: 63, xFactor: 'TELEPATHIC_POCKET' },
      defense: { species: 66, xFactor: 'ENFORCER_STOMP' },
    });
  });

  it('zona marcada mas time sem capitão não gera perk', () => {
    const r = state();
    r.zone.A.offense = { progress: 2, inZone: true };
    expect(modifiersFor(r, 'A', { A: undefined, B: undefined }).perks).toEqual({});
  });
});

describe('rhythmView', () => {
  it('resume momentum, nível, timeouts e capitães dos dois times', () => {
    const r = state({ momentum: 65 });
    r.zone.A.offense = { progress: 2, inZone: true };
    const v = rhythmView(r, { A: captains.A, B: { defense: captains.B!.defense } });
    expect(v).toMatchObject({ momentum: 65, dominant: 'A', tier: 1, timeouts: { A: 2, B: 2 }, calledThisSnap: { A: false, B: false } });
    expect(v.captains.A.offense).toEqual({ species: 63, xFactor: 'TELEPATHIC_POCKET', progress: 2, inZone: true });
    expect(v.captains.B.offense).toBeNull();
    expect(v.captains.B.defense).toEqual({ species: 66, xFactor: 'ENFORCER_STOMP', progress: 0, inZone: false });
  });
});
