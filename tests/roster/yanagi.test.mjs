import test from 'node:test';
import assert from 'node:assert/strict';
import {createYanagiModel} from '../../src/roster/yanagi.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';
import {exampleInventory} from '../../src/optimizer/example.mjs';
const gear={id:1221,owner:'Yanagi',mindscape:'M0',refinement:'R1',w_engine_id:14122,w_engine:'Timeweaver'};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} differs from ${b}`);
const zero=Array(5).fill(0);
test('Yanagi refreshes Shock with both stances, Timeweaver, Clarity and Exposed',()=>{
  const m=createYanagiModel(gear),atk=(872+713)*1.3;
  const normal=atk*2*(114+75)/100*1.25*1.10;
  close(m.damage(zero,{}),normal/(1+.9*952.8/794));
  close(createYanagiModel({...gear,refinement:'R5'}).damage(zero,{})/m.damage(zero,{}),(114+115)/(114+75));
  close(createYanagiModel({...gear,mindscape:'M4'}).damage(zero,{}),normal*(189+80)/189/(1+.74*952.8/794));
});
test('Yanagi scores personal Shock tick modifiers and finds owned complete gear',()=>{
  const m=createYanagiModel(gear),baseline=m.damage(zero,{});
  close(m.damage(zero,{'Thunder Metal':4})/baseline,1.28*1.2/1.1);
  close(m.damage(zero,{'Freedom Blues':2})/baseline,(189+30)/189);
  assert.equal(findBuilds(exampleInventory.discs,m).damage.pieces.length,6);
});
