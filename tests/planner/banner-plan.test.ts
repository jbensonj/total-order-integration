import { test } from 'node:test';
import assert from 'node:assert/strict';
import { additionalTargets, bannersFor, buildBannerEvidence } from '../../src/planner/model/banner-plan.ts';
import { readSchedule } from '../../src/planner/model/schedule.ts';
import type { SignalPull } from '../../src/planner/model/pull-archive.ts';
import type { RecordedOutcome } from '../../src/planner/shared/account.d.ts';
import type { ScheduleEntry } from '../../src/planner/shared/history.d.ts';

const template = readSchedule().entries.find(entry => entry.id === '1.0-ellen')!;
const run = (id: string, month: string, status: ScheduleEntry['status']): ScheduleEntry => ({...template,
  id, engineAppearanceId:id + '-engine', status, startDate:`2026-${month}-01`, endDate:`2026-${month}-21`,
});
const old = run('old', '01', 'past');
const current = run('current', '02', 'current');
const future = run('future', '03', 'upcoming');
const entries = [future, old, current];
const pull = (id: string, date: string): SignalPull => ({id, item_id:'1191', rank_type:'4', gacha_type:'2',
  timestampMs:Date.parse(date + 'T12:00:00Z')});
const recorded = (id: string, entry: ScheduleEntry, copies: number, method: RecordedOutcome['method']): RecordedOutcome => ({
  id, snapshotId:'wallet', appearanceId:entry.id, occurredAt:entry.startDate! + 'T18:00:00Z', method, copies,
  tapes:method === 'pulls' ? copies : 0, polychrome:0, balanceAction:'already-included',
  name:entry.characterName, kind:'character', pulls:method === 'pulls' ? copies : 0, recordedAt:'2026-02-18T18:00:00Z',
});

test('reconciles paid records within the same run, adds distinct reruns and free grants, and deduplicates repeated outcomes', () => {
  const imported = [pull('1','2026-01-12'), pull('2','2026-01-13'), pull('3','2026-02-14')];
  const oldManual = recorded('a', old, 1, 'pulls');
  const newManual = recorded('b', current, 2, 'pulls');
  const gift = recorded('c', current, 1, 'free');
  const result = buildBannerEvidence(entries, imported, [{id:1191, mindscape:'M3', w_engine_id:14119, refinement:'R2'}],
    [oldManual, newManual, gift, gift]);
  assert.deepEqual(result.current, {owned:5, onBanner:2, fromHistory:3, fromStable:0, fromShowcase:4, refinement:0, recorded:4});
  assert.equal(result.old.onBanner, 2);
  assert.equal(result.future.owned, 5);
  assert.equal(result.future.onBanner, 0);
  assert.deepEqual(result['future-engine'], {owned:2, onBanner:0, fromHistory:0, fromStable:0, fromShowcase:2, refinement:2, recorded:0});
});

test('unattributed pulls and renamed appearances establish ownership conservatively; free grants do not mark a banner as pulled', () => {
  const uncertain = pull('1', '2026-01-01');
  const renamed = {...recorded('a', old, 1, 'pulls'), appearanceId:'retired-appearance-id'};
  const gift = recorded('b', old, 1, 'free');
  const result = buildBannerEvidence(entries, [uncertain], null, [renamed, gift]);
  assert.deepEqual(result.old, {owned:2, onBanner:0, fromHistory:1, fromStable:0, fromShowcase:0, refinement:0, recorded:2});
  const high = buildBannerEvidence(entries, [], [{id:1191, mindscape:'M6'}], [recorded('z', current, 7, 'free')]);
  assert.equal(high.current.owned, 7);
  assert.equal(high.current.onBanner, 0);
});

test('a later Stable Channel copy adds to a recorded featured copy exactly once', () => {
  const stable = {...pull('1','2026-02-14'), gacha_type:'1'};
  const featured = recorded('a', old, 1, 'pulls');
  for (const records of [[stable, stable], [stable, pull('2', '2026-01-12')]]) {
    const evidence = buildBannerEvidence(entries, records, [{id:1191,mindscape:'M1'}], [featured]);
    assert.equal(evidence.old.onBanner, 1);
    assert.equal(evidence.current.onBanner, 0);
    assert.equal(evidence.current.owned, 2);
    assert.equal(evidence.current.fromStable, 1);
    assert.deepEqual(additionalTargets(entries, evidence, {current:3}), {current:1});
  }
});

test('undated agent and engine targets use independent ownership and stable appearance IDs', () => {
  const undated = [
    {id:'returning', characterName:'Ellen Joe', engineName:'Deep Sea Visitor', sources:[]},
    {id:'new-agent', characterName:'Example Future Agent', sources:[]},
  ];
  const evidence = buildBannerEvidence(entries, [pull('1','2026-01-12')],
    [{id:1191,mindscape:'M1',w_engine_id:14119,refinement:'R3'}], [], undated);
  assert.equal(evidence.returning.owned, 2);
  assert.equal(evidence.returning.onBanner, 0);
  assert.equal(evidence.old.onBanner, 1);
  assert.equal(evidence['returning:engine'].owned, 3);
  assert.equal(evidence['returning:engine'].onBanner, 0);
  assert.equal(evidence['new-agent'].owned, 0);
  assert.equal(evidence['new-agent:engine'].owned, 0);
  const placeholder = bannersFor(undated[1])[1];
  assert.equal(placeholder.name, 'Example Future Agent W-Engine');
  assert.equal(placeholder.id, bannersFor({...undated[1], engineName:'Announced Name'})[1].id);
  const targets = {returning:3, 'returning:engine':4, 'current-engine':5, 'new-agent:engine':2};
  assert.deepEqual(additionalTargets(entries, evidence, targets, undated),
    {returning:1, 'returning:engine':1, 'current-engine':1, 'new-agent:engine':2});
});

test('future targets are chronological lifetime totals with only incremental costs across reruns', () => {
  const spec = {...run('spec', '03', 'upcoming'), certainty:'speculative' as const};
  const later = run('later', '04', 'upcoming');
  const all = [later, spec, ...entries];
  const evidence = buildBannerEvidence(all, [], [{id:1191, mindscape:1, w_engine_id:14119, refinement:1}]);
  assert.deepEqual(additionalTargets(all, evidence, {old:7, current:4, future:3, later:10,
    'current-engine':1, 'future-engine':3, 'later-engine':5, spec:7}),
    {current:2, later:3, 'future-engine':2, 'later-engine':2});
  assert.deepEqual(additionalTargets(all, evidence, {current:1, future:NaN, later:1.5}), {});
});

test('items missing numeric IDs can share named reruns without crossing the agent and engine namespaces', () => {
  const unknown = entries.map(entry => ({...entry, characterId:'legacy-custom', engineId:null,
    characterName:'Future Name', engineName:'Future Name'}));
  const [later, past, now] = unknown;
  const evidence = buildBannerEvidence(unknown, [], null, [recorded('free', past, 1, 'free')]);
  assert.equal(evidence[now.id].owned, 1);
  assert.equal(evidence[now.engineAppearanceId!].owned, 0);
  assert.deepEqual(additionalTargets(unknown, evidence, {[now.id]:2, [later.id]:4, [now.engineAppearanceId!]:3}),
    {[now.id]:1, [later.id]:2, [now.engineAppearanceId!]:3});
});
