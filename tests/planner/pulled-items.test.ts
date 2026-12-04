import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agentNames, engineNames } from '../../src/roster/catalog.mjs';
import { countPulledAppearances, featuredItemId, ownershipEvidence } from '../../src/planner/model/pulled-items.ts';
import { readSchedule } from '../../src/planner/model/schedule.ts';
import type { SignalPull } from '../../src/planner/model/pull-archive.ts';
import type { ScheduleEntry } from '../../src/planner/shared/history.d.ts';

const first = readSchedule().entries.find(entry => entry.id === '1.0-ellen')!;
const window = (overrides: Partial<ScheduleEntry> = {}): ScheduleEntry => ({
  ...first, id: 'agent-run', engineAppearanceId: 'engine-run', startDate: '2025-07-01', endDate: '2025-07-20',
  ...overrides,
});
const pull = (item_id: string, overrides: Partial<SignalPull> = {}): SignalPull => ({
  id: '9000000000000000001', gacha_type: '2', item_id, rank_type: '4', name: 'Localized display name',
  timestampMs: Date.parse('2025-07-07T12:00:00Z'), ...overrides,
});

test('counts exact acquired items independently for agent and engine cards and deduplicates game records', () => {
  const firstCopy = pull('1191');
  const records = [firstCopy, firstCopy, pull('1191', {id:'9000000000000000002'}),
    pull('14119', {id:'9000000000000000003', gacha_type:'3'})];
  assert.deepEqual(countPulledAppearances(records, [window()]), {'agent-run': 2, 'engine-run': 1});
});

test('current copies use the stronger source for each item, regardless of rerun and language', () => {
  const agent = pull('1191', {gacha_type:'102'});
  const engine = pull('14119', {id:'2', gacha_type:'103'});
  const showcase = [
    {id:1191, mindscape:'M2', w_engine_id:14119, refinement:'R2'},
    {id:1251, mindscape:0, w_engine_id:14119, refinement:1},
  ];
  const evidence = ownershipEvidence([agent, agent, engine], [...showcase, showcase[0]]);
  assert.deepEqual(evidence['1191'], {pulled:1, stable:0, showcased:3, copies:3, refinement:0});
  assert.deepEqual(evidence['14119'], {pulled:1, stable:0, showcased:3, copies:3, refinement:2});
  assert.equal(evidence['1251'].copies, 1);
  assert.equal(featuredItemId(first, 'character'), '1191');
  assert.equal(featuredItemId(first, 'engine'), '14119');
  assert.deepEqual(countPulledAppearances([agent, engine], [window()]), {});

  const moved = ownershipEvidence([agent, engine], [{id:1251, mindscape:null, w_engine_id:14119, refinement:'2'}]);
  assert.equal(moved['1191'].copies, 1);
  assert.equal(moved['14119'].copies, 2);
  assert.equal(moved['1251'].copies, 1);
});

test('caps agent progression at M6 and reports physical engines separately from individual refinement', () => {
  const rows = Array.from({length:9}, (_, i) => pull('1191', {id:String(i+1)}));
  const evidence = ownershipEvidence(rows, [
    {id:1191, mindscape:'M6', w_engine_id:14119, refinement:'R5'},
    {id:1251, mindscape:'M9', w_engine_id:14119, refinement:'R0'},
  ]);
  assert.deepEqual(evidence['1191'], {pulled:9, stable:0, showcased:7, copies:7, refinement:0});
  assert.deepEqual(evidence['14119'], {pulled:0, stable:0, showcased:6, copies:6, refinement:5});
  assert.equal(evidence['1251'].copies, 1);
  assert.deepEqual(ownershipEvidence([], null), {});
});

test('post-update exclusive banner pulls can precede projected reopening; pre-maintenance and uncertain instants stay unmatched', () => {
  const start = '2025-06-30T22:00:00Z';
  const run = window({afterMaintenanceUtc:start});
  const fetch = (utc: string) => countPulledAppearances([pull('1191', {timestampMs:Date.parse(utc)})], [run]);
  assert.deepEqual(fetch('2025-07-01T02:40:00Z'), {'agent-run':1});
  assert.deepEqual(fetch('2025-06-30T21:59:59Z'), {});
  assert.deepEqual(countPulledAppearances([pull('1191', {time:'2025-07-01 00:30:00',timestampMs:null})], [run]), {});
  assert.deepEqual(fetch('2025-07-21T06:00:00Z'), {});
});

