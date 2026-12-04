import { agentNames, engineNames } from '../../roster/catalog.mjs';

export const MAX_BACKUP_BYTES = 16 * 1024 * 1024;

// rng.moe tracker channels and the corresponding HoYoverse history channels.
const channels = new Map([
  ['1001', '1'], ['2001', '2'], ['3001', '3'], ['5001', '5'],
  ['12001', '102'], ['13001', '103'],
]);

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isIntegerId = value => Number.isSafeInteger(value) && value >= 0;

function readBoundUid(value) {
  if (value == null) return null;
  if ((typeof value === 'string' || isIntegerId(value)) && /^[1-9]\d{7,9}$/.test(String(value))) {
    return String(value);
  }
  throw new Error('The backup contains an invalid bound game UID.');
}

function readPull(row, bucket, uid) {
  // rng.moe calls a pull ID "uid". The game UID belongs to its containing profile.
  if (typeof row.uid !== 'string' || !/^[1-9]\d{0,18}$/.test(row.uid) ||
      !isIntegerId(row.id) || row.id === 0 || !isIntegerId(row.gacha) ||
      ![2, 3, 4].includes(row.rarity) || !Number.isInteger(row.gachaType) ||
      String(row.gachaType) !== bucket ||
      !Number.isSafeInteger(row.timestamp) || row.timestamp < 1_000_000_000_000 ||
      row.timestamp > 9_999_999_999_999) {
    throw new Error('The backup contains an invalid pull record. Choose an intact rng.moe export.');
  }

  const name = agentNames[row.id] ?? engineNames[row.id];
  return {
    id: row.uid, uid, item_id: String(row.id), gacha_type: channels.get(bucket),
    rank_type: String(row.rarity), timestampMs: row.timestamp,
    // The tracker assigns banner identifiers from its own schedule.
    trackerBannerId: String(row.gacha),
    ...(name ? { name } : {}),
  };
}

function readProfile(profileId, profile) {
  if (!/^[1-9]\d{0,14}$/.test(profileId) || !isObject(profile) ||
      !isIntegerId(profile.id) || String(profile.id) !== profileId || !isObject(profile.stores)) {
    throw new Error('The backup contains an invalid tracker profile.');
  }
  const uid = readBoundUid(profile.bindUid);
  const tracker = profile.stores['0'];
  const byId = new Map();
  let manualCount = 0;
  if (tracker !== undefined && (!isObject(tracker) || !isObject(tracker.items))) {
    throw new Error('The backup contains an unreadable Signal Tracker store.');
  }
  for (const [bucket, rows] of Object.entries(tracker?.items ?? {})) {
    if (!Array.isArray(rows)) throw new Error('The backup contains an invalid channel history.');
    if (rows.length && !channels.has(bucket)) {
      throw new Error('The backup contains an unsupported Signal Search channel.');
    }
    for (const row of rows) {
      if (!isObject(row) || ('manual' in row && typeof row.manual !== 'boolean')) {
        throw new Error('The backup contains an invalid pull record.');
      }
      if (row.manual) {
        manualCount++;
        continue;
      }
      const pull = readPull(row, bucket, uid);
      const previous = byId.get(pull.id);
      if (previous && (previous.item_id !== pull.item_id || previous.rank_type !== pull.rank_type ||
        previous.gacha_type !== pull.gacha_type || previous.timestampMs !== pull.timestampMs)) {
        throw new Error('The backup contains conflicting records for the same pull.');
      }
      if (!previous) byId.set(pull.id, pull);
    }
  }
  return { profileId, uid, records: [...byId.values()], manualCount };
}

/** Reads only the Signal Tracker store from a local ZZZ rng.moe backup. */
export function parseRngBackup(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Choose a nonempty rng.moe backup file.');
  if (text.length > MAX_BACKUP_BYTES || new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) {
    throw new Error('Choose an rng.moe backup file of 16 MB or less.');
  }
  let backup;
  try {
    backup = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('The backup is not valid JSON. Choose the JSON file exported by rng.moe.');
  }
  if (!isObject(backup) || backup.game !== 'zzz') throw new Error('Choose a Zenless Zone Zero rng.moe backup.');
  if (backup.version !== 1) throw new Error('This rng.moe backup version is unsupported.');
  if (!isObject(backup.data) || !isObject(backup.data.profiles)) {
    throw new Error('This rng.moe backup is missing its tracker profiles.');
  }
  const profiles = Object.entries(backup.data.profiles).map(([id, profile]) => readProfile(id, profile));
  if (!profiles.some(profile => profile.records.length)) {
    if (profiles.some(profile => profile.manualCount)) {
      throw new Error('This backup has only manual entries. Import a Signal Search link or a backup with game-recorded pulls.');
    }
    throw new Error('This backup contains no pull history. Import a Signal Search link or a backup with recorded pulls.');
  }
  return profiles.filter(profile => profile.records.length || profile.manualCount);
}
