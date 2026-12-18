import { describe, it, expect } from 'vitest';
import { applyPlay, initialRhythm, zoneGain, type PlayReport } from '../src/rhythm';
import type { Captains, GameEvent, RhythmState, TeamKey, XFactorId } from '../src/model';
import { outcome, report } from './rhythm-helpers';

const captains: Record<TeamKey, Captains> = {
  A: { offense: { species: 63, xFactor: 'TELEPATHIC_POCKET' }, defense: { species: 95, xFactor: 'INTIMIDATE_RUSH' } },
  B: { offense: { species: 25, xFactor: 'OVERDRIVE_BREAKTHROUGH' }, defense: { species: 66, xFactor: 'ENFORCER_STOMP' } },
};
const play = (o: Partial<PlayReport> = {}): PlayReport => report({ captains, ...o });
const inZone = (r: RhythmState, team: TeamKey, side: 'offense' | 'defense'): RhythmState => {
  const copy = structuredClone(r);
  copy.zone[team][side] = { progress: 2, inZone: true };
  return copy;
};
const types = (events: GameEvent[]) => events.map((e) => e.t);

describe('zoneGain: gatilhos por perk', () => {
  const gain = (perk: XFactorId, o: Partial<PlayReport>) => zoneGain(perk, play(o));
  it('QB: passe completo com leitura errada da defesa', () => {
    expect(gain('TELEPATHIC_POCKET', { category: 'SHORT_PASS', outcome: outcome({ read: 'WRONG' }) })).toBe(1);
    expect(gain('TELEPATHIC_POCKET', { category: 'SHORT_PASS', outcome: outcome({ read: 'NEUTRAL' }) })).toBe(0);
    expect(gain('TELEPATHIC_POCKET', { category: 'RUN_INSIDE', outcome: outcome({ read: 'WRONG' }) })).toBe(0);
    expect(gain('TELEPATHIC_POCKET', { category: 'SHORT_PASS', outcome: outcome({ kind: 'INCOMPLETE', yards: 0, read: 'WRONG' }) })).toBe(0);
  });
  it('RB: corrida de 10+ jardas', () => {
    expect(gain('OVERDRIVE_BREAKTHROUGH', { category: 'RUN_OUTSIDE', outcome: outcome({ yards: 10 }) })).toBe(1);
    expect(gain('OVERDRIVE_BREAKTHROUGH', { category: 'RUN_OUTSIDE', outcome: outcome({ yards: 9 }) })).toBe(0);
    expect(gain('OVERDRIVE_BREAKTHROUGH', { category: 'SHORT_PASS', outcome: outcome({ yards: 12 }) })).toBe(0);
  });
  it('WR: passe completo que faz 1st down (ou touchdown)', () => {
    expect(gain('SLIPSTREAM_SEPARATION', { category: 'DEEP_PASS', firstDown: true })).toBe(1);
    expect(gain('SLIPSTREAM_SEPARATION', { category: 'DEEP_PASS', end: 'TOUCHDOWN' })).toBe(1);
    expect(gain('SLIPSTREAM_SEPARATION', { category: 'DEEP_PASS' })).toBe(0);
  });
  it('OL: jogada que não é sack nem perda', () => {
    expect(gain('IMMOVABLE_WALL', { outcome: outcome({ yards: 0 }) })).toBe(1);
    expect(gain('IMMOVABLE_WALL', { outcome: outcome({ kind: 'INCOMPLETE', yards: 0 }) })).toBe(1);
    expect(gain('IMMOVABLE_WALL', { outcome: outcome({ yards: -1 }) })).toBe(0);
    expect(gain('IMMOVABLE_WALL', { outcome: outcome({ kind: 'SACK', yards: -5 }) })).toBe(0);
    expect(gain('IMMOVABLE_WALL', { outcome: outcome({ kind: 'FUMBLE', yards: 3 }) })).toBe(0);
  });
  it('DL: sack vale 2; corrida contida (ganho ≤ 2) vale 1', () => {
    expect(gain('INTIMIDATE_RUSH', { outcome: outcome({ kind: 'SACK', yards: -5 }) })).toBe(2);
    expect(gain('INTIMIDATE_RUSH', { category: 'RUN_INSIDE', outcome: outcome({ yards: 2 }) })).toBe(1);
    expect(gain('INTIMIDATE_RUSH', { category: 'RUN_INSIDE', outcome: outcome({ yards: 3 }) })).toBe(0);
    expect(gain('INTIMIDATE_RUSH', { category: 'SHORT_PASS', outcome: outcome({ yards: 1 }) })).toBe(0);
  });
  it('LB: RUN_INSIDE com ganho ≤ 3', () => {
    expect(gain('ENFORCER_STOMP', { category: 'RUN_INSIDE', outcome: outcome({ yards: 3 }) })).toBe(1);
    expect(gain('ENFORCER_STOMP', { category: 'RUN_INSIDE', outcome: outcome({ yards: 4 }) })).toBe(0);
    expect(gain('ENFORCER_STOMP', { category: 'RUN_OUTSIDE', outcome: outcome({ yards: 1 }) })).toBe(0);
  });
  it('CB: passe incompleto', () => {
    expect(gain('ISLAND_LOCKDOWN', { category: 'SHORT_PASS', outcome: outcome({ kind: 'INCOMPLETE', yards: 0 }) })).toBe(1);
    expect(gain('ISLAND_LOCKDOWN', { category: 'SHORT_PASS' })).toBe(0);
  });
  it('S: qualquer jogada que não seja DEEP_PASS completo', () => {
    expect(gain('PREDATOR_HAWK', { category: 'DEEP_PASS' })).toBe(0);
    expect(gain('PREDATOR_HAWK', { category: 'DEEP_PASS', outcome: outcome({ kind: 'INCOMPLETE', yards: 0 }) })).toBe(1);
    expect(gain('PREDATOR_HAWK', { category: 'RUN_INSIDE' })).toBe(1);
  });
});

