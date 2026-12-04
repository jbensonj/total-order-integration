import {performance} from 'node:perf_hooks';
import {exampleGear,exampleInventory} from '../../src/optimizer/example.mjs';
import {catalog,mainStats,mainValue,normalizeInventory,subStats} from '../../src/optimizer/inventory.mjs';
import rules from '../../src/optimizer/catalog.mjs';
import {sunbringerModel} from '../../src/optimizer/sunbringer.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';
import {farmingRoutes} from '../../src/optimizer/farming.mjs';

// Deterministic synthetic warehouse. No filesystem or network inputs.
let seed=4217;
function choose(max) {
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return Math.floor(seed/4294967296*max);
}
const discs=[...exampleInventory.discs];
while(discs.length<236){
  const slot=choose(6)+1, mains=mainStats(slot),main=mains[choose(mains.length)];
  const set=choose(3)?catalog[choose(catalog.length)]:['Monument of the Star','Thorned Rose','Woodpecker Electro'][choose(3)];
  const level=choose(5)===0?3*choose(5):15, available=subStats.filter(s=>s!==main);
  const n=Math.min(4,3+Math.floor(level/3)),hits=3+Math.floor(level/3),substats=[];
  for(let i=0;i<n;i++) substats.push({stat:available.splice(choose(available.length),1)[0],rolls:1});
  for(let j=n;j<hits;j++) substats[choose(n)].rolls++;
  for(const s of substats) s.value=rules.sub.S[s.stat]*s.rolls;
  discs.push({id:'generated-'+discs.length,scan_index:discs.length+1,slot,set,rarity:'S',level,main:{stat:main,value:mainValue(slot,main,level)},substats});
}
const valid=normalizeInventory(discs).discs,model=sunbringerModel(exampleGear);
const measured=(label,fn)=>{
  const start=performance.now(),result=fn();
  console.log(label+' · '+Math.round(performance.now()-start)+' ms');
  return result;
};
console.log('Synthetic discs · '+valid.length);
const result=measured('All-set builds',()=>findBuilds(valid,model));
for(const goal of ['classic','damage'])
  measured('All-set '+goal+' farming',()=>farmingRoutes(valid,model,{},result,goal));
