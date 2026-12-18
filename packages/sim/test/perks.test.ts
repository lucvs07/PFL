import { describe, it, expect } from 'vitest';
import type { GameEvent } from '@pfl/engine';
import { mirrorMatchup, pairedDeltaCI, pairedMirrorMatchup, perkMatchup, tier2Share } from '../src/perks';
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

describe('pairedDeltaCI e pairedMirrorMatchup', () => {
  it('calcula delta, erro padrão e IC 95% pareado em diferenças {-1, 0, +1}', () => {
    // diffs = [+1, +1, -1, 0] → média = 0.25, variância amostral = (0.5625 + 0.5625 + 1.5625 + 0.0625) / 3 = 2.75 / 3
    const stats = pairedDeltaCI([1, 1, -1, 0]);
    const expectedSe = Math.sqrt(2.75 / 3 / 4);
    expect(stats.games).toBe(4);
    expect(stats.delta).toBeCloseTo(0.25, 10);
    expect(stats.se).toBeCloseTo(expectedSe, 10);
    expect(stats.ci[0]).toBeCloseTo(0.25 - 1.96 * expectedSe, 10);
    expect(stats.ci[1]).toBeCloseTo(0.25 + 1.96 * expectedSe, 10);
  });

  it('trata listas vazia, unitária e constante sem NaN', () => {
    expect(pairedDeltaCI([])).toEqual({ games: 0, delta: 0, se: 0, ci: [0, 0] });
    expect(pairedDeltaCI([1])).toEqual({ games: 1, delta: 1, se: 0, ci: [1, 1] });
    expect(pairedDeltaCI([0, 0, 0, 0])).toEqual({ games: 4, delta: 0, se: 0, ci: [0, 0] });
  });

  it('pairedMirrorMatchup roda de forma determinística e mantém delta = (rhythmWins - baselineWins) / games', () => {
    const res = pairedMirrorMatchup(6, 3);
    expect(res.games).toBe(6);
    expect(res.delta).toBeCloseTo((res.rhythmWins - res.baselineWins) / res.games, 10);
    expect(res.ci[0]).toBeLessThanOrEqual(res.delta);
    expect(res.ci[1]).toBeGreaterThanOrEqual(res.delta);
    expect(pairedMirrorMatchup(6, 3)).toEqual(res);
  });
});
