import test from 'node:test';
import assert from 'node:assert/strict';
import { forecast } from '../../src/planner/ui/forecast-model.ts';
import { groupHistory } from '../../src/planner/ui/history-layout.ts';
import { readSchedule, outcomeTarget } from '../../src/planner/model/schedule.ts';
import { parseAccount } from '../../src/planner/model/import.ts';
import { addOutcome, currentAccount, type Ledger } from '../../src/planner/model/ledger.ts';
import type { OutcomeInput } from '../../src/planner/shared/account';

const file = ['monochrome: 0', 'polychrome: 3200', 'encrypted_tapes: 10', 'currency_per_pull: 160',
  'character_pity: 17', 'Pull totals:', 'Example - 4 pulls'].join('\n');
const target = readSchedule().entries.find(row => row.certainty === 'confirmed')!;

test('release previews preserve date boundaries and provisional status', () => {
  const fixed = new Date('2026-09-07T00:00:00Z');
  const live = readSchedule(undefined, fixed);
  const during = readSchedule('maintenance', fixed);
  const after = readSchedule('after', fixed);
  assert.equal(live.release?.state, 'upcoming');
  assert.equal(during.release?.state, 'maintenance');
  assert.equal(after.release?.state, 'expected-live');
  assert.equal(during.entries.filter(row => row.patch === '3.1' && row.status !== 'past').length, 0);
  assert.equal(during.entries.filter(row => row.patch === '3.2' && row.status !== 'upcoming').length, 0);
  assert.ok(after.entries.some(row => row.patch === '3.2' && row.status === 'current'));
  assert.ok(after.entries.filter(row => row.certainty === 'speculative').every(row => row.status === 'upcoming'));
  assert.deepEqual(readSchedule(undefined, fixed), live);
  assert.ok(groupHistory(live.entries).some(group => group.name === '1.0'));
});

test('forecast uses active dates, planned copies and only future income', () => {
  const schedule = readSchedule(undefined, new Date('2026-09-10T12:00:00Z'));
  const current = schedule.entries.find(row => row.status === 'current' && row.engineAppearanceId)!;
  const budget = { saved: 200, income: 42, characterCost: 100, engineCost: 80 };
  const empty = forecast(schedule.entries, {}, schedule.asOf, budget);
  const planned = forecast(schedule.entries, { [current.id]: 1, [current.engineAppearanceId!]: 2 }, schedule.asOf, budget, true);
  assert.equal(planned.balance, empty.balance - 260);
  assert.equal(planned.minimum, -60);
  assert.ok(planned.start < planned.today);
  assert.ok(planned.points.every(point => point.day >= planned.today));
  assert.ok(planned.points.some(point => point.balance === -60 && point.day === planned.today));
  assert.equal(planned.points[0].balance, budget.saved);
});

test('outcome debits are repeat-safe, snapshot-specific, date-validated and clear stale pity', () => {
  const baseline = { ...parseAccount(file), currentBalancesConfirmed: true };
  const ledger: Ledger = { active: 'a', imports: { a: baseline, b: { ...baseline } }, outcomes: [] };
  const input: OutcomeInput = { id: 'ca58d546-dd34-4c44-b488-000000000001', snapshotId: 'a', appearanceId: target.id,
    occurredAt: target.startDate + 'T12:00:00Z', copies: 1, tapes: 4, polychrome: 160, method: 'pulls', balanceAction: 'deduct' };
  addOutcome(ledger, input, outcomeTarget);
  addOutcome(ledger, input, outcomeTarget);
  const result = currentAccount(ledger)!;
  assert.equal(result.outcomes?.length, 1);
  assert.equal(result.fields.encrypted_tapes, 6);
  assert.equal(result.fields.polychrome, 3040);
  assert.equal(result.fields.character_pity, undefined);
  assert.throws(() => addOutcome(ledger, { ...input, tapes: 3 }, outcomeTarget), /already used/);
  const next = { ...input, id: 'ca58d546-dd34-4c44-b488-000000000002' };
  assert.throws(() => addOutcome(ledger, { ...next, tapes: 7 }, outcomeTarget), /Insufficient/);
  assert.throws(() => addOutcome(ledger, { ...next, occurredAt: '2021-02-10T00:00:00Z' }, outcomeTarget), /banner dates/);
  ledger.active = 'b';
  assert.equal(currentAccount(ledger)!.fields.encrypted_tapes, 10);
  assert.equal(currentAccount(ledger)!.fields.character_pity, 17);
  assert.throws(() => addOutcome(ledger, next, outcomeTarget), /snapshot changed/);
});

test('text import rejects malformed, large and incomplete checkpoints', () => {
  assert.equal(parseAccount(file).history[0].amount, 4);
  assert.throws(() => parseAccount(file.replace('3200', '3.2')), /whole-number/);
  assert.throws(() => parseAccount('x'.repeat(100_001)), /100 KB/);
  assert.throws(() => parseAccount('monochrome: 0'), /whole-number/);
});
