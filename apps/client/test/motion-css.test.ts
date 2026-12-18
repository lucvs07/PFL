import { describe, expect, it } from 'vitest';
import { cssFiles, stripComments, ungatedAnimations } from './css-helpers';

/** Keyframes desta entrega: todos só podem ser usados dentro de prefers-reduced-motion: no-preference. */
const NEW_KEYFRAMES = ['stat-grow', 'hand-in', 'reveal-pulse', 'reveal-fade', 'screen-enter', 'vt-in', 'vt-out', 'hostile-shake'];

describe('ungatedAnimations (o próprio detector)', () => {
  it('aceita animation dentro de no-preference', () => {
    expect(ungatedAnimations('@media (prefers-reduced-motion: no-preference) { .a { animation: foo 1s; } }', ['foo'])).toEqual([]);
  });
  it('acusa animation solta', () => {
    expect(ungatedAnimations('.a { color: red; animation: foo 1s steps(3) }', ['foo'])).toEqual(['animation: foo 1s steps(3)']);
  });
  it('ignora animation de outros nomes', () => {
    expect(ungatedAnimations('.a { animation: bar 1s; }', ['foo'])).toEqual([]);
  });
});

describe('animações novas', () => {
  const css = cssFiles().map((f) => stripComments(f.css)).join('\n');

  it.each(NEW_KEYFRAMES)('@keyframes %s existe', (name) => {
    expect(css).toContain(`@keyframes ${name}`);
  });

  it.each(cssFiles().map((f) => [f.file, f.css] as const))('%s: nenhuma animação nova fora de no-preference', (_file, source) => {
    expect(ungatedAnimations(source, NEW_KEYFRAMES)).toEqual([]);
  });

  it('nunca anima width nem height nas animações novas', () => {
    for (const name of NEW_KEYFRAMES) {
      const m = css.match(new RegExp(`@keyframes ${name}\\s*\\{([^@]*?)\\n\\}`));
      expect(m?.[1] ?? '', name).not.toMatch(/\b(width|height|top|left)\s*:/);
    }
  });

  it('hud-blink (inclusive em .hud-scores.is-changed e .hud-down.is-changed) fica sempre dentro de no-preference', () => {
    for (const f of cssFiles()) {
      expect(ungatedAnimations(f.css, ['hud-blink']), f.file).toEqual([]);
    }
    expect(css).toContain('.hud-scores.is-changed');
    expect(css).toContain('.hud-down.is-changed');
  });
});
