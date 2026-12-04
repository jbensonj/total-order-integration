import type { HistoryEntry } from '../shared/history';

export type HistoryPhase<T extends HistoryEntry> = {
  key: string;
  number: number | null;
  start: string | null;
  end: string;
  label?: string;
  channel?: string;
  entries: T[];
};

export function groupHistory<T extends HistoryEntry>(entries: T[]) {
  // ISO calendar dates sort correctly as strings; patch labels do not (1.10 vs 1.9).
  const oldestFirst = [...entries].sort((a, b) =>
    (a.startDate ?? a.endDate).localeCompare(b.startDate ?? b.endDate)
    || (a.phase ?? 0) - (b.phase ?? 0)
    || (a.displayOrder ?? 0) - (b.displayOrder ?? 0)
    || a.endDate.localeCompare(b.endDate)
    || a.id.localeCompare(b.id),
  );
  const patches = new Map<string, { name: string; phases: HistoryPhase<T>[] }>();

  for (const entry of oldestFirst) {
    let patch = patches.get(entry.patch);
    if (!patch) {
      patch = { name: entry.patch, phases: [] };
      patches.set(entry.patch, patch);
    }
    // Banner period IDs identify individual offers. Multiple offers in one
    // numbered phase can start together and close on different days.
    const key = entry.phase !== null && entry.startDate
      ? JSON.stringify(['phase', entry.phase, entry.startDate, entry.channel])
      : JSON.stringify(['period', entry.periodId ?? entry.id, entry.startDate, entry.channel]);
    let phase = patch.phases.find(candidate => candidate.key === key);
    if (!phase) {
      phase = { key, number: entry.phase, label: entry.phaseLabel, channel: entry.channel,
        start: entry.startDate, end: entry.endDate, entries: [] };
      patch.phases.push(phase);
    } else if (entry.endDate < phase.end) phase.end = entry.endDate;
    phase.entries.push(entry);
  }

  for (const patch of patches.values()) {
    for (const phase of patch.phases) {
      phase.entries.sort((a, b) => Number(a.isRerun === true) - Number(b.isRerun === true));
    }
  }
  return [...patches.values()];
}

const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const monthDayYear = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function dateLabel(date: string, referenceYear: number, after?: string) {
  const value = new Date(date + 'T00:00:00Z');
  const yearIsClear = value.getUTCFullYear() === referenceYear || date.slice(0, 4) === after?.slice(0, 4);
  return (yearIsClear ? monthDay : monthDayYear).format(value);
}

export function rangeLabels(start: string, end: string, referenceYear: number) {
  const startYear = Number(start.slice(0, 4));
  const endYear = Number(end.slice(0, 4));
  // In a single year, the year on the last date applies to the whole range.
  const first = dateLabel(start, startYear === endYear ? startYear : referenceYear);
  if (start.slice(0, 7) === end.slice(0, 7)) {
    const day = Number(end.slice(8));
    return { first, last: endYear === referenceYear ? String(day) : `${day}, ${endYear}` };
  }
  return { first, last: dateLabel(end, referenceYear) };
}
