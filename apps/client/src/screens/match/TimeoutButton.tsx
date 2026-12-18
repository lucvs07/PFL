import { useEffect, useRef, useState } from 'react';
import type { PlayerView } from '@pfl/engine';
import { timeoutState } from '../../rhythm/viewModel';
import './match.css';

/** Tempo que o botão fica armado esperando a confirmação. */
export const ARM_MS = 3000;

interface Props {
  view: PlayerView;
  animating: boolean;
  onTimeout: () => void;
}

/** Timeout do técnico: dois passos (armar e confirmar), só entre as jogadas. */
export function TimeoutButton({ view, animating, onTimeout }: Props) {
  const state = timeoutState(view, animating);
  const [armed, setArmed] = useState(false);
  const [focused, setFocused] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), ARM_MS);
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setArmed(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      clearTimeout(id);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [armed]);
  useEffect(() => {
    if (!state.enabled) setArmed(false);
  }, [state.enabled]);

  const click = () => {
    if (!state.enabled) return;
    if (!armed) {
      setArmed(true);
      return;
    }
    setArmed(false);
    onTimeout();
  };

  const left = view.rhythm.timeouts[view.you];
  return (
    <div className="timeout" ref={wrapRef}>
      <button
        type="button"
        className={`btn btn-small${armed ? ' is-armed' : ''}`}
        aria-disabled={!state.enabled || undefined}
        onClick={click}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      >
        {armed ? 'Confirmar timeout?' : `Timeout (${left})`}
      </button>
      {!state.enabled && <span className="muted timeout-note">{state.reason}</span>}
      {state.enabled && (armed || focused) && <span className="timeout-note">{state.effect}</span>}
    </div>
  );
}
