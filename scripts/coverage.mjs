import {readFileSync,writeFileSync} from 'node:fs';
import {agentNames,engineNames,releasedAgents} from '../src/roster/index.mjs';
import {modelFor} from '../src/optimizer/models.mjs';

const output=new URL('../COVERAGE.md',import.meta.url);
function availableGear(id,owner) {
  const classic=new Set(),damage=new Set();
  for(const [key,w_engine] of Object.entries(engineNames)){
    const w_engine_id=Number(key);
    for(let m=0;m<=6 && !(classic.has(key)&&damage.has(key));m++){
      for(let r=1;r<=5;r++){
        try{
          const model=modelFor({id,owner,w_engine_id,w_engine,mindscape:'M'+m,refinement:'R'+r});
          if(typeof model.classic==='function')classic.add(key);
          if(typeof model.damage==='function')damage.add(key);
        }catch(error){
          // Equipment outside an audited domain is a normal result.
          if(error?.constructor!==Error && !(error instanceof RangeError))throw error;
        }
      }
    }
  }
  return {classic,damage};
}
const rows=releasedAgents.map(({id})=>({name:agentNames[id],...availableGear(id,agentNames[id])}));
const total=rows.length,classic=rows.filter(r=>r.classic.size).length,damage=rows.filter(r=>r.damage.size).length;
const cell=set=>set.size?String(set.size):'—';
const lines=['# Released-agent coverage','',
  `The catalog contains ${total} released agents. ${classic} have an estimated Classic model, ${damage} have a solo damage benchmark, and ${rows.filter(r=>r.classic.size&&r.damage.size).length} have both for at least one equipment configuration per objective.`,'',
  'Each number below counts distinct W-Engines with an available rule for at least one Mindscape and refinement. A dash marks an open objective. Classic estimates also require a supported six-disc combination. Some off-specialty W-Engines qualify because only their panel stats apply. Each solo benchmark specifies the move, target, buffs and triggers used. This matrix describes rule availability. The evidence and regression tests document the checked configurations.','',
  '| Agent | W-Engines with estimated Classic | W-Engines with a solo benchmark |','| --- | ---: | ---: |',
  ...rows.map(r=>`| ${r.name} | ${cell(r.classic)} | ${cell(r.damage)} |`),'',
  'Regenerate with `npm run coverage -- --write`. Verify the recorded matrix with `npm run coverage -- --check`.',''];
const content=lines.join('\n');
if(process.argv.includes('--write'))writeFileSync(output,content);
else if(process.argv.includes('--check')){
  if(readFileSync(output,'utf8').replaceAll('\r\n','\n')!==content)throw Error('Regenerate COVERAGE.md after a roster or gear change.');
  console.log(lines[2]);
}else console.log(content);
