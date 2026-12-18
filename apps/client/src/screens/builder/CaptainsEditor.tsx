import type { Dispatch } from 'react';
import type { Captain, XFactorId, ZoneSide } from '@pfl/engine';
import { Sprite } from '../../components/Sprite';
import { DEFENSE_PERKS, OFFENSE_PERKS, candidatesFor } from '../../builder/captains';
import type { BuilderAction } from '../../builder/builderState';
import type { TeamDraft } from '../../builder/draft';
import { perkInfo } from '../../lib/perks';
import { POSITION_LABELS, speciesName } from '../../lib/names';
import { useArrowNav } from '../../app/useArrowNav';
import './builder.css';

interface Props {
  draft: TeamDraft;
  dispatch: Dispatch<BuilderAction>;
}

const TITLES: Record<ZoneSide, string> = { offense: 'Capitão do ataque', defense: 'Capitão da defesa' };
const WHO: Record<ZoneSide, string> = { offense: 'Quem lidera o ataque?', defense: 'Quem lidera a defesa?' };

function Side({ side, draft, dispatch }: Props & { side: ZoneSide }) {
  const perks = side === 'offense' ? OFFENSE_PERKS : DEFENSE_PERKS;
  const current = draft.captains?.[side] ?? null;
  const nav = useArrowNav<HTMLDivElement>();
  const who = useArrowNav<HTMLDivElement>();
  const choose = (captain: Captain | null) => dispatch({ type: 'SET_CAPTAIN', side, captain });
  const candidates = current ? candidatesFor(draft.depth, current.xFactor) : [];

  return (
    <section className="panel captains-side">
      <h3 id={`captains-${side}`}>{TITLES[side]}</h3>
      <div role="radiogroup" aria-label={TITLES[side]} className="captains-list" ref={nav.ref} onKeyDown={nav.onKeyDown}>
        <label className="perk-option">
          <input type="radio" name={`captain-${side}`} checked={current === null} onChange={() => choose(null)} />
          <span className="perk-name">Sem capitão</span>
        </label>
        {perks.map((id: XFactorId) => {
          const info = perkInfo(id);
          const options = candidatesFor(draft.depth, id);
          const disabled = options.length === 0;
          return (
            <label key={id} className={`perk-option${disabled ? ' is-disabled' : ''}`}>
              <input
                type="radio"
                name={`captain-${side}`}
                checked={current?.xFactor === id}
                disabled={disabled}
                onChange={() => choose({ species: options[0], xFactor: id })}
              />
              <span className="perk-name">
                {info.name} <span className="perk-pos">{info.position}</span>
              </span>
              <span className="perk-text">Entra na zona: {info.trigger}.</span>
              <span className="perk-text">{info.effect}</span>
              {disabled && <span className="perk-text muted">Ninguém no depth chart joga de {POSITION_LABELS[info.position]}. Monte a posição primeiro.</span>}
            </label>
          );
        })}
      </div>
      {current && candidates.length > 0 && (
        <div role="radiogroup" aria-label={WHO[side]} className="captains-who" ref={who.ref} onKeyDown={who.onKeyDown}>
          <p className="muted">{WHO[side]}</p>
          {candidates.map((id) => (
            <label key={id} className="who-option">
              <input type="radio" name={`who-${side}`} checked={current.species === id} onChange={() => choose({ species: id, xFactor: current.xFactor })} />
              <Sprite id={id} size={32} />
              <span>{speciesName(id)}</span>
            </label>
          ))}
        </div>
      )}
    </section>
  );
}

/** Aba "Capitães": um perk de ataque e um de defesa, cada um com o Pokémon que o lidera. Os dois lados são opcionais. */
export function CaptainsEditor({ draft, dispatch }: Props) {
  return (
    <div className="captains-editor">
      <p className="muted">
        Um capitão entra na zona depois de uma sequência de jogadas e ganha o perk até sofrer uma jogada ruim ou o adversário pedir timeout.
        Sem capitão, o time joga normalmente.
      </p>
      <div className="captains-grid">
        <Side side="offense" draft={draft} dispatch={dispatch} />
        <Side side="defense" draft={draft} dispatch={dispatch} />
      </div>
    </div>
  );
}
