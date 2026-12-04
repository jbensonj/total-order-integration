import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_BACKUP_BYTES, parseRngBackup } from '../../src/planner/model/rng-backup.mjs';

function pull(fields = {}) {
  return {
    uid: '9000000000000000001', id: 1011, timestamp: Date.UTC(2025, 5, 10),
    rarity: 3, gacha: 2001090, gachaType: 2001, manual: false, ...fields,
  };
}

function profile(id, items, bindUid = null) {
  return { id, bindUid, name: 'Unused fixture name', stores: { 0: { items }, 1: { itemList: [] } } };
}

function envelope(profiles) {
  return { version: 1, game: 'zzz', data: { profiles, curProfileId: 1 } };
}

const read = profiles => parseRngBackup(JSON.stringify(envelope(profiles)));

test('imports game-recorded rows from mixed tracker stores with no bound game UID', () => {
  const sample = pull({ extra: 'unused', pity: 91, result: 2 });
  const other = pull({ uid: '9000000000000000002', id: 12001, gachaType: 3001 });
  const data = profile(1, { 2001: [sample, { ...sample }], 3001: [other] });
  data.stores[3] = { items: { 2001: [pull({ id: 9999 })] }, settings: { foo: 1 } };
  const [imported] = parseRngBackup('\uFEFF' + JSON.stringify(envelope({ 1: data })));
  assert.equal(imported.profileId, '1');
  assert.equal(imported.uid, null);
  assert.equal(imported.records.length, 2);
  assert.equal(imported.manualCount, 0);
  assert.deepEqual(imported.records[0], {
    id: sample.uid, uid: null, item_id: '1011', gacha_type: '2', rank_type: '3', name: 'Anby',
    timestampMs: sample.timestamp, trackerBannerId: '2001090',
  });
  assert.equal(imported.records[1].name, '[Lunar] Pleniluna');
});

test('preserves profile boundaries, including when identical IDs occur across profiles', () => {
  const entries = read({
    1: profile(1, { 2001: [pull()] }, '1000000077'),
    2: profile(2, { 2001: [pull({ id: 99001 })] }, 1000000078),
    3: profile(3, { 2001: [pull()] }),
  });
  assert.deepEqual(entries.map(group => group.records[0].uid), ['1000000077', '1000000078', null]);
  assert.equal(entries[1].records[0].name, undefined);
  assert.equal(entries[1].records[0].item_id, '99001');
});

test('normalizes the six tracker channels without assuming banner equivalence', () => {
  const buckets = [1001, 2001, 3001, 5001, 12001, 13001];
  const items = Object.fromEntries(buckets.map(bucket => [bucket,
    [pull({ uid: String(999000 + bucket), gachaType: bucket })],
  ]));
  const [group] = read({ 1: profile(1, items) });
  assert.deepEqual(group.records.map(row => row.gacha_type), ['1', '2', '3', '5', '102', '103']);
  assert.ok(group.records.every(row => !('gacha_id' in row)));
});

test('reports manual entries and distinguishes an empty backup from a manual-only backup', () => {
  const manual = { uid: -1, manual: true };
  const [group] = read({ 1: profile(1, { 2001: [manual, pull()] }) });
  assert.equal(group.manualCount, 1);
  assert.equal(group.records.length, 1);
  assert.throws(() => read({ 1: profile(1, { 2001: [manual] }) }), /only manual/);
  assert.throws(() => read({ 1: profile(1, {}) }), /no pull history/);
  assert.throws(() => read({ 1: { id: 1, stores: { 1: { items: { 2001: [pull()] } } } } }), /no pull history/);
});

test('rejects malformed or inconsistent histories as a whole', () => {
  for (const invalid of [
    pull({ uid: 9_000_000_000_000_000 }), pull({ uid: '1e10' }), pull({ timestamp: 12 }),
    pull({ gachaType: 3001 }), pull({ rarity: 5 }), pull({ id: -1 }), pull({ manual: 1 }),
  ]) {
    assert.throws(() => read({ 1: profile(1, { 2001: [pull(), invalid] }) }), /invalid pull record/);
  }
  assert.throws(() => read({ 1: profile(1, { 2001: [pull(), pull({ id: 1021 })] }) }), /conflicting/);
  assert.throws(() => read({ 1: profile(1, { 2001: 'oops' }) }), /invalid channel/);
  assert.throws(() => read({ 1: profile(1, { 9001: [pull()] }) }), /unsupported Signal Search/);
  assert.throws(() => read({ 1: profile(1, {}, { value: 1000000077 }) }), /bound game UID/);
  assert.throws(() => read({ 1: profile(2, {}) }), /invalid tracker profile/);
});

test('validates the game, version, envelope, size and JSON syntax', () => {
  const empty = envelope({});
  assert.throws(() => parseRngBackup(JSON.stringify({ ...empty, game: 'hsr' })), /Zenless Zone Zero/);
  assert.throws(() => parseRngBackup(JSON.stringify({ ...empty, version: 8 })), /version/);
  assert.throws(() => parseRngBackup(JSON.stringify({ ...empty, data: { profiles: [] } })), /profiles/);
  assert.throws(() => parseRngBackup('x'.repeat(MAX_BACKUP_BYTES + 1)), /16 MB/);
  assert.throws(() => parseRngBackup('あ'.repeat(Math.ceil(MAX_BACKUP_BYTES / 3))), /16 MB/);
  assert.throws(() => parseRngBackup('{"broken"'), /valid JSON/);
  assert.throws(() => parseRngBackup('   '), /nonempty/);
});
