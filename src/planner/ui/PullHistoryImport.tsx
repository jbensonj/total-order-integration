import { useEffect, useRef, useState } from 'react';
import { api } from '../../api.mjs';
import { MAX_BACKUP_BYTES, parseRngBackup } from '../model/rng-backup.mjs';
import { assertHistoryScope, type PullBatch, type SignalPull } from '../model/pull-archive';
import { pullHistoryTransaction } from '../model/pull-storage';
import { usePlannerAccount } from '../PlannerAccount';

const channels: Record<string, string> = {
  '1': 'Stable', '2': 'Exclusive', '3': 'W-Engine', '5': 'Bangboo', '102': 'Rescreening', '103': 'Reverberation',
};
const ranks: Record<string, string> = { '2': 'B', '3': 'A', '4': 'S' };
const count = (n: number) => n.toLocaleString();
const pulls = (n: number, adjective = '') => count(n) + ' ' + adjective + (n === 1 ? 'pull' : 'pulls');
const message = (cause: unknown) => cause instanceof Error ? cause.message : 'Could not import pull history.';
type Source = 'file' | 'link';

function profileLabel(batch: PullBatch) {
  return batch.uid ? 'UID ' + batch.uid : 'Backup profile ' + (batch.profileId ?? '') + ' · No UID in backup';
}

function pullDate(row: SignalPull) {
  return row.timestampMs != null ? new Date(row.timestampMs).toISOString().slice(0, 19).replace('T', ' ') + ' UTC' : (row.time ?? 'Unknown') + ' (server time)';
}

