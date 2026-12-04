export interface SignalPull {
  id: string;
  uid?: string | null;
  gacha_type: string;
  gacha_id?: string;
  item_id: string;
  rank_type: string;
  timestampMs?: number | null;
  time?: string;
  name?: string;
}

export interface PullBatch {
  uid: string | null;
  profileId?: string;
  manualCount?: number;
  records: SignalPull[];
}

export interface PullArchive extends PullBatch {
  key: string;
}

export function summarizePullHistory(archives: PullArchive[]) {
  return { profiles: archives.length, pulls: archives.reduce((total, archive) => total + archive.records.length, 0) };
}

export function assertHistoryScope(scope: string, uid: string | null) {
  if (scope !== 'guest' && !/^[1-9]\d{7,9}$/.test(scope)) throw Error('Open your own planner to import pull history.');
  if (uid && scope !== 'guest' && uid !== scope) throw Error('This history belongs to a different game UID.');
}

// A tracker profile number is local to its backup. Only shared pull identities
// can connect an unbound profile to an earlier import.
function samePull(a: SignalPull, b: SignalPull) {
  return a.gacha_type === b.gacha_type && a.item_id === b.item_id && a.rank_type === b.rank_type
    && (a.timestampMs == null || b.timestampMs == null || a.timestampMs === b.timestampMs);
}

export function mergePullBatch(archives: PullArchive[], batch: PullBatch, scope: string) {
  assertHistoryScope(scope, batch.uid);
  if (!batch.records.length) throw Error('There are no pulls to save.');
  const incoming = new Map(batch.records.map(record => [record.id, record]));
  const matched = archives.filter(archive => {
    if (archive.uid && batch.uid) return archive.uid === batch.uid;
    return archive.records.some(record => {
      const other = incoming.get(record.id);
      return other && samePull(record, other);
    });
  });
  const uids = new Set(matched.map(archive => archive.uid).filter(Boolean));
  if (uids.size > 1) throw Error('This backup overlaps more than one game UID. Import a backup with its UID attached.');
  const uid = batch.uid ?? matched.find(item => item.uid)?.uid ?? null;
  const records = new Map<string, SignalPull>();
  function add(row: SignalPull) {
    const old = records.get(row.id);
    if (old && !samePull(old, row)) {
      throw Error('Two histories disagree about the same pull. Your saved history is unchanged.');
    }
    records.set(row.id, { ...old, ...row, uid, name: row.name || old?.name,
      timestampMs: row.timestampMs ?? old?.timestampMs, time: row.time || old?.time });
  }
  for (const archive of matched) for (const row of archive.records) add(row);
  const before = records.size;
  for (const row of batch.records) add(row);
  const archive: PullArchive = {
    key: matched[0]?.key ?? crypto.randomUUID(), uid,
    profileId: batch.profileId ?? matched[0]?.profileId,
    records: [...records.values()].sort((a, b) => b.id.length - a.id.length || (a.id > b.id ? -1 : a.id < b.id ? 1 : 0)),
  };
  return { archive, archives: [archive, ...archives.filter(item => !matched.includes(item))], added: records.size - before };
}
