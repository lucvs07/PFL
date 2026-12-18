import { PERKS, XFACTOR_IDS, slotPosition, type Captains, type SlotId, type Team, type XFactorId } from '@pfl/engine';
import type { TeamDraft } from './draft';

export const OFFENSE_PERKS: readonly XFactorId[] = XFACTOR_IDS.filter((id) => PERKS[id].side === 'offense');
export const DEFENSE_PERKS: readonly XFactorId[] = XFACTOR_IDS.filter((id) => PERKS[id].side === 'defense');

/** Pokémon do depth chart (sem repetir, na ordem) em alguma vaga da posição do perk. */
export function candidatesFor(depth: Team['depth'], xFactor: XFactorId): number[] {
  const position = PERKS[xFactor].position;
  const ids: number[] = [];
  for (const [slot, list] of Object.entries(depth) as [SlotId, number[] | undefined][]) {
    if (slotPosition(slot) !== position) continue;
    for (const id of list ?? []) if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** Remove os capitães que saíram do elenco ou da posição do perk. Devolve o mesmo rascunho se nada mudou. */
export function pruneCaptains(d: TeamDraft): TeamDraft {
  if (!d.captains) return d;
  const kept: Captains = {};
  for (const side of ['offense', 'defense'] as const) {
    const c = d.captains[side];
    if (c && d.roster.includes(c.species) && candidatesFor(d.depth, c.xFactor).includes(c.species)) kept[side] = c;
  }
  const same = kept.offense === d.captains.offense && kept.defense === d.captains.defense;
  if (same) return d;
  return { ...d, captains: kept.offense || kept.defense ? kept : undefined };
}
