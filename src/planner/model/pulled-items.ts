import { agentNames, engineNames } from '../../roster/catalog.mjs';
import type { ScheduleEntry } from '../shared/history';
import type { SignalPull } from './pull-archive';
import type { Banner } from '../shared/banner';
import { day, possiblePullTimes, wallClock } from './pull-time.ts';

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

export const itemIdByName = (kind: Banner['kind'], name: string) =>
  (kind === 'character' ? idsByAgentName : idsByEngineName).get(nameKey(name));

export function featuredItemId(entry: Pick<ScheduleEntry, 'characterId' | 'characterName' | 'engineId' | 'engineName'>,
  kind: Banner['kind']): string | undefined {
  if (kind === 'character') {
    return entry.characterId.match(/^(?:character:)?(\d+)$/)?.[1] ?? itemIdByName(kind, entry.characterName);
  }
  return entry.engineId?.match(/^(?:engine:)?(\d+)$/)?.[1] ?? itemIdByName(kind, entry.engineName ?? '');
}

export interface ShowcaseGear {
  id: number;
  mindscape?: string | number | null;
  w_engine_id?: number | null;
  refinement?: string | number | null;
}

export interface ItemOwnership {
  pulled: number;
  stable: number;
  showcased: number;
  copies: number;
  refinement: number;
}

function observedTier(value: ShowcaseGear['mindscape'], prefix: 'M' | 'R', min: number, max: number) {
  if (typeof value === 'string') {
    const digits = value.startsWith(prefix) ? value.slice(1) : value;
    if (!/^\d$/.test(digits)) return null;
    value = Number(digits);
  }
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null;
}

/** Evidence from a single selected tracker profile and a single associated showcase snapshot. */
export function ownershipEvidence(records: readonly SignalPull[], showcase: readonly ShowcaseGear[] | null = null) {
  const result: Record<string, ItemOwnership> = {};
  const agentIds = new Set(Object.keys(agentNames));
  const evidence = (id: string) => result[id] ??= { pulled: 0, stable: 0, showcased: 0, copies: 0, refinement: 0 };
  const seenPulls = new Set<string>();
  for (const row of records) {
    if (seenPulls.has(row.id) || !/^[1-9]\d*$/.test(row.item_id)) continue;
    seenPulls.add(row.id);
    const item = evidence(row.item_id);
    item.pulled++;
    if (row.gacha_type === '1') item.stable++;
  }

  // A physical engine can be equipped on only one agent at a time. Count each
  // visible agent once within this snapshot, including distinct engines of the same model.
  const seenAgents = new Set<number>();
  for (const gear of showcase ?? []) {
    if (!Number.isSafeInteger(gear.id) || gear.id <= 0 || seenAgents.has(gear.id)) continue;
    seenAgents.add(gear.id);
    const id = String(gear.id);
    agentIds.add(id);
    evidence(id).showcased = 1 + (observedTier(gear.mindscape, 'M', 0, 6) ?? 0);
    if (typeof gear.w_engine_id !== 'number' || !Number.isSafeInteger(gear.w_engine_id) || gear.w_engine_id <= 0) continue;
    const engine = evidence(String(gear.w_engine_id));
    const tier = observedTier(gear.refinement, 'R', 1, 5);
    engine.showcased += tier ?? 1;
    engine.refinement = Math.max(engine.refinement, tier ?? 0);
  }
  for (const [id, item] of Object.entries(result)) {
    const minimum = Math.max(item.pulled, item.showcased);
    item.copies = agentIds.has(id) ? Math.min(7, minimum) : minimum;
  }
  return result;
}

interface Appearance {
  id: string;
  maintenance?: number;
  earliestStart: number;
  latestStart: number;
  earliestEnd: number;
  latestEnd: number;
}

function indexAppearances(entries: readonly ScheduleEntry[]) {
  const index = new Map<string, Appearance[]>();
  for (const entry of entries) {
    if (entry.certainty !== 'confirmed' || !entry.startDate || !['limited', 'rescreening'].includes(entry.channel)) continue;
    const rescreening = entry.channel === 'rescreening';
    const agentId = featuredItemId(entry, 'character');
    const engineId = featuredItemId(entry, 'engine');
    const featured = [[agentId, rescreening ? '102' : '2', entry.id],
      [engineId, rescreening ? '103' : '3', entry.engineAppearanceId]];
    for (const [itemId, channel, id] of featured) {
      if (!itemId || !id) continue;
      const key = channel + '/' + itemId;
      const appearances = index.get(key) ?? [];
      const start = wallClock(entry.startDate, entry.startServerTime);
      const end = wallClock(entry.endDate, entry.endServerTime);
      appearances.push({ id, maintenance: entry.afterMaintenanceUtc ? Date.parse(entry.afterMaintenanceUtc) : undefined,
        earliestStart: start, latestStart: start + (entry.startServerTime ? 0 : day),
        earliestEnd: end + (entry.endServerTime ? 1000 : 0), latestEnd: end + (entry.endServerTime ? 1000 : day) });
      index.set(key, appearances);
    }
  }
  return index;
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
    const time = possiblePullTimes(row);
    if (!time) continue;
    // For a phase explicitly launching after an update, an actual pull after
    // shutdown means maintenance has ended, even if the servers reopened early.
    const matches = candidates.filter(window => (window.maintenance !== undefined
      ? time.lastUtc >= window.maintenance : time.lastLocal >= window.earliestStart) && time.firstLocal < window.latestEnd);
    const match = matches[0];
    if (matches.length === 1 && (match.maintenance !== undefined
      ? time.firstUtc >= match.maintenance : time.firstLocal >= match.latestStart) && time.lastLocal < match.earliestEnd) {
      byAppearance[match.id] = (byAppearance[match.id] ?? 0) + 1;
    }
  }
  return byAppearance;
}
