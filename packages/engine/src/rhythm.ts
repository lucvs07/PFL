import type { PulseTier, RhythmState, TeamKey } from './model';

export const MOMENTUM_LIMIT = 100;
export const TIER_1_AT = 50;
export const TIER_2_AT = 80;
export const TIMEOUTS_PER_MATCH = 2;

export const clampMomentum = (value: number): number => Math.max(-MOMENTUM_LIMIT, Math.min(MOMENTUM_LIMIT, value));

export function initialRhythm(): RhythmState {
  const side = () => ({ offense: { progress: 0, inZone: false }, defense: { progress: 0, inZone: false } });
  return {
    momentum: 0,
    streak: { team: null, count: 0 },
    zone: { A: side(), B: side() },
    timeouts: { A: TIMEOUTS_PER_MATCH, B: TIMEOUTS_PER_MATCH },
    calledThisSnap: { A: false, B: false },
  };
}

/** Quem domina e em que nível. O time pressionado é o adversário do dominante. */
export function pulseTier(momentum: number): { dominant: TeamKey | null; tier: PulseTier } {
  const size = Math.abs(momentum);
  const tier: PulseTier = size >= TIER_2_AT ? 2 : size >= TIER_1_AT ? 1 : 0;
  return { dominant: tier === 0 ? null : momentum > 0 ? 'A' : 'B', tier };
}
