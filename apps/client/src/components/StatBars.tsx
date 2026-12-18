import type { CSSProperties } from 'react';
import type { Species } from '@pfl/engine';
import { STAT_MAX, statRatio, statTier } from '../lib/design';
import './ui.css';

const ROWS: readonly { key: keyof Species['stats']; label: string }[] = [
  { key: 'hp', label: 'HP' },
  { key: 'attack', label: 'Atk' },
  { key: 'defense', label: 'Def' },
  { key: 'spAttack', label: 'SpA' },
  { key: 'spDefense', label: 'SpD' },
  { key: 'speed', label: 'Vel' },
];

/** Seis barras de stat; a cor segue a faixa do valor. */
export function StatBars({ stats }: { stats: Species['stats'] }) {
  return (
    <ul className="stat-bars">
      {ROWS.map(({ key, label }, i) => {
        const value = stats[key];
        return (
          // stat:valor no key: ao trocar de espécie o valor muda, a linha remonta e a animação repete
          <li key={`${key}:${value}`} className="stat-row" style={{ '--i': i } as CSSProperties}>
            <span className="stat-label">{label}</span>
            <span className="stat-value">{value}</span>
            <span
              className="stat-track"
              role="meter"
              aria-label={label}
              aria-valuemin={0}
              aria-valuemax={STAT_MAX}
              aria-valuenow={value}
            >
              <span
                className="stat-fill"
                style={{ '--r': statRatio(value), background: `var(--stat-${statTier(value)})` } as CSSProperties}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
