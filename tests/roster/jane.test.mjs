import test from 'node:test';
import assert from 'node:assert/strict';
import {createJaneModel} from '../../src/roster/jane.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';
import {exampleInventory} from '../../src/optimizer/example.mjs';
const gear={id:1261,owner:'Jane',mindscape:'M0',refinement:'R1',w_engine_id:14126,w_engine:'Sharpened Stinger'};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} differs from ${b}`);
const v=[0,0,0,0,0];
test('Jane Assault independently verifies Passion, custom anomaly CRIT, engine stacks and mindscape',()=>{
  const m=createJaneModel(gear),ap=114+90,atk=880+713+2*(ap-120);
  const beforeCrit=atk*7.13*(2*ap/100)*1.36/(1+952.8/794);
  const rate=(40+.16*ap)/100;
  close(m.damage(v,{}),(1-rate)*beforeCrit+rate*beforeCrit*1.5);
  const m2=createJaneModel({...gear,mindscape:'M2'}),expected=atk*7.13*2*ap/100*(1+.36+.204)/(1+.85*952.8/794);
  close(m2.damage(v,{}),expected*(1+rate));
  close(createJaneModel({...gear,refinement:'R5'}).damage(v,{})/m.damage(v,{}),1.72/1.36);
  close(createJaneModel({...gear,mindscape:'M6'}).damage(v,{}),m2.damage(v,{}));
});
test('Jane values actual AP and PEN; normal CRIT and buildup speed do not replace her Assault CRIT formula',()=>{
  const m=createJaneModel(gear),disc=stat=>({main:{stat,value:30},substats:[]});
  assert.deepEqual(m.vector(disc('CRIT Rate')),v);assert.deepEqual(m.vector(disc('Anomaly Mastery')),v);
  const raised=m.vector(disc('Anomaly Proficiency'));
  assert.ok(m.damage(raised,{})>m.damage(v,{}));
  close(m.damage(v,{'Fanged Metal':4}),m.damage(v,{'Fanged Metal':2}));
  assert.ok(m.damage(v,{'Feathered Fate':4})>m.damage(v,{'Feathered Fate':2}));
  const result=findBuilds(exampleInventory.discs,m);
  assert.equal(result.damage.pieces.length,6);assert.equal(result.classic,null);
  assert.throws(()=>createJaneModel({...gear,w_engine_id:1}),/recognized/);
});
