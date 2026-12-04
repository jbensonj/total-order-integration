import test from 'node:test';
import assert from 'node:assert/strict';
import {createNicoleModel} from '../../src/roster/nicole.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';
import {exampleInventory} from '../../src/optimizer/example.mjs';
const gear={id:1031,owner:'Nicole',mindscape:'M0',refinement:'R1',w_engine_id:13103,w_engine:'The Vault'};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} differs from ${b}`);
const zero=Array(8).fill(0);
test('Nicole calculates one EX charge hit, with her own pre-applied defense reduction',()=>{
  const model=createNicoleModel(gear);
  const ordinary=(649+624)*4.306/(1+(.6*952.8)/794);
  close(model.damage(zero,{}),.95*ordinary+.05*ordinary*1.5);
  close(createNicoleModel({...gear,mindscape:'M1'}).damage(zero,{})/model.damage(zero,{}),1.16);
  close(createNicoleModel({...gear,mindscape:'M6'}).damage(zero,{})/model.damage(zero,{}),1.16*5.09/4.306);
  close(createNicoleModel({...gear,refinement:'R5'}).damage(zero,{}),model.damage(zero,{}));
});
test('Nicole applies personal on-cast and engine effects and finds six physical discs',()=>{
  const m=createNicoleModel(gear),base=m.damage(zero,{});
  close(m.damage(zero,{'Moonlight Lullaby':4})/base,1.18);
  close(m.damage(zero,{'Chaotic Metal':2})/base,1.1);
  const k={...gear,w_engine:'Kaboom the Cannon',w_engine_id:13115};
  close(createNicoleModel({...k,refinement:'R5'}).damage(zero,{})/createNicoleModel(k).damage(zero,{}),1.04/1.025);
  assert.equal(findBuilds(exampleInventory.discs,m).damage.pieces.length,6);
});
