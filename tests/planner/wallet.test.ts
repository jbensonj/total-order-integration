import assert from 'node:assert/strict';
import test from 'node:test';
import { addOutcome, currentAccount, type Ledger } from '../../src/planner/model/ledger.ts';
import { parseAccount } from '../../src/planner/model/import.ts';
import { outcomeTarget, readSchedule } from '../../src/planner/model/schedule.ts';
import { updateWallet, walletFromAccount, walletTotals } from '../../src/planner/model/wallet.ts';
import type { OutcomeInput, Wallet } from '../../src/planner/shared/account';

const emptyLedger = (): Ledger => ({ active: null, imports: {}, outcomes: [] });
const wallet: Wallet = { polychrome: 159, encrypted_tapes: 3, monochrome: 1, residual_signals: 39 };

test('the limited forecast uses ready funds and the optional exchanges pool leftover Polychrome', () => {
  assert.deepEqual(walletTotals(wallet), { available: 3, withExchanges: 5 });
  assert.deepEqual(walletTotals({ ...wallet, polychrome: 160, monochrome: 159, residual_signals: 19 }), { available: 4, withExchanges: 4 });
  assert.deepEqual(walletFromAccount(null), { polychrome: 0, encrypted_tapes: 0, monochrome: 0, residual_signals: 0 });
});

test('a wallet rejects invalid amounts, remembers a confirmed zero and handles repeat submissions', () => {
  const ledger = emptyLedger();
  for (const value of [-1, 2.3, NaN, Infinity, '300', 1_000_000_001, null, undefined]) {
    assert.throws(() => updateWallet(ledger, { ...wallet, residual_signals: value as number }, null), /whole number/);
    assert.equal(ledger.active, null);
  }
  const zeros = walletFromAccount(null);
  updateWallet(ledger, zeros, null);
  const first = ledger.active;
  assert.ok(currentAccount(ledger)?.currentBalancesConfirmed);
  assert.equal(currentAccount(ledger)?.fields.currency_per_pull, 160);
  updateWallet(ledger, zeros, null);
  assert.equal(ledger.active, first);
  assert.throws(() => updateWallet(ledger, wallet, null), /account changed/);
  assert.equal(Object.keys(ledger.imports).length, 1);
});

test('saving after deductions retains the imported history and records previously paid expenses only once', () => {
  const source = parseAccount(['monochrome: 9', 'polychrome: 3200', 'encrypted_tapes: 10', 'currency_per_pull: 200',
    'residual_signal: 70', 'default_patch_income_pulls: 35', 'character_pity: 4', 'snapshot_at: 2025-03-01T00:00:00Z',
    'Pull totals:', 'Previous agent - 11 pulls'].join('\n'));
  const ledger: Ledger = { active: 'imported', imports: { imported: { ...source, currentBalancesConfirmed: true } }, outcomes: [] };
  const before = currentAccount(ledger)!;
  const startingWallet = walletFromAccount(before);
  assert.equal(startingWallet.residual_signals, 70);
  const target = readSchedule().entries.find(row => row.certainty === 'confirmed')!;
  const spend = {
    id: crypto.randomUUID(), snapshotId: 'imported', appearanceId: target.id, occurredAt: target.startDate + 'T12:00:00Z',
    copies: 1, method: 'pulls', tapes: 2, polychrome: 200, balanceAction: 'deduct',
  } satisfies OutcomeInput;
  addOutcome(ledger, spend, outcomeTarget);
  assert.throws(() => updateWallet(ledger, startingWallet, before), /account changed/);
  const debited = currentAccount(ledger)!;
  const freshWallet = { ...walletFromAccount(debited), monochrome: 42 };
  updateWallet(ledger, freshWallet, debited);
  const saved = currentAccount(ledger)!;
  assert.notEqual(saved.snapshotId, 'imported');
  assert.deepEqual(walletFromAccount(saved), freshWallet);
  assert.equal(saved.fields.currency_per_pull, 160);
  assert.equal(saved.fields.character_pity, undefined);
  assert.equal(saved.fields.default_patch_income_pulls, before.fields.default_patch_income_pulls);
  assert.equal(saved.fields.snapshot_at, before.fields.snapshot_at);
  assert.ok(saved.walletSavedAt);
  assert.deepEqual(saved.history, before.history);
  assert.deepEqual(saved.outcomes, debited.outcomes);
  updateWallet(ledger, startingWallet, saved);
  assert.notEqual(ledger.active, 'imported');
  assert.deepEqual(walletFromAccount(currentAccount(ledger)), startingWallet);
  assert.equal(ledger.outcomes.length, 1);
});
