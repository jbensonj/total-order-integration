import assert from 'node:assert/strict';
import test from 'node:test';
import { additionalTargets, bannersFor, buildBannerEvidence } from '../../src/planner/model/banner-plan.ts';
import { readSchedule } from '../../src/planner/model/schedule.ts';
import { forecast } from '../../src/planner/ui/forecast-model.ts';

const budget = { saved: 180, income: 42, characterCost: 100, engineCost: 80 };

test('a dated expected W-Engine is budgeted at opening or today and omitted from the archive', () => {
  const agent = {...readSchedule().entries[0], id:'future-agent', characterName:'Upcoming Agent', engineId:null,
    startDate:'2026-12-10', endDate:'2026-12-31', engineName:null, engineAppearanceId:null};
  for (const [today, status, spendDay] of [
    ['2026-12-04', 'upcoming', '2026-12-10'],
    ['2026-12-12', 'current', '2026-12-12'],
  ] as const) {
    const row = {...agent, status};
    const engine = bannersFor(row)[1];
    assert.equal(engine.id, 'future-agent:engine');
    assert.equal(engine.name, 'Upcoming Agent W-Engine');
    const evidence = buildBannerEvidence([row], [], null);
    const copies = additionalTargets([row], evidence, {[engine.id]:2});
    const result = forecast([row], copies, today, {...budget, income:0});
    assert.equal(result.balance, 20);
    const spend = result.points.find(point => point.label.includes(engine.name))!;
    assert.equal(new Date(spend.day * 86_400_000).toISOString().slice(0, 10), spendDay);
    assert.equal(spend.balance, 20);
  }
  assert.deepEqual(bannersFor({...agent, status:'past'}).map(item => item.kind), ['character']);
});

test('reserving for undated targets reduces the plan immediately and leaves savings and dated costs intact', () => {
  const schedule = readSchedule(undefined, new Date('2026-09-10T12:00:00Z'));
  const current = schedule.entries.find(row => row.status === 'current')!;
  const upcoming = schedule.entries.find(row => row.status === 'upcoming')!;
  const copies = { [current.id]: 1, [upcoming.id]: 1 };
  const ordinary = forecast(schedule.entries, copies, schedule.asOf, budget);
  const reserved = forecast(schedule.entries, copies, schedule.asOf, budget, false, 200);
  assert.equal(reserved.withoutPulls, ordinary.withoutPulls);
  assert.equal(reserved.balance, ordinary.balance - 200);
  assert.equal(reserved.minimum, ordinary.minimum - 200);
  assert.deepEqual(reserved.points[0], ordinary.points[0]);
  assert.deepEqual(reserved.points.slice(2), ordinary.points.slice(1).map(point => ({ ...point, balance: point.balance - 200 })));
  assert.equal(reserved.points[1].day, reserved.today);
  assert.equal(reserved.points[1].balance, -20);
  assert.match(reserved.points[1].label, /reserved for undated targets/i);
});

test('a reserve works without dated future banners and creates no historical balances or banner dates', () => {
  const schedule = readSchedule(undefined, new Date('2027-03-01T12:00:00Z'));
  const ordinary = forecast(schedule.entries, {}, schedule.asOf, budget, true);
  const reserved = forecast(schedule.entries, {}, schedule.asOf, budget, true, 180);
  assert.ok(reserved.start < reserved.today);
  assert.equal(reserved.currentStart, reserved.today);
  assert.equal(reserved.end, ordinary.end);
  assert.deepEqual(reserved.patches, ordinary.patches);
  assert.equal(reserved.points[1].balance, 0);
  assert.ok(reserved.points.every(point => point.day >= reserved.today));
  assert.equal(reserved.withoutPulls, ordinary.withoutPulls);
  assert.equal(reserved.balance, ordinary.balance - 180);
});
