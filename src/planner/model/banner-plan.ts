import type { Banner } from '../shared/banner';
import type { RecordedOutcome } from '../shared/account';
import type { ScheduleEntry, UndatedAgent } from '../shared/history';
import type { SignalPull } from './pull-archive';
import { countPulledAppearances, featuredItemId, itemIdByName, ownershipEvidence, type ShowcaseGear } from './pulled-items.ts';

export interface BannerEvidence {
  owned: number;
  onBanner: number;
  fromHistory: number;
  fromStable: number;
  fromShowcase: number;
  refinement: number;
  recorded: number;
}

const nameKey = (kind: Banner['kind'], name: string) => `${kind}:${name.trim().toLowerCase()}`;

type PlannerEntry = ScheduleEntry | UndatedAgent;

export function bannersFor(entry: PlannerEntry): Banner[] {
  const banners: Banner[] = [{id:entry.id, kind:'character', name:entry.characterName, initial:entry.characterName.charAt(0)}];
  if ('status' in entry && entry.status === 'past' && (!entry.engineName || !entry.engineAppearanceId)) return banners;
  const engineId = ('engineAppearanceId' in entry && entry.engineAppearanceId) || `${entry.id}:engine`;
  const name = entry.engineName || `${entry.characterName} W-Engine`;
  banners.push({id:engineId, kind:'engine', name, initial:entry.engineName?.charAt(0) || 'W'});
  return banners;
}

function appearances(entries: readonly PlannerEntry[]) {
  return entries.flatMap(entry => bannersFor(entry).map(item => {
    const id = 'certainty' in entry ? featuredItemId(entry, item.kind) : itemIdByName(item.kind, item.name);
    return {...item, itemKey:id ?? nameKey(item.kind, item.name)};
  }));
}

export function buildBannerEvidence(
  entries: readonly ScheduleEntry[], records: readonly SignalPull[], showcase: readonly ShowcaseGear[] | null,
  outcomes: readonly RecordedOutcome[] = [], undated: readonly UndatedAgent[] = [],
): Record<string, BannerEvidence> {
  const items = appearances([...entries, ...undated]);
  const byAppearance = new Map(items.map(item => [item.id, item]));
  const byName = new Map(items.map(item => [nameKey(item.kind, item.name), item.itemKey]));
  const acquired = ownershipEvidence(records, showcase);
  const importedByRun = countPulledAppearances(records, entries);
  const paidByRun = new Map<string, number>();
  const recordedByItem = new Map<string, { paid: number; free: number }>();
  const seen = new Set<string>();
  for (const outcome of outcomes) {
    if (seen.has(outcome.id)) continue;
    seen.add(outcome.id);
    const item = byAppearance.get(outcome.appearanceId);
    const key = item?.itemKey ?? byName.get(nameKey(outcome.kind, outcome.name));
    if (!key) continue;
    const counts = recordedByItem.get(key) ?? { paid:0, free:0 };
    if (outcome.method === 'free') counts.free += outcome.copies;
    else {
      counts.paid += outcome.copies;
      if (item) paidByRun.set(item.id, (paidByRun.get(item.id) ?? 0) + outcome.copies);
    }
    recordedByItem.set(key, counts);
  }

  const result: Record<string, BannerEvidence> = {};
  const paidAcrossRuns = new Map<string, number>();
  for (const item of items) {
    const onBanner = Math.max(importedByRun[item.id] ?? 0, paidByRun.get(item.id) ?? 0);
    paidAcrossRuns.set(item.itemKey, (paidAcrossRuns.get(item.itemKey) ?? 0) + onBanner);
    const observed = acquired[item.itemKey];
    const recorded = recordedByItem.get(item.itemKey);
    result[item.id] = { owned:0, onBanner, fromHistory:observed?.pulled ?? 0, fromStable:observed?.stable ?? 0, fromShowcase:observed?.showcased ?? 0,
      refinement:observed?.refinement ?? 0, recorded:recorded ? recorded.paid + recorded.free : 0 };
  }
  for (const item of items) {
    const evidence = result[item.id];
    const recorded = recordedByItem.get(item.itemKey);
    // Imported and manually recorded pulls can describe the same acquisition.
    // Free copies are distinct from all pulls and may already appear in the showcase.
    // Stable pulls are separate acquisitions even when a manual featured result has no matching import.
    const featured = Math.max(recorded?.paid ?? 0, paidAcrossRuns.get(item.itemKey) ?? 0);
    const paid = Math.max(evidence.fromHistory, evidence.fromStable + featured);
    const owned = Math.max(evidence.fromShowcase, paid + (recorded?.free ?? 0));
    evidence.owned = item.kind === 'character' ? Math.min(7, owned) : owned;
  }
  return result;
}

export function additionalTargets(entries: readonly ScheduleEntry[], evidence: Readonly<Record<string, BannerEvidence>>,
  targets: Readonly<Record<string, number>>, undated: readonly UndatedAgent[] = []): Record<string, number> {
  const future = entries.filter(entry => entry.status !== 'past' && entry.certainty === 'confirmed' && entry.startDate)
    .sort((a, b) => a.startDate!.localeCompare(b.startDate!) || (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  const planned = new Map<string, number>();
  const additional: Record<string, number> = {};
  // Undated targets are budgeted today, ahead of dated targets for the same item.
  for (const item of appearances([...undated, ...future])) {
    const target = targets[item.id];
    if (!Number.isSafeInteger(target) || target <= 0) continue;
    const floor = Math.max(evidence[item.id]?.owned ?? 0, planned.get(item.itemKey) ?? 0);
    const goal = item.kind === 'character' ? Math.min(7, target) : target;
    if (goal > floor) {
      additional[item.id] = goal - floor;
      planned.set(item.itemKey, goal);
    }
  }
  return additional;
}
