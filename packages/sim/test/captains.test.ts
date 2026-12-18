import { describe, it, expect } from 'vitest';
import { PERKS, SUGGESTED_TEAMS, XFACTOR_IDS, validateTeam } from '@pfl/engine';
import { assignCaptains, starterAt, withPerk } from '../src/captains';
import { randomTeam } from '../src/random-team';
import { runSim } from '../src/runner';

describe('captains', () => {
  it('withPerk escolhe o titular da posição do perk e deixa o outro lado vazio', () => {
    for (const team of SUGGESTED_TEAMS) {
      for (const id of XFACTOR_IDS) {
        const boosted = withPerk(team, id);
        const side = PERKS[id].side;
        const other = side === 'offense' ? 'defense' : 'offense';
        expect(boosted.captains?.[side]).toEqual({ species: starterAt(team, id), xFactor: id });
        expect(boosted.captains?.[other]).toBeUndefined();
        expect(validateTeam(boosted)).toEqual([]);
      }
    }
  });

  it('assignCaptains é determinístico, válido e traz os dois lados', () => {
    for (const team of SUGGESTED_TEAMS) {
      const a = assignCaptains(team);
      expect(assignCaptains(team)).toEqual(a);
      expect(a.captains?.offense && a.captains?.defense).toBeTruthy();
      expect(validateTeam(a)).toEqual([]);
      expect(team.captains).toBeUndefined(); // não altera o original
    }
  });

  it('assignCaptains varia os perks entre elencos diferentes e vale para times aleatórios', () => {
    const perks = new Set<string>();
    let rng = 5;
    for (let i = 0; i < 24; i++) {
      const r = randomTeam(rng, `T${i}`);
      rng = r.rng;
      const t = assignCaptains(r.team);
      expect(validateTeam(t)).toEqual([]);
      perks.add(`${t.captains?.offense?.xFactor}/${t.captains?.defense?.xFactor}`);
    }
    expect(perks.size).toBeGreaterThan(3);
  });

  it('runSim com captains: true joga partidas completas com capitães', () => {
    const recs = runSim({ games: 10, seed: 9, captains: true });
    expect(recs).toHaveLength(10);
    expect(recs.every((r) => r.events.at(-1)?.t === 'MATCH_END')).toBe(true);
    expect(recs.some((r) => r.events.some((e) => e.t === 'ZONE_ENTER'))).toBe(true);
  });
});
