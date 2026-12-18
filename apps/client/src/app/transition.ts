import { flushSync } from 'react-dom';
import { reducedMotion } from '../lib/motion';

type TransitionDoc = Document & { startViewTransition?: (update: () => void) => unknown };

/**
 * Troca de tela local (HOME ↔ BUILDER) com View Transition. As telas derivadas do servidor (LOBBY, MATCH, END)
 * não passam por aqui: a tela vem de `screenFor` e não de um setState que dê para envolver.
 * Sem suporte, ou em reduced (o reset global de app.css não alcança os pseudo-elementos), aplica na hora.
 */
export function withTransition(update: () => void, doc: TransitionDoc = document): void {
  if (reducedMotion() || typeof doc.startViewTransition !== 'function') {
    update();
    return;
  }
  doc.startViewTransition(() => flushSync(update));
}
