import React, {useEffect, useRef, useState} from 'react';
import {previewInventory} from './inventory.mjs';

export default function InventoryImport({inventory, onInventoryChange, storageNote}) {
  const picker = useRef(null);
  const version = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState(null);
  const count = inventory?.discs?.length ?? 0;

  useEffect(() => {
    setError('');
    setReview(null);
    return () => { version.current++; };
  }, [inventory]);

  async function importFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy) return;
    const started = version.current;
    setBusy(true);
    setError('');
    setReview(null);
    try {
      if (file.size > 5 * 1024 * 1024) throw Error('Choose a JSON export smaller than 5 MiB.');
      const text = await file.text();
      if (started !== version.current) return;
      const preview = previewInventory(JSON.parse(text));
      if (preview.rejected.length) {
        setReview(preview);
        return;
      }
      if (!preview.inventory.discs.length) throw Error('The export contains no discs.');
      await onInventoryChange(preview.inventory);
    } catch (cause) {
      if (started === version.current) setError(cause instanceof SyntaxError ? 'The selected file is not valid JSON.' : cause.message);
    } finally {
      setBusy(false);
    }
  }

  async function acceptPartial() {
    if (!review || busy) return;
    const started = version.current;
    setBusy(true);
    setError('');
    try {
      await onInventoryChange(review.inventory);
      if (started === version.current) setReview(null);
    } catch (cause) {
      if (started === version.current) setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  return <section aria-label="Disc inventory">
    <h3>Drive discs</h3>
    <input ref={picker} type="file" accept=".json,application/json" aria-label="Scanner.Next inventory file" hidden onChange={importFile}/>
    <button type="button" disabled={busy} onClick={() => picker.current?.click()}>{busy ? 'Importing…' : 'Import Scanner.Next inventory'}</button>
    <p aria-live="polite">{count > 0 && <><strong>{count.toLocaleString()} {count === 1 ? 'disc' : 'discs'}</strong> · </>}{storageNote}</p>
    {review && <section aria-label="Review incomplete import">
      <p role="status">{review.rejected.length} of {review.rejected.length + review.inventory.discs.length} rows need correction. The current inventory is still in use.</p>
      <details><summary>Review affected rows</summary><ul>{review.rejected.map(row => <li key={row.row}>{row.message}</li>)}</ul></details>
      <button type="button" disabled={busy} onClick={acceptPartial}>Import {review.inventory.discs.length} valid discs and skip {review.rejected.length}</button>
      {' '}<button type="button" disabled={busy} onClick={() => setReview(null)}>Keep current inventory</button>
    </section>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
