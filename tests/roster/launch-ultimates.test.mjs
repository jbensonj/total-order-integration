import {test} from 'node:test';
import assert from 'node:assert/strict';
import {agentNames,engineNames} from '../../src/roster/catalog.mjs';
import {modelFor} from '../../src/optimizer/models.mjs';
import {exampleInventory} from '../../src/optimizer/example.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';

// Level 12/14/16 skill-table ratios and independently tabulated max-level panel
// values. Each fixture is the first Ultimate, neutral resistance, zero discs.
const cases=[
  {id:1101,engine:14110,atk:735+684,crit:5,motions:[30.976,33.792,36.608]},
  {id:1111,engine:13111,atk:791+624,crit:19.4,motions:[36.336,39.640,42.944]},
  {id:1141,engine:14114,atk:728+684,crit:5,motions:[33.892,36.974,40.056]},
  {id:1251,engine:14125,atk:758+713,crit:5,motions:[33.416,36.454,39.492]},
  {id:1271,engine:13127,atk:(643+624)*1.25,crit:5,motions:[40.494,44.176,47.858]},
];
for(const row of cases){
  test(agentNames[row.id]+' solo Ultimate matches its own released skill table and kit',()=>{
    for(const cinema of [0,3,4,5,6]){
      const model=modelFor({id:row.id,owner:agentNames[row.id],mindscape:'M'+cinema,
        w_engine_id:row.engine,w_engine:engineNames[row.engine],refinement:'R1'});
      const finalCrit=row.crit + (row.id===1111 && cinema>=4?10:0);
      const expected=row.atk*row.motions[cinema>=5?2:cinema>=3?1:0]*
        (1+finalCrit*.5/100)*(row.id===1111?1.24:1)*794/(794+952.8);
      assert.ok(Math.abs(model.damage(Array(9).fill(0),{})-expected)<1e-6);
      if(cinema===0)assert.equal(findBuilds(exampleInventory.discs,model).damage.pieces.length,6);
    }
  });
}
