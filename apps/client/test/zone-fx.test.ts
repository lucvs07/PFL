import { describe, expect, it } from 'vitest';
import type { Stage } from '../src/match/matchState';
import { AURA_FRAME_MS, AURA_KEYS, CLASH_BANNER, hasAura, pulseBannerText, zoneBannerText } from '../src/phaser/zoneFx';

const stage = (over: Partial<Stage> = {}): Stage => ({
  turnId: 1, offenseTeam: 'A', ballOn: 50, yardsToGo: 10, lineups: { offense: {}, defense: {} }, fatigue: { A: {}, B: {} }, ...over,
});

describe('hasAura', () => {
  const auras = [
    { team: 'A', side: 'offense', id: 63 },
    { team: 'B', side: 'defense', id: 66 },
  ] as const;

  it('vale para o time que está de fato naquele lado', () => {
    expect(hasAura(stage({ auras: [...auras] }), 'offense', 63)).toBe(true);
    expect(hasAura(stage({ auras: [...auras] }), 'defense', 66)).toBe(true);
  });

  it('a mesma espécie do outro time não ganha aura', () => {
    // B ataca: o lado "offense" é do B, então a aura do A (offense, 63) não vale
    expect(hasAura(stage({ offenseTeam: 'B', auras: [...auras] }), 'offense', 63)).toBe(false);
    expect(hasAura(stage({ offenseTeam: 'B', auras: [...auras] }), 'defense', 66)).toBe(false);
    expect(hasAura(stage({ offenseTeam: 'B', auras: [{ team: 'B', side: 'offense', id: 63 }] }), 'offense', 63)).toBe(true);
  });

  it('sem auras, nada', () => {
    expect(hasAura(stage(), 'offense', 63)).toBe(false);
  });
});

describe('textos e constantes', () => {
  it('faixas sem travessão', () => {
    expect(zoneBannerText('Dragonite')).toBe('NA ZONA: DRAGONITE');
    expect(pulseBannerText(1)).toBe('PRESSÃO TÁTICA');
    expect(pulseBannerText(2)).toBe('CALDEIRÃO HOSTIL');
    expect(CLASH_BANNER).toBe('CHOQUE DE CAPITÃES');
    for (const t of [zoneBannerText('x'), pulseBannerText(1), pulseBannerText(2), CLASH_BANNER]) expect(t).not.toMatch(/[—–]/);
  });

  it('a aura tem dois quadros de 360 ms', () => {
    expect(AURA_KEYS).toHaveLength(2);
    expect(AURA_FRAME_MS).toBe(360);
  });
});
