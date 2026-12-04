import type { PlannerApi } from '../shared/history';
import { useEffect, useRef, useState } from 'react';
import type { AccountImport, OutcomeInput } from '../shared/account';
import type { ScheduleEntry } from '../shared/history';
import { NumberInput } from './NumberInput';

export function OutcomeDialog({ planner, account, entries, copies, onSaved, onClose }: {
  planner: PlannerApi;
  account: AccountImport;
  entries: ScheduleEntry[];
  copies: Record<string, number>;
  onSaved: (account: AccountImport, result: OutcomeInput) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [id] = useState(() => crypto.randomUUID());
  const targets = entries.filter(row => row.certainty === 'confirmed').flatMap(row => [
    { id: row.id, name: row.characterName, kind: 'character', patch: row.patch, phase: row.phaseLabel },
    ...(row.engineAppearanceId && row.engineName ? [{ id: row.engineAppearanceId, name: row.engineName, kind: 'engine', patch: row.patch, phase: row.phaseLabel }] : []),
  ]);
  const [targetId, setTargetId] = useState(() => targets.find(row => copies[row.id] > 0)?.id ?? '');
  const [method, setMethod] = useState<'pulls' | 'free'>('pulls');
  const [obtained, setObtained] = useState(0);
  const [tapes, setTapes] = useState(0);
  const [polychrome, setPolychrome] = useState(0);
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString());
  const [action, setAction] = useState<OutcomeInput['balanceAction'] | ''>('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const target = targets.find(row => row.id === targetId);
  const rate = Number(account.fields.currency_per_pull);
  const spentTapes = method === 'free' ? 0 : tapes;
  const spentPolychrome = method === 'free' ? 0 : polychrome;
  useEffect(() => { dialog.current!.showModal(); }, []);
  return <dialog ref={dialog} className="account-dialog" aria-labelledby="result-title" onCancel={event => { if (busy) event.preventDefault(); else onClose(); }}>
    <h2 id="result-title">Record actual result</h2>
    <p>Record each character or engine separately. Zero obtained copies can record an unsuccessful attempt.</p>
    <div className="outcome-fields">
      <label>Target banner<select aria-label="Target banner" value={targetId} onChange={event => { setTargetId(event.target.value); setObtained(0); }}>
        <option value="">Choose a target</option>
        {targets.map(row => <option key={row.id} value={row.id}>{row.name} · {row.patch} · {row.phase}</option>)}
      </select></label>
      <label>Acquisition<select aria-label="Acquisition" value={method} onChange={event => setMethod(event.target.value as 'pulls' | 'free')}>
        <option value="pulls">Pulled</option><option value="free">Received free</option>
      </select></label>
      <label>Copies obtained<NumberInput value={obtained} onValue={setObtained} max={target?.kind === 'character' ? 7 : 1_000_000} /></label>
      <label>Occurred at (UTC)<input value={occurredAt} onChange={event => setOccurredAt(event.target.value)} /></label>
      {method === 'pulls' && <>
        <label>Encrypted tapes spent<NumberInput value={tapes} onValue={setTapes} /></label>
        <label>Polychrome spent<NumberInput value={polychrome} onValue={setPolychrome} /></label>
      </>}
      <label>Balance treatment<select aria-label="Balance treatment" value={action} onChange={event => setAction(event.target.value as typeof action)}>
        <option value="">Choose how to reconcile</option>
        <option value="deduct">Deduct from my saved account balance</option>
        <option value="already-included">My saved balance already includes this expense</option>
      </select></label>
    </div>
    <p>Actual spending: {spentTapes + spentPolychrome / rate} pulls ({spentTapes} tapes + {spentPolychrome} Polychrome).</p>
    {action && <p>Account balance after saving: {Number(account.fields.encrypted_tapes) - (action === 'deduct' ? spentTapes : 0)} tapes,
      {' '}{Number(account.fields.polychrome) - (action === 'deduct' ? spentPolychrome : 0)} Polychrome. Monochrome stays unchanged.</p>}
    <p>{obtained} obtained copies will be removed from this target's remaining planned quantity, down to zero. Other targets stay selected.</p>
    <p>Uses your saved account checkpoint, not manual forecast balance edits. Don't enter expenses already imported as history again. This form doesn't infer pity or total ownership.</p>
    {error && <p role="alert">{error}</p>}
    <div className="account-actions"><button disabled={busy} onClick={onClose}>Cancel</button>
      <button disabled={busy || !target || !action} onClick={async () => {
        const input: OutcomeInput = { id, snapshotId: account.snapshotId!, appearanceId: targetId, method,
          copies: obtained, tapes: spentTapes, polychrome: spentPolychrome, occurredAt, balanceAction: action as OutcomeInput['balanceAction'] };
        setBusy(true); setError('');
        try { onSaved(await planner.recordOutcome(input), input); onClose(); }
        catch (cause) { setError(String(cause)); }
        finally { setBusy(false); }
      }}>Save result</button></div>
  </dialog>;
}
