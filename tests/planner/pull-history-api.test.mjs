import assert from 'node:assert/strict';
import test from 'node:test';
import { retrievePullHistory } from '../../server/pull-history.mjs';

const endpoint = 'https://public-operation-common-sg.hoyoverse.com/common/gacha_record/api/getGachaLogV3';
const syntheticKey = 'FictionalOnly+/=';
const query = new URLSearchParams({game_biz:'nap_global', authkey_ver:'1', sign_type:'2', authkey:syntheticKey});
const link = endpoint+'?'+query;
const account = '1999999999';
const id = '18446744073709550001';
const wait = async () => {};
const ok = (list, extra) => Response.json({retcode:0, data:{list, ...extra}});
const record = (changes = {}) => ({
  id, uid:account, gacha_type:'1', gacha_id:'0', rank_type:'2', item_id:'12013', count:'1',
  time:'2026-11-01 09:43:17', name:'Fictional W-Engine', item_type:'W-Engine', lang:'en', ...changes,
});
const run = (fetchImpl, options) => retrievePullHistory(link, {wait, fetchImpl, ...options});

test('reads all six channels through the original official endpoint and follows exact decimal cursors until empty', async () => {
  const requests = [];
  const fetchImpl = async (input, options) => {
    const url = new URL(input), params = url.searchParams;
    const channel = params.get('real_gacha_type'), page = params.get('page');
    assert.equal(url.origin+url.pathname, endpoint);
    assert.equal(params.get('authkey'), syntheticKey);
    assert.equal(params.get('lang'), 'en');
    assert.equal(params.get('size'), '20');
    assert.equal(params.has('unrelated'), false);
    assert.equal(options.redirect, 'manual');
    assert.equal(options.credentials, 'omit');
    requests.push([channel, page, params.get('end_id'), params.get('gacha_type')]);
    if (channel === '1' && page === '1') {
      const json = JSON.stringify({retcode:0,data:{region:'prod_gf_us',list:[record()]}});
      return new Response(json.replace('"'+id+'"', id)); // A JSON number bigger than Number.MAX_SAFE_INTEGER
    }
    if (channel === '1' && page === '2') return ok([record({id:'18446744073709550000'})], {region_time_zone:'1'});
    if (channel === '102' && page === '1') return ok([record({gacha_type:'12001',id:'18446744073709550002'})]);
    return ok([]);
  };
  const result = await retrievePullHistory(link+'&unrelated=ignore&page=4&size=1', {fetchImpl,wait,expectedUid:account});
  assert.equal(result.uid, account);
  assert.deepEqual([...new Set(requests.map(([channel]) => channel))], ['1','2','3','5','102','103']);
  assert.deepEqual(requests.slice(0,3), [['1','1','0','1001'],['1','2',id,'1001'],['1','3','18446744073709550000','1001']]);
  assert.equal(result.records[0].id, id);
  assert.equal(result.records[0].timestampMs, Date.parse('2026-11-01T14:43:17Z'));
  assert.equal(result.records[1].timestampMs, Date.parse('2026-11-01T08:43:17Z'));
  assert.equal(result.records[2].gacha_type, '102');
  assert.equal(result.records[2].timestampMs, undefined);
  assert.equal(result.records[2].time, '2026-11-01 09:43:17');
  assert.equal(JSON.stringify(result).includes(syntheticKey), false);
});

test('accepts the exact legacy global URL and distinguishes an empty provider history', async () => {
  const legacy = 'https://public-operation-nap-sg.hoyoverse.com/common/gacha_record/api/getGachaLog';
  let calls = 0;
  const result = await retrievePullHistory(legacy+'?'+query, {wait, fetchImpl:async url => {
    assert.equal(new URL(url).origin+new URL(url).pathname, legacy);
    calls++;
    return ok([]);
  }});
  assert.equal(calls,6);
  assert.deepEqual(result,{uid:null,records:[]});
});

