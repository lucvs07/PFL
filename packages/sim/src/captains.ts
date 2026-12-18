import { PERKS, XFACTOR_IDS, slotPosition, type Captains, type SlotId, type Team, type XFactorId } from '@pfl/engine';

const OFFENSE_PERKS = XFACTOR_IDS.filter((id) => PERKS[id].side === 'offense');
const DEFENSE_PERKS = XFACTOR_IDS.filter((id) => PERKS[id].side === 'defense');

/** Titular (primeiro do depth chart) da primeira vaga da posição do perk; null se o time não tem a vaga. */
export function starterAt(team: Team, xFactor: XFactorId): number | null {
  const position = PERKS[xFactor].position;
  for (const [slot, ids] of Object.entries(team.depth) as [SlotId, number[] | undefined][]) {
    if (slotPosition(slot) === position && ids && ids.length > 0) return ids[0];
  }
  return null;
}

/** Cópia do time com só o capitão desse perk (o outro lado vazio): isola o efeito de um X-Factor. */
export function withPerk(team: Team, xFactor: XFactorId): Team {
  const species = starterAt(team, xFactor);
  if (species === null) return { ...team, captains: undefined };
  return { ...team, captains: { [PERKS[xFactor].side]: { species, xFactor } } as Captains };
}

/**
 * Capitães escolhidos só pelo elenco (hash determinístico), sem consumir RNG: assim a geração de times
 * do simulador não muda quando os capitães são ligados.
 */
export function assignCaptains(team: Team): Team {
  const hash = team.roster.reduce((acc, id) => (Math.imul(acc, 31) + id) | 0, 7) >>> 0;
  const offensePerk = OFFENSE_PERKS[hash % OFFENSE_PERKS.length];
  const defensePerk = DEFENSE_PERKS[(hash >>> 8) % DEFENSE_PERKS.length];
  const captains: Captains = {};
  const offense = starterAt(team, offensePerk);
  const defense = starterAt(team, defensePerk);
  if (offense !== null) captains.offense = { species: offense, xFactor: offensePerk };
  if (defense !== null) captains.defense = { species: defense, xFactor: defensePerk };
  return { ...team, captains };
}
