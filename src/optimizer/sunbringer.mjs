const BASE_DEF = 441 + 446;
const ENEMY_DEF = 952.8;
const LEVEL_COEFFICIENT = 794;
const MONUMENT = 'Monument of the Star';
const THORNED = 'Thorned Rose';
const WOOD = 'Woodpecker Electro';
const INFERNO = 'Inferno Metal';
const PUFFER = 'Puffer Electro';
const BRANCH = 'Branch & Blade Song';


// Dimensions are flat DEF after base scaling, converted CR, additive DMG, PEN ratio and flat PEN.
function vector(disc, end=0, mainValue=(piece)=>piece.main.value, baseDefense=BASE_DEF) {
  const v = [0,0,0,0,0];
  const stats = [...disc.substats, {stat:disc.main.stat,value:mainValue(disc,end)}];
  for (const {stat,value} of stats) {
    if (!Number.isFinite(value) || value < 0) throw Error('Invalid stat on ' + disc.id);
    if (stat === 'DEF') v[0] += value;
    if (stat === 'DEF%') v[0] += baseDefense * value / 100;
    if (stat === 'CRIT Rate') v[1] += value;
    if (stat === 'CRIT DMG') v[1] += .35 * value;
    if (stat === 'Fire DMG') v[2] += value;
    if (stat === 'PEN Ratio') v[3] += value;
    if (stat === 'PEN') v[4] += value;
  }
  return v;
}




function score(v, counts, details=false, profileOverride) {
  const pair = s => (counts[s]??0)>=2;
  const four = s => (counts[s]??0)>=4;
  const defense = profileOverride.baseDefense * (1 + profileOverride.engineDefPercent/100 +
    .16 * (+pair(MONUMENT) + +pair(THORNED) + +pair('Soul Rock'))) + v[0];
  const combatDefense=defense*(1+profileOverride.combatDefPercent/100)+profileOverride.extraDef;
  const initialCR = 33.8 + profileOverride.initialEngineCrit + .35*50 + v[1] + 8*pair(WOOD) + 5.6*pair(BRANCH);
  const combatCR = initialCR + 40 + profileOverride.engineCrit + 12*four(MONUMENT) +
    (four(THORNED) ? (defense >= 1800 ? 16 : defense >= 1000 ? 8 : 0) : 0);
  const first = Math.min(1,combatCR/100), second = Math.min(1,Math.max(0,combatCR/100-1));
  const laceration = (1+profileOverride.laceration*first)*(1+profileOverride.laceration*second);
  // Coffer's released description specifies a rate and a cap. Between whole percentage
  // points we model linear growth; rounding of these fractional contributions is unverified.
  const overflowBonus=Math.max(0,Math.min(50,combatCR-100))*profileOverride.overflowDamage;
  const dmgBonus = (v[2] + profileOverride.engineFire + profileOverride.damage + overflowBonus +
    10*pair(INFERNO) + 15*four(THORNED) + 15*four('Chaos Jazz'))/100;
  const penRatio = (v[3] + 8*pair(PUFFER))/100;
  const ignore = profileOverride.skillIgnore + .2*four(MONUMENT);
  const enemyAfterPen = Math.max(0,ENEMY_DEF*(1-ignore)*(1-penRatio)-v[4]);
  // The reference training enemy has -20% Fire RES. M1's resistance ignore is additive here.
  const expected = combatDefense*(1.20+profileOverride.fireResIgnore)*(1+dmgBonus)*profileOverride.direct*profileOverride.sharp*laceration*
    LEVEL_COEFFICIENT/(LEVEL_COEFFICIENT+enemyAfterPen);
  return details ? {score:expected,initialDefense:defense,combatDefense,initialCritRate:initialCR,combatCritRate:combatCR,
    secondLacerationChance:100*second,fireAndGenericDamageBonus:100*dmgBonus,penRatio:100*penRatio,flatPen:v[4],
    defenseFactorDenominator:LEVEL_COEFFICIENT+enemyAfterPen} : expected;
}
// Released level-60 item data. Only the effects applicable to a solo Fire Sharp hit are included.
// https://zzz.gachabase.net/w-engines/14160/dragonfire-mirage/release
// https://zzz.gachabase.net/w-engines/14161/crimson-thirst/release
const engines = new Map([
  ['Dragonfire Mirage', {def:446, defPercent:48, crit:[20,22,24,26,28],
    fire:[20,23,26,29,32], sharp:[10,11.5,13,14.5,16], classic:true}],
  ['Crimson Thirst', {def:431, defPercent:48, crit:[25,27.5,30,32.5,35]}],
  // https://zzz.gachabase.net/w-engines/13017/catty-luck/release
  ['Catty Luck', {def:356, defPercent:40, combatDefPercent:[16,18,20,22,24]}],
  // https://zzz.gachabase.net/w-engines/13021/bloodmarrow-coffer/release
  ['Bloodmarrow Coffer', {def:356, defPercent:0, initialCrit:20, overflowDamage:[.48,.56,.64,.72,.8]}],
  // The fixed comparison target starts above 50% HP. Sunbringer can trigger her own EX buff.
  // https://zzz.gachabase.net/w-engines/13022/candlelit-scheme/release
  ['Candlelit Scheme', {def:356, defPercent:40, crit:[8,9.2,10.4,11.6,12.8]}],
  // The level-60 base and advanced stats apply. The benchmark is a generic skill hit.
  // https://zzz.gachabase.net/w-engines/12016/lunar-semiluna/release
  ['[Lunar] Semiluna', {def:282, defPercent:32}],
  // An Attack engine supplies its advanced stat, but its specialty passive is inactive on an Armorer.
  // Confirmed by swapping the same six discs in the public Sunbringer reference calculator.
  ['Incarcerating Grip', {def:0, defPercent:0, initialCrit:24}],
]);

