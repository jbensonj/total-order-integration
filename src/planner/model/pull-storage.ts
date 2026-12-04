import { openPlannerDatabase } from './planner';
import { assertHistoryScope, mergePullBatch, type PullArchive, type PullBatch } from './pull-archive';

export async function pullHistoryTransaction(scope: string, batch?: PullBatch) {
  assertHistoryScope(scope, batch?.uid ?? null);
  const db = await openPlannerDatabase();
  return new Promise<{ archives: PullArchive[]; added: number }>((resolve, reject) => {
    const tx = db.transaction('planner', batch ? 'readwrite' : 'readonly');
    const store = tx.objectStore('planner');
    const key = 'pull-history:' + scope;
    const request = store.get(key);
    let result: { archives: PullArchive[]; added: number };
    let error: unknown;
    request.onsuccess = () => {
      try {
        const archives: PullArchive[] = request.result ?? [];
        result = batch ? mergePullBatch(archives, batch, scope) : { archives, added: 0 };
        if (batch) store.put(result.archives, key);
      } catch (cause) { error = cause; tx.abort(); }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(error ?? tx.error ?? Error('Unable to access saved pull history.'));
  });
}
