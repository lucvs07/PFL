import type {
  Captains, FieldState, GameEvent, MomentumReason, OffenseCategory, PlayOutcome, PulseTier, RhythmState, TeamKey,
  XFactorId, ZoneExitCause, ZoneSide,
} from './model';
import type { DriveEnd } from './field';
import type { PlayModifiers } from './xfactors';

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

/** Pontos do spec do ritmo, 5.1. Valores iniciais a calibrar (Task 10). */
export const MOMENTUM_POINTS = {
  streak: [10, 20, 35],
  sack: 25,
  sackSuffered: 30,
  longConversion: 20,
  turnover: 40,
  touchdown: 40,
  downs: 30,
};
export const SACK_BIG_LOSS = 5;
export const LONG_CONVERSION_YARDS = 8;

/** O que `applyPlay` precisa saber de uma jogada resolvida (corrida ou passe, fora da conversão de 2). */
export interface PlayReport {
  offense: TeamKey;
  category: OffenseCategory;
  outcome: PlayOutcome;
  /** campo antes da jogada */
  field: FieldState;
  firstDown: boolean;
  end: DriveEnd['kind'] | null;
  captains: Record<TeamKey, Captains | undefined>;
}

const other = (k: TeamKey): TeamKey => (k === 'A' ? 'B' : 'A');
/** Pontos a favor de `team`: positivo para o A, negativo para o B. */
const toward = (team: TeamKey, points: number): number => (team === 'A' ? points : -points);

function momentumDeltas(rhythm: RhythmState, r: PlayReport): { delta: number; reason: MomentumReason }[] {
  const deltas: { delta: number; reason: MomentumReason }[] = [];
  const defense = other(r.offense);
  const { outcome, field } = r;

  const winner = outcome.read === 'WRONG' ? r.offense : outcome.read === 'RIGHT' ? defense : null;
  if (winner) {
    const count = rhythm.streak.team === winner ? rhythm.streak.count + 1 : 1;
    rhythm.streak = { team: winner, count };
    const table = MOMENTUM_POINTS.streak;
    deltas.push({ delta: toward(winner, table[Math.min(count, table.length) - 1]), reason: 'STREAK' });
  } else {
    rhythm.streak = { team: null, count: 0 };
  }

  if (outcome.kind === 'SACK') {
    if (-outcome.yards >= SACK_BIG_LOSS) deltas.push({ delta: toward(defense, MOMENTUM_POINTS.sack), reason: 'SACK' });
    deltas.push({ delta: toward(defense, MOMENTUM_POINTS.sackSuffered), reason: 'SACK_SUFFERED' });
  }
  if (r.firstDown && (field.down === 3 || field.down === 4) && field.yardsToGo >= LONG_CONVERSION_YARDS) {
    deltas.push({ delta: toward(r.offense, MOMENTUM_POINTS.longConversion), reason: 'LONG_CONVERSION' });
  }
  if (r.end === 'TURNOVER') deltas.push({ delta: toward(defense, MOMENTUM_POINTS.turnover), reason: 'TURNOVER' });
  if (r.end === 'TOUCHDOWN') deltas.push({ delta: toward(r.offense, MOMENTUM_POINTS.touchdown), reason: 'TOUCHDOWN' });
  if (r.end === 'DOWNS') deltas.push({ delta: toward(defense, MOMENTUM_POINTS.downs), reason: 'DOWNS' });
  return deltas;
}

function tierEvents(before: number, after: number): GameEvent[] {
  const a = pulseTier(before);
  const b = pulseTier(after);
  return a.dominant === b.dominant && a.tier === b.tier ? [] : [{ t: 'PULSE_TIER', dominant: b.dominant, tier: b.tier }];
}

export const ZONE_TRIGGER = 2;
const PASSES: readonly OffenseCategory[] = ['SHORT_PASS', 'DEEP_PASS', 'PLAY_ACTION', 'SCREEN'];
const RUNS: readonly OffenseCategory[] = ['RUN_INSIDE', 'RUN_OUTSIDE'];
const BIG_GAIN_YARDS = 20;

