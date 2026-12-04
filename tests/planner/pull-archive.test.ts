import test from 'node:test';
import assert from 'node:assert/strict';
import { mergePullBatch, type PullBatch } from '../../src/planner/model/pull-archive.ts';

const uid = '900000001';
const row = (id: string, item_id = '1011') => ({ id, item_id, gacha_type: '2', rank_type: '3' });
const batch = (ids: string[], owner: string | null = null): PullBatch => ({
  profileId: '1', uid: owner, records: ids.map(id => row(id)),
});

test('disjoint unbound profiles remain separate until an overlapping import joins them', () => {
  let result = mergePullBatch([], batch(['9000000000000000001']), 'guest');
  result = mergePullBatch(result.archives, batch(['9000000000000000003']), 'guest');
  assert.equal(result.archives.length, 2);
  result = mergePullBatch(result.archives, batch(['9000000000000000001','9000000000000000002','9000000000000000003'], uid), 'guest');
  assert.equal(result.added, 1);
  assert.equal(result.archives.length, 1);
  assert.equal(result.archive.uid, uid);
  assert.deepEqual(result.archive.records.map(r => r.id), ['9000000000000000003','9000000000000000002','9000000000000000001']);
});

test('overlapping known UIDs stay isolated, ambiguous unbound imports and conflicting records are rejected', () => {
  const first = mergePullBatch([], batch(['12'], uid), 'guest');
  const second = mergePullBatch(first.archives, batch(['12'], '900000002'), 'guest');
  assert.equal(second.archives.length, 2);
  assert.throws(() => mergePullBatch(second.archives, batch(['12']), 'guest'), /more than one/);
  assert.throws(() => mergePullBatch(first.archives, {uid,records:[row('12','1001')]}, uid), /disagree/);
  assert.equal(first.archive.records[0].item_id, '1011');
  assert.throws(() => mergePullBatch([], batch(['12'], uid), 'shared'), /own planner/);
  assert.throws(() => mergePullBatch([], batch(['12'], uid), '900000002'), /different game UID/);
});
