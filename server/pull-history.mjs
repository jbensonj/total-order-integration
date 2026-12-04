import { setTimeout as delay } from 'node:timers/promises';
import { validUid } from './enka.mjs';

class HistoryError extends Error {
  constructor(status, message, retryable = false) {
    super(message);
    this.status = status;
    this.retryable = retryable;
  }
}

// The first format is the global Signal Search link. The second is the game's
// older global history endpoint. Credentials only go back to their own endpoint.
const endpoints = new Set([
  'https://public-operation-common-sg.hoyoverse.com/common/gacha_record/api/getGachaLogV3',
  'https://public-operation-nap-sg.hoyoverse.com/common/gacha_record/api/getGachaLog',
]);
// HoYoverse's channel family and its corresponding in-game channel selector.
const channels = [['1','1001'], ['2','2001'], ['3','3001'], ['5','5001'], ['102','12001'], ['103','13001']];
const pageSize = 20;
const maxPages = 300;
const maxPageBytes = 128 * 1024;
const badPage = () => new HistoryError(502, 'HoYoverse returned inconsistent history. Your saved pulls have not been changed.');

function historyEndpoint(value) {
  const invalid = () => new HistoryError(400, 'Paste a complete global ZZZ Signal Search history URL from the import guide.');
  if (typeof value !== 'string' || value.length > 16384) throw invalid();
  let input;
  try { input = new URL(value.trim()); } catch { throw invalid(); }
  const endpoint = input.origin + input.pathname;
  if (!endpoints.has(endpoint) || input.username || input.password || input.hash) throw invalid();
  const output = new URL(endpoint);
  const fields = {game_biz: /^nap_global$/, authkey_ver: /^1$/, sign_type: /^2$/, authkey: /^[a-zA-Z0-9+/=_-]{1,8192}$/};
  for (const [field, pattern] of Object.entries(fields)) {
    const values = input.searchParams.getAll(field);
    if (values.length !== 1 || !pattern.test(values[0])) throw invalid();
    output.searchParams.set(field, values[0]);
  }
  const region = input.searchParams.get('region');
  if (region && /^prod_gf_(us|eu|sg|jp)$/.test(region)) output.searchParams.set('region', region);
  output.searchParams.set('lang', 'en');
  return output;
}

async function readPage(response) {
  if (!response.body) throw badPage();
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.byteLength;
    if (bytes > maxPageBytes) throw badPage();
    chunks.push(chunk);
  }
  try {
    // A numeric 19-digit pull ID must survive JSON parsing and cursor encoding.
    return JSON.parse(Buffer.concat(chunks).toString('utf8'), (key, value, context) =>
      key === 'id' && typeof value === 'number' ? context.source : value);
  } catch { throw badPage(); }
}

const expired = () => new HistoryError(422, 'HoYoverse rejected this history link. Reopen Signal Search records in the game and copy a fresh link.');
const busy = () => new HistoryError(429, 'HoYoverse is limiting history requests. Try again later.', true);
const unavailable = () => new HistoryError(502, 'HoYoverse could not return the history. Try again later.', true);

async function fetchPage(url, fetchImpl, signal) {
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(12000)]);
  let response;
  try {
    response = await fetchImpl(url, {signal:requestSignal, redirect:'manual', credentials:'omit', cache:'no-store', headers:{Accept:'application/json'}});
  } catch { throw unavailable(); }
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status === 401 || response.status === 403) throw expired();
    if (response.status === 429 || response.status === 503) {
      const error = response.status === 429 ? busy() : unavailable();
      const after = response.headers.get('Retry-After');
      if (after !== null) {
        const milliseconds = /^\d+$/.test(after) ? Number(after)*1000 : Date.parse(after)-Date.now();
        if (Number.isFinite(milliseconds)) error.retryAfter = Math.max(0, milliseconds);
      }
      throw error;
    }
    // A redirect may point to a different origin. Never follow it with a key.
    throw response.status >= 500 ? unavailable() : badPage();
  }
  const payload = await readPage(response);
  if (payload?.retcode === -101 || payload?.retcode === -100) throw expired();
  if (payload?.retcode !== 0 && /auth\s*key.*(?:expire|timeout|invalid|error)|(?:invalid|expired).*auth\s*key/i.test(String(payload?.message))) throw expired();
  if (payload?.retcode !== 0 && /frequen|rate.limit|too many|频繁/i.test(String(payload?.message))) throw busy();
  if (payload?.retcode !== 0 || !Array.isArray(payload.data?.list) || payload.data.list.length > pageSize) throw badPage();
  return payload.data;
}

