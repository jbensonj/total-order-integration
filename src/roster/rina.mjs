import {directPanel,panelSets} from './direct-panel.mjs';

// First contact on a neutral target: none of these same-specialty engines has
// an applicable prior-hit, Ultimate, or EX trigger. Weeping Cradle's debuff
// needs a separately verified hit/stack timeline and is outside this scenario.
const supportedEngines=[12004,12005,12006,13002,13113,14002];
const relevantSets=[...panelSets,'Thunder Metal','Chaos Jazz',"Dawn's Bloom",'Polar Metal'];
export function createRinaModel(gear) {
  const {vector,panel,cinema}=directPanel(gear,1211,'Rina','Electric',supportedEngines);
  const motion=cinema>=5?7.456:cinema>=3?6.882:6.308;
  function damage(v,counts) {
    const {baseAtk,rate,critDmg,pen,two,four}=panel(v,counts);
    const combatAtk=baseAtk*(1+.25*four('Hormone Punk'));
    // Core F gives Rina 14.4% initial PEN Ratio. The doll aura grants
    // additional PEN Ratio to the other squad members.
    const effectiveDef=Math.max(0,952.8*(1-Math.min(1,pen+.144))-v[6]);
    const dmg=v[4]+10*two('Thunder Metal')+15*four('Chaos Jazz')+15*four('Thorned Rose')+
      15*two("Dawn's Bloom")+20*four("Dawn's Bloom")+20*four('Polar Metal')+(cinema>=2?15:0);
    return motion*combatAtk*(1+Math.min(100,rate)*critDmg/10000)*(1+dmg/100)*794/(794+effectiveDef);
  }
  return {name:'Rina',vector,damage,monotone:true,weights:null,idealSets:[],damageSets:relevantSets,
    setKey:counts=>relevantSets.map(s=>Math.min(2,Math.floor((counts[s]??0)/2))).join(''),
    benchmark:'Solo Shoo the Fool, the Electric recall Basic. First contact on an unstunned, neutral target with 952.8 DEF, within ten seconds of entering combat. No Shock, earlier critical hit, EX Special, Ultimate, teammate or Potential Awakening. M2 grants Rina her own entry DMG bonus. M6 has no triggering hit before this attack.'};
}
