import {resolve} from 'node:path';
import {accounts} from '../server/accounts.mjs';
import {makeServer} from '../server/app.mjs';
import {exampleGear} from '../src/optimizer/example.mjs';
// Browser fixtures are injected into this test-only server; production always uses Enka.
const signatures=new Map();
const fixture=async uid=>({uid,agents:[exampleGear],ttl:10,signature:signatures.get(uid) || ''});
const store=accounts(':memory:');
const testAccounts={...store,claim(uid){
  const claim=store.claim(uid);
  // Simulate a player updating a fictional in-game signature before the next lookup.
  signatures.set(uid,claim.code);
  return claim;
}};
makeServer({accounts:testAccounts,showcase:fixture,origin:'http://127.0.0.1:8721',dist:resolve('dist')}).listen(8721,'127.0.0.1');
