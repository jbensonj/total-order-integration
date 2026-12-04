import {agentStats, engineStats} from './max-stats.mjs';
import {engineNames} from './catalog.mjs';

const sets=['Freedom Blues','Chaos Jazz','Feathered Fate','Hormone Punk','Astral Voice','Fanged Metal',
  'White Water Ballad','Thorned Rose','Puffer Electro'];
const dimensions=['ATK','Anomaly Proficiency','Physical DMG','PEN Ratio','PEN'];

export function createJaneModel(gear) {
  const id=Number(gear.w_engine_id||Object.keys(engineNames).find(k=>engineNames[k]===gear.w_engine));
  const engine=engineStats[id];
  if(!/^M[0-6]$/.test(gear.mindscape)||!/^R[1-5]$/.test(gear.refinement)||!engine||
    (gear.w_engine&&engineNames[id]!==gear.w_engine)) throw Error('Jane needs a recognized showcase W-Engine, refinement and Mindscape.');
  const [type,primary,n,secondary,bonus]=engine;
  if(type==='Anomaly' && ![14126,13003,13008].includes(id))
    throw Error('Jane’s solo Assault rules are unavailable for '+gear.w_engine+'.');
  const baseAP=agentStats[1261][7];
  const baseAtk=agentStats[1261][2]+(primary===12101?n:0);
  const cinema=Number(gear.mindscape[1]),rank=Number(gear.refinement[1])-1;
  const stinger=id===14126?3*[12,15,18,21,24][rank]:0;
  function vector(disc) {
    const v=Array(dimensions.length).fill(0);
    for(const s of [disc.main,...disc.substats]) {
      const i=dimensions.indexOf(s.stat);
      if(i>=0) v[i]+=s.value;
      else if(s.stat==='ATK%') v[0]+=baseAtk*s.value/100;
    }
    return v;
  }
  function damage(v,counts) {
    const two=s=>Number((counts[s]??0)>=2),four=s=>Number((counts[s]??0)>=4);
    const ap=baseAP+(secondary===31203?bonus:0)+v[1]+
      30*(two('Freedom Blues')+two('Chaos Jazz')+two('Feathered Fate'))+50*four('Feathered Fate');
    const panelAtk=baseAtk*(1+(secondary===12102?bonus/10000:0)+.1*(two('Hormone Punk')+two('Astral Voice')))+v[0];
    const atk=panelAtk*(1+.25*four('Hormone Punk'))+Math.min(600,Math.max(0,2*(ap-120)));
    const assaultCrit=Math.min(1,.4+.0016*ap),critDamage=cinema>=2?1:.5;
    const pen=Math.min(1,((secondary===23103?bonus/100:0)+v[3]+8*two('Puffer Electro'))/100);
    const effectiveDef=Math.max(0,952.8*(cinema>=2?.85:1)*(1-pen)-v[4]);
    const phys=stinger+v[2]+10*(two('Fanged Metal')+two('White Water Ballad'))+15*four('Thorned Rose')
      +(cinema>=1?Math.min(30,.1*ap):0);
    // At level 60, anomaly level multiplier is 2. Assault motion value is 713%.
    return atk*7.13*(ap/100)*2*(1+phys/100)*(1+assaultCrit*critDamage)*794/(794+effectiveDef);
  }
  return {name:'Jane',vector,damage,classic:null,weights:null,idealSets:[],monotone:true,strictDamageDimension:0,damageSets:sets,
    setKey:counts=>sets.map(s=>(counts[s]??0)>=4?2:(counts[s]??0)>=2?1:0).join(''),
    benchmark:'One expected solo Assault on a Gnawed, unstunned target with neutral Physical resistance and 952.8 DEF. All buildup uses Jane’s non-EX Special Attack under the same Passion snapshot, before any other anomaly. Max agent, Core and engine levels; base kit without Potential Awakening. Includes Jane’s own Assault CRIT. Excludes M6’s separate follow-up and buildup speed.',
    setAssumptions:'Jane enters Passion through Perfect Dodges. All buildup is within the entry buff window. Sharpened Stinger starts at three stacks. No energy is spent, no Basic or EX attack has landed, and this is the first Assault. Fanged Metal’s four-piece Assault buff and Weeping Gemini stacks are inactive. The benchmark measures damage per proc.'};
}
