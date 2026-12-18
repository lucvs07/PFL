import { describe, it, expect } from 'vitest';
import { XFACTOR_IDS } from '@pfl/engine';
import { pairedMirrorMatchup, perkMatchup, tier2Share } from '../src/perks';
import { runSim } from '../src/runner';
import { wilsonInterval } from '../src/report';

// Portão do ritmo (spec do ritmo, seção 8). N e seed fixos → resultado determinístico.
const GAMES_PER_PERK = 1200;
const MIRROR_GAMES = 1200;
const SHARE_GAMES = 400;
const SEED = 2026;
/** um perk isolado não pode prejudicar nem decidir a partida: o IC 95% (Wilson) fica dentro desta faixa */
const PERK_LOW = 0.45;
const PERK_HIGH = 0.65;
/** espelho pareado: ritmo (com capitães) vs baseline (rhythm: false) nos mesmos elencos e seeds */
const MIRROR_DELTA_MAX = 0.04;
const MIRROR_CI_LIMIT = 0.06;
/** teto da fração de jogadas sob pulse nível 2 (calibrado na Task 10, Step 6) */
const TIER_2_SHARE_MAX = 0.25;

describe('portão do ritmo', () => {
  it.each([...XFACTOR_IDS])(
    '%s isolado: IC 95% da taxa de vitória dentro de 45–65%%',
    (xFactor) => {
      const { wins, games } = perkMatchup(xFactor, GAMES_PER_PERK, SEED);
      const [lo, hi] = wilsonInterval(wins, games);
      expect({ xFactor, lo, hi, ok: lo > PERK_LOW && hi < PERK_HIGH }).toMatchObject({ ok: true });
    },
    300_000,
  );

  it('espelho pareado: ritmo com capitães não introduz assimetria vs baseline (rhythm: false)', () => {
    const { delta, ci: [lo, hi] } = pairedMirrorMatchup(MIRROR_GAMES, SEED);
    expect(lo).toBeLessThanOrEqual(0);
    expect(hi).toBeGreaterThanOrEqual(0);
    expect(Math.abs(delta)).toBeLessThanOrEqual(MIRROR_DELTA_MAX);
    expect(lo).toBeGreaterThanOrEqual(-MIRROR_CI_LIMIT);
    expect(hi).toBeLessThanOrEqual(MIRROR_CI_LIMIT);
  }, 300_000);

  it(`no máximo ${TIER_2_SHARE_MAX * 100}% das jogadas acontecem sob pulse nível 2`, () => {
    const share = tier2Share(runSim({ games: SHARE_GAMES, seed: SEED, captains: true }));
    expect(share).toBeLessThanOrEqual(TIER_2_SHARE_MAX);
  }, 300_000);
});
