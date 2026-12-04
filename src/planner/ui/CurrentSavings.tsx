import { useState } from 'react';
import { usePlannerAccount } from '../PlannerAccount';
import type { AccountImport } from '../shared/account';
import { WalletForm } from './WalletForm';

export function CurrentSavings() {
  const { planner, wallet: account, setWallet } = usePlannerAccount();
  const [review, setReview] = useState<AccountImport | null>(null);
  const [saved, setSaved] = useState('');
  const [text, setText] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  function onSaved(value: AccountImport) {
    setWallet(value);
    setSaved('Balance saved.');
  }
  return <details className="account-savings"><summary id="wallet-title">Current savings</summary>
    <WalletForm key={account?.snapshotId ?? 'new'} account={account} planner={planner} onSaved={onSaved} />
    {saved && <p role="status">{saved}</p>}
    {!!account?.outcomes?.length && <details><summary>Recorded results ({account.outcomes.length})</summary>
      <ul>{account.outcomes.map(row => <li key={row.id}>{row.occurredAt} · {row.name}: {row.copies} copies · {row.method === 'free' ? 'Received free' : `${row.pulls} pulls spent`}
        {' · '}{row.balanceAction === 'deduct' ? 'Deducted from checkpoint' : 'Already included in checkpoint'}</li>)}</ul>
    </details>}
    <details className="legacy-balance"><summary>Import an older balance file</summary>
    <label>Account text file <input type="file" accept=".txt,text/plain" disabled={busy} onChange={async event => {
      const file = event.target.files?.[0];
      if (!file) return;
      setText(null); setReview(null); setConfirmed(false); setError(''); setSaved(''); setBusy(true);
      try {
        if (file.size > 100_000) throw new Error('Choose a file under 100 KB.');
        const content = await file.text();
        setReview(await planner.previewAccount(content)); setText(content);
      } catch (cause) { setError(String(cause)); }
      finally { setBusy(false); }
    }} /></label>
    {error && <p role="alert">{error}</p>}
    {review && <>
      <h3>Balance checkpoint</h3>
      <dl className="account-balances">
        {['monochrome', 'polychrome', 'encrypted_tapes'].map(key => <div key={key}>
          <dt>{key.replaceAll('_', ' ')}</dt><dd>{Number(review.fields[key]).toLocaleString()}</dd>
        </div>)}
      </dl>
      <p>Recorded at: {review.fields.snapshot_at ?? 'Unknown'}{review.importedAt && ` · Imported ${review.importedAt}`}</p>
      <p>Available pull equivalent: {Math.floor(Number(review.fields.polychrome) / Number(review.fields.currency_per_pull)) + Number(review.fields.encrypted_tapes)}.
        Monochrome remains separate and is not converted automatically.</p>
      <h3>Reported history</h3>
      {review.history.length ? <ul>{review.history.map((row, index) => <li key={index}>
        {row.name}: {row.amount.toLocaleString()} {row.unit} · {row.kind} · {row.kind === 'pulls' ? 'Date and obtained copies unknown' : 'Date and outfit identity unknown'}
      </li>)}</ul> : <p>No history supplied.</p>}
      <details><summary>All imported fields</summary>
        <dl>{Object.entries(review.fields).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      </details>
      <details open><summary>Missing information and assumptions</summary>
        <ul>{review.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul>
      </details>
      {text !== null && <label className="account-confirm"><input type="checkbox" checked={confirmed}
        onChange={event => setConfirmed(event.target.checked)} />
        These are my current balances, after any expenses already paid. Use them for the forecast.
      </label>}
    </>}
      {text !== null && <button disabled={busy || !review} onClick={async () => {
        setBusy(true); setError('');
        try { onSaved(await planner.saveAccount(text, confirmed)); setText(null); setReview(null); }
        catch (cause) { setError(String(cause)); }
        finally { setBusy(false); }
      }}>Save account</button>}
    </details>
  </details>;
}
