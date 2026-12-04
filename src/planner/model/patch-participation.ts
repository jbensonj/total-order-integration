import type { RecordedOutcome } from '../shared/account';
import type { ScheduleEntry } from '../shared/history';
import type { SignalPull } from './pull-archive';
import { countPulledAppearances } from './pulled-items.ts';
import { day, hour, possiblePullTimes, wallClock } from './pull-time.ts';

function patchWindows(entries: readonly ScheduleEntry[]) {
  const groups = new Map<string, ScheduleEntry[]>();
  for (const entry of entries) {
    const group = groups.get(entry.patch) ?? [];
    group.push(entry);
    groups.set(entry.patch, group);
  }
  const patches = [...groups].map(([patch, rows]) => {
    const startDate = Math.min(...rows.map(row => wallClock(row.startDate!)));
    const launch = rows.find(row => wallClock(row.startDate!) === startDate && row.afterMaintenanceUtc);
    const shutdown = launch?.afterMaintenanceUtc ? Date.parse(launch.afterMaintenanceUtc) : undefined;
    const versionEnd = rows.find(row => row.patchEndUtc)?.patchEndUtc;
    // For a completed game pull, a published patch shutdown separates versions,
    // even when servers reopened earlier than estimated. Otherwise only a release
    // day is known, and that date spans different UTC instants across global servers.
    return { patch, startDate, shutdown, earliestStartUtc: shutdown ?? startDate - 8 * hour,
      versionEndUtc: versionEnd ? Date.parse(versionEnd) : undefined,
      endDate: Math.max(...rows.map(row => wallClock(row.endDate))),
      endLocal: Math.max(...rows.map(row => wallClock(row.endDate, row.endServerTime) + (row.endServerTime ? 1000 : 0))) };
  }).sort((a, b) => a.startDate - b.startDate);
  return patches.map((patch, index) => {
    const next = patches[index + 1];
    // A channel can stay open into another version. An ordinary dated pull
    // belongs to the running version, even when that older channel is still open.
    const contiguous = next && next.startDate <= patch.endDate + day;
    return { patch: patch.patch, startUtc: patch.shutdown, latestStartLocal: patch.startDate + day,
      endUtc: Math.min(patch.versionEndUtc ?? Infinity, contiguous ? next.earliestStartUtc : Infinity),
      endLocal: contiguous || patch.versionEndUtc !== undefined ? Infinity : patch.endLocal };
  });
}

export function participatedPatches(entries: readonly ScheduleEntry[], records: readonly SignalPull[],
  outcomes: readonly RecordedOutcome[] = [], evidence?: Readonly<Record<string, {onBanner: number}>>): Set<string> {
  const confirmed = entries.filter(entry => entry.certainty === 'confirmed' && entry.startDate);
  const windows = patchWindows(confirmed);
  const played = new Set<string>();
  const patchesByAppearance = new Map<string, string>();
  const imported = evidence ? undefined : countPulledAppearances(records, confirmed);
  for (const entry of confirmed) {
    for (const id of [entry.id, entry.engineAppearanceId]) {
      if (!id) continue;
      patchesByAppearance.set(id, entry.patch);
      if ((evidence?.[id]?.onBanner ?? imported?.[id] ?? 0) > 0) played.add(entry.patch);
    }
  }
  function includeDate(record: Pick<SignalPull, 'time' | 'timestampMs'>) {
    const time = possiblePullTimes(record);
    if (!time) return;
    const window = windows.find(w => (w.startUtc !== undefined ? time.firstUtc >= w.startUtc : time.firstLocal >= w.latestStartLocal)
      && time.lastUtc < w.endUtc && time.lastLocal < w.endLocal);
    if (window) played.add(window.patch);
  }
  for (const record of records) includeDate(record);
  for (const outcome of outcomes) {
    if (outcome.method !== 'pulls' || !(outcome.pulls > 0)) continue;
    const patch = patchesByAppearance.get(outcome.appearanceId);
    if (patch) played.add(patch);
    includeDate({timestampMs: Date.parse(outcome.occurredAt)});
  }
  return played;
}
