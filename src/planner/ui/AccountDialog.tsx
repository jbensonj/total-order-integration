import type { PlannerApi } from '../shared/history';
import { useEffect, useRef, useState } from 'react';
import type { AccountImport } from '../shared/account';
import { PullHistoryImport } from './PullHistoryImport';

export function AccountDialog({ planner, scope, account, onSaved, onClose }: {
  planner: PlannerApi;
  scope: string;
  account: AccountImport | null;
  onSaved: (account: AccountImport) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [review, setReview] = useState<AccountImport | null>(account);
  const [text, setText] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current!.showModal(); }, []);
  return <dialog ref={dialog} className="account-dialog" onCancel={onClose} aria-labelledby="account-title">
    <h2 id="account-title">Account import</h2>
    <p>{scope === 'guest' ? 'Guest planner data is visible to anyone using this browser profile.' : 'This browser stores this UID’s planner data locally.'}</p>
    <PullHistoryImport scope={scope} />
    <h3>Planner balances</h3>
    <p>Import a balance checkpoint to set the starting point for your forecast.</p>
    <label>Account text file <input type="file" accept=".txt,text/plain" disabled={busy} onChange={async event => {
      const file = event.target.files?.[0];
      if (!file) return;
      setText(null); setReview(null); setConfirmed(false); setError(''); setBusy(true);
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
      {!!review.outcomes?.length && <details><summary>Recorded results ({review.outcomes.length})</summary>
        <ul>{review.outcomes.map(row => <li key={row.id}>{row.occurredAt} · {row.name}: {row.copies} copies · {row.method === 'free' ? 'Received free' : `${row.pulls} pulls spent`}
          {' · '}{row.balanceAction === 'deduct' ? 'Deducted from checkpoint' : 'Already included in checkpoint'}</li>)}</ul>
      </details>}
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
      {text === null && <p>{review.currentBalancesConfirmed ? 'This snapshot supplies the starting balance.' : 'Saved for reference; not applied to the forecast.'}</p>}
    </>}
    <div className="account-actions">
      <button disabled={busy} onClick={onClose}>Close</button>
      {text !== null && <button disabled={busy || !review} onClick={async () => {
        setBusy(true); setError('');
        try { onSaved(await planner.saveAccount(text, confirmed)); onClose(); }
        catch (cause) { setError(String(cause)); }
        finally { setBusy(false); }
      }}>Save account</button>}
    </div>
  </dialog>;
}
