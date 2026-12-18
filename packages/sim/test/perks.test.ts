import { describe, it, expect } from 'vitest';
import type { GameEvent } from '@pfl/engine';
import { mirrorMatchup, perkMatchup, tier2Share } from '../src/perks';
import type { MatchRecord } from '../src/runner';

const record = (events: GameEvent[]): MatchRecord => ({ teams: { A: 'a', B: 'b' }, score: { A: 1, B: 0 }, winner: 'A', events });
const play = { t: 'PLAY' } as unknown as GameEvent;

describe('tier2Share', () => {
  it('conta as jogadas feitas com |momentum| ≥ 80 (o MOMENTUM vem depois do PLAY)', () => {
    const events: GameEvent[] = [
      play, { t: 'MOMENTUM', delta: 85, value: 85, reason: 'TOUCHDOWN' }, // 1ª jogada com 0
      play, { t: 'MOMENTUM', delta: -10, value: 75, reason: 'STREAK' }, //   2ª jogada com 85
      play, //                                                              3ª jogada com 75
    ];
    expect(tier2Share([record(events)])).toBeCloseTo(1 / 3);
  });

  it('sem jogadas devolve 0', () => {
    expect(tier2Share([record([])])).toBe(0);
  });
});

describe('perkMatchup e mirrorMatchup', () => {
  it('jogam o número pedido de partidas, de forma determinística', () => {
    const a = perkMatchup('TELEPATHIC_POCKET', 6, 3);
    expect(a.games).toBe(6);
    expect(a.wins).toBeGreaterThanOrEqual(0);
    expect(a.wins).toBeLessThanOrEqual(6);
    expect(perkMatchup('TELEPATHIC_POCKET', 6, 3)).toEqual(a);
    expect(mirrorMatchup(6, 3).games).toBe(6);
  });
});
