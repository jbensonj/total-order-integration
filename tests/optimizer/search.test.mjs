import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeInventory,previewInventory,mainValue} from '../../src/optimizer/inventory.mjs';
import {exampleGear,exampleInventory,splitExampleInventory} from '../../src/optimizer/example.mjs';
import {sunbringerModel} from '../../src/optimizer/sunbringer.mjs';
import {findBuilds,describe,legalCounts} from '../../src/optimizer/search.mjs';
import {craftCosts,farmingRoutes} from '../../src/optimizer/farming.mjs';

const model=sunbringerModel(exampleGear);
const filter={four:'Monument of the Star',pairs:['Thorned Rose','Woodpecker Electro']};
const otherSet='Swing Jazz';
const ids=b=>b.pieces.map(d=>d.id);

test('Scanner.Next raw rows import in game order and discard unrelated fields',()=>{
  const raw={'序号':1,'名称':'棘刺玫瑰','槽位':1,'等级':15,'品质':'S',
    '主属性':{'生命值':2200},'副属性':[{'暴击率':'4.8%'},{'防御力':15},{'暴击伤害':'14.4%'},{'攻击力%':'6%'}],
    userComment:'private note'};
  const source={discs:[raw],privateMetadata:'discard'};
  const result=normalizeInventory(source);
  assert.deepEqual(Object.keys(result),['discs']);
  const d=result.discs[0];
  assert.equal(d.id,'scan-1');assert.equal(d.set,'Thorned Rose');
  assert.deepEqual(d.substats.map(s=>s.stat),['CRIT Rate','DEF','CRIT DMG','ATK%']);
  assert.deepEqual(normalizeInventory(result),result);
  assert.equal(JSON.stringify(result).includes('private'),false);
});

test('distinct physical copies survive import; identifier collisions and impossible rolls fail',()=>{
  const d=exampleInventory.discs[0], second={...d,id:'another',scan_index:42};
  const {discs}=normalizeInventory([d,second]);
  assert.equal(discs.length,2);assert.throws(()=>normalizeInventory([d,d]),/Repeated/);
  assert.throws(()=>normalizeInventory([d,{...second,scan_index:d.scan_index}]),/Repeated/);
  assert.throws(()=>normalizeInventory([{...d,substats:[d.substats[1],d.substats[1]]}]),/repeated/);
  assert.throws(()=>normalizeInventory([{...d,main:{stat:'HP',value:99999999}}]),/main stat/);
  assert.throws(()=>normalizeInventory([{...d,level:16}]),/level/);
  assert.throws(()=>normalizeInventory({format:'ZOD',discs:[]}),/Scanner.Next/);
});

test('same physical winner and differing winners are computed, including stable duplicate ties and pins',()=>{
  const first=findBuilds(exampleInventory.discs,model,filter);
  assert.equal(first.same,true);assert.equal(first.classic.classic,73);
  assert.ok(Math.abs(first.damage.damage-18033.223236783502)<1e-7);
  assert.deepEqual(first.kept.map(k=>k.piece.id),['3-rose-reserve']);
  const split=findBuilds(splitExampleInventory.discs,model,filter);
  assert.equal(split.same,false);
  assert.deepEqual(split.classic.pieces.filter((p,i)=>p.id!==split.damage.pieces[i].id).map(d=>d.slot),[4,5]);
  const extra={...exampleInventory.discs[0],id:'other-copy',scan_index:24};
  const pool=[extra,...exampleInventory.discs];
  assert.equal(findBuilds(pool,model,filter).damage.pieces[0].id,'1-rose');
  assert.equal(findBuilds(pool,model,filter,{1:'other-copy'}).damage.pieces[0].id,'other-copy');
});

test('all sets includes mixed builds; four plus selectable pairs always uses one whole alternative',()=>{
  const mixed=exampleInventory.discs.filter(d=>!['4-B','5-B','3-rose-reserve'].includes(d.id))
    .map((d,i)=>({...d,set:['Swing Jazz','Fanged Metal','Thunder Metal','Chaos Jazz','Polar Metal','Freedom Blues'][i]}));
  assert.ok(findBuilds(mixed,model).damage);assert.equal(findBuilds(mixed,model).classic,null);
  assert.equal(findBuilds(mixed,model,filter).damage,null);
  assert.equal(legalCounts({'Monument of the Star':4,'Thorned Rose':1,'Woodpecker Electro':1},filter),false);
  const different=exampleInventory.discs.map(d=>d.slot<3?{...d,set:otherSet}:d);
  assert.ok(findBuilds(different,model,{four:filter.four,pairs:[]}).damage);
  assert.equal(findBuilds(different,model,filter).damage,null);
});

