import type { PlayerView, PulseTier, RhythmView, TeamKey, XFactorId, ZoneSide } from '@pfl/engine';
import { PHASE_SECONDS, PULSE_PLAYCALL_CUT_SECONDS } from '@pfl/protocol';
import { handEntries } from '../match/matchState';

const other = (k: TeamKey): TeamKey => (k === 'A' ? 'B' : 'A');

/** Tempo do PLAYCALL do jogador pressionado (o servidor corta o prazo; ver a Parte 1). */
export const PRESSED_PLAYCALL_SECONDS = PHASE_SECONDS.PLAYCALL - PULSE_PLAYCALL_CUT_SECONDS;

export function pressureFor(r: RhythmView, you: TeamKey): { tier: PulseTier; youPressed: boolean } {
  const pressed = r.dominant ? other(r.dominant) : null;
  return { tier: r.tier, youPressed: pressed === you };
}

export interface GaugeModel {
  valueA: number;
  valueB: number;
  /** 0 a 1: fração da metade da trilha */
  ratioA: number;
  ratioB: number;
  tier: PulseTier;
  dominant: TeamKey | null;
  youPressed: boolean;
  themPressed: boolean;
  valueText: string;
  statusText: string;
}

function statusFor(tier: PulseTier, youPressed: boolean): string {
  if (tier === 0) return 'Equilíbrio.';
  if (tier === 1) {
    return youPressed
      ? `Pressão tática contra você: ${PRESSED_PLAYCALL_SECONDS} s para jogar.`
      : `Seu time pressiona: o adversário tem ${PRESSED_PLAYCALL_SECONDS} s.`;
  }
  return youPressed ? 'Caldeirão hostil contra você: corridas e pressão da linha pioram.' : 'Caldeirão hostil contra o adversário.';
}

export function gaugeModel(r: RhythmView, you: TeamKey, names: Record<TeamKey, string>): GaugeModel {
  const valueA = Math.max(0, r.momentum);
  const valueB = Math.max(0, -r.momentum);
  const { youPressed } = pressureFor(r, you);
  const themPressed = r.dominant !== null && !youPressed;
  const level = r.tier === 0 ? 'sem pressão' : `nível ${r.tier}`;
  return {
    valueA,
    valueB,
    ratioA: valueA / 100,
    ratioB: valueB / 100,
    tier: r.tier,
    dominant: r.dominant,
    youPressed,
    themPressed,
    valueText: r.momentum === 0 ? 'Momentum neutro' : `Momentum ${Math.abs(r.momentum)} a favor de ${names[r.momentum > 0 ? 'A' : 'B']}, ${level}`,
    statusText: statusFor(r.tier, youPressed),
  };
}

/** Tremor curto no início do PLAYCALL de quem está no nível 2 do pulse. */
export function shakeActive(view: PlayerView): boolean {
  const { tier, youPressed } = pressureFor(view.rhythm, view.you);
  return youPressed && tier === 2 && view.phase === 'PLAYCALL';
}

/** Chave (de `handEntries`) da carta da mão cujo tooltip fica sob névoa; nunca uma básica. */
export function foggedCardKey(view: PlayerView): string | null {
  const { tier, youPressed } = pressureFor(view.rhythm, view.you);
  if (!youPressed || tier < 1 || view.phase !== 'PLAYCALL') return null;
  const hand = handEntries(view).filter((e) => e.source === 'HAND');
  return hand.length === 0 ? null : hand[view.turnId % hand.length].key;
}

export interface TimeoutState {
  enabled: boolean;
  /** por que está desabilitado; null quando habilitado */
  reason: string | null;
  /** o que o timeout faria agora */
  effect: string;
}

export function timeoutState(view: PlayerView, animating: boolean): TimeoutState {
  const r = view.rhythm;
  const rival = other(view.you);
  const rivalLeads = rival === 'A' ? r.momentum > 0 : r.momentum < 0;
  const rivalCaptains = [r.captains[rival].offense, r.captains[rival].defense];
  const clearsZone = rivalCaptains.some((c) => c?.inZone);
  const effect =
    rivalLeads && clearsZone
      ? 'Corta o momentum dele pela metade e tira os capitães dele da zona.'
      : rivalLeads
        ? 'Corta o momentum dele pela metade.'
        : clearsZone
          ? 'Tira os capitães dele da zona.'
          : 'Sem efeito agora. Guarde o timeout.';
  const betweenPlays = (view.phase === 'FORMATION' || view.phase === 'PACKAGE') && !animating;
  if (!betweenPlays) return { enabled: false, reason: 'Disponível entre as jogadas', effect };
  if (r.timeouts[view.you] <= 0) return { enabled: false, reason: 'Sem timeouts', effect };
  if (r.calledThisSnap[view.you]) return { enabled: false, reason: 'Você já chamou timeout neste snap', effect };
  return { enabled: true, reason: null, effect };
}

export interface ZoneChip {
  team: TeamKey;
  side: ZoneSide;
  species: number;
  xFactor: XFactorId;
  progress: number;
  inZone: boolean;
}

export function zoneChips(r: RhythmView): ZoneChip[] {
  const chips: ZoneChip[] = [];
  for (const team of ['A', 'B'] as const) {
    for (const side of ['offense', 'defense'] as const) {
      const c = r.captains[team][side];
      if (c) chips.push({ team, side, species: c.species, xFactor: c.xFactor, progress: c.progress, inZone: c.inZone });
    }
  }
  return chips;
}
