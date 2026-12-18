import { describe, it, expect } from 'vitest';
import { createMatch, step, playableCards, playerView, DEFAULT_CONFIG, type MatchState } from '../src/match';
import { replay } from '../src/replay';
import { rngNext } from '../src/rng';
import { EngineError } from '../src/errors';
import type { Action, FormationId, GameEvent, PackageId, Team, TeamKey } from '../src/model';
import { electricTeam } from './fixtures';

const captained = (name: string): Team => ({
  ...electricTeam(name),
  captains: {
    offense: { species: 63, xFactor: 'TELEPATHIC_POCKET' },
    defense: { species: 95, xFactor: 'INTIMIDATE_RUSH' },
  },
});
const A = captained('A');
const B = captained('B');
const start = (config = DEFAULT_CONFIG): MatchState => createMatch(A, B, 1, config).state;
const other = (k: TeamKey): TeamKey => (k === 'A' ? 'B' : 'A');
const code = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (e) {
    return (e as EngineError).code;
  }
  return undefined;
};

describe('estado e visão', () => {
  it('a partida começa com ritmo neutro e a visão traz o ritmo', () => {
    const s = start();
    expect(s.rhythm.momentum).toBe(0);
    expect(s.rhythm.timeouts).toEqual({ A: 2, B: 2 });
    const v = playerView(s, 'A');
    expect(v.rhythm.momentum).toBe(0);
    expect(v.rhythm.captains.A.offense).toEqual({ species: 63, xFactor: 'TELEPATHIC_POCKET', progress: 0, inZone: false });
    expect(v.rhythm.captains.B.defense?.species).toBe(95);
    expect(playerView(s, 'B').rhythm).toEqual(v.rhythm);
  });

  it('time sem capitães: visão com capitães nulos', () => {
    const s = createMatch(electricTeam('A'), electricTeam('B'), 1).state;
    expect(playerView(s, 'A').rhythm.captains.A).toEqual({ offense: null, defense: null });
  });
});

describe('USE_TIMEOUT', () => {
  it('corta o momentum do rival, gasta o timeout e não avança a fase', () => {
    const s = start();
    s.rhythm.momentum = -80; // B domina
    const r = step(s, { type: 'USE_TIMEOUT', team: 'A' });
    expect(r.state.rhythm.momentum).toBe(-40);
    expect(r.state.rhythm.timeouts).toEqual({ A: 1, B: 2 });
    expect(r.state.phase).toBe('FORMATION');
    expect(r.state.turnId).toBe(s.turnId);
    expect(r.events.map((e) => e.t)).toEqual(['TIMEOUT_CALLED', 'MOMENTUM', 'PULSE_TIER']);
    expect(s.rhythm.momentum).toBe(-80); // o estado de entrada não muda
  });

  it('o time na defesa também pode chamar, na FORMATION ou na PACKAGE', () => {
    const s = start();
    const inPackage = step(s, { type: 'FORMATION', team: s.offense, formation: 'PISTOL' }).state;
    expect(step(inPackage, { type: 'USE_TIMEOUT', team: other(s.offense) }).state.rhythm.timeouts[other(s.offense)]).toBe(1);
    expect(step(s, { type: 'USE_TIMEOUT', team: other(s.offense) }).state.rhythm.timeouts[other(s.offense)]).toBe(1);
  });

  it('só uma vez por time por snap; no snap seguinte libera de novo', () => {
    const s = start();
    const once = step(s, { type: 'USE_TIMEOUT', team: 'A' }).state;
    expect(code(() => step(once, { type: 'USE_TIMEOUT', team: 'A' }))).toBe('TIMEOUT_NOT_ALLOWED');
    expect(step(once, { type: 'USE_TIMEOUT', team: 'B' }).state.rhythm.timeouts.B).toBe(1);
    expect(once.rhythm.calledThisSnap.A).toBe(true);
    // joga um snap e a marca volta a false
    const played = [
      { type: 'FORMATION', team: 'A', formation: 'PISTOL' },
      { type: 'PACKAGE', team: 'B', package: 'BASE' },
      { type: 'CARD', team: 'A', cardId: 'basic_run' },
      { type: 'CARD', team: 'B', cardId: 'basic_defense' },
    ] satisfies Action[];
    let next = once;
    for (const a of played) next = step(next, a).state;
    expect(next.rhythm.calledThisSnap).toEqual({ A: false, B: false });
  });

  it('recusa sem timeouts, em PLAYCALL, com ritmo desligado e para time inválido', () => {
    const none = start();
    none.rhythm.timeouts.A = 0;
    expect(code(() => step(none, { type: 'USE_TIMEOUT', team: 'A' }))).toBe('NO_TIMEOUTS_LEFT');

    const s = start();
    const call = [
      { type: 'FORMATION', team: 'A', formation: 'PISTOL' },
      { type: 'PACKAGE', team: 'B', package: 'BASE' },
    ] satisfies Action[];
    let inCall = s;
    for (const a of call) inCall = step(inCall, a).state;
    expect(inCall.phase).toBe('PLAYCALL');
    expect(code(() => step(inCall, { type: 'USE_TIMEOUT', team: 'A' }))).toBe('TIMEOUT_NOT_ALLOWED');

    const off = start({ ...DEFAULT_CONFIG, rhythm: false });
    expect(code(() => step(off, { type: 'USE_TIMEOUT', team: 'A' }))).toBe('TIMEOUT_NOT_ALLOWED');
    expect(code(() => step(s, { type: 'USE_TIMEOUT', team: 'C' as TeamKey }))).toBe('WRONG_TEAM');
  });
});