test('documented noon transitions honor second precision and uncertainty in a backup without its server offset', () => {
  const early = window({endDate:'2025-07-20',endServerTime:'11:59:59'});
  const late = window({id:'rerun',startDate:'2025-07-20',startServerTime:'12:00:00',endDate:'2025-08-11'});
  const at = (time: string) => countPulledAppearances([pull('1191', {time, timestampMs:null})], [early,late]);
  assert.deepEqual(at('2025-07-20 11:59:59'), {'agent-run':1});
  assert.deepEqual(at('2025-07-20 12:00:00'), {rerun:1});
  assert.deepEqual(countPulledAppearances([pull('1191', {timestampMs:Date.parse('2025-07-20T12:00:00Z')})], [early,late]), {});
});

test('item ID and channel are required; losing drops, Bangboo, adjacent variants and speculation receive no copies', () => {
  const anby = window({characterName:'Soldier 0 Anby', characterId:'character:SL_13', engineAppearanceId:null});
  const rows = [
    pull('1011', {name:'Soldier 0 Anby'}), pull('1381', {id:'2', gacha_type:'1'}),
    pull('1381', {id:'3', gacha_type:'5'}), pull('1381', {id:'4', gacha_type:'3'}),
    pull('1381', {id:'5', gacha_type:'102'}), pull('1381', {id:'6', rank_type:'3'}),
  ];
  assert.deepEqual(countPulledAppearances(rows, [anby]), {});
  assert.deepEqual(countPulledAppearances([pull('1381')], [{...anby, certainty:'speculative'}]), {});
  assert.deepEqual(countPulledAppearances([pull('1381')], [anby]), {'agent-run':1});
});

test('separates simultaneous rescreening and limited occurrences and assigns later reruns by date', () => {
  const rows = [pull('1191'), pull('1191', {id:'2', gacha_type:'102'}), pull('14119', {id:'3', gacha_type:'103'}),
    pull('1191', {id:'4', time:'2025-08-05 12:01:00', timestampMs:null})];
  const entries = [window(), window({id:'alternate-agent', engineAppearanceId:'alternate-engine', channel:'rescreening'}),
    window({id:'later', startDate:'2025-08-01', endDate:'2025-08-21'})];
  assert.deepEqual(countPulledAppearances(rows, entries), {'agent-run':1, 'alternate-agent':1, 'alternate-engine':1, later:1});
});

test('calendar dates cannot resolve cutover hours, unzoned UTC edges, missing dates or overlapping same-item candidates', () => {
  const run = window();
  const edge = pull('1191', {timestampMs:Date.parse('2025-07-02T01:00:00Z')});
  assert.deepEqual(countPulledAppearances([edge], [run]), {});
  assert.deepEqual(countPulledAppearances([{...edge, time:'2025-07-02 09:00:00'}], [run]), {'agent-run':1});
  for (const row of [
    pull('1191', {time:'2025-07-20 00:00:00'}), pull('1191', {timestampMs:null}),
    pull('1191', {time:'2025-07-21 12:00:00'}), pull('1191', {time:'2025-07-01 23:59:59'}),
  ]) assert.deepEqual(countPulledAppearances([row], [run]), {});
  assert.deepEqual(countPulledAppearances([pull('1191')], [run, {...run, id:'conflicting-run'}]), {});
});

test('each confirmed appearance resolves one game ID per named headliner in the bundled calendar', () => {
  const entries = readSchedule().entries.filter(e => e.certainty === 'confirmed');
  // The planner covers the announced Kafka channel before the optimizer's released roster does.
  const agents = new Set([...Object.keys(agentNames), '1651']);
  const engines = new Set([...Object.keys(engineNames), '14165']);
  for (const entry of entries) {
    assert.ok(entry.startDate);
    const timestampMs = (Date.parse(entry.startDate) + Date.parse(entry.endDate)) / 2;
    const ids = [
      ...Array.from(agents, item_id => pull(item_id, {id:item_id, gacha_type:entry.channel === 'rescreening' ? '102' : '2', timestampMs})),
      ...Array.from(engines, item_id => pull(item_id, {id:item_id, gacha_type:entry.channel === 'rescreening' ? '103' : '3', timestampMs})),
    ];
    const got = countPulledAppearances(ids, [entry]);
    assert.equal(got[entry.id], 1, entry.characterName);
    if (entry.engineName && entry.engineAppearanceId) assert.equal(got[entry.engineAppearanceId], 1, entry.engineName);
  }
});

test('launch-night Claret and Crimson Thirst resolve on the published 3.2 calendar', () => {
  const {entries} = readSchedule();
  const run = entries.find(entry => entry.patch === '3.2' && entry.characterName === 'Claret Flint')!;
  const timestampMs = Date.parse('2026-09-09T02:00:00Z');
  const rows = [pull('1611', {timestampMs}), pull('14161', {id:'2', gacha_type:'3', timestampMs})];
  assert.deepEqual(countPulledAppearances(rows, entries), {[run.id]:1, [run.engineAppearanceId!]:1});
});
