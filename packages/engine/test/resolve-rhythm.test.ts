import { describe, it, expect } from 'vitest';
import { resolvePlay, type PlayInput } from '../src/resolve';
import { pickLineup, initialFatigue } from '../src/fatigue';
import { FORMATIONS, PACKAGES } from '../src/formations';
import type { Card, DefenseCategory, OffenseCategory, PlayOutcome, XFactorId } from '../src/model';
import type { PlayModifiers } from '../src/xfactors';
import { electricTeam } from './fixtures';

const team = electricTeam();
const offLineup = pickLineup(FORMATIONS.PISTOL, team, initialFatigue());
const defLineup = pickLineup(PACKAGES.BASE, team, initialFatigue());

const offCard = (category: OffenseCategory): Card =>
  ({ id: `t_${category}`, name: 't', side: 'OFFENSE', category, origin: 'TYPE', element: null, requirements: [] });
const defCard = (category: DefenseCategory): Card =>
  ({ id: `t_${category}`, name: 't', side: 'DEFENSE', category, origin: 'TYPE', element: null, requirements: [] });
const input = (o: Card, d: Card, rng: number, modifiers?: PlayModifiers): PlayInput =>
  ({ offCard: o, defCard: d, offLineup, defLineup, offFatigue: {}, defFatigue: {}, rng, modifiers });

const N = 4000;
const outcomes = (o: Card, d: Card, modifiers?: PlayModifiers): PlayOutcome[] =>
  Array.from({ length: N }, (_, i) => resolvePlay(input(o, d, i * 7919 + 1, modifiers)).outcome);
const avg = (xs: PlayOutcome[]): number => xs.reduce((s, x) => s + (x.kind === 'GAIN' || x.kind === 'SACK' ? x.yards : 0), 0) / xs.length;
const rate = (xs: PlayOutcome[], kind: PlayOutcome['kind']): number => xs.filter((x) => x.kind === kind).length / xs.length;

// atores no fixture (PISTOL × BASE): QB 63 e RB 25 no ataque; OL 95/74/66; WR1 26; DL 95/74/50; LB1 66; CB 26/100; S1 63.
// QB só é ator em passes; RB só em corridas e screen.
const perk = (side: 'offense' | 'defense', species: number, xFactor: XFactorId): PlayModifiers =>
  ({ pressed: null, perks: { [side]: { species, xFactor } } });

describe('resolvePlay: neutralidade', () => {
  it('modificadores neutros dão exatamente o mesmo resultado que sem modificadores', () => {
    for (const [o, d] of [['RUN_INSIDE', 'RUN_STUFF'], ['DEEP_PASS', 'BLITZ'], ['SHORT_PASS', 'MAN'], ['SCREEN', 'ZONE_SHORT']] as const) {
      for (let i = 0; i < 300; i++) {
        const a = resolvePlay(input(offCard(o), defCard(d), i * 31 + 5));
        const b = resolvePlay(input(offCard(o), defCard(d), i * 31 + 5, { pressed: null, perks: {} }));
        expect(b).toEqual(a);
        expect(a.outcome.perks).toBeUndefined();
      }
    }
  });

  it('perk de capitão que não é ator não muda nada', () => {
    const mods = perk('offense', 126, 'TELEPATHIC_POCKET'); // 126 não está em campo
    for (let i = 0; i < 300; i++) {
      expect(resolvePlay(input(offCard('RUN_INSIDE'), defCard('RUN_STUFF'), i + 1, mods))).toEqual(
        resolvePlay(input(offCard('RUN_INSIDE'), defCard('RUN_STUFF'), i + 1)),
      );
    }
  });
});

describe('resolvePlay: pulse nível 2', () => {
  it('ataque pressionado rende menos nas corridas; defesa pressionada rende mais', () => {
    const o = offCard('RUN_INSIDE');
    const d = defCard('ZONE_SHORT');
    const base = avg(outcomes(o, d));
    expect(avg(outcomes(o, d, { pressed: 'offense', perks: {} }))).toBeLessThan(base);
    expect(avg(outcomes(o, d, { pressed: 'defense', perks: {} }))).toBeGreaterThan(base);
  });

  it('ataque pressionado sofre mais sacks nos passes protegidos; defesa pressionada, menos', () => {
    const o = offCard('SHORT_PASS');
    const d = defCard('ZONE_SHORT');
    const base = outcomes(o, d);
    expect(rate(outcomes(o, d, { pressed: 'offense', perks: {} }), 'SACK')).toBeGreaterThan(rate(base, 'SACK'));
    expect(rate(outcomes(o, d, { pressed: 'defense', perks: {} }), 'SACK')).toBeLessThan(rate(base, 'SACK'));
  });
});

