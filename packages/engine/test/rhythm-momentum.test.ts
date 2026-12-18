import { describe, it, expect } from 'vitest';
import { applyPlay, initialRhythm, type PlayReport } from '../src/rhythm';
import type { GameEvent, RhythmState } from '../src/model';
import { outcome, report } from './rhythm-helpers';

const withMomentum = (m: number): RhythmState => ({ ...initialRhythm(), momentum: m });
const momentumEvents = (events: GameEvent[]) => events.filter((e) => e.t === 'MOMENTUM');

describe('applyPlay: sequência de leituras', () => {
  it('leitura errada da defesa dá ao ataque +10, +20 e +35 (e continua em +35)', () => {
    let r = initialRhythm();
    const values: number[] = [];
    for (let i = 0; i < 4; i++) {
      r = applyPlay(r, report({ outcome: outcome({ read: 'WRONG' }) })).rhythm;
      values.push(r.momentum);
    }
    expect(values).toEqual([10, 30, 65, 100]);
    expect(r.streak).toEqual({ team: 'A', count: 4 });
  });

  it('leitura certa da defesa B dá momentum a favor do B (negativo)', () => {
    const r = applyPlay(initialRhythm(), report({ outcome: outcome({ read: 'RIGHT' }) })).rhythm;
    expect(r.momentum).toBe(-10);
    expect(r.streak).toEqual({ team: 'B', count: 1 });
  });

  it('o outro time ganhar a leitura reinicia a sequência em 1', () => {
    let r = applyPlay(initialRhythm(), report({ outcome: outcome({ read: 'WRONG' }) })).rhythm;
    r = applyPlay(r, report({ outcome: outcome({ read: 'WRONG' }) })).rhythm; // A: 10 + 20
    r = applyPlay(r, report({ outcome: outcome({ read: 'RIGHT' }) })).rhythm; // B: -10
    expect(r.momentum).toBe(20);
    expect(r.streak).toEqual({ team: 'B', count: 1 });
  });

  it('leitura neutra zera a sequência e não dá pontos', () => {
    let r = applyPlay(initialRhythm(), report({ outcome: outcome({ read: 'WRONG' }) })).rhythm;
    const step = applyPlay(r, report({ outcome: outcome({ read: 'NEUTRAL' }) }));
    expect(step.rhythm.momentum).toBe(10);
    expect(step.rhythm.streak).toEqual({ team: null, count: 0 });
    expect(momentumEvents(step.events)).toEqual([]);
  });
});

describe('applyPlay: grandes jogadas', () => {
  it('sack de 5+ jardas: +25 da defesa e −30 do ataque (swing de 55)', () => {
    const step = applyPlay(initialRhythm(), report({ outcome: outcome({ kind: 'SACK', yards: -6 }) }));
    expect(step.rhythm.momentum).toBe(-55);
    expect(momentumEvents(step.events).map((e) => (e as { reason: string }).reason)).toEqual(['SACK', 'SACK_SUFFERED']);
  });

  it('sack de 4 jardas: só o −30 do ataque', () => {
    const step = applyPlay(initialRhythm(), report({ outcome: outcome({ kind: 'SACK', yards: -4 }) }));
    expect(step.rhythm.momentum).toBe(-30);
  });

  it('conversão de 3ª ou 4ª com 8+ jardas: +20 do ataque; menos que isso, ou outra descida, não', () => {
    const converted = (down: number, yardsToGo: number) =>
      applyPlay(initialRhythm(), report({ field: { down, yardsToGo, ballOn: 40 }, firstDown: true })).rhythm.momentum;
    expect(converted(3, 8)).toBe(20);
    expect(converted(4, 12)).toBe(20);
    expect(converted(3, 7)).toBe(0);
    expect(converted(2, 12)).toBe(0);
    const notConverted = applyPlay(initialRhythm(), report({ field: { down: 3, yardsToGo: 9, ballOn: 40 }, firstDown: false }));
    expect(notConverted.rhythm.momentum).toBe(0);
  });

  it('turnover dá +40 à defesa; touchdown dá +40 ao ataque; downs tira 30 do ataque', () => {
    const run = (o: Partial<PlayReport>) => applyPlay(initialRhythm(), report(o)).rhythm.momentum;
    expect(run({ outcome: outcome({ kind: 'INTERCEPTION', yards: 10 }), end: 'TURNOVER' })).toBe(-40);
    expect(run({ outcome: outcome({ kind: 'FUMBLE', yards: 2 }), end: 'TURNOVER' })).toBe(-40);
    expect(run({ end: 'TOUCHDOWN' })).toBe(40);
    expect(run({ end: 'DOWNS' })).toBe(-30);
  });

  it('quando o B ataca, os sinais se invertem', () => {
    const r = applyPlay(initialRhythm(), report({ offense: 'B', end: 'TOUCHDOWN' })).rhythm;
    expect(r.momentum).toBe(-40);
  });
});

describe('applyPlay: limite e nível do pulse', () => {
  it('limita a 100 uma vez no fim; o último evento mostra o valor final', () => {
    const step = applyPlay(withMomentum(90), report({ outcome: outcome({ read: 'WRONG' }), end: 'TOUCHDOWN' }));
    expect(step.rhythm.momentum).toBe(100);
    const events = momentumEvents(step.events) as { value: number; delta: number }[];
    expect(events.map((e) => e.delta)).toEqual([10, 40]);
    expect(events.at(-1)?.value).toBe(100);
  });

  it('emite PULSE_TIER só quando o nível ou o dominante muda, depois dos MOMENTUM', () => {
    const up = applyPlay(withMomentum(45), report({ outcome: outcome({ read: 'WRONG' }) }));
    expect(up.events.map((e) => e.t)).toEqual(['MOMENTUM', 'PULSE_TIER']);
    expect(up.events.at(-1)).toEqual({ t: 'PULSE_TIER', dominant: 'A', tier: 1 });
    const same = applyPlay(withMomentum(60), report({ outcome: outcome({ read: 'WRONG' }) }));
    expect(same.events.map((e) => e.t)).toEqual(['MOMENTUM']);
  });

  it('não altera o estado de entrada', () => {
    const before = withMomentum(10);
    const copy = structuredClone(before);
    applyPlay(before, report({ outcome: outcome({ read: 'WRONG' }) }));
    expect(before).toEqual(copy);
  });
});
