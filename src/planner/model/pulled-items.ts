import { agentNames, engineNames } from '../../roster/catalog.mjs';
import type { ScheduleEntry } from '../shared/history';
import type { SignalPull } from './pull-archive';

const nameKey = (name: string) => name.toLowerCase().normalize('NFKD')
  .replace(/\p{M}/gu, '').replace(/[^a-z0-9]/g, '');

// The banner archive uses full display names and SL_ identifiers, whereas
// game history supplies numeric item IDs. Keep variant identities explicit.
const fullAgentNames: Record<string, string> = {
  '1191': 'Ellen Joe', '1261': 'Jane Doe', '1071': 'Caesar King', '1171': 'Burnice White',
  '1221': 'Tsukishiro Yanagi', '1201': 'Asaba Harumasa', '1091': 'Hoshimi Miyabi',
  '1321': 'Evelyn Chevalier', '1331': 'Vivian Banshee', '1291': 'Hugo Vlad',
  '1411': 'Ukinami Yuzuha', '1401': 'Alice Thymefield', '1301': 'Orphie Magnusson & Magus',
  '1561': 'Velina Airgid', '1571': 'Norma Hollowell', '1581': 'Remielle Dan',
  '1591': "Sigrid de L'Azur", '1611': 'Claret Flint', '1621': 'Roxy Ifrita Pryce',
};
const idsByAgentName = new Map([...Object.entries(agentNames), ...Object.entries(fullAgentNames)]
  .map(([id, name]) => [nameKey(name), id]));
const idsByEngineName = new Map(Object.entries(engineNames).map(([id, name]) => [nameKey(name), id]));

interface Appearance {
  id: string;
  startDate: string;
  endDate: string;
}

function indexAppearances(entries: readonly ScheduleEntry[]) {
  const index = new Map<string, Appearance[]>();
  for (const entry of entries) {
    if (entry.certainty !== 'confirmed' || !entry.startDate || !['limited', 'rescreening'].includes(entry.channel)) continue;
    const rescreening = entry.channel === 'rescreening';
    const agentId = entry.characterId.match(/^(?:character:)?(\d+)$/)?.[1] ?? idsByAgentName.get(nameKey(entry.characterName));
    const engineId = entry.engineId?.match(/^(?:engine:)?(\d+)$/)?.[1]
      ?? idsByEngineName.get(nameKey(entry.engineName ?? ''));
    const featured = [[agentId, rescreening ? '102' : '2', entry.id],
      [engineId, rescreening ? '103' : '3', entry.engineAppearanceId]];
    for (const [itemId, channel, id] of featured) {
      if (!itemId || !id) continue;
      const key = channel + '/' + itemId;
      const appearances = index.get(key) ?? [];
      appearances.push({ id, startDate: entry.startDate, endDate: entry.endDate });
      index.set(key, appearances);
    }
  }
  return index;
}

// The schedule has calendar dates and no cutover hour. Live rows retain a
// server-local date; backup-only timestamps have no server timezone. Consider
// every calendar date the instant could have on a supported global server.
function possibleDates(row: SignalPull): [string, string] | null {
  const day = row.time?.match(/^(\d{4}-\d{2}-\d{2}) \d{2}:\d{2}:\d{2}$/)?.[1];
  if (day) return [day, day];
  const utc = row.timestampMs;
  if (utc == null || !Number.isFinite(utc)) return null;
  const dateAt = (hours: number) => new Date(utc + hours * 3_600_000).toISOString().slice(0, 10);
  return [dateAt(-5), dateAt(8)];
}

export function countPulledAppearances(records: readonly SignalPull[], entries: readonly ScheduleEntry[]): Record<string, number> {
  const appearances = indexAppearances(entries);
  const byAppearance: Record<string, number> = {};
  const seen = new Set<string>();
  for (const row of records) {
    if (row.rank_type !== '4' || seen.has(row.id)) continue;
    seen.add(row.id);
    const candidates = appearances.get(row.gacha_type + '/' + row.item_id);
    if (!candidates) continue;
    const dates = possibleDates(row);
    if (!dates) continue;
    const [first, last] = dates;
    const matches = candidates.filter(window => window.startDate <= last && first <= window.endDate);
    const match = matches[0];
    if (matches.length === 1 && match.startDate < first && last < match.endDate) {
      byAppearance[match.id] = (byAppearance[match.id] ?? 0) + 1;
    }
  }
  return byAppearance;
}
