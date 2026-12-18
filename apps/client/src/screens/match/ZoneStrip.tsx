import { useEffect, useId, useRef, useState } from 'react';
import type { RhythmView } from '@pfl/engine';
import { Sprite } from '../../components/Sprite';
import { perkInfo } from '../../lib/perks';
import { POSITION_LABELS, speciesName } from '../../lib/names';
import { zoneChips, type ZoneChip } from '../../rhythm/viewModel';
import './match.css';

interface ChipProps {
  chip: ZoneChip;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}

function Chip({ chip, open, onToggle, onClose }: ChipProps) {
  const tipId = useId();
  const info = perkInfo(chip.xFactor);
  const done = Math.min(2, chip.progress);
  const fullRole = chip.side === 'offense' ? 'Ataque' : 'Defesa';
  const shortRole = chip.side === 'offense' ? 'ATQ' : 'DEF';
  return (
    <li className={`zone-item zone-item-${chip.team}`}>
      <button
        type="button"
        className={`zone-chip${chip.inZone ? ' is-in-zone' : ''}`}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        onClick={onToggle}
      >
        <Sprite id={chip.species} view={chip.side === 'offense' ? 'back' : 'front'} size={24} />
        <span className="zone-role zone-role-short" aria-hidden="true">
          {shortRole}
        </span>
        <span className="zone-role zone-role-full" aria-hidden="true">
          {fullRole}
        </span>
        <span className="zone-pips" aria-hidden="true">
          {'●'.repeat(done)}
          {'○'.repeat(2 - done)}
        </span>
        <span className="sr-only">
          {fullRole}, {speciesName(chip.species)}, progresso {chip.progress} de 2
          {chip.inZone ? `, na zona, ${info.name}` : ''}
        </span>
        {chip.inZone && (
          <span className="zone-perk" aria-hidden="true">
            {info.name}
          </span>
        )}
      </button>
      {open && (
        <div className={`zone-tip zone-tip-${chip.team}`} role="tooltip" id={tipId}>
          <h4 className="zone-tip-title">{info.name}</h4>
          <p>
            {speciesName(chip.species)}, {POSITION_LABELS[info.position]}
          </p>
          <p>Entra na zona: {info.trigger}.</p>
          <p>{info.effect}</p>
          <div className="zone-tip-actions">
            <button type="button" className="btn zone-tip-close" onClick={onClose}>
              Fechar
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Fichas dos capitães com o progresso para a zona. Some quando nenhum time tem capitão. */
export function ZoneStrip({ rhythm }: { rhythm: RhythmView }) {
  const chips = zoneChips(rhythm);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openKey) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!stripRef.current?.contains(e.target as Node)) setOpenKey(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenKey(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openKey]);

  if (chips.length === 0) return null;

  const chipsA = chips.filter((c) => c.team === 'A');
  const chipsB = chips.filter((c) => c.team === 'B');
  const renderChip = (c: ZoneChip) => {
    const key = `${c.team}:${c.side}`;
    return (
      <Chip
        key={key}
        chip={c}
        open={openKey === key}
        onToggle={() => setOpenKey((curr) => (curr === key ? null : key))}
        onClose={() => setOpenKey(null)}
      />
    );
  };

  return (
    <div className="zone-strip" ref={stripRef} role="region" aria-label="Capitães">
      {chipsA.length > 0 && (
        <ul className="zone-group zone-group-A" aria-label="Capitães do time A">
          {chipsA.map(renderChip)}
        </ul>
      )}
      {chipsB.length > 0 && (
        <ul className="zone-group zone-group-B" aria-label="Capitães do time B">
          {chipsB.map(renderChip)}
        </ul>
      )}
    </div>
  );
}
