import { HIT_STOP_MS, type AnimStep } from '../match/timeline';
import type { Point } from './choreography';
import { FIELD_HEIGHT, FIELD_WIDTH } from './layout';

/**
 * Efeitos do campo, sem Phaser: cada passo vira um plano em dados e o FieldScene o aplica.
 * Espetáculo (partículas e zoom) só nos momentos raros; nas jogadas comuns há só hit-stop e inclinação.
 */

export type BurstKind = 'confetti' | 'shards' | 'sparks' | 'dust';
/** Onde a rajada ou o zoom acontece: a bola, o ponto do choque ou o QB. */
export type FxAnchor = 'ball' | 'clash' | 'qb';

export interface BurstPlan {
  kind: BurstKind;
  anchor: FxAnchor;
  count: number;
  /** cores da paleta (hex); o Phaser sorteia uma por partícula */
  colors: number[];
  speedMin: number;
  speedMax: number;
  /** graus; 270 = para cima */
  angleMin: number;
  angleMax: number;
  gravityY: number;
  /** ms */
  lifespan: number;
}

export interface ZoomPlan {
  scale: number;
  ms: number;
  anchor: FxAnchor;
}

export interface FxPlan {
  /** ms de pausa dos relógios do Phaser; 0 = nenhuma */
  hitStop: number;
  /** graus que o corpo do portador inclina no tackle (e volta); null = nenhum */
  tilt: number | null;
  zoom: ZoomPlan | null;
  burst: BurstPlan | null;
}

export interface FxContext {
  reduced: boolean;
  /** `(pointer: coarse)`: celular, com menos GPU de sobra */
  coarse: boolean;
}

export const MAX_PARTICLES = 24;
export const MAX_PARTICLES_COARSE = 12;

const YELLOW = 0xf8d030;
const RED = 0xf86858;
const PAPER = 0xf8f8f0;
const BLUE = 0x3058c0;
const GRAY = 0xc8c8c8;

const NONE: FxPlan = { hitStop: 0, tilt: null, zoom: null, burst: null };

type Burst = Omit<BurstPlan, 'count'>;
const CONFETTI: Burst = { kind: 'confetti', anchor: 'ball', colors: [YELLOW, PAPER, RED, BLUE], speedMin: 80, speedMax: 200, angleMin: 220, angleMax: 320, gravityY: 260, lifespan: 900 };
const SHARDS_RED: Burst = { kind: 'shards', anchor: 'ball', colors: [RED, PAPER], speedMin: 60, speedMax: 140, angleMin: 0, angleMax: 360, gravityY: 0, lifespan: 450 };
const SHARDS_YELLOW: Burst = { kind: 'shards', anchor: 'clash', colors: [YELLOW, PAPER], speedMin: 60, speedMax: 140, angleMin: 0, angleMax: 360, gravityY: 0, lifespan: 450 };
const SPARKS: Burst = { kind: 'sparks', anchor: 'ball', colors: [YELLOW, PAPER], speedMin: 40, speedMax: 100, angleMin: 0, angleMax: 360, gravityY: 0, lifespan: 350 };
const DUST: Burst = { kind: 'dust', anchor: 'qb', colors: [PAPER, GRAY], speedMin: 20, speedMax: 70, angleMin: 200, angleMax: 340, gravityY: 40, lifespan: 500 };

export function fxFor(step: AnimStep, ctx: FxContext): FxPlan {
  if (ctx.reduced) return NONE;
  const cap = ctx.coarse ? MAX_PARTICLES_COARSE : MAX_PARTICLES;
  const burst = (b: Burst, count: number): BurstPlan => ({ ...b, count: Math.min(count, cap) });
  switch (step.kind) {
    case 'CLASH':
      return { ...NONE, hitStop: HIT_STOP_MS, burst: step.mult === 4 ? burst(SHARDS_YELLOW, 16) : null };
    case 'TACKLE':
      return { ...NONE, tilt: 12 };
    case 'SACK':
      return { ...NONE, burst: burst(DUST, 12) };
    case 'TURNOVER':
      return { ...NONE, zoom: { scale: 1.1, ms: 200, anchor: 'ball' }, burst: burst(SHARDS_RED, 16) };
    case 'KICK':
      return step.good === true ? { ...NONE, burst: burst(SPARKS, 10) } : NONE;
    case 'BANNER':
      if (step.moment === 'TD') return { ...NONE, zoom: { scale: 1.12, ms: 300, anchor: 'ball' }, burst: burst(CONFETTI, 24) };
      if (step.moment === 'END') return { ...NONE, burst: burst(CONFETTI, 12) };
      return NONE;
    default:
      return NONE;
  }
}

const PAN_X = 40;
const PAN_Y = 80;

/** O pan da câmera fica numa faixa central: o banner, que fica no meio do campo, não sai de quadro. */
export function panTarget(p: Point): Point {
  const cx = FIELD_WIDTH / 2;
  const cy = FIELD_HEIGHT / 2;
  return {
    x: Math.min(cx + PAN_X, Math.max(cx - PAN_X, p.x)),
    y: Math.min(cy + PAN_Y, Math.max(cy - PAN_Y, p.y)),
  };
}