describe('applyPlay: entrada na zona', () => {
  const qbPlay = play({ category: 'SHORT_PASS', outcome: outcome({ read: 'WRONG', offActors: [63] }) });

  it('o capitão ator que qualifica duas vezes seguidas entra na zona', () => {
    const first = applyPlay(initialRhythm(), qbPlay);
    expect(first.rhythm.zone.A.offense).toEqual({ progress: 1, inZone: false });
    expect(types(first.events)).not.toContain('ZONE_ENTER');
    const second = applyPlay(first.rhythm, qbPlay);
    expect(second.rhythm.zone.A.offense.inZone).toBe(true);
    expect(second.events).toContainEqual({ t: 'ZONE_ENTER', team: 'A', side: 'offense', species: 63, xFactor: 'TELEPATHIC_POCKET' });
  });

  it('jogada que não qualifica zera o progresso quando o capitão é ator', () => {
    const first = applyPlay(initialRhythm(), qbPlay).rhythm;
    const miss = play({ category: 'SHORT_PASS', outcome: outcome({ read: 'NEUTRAL', offActors: [63] }) });
    expect(applyPlay(first, miss).rhythm.zone.A.offense.progress).toBe(0);
  });

  it('se o capitão não é ator, o progresso fica como está', () => {
    const first = applyPlay(initialRhythm(), qbPlay).rhythm;
    const notActor = play({ category: 'SHORT_PASS', outcome: outcome({ read: 'NEUTRAL', offActors: [25] }) });
    expect(applyPlay(first, notActor).rhythm.zone.A.offense.progress).toBe(1);
  });

  it('o sack do DL (+2) basta para entrar na zona; vale para o lado que defende', () => {
    const sack = play({ offense: 'B', outcome: outcome({ kind: 'SACK', yards: -6, defActors: [95] }) });
    const step = applyPlay(initialRhythm(), sack);
    expect(step.rhythm.zone.A.defense.inZone).toBe(true);
    expect(step.events).toContainEqual({ t: 'ZONE_ENTER', team: 'A', side: 'defense', species: 95, xFactor: 'INTIMIDATE_RUSH' });
  });

  it('time sem capitão não faz nada', () => {
    const step = applyPlay(initialRhythm(), report({ outcome: outcome({ read: 'WRONG', offActors: [63] }), category: 'SHORT_PASS' }));
    expect(step.rhythm.zone.A.offense).toEqual({ progress: 0, inZone: false });
  });
});