describe('resolvePlay: perks ofensivos', () => {
  it('Telepathic Pocket: leitura RIGHT vira NEUTRAL, registrada no outcome', () => {
    const mods = perk('offense', 63, 'TELEPATHIC_POCKET'); // o QB só é ator em passes
    const withPerk = outcomes(offCard('SHORT_PASS'), defCard('MAN'), mods); // MAN × SHORT_PASS = RIGHT
    expect(outcomes(offCard('SHORT_PASS'), defCard('MAN')).every((x) => x.read === 'RIGHT')).toBe(true);
    expect(withPerk.every((x) => x.read === 'NEUTRAL')).toBe(true);
    expect(withPerk.every((x) => x.perks?.offense === 'TELEPATHIC_POCKET')).toBe(true);
    // WRONG fica como está (ZONE_DEEP × SHORT_PASS = WRONG)
    expect(outcomes(offCard('SHORT_PASS'), defCard('ZONE_DEEP'), mods).every((x) => x.read === 'WRONG')).toBe(true);
  });

  it('Telepathic Pocket rende mais jardas que a leitura RIGHT sem perk', () => {
    const o = offCard('SHORT_PASS');
    const d = defCard('MAN'); // RIGHT para SHORT_PASS
    expect(avg(outcomes(o, d, perk('offense', 63, 'TELEPATHIC_POCKET')))).toBeGreaterThan(avg(outcomes(o, d)));
  });

  it('Overdrive Breakthrough: corrida com ganho nunca fica abaixo de 3 jardas', () => {
    const o = offCard('RUN_INSIDE');
    const d = defCard('RUN_STUFF');
    const gains = (xs: PlayOutcome[]) => xs.filter((x) => x.kind === 'GAIN');
    expect(Math.min(...gains(outcomes(o, d)).map((x) => x.yards))).toBeLessThan(3); // o teste só vale se o caso existe
    expect(Math.min(...gains(outcomes(o, d, perk('offense', 25, 'OVERDRIVE_BREAKTHROUGH'))).map((x) => x.yards))).toBeGreaterThanOrEqual(3);
  });

  it('Slipstream Separation: contra MAN, menos incompletos e mais jardas', () => {
    const o = offCard('SHORT_PASS');
    const d = defCard('MAN');
    const base = outcomes(o, d);
    const withPerk = outcomes(o, d, perk('offense', 26, 'SLIPSTREAM_SEPARATION'));
    expect(rate(withPerk, 'INCOMPLETE')).toBeLessThan(rate(base, 'INCOMPLETE'));
    expect(avg(withPerk)).toBeGreaterThan(avg(base));
    // contra outra carta, não faz nada
    const zone = defCard('ZONE_SHORT');
    expect(outcomes(o, zone, perk('offense', 26, 'SLIPSTREAM_SEPARATION'))).toEqual(
      outcomes(o, zone).map((x) => ({ ...x, perks: { offense: 'SLIPSTREAM_SEPARATION' } })),
    );
  });

  it('Immovable Wall: contra BLITZ não há sack', () => {
    const o = offCard('DEEP_PASS');
    const d = defCard('BLITZ');
    expect(rate(outcomes(o, d), 'SACK')).toBeGreaterThan(0);
    expect(rate(outcomes(o, d, perk('offense', 95, 'IMMOVABLE_WALL')), 'SACK')).toBe(0);
  });
});

describe('resolvePlay: perks defensivos', () => {
  it('Intimidate Rush: mais sacks', () => {
    const o = offCard('DEEP_PASS');
    const d = defCard('ZONE_SHORT');
    expect(rate(outcomes(o, d, perk('defense', 95, 'INTIMIDATE_RUSH')), 'SACK')).toBeGreaterThan(rate(outcomes(o, d), 'SACK'));
  });

  it('Enforcer Stomp: mais fumbles nas corridas', () => {
    const o = offCard('RUN_INSIDE');
    const d = defCard('ZONE_SHORT');
    expect(rate(outcomes(o, d, perk('defense', 66, 'ENFORCER_STOMP')), 'FUMBLE')).toBeGreaterThan(rate(outcomes(o, d), 'FUMBLE'));
  });

  it('Island Lockdown: mais incompletos e mais interceptações nos passes', () => {
    const o = offCard('SHORT_PASS');
    const d = defCard('ZONE_SHORT');
    const base = outcomes(o, d);
    const withPerk = outcomes(o, d, perk('defense', 26, 'ISLAND_LOCKDOWN'));
    expect(rate(withPerk, 'INCOMPLETE')).toBeGreaterThan(rate(base, 'INCOMPLETE'));
    expect(rate(withPerk, 'INTERCEPTION')).toBeGreaterThan(rate(base, 'INTERCEPTION'));
  });

  it('Predator Hawk: o ataque rende menos nos passes profundos e nada muda nas corridas por dentro', () => {
    const d = defCard('ZONE_SHORT');
    const mods = perk('defense', 63, 'PREDATOR_HAWK'); // 63 é o S1 do BASE
    expect(avg(outcomes(offCard('DEEP_PASS'), d, mods))).toBeLessThan(avg(outcomes(offCard('DEEP_PASS'), d)));
    // o S não é ator contra corrida por dentro: o perk nem é registrado
    expect(outcomes(offCard('RUN_INSIDE'), d, mods)).toEqual(outcomes(offCard('RUN_INSIDE'), d));
  });
});

describe('resolvePlay: clash', () => {
  it('perks dos dois lados se anulam: mesmo resultado do jogo sem perks, com perks.clash', () => {
    const mods: PlayModifiers = {
      pressed: null,
      perks: { offense: { species: 26, xFactor: 'SLIPSTREAM_SEPARATION' }, defense: { species: 26, xFactor: 'ISLAND_LOCKDOWN' } },
    };
    // 26 é CB1 na defesa e WR1 no ataque (pistol): ator dos dois lados em SHORT_PASS
    const o = offCard('SHORT_PASS');
    const d = defCard('MAN');
    const clashed = outcomes(o, d, mods);
    const plain = outcomes(o, d);
    expect(clashed.every((x) => x.perks?.clash === true)).toBe(true);
    expect(clashed.map((x) => ({ ...x, perks: undefined }))).toEqual(plain.map((x) => ({ ...x, perks: undefined })));
  });
});