test('solo benchmark uses actual disc level and observed engine/refinement/mindscape',()=>{
  const winner=findBuilds(exampleInventory.discs,model).damage;
  const modified=winner.pieces.map((d,i)=>i===2?{...d,level:0,main:{stat:'DEF',value:mainValue(3,'DEF',0)},substats:d.substats.slice(0,3).map(s=>({...s,value:s.value/s.rolls,rolls:1}))}:d);
  const low=findBuilds(modified,model);
  assert.ok(low.damage.damage<winner.damage);assert.equal(low.classic,null);
  const m1=sunbringerModel({...exampleGear,mindscape:'M1'}),r2=sunbringerModel({...exampleGear,refinement:'R2'});
  assert.ok(Math.abs(describe(winner.pieces,m1).damage/winner.damage - 1.35/1.2)<1e-10);
  assert.ok(describe(winner.pieces,r2).damage>winner.damage);
  const other=sunbringerModel({...exampleGear,w_engine:'Catty Luck'});
  assert.equal(describe(winner.pieces,other).classic,null);
  assert.throws(()=>sunbringerModel({...exampleGear,w_engine:'Unknown'}),/unavailable/);
  assert.throws(()=>sunbringerModel({...exampleGear,refinement:''}),/refinement/);
});

test('five exhaustive conditional farming estimates match the independent review, including the restored set',()=>{
  const wins=findBuilds(exampleInventory.discs,model,filter);
  const [three,four]=farmingRoutes(exampleInventory.discs,model,filter,wins,'classic');
  assert.deepEqual(craftCosts.map(r=>[r.copies,r.calibrators,r.cores]),[[3,0,0],[6,0,0],[6,1,0],[6,1,1],[6,1,2]]);
  assert.deepEqual(three.map(r=>r.odds.map(n=>Math.round(n*1000)/10)),[[8.5,11.7],[25.3,34.8],[62.4,67.3],[92.1,94.6],[100,100]]);
  assert.equal(three[0].slot,null);assert.equal(three[1].slot,1);
  assert.equal(three[1].reserve,'3-rose-reserve');assert.equal(three[4].locks.length,2);
  assert.ok(four[4].odds[1]>=three[4].odds[1]);
  const damage=farmingRoutes(exampleInventory.discs,model,filter,wins,'damage')[0];
  assert.equal(damage[1].reserve,'3-rose-reserve');assert.equal(Math.round(damage[1].odds[0]*1000),293);
  const without=exampleInventory.discs.filter(d=>d.id!=='3-rose-reserve');
  const rechecked=farmingRoutes(without,model,filter,findBuilds(without,model,filter),'classic')[0];
  assert.ok(rechecked[1].odds[0]<three[1].odds[0]);
});
test('brute-force oracle agrees on both objectives for synthetic duplicate, unrestricted and set-filtered pools',()=>{
  const extra=splitExampleInventory.discs.map((d,i)=>({...d,id:'variant-'+i,scan_index:20+i,
    set:i%2?'Woodpecker Electro':'Swing Jazz'}));
  const pool=[...splitExampleInventory.discs,...extra],groups=[1,2,3,4,5,6].map(s=>pool.filter(d=>d.slot===s));
  for(const f of [{},filter,{four:otherSet,pairs:[]}]){
    let classic=-Infinity,damage=-Infinity;
    function walk(pieces){
      if(pieces.length<6){for(const p of groups[pieces.length]) walk([...pieces,p]);return;}
      const row=describe(pieces,model);
      if(!legalCounts(row.counts,f)) return;
      if(row.classic!=null) classic=Math.max(classic,row.classic);
      damage=Math.max(damage,row.damage);
    }
    walk([]);
    const result=findBuilds(pool,model,f);
    assert.ok(Math.abs(result.damage.damage-damage)<1e-7);
    assert.equal(result.classic?.classic??-Infinity,classic);
    assert.equal(new Set(ids(result.damage)).size,6);
  }
});

test('partial imports preserve scan position and require explicit recovery of individually invalid rows',()=>{
  const [first,second,third]=exampleInventory.discs;
  const bad={...second,main:{...second.main,value:99999}};
  const data={discs:[first,bad,{...third,id:undefined,scan_index:undefined}]};
  assert.throws(()=>normalizeInventory(data),/Disc 2/);
  const preview=previewInventory(data);
  assert.deepEqual(preview.inventory.discs.map(d=>d.id),[first.id,'scan-3']);
  assert.equal(preview.rejected[0].row,2);
  assert.throws(()=>previewInventory([bad]),/Disc 1/);
  assert.throws(()=>previewInventory([first,first]),/Repeated/);
  assert.throws(()=>previewInventory({...data,record_count:12}),/record count/);
  assert.deepEqual(normalizeInventory(preview.inventory),preview.inventory);
});
test('a capped Sunbringer damage tie prefers the closer CRIT build before Classic or scan order',()=>{
  const model={vector:d=>[d.testRate],damage:()=>100,
    classic:v=>v[0],critGap:v=>Math.abs(200-v[0])};
  const discs=Array.from({length:6},(_,i)=>({id:'base-'+i,slot:i+1,scan_index:i+1,
    set:'Example',substats:[],testRate:i===0?210:0}));
  discs.push({...discs[0],id:'closer',scan_index:7,testRate:202});
  const builds=findBuilds(discs,model);
  assert.equal(builds.damage.pieces[0].id,'closer');
  assert.equal(builds.classic.pieces[0].id,'base-0');
});
