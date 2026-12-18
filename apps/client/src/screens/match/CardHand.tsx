import type { PlayerView } from '@pfl/engine';
import { findCard } from '@pfl/engine';
import { useArrowNav } from '../../app/useArrowNav';
import { handEntries } from '../../match/matchState';
import { CardTile } from '../../components/CardTile';
import { rememberPick } from '../../lib/motion';
import './match.css';

interface Props {
  view: PlayerView;
  canPick: (cardId: string) => boolean;
  onPick: (cardId: string) => void;
  fogKey?: string | null;
}

/** Mão de 5 + básicas (+ Punt/FG no 4º down). Não jogáveis ficam acinzentadas (view.playable). */
export function CardHand({ view, canPick, onPick, fogKey = null }: Props) {
  const { ref, onKeyDown } = useArrowNav<HTMLDivElement>();
  return (
    <div className="hand" role="group" aria-label="Cartas da mão" ref={ref} onKeyDown={onKeyDown}>
      {handEntries(view).map((entry, i) => {
        const card = findCard(entry.cardId);
        if (!card) return null;
        const badge = entry.source === 'BASIC' ? 'básica' : entry.source === 'SPECIAL' ? '4º down' : undefined;
        return (
          <CardTile
            key={entry.key}
            card={card}
            badge={badge}
            enterIndex={i}
            fogged={entry.key === fogKey}
            disabled={!canPick(entry.cardId)}
            onClick={(rect) => {
              if (rect) rememberPick(rect);
              onPick(entry.cardId);
            }}
          />
        );
      })}
    </div>
  );
}
