import assert from 'node:assert/strict';
import test from 'node:test';
import { readSchedule } from '../../src/planner/model/schedule.ts';
import { forecast } from '../../src/planner/ui/forecast-model.ts';

const budget = { saved: 180, income: 42, characterCost: 100, engineCost: 80 };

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
