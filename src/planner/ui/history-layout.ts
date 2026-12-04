import type { HistoryEntry } from '../shared/history';

export type HistoryPhase<T extends HistoryEntry> = {
  key: string;
  number: number | null;
  start: string | null;
  end: string | null;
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
    } else if (phase.end !== entry.endDate) phase.end = null;
    phase.entries.push(entry);
  }

  return [...patches.values()];
}
