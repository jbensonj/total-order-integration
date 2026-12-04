import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { failure, validUid } from './enka.mjs';

const derive = promisify(scrypt);
const digest = value => createHash('sha256').update(value).digest('hex');
const random = () => randomBytes(32).toString('base64url');
const lifetime = 30*24*60*60*1000;
export function accounts(path, now = Date.now) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS accounts(uid TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL,
      visibility TEXT NOT NULL DEFAULT 'private' CHECK(visibility IN ('private','public')), inventory TEXT);
    CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES accounts(uid), expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS claims(id TEXT PRIMARY KEY, uid TEXT NOT NULL, code TEXT NOT NULL, expires INTEGER NOT NULL);`);
  const sql = statement => db.prepare(statement);
  let hashing = 0;
  async function key(password, salt) {
    if (typeof password !== 'string' || password.length < 12 || password.length > 128) throw failure(400, 'Use a passphrase of 12 to 128 characters.');
    if (hashing >= 2) throw failure(503, 'Sign-in is busy. Try again shortly.');
    hashing++;
    try { return await derive(password, salt, 32, {N:131072,r:8,p:1,maxmem:192*1024*1024}); }
    finally { hashing--; }
  }
  function session(uid, previous) {
    if (previous) sql('DELETE FROM sessions WHERE id=?').run(digest(previous));
    const token = random();
    sql('DELETE FROM sessions WHERE expires <= ?').run(now());
    sql('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),uid,now()+lifetime);
    return token;
  }
  const me = token => token ? sql('SELECT a.uid,a.visibility FROM accounts a JOIN sessions s ON a.uid=s.uid WHERE s.id=? AND s.expires>?').get(digest(token),now()) : null;
  return {
    me,
    close:()=>db.close(),
    claim(uid) {
      if (!validUid(uid)) throw failure(400,'Enter an 8- to 10-digit game UID.');
      const token = random(), code = 'TOI-'+randomBytes(10).toString('hex').toUpperCase();
      sql('DELETE FROM claims WHERE expires<=?').run(now());
      sql('INSERT INTO claims VALUES(?,?,?,?)').run(digest(token),uid,code,now()+30*60_000);
      return {token, code};
    },
    async verify(uid, token, password, provider, previous) {
      const get = () => sql('SELECT code FROM claims WHERE id=? AND uid=? AND expires>?').get(digest(token || ''),uid,now());
      if (!validUid(uid) || !get()) throw failure(400,'Request a fresh signature code in this browser.');
      const {signature, ttl} = await provider(uid);
      const claim = get();
      if (!claim || !signature.split(/[^A-Za-z0-9-]+/).includes(claim.code)) {
        throw failure(409,`The code is not visible yet. Check the signature and retry after the showcase refreshes (up to ${ttl} seconds).`);
      }
      const salt = random();
      const hash = await key(password, salt);
      db.exec('BEGIN IMMEDIATE');
      try {
        if (!get() || sql('SELECT 1 FROM accounts WHERE uid=?').get(uid)) throw failure(409,'This claim has already been used or the UID already has an account. Try signing in.');
        sql('INSERT INTO accounts(uid,salt,hash) VALUES(?,?,?)').run(uid,salt,hash.toString('hex'));
        sql('DELETE FROM claims WHERE uid=?').run(uid);
        const result = session(uid,previous);
        db.exec('COMMIT');
        return result;
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    async login(uid, password, previous) {
      if (!validUid(uid)) throw failure(400,'Enter an 8- to 10-digit game UID.');
      const account = sql('SELECT salt,hash FROM accounts WHERE uid=?').get(uid);
      const actual = await key(password,account?.salt ?? 'unregistered-account');
      if (!timingSafeEqual(actual, Buffer.from(account?.hash ?? '00'.repeat(32),'hex')) || !account) throw failure(401,'The UID or passphrase is incorrect.');
      return session(uid,previous);
    },
    logout:token => sql('DELETE FROM sessions WHERE id=?').run(digest(token || '')),
    inventory(uid, publicOnly=false) {
      const row = sql("SELECT inventory FROM accounts WHERE uid=? AND (?=0 OR visibility='public')").get(uid,Number(publicOnly));
      if (!row) throw failure(404,'Shared inventory unavailable.');
      return row.inventory ? JSON.parse(row.inventory) : {discs:[]};
    },
    save:(uid,inventory) => sql('UPDATE accounts SET inventory=? WHERE uid=?').run(JSON.stringify(inventory),uid),
    visibility(uid,visibility) {
      if (!['private','public'].includes(visibility)) throw failure(400,'Choose private or public.');
      sql('UPDATE accounts SET visibility=? WHERE uid=?').run(visibility,uid);
    },
  };
}
