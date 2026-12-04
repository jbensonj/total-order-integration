import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {accounts} from '../server/accounts.mjs';
import {clientAddress, makeServer} from '../server/app.mjs';
import {parseShowcase,showcaseProvider} from '../server/enka.mjs';
import {exampleInventory} from '../src/optimizer/example.mjs';

const first='99990001', second='99990002', pass='my example passphrase';
test('forwarded client addresses require an explicitly trusted loopback reverse proxy',()=>{
  assert.equal(clientAddress('127.0.0.1','192.0.2.1',false),'127.0.0.1');
  assert.equal(clientAddress('192.0.2.2','192.0.2.1',true),'192.0.2.2');
  assert.equal(clientAddress('::1','2001:db8::1',true),'2001:db8::1');
  assert.equal(clientAddress('::1','injected, 192.0.2.1',true),'::1');
});
test('showcase discards hidden agents and never fills in missing gear',()=>{
  const data=parseShowcase({uid:first,ttl:25,PlayerInfo:{SocialDetail:{Desc:'signature'},ShowcaseDetail:{AvatarList:[
    {Id:1601,TalentLevel:0,Weapon:{Id:14160,UpgradeLevel:1}},
    {Id:1021,IsHidden:true},{Id:1011}]}}},first);
  assert.deepEqual(data.agents[0],{id:1601,owner:'Sunbringer',mindscape:'M0',w_engine_id:14160,w_engine:'Dragonfire Mirage',refinement:'R1'});
  assert.equal(data.agents.length,2); assert.equal(data.agents[1].refinement,null);
  assert.deepEqual(parseShowcase({uid:first,ttl:10,PlayerInfo:{SocialDetail:{Desc:'code'}}},first),
    {uid:first,ttl:10,agents:[],signature:'code'});
  assert.throws(()=>parseShowcase({uid:second,ttl:30},first));
});
test('provider coalesces lookups, expires cache and honors upstream backoff',async()=>{
  let count=0,time=0;
  const provider=showcaseProvider(async()=>{
    count++;
    if(count>1)return new Response(null,{status:429,headers:{'retry-after':'10'}});
    return Response.json({uid:first,ttl:5,PlayerInfo:{ShowcaseDetail:{AvatarList:[]}}});
  },()=>time);
  await Promise.all([provider(first),provider(first)]); await provider(first);assert.equal(count,1);
  time=5001; await assert.rejects(provider(first),{status:429}); await assert.rejects(provider(second),{status:429});assert.equal(count,2);
});
test('returning login survives server restart and removing signature, challenges expire',async()=>{
  let time=10000;
  const temp=mkdtempSync(resolve(tmpdir(),'toi-store-')); const path=resolve(temp,'store.sqlite');
  let store=accounts(path,()=>time);
  try{
    const initial=store.claim(first);time+=31*60000;
    await assert.rejects(store.verify(first,initial.token,pass,async()=>({signature:initial.code,ttl:15})),{status:400});
    const claim=store.claim(first);
    const token=await store.verify(first,claim.token,pass,async()=>({signature:claim.code,ttl:15}));
    store.close();store=accounts(path,()=>time);
    assert.equal(store.me(token).uid,first);
    await assert.rejects(store.login(first,'incorrect passphrase'),{status:401});
    const newToken=await store.login(first,pass,token); assert.equal(store.me(newToken).uid,first);assert.ok(!store.me(token));
    time+=31*86400000;assert.ok(!store.me(newToken));
  }finally{store.close();rmSync(temp,{recursive:true,force:true});}
});
test('HTTP claims bind browser and signature, private inventories stay isolated, shares revoke',async t=>{
  const store=accounts(':memory:');
  const signatures=new Map();
  const showcase=async uid=>({uid,signature:signatures.get(uid)||'',agents:[],ttl:10});
  const origin='http://127.0.0.1:8718';
  const server=makeServer({accounts:store,showcase,origin,dist:resolve('dist')});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(async()=>{await new Promise(r=>server.close(r));store.close();});
  const base='http://127.0.0.1:'+server.address().port+'/api/';
  function call(path,method='GET',payload,cookie='',override={}){
    return fetch(base+path,{method,headers:{Origin:origin,'X-TOI-Request':'1','Content-Type':'application/json',Cookie:cookie,...override},body:payload===undefined?undefined:JSON.stringify(payload)});
  }
  const form={uid:first,password:pass};
  assert.equal((await call('claim','POST',form,'',{Origin:'https://unrelated.example'})).status,403);
  const initial=await call('claim','POST',form);
  const cookie=initial.headers.getSetCookie()[0].split(';')[0],{code}=await initial.json();
  assert.equal((await call('verify','POST',form)).status,400);
  assert.equal((await call('verify','POST',form,cookie)).status,409);signatures.set(first,code);
  const publicGear=await (await call('showcase/'+first)).json();assert.equal(publicGear.signature,undefined);assert.ok(!JSON.stringify(publicGear).includes(code));
  const verified=await call('verify','POST',form,cookie);assert.equal(verified.status,200);const session=verified.headers.getSetCookie()[0].split(';')[0];
  assert.match(verified.headers.getSetCookie()[0],/HttpOnly/);assert.equal((await verified.json()).account.visibility,'private');
  assert.equal((await call('verify','POST',form,cookie)).status,400);
  const uploaded=structuredClone(exampleInventory);uploaded.secret='omit';uploaded.discs[0].secret='omit';
  assert.equal((await call('inventory','PUT',uploaded,session)).status,200);
  const other=store.claim(second), otherToken=await store.verify(second,other.token,pass,async()=>({signature:other.code,ttl:10}));
  assert.equal((await call('inventory')).status,401);
  assert.deepEqual(await (await call('inventory','GET',undefined,'toi_session='+otherToken)).json(),{discs:[]});
  assert.equal((await call('shared/'+first)).status,404);
  assert.equal((await call('inventory','PUT',{discs:[{}]},session)).status,422);
  await call('visibility','PATCH',{visibility:'public'},session);
  const shared=await (await call('shared/'+first)).json();
  assert.equal(shared.discs.length,exampleInventory.discs.length);assert.ok(!JSON.stringify(shared).includes('omit'));
  await call('visibility','PATCH',{visibility:'private'},session);assert.equal((await call('shared/'+first)).status,404);
  await call('logout','POST',{},session);assert.deepEqual(await (await call('me','GET',undefined,session)).json(),{account:null});
});
