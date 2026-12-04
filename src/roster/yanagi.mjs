import {agentStats,engineStats} from './max-stats.mjs';
import {engineNames} from './catalog.mjs';

const sets=['Astral Voice','Hormone Punk','Freedom Blues','Chaos Jazz','Feathered Fate','Thunder Metal','Thorned Rose','Puffer Electro'];
const dimensions=['ATK','Anomaly Proficiency','Electric DMG','PEN Ratio','PEN'];
export function createYanagiModel(gear) {
  const engineId=Number(gear.w_engine_id||Object.keys(engineNames).find(id=>engineNames[id]===gear.w_engine));
  const engine=engineStats[engineId];
  if(!/^M[0-6]$/.test(gear.mindscape)||!/^R[1-5]$/.test(gear.refinement)||!engine||
    (gear.w_engine&&engineNames[engineId]!==gear.w_engine)) throw Error('Yanagi needs a recognized showcase W-Engine, refinement and Mindscape.');
  const [type,primary,n,secondary,b]=engine;
  if(type==='Anomaly' && ![14122,13008,13003].includes(engineId)) throw Error('Yanagi’s solo Shock rules are unavailable for '+gear.w_engine+'.');
  const rank=Number(gear.refinement[1])-1,cinema=Number(gear.mindscape[1]),base=agentStats[1221][2]+(primary===12101?n:0);
  const passive=engineId===14122?[75,85,95,105,115][rank]:engineId===13008?[30,34,38,42,48][rank]:0;
  function vector(disc){
    const v=Array(dimensions.length).fill(0);
    for(const s of [disc.main,...disc.substats]){
      const i=dimensions.indexOf(s.stat);
      if(i>=0)v[i]+=s.value;
      else if(s.stat==='ATK%')v[0]+=base*s.value/100;
    }
    return v;
  }
  function damage(v,counts){
    const two=s=>Number((counts[s]??0)>=2),four=s=>Number((counts[s]??0)>=4);
    const panel=base*(1+(secondary===12102?b/10000:0)+.1*(two('Hormone Punk')+two('Astral Voice')))+v[0];
    const atk=panel*(1+.28*four('Thunder Metal'));
    const ap=agentStats[1221][7]+(secondary===31203?b:0)+passive+(cinema>=1?80:0)+v[1]+
      30*(two('Freedom Blues')+two('Chaos Jazz')+two('Feathered Fate'));
    const electro=10+v[2]+10*two('Thunder Metal')+15*(four('Chaos Jazz')+four('Thorned Rose'));
    const pen=Math.min(100,10+(cinema>=4?16:0)+(secondary===23103?b/100:0)+v[3]+8*two('Puffer Electro'));
    const enemy=Math.max(0,952.8*(1-pen/100)-v[4]);
    return atk*1.25*2*(ap/100)*(1+electro/100)*794/(794+enemy);
  }
  return {name:'Yanagi',vector,damage,classic:null,weights:null,idealSets:[],monotone:true,strictDamageDimension:0,damageSets:sets,
    setKey:counts=>sets.map(s=>(counts[s]??0)>=4?2:(counts[s]??0)>=2?1:0).join(''),
    benchmark:'One expected solo Shock tick from a refreshed Shock. Yanagi owns all buildup on the already Shocked, unstunned target (neutral Electric resistance, 952.8 DEF). Regular Special Attacks maintain both stance bonuses. One past Shock enables Clarity at M1 and Exposed at M4. Max agent, engine and skills. No recent EX, teammate, Polarity Disorder or Potential Awakening.',
    setAssumptions:'The buildup snapshot is taken after entry buffs expire. Timeweaver is active from a regular Special on the Shocked target, Weeping Gemini has one stack, and no energy has been spent for Rainforest Gourmet. Thunder Metal’s four-piece ATK boost is active. Basic Attack, EX and recent critical-hit set buffs are inactive. Measures damage per tick.'};
}
