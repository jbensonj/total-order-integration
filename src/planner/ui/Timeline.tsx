import type { ReactNode } from 'react';
import type { HistoryEntry } from '../shared/history';
import { dateLabel, rangeLabels, type HistoryPhase } from './history-layout';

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
        {current ? 'Now · ' : note ? note + ' · ' : ''}Patch {name}
      </h2>
      {children}
    </section>
  );
}

export function TimelinePhase<T extends HistoryEntry>({
  patch, phase, state, referenceYear, renderPair,
}: {
  patch: string;
  phase: HistoryPhase<T>;
  state: 'past' | 'current' | 'upcoming';
  referenceYear: number;
  renderPair: (entry: T) => ReactNode;
}) {
  const label = phase.label ?? (phase.number === null ? 'Phase unknown' : `Phase ${phase.number}`);
  const range = phase.start && phase.start !== phase.end ? rangeLabels(phase.start, phase.end, referenceYear) : null;
  const extensions = new Map<string, string[]>();
  for (const entry of phase.entries) {
    if (entry.endDate === phase.end) continue;
    const names = extensions.get(entry.endDate) ?? [];
    names.push(entry.engineName ? `${entry.characterName} + W-Engine` : entry.characterName);
    extensions.set(entry.endDate, names);
  }

  return (
    <section className="phase has-dates" aria-label={`Patch ${patch} ${label}`}>
      <div className={`phase-marker ${state}`}>
        <span>{label}</span><i aria-hidden="true" />
      </div>
      <p className="phase-dates">
        {phase.channel === 'rescreening' && <span>Rescreening · </span>}
        {range && <><time dateTime={phase.start!}>{range.first}</time>–</>}
        {!phase.start && 'Ends '}
        <time dateTime={phase.end}>{range?.last ?? dateLabel(phase.end, referenceYear)}</time>
        {[...extensions].map(([end, names]) => <span key={end}> · {names.join(', ')} through <time dateTime={end}>{dateLabel(end, referenceYear, phase.end)}</time></span>)}
      </p>
      <div className="phase-pairs">{phase.entries.map(entry => renderPair(entry))}</div>
    </section>
  );
}
