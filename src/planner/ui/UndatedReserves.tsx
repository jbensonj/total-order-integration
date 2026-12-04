import type { UndatedAgent } from '../shared/history';
import { NumberInput } from './NumberInput';

export function UndatedReserves({ agents, reserves, openId, onOpen, onReserve }: {
  agents: UndatedAgent[]; reserves: Record<string, number>; openId: string | null;
  onOpen: (id: string | null) => void; onReserve: (id: string, amount: number) => void;
}) {
  return <div className="undated-grid">{agents.map(agent => {
    const amount = reserves[agent.id] ?? 0;
    const expanded = openId === agent.id;
    return <article key={agent.id} className={`banner-tile${amount ? ' selected' : ''}`}>
      <button className="tile-header" type="button" aria-expanded={expanded} aria-controls={'reserve-' + agent.id}
        onClick={() => onOpen(expanded ? null : agent.id)}>
        <span className="avatar" aria-hidden="true">{agent.characterName.charAt(0)}</span>
        <span className="tile-name">{agent.characterName}</span>
        <span className="tile-status">{amount ? `${amount.toLocaleString()} reserved` : '+ Reserve'}</span>
      </button>
      {expanded && <div className="reserve-editor" id={'reserve-' + agent.id}>
        <label>Pulls to reserve now <NumberInput value={amount} label={`Pulls to reserve for ${agent.characterName}`}
          onValue={value => onReserve(agent.id, value)} /></label>
        <div className="reserve-source">{agent.patchHint ? `Patch ${agent.patchHint} expected · ` : ''}Banner date unconfirmed
          {agent.sources.length > 0 && <a href={agent.sources[0]} target="_blank" rel="noreferrer">Source</a>}
        </div>
      </div>}
    </article>;
  })}</div>;
}
