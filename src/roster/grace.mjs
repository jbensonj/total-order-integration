import {agentStats, engineStats} from './max-stats.mjs';
import {engineNames} from './catalog.mjs';
import {anomalyVector} from './anomaly-vector.mjs';

// A single tick of the second Shock, all buildup contributed by Grace under fixed buffs.
// sources and reference equations in GRACE-ZHU.md.
const supported = new Set([13003,13008,13009,14118]);
const activeSets = ['Hormone Punk','Astral Voice','Thunder Metal','Freedom Blues','Feathered Fate','Chaos Jazz','Thorned Rose','Puffer Electro'];

export function createGraceModel(gear) {
  const engineId=Number(gear?.w_engine_id);
  if (Number(gear?.id) !== 1181 || !/^M[0-6]$/.test(gear?.mindscape) || !/^R[1-5]$/.test(gear?.refinement)) {
    throw Error('Grace needs her showcase Mindscape, W-Engine, and refinement.');
  }
  if (!supported.has(engineId) || gear.w_engine !== engineNames[engineId]) {
    throw Error('The solo Shock benchmark supports Rainforest Gourmet, Weeping Gemini, Electro-Lip Gloss, and Fusion Compiler.');
  }
  const rank=Number(gear.refinement[1])-1;
  const cinema=Number(gear.mindscape[1]);
  const [, , agentAtk, , , , , proficiency]=agentStats[1181];
  const [, , engineAtk, secondary, secondaryValue]=engineStats[engineId];
  const baseAtk=agentAtk+engineAtk;
  const engineAtkPercent=secondary===12102 ? secondaryValue/100 : 0;
  const engineProficiency=secondary===31203 ? secondaryValue : 0;
  // One previous application on the still-living, unstunned target. No Energy spent.
  const compilerAtk=engineId===14118 ? [12,15,18,21,24][rank] : 0;
  const compilerProficiency=engineId===14118 ? 3*[25,31,37,43,50][rank] : 0;
  const enginePen=secondary===23103 ? secondaryValue/100 : 0;
  const geminiProficiency=engineId===13008 ? [30,34,38,42,46][rank] : 0;
  const glossAtk=engineId===13009 ? [10,11.5,13,14.5,16][rank] : 0;
  const glossDamage=engineId===13009 ? [15,17.5,20,22.5,25][rank] : 0;

  const vector=anomalyVector(baseAtk,'Electric');

  function damage(values, counts) {
    const pair=name=>Number((counts[name]??0)>=2);
    const four=name=>Number((counts[name]??0)>=4);
    const [addedAtk,addedProficiency,electric,penRatio,pen]=values;
    const panelAtk=baseAtk*(1+(engineAtkPercent+10*(pair('Hormone Punk')+pair('Astral Voice')))/100)+addedAtk;
    const atk=panelAtk*(1+(glossAtk+compilerAtk+28*four('Thunder Metal'))/100);
    const ap=proficiency+engineProficiency+geminiProficiency+compilerProficiency+addedProficiency+
      30*(pair('Freedom Blues')+pair('Feathered Fate')+pair('Chaos Jazz'));
    const bonus=electric+glossDamage+10*pair('Thunder Metal')+15*(four('Chaos Jazz')+four('Thorned Rose'));
    const targetDef=Math.max(0,952.8*(1-Math.min(100,enginePen+penRatio+8*pair('Puffer Electro'))/100)-pen);
    const resMultiplier=cinema>=2 ? 1.085 : 1;
    // Shock is 125% ATK per tick. At Lv.60 the anomaly level multiplier is 1 + 59/59.
    return 1.25*atk*(ap/100)*2*(1+bonus/100)*(794/(794+targetDef))*resMultiplier;
  }
  return {name:'Grace',vector,damage,weights:null,idealSets:[],monotone:true,strictDamageDimension:0,
    damageSets:activeSets,setKey:counts=>activeSets.map(s=>Math.min(2,Math.floor((counts[s]??0)/2))).join(''),
    benchmark:'One tick of Grace’s second solo Shock on the same unstunned target, neutral Electric resistance and 952.8 DEF. Grace supplied every point of buildup with regular Special grenades while her first Shock remained active. Her prior grenade keeps M2’s resistance reduction active. This measures tick size, independently of application speed.',
    setAssumptions:'Base kit at level 60. Entry buffs have expired, one previous anomaly has triggered, Fusion Compiler has three regular-Special stacks throughout buildup. Grace has spent no Energy or used an EX, Basic Attack, or Ultimate. Team passives, Abloom and Disorder are inactive. CRIT and Anomaly Mastery do not increase this tick.'};
}
