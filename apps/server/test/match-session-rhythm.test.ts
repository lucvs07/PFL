import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Team, TeamKey } from '@pfl/engine';
import { PULSE_PLAYCALL_CUT_SECONDS } from '@pfl/protocol';
import { MatchSession } from '../src/match-session';
import { realScheduler, resolveTimings } from '../src/timings';
import { electricTeam } from './fixtures';
import { failOnConsoleError, recorder } from './helpers';

const T0 = 1_000_000;
const KEYS = ['A', 'B'] as const;
const teams = (): Record<TeamKey, Team> => ({ A: electricTeam('A'), B: electricTeam('B') });

function setup() {
  const rec = recorder();
  const session = new MatchSession(teams(), 42, {
    scheduler: realScheduler,
    timings: resolveTimings(),
    send: rec.send,
    isAbsent: () => false,
    onEnd: () => {},
  });
  session.start();
  return { session, rec };
}
const toPlaycall = (session: MatchSession): number => {
  const turnId = session.state.turnId;
  session.handle('A', { kind: 'formation', turnId, formation: 'PISTOL' });
  session.handle('B', { kind: 'package', turnId, package: 'BASE' });
  return turnId;
};

failOnConsoleError();
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('play:timeout', () => {
  it('corta o momentum, avisa os dois com match:reveal e mantém fase, turno e deadline', () => {
    const { session, rec } = setup();
    session.state.rhythm.momentum = 85; // A domina; o B chama
    const turnId = session.state.turnId;
    const deadline = session.deadline;
    rec.clear();
    session.handle('B', { kind: 'timeout', turnId });
    for (const k of KEYS) {
      const reveal = rec.last(k, 'match:reveal')!;
      expect(reveal.events.map((e) => e.t)).toContain('TIMEOUT_CALLED');
      const phase = rec.last(k, 'match:phase')!;
      expect(phase.phase).toBe('FORMATION');
      expect(phase.turnId).toBe(turnId);
      expect(phase.deadline).toBe(deadline);
      expect(phase.view.rhythm.momentum).toBe(42);
      expect(phase.view.rhythm.timeouts.B).toBe(1);
    }
  });

  it('timeout recusado pelo motor vira ENGINE_ERROR só para quem chamou; turno velho vira STALE_TURN', () => {
    const { session, rec } = setup();
    const turnId = session.state.turnId;
    session.handle('B', { kind: 'timeout', turnId });
    rec.clear();
    session.handle('B', { kind: 'timeout', turnId }); // já usou neste snap
    expect(rec.all('B', 'error').map((e) => e.code)).toEqual(['ENGINE_ERROR']);
    expect(rec.all('A', 'error')).toEqual([]);
    session.handle('A', { kind: 'timeout', turnId: turnId + 5 });
    expect(rec.all('A', 'error').map((e) => e.code)).toEqual(['STALE_TURN']);
  });
});

describe('corte do PLAYCALL pelo pulse', () => {
  const cut = PULSE_PLAYCALL_CUT_SECONDS * 1000;

  it('o jogador pressionado vê um deadline 2 s menor; o outro, o cheio', () => {
    const { session, rec } = setup();
    session.state.rhythm.momentum = -60; // B domina, A é pressionado
    toPlaycall(session);
    expect(rec.last('A', 'match:phase')!.phase).toBe('PLAYCALL');
    expect(rec.last('A', 'match:phase')!.deadline).toBe(T0 + 8000 - cut);
    expect(rec.last('B', 'match:phase')!.deadline).toBe(T0 + 8000);
  });

  it('sem pulse, os dois veem o deadline cheio', () => {
    const { session, rec } = setup();
    toPlaycall(session);
    expect(rec.last('A', 'match:phase')!.deadline).toBe(T0 + 8000);
    expect(rec.last('B', 'match:phase')!.deadline).toBe(T0 + 8000);
  });

  it('ao vencer o prazo curto, só o padrão do pressionado é jogado; a jogada espera o outro', () => {
    const { session, rec } = setup();
    session.state.rhythm.momentum = -60;
    const turnId = toPlaycall(session);
    vi.advanceTimersByTime(8000 - cut);
    expect(session.state.phase).toBe('PLAYCALL');
    expect(session.state.cards.offense).toBe('basic_run'); // A ataca e é o pressionado
    expect(session.state.cards.defense).toBeNull();
    expect(rec.last('B', 'match:phase')!.view.opponentHasChosen).toBe(true);
    expect(session.state.turnId).toBe(turnId);
    // o prazo cheio resolve a jogada com o padrão do B
    vi.advanceTimersByTime(cut);
    expect(rec.last('A', 'match:result')).toBeDefined();
  });

  it('se o outro já escolheu, o prazo curto do pressionado resolve a jogada', () => {
    const { session, rec } = setup();
    session.state.rhythm.momentum = -60;
    const turnId = toPlaycall(session);
    session.handle('B', { kind: 'card', turnId, cardId: 'basic_defense' });
    vi.advanceTimersByTime(8000 - cut);
    expect(rec.last('A', 'match:result')).toBeDefined();
  });

  it('o pressionado que escolhe a tempo não dispara o prazo curto', () => {
    const { session, rec } = setup();
    session.state.rhythm.momentum = -60;
    const turnId = toPlaycall(session);
    session.handle('A', { kind: 'card', turnId, cardId: 'basic_pass' });
    vi.advanceTimersByTime(8000 - cut + 100);
    expect(rec.last('A', 'match:result')).toBeUndefined();
    expect(session.state.cards.defense).toBeNull();
  });

  it('o resync no meio do PLAYCALL reenvia o deadline cortado', () => {
    const { session, rec } = setup();
    session.state.rhythm.momentum = -60;
    toPlaycall(session);
    vi.advanceTimersByTime(1000);
    rec.clear();
    session.sendCurrent('A');
    expect(rec.last('A', 'match:phase')!.deadline).toBe(T0 + 8000 - cut);
  });
});
