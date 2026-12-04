import type { HistoryEntry } from '../shared/history';

type HistoryPhase<T extends HistoryEntry> = {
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
    || a.endDate.localeCompare(b.endDate)
    || (a.phase ?? 0) - (b.phase ?? 0)
    || (a.displayOrder ?? 0) - (b.displayOrder ?? 0)
    || a.id.localeCompare(b.id),
  );
  const patches = new Map<string, { name: string; phases: HistoryPhase<T>[] }>();

  for (const entry of oldestFirst) {
    let patch = patches.get(entry.patch);
    if (!patch) {
      patch = { name: entry.patch, phases: [] };
      patches.set(entry.patch, patch);
    }
    const key = entry.periodId ?? JSON.stringify([entry.phase, entry.startDate, entry.endDate]);
    let phase = patch.phases.find(candidate => candidate.key === key);
    if (!phase) {
      phase = { key, number: entry.phase, label: entry.phaseLabel, channel: entry.channel,
        start: entry.startDate, end: entry.endDate, entries: [] };
      patch.phases.push(phase);
    }
    phase.entries.push(entry);
  }

  return [...patches.values()];
}
