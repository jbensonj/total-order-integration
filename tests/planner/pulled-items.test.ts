import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agentNames, engineNames } from '../../src/roster/catalog.mjs';
import { countPulledAppearances } from '../../src/planner/model/pulled-items.ts';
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
  for (const entry of entries) {
    assert.ok(entry.startDate);
    const timestampMs = (Date.parse(entry.startDate) + Date.parse(entry.endDate)) / 2;
    const ids = [
      ...Object.keys(agentNames).map(item_id => pull(item_id, {id:item_id, gacha_type:entry.channel === 'rescreening' ? '102' : '2', timestampMs})),
      ...Object.keys(engineNames).map(item_id => pull(item_id, {id:item_id, gacha_type:entry.channel === 'rescreening' ? '103' : '3', timestampMs})),
    ];
    const got = countPulledAppearances(ids, [entry]);
    assert.equal(got[entry.id], 1, entry.characterName);
    if (entry.engineName && entry.engineAppearanceId) assert.equal(got[entry.engineAppearanceId], 1, entry.engineName);
  }
});
