import assert from 'node:assert/strict';
import test from 'node:test';
import { exchangePulls } from '../../src/planner/model/wallet.ts';
import { parseAccount } from '../../src/planner/model/import.ts';

test('forecast exchange options pool only confirmed currency and retain the conversion remainder', () => {
  const checkpoint = parseAccount('polychrome: 159\nencrypted_tapes: 10\nmonochrome: 1\nresidual_signals: 41\ncurrency_per_pull: 160');
  const both = { monochrome: true, residualSignals: true };
  assert.equal(exchangePulls(null, both), 0);
  assert.equal(exchangePulls(checkpoint, both), 0);
  const account = { ...checkpoint, currentBalancesConfirmed: true };
  assert.equal(exchangePulls(account, { monochrome: false, residualSignals: false }), 0);
  assert.equal(exchangePulls(account, { monochrome: true, residualSignals: false }), 1);
  assert.equal(exchangePulls(account, { monochrome: false, residualSignals: true }), 2);
  assert.equal(exchangePulls(account, both), 3);
  assert.equal(account.fields.monochrome, 1);
  assert.equal(account.fields.residual_signals, 41);
});
