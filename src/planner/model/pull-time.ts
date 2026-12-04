import type { SignalPull } from './pull-archive';

export const hour = 3_600_000;
export const day = 24 * hour;
export const wallClock = (date: string, time = '00:00:00') => Date.parse(date + 'T' + time + 'Z');

export function possiblePullTimes(row: Pick<SignalPull, 'timestampMs' | 'time'>) {
  const wall = row.time ? Date.parse(row.time.replace(' ', 'T') + 'Z') : NaN;
  const utc = row.timestampMs ?? NaN;
  if (!Number.isFinite(wall) && !Number.isFinite(utc)) return null;
  // A normalized API row can contain both clocks. A backup may have only
  // UTC, and a server response without region information may have only local time.
  return {
    firstLocal: Number.isFinite(wall) ? wall : utc - 5 * hour,
    lastLocal: Number.isFinite(wall) ? wall : utc + 8 * hour,
    firstUtc: Number.isFinite(utc) ? utc : wall - 8 * hour,
    lastUtc: Number.isFinite(utc) ? utc : wall + 5 * hour,
  };
}
