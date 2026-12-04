import test from 'node:test';
import assert from 'node:assert/strict';
import {createCaesarModel} from '../../src/roster/caesar.mjs';
import {agentStats,engineStats} from '../../src/roster/max-stats.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';
import {exampleInventory} from '../../src/optimizer/example.mjs';
const gear={id:1071,owner:'Caesar',mindscape:'M0',refinement:'R1',w_engine_id:14107,w_engine:'Tusks of Fury'};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} differs from ${b}`);
const zero=Array(8).fill(0);
test('Caesar adds shield ATK, self-triggered engine damage and Mindscape resistance debuffs',()=>{
  const m=createCaesarModel(gear),base=agentStats[1071][2]+engineStats[14107][2];
  const avgCrit=1+.05*.5;
  close(m.damage(zero,{}),(base+1000)*40.253*1.18*avgCrit/(1+952.8/794));
  close(createCaesarModel({...gear,mindscape:'M1'}).damage(zero,{})/m.damage(zero,{}),1.15);
  close(createCaesarModel({...gear,mindscape:'M2'}).damage(zero,{})/m.damage(zero,{}),1.15*(base+1500)/(base+1000));
  close(createCaesarModel({...gear,refinement:'R5'}).damage(zero,{})/m.damage(zero,{}),1.36/1.18);
});
test('Caesar keeps her shield flat ATK outside ordinary percent modifiers',()=>{
  const k={...gear,w_engine_id:13010,w_engine:'Bunny Band'},base=agentStats[1071][2]+engineStats[13010][2];
  close(createCaesarModel({...k,refinement:'R5'}).damage(zero,{})/createCaesarModel(k).damage(zero,{}),
    (1.16*base+1000)/(1.1*base+1000));
  assert.equal(findBuilds(exampleInventory.discs,createCaesarModel(k)).damage.pieces.length,6);
});
