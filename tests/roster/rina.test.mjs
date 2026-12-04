import {test} from 'node:test';
import assert from 'node:assert/strict';
import {modelFor} from '../../src/optimizer/models.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';
import {exampleInventory} from '../../src/optimizer/example.mjs';
import {engineNames} from '../../src/roster/catalog.mjs';
const build=(cinema,engine)=>modelFor({id:1211,owner:'Rina',mindscape:'M'+cinema,w_engine_id:engine,w_engine:engineNames[engine],refinement:'R1'});
test('Rina recall applies Core F panel PEN and personal entry damage, with no other-member PEN aura',()=>{
  for(const [cinema,ratio] of [[0,6.308],[2,6.308],[3,6.882],[6,7.456]]){
    const rina=build(cinema,12004);
    const expected=(717+475)*1.2*ratio*1.025*(cinema>=2?1.15:1)*794/(794+952.8*.856);
    assert.ok(Math.abs(rina.damage(Array(8).fill(0),{})-expected)<1e-6);
  }
  assert.equal(findBuilds(exampleInventory.discs,build(2,13002)).damage.pieces.length,6);
  assert.throws(()=>build(0,14121),/unavailable/);
});