describe('applyPlay: saída da zona', () => {
  it('o capitão ofensivo sai com sack, perda ou turnover, mesmo sem ser ator', () => {
    const start = inZone(initialRhythm(), 'A', 'offense');
    for (const o of [outcome({ kind: 'SACK', yards: -6 }), outcome({ yards: -2 }), outcome({ kind: 'INTERCEPTION', yards: 10 }), outcome({ kind: 'FUMBLE', yards: 1 })]) {
      const step = applyPlay(start, play({ outcome: o }));
      expect(step.rhythm.zone.A.offense).toEqual({ progress: 0, inZone: false });
      expect(step.events).toContainEqual({ t: 'ZONE_EXIT', team: 'A', side: 'offense', species: 63, cause: 'NEGATIVE_PLAY' });
    }
  });

  it('jogada neutra mantém o capitão ofensivo na zona', () => {
    const start = inZone(initialRhythm(), 'A', 'offense');
    const step = applyPlay(start, play({ outcome: outcome({ yards: 3 }) }));
    expect(step.rhythm.zone.A.offense.inZone).toBe(true);
    expect(types(step.events)).not.toContain('ZONE_EXIT');
  });

  it('o capitão defensivo sai ao ceder 20+ jardas ou touchdown', () => {
    const start = inZone(initialRhythm(), 'B', 'defense');
    for (const o of [play({ outcome: outcome({ yards: 20 }) }), play({ end: 'TOUCHDOWN', outcome: outcome({ yards: 6 }) })]) {
      const step = applyPlay(start, o);
      expect(step.rhythm.zone.B.defense.inZone).toBe(false);
      expect(step.events).toContainEqual({ t: 'ZONE_EXIT', team: 'B', side: 'defense', species: 66, cause: 'BIG_GAIN' });
    }
    expect(applyPlay(start, play({ outcome: outcome({ yards: 19 }) })).rhythm.zone.B.defense.inZone).toBe(true);
  });

  it('o capitão defensivo ator que não qualifica perde o progresso, enquanto o ofensivo sai', () => {
    const r = inZone(initialRhythm(), 'A', 'offense');
    r.zone.B.defense = { progress: 1, inZone: false };
    const step = applyPlay(r, play({ category: 'RUN_INSIDE', outcome: outcome({ kind: 'SACK', yards: -6, defActors: [66] }) }));
    expect(types(step.events).filter((t) => t.startsWith('ZONE'))).toEqual(['ZONE_EXIT']);
    expect(step.rhythm.zone.B.defense.progress).toBe(0);
  });
});

describe('applyPlay: clash', () => {
  it('emite ZONE_CLASH com as espécies dos dois capitães quando a jogada traz perks.clash', () => {
    const step = applyPlay(
      initialRhythm(),
      play({ offense: 'A', outcome: outcome({ perks: { offense: 'TELEPATHIC_POCKET', defense: 'ENFORCER_STOMP', clash: true } }) }),
    );
    expect(step.events).toContainEqual({ t: 'ZONE_CLASH', offense: 63, defense: 66 });
  });

  it('sem clash na jogada, nada', () => {
    const step = applyPlay(initialRhythm(), play({ outcome: outcome({ perks: { offense: 'TELEPATHIC_POCKET' } }) }));
    expect(types(step.events)).not.toContain('ZONE_CLASH');
  });
});