export function resolveSunbringerEquipment(observation) {
  const {mindscape,w_engine,refinement} = observation ?? {};
  if (typeof mindscape !== 'string' || !/^M[0-6]$/.test(mindscape) ||
      typeof w_engine !== 'string' || !w_engine.trim() || typeof refinement !== 'string' || !/^R[1-5]$/.test(refinement)) {
    throw Error('Sunbringer needs a recorded Mindscape, equipped W-Engine and refinement to calculate builds.');
  }
  const engine = engines.get(w_engine);
  if (!engine) throw Error('Solo damage rules for Sunbringer with '+w_engine+' are unavailable.');
  const rank = Number(refinement[1])-1;
  const cinema = Number(mindscape[1]);
  // M1 ignores 15% Fire resistance on the Fire-weak reference target. M4 adds generic damage,
  // M6 adds skill DEF ignore. Extra attacks and skill-level bonuses belong to specific moves;
  // this benchmark keeps the same generic Sharp hit coefficient at every Mindscape.
  // https://zzz.gachabase.net/agents/1601/sunbringer/release
  return {extraDef:0, laceration:1.5, direct:1, equipment:{mindscape,w_engine,refinement}, label:mindscape+' Sunbringer · '+w_engine+' '+refinement,
    baseDefense:441+engine.def, engineDefPercent:engine.defPercent, initialEngineCrit:engine.initialCrit??0,
    engineCrit:engine.crit?.[rank]??0, combatDefPercent:engine.combatDefPercent?.[rank]??0,
    overflowDamage:engine.overflowDamage?.[rank]??0,
    engineFire:engine.fire?.[rank]??0, sharp:1+(engine.sharp?.[rank]??0)/100,
    fireResIgnore:cinema>=1 ? .15 : 0, damage:cinema>=4 ? 10 : 0, skillIgnore:cinema>=6 ? .35 : .2,
    classicAvailable:engine.classic===true};
}
export const allowedPairs = [
  "Branch & Blade Song",
  "Inferno Metal",
  "Soul Rock",
  "Thorned Rose",
  "Woodpecker Electro"
];
export const thresholdByMain = {
  "1": {
    "HP": 71
  },
  "2": {
    "ATK": 71
  },
  "3": {
    "DEF": 71
  },
  "4": {
    "CRIT Rate": 60,
    "DEF%": 60
  },
  "5": {
    "Fire DMG": 71
  },
  "6": {
    "DEF%": 60
  }
};
export const pointsPerRoll = {
  "CRIT DMG": 7,
  "CRIT Rate": 10,
  "DEF": 4,
  "DEF%": 10,
  "PEN": 4
};
export function sunbringerModel(gear) {
  const profile=resolveSunbringerEquipment(gear);
  return {
    name:'Sunbringer', weights:pointsPerRoll, idealSets:[MONUMENT,...allowedPairs], monotone:true,
    strictDamageDimension:0, damageSets:[MONUMENT,THORNED,WOOD,BRANCH,INFERNO,PUFFER,'Soul Rock','Chaos Jazz'],
    setKey:counts=>[MONUMENT,THORNED,WOOD,BRANCH,INFERNO,PUFFER,'Soul Rock','Chaos Jazz'].map(
      set=>(counts[set]??0)>=4?2:(counts[set]??0)>=2?1:0).join(''),
    setAssumptions:'The solo Sharp benchmark includes the two-piece DEF effects of Monument, Thorned Rose and Soul Rock, CRIT from Woodpecker and Branch & Blade, Inferno Metal’s Fire DMG and Puffer Electro’s PEN Ratio. Four Monument activates CRIT and DEF ignore, four Rose uses its DEF thresholds and damage bonus, and four Chaos Jazz supplies Fire DMG. Other conditional, rotation, teammate and post-hit set triggers are inactive. Unmodeled effects may change the in-game winner.',
    benchmark:'One expected solo Sharp hit before move multipliers, against an enemy above half HP with 20% Fire weakness. Includes self buffs and averages Laceration. Max agent, skill and engine levels.',
    vector:disc=>vector(disc,0,d=>d.main.value,profile.baseDefense),
    damage:(v,counts)=>score(v,counts,false,profile),
    critGap:(v,counts)=>Math.abs(200-score(v,counts,true,profile).combatCritRate),
    classic:profile.classicAvailable ? (v,counts,points)=>{
      if (counts[MONUMENT]!==4 || !allowedPairs.some(s=>counts[s]===2)) return null;
      const crit=score(v,counts,true,profile).combatCritRate;
      return (44*240 + 24*points - Math.max(0,Math.round(100*crit)-20000))/240;
    } : null,
    classicLimit:points=>44+points/10,
    // All supported Classic loadouts have four Monument. No DEF-gated four-Rose
    // effect remains; a lower converted CR can only reduce the overcap deduction.
    classicDominates:(a,b)=>a.points>=b.points && a.stats[1]<=b.stats[1],
    eligibleClassic:d=>d.level===15 && d.rarity==='S' && Object.hasOwn(thresholdByMain[d.slot]??{},d.main.stat) && (d.set===MONUMENT || allowedPairs.includes(d.set)),
    classicSets:{four:MONUMENT,pairs:allowedPairs},
    details:(v,counts)=>score(v,counts,true,profile)
  };
}
