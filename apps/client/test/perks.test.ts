import { describe, expect, it } from 'vitest';
import { PERKS, XFACTOR_IDS } from '@pfl/engine';
import { perkInfo } from '../src/lib/perks';

describe('perkInfo', () => {
  it.each([...XFACTOR_IDS])('%s tem nome, gatilho e efeito, sem travessão', (id) => {
    const info = perkInfo(id);
    expect(info.name.length).toBeGreaterThan(3);
    expect(info.trigger.length).toBeGreaterThan(10);
    expect(info.effect.length).toBeGreaterThan(10);
    for (const text of [info.name, info.trigger, info.effect]) expect(text).not.toMatch(/[—–]/);
  });

  it('posição e lado vêm da tabela do motor', () => {
    for (const id of XFACTOR_IDS) {
      expect(perkInfo(id).position).toBe(PERKS[id].position);
      expect(perkInfo(id).side).toBe(PERKS[id].side);
    }
    expect(perkInfo('TELEPATHIC_POCKET').name).toBe('Telepathic Pocket');
  });
});
