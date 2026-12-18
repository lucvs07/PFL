import type { PulseTier } from '@pfl/engine';
import type { Stage } from '../match/matchState';

export const AURA_KEYS = ['zone-aura-0', 'zone-aura-1'] as const;
/** cada quadro da aura dura 360 ms */
export const AURA_FRAME_MS = 360;
export const CLASH_BANNER = 'CHOQUE DE CAPITÃES';

type Side = 'offense' | 'defense';
const other = (k: 'A' | 'B'): 'A' | 'B' => (k === 'A' ? 'B' : 'A');

/** O jogador (lado + espécie) tem aura? Confere o time: o lado "offense" é do time que ataca no estágio. */
export function hasAura(stage: Stage, side: Side, id: number): boolean {
  const team = side === 'offense' ? stage.offenseTeam : other(stage.offenseTeam);
  return (stage.auras ?? []).some((a) => a.team === team && a.side === side && a.id === id);
}

export const zoneBannerText = (name: string): string => `NA ZONA: ${name.toUpperCase()}`;
export const pulseBannerText = (tier: PulseTier): string => (tier === 2 ? 'CALDEIRÃO HOSTIL' : 'PRESSÃO TÁTICA');
