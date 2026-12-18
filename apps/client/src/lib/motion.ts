import { useEffect, useRef, useState } from 'react';

/** O reset global de app.css zera animation/transition em reduced, mas não a WAAPI nem as view transitions: quem as usa pergunta aqui. */
export const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

interface FlyOptions {
  duration?: number;
  steps?: number;
}

/** Anima `el` da posição `from` até onde ele está agora (FLIP via WAAPI). Sem suporte, em reduced ou já no lugar: nada. */
export function flyFrom(el: Element, from: DOMRect, { duration = 240, steps = 4 }: FlyOptions = {}): Animation | null {
  if (reducedMotion() || typeof el.animate !== 'function') return null;
  const to = el.getBoundingClientRect();
  const dx = from.left - to.left;
  const dy = from.top - to.top;
  if (dx === 0 && dy === 0) return null;
  return el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
    duration,
    easing: `steps(${steps}, end)`,
    fill: 'backwards',
  });
}

const PICK_TTL_MS = 60_000;
let pick: { rect: DOMRect; at: number } | null = null;

/** Guarda onde estava a carta escolhida; a revelação, que chega depois, a consome para a carta "voar" da mão. */
export function rememberPick(rect: DOMRect, now = Date.now()): void {
  pick = { rect, at: now };
}

/** Devolve o retângulo guardado (uma vez só) ou null se não há ou se já expirou. */
export function takePick(now = Date.now()): DOMRect | null {
  const p = pick;
  pick = null;
  return p && now - p.at <= PICK_TTL_MS ? p.rect : null;
}

/**
 * `true` por `ms` depois que `value` muda. Não pisca na montagem. Com `active` falso a mudança espera:
 * o RESULT já grava o placar final no começo da jogada, e o piscar não pode adiantar o resultado.
 */
export function useChangeFlash(value: unknown, active = true, ms = 600): boolean {
  const seen = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [on, setOn] = useState(false);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!active || Object.is(seen.current, value)) return;
    seen.current = value;
    setOn(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(false), ms);
  }, [value, active, ms]);
  return on;
}
