// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { CaptainsEditor } from '../src/screens/builder/CaptainsEditor';
import { draftFromTeam, emptyDraft } from '../src/builder/draft';
import { testTeam } from './fixtures';

afterEach(cleanup);

describe('<CaptainsEditor>', () => {
  it('lista os 4 perks de cada lado e "Sem capitão" marcado por padrão', () => {
    render(<CaptainsEditor draft={draftFromTeam(testTeam())} dispatch={() => {}} />);
    const off = screen.getByRole('radiogroup', { name: 'Capitão do ataque' });
    const def = screen.getByRole('radiogroup', { name: 'Capitão da defesa' });
    expect(within(off).getAllByRole('radio')).toHaveLength(5);
    expect(within(def).getAllByRole('radio')).toHaveLength(5);
    expect((within(off).getByRole('radio', { name: /Sem capitão/ }) as HTMLInputElement).checked).toBe(true);
  });

  it('escolher um perk define o titular da posição como capitão', () => {
    const dispatch = vi.fn();
    render(<CaptainsEditor draft={draftFromTeam(testTeam())} dispatch={dispatch} />);
    fireEvent.click(screen.getByRole('radio', { name: /Telepathic Pocket/ }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_CAPTAIN', side: 'offense', captain: { species: 63, xFactor: 'TELEPATHIC_POCKET' } });
  });

  it('"Sem capitão" remove o capitão do lado', () => {
    const dispatch = vi.fn();
    const draft = { ...draftFromTeam(testTeam()), captains: { offense: { species: 63, xFactor: 'TELEPATHIC_POCKET' as const } } };
    render(<CaptainsEditor draft={draft} dispatch={dispatch} />);
    const off = screen.getByRole('radiogroup', { name: 'Capitão do ataque' });
    expect((within(off).getByRole('radio', { name: /Telepathic Pocket/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(within(off).getByRole('radio', { name: /Sem capitão/ }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_CAPTAIN', side: 'offense', captain: null });
  });

  it('com um perk escolhido, lista os candidatos e troca de capitão', () => {
    const dispatch = vi.fn();
    const draft = { ...draftFromTeam(testTeam()), captains: { offense: { species: 63, xFactor: 'TELEPATHIC_POCKET' as const } } };
    render(<CaptainsEditor draft={draft} dispatch={dispatch} />);
    const who = screen.getByRole('radiogroup', { name: 'Quem lidera o ataque?' });
    expect(within(who).getAllByRole('radio')).toHaveLength(2); // QB: Abra e Psyduck
    fireEvent.click(within(who).getAllByRole('radio')[1]);
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_CAPTAIN', side: 'offense', captain: { species: 54, xFactor: 'TELEPATHIC_POCKET' } });
  });

  it('perk sem ninguém na posição fica desabilitado e explica', () => {
    render(<CaptainsEditor draft={emptyDraft()} dispatch={() => {}} />);
    expect((screen.getByRole('radio', { name: /Telepathic Pocket/ }) as HTMLInputElement).disabled).toBe(true);
    expect(screen.getAllByText(/Ninguém no depth chart joga de/).length).toBeGreaterThan(0);
  });
});
