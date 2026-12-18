import type { Position, XFactorId, ZoneSide } from './model';

export const XFACTOR_IDS = [
  'TELEPATHIC_POCKET', 'OVERDRIVE_BREAKTHROUGH', 'SLIPSTREAM_SEPARATION', 'IMMOVABLE_WALL',
  'INTIMIDATE_RUSH', 'ENFORCER_STOMP', 'ISLAND_LOCKDOWN', 'PREDATOR_HAWK',
] as const satisfies readonly XFactorId[];

/** Lado e posição de cada perk (spec do ritmo, 4.1). TE e FB não têm perk. */
export const PERKS: Record<XFactorId, { side: ZoneSide; position: Position }> = {
  TELEPATHIC_POCKET: { side: 'offense', position: 'QB' },
  OVERDRIVE_BREAKTHROUGH: { side: 'offense', position: 'RB' },
  SLIPSTREAM_SEPARATION: { side: 'offense', position: 'WR' },
  IMMOVABLE_WALL: { side: 'offense', position: 'OL' },
  INTIMIDATE_RUSH: { side: 'defense', position: 'DL' },
  ENFORCER_STOMP: { side: 'defense', position: 'LB' },
  ISLAND_LOCKDOWN: { side: 'defense', position: 'CB' },
  PREDATOR_HAWK: { side: 'defense', position: 'S' },
};

/** Valores iniciais (spec do ritmo, 5.2 e 5.4); o portão de balanceamento os calibra (Task 10). */
export const RHYTHM_TUNING = {
  /** pulse nível 2: fator sobre o `edge` das corridas e sobre a razão de pressão */
  pressureEdge: 0.85,
  /** pulse nível 2: incompletude do ataque pressionado quando a razão de pressão é > 1 */
  pressureIncompletion: 1.15,
  slipstreamEdge: 1.15,
  slipstreamIncompletion: 0.5,
  intimidatePressure: 1.3,
  enforcerFumble: 1.2,
  islandRisk: 1.5,
  predatorEdge: 1.15,
  overdriveMinYards: 3,
};

export interface PerkCall {
  species: number;
  xFactor: XFactorId;
}

/**
 * O que o ritmo muda numa jogada. `pressed` só é preenchido no nível 2 do pulse (o nível 1 mexe só no timer
 * do servidor). `perks` traz os capitães que estão em zona; o `resolvePlay` só aplica o perk se a espécie
 * for ator da jogada.
 */
export interface PlayModifiers {
  pressed: 'offense' | 'defense' | null;
  perks: { offense?: PerkCall; defense?: PerkCall };
}

export const NEUTRAL_MODIFIERS: PlayModifiers = { pressed: null, perks: {} };
