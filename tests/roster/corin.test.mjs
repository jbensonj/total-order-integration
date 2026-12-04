import test from 'node:test';
import assert from 'node:assert/strict';
import {createCorinModel} from '../../src/roster/corin.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';
import {exampleInventory} from '../../src/optimizer/example.mjs';

const gear={id:1061,owner:'Corin',mindscape:'M0',w_engine_id:13106,w_engine:'Housekeeper',refinement:'R1'};
const zero=Array(8).fill(0);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} differs from ${b}`);
test('Corin uses the released skill coefficient, account Mindscape, base ATK and real engine',()=>{
  const m=createCorinModel(gear),base=(807+624)*1.25;
  // Independent hand calculation for a front hit without discs, using the average of a crit and non-crit.
  const normal=base*1.645/(1+952.8/794);
  close(m.damage(zero,{}),.95*normal+.05*normal*1.788);
  for(const [mindscape,multiplier] of [['M2',1.645],['M3',1.795],['M5',1.945],['M6',1.945]])
    close(createCorinModel({...gear,mindscape}).damage(zero,{}),m.damage(zero,{})*multiplier/1.645);
  const r5=createCorinModel({...gear,refinement:'R5'});
  close(r5.damage(zero,{}),m.damage(zero,{}));
  const steel={...gear,w_engine_id:14102,w_engine:'Steel Cushion'};
  close(createCorinModel({...steel,refinement:'R5'}).damage(zero,{})/createCorinModel(steel).damage(zero,{}),1.4/1.2);
});
test('Corin selects six real discs and evaluates attack class, threshold, entry and inactive effects',()=>{
  const m=createCorinModel(gear),baseline=m.damage(zero,{});
  close(m.damage(zero,{"Dawn's Bloom":4})/baseline,1.35);
  close(m.damage(zero,{'Polar Metal':4})/baseline,1.20);
  close(m.damage(zero,{'Hormone Punk':4})/baseline,1.35/1.25*1.25);
  close(m.damage(zero,{'Fanged Metal':4})/baseline,1.1);
  const result=findBuilds(exampleInventory.discs,m);
  assert.equal(result.damage.pieces.length,6);assert.equal(result.classic,null);
  assert.throws(()=>createCorinModel({...gear,refinement:'R0'}),/refinement/);
  assert.throws(()=>createCorinModel({...gear,w_engine_id:14104,w_engine:'The Brimstone'}),/unavailable/);
});
