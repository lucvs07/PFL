// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TimeoutButton } from '../src/screens/match/TimeoutButton';
import { makeRhythm, makeView } from './fixtures';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const view = (over = {}) => makeView({ phase: 'FORMATION', you: 'A', ...over });

describe('<TimeoutButton>', () => {
  it('mostra a contagem e exige dois cliques', () => {
    const onTimeout = vi.fn();
    render(<TimeoutButton view={view()} animating={false} onTimeout={onTimeout} />);
    const button = screen.getByRole('button');
    expect(button.textContent).toBe('Timeout (2)');
    fireEvent.click(button);
    expect(onTimeout).not.toHaveBeenCalled();
    expect(button.textContent).toBe('Confirmar timeout?');
    expect(screen.getByText('Sem efeito agora. Guarde o timeout.')).toBeTruthy();
    fireEvent.click(button);
    expect(onTimeout).toHaveBeenCalledTimes(1);
    expect(button.textContent).toBe('Timeout (2)');
  });

  it('desarma sozinho depois de 3 s', () => {
    const onTimeout = vi.fn();
    render(<TimeoutButton view={view()} animating={false} onTimeout={onTimeout} />);
    const button = screen.getByRole('button');
    fireEvent.click(button);
    act(() => void vi.advanceTimersByTime(3100));
    expect(button.textContent).toBe('Timeout (2)');
    fireEvent.click(button);
    expect(onTimeout).not.toHaveBeenCalled();
  });

  it('desarma ao clicar ou tocar fora', () => {
    const onTimeout = vi.fn();
    render(<TimeoutButton view={view()} animating={false} onTimeout={onTimeout} />);
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(button.textContent).toBe('Confirmar timeout?');
    fireEvent.pointerDown(document.body);
    expect(button.textContent).toBe('Timeout (2)');
    fireEvent.click(button);
    expect(onTimeout).not.toHaveBeenCalled();
  });

  it('mostra o efeito ao focar o botão habilitado e esconde ao sair do foco', () => {
    render(<TimeoutButton view={view({ rhythm: makeRhythm({ momentum: -70, dominant: 'B', tier: 1 }) })} animating={false} onTimeout={() => {}} />);
    const button = screen.getByRole('button');
    expect(screen.queryByText('Corta o momentum dele pela metade.')).toBeNull();
    fireEvent.focus(button);
    expect(screen.getByText('Corta o momentum dele pela metade.')).toBeTruthy();
    fireEvent.blur(button);
    expect(screen.queryByText('Corta o momentum dele pela metade.')).toBeNull();
  });

  it('explica o efeito quando o adversário lidera', () => {
    render(<TimeoutButton view={view({ rhythm: makeRhythm({ momentum: -70, dominant: 'B', tier: 1 }) })} animating={false} onTimeout={() => {}} />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('Corta o momentum dele pela metade.')).toBeTruthy();
  });

  it.each([
    ['em PLAYCALL', { phase: 'PLAYCALL' }, false, 'Disponível entre as jogadas'],
    ['durante a animação', {}, true, 'Disponível entre as jogadas'],
    ['sem timeouts', { rhythm: makeRhythm({ timeouts: { A: 0, B: 2 } }) }, false, 'Sem timeouts'],
    ['já usado no snap', { rhythm: makeRhythm({ calledThisSnap: { A: true, B: false } }) }, false, 'Você já chamou timeout neste snap'],
  ] as const)('desabilitado %s: não envia e diz o motivo', (_name, over, animating, reason) => {
    const onTimeout = vi.fn();
    render(<TimeoutButton view={view(over)} animating={animating} onTimeout={onTimeout} />);
    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText(reason)).toBeTruthy();
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onTimeout).not.toHaveBeenCalled();
  });
});
