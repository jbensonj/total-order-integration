import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RecordedOutcome } from '../../src/planner/shared/account';
import type { SignalPull } from '../../src/planner/model/pull-archive';
import type { ScheduleEntry } from '../../src/planner/shared/history';
import { buildBannerEvidence } from '../../src/planner/model/banner-plan.ts';
import { participatedPatches } from '../../src/planner/model/patch-participation.ts';
import { readSchedule } from '../../src/planner/model/schedule.ts';

const entries = readSchedule().entries;
function pull(date: string, type = '1', item = '1241', rank = '4'): SignalPull {
  return {id:'1', gacha_type:type, item_id:item, rank_type:rank, timestampMs: Date.parse(date)};
}

test('a later Stable or off-banner pull contributes to ownership and the patch played, independently of the original release', () => {
  const zhu = entries.filter(entry => entry.characterName === 'Zhu Yuan');
  assert.equal(zhu.length, 2);
  const rows = [pull('2026-10-30T18:00:00Z'), {...pull('2026-10-30T18:01:00Z', '2'), id:'2'}];
  assert.deepEqual([...participatedPatches(entries, rows)], ['3.3']);
  const evidence = buildBannerEvidence(entries, rows, null);
  for (const run of zhu) {
    assert.equal(evidence[run.id].owned, 2);
    assert.equal(evidence[run.id].onBanner, 0);
  }
});

test('each supported channel can establish activity with a low-rarity pull and date-only cutovers stay conservative', () => {
  for (const type of ['1','2','3','5','102','103']) {
    assert.deepEqual([...participatedPatches(entries, [pull('2024-08-22T12:00:00Z', type, '12001', '2')])], ['1.1']);
  }
  assert.deepEqual([...participatedPatches(entries, [pull('2024-08-14T03:00:00Z')])], []);
  assert.deepEqual([...participatedPatches(entries, [{...pull(''), time:'2024-08-15 00:15:00'}])], ['1.1']);
  assert.deepEqual([...participatedPatches(entries, [{...pull(''), time:'2024-08-22 12:32:40'}])], ['1.1']);
  assert.deepEqual([...participatedPatches(entries, [pull(''), pull('2024-05-01T18:00:00Z'), pull('2028-01-01T12:00:00Z')])], []);
});

test('a launch-night pull counts for the new version; a local time straddling the update remains unassigned', () => {
  assert.deepEqual([...participatedPatches(entries, [pull('2026-09-08T21:59:59Z')])], ['3.1']);
  assert.deepEqual([...participatedPatches(entries, [pull('2026-09-09T02:00:00Z')])], ['3.2']);
  assert.deepEqual([...participatedPatches(entries, [{...pull(''), time:'2026-09-09 01:00:00'}])], []);
});

test('a continuing channel does not assign ordinary activity in the new patch to the older one', () => {
  const base = entries.find(row => row.patch === '3.2')!;
  const overlap: ScheduleEntry[] = [
    {...base, patch:'a', startDate:'2025-01-01', endDate:'2025-02-18', afterMaintenanceUtc:'2024-12-31T22:00:00Z'},
    {...base, patch:'b', startDate:'2025-02-11', endDate:'2025-03-02', afterMaintenanceUtc:'2025-02-10T22:00:00Z'},
  ];
  assert.deepEqual([...participatedPatches(overlap, [pull('2025-02-14T06:00:00Z')])], ['b']);
  const split = [{...overlap[0], endDate:'2025-01-10'}, overlap[1]];
  assert.deepEqual([...participatedPatches(split, [pull('2025-01-19T06:00:00Z')])], []);
  assert.deepEqual([...participatedPatches([{...overlap[0], certainty:'speculative'}], [pull('2025-01-09T06:00:00Z')])], []);
});

test('a confirmed appearance establishes activity when the patch transition alone is ambiguous', () => {
  const base = entries.find(row => row.id === '1.0-ellen')!;
  const channel = {...base, startDate:'2025-03-01', startServerTime:'12:00:00', endDate:'2025-03-31'};
  const record = {...pull('', '2', '1191'), time:'2025-03-01 18:00:00'};
  assert.deepEqual([...participatedPatches([channel], [{...record, gacha_type:'1'}])], []);
  assert.deepEqual([...participatedPatches([channel], [record])], ['1.0']);
  const evidence = buildBannerEvidence([channel], [record], null);
  assert.deepEqual([...participatedPatches([channel], [record], [], evidence)], ['1.0']);
});

test('3.4 ends at its published patch cutoff while its Kafka appearance continues', () => {
  const at = (date: string) => [...participatedPatches(entries, [pull(date)])];
  assert.deepEqual(at('2027-01-12T21:59:59Z'), ['3.4']);
  assert.deepEqual(at('2027-01-12T22:00:00Z'), []);
  assert.deepEqual(at('2027-01-18T20:00:00Z'), []);
  assert.deepEqual([...participatedPatches(entries, [pull('2027-01-18T20:00:00Z', '5')])], []);
  assert.deepEqual([...participatedPatches(entries, [pull('2027-01-18T20:00:00Z', '2', '1651')])], ['3.4']);
});

test('legacy paid attempts include a patch even with zero featured copies; free grants do not', () => {
  const run = entries.find(row => row.patch === '1.3' && row.engineName === 'Timeweaver')!;
  const attempt: RecordedOutcome = {id:'synthetic', snapshotId:'wallet', appearanceId:run.engineAppearanceId!,
    occurredAt:'2024-11-10T12:00:00Z', method:'pulls', copies:0, tapes:1, polychrome:0,
    balanceAction:'already-included', name:'Timeweaver', kind:'engine', pulls:1, recordedAt:'2024-11-10T12:05:00Z'};
  assert.deepEqual([...participatedPatches(entries, [], [attempt])], ['1.3']);
  assert.deepEqual([...participatedPatches(entries, [], [{...attempt, appearanceId:'old-run-id'}])], ['1.3']);
  assert.deepEqual([...participatedPatches(entries, [], [{...attempt, method:'free', pulls:0, copies:1}])], []);
});
