import { describe, expect, it } from 'vitest';
import { decodeTeam, encodeTeam } from '@pfl/protocol';
import { validateTeam } from '@pfl/engine';
import { builderReducer } from '../src/builder/builderState';
import { candidatesFor, pruneCaptains } from '../src/builder/captains';
import { draftFromTeam, draftToTeam } from '../src/builder/draft';
import { draftErrors, teamErrorMessage } from '../src/builder/derived';
import { testTeam } from './fixtures';

const base = () => draftFromTeam(testTeam());

describe('candidatesFor', () => {
  it('lista, sem repetir, os Pokémon do depth chart na posição do perk', () => {
    const d = base();
    expect(candidatesFor(d.depth, 'TELEPATHIC_POCKET')).toEqual([63, 54]); // QB
    expect(candidatesFor(d.depth, 'INTIMIDATE_RUSH')[0]).toBe(95); // DL1
    expect(new Set(candidatesFor(d.depth, 'IMMOVABLE_WALL')).size).toBe(candidatesFor(d.depth, 'IMMOVABLE_WALL').length);
  });
  it('depth vazio: ninguém', () => {
    expect(candidatesFor({}, 'TELEPATHIC_POCKET')).toEqual([]);
  });
});

describe('SET_CAPTAIN', () => {
  it('define e remove o capitão de um lado', () => {
    let d = builderReducer(base(), { type: 'SET_CAPTAIN', side: 'offense', captain: { species: 63, xFactor: 'TELEPATHIC_POCKET' } });
    expect(d.captains?.offense).toEqual({ species: 63, xFactor: 'TELEPATHIC_POCKET' });
    expect(draftErrors(d)).toEqual([]);
    d = builderReducer(d, { type: 'SET_CAPTAIN', side: 'offense', captain: null });
    expect(d.captains?.offense).toBeUndefined();
  });

  it('ignora capitão inválido: lado errado, espécie fora da posição', () => {
    const d = base();
    expect(builderReducer(d, { type: 'SET_CAPTAIN', side: 'offense', captain: { species: 95, xFactor: 'INTIMIDATE_RUSH' } })).toBe(d);
    expect(builderReducer(d, { type: 'SET_CAPTAIN', side: 'offense', captain: { species: 25, xFactor: 'TELEPATHIC_POCKET' } })).toBe(d);
  });

  it('cada lado é independente', () => {
    let d = builderReducer(base(), { type: 'SET_CAPTAIN', side: 'offense', captain: { species: 63, xFactor: 'TELEPATHIC_POCKET' } });
    d = builderReducer(d, { type: 'SET_CAPTAIN', side: 'defense', captain: { species: 95, xFactor: 'INTIMIDATE_RUSH' } });
    expect(d.captains).toEqual({ offense: { species: 63, xFactor: 'TELEPATHIC_POCKET' }, defense: { species: 95, xFactor: 'INTIMIDATE_RUSH' } });
  });
});

describe('pruneCaptains', () => {
  const withCaptains = () =>
    builderReducer(
      builderReducer(base(), { type: 'SET_CAPTAIN', side: 'offense', captain: { species: 63, xFactor: 'TELEPATHIC_POCKET' } }),
      { type: 'SET_CAPTAIN', side: 'defense', captain: { species: 95, xFactor: 'INTIMIDATE_RUSH' } },
    );

  it('remover o Pokémon do elenco remove o capitão', () => {
    const d = builderReducer(withCaptains(), { type: 'REMOVE_SPECIES', id: 63 });
    expect(d.captains?.offense).toBeUndefined();
    expect(d.captains?.defense).toEqual({ species: 95, xFactor: 'INTIMIDATE_RUSH' });
  });

  it('sair da posição no depth chart remove o capitão, e o time continua válido', () => {
    const d = pruneCaptains({ ...withCaptains(), depth: { ...base().depth, QB: [54] } });
    expect(d.captains?.offense).toBeUndefined();
    expect(draftErrors(d).map((e) => e.code)).not.toContain('XFACTOR_POSITION_MISMATCH');
  });

  it('sem capitães, devolve o mesmo rascunho', () => {
    const d = base();
    expect(pruneCaptains(d)).toBe(d);
  });
});

describe('persistência e erros', () => {
  it('draftFromTeam e draftToTeam preservam os capitães e o código do time os leva', () => {
    const team = { ...testTeam(), captains: { offense: { species: 63, xFactor: 'TELEPATHIC_POCKET' as const } } };
    const draft = draftFromTeam(team);
    expect(draft.captains).toEqual(team.captains);
    const back = draftToTeam(draft)!;
    expect(back.captains).toEqual(team.captains);
    expect(validateTeam(decodeTeam(encodeTeam(back)))).toEqual([]);
    expect((decodeTeam(encodeTeam(back)) as { captains: unknown }).captains).toEqual(team.captains);
  });

  it('mensagens em português para os erros novos', () => {
    expect(teamErrorMessage({ code: 'CAPTAIN_NOT_IN_ROSTER', detail: 'offense:63' })).toBe('Abra está como capitão, mas não está no elenco.');
    expect(teamErrorMessage({ code: 'XFACTOR_POSITION_MISMATCH', detail: 'defense:63' })).toBe('Abra não joga na posição do X-Factor escolhido.');
  });
});
