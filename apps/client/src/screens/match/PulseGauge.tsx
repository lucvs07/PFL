import type { CSSProperties } from 'react';
import type { RhythmView, TeamKey } from '@pfl/engine';
import { gaugeModel } from '../../rhythm/viewModel';
import './match.css';

interface Props {
  rhythm: RhythmView;
  you: TeamKey;
  names: Record<TeamKey, string>;
}

/** Medidor de ritmo (momentum) entre o placar e os segmentos do HUD: A cresce para a esquerda, B para a direita. */
export function PulseGauge({ rhythm, you, names }: Props) {
  const g = gaugeModel(rhythm, you, names);
  return (
    <div className={`hud-pulse is-tier-${g.tier}${g.youPressed ? ' is-pressed-you' : ''}`}>
      <span className="pulse-end pulse-end-A">{g.valueA}</span>
      <div
        className="pulse-track"
        role="meter"
        aria-label="Momentum"
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={rhythm.momentum}
        aria-valuetext={g.valueText}
      >
        <span className="pulse-half pulse-half-A" style={{ '--r': g.ratioA } as CSSProperties} />
        <span className="pulse-half pulse-half-B" style={{ '--r': g.ratioB } as CSSProperties} />
        {[10, 25, 75, 90].map((at) => (
          <span key={at} className={`pulse-notch${at === 10 || at === 90 ? ' is-tier-2-mark' : ''}`} style={{ left: `${at}%` }} aria-hidden="true" />
        ))}
      </div>
      <span className="pulse-end pulse-end-B">{g.valueB}</span>
      <p className="pulse-status" role="status">
        {g.statusText}
      </p>
    </div>
  );
}
