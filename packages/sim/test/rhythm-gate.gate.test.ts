import { describe, it, expect } from 'vitest';
import { XFACTOR_IDS } from '@pfl/engine';
import { mirrorMatchup, perkMatchup, tier2Share } from '../src/perks';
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
/** espelho: mesma faixa 45–55% do portão de balanceamento (A sempre recebe a 1ª posse e B a última; sem ritmo o baseline na seed 2026 já é 46,42% [43,61–49,25%]) */
const MIRROR_LOW = 0.45;
const MIRROR_HIGH = 0.55;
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

  it('espelho com capitães: o IC 95% do lado A cruza a faixa 45–55% (sem assimetria do ritmo)', () => {
    const { wins, games } = mirrorMatchup(MIRROR_GAMES, SEED);
    const [lo, hi] = wilsonInterval(wins, games);
    expect(lo).toBeLessThanOrEqual(MIRROR_HIGH);
    expect(hi).toBeGreaterThanOrEqual(MIRROR_LOW);
  }, 300_000);

  it(`no máximo ${TIER_2_SHARE_MAX * 100}% das jogadas acontecem sob pulse nível 2`, () => {
    const share = tier2Share(runSim({ games: SHARE_GAMES, seed: SEED, captains: true }));
    expect(share).toBeLessThanOrEqual(TIER_2_SHARE_MAX);
  }, 300_000);
});
