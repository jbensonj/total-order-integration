import type { AccountImport, Wallet } from '../shared/account';
import { currentAccount, type Ledger } from './ledger.ts';

const walletFields = ['polychrome', 'encrypted_tapes', 'monochrome', 'residual_signals'] as const;
const polychromePerTape = 160;
const signalsPerTape = 20;

export interface ForecastExchanges {
  monochrome: boolean;
  residualSignals: boolean;
}

export function walletFromAccount(account: AccountImport | null): Wallet {
  const fields = account?.fields;
  return {
    polychrome: Number(fields?.polychrome ?? 0),
    encrypted_tapes: Number(fields?.encrypted_tapes ?? 0),
    monochrome: Number(fields?.monochrome ?? 0),
    residual_signals: Number(fields?.residual_signals ?? fields?.residual_signal ?? 0),
  };
}

function exchangedPulls(wallet: Wallet, use: ForecastExchanges, rate: number) {
  const fromMonochrome = use.monochrome ? Math.floor((wallet.polychrome % rate + wallet.monochrome) / rate) : 0;
  const fromSignals = use.residualSignals ? Math.floor(wallet.residual_signals / signalsPerTape) : 0;
  return fromMonochrome + fromSignals;
}

export function exchangePulls(account: AccountImport | null, use: ForecastExchanges) {
  if (!account?.currentBalancesConfirmed) return 0;
  return exchangedPulls(walletFromAccount(account), use, Number(account.fields.currency_per_pull) || polychromePerTape);
}

export function walletTotals(wallet: Wallet) {
  const available = wallet.encrypted_tapes + Math.floor(wallet.polychrome / polychromePerTape);
  const withExchanges = available + exchangedPulls(wallet, { monochrome: true, residualSignals: true }, polychromePerTape);
  return { available, withExchanges };
}

// The caller runs this change inside the same read/write transaction as the ledger read.
export function updateWallet(ledger: Ledger, wallet: Wallet, expected: AccountImport | null) {
  if (!wallet || walletFields.some(key => !Number.isSafeInteger(wallet[key]) || wallet[key] < 0 || wallet[key] > 1_000_000_000)) {
    throw Error('Enter a whole number from 0 to 1,000,000,000 for each balance.');
  }
  const current = currentAccount(ledger);
  const balances = walletFromAccount(current);
  if (current?.walletSavedAt && walletFields.every(key => wallet[key] === balances[key])) return;
  if (current?.snapshotId !== expected?.snapshotId || current?.outcomes?.length !== expected?.outcomes?.length) {
    throw Error('Your saved account changed. Reopen the account to use its latest balances.');
  }

  // This entry describes the wallet after prior spending. Refer old outcomes to
  // their original snapshot even when the new numbers match a past balance.
  const id = crypto.randomUUID();
  const fields: AccountImport['fields'] = { ...current?.fields, currency_per_pull: polychromePerTape };
  for (const key of walletFields) fields[key] = wallet[key];
  if ('residual_signal' in fields) fields.residual_signal = wallet.residual_signals;
  ledger.imports[id] = {
    fields, history: current?.history ?? [], warnings: current?.warnings ?? [],
    importedAt: current?.importedAt, currentBalancesConfirmed: true, walletSavedAt: new Date().toISOString(),
  };
  ledger.active = id;
}
