// Tipos de domínio do PFL. Todas as outras partes do motor importam daqui.

export const POKEMON_TYPES = [
  'normal', 'fire', 'water', 'grass', 'electric', 'ice', 'fighting', 'poison',
  'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon',
] as const;
export type PokemonType = (typeof POKEMON_TYPES)[number];

export interface Stats {
  hp: number;
  attack: number;
  defense: number;
  spAttack: number;
  spDefense: number;
  speed: number;
}
export type StatKey = keyof Stats;

export interface Species {
  id: number;
  name: string;
  types: PokemonType[];
  stats: Stats;
}

export type Position = 'QB' | 'OL' | 'RB' | 'WR' | 'TE' | 'FB' | 'DL' | 'LB' | 'CB' | 'S';
export type OffenseSlot = 'QB' | 'OL1' | 'OL2' | 'OL3' | 'RB' | 'WR1' | 'WR2' | 'WR3' | 'TE' | 'FB';
export type DefenseSlot = 'DL1' | 'DL2' | 'DL3' | 'LB1' | 'LB2' | 'CB1' | 'CB2' | 'CB3' | 'S1' | 'S2';
export type SlotId = OffenseSlot | DefenseSlot;
export type FormationId = 'PISTOL' | 'HEAVY' | 'SPREAD' | 'DOUBLE';
export type PackageId = 'BASE' | 'HEAVY_D' | 'NICKEL' | 'DIME';
/** vaga → id da espécie em campo */
export type Lineup = Partial<Record<SlotId, number>>;

export type OffenseCategory = 'RUN_INSIDE' | 'RUN_OUTSIDE' | 'SHORT_PASS' | 'DEEP_PASS' | 'SCREEN' | 'PLAY_ACTION';
export type DefenseCategory = 'RUN_STUFF' | 'BLITZ' | 'MAN' | 'ZONE_SHORT' | 'ZONE_DEEP' | 'BASE_D';
export type SpecialCategory = 'PUNT' | 'FIELD_GOAL';
export type CardSide = 'OFFENSE' | 'DEFENSE';
export type CardOrigin = 'BASIC' | 'TYPE' | 'SIGNATURE' | 'SPECIAL';

/** Exige `count` (padrão 1) Pokémon na posição que tenham um dos tipos e/ou sejam uma das espécies. */
export interface Requirement {
  position: Position;
  types?: PokemonType[];
  species?: number[];
  count?: number;
}

export interface Card {
  id: string;
  name: string;
  side: CardSide;
  category: OffenseCategory | DefenseCategory | SpecialCategory;
  origin: CardOrigin;
  element: PokemonType | null;
  requirements: Requirement[];
  /** Sobrescreve as jardas base da categoria. */
  baseYards?: number;
}

export interface Team {
  name: string;
  roster: number[];
  specialist: number;
  depth: Partial<Record<SlotId, number[]>>;
  keepOnField: number[];
  offenseDeck: string[];
  defenseDeck: string[];
  /** Capitães de X-Factor (opcional): um ofensivo e um defensivo, cada lado também opcional. */
  captains?: Captains;
}

export interface TeamError {
  code: string;
  detail?: string;
}

export type TeamKey = 'A' | 'B';
export type XFactorId =
  | 'TELEPATHIC_POCKET'
  | 'OVERDRIVE_BREAKTHROUGH'
  | 'SLIPSTREAM_SEPARATION'
  | 'IMMOVABLE_WALL'
  | 'INTIMIDATE_RUSH'
  | 'ENFORCER_STOMP'
  | 'ISLAND_LOCKDOWN'
  | 'PREDATOR_HAWK';
export interface Captain {
  species: number;
  xFactor: XFactorId;
}
export interface Captains {
  offense?: Captain;
  defense?: Captain;
}
export type PulseTier = 0 | 1 | 2;
export type ZoneSide = 'offense' | 'defense';
export interface ZoneProgress {
  progress: number;
  inZone: boolean;
}
export interface RhythmState {
  /** -100 a +100: positivo a favor do A, negativo a favor do B */
  momentum: number;
  streak: { team: TeamKey | null; count: number };
  zone: Record<TeamKey, Record<ZoneSide, ZoneProgress>>;
  /** timeouts restantes de cada time */
  timeouts: Record<TeamKey, number>;
  /** o time já chamou timeout neste snap */
  calledThisSnap: Record<TeamKey, boolean>;
}
export type MomentumReason =
  | 'STREAK' | 'SACK' | 'SACK_SUFFERED' | 'LONG_CONVERSION' | 'TURNOVER' | 'TOUCHDOWN' | 'DOWNS' | 'TIMEOUT';