test('rejects redirects, arbitrary targets and unrelated or ambiguous credentials before forwarding', async () => {
  const inputs = [null, {}, 'x'.repeat(18000), link.replace('https:','http:'),
    link.replace('hoyoverse.com/','hoyoverse.com.invalid/'), link.replace('https://','https://user@'),
    link.replace('hoyoverse.com/', 'hoyoverse.com:8443/'), link.replace('getGachaLogV3','elsewhere'),
    link+'#ref', link+'&authkey=other', link.replace('nap_global','hk4e_global'), link.replace('sign_type=2','sign_type=3'),
    link.replace('authkey_ver=1','authkey_ver=9'), link.replace('authkey=', 'unrelated=')];
  let called = false;
  for (const input of inputs) {
    await assert.rejects(retrievePullHistory(input, {wait, fetchImpl:() => { called = true; }}), {status:400});
  }
  assert.equal(called,false);
  let calls = 0;
  await assert.rejects(run(async (_, options) => {
    calls++;
    assert.equal(options.redirect,'manual');
    return new Response(null,{status:302,headers:{Location:'https://example.invalid'}});
  }), {status:502});
  assert.equal(calls,1);
});

test('expired links produce one actionable error and do not echo the upstream message', async () => {
  let calls = 0;
  await assert.rejects(run(async () => {
    calls++;
    return Response.json({retcode:-101,message:link});
  }), e => e.status === 422 && /fresh link/.test(e.message) && !e.message.includes('authkey'));
  assert.equal(calls,1);
});

test('retries only transient failures; respects long Retry-After without retrying or echoing provider errors', async () => {
  let calls = 0;
  const sleeps = [];
  const result = await run(async () => {
    calls++;
    if (calls === 1) return Response.json({}, {status:429,headers:{'Retry-After':'2'}});
    if (calls === 2) return Response.json({retcode:-110,message:'visit too frequently'});
    return ok([]);
  }, {wait:async ms => { sleeps.push(ms); }});
  assert.deepEqual(sleeps.slice(0,2), [2000,2000]);
  assert.deepEqual(result.records,[]);
  calls = 0;
  await assert.rejects(run(async () => { calls++; return new Response(null,{status:429,headers:{'Retry-After':'10'}}); }), {status:429});
  assert.equal(calls,1);
  calls = 0;
  await assert.rejects(run(async () => { calls++; throw Object.assign(Error(link),{status:501}); }),
    e => e.status === 502 && !e.message.includes('authkey'));
  assert.equal(calls,3);
});

test('rejects account mismatches, mixed accounts, wrong channels and non-advancing cursors atomically', async () => {
  const another = '1888888888';
  await assert.rejects(run(async () => ok([record()]), {expectedUid:another}), {status:409});
  await assert.rejects(run(async () => ok([record(),record({id:'2',uid:another})])),{status:502});
  await assert.rejects(run(async () => ok([record({gacha_type:'2'})])),{status:502});
  let calls = 0;
  await assert.rejects(run(async () => { calls++; return ok([record()]); }),{status:502});
  assert.equal(calls,2);
  await assert.rejects(run(async () => ok([record({id:'2'}),record({id:'3'})])),{status:502});
});

test('fails closed on invalid responses, incomplete rows and oversized pages', async () => {
  for (const respond of [
    () => new Response('{'),
    () => Response.json({retcode:0,data:{}}),
    () => Response.json({data:{list:[]}}),
    () => ok([record({time:'2026-02-31 00:00:00'})]),
    () => ok([record({rank_type:'9'})]),
    () => ok([record({id:'1e12'})]),
    () => ok([record({item_id:'bad'})]),
    () => ok([record({uid:'unknown'})]),
    () => ok(Array(21).fill(record())),
    () => new Response(' '.repeat(132000)),
  ]) await assert.rejects(run(respond), {status:502});
});

test('cancellation stops the import between channels and before the first request', async () => {
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(run(async () => { calls++; return ok([]); }, {
    signal:controller.signal, wait:async () => controller.abort(),
  }), {status:408});
  assert.equal(calls,1);
  await assert.rejects(run(async () => { calls++; }, {signal:controller.signal}), {status:408});
  assert.equal(calls,1);
});

test('bounded page budget cannot return a prefix as a successful import', async () => {
  let calls = 0;
  await assert.rejects(run(async () => {
    calls++;
    return ok([record({id:String(1000-calls)})]);
  }), {status:422});
  assert.equal(calls,300);
});
