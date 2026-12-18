// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { CardHand } from '../src/screens/match/CardHand';
import { takePick } from '../src/lib/motion';
import { makeView } from './fixtures';

beforeEach(() => void takePick());
afterEach(cleanup);

describe('<CardHand>', () => {
  it('cada carta traz o índice em --i para a entrada escalonada', () => {
    const { container } = render(<CardHand view={makeView()} canPick={() => true} onPick={() => {}} />);
    const tiles = [...container.querySelectorAll<HTMLElement>('.card-tile')];
    expect(tiles.length).toBeGreaterThan(1);
    expect(tiles.map((t) => t.style.getPropertyValue('--i'))).toEqual(tiles.map((_, i) => String(i)));
  });

  it('ao escolher, guarda o retângulo da carta e chama onPick', () => {
    const onPick = vi.fn();
    const { container } = render(<CardHand view={makeView()} canPick={() => true} onPick={onPick} />);
    fireEvent.click(container.querySelector('.card-tile .card-face')!);
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(takePick()).not.toBeNull();
  });
});