export type ZoneExitCause = 'NEGATIVE_PLAY' | 'BIG_GAIN' | 'TIMEOUT';
/** Resultado da leitura do ponto de vista da defesa. */
export type ReadResult = 'RIGHT' | 'NEUTRAL' | 'WRONG';

export interface FieldState {
  down: number;
  yardsToGo: number;
  /** 0 = própria end zone do ataque, 100 = end zone adversária */
  ballOn: number;
}

export interface FatigueState {
  levels: Record<number, number>;
  resting: number[];
}

export interface DeckState {
  draw: string[];
  hand: string[];
  discard: string[];
}

export type Phase = 'FORMATION' | 'PACKAGE' | 'PLAYCALL' | 'CONVERSION' | 'MATCH_END';

export type Action =
  | { type: 'FORMATION'; team: TeamKey; formation: FormationId }
  | { type: 'PACKAGE'; team: TeamKey; package: PackageId }
  | { type: 'CARD'; team: TeamKey; cardId: string }
  | { type: 'CONVERSION'; team: TeamKey; choice: 'PAT' | 'TWO' }
  | { type: 'SET_DEPTH'; team: TeamKey; depth: Team['depth']; keepOnField: number[] }
  /** Estouro de timer. Em PLAYCALL, com `team`, só preenche o padrão desse time. */
  | { type: 'TIMEOUT'; team?: TeamKey }
  /** Timeout do técnico (spec do ritmo, 5.5). */
  | { type: 'USE_TIMEOUT'; team: TeamKey };

export type PlayKind = 'GAIN' | 'SACK' | 'INCOMPLETE' | 'INTERCEPTION' | 'FUMBLE';

export interface PlayOutcome {
  kind: PlayKind;
  /** GAIN/SACK: jardas; INTERCEPTION/FUMBLE: distância da linha até o ponto do turnover */
  yards: number;
  bigPlay: boolean;
  read: ReadResult;
  offActors: number[];
  defActors: number[];
  offTypeMult: number;
  defTypeMult: number;
  /** multiplicador da leitura aplicado às jardas (1,6 / 1,0 / 0,4) */
  readFactor: number;
  /** razão de stats ataque/defesa, já limitada a [0,6; 1,4] */
  statFactor: number;
  /** fator de variância sorteado, em [1 − v; 1 + v] */
  varianceFactor: number;
  /** Perks aplicados na jogada; ausente quando nenhum capitão em zona foi ator. `clash`: os dois se anularam. */
  perks?: { offense?: XFactorId; defense?: XFactorId; clash?: boolean };
}

export type GameEvent =
  | { t: 'DRIVE_START'; offense: TeamKey; ballOn: number; possession: number; overtimeRound: number }
  | { t: 'FORMATION'; team: TeamKey; formation: FormationId; lineup: Lineup }
  | { t: 'PACKAGE'; team: TeamKey; package: PackageId; lineup: Lineup }
  | { t: 'CARDS'; offense: string; defense: string; read: ReadResult }
  | { t: 'PLAY'; outcome: PlayOutcome }
  | { t: 'PUNT'; distance: number }
  | { t: 'FIELD_GOAL'; distance: number; good: boolean }
  | { t: 'FIRST_DOWN' }
  | { t: 'TOUCHDOWN'; team: TeamKey }
  | { t: 'SAFETY'; team: TeamKey }
  | { t: 'CONVERSION'; team: TeamKey; choice: 'PAT' | 'TWO'; good: boolean }
  | { t: 'TURNOVER_ON_DOWNS' }
  | { t: 'TURNOVER'; kind: 'INTERCEPTION' | 'FUMBLE' }
  | { t: 'OVERTIME'; round: number }
  | { t: 'MATCH_END'; score: Record<TeamKey, number> }
  | { t: 'MOMENTUM'; delta: number; value: number; reason: MomentumReason }
  | { t: 'PULSE_TIER'; dominant: TeamKey | null; tier: PulseTier }
  | { t: 'ZONE_ENTER'; team: TeamKey; side: ZoneSide; species: number; xFactor: XFactorId }
  | { t: 'ZONE_EXIT'; team: TeamKey; side: ZoneSide; species: number; cause: ZoneExitCause }
  | { t: 'ZONE_CLASH'; offense: number; defense: number }
  | { t: 'TIMEOUT_CALLED'; team: TeamKey; remaining: number };
