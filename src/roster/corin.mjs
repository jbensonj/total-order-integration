import {agentStats, engineStats} from './max-stats.mjs';
import {engineNames} from './catalog.mjs';

const sets = ['Hormone Punk','Astral Voice','Soul Rock','Thorned Rose','Monument of the Star',
  'Woodpecker Electro','Branch & Blade Song','Chaotic Metal','Bloodwing Nocturne','Puffer Electro',
  "Phaethon's Melody",'Fanged Metal','White Water Ballad',"Dawn's Bloom",'Polar Metal'];
const panelMain = {12102:'ATK%',13102:'DEF%',20103:'CRIT Rate',21103:'CRIT DMG',23103:'PEN Ratio',31402:'Anomaly Mastery'};
const dimensions=['ATK','DEF','CRIT Rate','CRIT DMG','Physical DMG','PEN Ratio','PEN','Anomaly Mastery'];

export function createCorinModel(gear) {
  const engineId=Number(gear.w_engine_id||Object.keys(engineNames).find(id=>engineNames[id]===gear.w_engine));
  const data=engineStats[engineId];
  if(!/^M[0-6]$/.test(gear.mindscape)||!/^R[1-5]$/.test(gear.refinement)||!data||
      (gear.w_engine&&engineNames[engineId]!==gear.w_engine)) throw Error('Corin needs a recognized showcase W-Engine, refinement and Mindscape.');
  const [specialty,primary,value,secondary,secondaryValue]=data;
  // Street Superstar and Starlight Engine require prior actions. Housekeeper has no
  // offensive stack before the first EX hit. Steel Cushion supplies Physical DMG from the front.
  if(specialty==='Attack' && ![13001,13004,13106,14102].includes(engineId))
    throw Error('Corin’s solo opening-hit rules are unavailable for '+gear.w_engine+'.');
  const [, , agentAtk, agentDef, crit, cd, mastery]=agentStats[1061];
  const atk=agentAtk+(primary===12101?value:0),def=agentDef+(primary===13101?value:0);
  const mod=key=>panelMain[secondary]===key?secondaryValue/100:0;
  const mindscape=Number(gear.mindscape[1]),rank=Number(gear.refinement[1])-1;
  const motion=mindscape>=5?1.945:mindscape>=3?1.795:1.645;
  const engineDmg=engineId===14102?[20,25,30,35,40][rank]:0;
  function vector(disc) {
    const result=dimensions.map(()=>0);
    for(const {stat,value} of [disc.main,...disc.substats]) {
      const index=dimensions.indexOf(stat);
      if(index>=0) result[index]+=value;
      else if(stat==='ATK%') result[0]+=atk*value/100;
      else if(stat==='DEF%') result[1]+=def*value/100;
    }
    return result;
  }
  function damage(v,counts) {
    const two=s=>Number((counts[s]??0)>=2),four=s=>Number((counts[s]??0)>=4);
    const panelAtk=atk*(1+(mod('ATK%')+10*(two('Astral Voice')+two('Hormone Punk')))/100)+v[0];
    const entryAtk=panelAtk*(1+.25*four('Hormone Punk'));
    const panelDef=def*(1+(mod('DEF%')+16*(two('Soul Rock')+two('Thorned Rose')+two('Monument of the Star')))/100)+v[1];
    const rate=Math.min(100,crit/100+mod('CRIT Rate')+v[2]+8*two('Woodpecker Electro')+12*four('Monument of the Star')
      +(panelDef>=1800?16:panelDef>=1000?8:0)*four('Thorned Rose'));
    const am=mastery*(1+(v[7]+mod('Anomaly Mastery')+8*two("Phaethon's Melody"))/100);
    const critDmg=cd/100+mod('CRIT DMG')+v[3]+16*two('Branch & Blade Song')+20*four('Chaotic Metal')+
      30*four('Bloodwing Nocturne')+(am>=115?30*four('Branch & Blade Song'):0);
    const boost=engineDmg+v[4]+10*(two('Fanged Metal')+two('White Water Ballad'))+
      15*two("Dawn's Bloom")+20*(four("Dawn's Bloom")+four('Polar Metal'))+15*four('Thorned Rose');
    const pen=Math.min(100,mod('PEN Ratio')+v[5]+8*two('Puffer Electro'));
    const enemyDef=Math.max(0,952.8*(1-pen/100)-v[6]);
    return entryAtk*motion*(1+rate*critDmg/10000)*(1+boost/100)*794/(794+enemyDef);
  }
  return {name:'Corin',vector,damage,weights:null,classic:null,idealSets:[],monotone:true,strictDamageDimension:0,damageSets:sets,
    setKey:counts=>sets.map(s=>(counts[s]??0)>=4?2:(counts[s]??0)>=2?1:0).join(''),
    benchmark:'Expected damage of Corin’s first Wipeout Basic Attack, from the front immediately after entering combat. Both agent and engine are level 60 with max Core and skills. The target has neutral Physical resistance, 952.8 DEF and no stun. No teammate, prior EX, anomaly, extended slash, or on-hit stacks.',
    setAssumptions:'Basic Attack, Physical DMG, unconditional stat bonuses and Hormone Punk’s entry effect are active. Bonuses requiring earlier attacks, Ether Veil, an Ultimate, attribute anomaly, teammate or stun are inactive. This is an opening-hit benchmark.'};
}
