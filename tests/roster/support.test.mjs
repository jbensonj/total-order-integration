import {test} from 'node:test';
import assert from 'node:assert/strict';
import {agentNames,engineNames} from '../../src/roster/catalog.mjs';
import {modelFor} from '../../src/optimizer/models.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';
import {exampleInventory} from '../../src/optimizer/example.mjs';

const model=(id,m,w,r)=>modelFor({id,owner:agentNames[id],mindscape:'M'+m,w_engine_id:w,w_engine:engineNames[w],refinement:'R'+r});
const defense=794/(794+952.8);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} differs from ${b}`);
test('Lucy applies Cheer On and its cap, Mindscape skill level, and her own Ultimate-triggered engine buff',()=>{
  const zeros=Array(9).fill(0),atk=658+475;
  close(model(1151,0,12006,1).damage(zeros,{}),34.379*atk*1.08*1.025*defense);
  close(model(1151,2,12006,5).damage(zeros,{}),34.379*(atk*1.12+atk*.226+88)*1.025*defense);
  const rolls=[3000,...zeros.slice(1)];
  close(model(1151,4,12006,5).damage(rolls,{'Moonlight Lullaby':4}),
    37.505*((atk+3000)*1.12+600)*1.03*1.18*defense);
  assert.equal(findBuilds(exampleInventory.discs,model(1151,0,12004,1)).damage.pieces.length,6);
});
test('Soukaku consumes her own Vortex and distinguishes a Basic after the Ultimate from Ultimate damage',()=>{
  const zeros=Array(9).fill(0),base=(665+624)*1.25;
  // Max Core F gives 40% panel ATK, Masked adds 15 CRIT. Her signature
  // supplies Ice DMG with no EX stacks. M4 reduces Ice RES after the flag.
  close(model(1131,0,13113,1).damage(zeros,{}),1.536*base*1.4*1.10*1.15*defense);
  close(model(1131,6,13113,5).damage(zeros,{'Puffer Electro':4,'Polar Metal':2}),
    1.816*(base*1.15+base*.4)*1.10*1.79*1.10*794/(794+952.8*.92));
  assert.equal(findBuilds(exampleInventory.discs,model(1131,0,13113,2)).damage.pieces.length,6);
});
