import { useEffect, useRef, useState } from 'react';
import { api } from '../../api.mjs';
import { MAX_BACKUP_BYTES, parseRngBackup } from '../model/rng-backup.mjs';
import { assertHistoryScope, type PullArchive, type PullBatch, type SignalPull } from '../model/pull-archive';
import { pullHistoryTransaction } from '../model/pull-storage';

const channels: Record<string, string> = {
  '1': 'Stable', '2': 'Exclusive', '3': 'W-Engine', '5': 'Bangboo', '102': 'Rescreening', '103': 'Reverberation',
};
const ranks: Record<string, string> = { '2': 'B', '3': 'A', '4': 'S' };
const count = (n: number) => n.toLocaleString();
const pulls = (n: number, adjective = '') => count(n) + ' ' + adjective + (n === 1 ? 'pull' : 'pulls');
const message = (cause: unknown) => cause instanceof Error ? cause.message : 'Could not import pull history.';

function profileLabel(batch: PullBatch) {
  return batch.uid ? 'UID ' + batch.uid : 'Backup profile ' + (batch.profileId ?? '') + ' · UID unavailable';
}

function pullDate(row: SignalPull) {
  return row.timestampMs != null ? new Date(row.timestampMs).toISOString().slice(0, 19).replace('T', ' ') + ' UTC' : (row.time ?? 'Unknown') + ' (server time)';
}

export function PullHistoryImport({ scope }: { scope: string }) {
  const [archives, setArchives] = useState<PullArchive[]>([]);
  const [batches, setBatches] = useState<PullBatch[]>([]);
  const [index, setIndex] = useState(0);
  const [selectedKey, setSelectedKey] = useState('');
  const [visible, setVisible] = useState(25);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const link = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const saved = useRef<HTMLDetailsElement>(null);
  const active = archives.find(item => item.key === selectedKey) ?? archives[0];
  const batch = batches[index];
  const compatible = !batch?.uid || scope === 'guest' || scope === batch.uid;

  useEffect(() => {
    let current = true;
    void pullHistoryTransaction(scope).then(result => { if (current) setArchives(result.archives); })
      .catch(cause => { if (current) setError(message(cause)); });
    return () => { current = false; abort.current?.abort(); };
  }, [scope]);

  async function preview(source: () => Promise<PullBatch[]>, loading: string) {
    setBusy(loading); setError(''); setStatus(''); setBatches([]); setIndex(0);
    try {
      const next = await source();
      if (!next.length || !next.some(item => item.records.length)) throw Error('No pulls were available to import.');
      setBatches(next);
    } catch (cause) { setError(message(cause)); }
    finally { setBusy(''); }
  }

  async function save() {
    setBusy('Saving…'); setError('');
    try {
      const result = await pullHistoryTransaction(scope, batch);
      setArchives(result.archives); setSelectedKey(result.archives[0].key); setVisible(25);
      setStatus(`${pulls(result.added, 'new ')} added · ${count(result.archives[0].records.length)} saved for this profile.`);
      const remaining = batches.filter((_, i) => i !== index);
      setBatches(remaining); setIndex(0);
      if (saved.current) saved.current.open = true;
    } catch (cause) { setError(message(cause)); }
    finally { setBusy(''); }
  }

  return <section className="pull-import" aria-labelledby="pull-import-title">
    <h3 id="pull-import-title">Pull history</h3>
    <label>rng.moe backup <input type="file" accept=".json,application/json" disabled={!!busy} onChange={event => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file) void preview(async () => {
        if (file.size > MAX_BACKUP_BYTES) throw Error('Choose a backup of 16 MiB or less.');
        return parseRngBackup(await file.text());
      }, 'Reading backup…');
    }} /></label>
    <div className="history-link-row">
      <label>Signal history link <input ref={link} type="password" autoComplete="off" spellCheck={false}
        placeholder="Paste your HoYoverse link" disabled={!!busy} /></label>
      <button disabled={!!busy} onClick={() => {
        const url = link.current!.value.trim();
        link.current!.value = '';
        void preview(async () => {
          if (!url) throw Error('Paste the Signal Search history link from the game.');
          abort.current = new AbortController();
          const result = await api('pull-history', 'POST', { url }, scope === 'guest' ? undefined : scope, abort.current.signal);
          if (result.uid) assertHistoryScope(scope, result.uid);
          return result.records.length ? [result] : [];
        }, 'Retrieving pulls…');
      }}>Retrieve pulls</button>
    </div>
    <p><a href="https://zzz.rng.moe/en/tracker/import" target="_blank" rel="noreferrer">How to get your link</a>. This app’s server uses the link to request your history from HoYoverse and discards it after retrieval. Backups stay in this browser.</p>
    {busy && <p role="status">{busy}</p>}
    {error && <p role="alert">{error}</p>}
    {batch && <div className="history-preview">
      {batches.length > 1 && <label>Backup profile <select value={index} onChange={event => setIndex(Number(event.target.value))}>
        {batches.map((item, i) => <option key={i} value={i}>{profileLabel(item)} · {pulls(item.records.length)}</option>)}
      </select></label>}
      <p><strong>{pulls(batch.records.length)}</strong> · {profileLabel(batch)}</p>
      <p>{[...new Set(batch.records.map(row => row.gacha_type))].map(id => channels[id] ?? ('Channel ' + id)).join(' · ')}</p>
      {!!batch.manualCount && <p>Skipped {pulls(batch.manualCount, 'manually entered ')} without game records.</p>}
      {!compatible && <p role="alert">This history belongs to a different game UID.</p>}
      <button disabled={!!busy || !compatible || !batch.records.length} onClick={save}>Save pull history</button>
    </div>}
    {status && <p role="status">{status}</p>}
    <details ref={saved} hidden={!active}>
      <summary>Saved pull history{active && ` (${count(active.records.length)})`}</summary>
      {active && <>
        {archives.length > 1 ? <label>Saved profile <select value={active.key} onChange={event => { setSelectedKey(event.target.value); setVisible(25); }}>
          {archives.map(archive => <option value={archive.key} key={archive.key}>{profileLabel(archive)} · {pulls(archive.records.length)} · {pullDate(archive.records[0]).slice(0, 10)}</option>)}
        </select></label> : <p>{profileLabel(active)}</p>}
        <table><thead><tr><th>Date</th><th>Pull</th><th>Rank</th><th>Channel</th></tr></thead>
          <tbody>{active.records.slice(0, visible).map(row => <tr key={row.id}>
            <td>{pullDate(row)}</td><td>{row.name || 'Item ' + row.item_id}</td><td>{ranks[row.rank_type] ?? row.rank_type}</td><td>{channels[row.gacha_type] ?? row.gacha_type}</td>
          </tr>)}</tbody></table>
        {visible < active.records.length && <button onClick={() => setVisible(visible + 25)}>Show more pulls</button>}
      </>}
    </details>
  </section>;
}
