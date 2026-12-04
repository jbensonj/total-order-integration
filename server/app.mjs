import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { isIP } from 'node:net';
import { normalizeInventory } from '../src/optimizer/inventory.mjs';
import { failure, validUid } from './enka.mjs';
import { retrievePullHistory } from './pull-history.mjs';

async function body(req, limit) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) throw failure(415,'Use a JSON request.');
  const parts = [];
  let bytes = 0;
  for await (const part of req) {
    bytes += part.length;
    if (bytes > limit) throw failure(413,'This upload exceeds the size limit.');
    parts.push(part);
  }
  try { return JSON.parse(Buffer.concat(parts).toString()); }
  catch { throw failure(400,'Invalid JSON.'); }
}
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ico':'image/x-icon'};

export function clientAddress(peer,realIp,trustLoopbackProxy) {
  const loopback=peer==='127.0.0.1'||peer==='::1'||peer==='::ffff:127.0.0.1';
  if(!trustLoopbackProxy || !loopback)return peer;
  return typeof realIp==='string' && isIP(realIp) ? realIp : peer;
}

export function makeServer({accounts, showcase, origin, dist, now=Date.now,trustLoopbackProxy=false, pullHistory=retrievePullHistory}) {
  const base = new URL(origin);
  const secure = base.protocol === 'https:';
  if (!secure && !(base.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(base.hostname))) throw Error('Use an HTTPS public origin or HTTP loopback address.');
  const cookieName = name => (secure ? '__Host-' : '') + 'toi_'+name;
  const cookie = (name, value, seconds) => `${cookieName(name)}=${value}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${seconds}${secure ? '; Secure' : ''}`;
  const windows = new Map();
  const retrieving = new Set();
  function limit(key, count, period) {
    let record = windows.get(key);
    if (!record || record.end <= now()) {
      record = {n:0,end:now()+period};
      if (windows.size >= 10000) {
        for (const [k,v] of windows) if (v.end <= now()) windows.delete(k);
        if (windows.size >= 10000) throw failure(429,'Try again later.');
      }
      windows.set(key,record);
    }
    if (++record.n > count) throw failure(429,'Too many requests. Try again later.');
  }
  return createServer({maxHeaderSize:16384, requestTimeout:20_000,headersTimeout:15_000}, async (req,res) => {
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    if (secure) res.setHeader('Strict-Transport-Security','max-age=31536000');
    const json = (status,data) => {res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}); res.end(JSON.stringify(data));};
    try {
      const path = new URL(req.url,base).pathname;
      if (!path.startsWith('/api/')) {
        if (!['GET','HEAD'].includes(req.method)) throw failure(405,'Method unavailable.');
        const file = resolve(dist,'.'+(path==='/'?'/index.html':decodeURIComponent(path)));
        if (!file.startsWith(resolve(dist)+sep) || !Object.hasOwn(mime,extname(file))) throw failure(404,'File unavailable.');
        let bytes;
        try { bytes = await readFile(file); } catch { throw failure(404,'File unavailable. Run the production build first.'); }
        if (path.startsWith('/assets/')) res.setHeader('Cache-Control','public, max-age=31536000, immutable');
        res.writeHead(200,{'Content-Type':mime[extname(file)]}); res.end(req.method==='HEAD'?undefined:bytes); return;
      }
      const method = req.method;
      const payloadMethod = !['GET','HEAD'].includes(method);
      if (payloadMethod && (req.headers.origin !== base.origin || req.headers['x-toi-request'] !== '1')) throw failure(403,'Open the app on its configured origin and try again.');
      const ip = clientAddress(req.socket.remoteAddress,req.headers['x-real-ip'],trustLoopbackProxy);
      limit('all/'+ip,240,60_000);
      const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map(v=>v.trim().split('=')));
      const token = cookies[cookieName('session')];
      const me = accounts.me(token);
      if (req.headers['x-toi-account'] !== undefined && req.headers['x-toi-account'] !== me?.uid) throw failure(409,'Your signed-in UID has changed. Refresh this page.');
      if (path === '/api/me' && method==='GET') return json(200,{account:me || null});
      if (path === '/api/pull-history' && method === 'POST') {
        limit('history/'+ip, 8, 15*60_000);
        const input = await body(req, 16*1024);
        if (typeof input?.url !== 'string') throw failure(400, 'Paste your Signal Search history link.');
        if (retrieving.has(ip) || retrieving.size >= 12) throw failure(429, 'A history import is in progress. Try again shortly.');
        retrieving.add(ip);
        const stop = new AbortController();
        const cancel = () => stop.abort();
        res.once('close', cancel);
        try {
          const history = await pullHistory(input.url, { signal: stop.signal, expectedUid: me?.uid });
          if (history.uid && me && history.uid !== me.uid) throw failure(409, 'This history belongs to a different game UID.');
          if (!res.destroyed) return json(200, history);
          return;
        } finally {
          res.off('close', cancel);
          retrieving.delete(ip);
        }
      }
      if (path.startsWith('/api/showcase/') && method==='GET') {
        limit('public/'+ip,30,60_000);
        const uid = path.slice('/api/showcase/'.length);
        if (!validUid(uid)) throw failure(400,'Enter an 8- to 10-digit game UID.');
        const result = await showcase(uid);
        return json(200,{uid,agents:result.agents,ttl:result.ttl});
      }
      if (path.startsWith('/api/shared/') && method==='GET') {
        const uid = path.slice('/api/shared/'.length);
        if (!validUid(uid)) throw failure(404,'Shared inventory unavailable.');
        return json(200,accounts.inventory(uid,true));
      }
      if (method==='POST' && ['/api/claim','/api/verify','/api/login'].includes(path)) {
        limit('auth/'+ip,30,15*60_000);
        const data = await body(req,2048);
        if (!validUid(data?.uid)) throw failure(400,'Enter an 8- to 10-digit game UID.');
        limit(path+'/'+data.uid+'/'+ip,10,15*60_000);
        if (path==='/api/claim') {
          const {token:claim,code} = accounts.claim(data.uid);
          res.setHeader('Set-Cookie',cookie('claim',claim,1800));
          return json(201,{code});
        }
        const signed = path==='/api/verify' ?
          await accounts.verify(data.uid,cookies[cookieName('claim')],data.password,showcase,token) :
          await accounts.login(data.uid,data.password,token);
        res.setHeader('Set-Cookie',[cookie('session',signed,30*86400),cookie('claim','',0)]);
        return json(200,{account:accounts.me(signed)});
      }
      if (path==='/api/logout' && method==='POST') {
        accounts.logout(token); res.setHeader('Set-Cookie',cookie('session','',0)); return json(200,{ok:true});
      }
      if (!me) throw failure(401,'Sign in to access your saved inventory.');
      if (path==='/api/inventory' && method==='GET') return json(200,accounts.inventory(me.uid));
      if (path==='/api/inventory' && method==='PUT') {
        const input = await body(req,5*1024*1024);
        let inventory;
        try { inventory=normalizeInventory(input); } catch(e) {throw failure(422,String(e.message).slice(0,240));}
        accounts.save(me.uid,inventory);
        return json(200,{count:inventory.discs.length});
      }
      if (path==='/api/visibility' && method==='PATCH') {
        const payload = await body(req,512);
        accounts.visibility(me.uid,payload?.visibility);
        return json(200,{account:accounts.me(token)});
      }
      throw failure(404,'Endpoint unavailable.');
    } catch(e) {json(e.status || 500,{error:e.status ? e.message : 'The server could not complete the request.'});}
  });
}
