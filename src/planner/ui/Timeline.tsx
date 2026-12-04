import type { ReactNode } from 'react';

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

export function TimelinePhase({
  patch, number, phaseLabel, channel, state = 'upcoming', dates, children,
}: {
  patch: string;
  number: number | null;
  phaseLabel?: string;
  channel?: string;
  state?: 'past' | 'current' | 'upcoming';
  dates?: { start: string | null; end: string | null };
  children: ReactNode;
}) {
  const label = phaseLabel ?? (number === null ? 'Phase unknown' : `Phase ${number}`);

  return (
    <section className="phase has-dates" aria-label={`Patch ${patch} ${label}`}>
      <div className={`phase-marker ${state}`}>
        <span>{label}</span><i aria-hidden="true" />
      </div>
      <p className="phase-dates">
        {channel === 'rescreening' && <span>Rescreening · </span>}
        {dates?.start || dates?.end ? (
          <>
            {dates.start ? <time dateTime={dates.start}>{dates.start}</time> : 'Start not set'}
            {' – '}
            {dates.end ? <time dateTime={dates.end}>{dates.end}</time> : 'End not set'}
          </>
        ) : 'Dates not set'}
      </p>
      <div className="phase-pairs">{children}</div>
    </section>
  );
}
