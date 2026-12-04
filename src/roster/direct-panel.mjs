import {agentStats,engineStats} from './max-stats.mjs';
import {engineNames} from './catalog.mjs';

export const panelSets=['Hormone Punk','Astral Voice','Soul Rock','Thorned Rose','Monument of the Star','Woodpecker Electro',
  'Branch & Blade Song','Chaotic Metal','Bloodwing Nocturne','Puffer Electro',"Phaethon's Melody"];
const secondaryNames={12102:'ATK%',13102:'DEF%',20103:'CRIT Rate',21103:'CRIT DMG',23103:'PEN Ratio',31402:'Anomaly Mastery'};

// Shared level-60 initial panel for direct, non-Sheer hits. On-cast and
// agent/equipment-specific effects belong to the caller's named combat snapshot.
export function directPanel(gear,agentId,name,element,validatedEngines) {
  const engineId=Number(gear.w_engine_id||Object.keys(engineNames).find(id=>engineNames[id]===gear.w_engine));
  const engine=engineStats[engineId];
  if(!/^M[0-6]$/.test(gear.mindscape)||!/^R[1-5]$/.test(gear.refinement)||!engine||
    (gear.w_engine && engineNames[engineId]!==gear.w_engine)) throw Error(name+' needs a recognized showcase W-Engine, refinement and Mindscape.');
  const [type,primary,value,secondary,secondaryValue]=engine;
  const [specialty,,agentAtk,agentDef,crit,cd,mastery]=agentStats[agentId];
  if(type===specialty && !validatedEngines.includes(engineId)) throw Error(name+'’s solo rules are unavailable for '+gear.w_engine+'.');
  const atk=agentAtk+(primary===12101?value:0),def=agentDef+(primary===13101?value:0);
  const mod=key=>secondaryNames[secondary]===key?secondaryValue/100:0;
  const dimensions=['ATK','DEF','CRIT Rate','CRIT DMG',element+' DMG','PEN Ratio','PEN','Anomaly Mastery'];
  function vector(disc) {
    const v=Array(dimensions.length).fill(0);
    for(const s of [disc.main,...disc.substats]){
      const i=dimensions.indexOf(s.stat);
      if(i>=0) v[i]+=s.value;
      else if(s.stat==='ATK%') v[0]+=atk*s.value/100;
      else if(s.stat==='DEF%') v[1]+=def*s.value/100;
    }
    return v;
  }
  function panel(v,counts){
    const two=s=>Number((counts[s]??0)>=2),four=s=>Number((counts[s]??0)>=4);
    const baseAtk=atk*(1+(mod('ATK%')+10*(two('Astral Voice')+two('Hormone Punk')))/100)+v[0];
    const baseDef=def*(1+(mod('DEF%')+16*(two('Soul Rock')+two('Thorned Rose')+two('Monument of the Star')))/100)+v[1];
    const rate=crit/100+mod('CRIT Rate')+v[2]+8*two('Woodpecker Electro')+12*four('Monument of the Star')+
      (baseDef>=1800?16:baseDef>=1000?8:0)*four('Thorned Rose');
    const am=mastery*(1+(v[7]+mod('Anomaly Mastery')+8*two("Phaethon's Melody"))/100);
    const critDmg=cd/100+mod('CRIT DMG')+v[3]+16*two('Branch & Blade Song')+20*four('Chaotic Metal')+
      30*four('Bloodwing Nocturne')+(am>=115?30*four('Branch & Blade Song'):0);
    const pen=Math.min(1,(mod('PEN Ratio')+v[5]+8*two('Puffer Electro'))/100);
    return {baseAtk,baseDef,rate,critDmg,pen,two,four};
  }
  return {vector,panel,engineId,cinema:Number(gear.mindscape[1]),rank:Number(gear.refinement[1])-1};
}
