import { describe, it, expect } from 'vitest';
import { SUGGESTED_TEAMS, createMatch, step, type MatchState } from '@pfl/engine';
import { botAction } from '../src/bot';
import { playMatch } from '../src/runner';

const [T1, T2] = SUGGESTED_TEAMS;
const start = (): MatchState => createMatch(T1, T2, 1).state;

describe('bot: timeout do técnico', () => {
  it('nunca chama timeout com o ritmo neutro', () => {
    const s = start();
    for (let rng = 1; rng < 200; rng++) expect(botAction(s, 'A', rng).action.type).not.toBe('USE_TIMEOUT');
  });

  it('chama timeout, em parte das vezes, quando o rival domina (nível ≥ 1)', () => {
    const s = start();
    s.rhythm.momentum = -70; // B domina; A é o atacante da FORMATION
    const types = new Set<string>();
    for (let rng = 1; rng < 200; rng++) types.add(botAction(s, 'A', rng).action.type);
    expect(types.has('USE_TIMEOUT')).toBe(true);
    expect(types.has('FORMATION')).toBe(true);
  });

  it('não chama sem timeouts, nem duas vezes no snap, nem quando o próprio time domina', () => {
    const none = start();
    none.rhythm.momentum = -70;
    none.rhythm.timeouts.A = 0;
    const used = start();
    used.rhythm.momentum = -70;
    used.rhythm.calledThisSnap.A = true;
    const own = start();
    own.rhythm.momentum = 70;
    for (const s of [none, used, own]) {
      for (let rng = 1; rng < 200; rng++) expect(botAction(s, 'A', rng).action.type).not.toBe('USE_TIMEOUT');
    }
  });

  it('a ação do bot é sempre aceita pelo motor', () => {
    const s = start();
    s.rhythm.momentum = -85;
    for (let rng = 1; rng < 50; rng++) {
      const { action } = botAction(s, 'A', rng);
      expect(() => step(s, action)).not.toThrow();
    }
  });

  it('partidas bot × bot com timeouts terminam e são determinísticas', () => {
    const a = playMatch(T1, T2, 21, 22);
    expect(a.events.at(-1)?.t).toBe('MATCH_END');
    expect(playMatch(T1, T2, 21, 22)).toEqual(a);
  });
});
