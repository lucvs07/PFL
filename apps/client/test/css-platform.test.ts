import { describe, expect, it } from 'vitest';
import { cssFiles, indexHtml, stripComments, topLevelCss, ungatedHover } from './css-helpers';

describe('ungatedHover (o próprio detector)', () => {
  it('aceita :hover dentro de @media (hover: hover)', () => {
    expect(ungatedHover('@media (hover: hover) and (pointer: fine) { .a:hover { color: red; } }')).toEqual([]);
  });
  it('acusa :hover solto', () => {
    expect(ungatedHover('.a { color: blue; } .b:hover:not(:disabled) { color: red; }')).toEqual(['.b:hover:not(:disabled)']);
  });
  it('acusa :hover dentro de outra media query', () => {
    expect(ungatedHover('@media (min-width: 720px) { .c:hover { color: red; } }')).toEqual(['.c:hover']);
  });
});

describe('camada de plataforma', () => {
  const app = stripComments(cssFiles().find((f) => f.file.endsWith('styles/app.css'))!.css);

  it('viewport cobre o notch e nunca desliga o zoom', () => {
    const html = indexHtml();
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('interactive-widget=resizes-content');
    expect(html).not.toMatch(/user-scalable|maximum-scale/);
  });

  it.each(cssFiles().map((f) => [f.file, f.css] as const))('%s: todo :hover está atrás de (hover: hover)', (_file, css) => {
    expect(ungatedHover(css)).toEqual([]);
  });

  it.each(cssFiles().map((f) => [f.file, f.css] as const))('%s: sem 100vh', (_file, css) => {
    expect(stripComments(css)).not.toMatch(/100vh/);
  });

  it('app.css tem as correções de toque e de scroll', () => {
    expect(app).toMatch(/-webkit-tap-highlight-color:\s*transparent/);
    expect(app).toMatch(/touch-action:\s*manipulation/);
    expect(app).toMatch(/overscroll-behavior:\s*none/);
  });

  it('campos de texto têm 16px para o iOS não dar zoom no foco', () => {
    expect(app).toMatch(/input,\s*textarea,\s*select\s*\{[^}]*font-size:\s*16px/);
    // a base (antes de qualquer @media) não rebaixa o textarea; o desktop volta aos 14px em min-width: 721px
    expect(app.split('@media')[0]).not.toMatch(/textarea\.input\s*\{[^}]*font-size/);
  });

  it('o feedback de pressão novo da carta existe só em dispositivos sem hover (o desktop não ganha estado novo)', () => {
    const ui = cssFiles().find((f) => f.file.endsWith('components/ui.css'))!.css;
    expect(topLevelCss(ui)).not.toContain('.card-face:active');
    expect(stripComments(ui)).toMatch(/@media \(hover: none\)[^{]*\{[^@]*\.card-face:active/);
  });
});

describe('animações do ritmo', () => {
  /** true se toda ocorrência de `needle` (fora de @keyframes) está dentro de uma @media que case `media`. */
  function onlyInside(css: string, needle: RegExp, media: RegExp): boolean {
    const stack: string[] = [];
    let header = '';
    let ok = true;
    let depthLine = '';
    for (const ch of stripComments(css)) {
      if (ch === '{') {
        stack.push(header.trim());
        header = '';
        depthLine = '';
      } else if (ch === '}') {
        stack.pop();
        header = '';
        depthLine = '';
      } else if (ch === ';') {
        const declaration = depthLine;
        const inKeyframes = stack.some((s) => s.startsWith('@keyframes'));
        if (!inKeyframes && needle.test(declaration) && !stack.some((s) => media.test(s))) ok = false;
        header = '';
        depthLine = '';
      } else {
        header += ch;
        depthLine += ch;
      }
    }
    return ok;
  }

  const match = cssFiles().find((f) => f.file.endsWith('screens/match/match.css'))!.css;

  it('os detectores do próprio teste funcionam', () => {
    expect(onlyInside('.a { animation: x 1s; }', /animation:.*\bx\b/, /no-preference/)).toBe(false);
    expect(onlyInside('@media (prefers-reduced-motion: no-preference) { .a { animation: x 1s; } }', /animation:.*\bx\b/, /no-preference/)).toBe(true);
  });

  it.each(['hostile-shake'])('%s só é usada dentro de prefers-reduced-motion: no-preference', (name) => {
    expect(match).toContain(name);
    expect(onlyInside(match, new RegExp(`animation:.*\\b${name}\\b`), /prefers-reduced-motion:\s*no-preference/)).toBe(true);
  });

  it('a transição do medidor só existe dentro de no-preference', () => {
    expect(onlyInside(match, /transition:.*steps/, /prefers-reduced-motion:\s*no-preference/)).toBe(true);
  });
});