async function getPage(url, fetchImpl, wait, signal) {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    try { return await fetchPage(url, fetchImpl, signal); }
    catch (cause) {
      // Only transient transport/provider errors are retried. Never expose an
      // upstream exception or message since it can contain the full request URL.
      if (signal.aborted) signal.throwIfAborted();
      const error = cause instanceof HistoryError ? cause : unavailable();
      if (!error.retryable || attempt === 2 || error.retryAfter > 5000) throw error;
      await wait(Math.max(1000 * 2**attempt, error.retryAfter || 0), signal);
    }
  }
}

function normalizedRecord(row, channel, selector, data) {
  const id = row?.id;
  const uid = String(row?.uid);
  const type = String(row?.gacha_type);
  const rank = String(row?.rank_type);
  const item = String(row?.item_id);
  if (typeof id !== 'string' || !/^[1-9]\d{0,23}$/.test(id) || !validUid(uid) ||
      (type !== channel && type !== selector) || !/^[234]$/.test(rank) || !/^[1-9]\d{0,11}$/.test(item)) throw badPage();
  const result = {id, uid, gacha_type:channel, item_id:item, rank_type:rank};
  if (row.gacha_id !== undefined && row.gacha_id !== null) {
    if (!/^\d{1,15}$/.test(String(row.gacha_id))) throw badPage();
    result.gacha_id = String(row.gacha_id);
  }
  for (const key of ['name','item_type','lang']) {
    if (row[key] === undefined || row[key] === null) continue;
    if (typeof row[key] !== 'string' || row[key].length > 200) throw badPage();
    result[key] = row[key];
  }
  if (row.count !== undefined && String(row.count) !== '1') throw badPage();
  result.count = '1';
  if (typeof row.time !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(row.time)) throw badPage();
  result.time = row.time;
  const wall = Date.parse(row.time.replace(' ','T')+'Z');
  if (!Number.isFinite(wall) || new Date(wall).toISOString().slice(0,19).replace('T',' ') !== row.time) throw badPage();
  const zone = data.region_time_zone;
  const offset = /^-?\d{1,2}$/.test(String(zone)) ? Number(zone) :
    ({prod_gf_us:-5,prod_gf_eu:1,prod_gf_sg:8,prod_gf_jp:8})[data.region];
  if (Number.isInteger(offset) && offset >= -12 && offset <= 14) result.timestampMs = wall - offset*3600000;
  return result;
}

export async function retrievePullHistory(value, {
  fetchImpl = fetch, wait = (ms, signal) => delay(ms, undefined, {signal}), signal, expectedUid,
} = {}) {
  const url = historyEndpoint(value);
  const deadline = AbortSignal.timeout(180000);
  const active = signal ? AbortSignal.any([deadline, signal]) : deadline;
  const records = [];
  const seen = new Set();
  let uid = null, pages = 0;
  try {
    for (const [channel, selector] of channels) {
      let cursor = '0';
      url.searchParams.set('real_gacha_type', channel);
      url.searchParams.set('gacha_type', selector);
      url.searchParams.set('size', String(pageSize));
      for (let page = 1; ; page++) {
        if (++pages > maxPages) throw new HistoryError(422, 'This history exceeds the live import limit. Import an rng.moe backup instead.');
        if (pages > 1) await wait(300, active);
        url.searchParams.set('page', String(page));
        url.searchParams.set('end_id', cursor);
        const data = await getPage(url.toString(), fetchImpl, wait, active);
        if (data.list.length === 0) break;
        for (const row of data.list) {
          const record = normalizedRecord(row, channel, selector, data);
          if (uid && uid !== record.uid) throw badPage();
          if (expectedUid && expectedUid !== record.uid) throw new HistoryError(409, 'This history link belongs to a different game UID.');
          if (seen.has(record.id) || (cursor !== '0' && BigInt(record.id) >= BigInt(cursor))) throw badPage();
          uid = record.uid;
          cursor = record.id;
          seen.add(cursor);
          records.push(record);
        }
      }
    }
  } catch (error) {
    if (signal?.aborted) throw new HistoryError(408, 'The history import was canceled.');
    if (deadline.aborted) throw new HistoryError(504, 'The history import timed out. Try again or import a backup.');
    if (error instanceof HistoryError) throw error;
    throw unavailable();
  }
  return {uid, records};
}
