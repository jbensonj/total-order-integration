import { useState } from 'react';
import { walletFromAccount, walletTotals } from '../model/wallet';
import type { AccountImport, Wallet } from '../shared/account';
import type { PlannerApi } from '../shared/history';

const fields: ReadonlyArray<[keyof Wallet, string]> = [
  ['polychrome', 'Polychrome'], ['encrypted_tapes', 'Encrypted Master Tapes'],
  ['monochrome', 'Monochrome'], ['residual_signals', 'Residual Signals'],
];

export function WalletForm({ account, planner, onSaved }: {
  account: AccountImport | null; planner: PlannerApi; onSaved: (account: AccountImport) => void;
}) {
  const [draft, setDraft] = useState(() => Object.fromEntries(
    Object.entries(walletFromAccount(account)).map(([key, value]) => [key, account ? String(value) : ''])
  ) as Record<keyof Wallet, string>);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const wallet: Wallet = {
    polychrome: Number(draft.polychrome), encrypted_tapes: Number(draft.encrypted_tapes),
    monochrome: Number(draft.monochrome), residual_signals: Number(draft.residual_signals),
  };
  const valid = fields.every(([key]) => Number.isSafeInteger(wallet[key]) && wallet[key] >= 0 && wallet[key] <= 1_000_000_000);
  const entered = fields.some(([key]) => draft[key] !== '');
  const { available, withExchanges } = walletTotals(wallet);
  return <form className="wallet-form" aria-labelledby="wallet-title" onSubmit={async event => {
    event.preventDefault();
    if (!entered || !valid || busy) return;
    setBusy(true); setError('');
    try { onSaved(await planner.saveWallet(wallet, account)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save the balance.'); }
    finally { setBusy(false); }
  }}>
    <h3 id="wallet-title">Current savings</h3>
    <p>Enter your in-game balances. Polychrome and Encrypted Master Tapes fund the limited-banner forecast.</p>
    <div className="wallet-fields">{fields.map(([key, label]) =>
      <label key={key}>{label}<input type="number" min="0" max="1000000000" step="1" inputMode="numeric" placeholder="0"
        value={draft[key]} disabled={busy} onChange={event => setDraft({ ...draft, [key]: event.target.value })} /></label>
    )}</div>
    <div className="wallet-total">
      <div>{valid && entered && <>
        <strong>{available.toLocaleString()} limited {available === 1 ? 'pull' : 'pulls'} available</strong>
        {withExchanges > available && <small title="1 Monochrome exchanges for 1 Polychrome. 160 Polychrome or 20 Residual Signals buys 1 Encrypted Master Tape.">
          {withExchanges.toLocaleString()} with all exchanges
        </small>}
      </>}</div>
      <button disabled={busy || !valid || !entered}>Save balance</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </form>;
}