export function PullHistoryImport() {
  const { scope, history: { archives, activeKey }, setHistory } = usePlannerAccount();
  const [batches, setBatches] = useState<PullBatch[]>([]);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(25);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState<Source>('file');
  const link = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const saved = useRef<HTMLDetailsElement>(null);
  const active = archives.find(item => item.key === activeKey);
  const batch = batches[index];
  const compatible = !batch?.uid || scope === 'guest' || scope === batch.uid;

  useEffect(() => () => abort.current?.abort(), []);

  async function load(from: Source, read: () => Promise<PullBatch[]>) {
    setSource(from); setBusy(from === 'file' ? 'Importing backup…' : 'Retrieving pulls…');
    setError(''); setStatus(''); setBatches([]); setIndex(0);
    try {
      const next = await read();
      if (!next.length || !next.some(item => item.records.length)) throw Error('No pulls were available to import.');
      if (from === 'file' && next.length === 1) await persist(next[0]);
      else setBatches(next);
    } catch (cause) { setError(message(cause)); }
    finally { setBusy(''); }
  }

  async function persist(item: PullBatch) {
    const result = await pullHistoryTransaction(scope, { batch: item });
    const archive = result.archives[0];
    setHistory(result); setVisible(25);
    if (saved.current) saved.current.open = false;
    const skipped = item.manualCount ? ` Skipped ${pulls(item.manualCount, 'manually entered ')}.` : '';
    const change = result.added ? `${pulls(result.added, 'new ')} added` : 'Already up to date';
    setStatus(`${change} · ${pulls(archive.records.length)} in this profile’s history.${skipped}`);
  }

  async function save() {
    setBusy('Saving…'); setError('');
    try {
      await persist(batch);
      setBatches(batches.filter((_, i) => i !== index)); setIndex(0);
    } catch (cause) { setError(message(cause)); }
    finally { setBusy(''); }
  }

  async function selectProfile(selectKey: string) {
    setBusy('Selecting profile…'); setError(''); setStatus('');
    try {
      const result = await pullHistoryTransaction(scope, { selectKey });
      setHistory(result); setVisible(25);
    } catch (cause) { setError(message(cause)); }
    finally { setBusy(''); }
  }

  const feedback = <>
    {busy && <p role="status">{busy}</p>}
    {error && <p role="alert">{error}</p>}
    {batch && <div className="history-preview">
      {batches.length > 1 && <label>Backup profile <select disabled={!!busy} value={index} onChange={event => setIndex(Number(event.target.value))}>
        {batches.map((item, i) => <option key={i} value={i}>{profileLabel(item)} · {pulls(item.records.length)}</option>)}
      </select></label>}
      <p><strong>{pulls(batch.records.length)}</strong> · {profileLabel(batch)}</p>
      <p>{[...new Set(batch.records.map(row => row.gacha_type))].map(id => channels[id] ?? ('Channel ' + id)).join(' · ')}</p>
      {!!batch.manualCount && <p>Skipped {pulls(batch.manualCount, 'manually entered ')} without game records.</p>}
      {!compatible && <p role="alert">This history belongs to a different game UID. Choose the matching profile or open that UID’s planner.</p>}
      <button disabled={!!busy || !compatible || !batch.records.length} onClick={save}>Save pull history</button>
    </div>}
  </>;

  return <section className="pull-import" aria-labelledby="pull-import-title">
    <h3 id="pull-import-title">Pull history</h3>
    {status && <p role="status">{status}</p>}
    <details ref={saved} hidden={!active}>
      <summary>Saved pull history{active && ` (${count(active.records.length)})`}</summary>
      {active && <>
        {archives.length > 1 ? <label>Saved profile <select disabled={!!busy} value={active.key} onChange={event => void selectProfile(event.target.value)}>
          {archives.map(archive => <option value={archive.key} key={archive.key}>{profileLabel(archive)} · {pulls(archive.records.length)} · {pullDate(archive.records[0]).slice(0, 10)}</option>)}
        </select></label> : <p>{profileLabel(active)}</p>}
        <table><thead><tr><th>Date</th><th>Pull</th><th>Rank</th><th>Channel</th></tr></thead>
          <tbody>{active.records.slice(0, visible).map(row => <tr key={row.id}>
            <td>{pullDate(row)}</td><td>{row.name || 'Item ' + row.item_id}</td><td>{ranks[row.rank_type] ?? row.rank_type}</td><td>{channels[row.gacha_type] ?? row.gacha_type}</td>
          </tr>)}</tbody></table>
        {visible < active.records.length && <button onClick={() => setVisible(visible + 25)}>Show more pulls</button>}
      </>}
    </details>
    <input ref={fileInput} type="file" aria-label="Import rng.moe backup (.json)" hidden accept=".json,application/json" disabled={!!busy}
      onClick={event => { event.currentTarget.value = ''; }} onChange={event => {
        const file = event.currentTarget.files?.[0];
        if (file) void load('file', async () => {
          if (file.size > MAX_BACKUP_BYTES) throw Error('Choose a backup of 16 MiB or less.');
          return parseRngBackup(await file.text());
        });
      }} />
    <div className="account-actions-row">
      <button type="button" disabled={!!busy} onClick={() => fileInput.current?.click()}>Import rng.moe backup</button>
      <button type="button" className="link-toggle" aria-expanded={linkOpen} aria-controls="account-link-import"
        disabled={!!busy} onClick={() => setLinkOpen(open => !open)}>Use history link</button>
    </div>
    {source === 'file' && feedback}
    <div id="account-link-import" hidden={!linkOpen}>
    <div className="history-link-row">
      <label>Signal history link <input ref={link} type="password" autoComplete="off" spellCheck={false}
        placeholder="Paste your HoYoverse link" disabled={!!busy} /></label>
      <button disabled={!!busy} onClick={() => {
        const url = link.current!.value.trim();
        link.current!.value = '';
        void load('link', async () => {
          if (!url) throw Error('Paste the Signal Search history link from the game.');
          abort.current = new AbortController();
          const result = await api('pull-history', 'POST', { url }, scope === 'guest' ? undefined : scope, abort.current.signal);
          if (result.uid) assertHistoryScope(scope, result.uid);
          return result.records.length ? [result] : [];
        });
      }}>Retrieve pulls</button>
    </div>
    {source === 'link' && feedback}
    <p>We use this link once to retrieve your pulls from HoYoverse. <a href="https://zzz.rng.moe/en/tracker/import" target="_blank" rel="noreferrer">How to get your link</a></p>
    </div>
  </section>;
}