describe('TIMEOUT por time em PLAYCALL', () => {
  const toPlaycall = (): MatchState => {
    let s = start();
    s = step(s, { type: 'FORMATION', team: 'A', formation: 'PISTOL' }).state;
    return step(s, { type: 'PACKAGE', team: 'B', package: 'BASE' }).state;
  };

  it('com team, só preenche o padrão desse time', () => {
    const s = toPlaycall();
    const r = step(s, { type: 'TIMEOUT', team: 'B' });
    expect(r.state.phase).toBe('PLAYCALL');
    expect(r.state.cards).toEqual({ offense: null, defense: 'basic_defense' });
    expect(r.events).toEqual([]);
  });

  it('quando o outro já tinha escolhido, a jogada resolve', () => {
    let s = toPlaycall();
    s = step(s, { type: 'CARD', team: 'A', cardId: 'basic_run' }).state;
    const r = step(s, { type: 'TIMEOUT', team: 'B' });
    expect(r.events.some((e) => e.t === 'PLAY')).toBe(true);
  });

  it('sem team continua preenchendo os dois', () => {
    const r = step(toPlaycall(), { type: 'TIMEOUT' });
    expect(r.events.some((e) => e.t === 'PLAY')).toBe(true);
  });
});

describe('integração do ritmo nas jogadas', () => {
  function autoPlay(seed: number, config = DEFAULT_CONFIG, timeouts = true): { state: MatchState; actions: Action[]; events: GameEvent[] } {
    let { state, events: first } = createMatch(A, B, seed, config);
    const events: GameEvent[] = [...first];
    const actions: Action[] = [];
    let r = seed * 17 + 3;
    const pick = <T>(xs: readonly T[]): T => {
      const n = rngNext(r);
      r = n.state;
      return xs[Math.floor(n.value * xs.length)];
    };
    const formations: FormationId[] = ['PISTOL', 'HEAVY', 'SPREAD', 'DOUBLE'];
    const packages: PackageId[] = ['BASE', 'HEAVY_D', 'NICKEL', 'DIME'];
    for (let i = 0; i < 5000 && state.phase !== 'MATCH_END'; i++) {
      const defense = other(state.offense);
      let action: Action;
      const maybeTimeout = timeouts && config.rhythm !== false && (state.phase === 'FORMATION' || state.phase === 'PACKAGE') && pick([0, 0, 0, 1]) === 1;
      const caller = state.phase === 'FORMATION' ? state.offense : defense;
      if (maybeTimeout && state.rhythm.timeouts[caller] > 0 && !state.rhythm.calledThisSnap[caller]) {
        action = { type: 'USE_TIMEOUT', team: caller };
      } else if (state.phase === 'FORMATION') action = { type: 'FORMATION', team: state.offense, formation: pick(formations) };
      else if (state.phase === 'PACKAGE') action = { type: 'PACKAGE', team: defense, package: pick(packages) };
      else if (state.phase === 'PLAYCALL') {
        const team = state.cards.offense === null ? state.offense : defense;
        action = { type: 'CARD', team, cardId: pick(playableCards(state, team)) };
      } else action = { type: 'CONVERSION', team: state.offense, choice: pick(['PAT', 'TWO'] as const) };
      actions.push(action);
      const out = step(state, action);
      state = out.state;
      events.push(...out.events);
    }
    return { state, actions, events };
  }

  it('o último MOMENTUM mostra o momentum final e o momentum nunca sai de ±100', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { state, events } = autoPlay(seed);
      expect(state.phase).toBe('MATCH_END');
      const last = [...events].reverse().find((e) => e.t === 'MOMENTUM');
      expect(last && last.t === 'MOMENTUM' ? last.value : 0).toBe(state.rhythm.momentum);
      for (const e of events) if (e.t === 'MOMENTUM') expect(Math.abs(e.value)).toBeLessThanOrEqual(100);
      expect(events.some((e) => e.t === 'MOMENTUM')).toBe(true);
    }
  });

  it('o replay com timeouts e capitães reproduz estado e eventos', () => {
    const { state, actions, events } = autoPlay(2026);
    expect(actions.some((a) => a.type === 'USE_TIMEOUT')).toBe(true);
    const replayed = replay(A, B, 2026, actions);
    expect(replayed.state).toEqual(state);
    expect(replayed.events).toEqual(events);
  });

  it('zona e timeouts aparecem em partidas reais (nenhum capitão fica sempre fora)', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) for (const e of autoPlay(seed).events) kinds.add(e.t);
    for (const t of ['MOMENTUM', 'PULSE_TIER', 'ZONE_ENTER', 'ZONE_EXIT', 'TIMEOUT_CALLED']) expect(kinds.has(t)).toBe(true);
  });

  it('com rhythm: false não há nenhum evento de ritmo', () => {
    const { events } = autoPlay(7, { ...DEFAULT_CONFIG, rhythm: false }, false);
    const rhythmEvents = new Set(['MOMENTUM', 'PULSE_TIER', 'ZONE_ENTER', 'ZONE_EXIT', 'ZONE_CLASH', 'TIMEOUT_CALLED']);
    expect(events.filter((e) => rhythmEvents.has(e.t))).toEqual([]);
  });
});
