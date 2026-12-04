import { openPlannerDatabase } from './planner';
import { assertHistoryScope, mergePullBatch, type PullArchive, type PullBatch } from './pull-archive';

export interface SavedPullHistory {
  archives: PullArchive[];
  activeKey: string;
}

type HistoryChange = { batch: PullBatch } | { selectKey: string };

export async function pullHistoryTransaction(scope: string, change?: HistoryChange) {
  const batch = change && 'batch' in change ? change.batch : undefined;
  assertHistoryScope(scope, batch?.uid ?? null);
  const db = await openPlannerDatabase();
  return new Promise<SavedPullHistory & { added: number }>((resolve, reject) => {
    const tx = db.transaction('planner', change ? 'readwrite' : 'readonly');
    const store = tx.objectStore('planner');
    const key = 'pull-history:' + scope;
    const selectionKey = 'pull-history-selection:' + scope;
    const selection = store.get(selectionKey);
    const request = store.get(key);
    let result: SavedPullHistory & { added: number };
    let error: unknown;
    request.onsuccess = () => {
      try {
        const archives: PullArchive[] = request.result ?? [];
        if (batch) {
          const merged = mergePullBatch(archives, batch, scope);
          result = { archives: merged.archives, activeKey: merged.archive.key, added: merged.added };
          store.put(merged.archives, key);
        } else {
          const requested = change && 'selectKey' in change ? change.selectKey : selection.result;
          const selected = archives.find(item => item.key === requested);
          if (change && !selected) throw Error('That saved profile has changed. Reopen your account to select a profile.');
          result = { archives, activeKey: selected?.key ?? archives[0]?.key ?? '', added: 0 };
        }
        if (change) store.put(result.activeKey, selectionKey);
      } catch (cause) { error = cause; tx.abort(); }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(error ?? tx.error ?? Error('Unable to access saved pull history.'));
  });
}
