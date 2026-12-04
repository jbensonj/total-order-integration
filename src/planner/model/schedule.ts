import catalog from './schedule.json' with { type: 'json' };
import type { ScheduleData, ScheduleEntry, TransitionPreview } from '../shared/history';
import { featuredItemId } from './pulled-items.ts';

type CatalogEntry = Omit<ScheduleEntry, 'status'>;
const entries = catalog.entries as CatalogEntry[];
const releases = [...catalog.releases].sort((a, b) => a.opensAt.localeCompare(b.opensAt));
const patchEnds = new Map(releases.map(release => [release.patch, release.endsAt]));

// Use the full catalog so hiding a debut patch cannot turn a rerun into a debut.
const agentKey = (entry: CatalogEntry) => featuredItemId(entry, 'character') ?? entry.characterId;
const firstOpening = new Map<string, string>();
for (const entry of entries) {
  if (entry.certainty !== 'confirmed' || !entry.startDate) continue;
  const agent = agentKey(entry);
  const earliest = firstOpening.get(agent);
  if (!earliest || entry.startDate < earliest) firstOpening.set(agent, entry.startDate);
}

export function outcomeTarget(id: string) {
  const entry = entries.find(row => row.id === id || row.engineAppearanceId === id);
  if (!entry || entry.certainty !== 'confirmed') return null;
  const engine = entry.engineAppearanceId === id;
  return { name: engine ? entry.engineName! : entry.characterName, kind: engine ? 'engine' as const : 'character' as const,
    startDate: entry.startDate!, endDate: entry.endDate };
}

export function readSchedule(preview?: TransitionPreview, clock = new Date()): ScheduleData {
  const release = releases.find(item => Date.parse(item.opensAt) > clock.getTime()) ?? releases.at(-1);
  let instant = clock.getTime();
  if (release && preview) {
    instant = preview === 'before' ? Date.parse(release.maintenanceAt) - 60_000
      : preview === 'maintenance' ? Date.parse(release.maintenanceAt) + 60_000
        : Date.parse(release.opensAt) + 60_000;
  }
  const now = new Date(instant).toISOString();
  const asOf = now.slice(0, 10);
  const schedule = entries.map((entry): ScheduleEntry => {
    let status: ScheduleEntry['status'] = entry.certainty === 'speculative' ? 'upcoming'
      : entry.endDate < asOf ? 'past' : entry.startDate && entry.startDate > asOf ? 'upcoming' : 'current';
    if (entry.certainty === 'confirmed') {
      for (const window of releases) {
        // A crossover channel can stay open into the following version.
        if (entry.patch === window.previousPatch && entry.endDate <= window.opensAt.slice(0, 10)
          && instant >= Date.parse(window.maintenanceAt)) status = 'past';
        if (entry.patch === window.patch && instant < Date.parse(window.opensAt)) status = 'upcoming';
      }
    }
    const first = firstOpening.get(agentKey(entry));
    const isRerun = entry.channel === 'rescreening' || Boolean(first && entry.startDate && first < entry.startDate);
    return { ...entry, isRerun, patchEndUtc: patchEnds.get(entry.patch), status };
  });
  return { now, asOf, preview, entries: schedule, announced: catalog.announced, speculative: catalog.speculative,
    coverage: catalog.coverage, characters: catalog.characters,
    engines: catalog.engines, issues: catalog.issues,
    release: release ? { ...release, state: instant < Date.parse(release.maintenanceAt) ? 'upcoming'
      : instant < Date.parse(release.opensAt) ? 'maintenance' : 'expected-live' } : undefined };
}
