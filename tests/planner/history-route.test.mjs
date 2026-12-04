import test from 'node:test';
import assert from 'node:assert/strict';
import { makeServer } from '../../server/app.mjs';

test('history relay checks origin, workspace, body and response privacy before returning pulls', async t => {
  const origin = 'http://127.0.0.1:8718';
  let calls = 0;
  const server = makeServer({origin, accounts:{me:() => ({uid:'900000001'})}, pullHistory:async (url, options) => {
    assert.equal(url, 'fixture');
    assert.equal(options.expectedUid, '900000001');
    assert.ok(options.signal instanceof AbortSignal);
    return {uid: ++calls === 1 ? '900000002' : '900000001', records:[]};
  }});
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const endpoint = 'http://127.0.0.1:' + server.address().port + '/api/pull-history';
  const post = (payload, overrides={}) => fetch(endpoint, {method:'POST',
    headers:{origin, 'X-TOI-Request':'1', 'Content-Type':'application/json', ...overrides},
    body:JSON.stringify(payload)});
  assert.equal((await post({url:'fixture'},{origin:'https://other.invalid'})).status,403);
  assert.equal((await post({url:'fixture'},{'X-TOI-Account':'900000002'})).status,409);
  assert.equal((await post({})).status,400);
  assert.equal(calls,0);
  assert.equal((await post({url:'fixture'})).status,409);
  const success = await post({url:'fixture'});
  assert.equal(success.status,200);
  assert.equal(success.headers.get('cache-control'),'no-store');
  assert.deepEqual(await success.json(),{uid:'900000001',records:[]});
});
