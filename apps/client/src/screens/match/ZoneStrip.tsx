import { useId, useState } from 'react';
import type { RhythmView } from '@pfl/engine';
import { Sprite } from '../../components/Sprite';
import { perkInfo } from '../../lib/perks';
import { POSITION_LABELS, speciesName } from '../../lib/names';
import { zoneChips, type ZoneChip } from '../../rhythm/viewModel';
import './match.css';

function Chip({ chip }: { chip: ZoneChip }) {
  const [open, setOpen] = useState(false);
  const tipId = useId();
  const info = perkInfo(chip.xFactor);
  const done = Math.min(2, chip.progress);
  return (
    <li className={`zone-item zone-item-${chip.team}`}>
      <button
        type="button"
        className={`zone-chip${chip.inZone ? ' is-in-zone' : ''}`}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
      >
        <Sprite id={chip.species} view={chip.side === 'offense' ? 'back' : 'front'} size={24} />
        <span className="zone-role">{chip.side === 'offense' ? 'Ataque' : 'Defesa'}</span>
        <span className="zone-pips" aria-hidden="true">
          {'●'.repeat(done)}
          {'○'.repeat(2 - done)}
        </span>
        <span className="sr-only">
          {speciesName(chip.species)}, progresso {chip.progress} de 2{chip.inZone ? ', na zona' : ''}
        </span>
        {chip.inZone && <span className="zone-perk">{info.name}</span>}
      </button>
      {open && (
        <div className="zone-tip" role="tooltip" id={tipId}>
          <h4 className="zone-tip-title">{info.name}</h4>
          <p>
            {speciesName(chip.species)}, {POSITION_LABELS[info.position]}
          </p>
          <p>Entra na zona: {info.trigger}.</p>
          <p>{info.effect}</p>
        </div>
      )}
    </li>
  );
}

/** Fichas dos capitães com o progresso para a zona. Some quando nenhum time tem capitão. */
export function ZoneStrip({ rhythm }: { rhythm: RhythmView }) {
  const chips = zoneChips(rhythm);
  if (chips.length === 0) return null;
  return (
    <ul className="zone-strip" aria-label="Capitães">
      {chips.map((c) => (
        <Chip key={`${c.team}:${c.side}`} chip={c} />
      ))}
    </ul>
  );
}
