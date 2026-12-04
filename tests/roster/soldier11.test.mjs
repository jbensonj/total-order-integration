import {test} from 'node:test';
import assert from 'node:assert/strict';
import {modelFor} from '../../src/optimizer/models.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';
import {exampleInventory} from '../../src/optimizer/example.mjs';
import {engineNames} from '../../src/roster/index.mjs';

const soldier=(cinema=0,engine=14104,phase=1)=>modelFor({id:1041,owner:'Soldier 11',mindscape:'M'+cinema,
  w_engine:engineNames[engine],w_engine_id:engine,refinement:'R'+phase});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
// Independent released skill table for Bellowing Flame, levels 12 / 14 / 16.
// https://zzz.gachabase.net/agents/1041/soldier-11/release
// https://raw.githubusercontent.com/frzyc/genshin-optimizer/master/libs/zzz/stats/Data/Characters/Soldier11.json
test('Soldier 11 opening Ultimate uses max skill, actual gear and only eligible self buffs',()=>{
  const empty=Array(9).fill(0);
  const base=(888+684)*1.30*(1+.194*.50)*794/(794+952.8);
  for(const [cinema,ratio] of [[0,42.062],[2,42.062],[3,45.886],[5,49.71],[6,49.71]]){
    const model=soldier(cinema);
    close(model.damage(empty,{}),base*ratio);
    close(model.damage(empty,{'Inferno Metal':4,'Chaos Jazz':2}),base*ratio*1.10);
    close(model.damage(empty,{'Inferno Metal':2,'Chaos Jazz':4}),base*ratio*1.25);
    close(soldier(cinema,14104,5).damage(empty,{}),base*ratio);
  }
  assert.notEqual(soldier(0,13004).damage(empty,{}),soldier().damage(empty,{}));
});
test('Soldier 11 full-inventory search selects a Fire main over a Defense main',()=>{
  const filter=exampleInventory.discs.filter((d,i,rows)=>rows.findIndex(x=>x.slot===d.slot)===i);
  const original=filter.find(d=>d.slot===5);
  const alternative={...original,id:'alternative-five',scan_index:900,main:{stat:'DEF%',value:48}};
  const results=findBuilds([...filter,alternative],soldier());
  assert.equal(results.damage.pieces[4].id,original.id);assert.equal(results.classic,null);
});
