import type { AccountImport, OutcomeInput, RecordedOutcome } from '../shared/account';
import type { outcomeTarget } from './schedule';

export interface Ledger {
  active: string | null;
  // Each snapshot is a checkpoint. Its debits are derived only from its own outcomes.
  imports: Record<string, AccountImport>;
  outcomes: RecordedOutcome[];
}

export function currentAccount(ledger: Ledger): AccountImport | null {
  if (!ledger.active) return null;
  const account = structuredClone(ledger.imports[ledger.active]);
  account.snapshotId = ledger.active;
  account.outcomes = [...ledger.outcomes].reverse();
  const debits = ledger.outcomes.filter(row => row.snapshotId === account.snapshotId && row.balanceAction === 'deduct');
  for (const row of debits) {
    account.fields.encrypted_tapes = Number(account.fields.encrypted_tapes) - row.tapes;
    account.fields.polychrome = Number(account.fields.polychrome) - row.polychrome;
  }
  for (const kind of ['character', 'engine'] as const) {
    if (debits.some(row => row.kind === kind && row.method === 'pulls')) {
      delete account.fields[kind + '_pity'];
      delete account.fields[kind + '_guaranteed'];
      const warning = kind + ' pity and guarantee need updating after recorded pulls; they have not been inferred.';
      if (!account.warnings.includes(warning)) account.warnings.push(warning);
    }
  }
  return account;
}

export function addOutcome(ledger: Ledger, input: OutcomeInput, findTarget: typeof outcomeTarget) {
  if (!input || typeof input !== 'object' || !/^[a-f0-9-]{36}$/i.test(input.id)
    || typeof input.snapshotId !== 'string' || typeof input.appearanceId !== 'string'
    || typeof input.occurredAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(input.occurredAt)
    || !Number.isFinite(Date.parse(input.occurredAt)) || new Date(input.occurredAt).toISOString().slice(0, 10) !== input.occurredAt.slice(0, 10) || Date.parse(input.occurredAt) > Date.now() + 60_000
    || !['pulls', 'free'].includes(input.method) || !['deduct', 'already-included'].includes(input.balanceAction)
    || [input.copies, input.tapes, input.polychrome].some(value => !Number.isInteger(value) || value < 0 || value > 1_000_000_000)) {
    throw new Error('Enter valid quantities and an actual UTC time, not a future prediction.');
  }
  const account = currentAccount(ledger);
  if (!account || account.snapshotId !== input.snapshotId) throw new Error('The account snapshot changed. Reopen the result form.');
  const existing = account.outcomes?.find(row => row.id === input.id);
  if (existing) {
    if ((Object.keys(input) as (keyof OutcomeInput)[]).some(key => existing[key] !== input[key])) throw new Error('This result ID was already used for different information.');
    return;
  }
  const target = findTarget(input.appearanceId);
  if (!target) throw new Error('Choose a catalog banner, not a speculative placeholder.');
  if (input.method === 'pulls' && (input.occurredAt.slice(0, 10) < target.startDate
    || input.occurredAt.slice(0, 10) > target.endDate)) throw new Error('The pull date must fall within the selected banner dates.');
  if (target.kind === 'character' && input.copies > 7) throw new Error('Character copies cannot exceed seven.');
  const rate = Number(account.fields.currency_per_pull);
  if (input.polychrome % rate !== 0) throw new Error(`Polychrome spent must be a multiple of ${rate}.`);
  const pulls = input.tapes + input.polychrome / rate;
  if (input.method === 'free' ? pulls !== 0 || input.copies === 0 : pulls === 0 || input.copies > pulls) {
    throw new Error('Free acquisitions require copies and zero spending; pull results require spending.');
  }
  const debit = input.balanceAction === 'deduct';
  if (debit && (!account.currentBalancesConfirmed || input.tapes > Number(account.fields.encrypted_tapes)
    || input.polychrome > Number(account.fields.polychrome))) throw new Error('Insufficient confirmed resources. Import an updated balance or choose already included.');
  const outcome: RecordedOutcome = { ...input, name: target.name, kind: target.kind, pulls, recordedAt: new Date().toISOString() };
  ledger.outcomes.push(outcome);
}