/** Progresso que a jogada dá ao perk (spec do ritmo, 5.3). 0 = a jogada não qualifica. */
export function zoneGain(perk: XFactorId, r: PlayReport): number {
  const o = r.outcome;
  const gain = o.kind === 'GAIN';
  switch (perk) {
    case 'TELEPATHIC_POCKET':
      return gain && PASSES.includes(r.category) && o.read === 'WRONG' ? 1 : 0;
    case 'OVERDRIVE_BREAKTHROUGH':
      return gain && RUNS.includes(r.category) && o.yards >= 10 ? 1 : 0;
    case 'SLIPSTREAM_SEPARATION':
      return gain && PASSES.includes(r.category) && (r.firstDown || r.end === 'TOUCHDOWN') ? 1 : 0;
    case 'IMMOVABLE_WALL':
      return (gain || o.kind === 'INCOMPLETE') && o.yards >= 0 ? 1 : 0;
    case 'INTIMIDATE_RUSH':
      if (o.kind === 'SACK') return 2;
      return gain && RUNS.includes(r.category) && o.yards <= 2 ? 1 : 0;
    case 'ENFORCER_STOMP':
      return gain && r.category === 'RUN_INSIDE' && o.yards <= 3 ? 1 : 0;
    case 'ISLAND_LOCKDOWN':
      return o.kind === 'INCOMPLETE' ? 1 : 0;
    case 'PREDATOR_HAWK':
      return gain && r.category === 'DEEP_PASS' ? 0 : 1;
  }
}

function exitCause(side: ZoneSide, r: PlayReport): ZoneExitCause | null {
  const o = r.outcome;
  if (side === 'offense') {
    const negative = o.kind === 'SACK' || o.kind === 'INTERCEPTION' || o.kind === 'FUMBLE' || (o.kind === 'GAIN' && o.yards < 0);
    return negative ? 'NEGATIVE_PLAY' : null;
  }
  return (o.kind === 'GAIN' && o.yards >= BIG_GAIN_YARDS) || r.end === 'TOUCHDOWN' ? 'BIG_GAIN' : null;
}

/** Atualiza as zonas dos dois capitães em campo. Saídas antes das entradas; o clash por último. */
function updateZones(rhythm: RhythmState, r: PlayReport): GameEvent[] {
  const exits: GameEvent[] = [];
  const enters: GameEvent[] = [];
  const defense = other(r.offense);
  const sides: { team: TeamKey; side: ZoneSide; actors: number[] }[] = [
    { team: r.offense, side: 'offense', actors: r.outcome.offActors },
    { team: defense, side: 'defense', actors: r.outcome.defActors },
  ];
  for (const { team, side, actors } of sides) {
    const captain = r.captains[team]?.[side];
    if (!captain) continue;
    const zone = rhythm.zone[team][side];
    if (zone.inZone) {
      const cause = exitCause(side, r);
      if (cause) {
        zone.inZone = false;
        zone.progress = 0;
        exits.push({ t: 'ZONE_EXIT', team, side, species: captain.species, cause });
      }
      continue;
    }
    if (!actors.includes(captain.species)) continue;
    const gain = zoneGain(captain.xFactor, r);
    zone.progress = gain > 0 ? Math.min(ZONE_TRIGGER, zone.progress + gain) : 0;
    if (zone.progress >= ZONE_TRIGGER) {
      zone.inZone = true;
      enters.push({ t: 'ZONE_ENTER', team, side, species: captain.species, xFactor: captain.xFactor });
    }
  }
  const events = [...exits, ...enters];
  const offCaptain = r.captains[r.offense]?.offense;
  const defCaptain = r.captains[defense]?.defense;
  if (r.outcome.perks?.clash && offCaptain && defCaptain) {
    events.push({ t: 'ZONE_CLASH', offense: offCaptain.species, defense: defCaptain.species });
  }
  return events;
}

/**
 * Momentum, sequência, zonas e pulse depois de uma jogada. Puro: não altera `prev`.
 * Ordem dos eventos: MOMENTUM (na ordem da tabela do spec 5.1), zona, PULSE_TIER.
 */
export function applyPlay(prev: RhythmState, report: PlayReport): { rhythm: RhythmState; events: GameEvent[] } {
  const rhythm = structuredClone(prev);
  const events: GameEvent[] = [];
  let running = rhythm.momentum;
  for (const { delta, reason } of momentumDeltas(rhythm, report)) {
    running += delta;
    events.push({ t: 'MOMENTUM', delta, value: clampMomentum(running), reason });
  }
  rhythm.momentum = clampMomentum(running);
  events.push(...updateZones(rhythm, report));
  events.push(...tierEvents(prev.momentum, rhythm.momentum));
  return { rhythm, events };
}

