import test from 'node:test';
import assert from 'node:assert/strict';
import {createBenModel} from '../../src/roster/ben.mjs';
import {exampleInventory} from '../../src/optimizer/example.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';
const gear={id:1121,owner:'Ben',mindscape:'M0',refinement:'R1',w_engine_id:13112,w_engine:'Big Cylinder'};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} differs from ${b}`);
const zero=Array(8).fill(0);
test('Ben converts fully modified initial DEF and includes his level-12, 14 or 16 Ultimate',()=>{
  const m=createBenModel(gear),initial=653+624+.8*(724*1.4);
  close(m.damage(zero,{}),initial*32.864*1.025/(1+952.8/794));
  const v=m.vector({main:{stat:'DEF%',value:48},substats:[{stat:'DEF',value:15}]});
  close(m.damage(v,{})/m.damage(zero,{}),(initial+.8*(724*.48+15))/initial);
  close(createBenModel({...gear,mindscape:'M3'}).damage(zero,{})/m.damage(zero,{}),35.852/32.864);
  close(createBenModel({...gear,mindscape:'M5'}).damage(zero,{})/m.damage(zero,{}),38.84/32.864);
});
test('Ben can activate his own dodge engine buff without activating Big Cylinder',()=>{
  const m=createBenModel(gear),tusks={...gear,w_engine_id:14107,w_engine:'Tusks of Fury'};
  close(createBenModel({...tusks,refinement:'R5'}).damage(zero,{})/createBenModel(tusks).damage(zero,{}),1.36/1.18);
  close(createBenModel({...gear,refinement:'R5'}).damage(zero,{}),m.damage(zero,{}));
  close(m.damage(zero,{'Swing Jazz':4})/m.damage(zero,{}),1.15);
  assert.equal(findBuilds(exampleInventory.discs,m).damage.pieces.length,6);
});
