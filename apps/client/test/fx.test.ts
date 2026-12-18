import { describe, expect, it } from 'vitest';
import { HIT_STOP_MS, type AnimStep } from '../src/match/timeline';
import { MAX_PARTICLES, MAX_PARTICLES_COARSE, fxFor, panTarget } from '../src/phaser/fx';
import { FIELD_HEIGHT, FIELD_WIDTH } from '../src/phaser/layout';

const step = (s: object) => ({ at: 0, duration: 400, ...s }) as AnimStep;
const live = { reduced: false, coarse: false };
const NONE = { hitStop: 0, tilt: null, zoom: null, burst: null };

const clash = (mult?: number) => step({ kind: 'CLASH', off: 25, def: 95, effect: null, mult });
const td = step({ kind: 'BANNER', text: 'TOUCHDOWN!', tone: 'good', moment: 'TD' });
const end = step({ kind: 'BANNER', text: 'FIM DE JOGO', tone: 'info', moment: 'END' });
const turnover = step({ kind: 'TURNOVER', by: 95 });
const sack = step({ kind: 'SACK', qb: 63, by: 95, yards: 7 });
const fgGood = step({ kind: 'KICK', distance: 35, good: true });
const RARE = [clash(4), td, end, turnover, sack, fgGood];

describe('fxFor: momentos raros', () => {
  it('TD: confete cheio e zoom na bola', () => {
    const fx = fxFor(td, live);
    expect(fx.burst).toMatchObject({ kind: 'confetti', anchor: 'ball', count: MAX_PARTICLES });
    expect(fx.zoom).toEqual({ scale: 1.12, ms: 300, anchor: 'ball' });
  });

  it('fim de jogo e prorrogação: confete leve, sem zoom', () => {
    const fx = fxFor(end, live);
    expect(fx.burst).toMatchObject({ kind: 'confetti', count: 12 });
    expect(fx.zoom).toBeNull();
  });

  it('troca de posse: estilhaços vermelhos e zoom curto', () => {
    const fx = fxFor(turnover, live);
    expect(fx.burst).toMatchObject({ kind: 'shards', anchor: 'ball', count: 16 });
    expect(fx.zoom).toEqual({ scale: 1.1, ms: 200, anchor: 'ball' });
  });

  it('chute bom: faíscas; chute errado ou punt: nada', () => {
    expect(fxFor(fgGood, live).burst).toMatchObject({ kind: 'sparks', anchor: 'ball', count: 10 });
    expect(fxFor(step({ kind: 'KICK', distance: 35, good: false }), live)).toEqual(NONE);
    expect(fxFor(step({ kind: 'KICK', distance: 40, good: null }), live)).toEqual(NONE);
  });

  it('SACK: poeira no QB', () => {
    expect(fxFor(sack, live).burst).toMatchObject({ kind: 'dust', anchor: 'qb', count: 12 });
  });

  it('CLASH ×4: estilhaços no ponto do choque; ×2 não tem partículas', () => {
    expect(fxFor(clash(4), live).burst).toMatchObject({ kind: 'shards', anchor: 'clash', count: 16 });
    expect(fxFor(clash(2), live).burst).toBeNull();
  });
});

describe('fxFor: jogadas comuns', () => {
  it('todo CLASH tem hit-stop; TACKLE inclina o portador', () => {
    expect(fxFor(clash(1), live)).toEqual({ ...NONE, hitStop: HIT_STOP_MS });
    expect(fxFor(step({ kind: 'TACKLE', by: 95, carrier: 25 }), live)).toEqual({ ...NONE, tilt: 12 });
  });

  it('SNAP, BLOCK, RUN, THROW e INCOMPLETE não geram efeito nenhum', () => {
    const common = [
      step({ kind: 'SNAP' }),
      step({ kind: 'BLOCK', blitz: false }),
      step({ kind: 'RUN', carrier: 25, yards: 40, big: true }),
      step({ kind: 'THROW', from: 63, to: 25 }),
      step({ kind: 'INCOMPLETE' }),
      step({ kind: 'BANNER', text: 'FIRST DOWN!', tone: 'info' }),
    ];
    for (const s of common) expect(fxFor(s, live)).toEqual(NONE);
  });
});

describe('fxFor: movimento reduzido e toque', () => {
  it('reduced devolve sempre o plano vazio, até no CLASH e no TACKLE', () => {
    for (const s of [...RARE, clash(1), step({ kind: 'TACKLE', by: 95, carrier: 25 })]) {
      expect(fxFor(s, { reduced: true, coarse: false })).toEqual(NONE);
    }
  });

  it('em toque nenhuma rajada passa de 12 partículas; no desktop, nenhuma passa de 24', () => {
    for (const s of RARE) {
      const coarse = fxFor(s, { reduced: false, coarse: true }).burst;
      const desktop = fxFor(s, live).burst;
      if (coarse) expect(coarse.count).toBeLessThanOrEqual(MAX_PARTICLES_COARSE);
      if (desktop) expect(desktop.count).toBeLessThanOrEqual(MAX_PARTICLES);
    }
    expect(fxFor(td, { reduced: false, coarse: true }).burst?.count).toBe(MAX_PARTICLES_COARSE);
  });
});

describe('panTarget', () => {
  it('deixa o centro onde está e prende pontos distantes à faixa central', () => {
    const cx = FIELD_WIDTH / 2;
    const cy = FIELD_HEIGHT / 2;
    expect(panTarget({ x: cx, y: cy })).toEqual({ x: cx, y: cy });
    expect(panTarget({ x: 0, y: 0 })).toEqual({ x: cx - 40, y: cy - 80 });
    expect(panTarget({ x: FIELD_WIDTH, y: FIELD_HEIGHT })).toEqual({ x: cx + 40, y: cy + 80 });
  });
});