/**
 * Timeout do técnico (spec do ritmo, 5.5). O corte só vale se o momentum favorece o rival.
 * Ordem dos eventos: TIMEOUT_CALLED, MOMENTUM, ZONE_EXIT, PULSE_TIER.
 */
export function applyTimeout(
  prev: RhythmState,
  team: TeamKey,
  captains: Record<TeamKey, Captains | undefined>,
): { rhythm: RhythmState; events: GameEvent[] } {
  const rhythm = structuredClone(prev);
  const rival = other(team);
  rhythm.timeouts[team] -= 1;
  rhythm.calledThisSnap[team] = true;
  const events: GameEvent[] = [{ t: 'TIMEOUT_CALLED', team, remaining: rhythm.timeouts[team] }];

  const favorsRival = rival === 'A' ? rhythm.momentum > 0 : rhythm.momentum < 0;
  if (favorsRival) {
    const next = Math.trunc(rhythm.momentum / 2);
    events.push({ t: 'MOMENTUM', delta: next - rhythm.momentum, value: next, reason: 'TIMEOUT' });
    rhythm.momentum = next;
  }
  if (rhythm.streak.team === rival) rhythm.streak = { team: null, count: 0 };
  for (const side of ['offense', 'defense'] as const) {
    const zone = rhythm.zone[rival][side];
    const captain = captains[rival]?.[side];
    if (!zone.inZone) continue;
    zone.inZone = false;
    zone.progress = 0;
    if (captain) events.push({ t: 'ZONE_EXIT', team: rival, side, species: captain.species, cause: 'TIMEOUT' });
  }
  events.push(...tierEvents(prev.momentum, rhythm.momentum));
  return { rhythm, events };
}

/** O que o ritmo muda na próxima jogada (pulse nível 2 e perks dos capitães em zona). */
export function modifiersFor(
  rhythm: RhythmState,
  offense: TeamKey,
  captains: Record<TeamKey, Captains | undefined>,
): PlayModifiers {
  const { dominant, tier } = pulseTier(rhythm.momentum);
  const pressedTeam = dominant && tier === 2 ? other(dominant) : null;
  const perks: PlayModifiers['perks'] = {};
  const defense = other(offense);
  const off = captains[offense]?.offense;
  const def = captains[defense]?.defense;
  if (off && rhythm.zone[offense].offense.inZone) perks.offense = { species: off.species, xFactor: off.xFactor };
  if (def && rhythm.zone[defense].defense.inZone) perks.defense = { species: def.species, xFactor: def.xFactor };
  return { pressed: pressedTeam === null ? null : pressedTeam === offense ? 'offense' : 'defense', perks };
}

export interface CaptainView {
  species: number;
  xFactor: XFactorId;
  progress: number;
  inZone: boolean;
}

/** Visão pública do ritmo: os dois jogadores veem tudo, como no futebol. */
export interface RhythmView {
  momentum: number;
  dominant: TeamKey | null;
  tier: PulseTier;
  timeouts: Record<TeamKey, number>;
  calledThisSnap: Record<TeamKey, boolean>;
  captains: Record<TeamKey, Record<ZoneSide, CaptainView | null>>;
}

export function rhythmView(rhythm: RhythmState, captains: Record<TeamKey, Captains | undefined>): RhythmView {
  const captainView = (team: TeamKey, side: ZoneSide): CaptainView | null => {
    const c = captains[team]?.[side];
    return c ? { species: c.species, xFactor: c.xFactor, ...rhythm.zone[team][side] } : null;
  };
  return {
    ...pulseTier(rhythm.momentum),
    momentum: rhythm.momentum,
    timeouts: { ...rhythm.timeouts },
    calledThisSnap: { ...rhythm.calledThisSnap },
    captains: {
      A: { offense: captainView('A', 'offense'), defense: captainView('A', 'defense') },
      B: { offense: captainView('B', 'offense'), defense: captainView('B', 'defense') },
    },
  };
}
