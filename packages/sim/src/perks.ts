import { rngNext, pulseTier, type GameEvent, type XFactorId } from '@pfl/engine';
import { assignCaptains, withPerk } from './captains';
import { randomTeam } from './random-team';
import { playMatch, type MatchRecord } from './runner';

export interface MatchupResult {
  wins: number;
  games: number;
}

function sequence(seed: number): () => number {
  let rng = seed | 0;
  return () => {
    const r = rngNext(rng);
    rng = r.state;
    return Math.floor(r.value * 2 ** 31);
  };
}

/**
 * Isola um perk: o time com o capitão desse X-Factor contra o mesmo time sem capitães. As partidas vêm em
 * pares com os lados trocados e as mesmas seeds. `wins` = vitórias do time com o perk.
 */
export function perkMatchup(xFactor: XFactorId, games: number, seed: number): MatchupResult {
  const next = sequence(seed);
  let wins = 0;
  let played = 0;
  for (let pair = 0; played < games; pair++) {
    const base = randomTeam(next(), `Base ${pair}`).team;
    const boosted = withPerk(base, xFactor);
    const matchSeed = next();
    const botSeed = next();
    if (playMatch(boosted, base, matchSeed, botSeed).winner === 'A') wins += 1;
    played += 1;
    if (played < games) {
      if (playMatch(base, boosted, matchSeed, botSeed).winner === 'B') wins += 1;
      played += 1;
    }
  }
  return { wins, games: played };
}

/** Espelho: o mesmo time, com os dois capitães, contra ele mesmo. `wins` = vitórias do lado A. */
export function mirrorMatchup(games: number, seed: number): MatchupResult {
  const next = sequence(seed);
  let wins = 0;
  let played = 0;
  for (let pair = 0; played < games; pair++) {
    const team = assignCaptains(randomTeam(next(), `Espelho ${pair}`).team);
    const matchSeed = next();
    const botSeed = next();
    if (playMatch(team, team, matchSeed, botSeed).winner === 'A') wins += 1;
    played += 1;
    if (played < games) {
      if (playMatch(team, team, matchSeed + 1, botSeed + 1).winner === 'A') wins += 1;
      played += 1;
    }
  }
  return { wins, games: played };
}

/** Fração das jogadas feitas sob pulse nível 2. O MOMENTUM vem depois do PLAY, então o valor é o anterior à jogada. */
export function tier2Share(records: readonly MatchRecord[]): number {
  let plays = 0;
  let tier2 = 0;
  for (const rec of records) {
    let momentum = 0;
    for (const e of rec.events as readonly GameEvent[]) {
      if (e.t === 'PLAY') {
        plays += 1;
        if (pulseTier(momentum).tier === 2) tier2 += 1;
      } else if (e.t === 'MOMENTUM') {
        momentum = e.value;
      }
    }
  }
  return plays === 0 ? 0 : tier2 / plays;
}
