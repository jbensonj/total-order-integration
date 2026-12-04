import type { ReactNode } from 'react';
import type { HistoryEntry } from '../shared/history';
import type { HistoryPhase } from './history-layout';

export function TimelinePatch({
  name, current = false, note, children,
}: {
  name: string;
  current?: boolean;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="patch" aria-label={`Patch ${name}`}>
      <h2 className="patch-heading">
        {current ? 'Now · ' : ''}Patch {name}
        {note && <span> · {note}</span>}
      </h2>
      {children}
    </section>
  );
}

export function TimelinePhase<T extends HistoryEntry>({
  patch, phase, state, renderPair,
}: {
  patch: string;
  phase: HistoryPhase<T>;
  state: 'past' | 'current' | 'upcoming';
  renderPair: (entry: T) => ReactNode;
}) {
  const label = phase.label ?? (phase.number === null ? 'Phase unknown' : `Phase ${phase.number}`);

  return (
    <section className="phase has-dates" aria-label={`Patch ${patch} ${label}`}>
      <div className={`phase-marker ${state}`}>
        <span>{label}</span><i aria-hidden="true" />
      </div>
      <p className="phase-dates">
        {phase.channel === 'rescreening' && <span>Rescreening · </span>}
        {phase.start ? <>{phase.end === null && 'Starts '}<time dateTime={phase.start}>{phase.start}</time></> : 'Start not set'}
        {phase.end !== null && <> – <time dateTime={phase.end}>{phase.end}</time></>}
      </p>
      <div className="phase-pairs">{phase.entries.map(entry => phase.end === null
        ? <div key={entry.id} className="phase-offer">{renderPair(entry)}
            <p className="offer-end">Ends <time dateTime={entry.endDate}>{entry.endDate}</time></p>
          </div>
        : renderPair(entry))}</div>
    </section>
  );
}
