import {agentStats, engineStats} from './max-stats.mjs';

const critAttack = {'CRIT Rate':10, 'CRIT DMG':10, 'ATK%':10, ATK:4, PEN:4};
const anomalyAttack = {'Anomaly Proficiency':10,'ATK%':10,ATK:4,PEN:4,'CRIT Rate':2,'CRIT DMG':.4};
// Full-credit main/set tiers; engine credit can differ by supported cohort.
// Each agent's substat coefficients were checked against its own public cards.
const rules = {
  1011: {
    engines:[13005, 13006, 14110, 14114],
    fours:['King of the Summit'],
    pairs:['Shockstar Disco', 'Moonlight Lullaby', 'Swing Jazz', 'Bloodwing Nocturne'],
    mains:[['CRIT Rate','CRIT DMG'], ['PEN Ratio','ATK%','Electric DMG'], ['Impact']],
    weights:critAttack,
  },
  1021: {
    engines:[14102],
    fours:['Woodpecker Electro','Puffer Electro'],
    pairs:['Branch & Blade Song','Astral Voice','Woodpecker Electro','Puffer Electro','Hormone Punk'],
    mains:[['ATK%','CRIT Rate','CRIT DMG'], ['ATK%','PEN Ratio'], ['ATK%']],
    weights:critAttack,
  },
  1041: {
    engines:[14104],
    fours:['Puffer Electro','Hormone Punk','Inferno Metal','Woodpecker Electro'],
    pairs:['Hormone Punk','Inferno Metal','Branch & Blade Song','Astral Voice',"Dawn's Bloom",'Woodpecker Electro','Puffer Electro'],
    mains:[['CRIT DMG','CRIT Rate'], ['PEN Ratio','ATK%','Fire DMG'], ['ATK%']],
    weights:critAttack,
  },
  1061: {
    engines:[13106],
    engineBaseline:42,
    fours:['Puffer Electro','Hormone Punk'],
    pairs:['Hormone Punk','Fanged Metal','Branch & Blade Song','Astral Voice','White Water Ballad','Woodpecker Electro','Puffer Electro'],
    mains:[['CRIT DMG','CRIT Rate'], ['PEN Ratio','ATK%','Physical DMG'], ['ATK%']],
    weights:critAttack,
  },
  1081: {
    engines:[13108],
    fours:['Woodpecker Electro','Puffer Electro'],
    pairs:['Puffer Electro','White Water Ballad','Hormone Punk','Fanged Metal','Branch & Blade Song','Astral Voice','Woodpecker Electro'],
    mains:[['CRIT Rate','CRIT DMG'], ['PEN Ratio','ATK%','Physical DMG'], ['ATK%']],
    weights:critAttack,
  },
  1101: {
    engines:[14110], engineBaseline:42.8,
    fours:['Bloodwing Nocturne','King of the Summit'],
    pairs:['Shockstar Disco','Swing Jazz','King of the Summit','Moonlight Lullaby','Bloodwing Nocturne'],
    mains:[['CRIT Rate','ATK%'], ['PEN Ratio','ATK%','Fire DMG'], ['Impact']],
    weights:critAttack,
  },
  1111: {
    engines:[13004], engineBaseline:42,
    fours:["Dawn's Bloom",'Hormone Punk','Thunder Metal'],
    pairs:["Dawn's Bloom",'Woodpecker Electro','Puffer Electro','Hormone Punk','Thunder Metal','Branch & Blade Song','Astral Voice'],
    mains:[['CRIT Rate','CRIT DMG'], ['Electric DMG','PEN Ratio','ATK%'], ['ATK%','Energy Regen']],
    weights:critAttack,
  },
  1141: {
    engines:[14110,14114],
    engineBaseline:42,
    fours:['Proto Punk','Astral Voice','King of the Summit'],
    pairs:['Swing Jazz','Bloodwing Nocturne','King of the Summit','Moonlight Lullaby','Shockstar Disco'],
    mains:[['ATK%','CRIT Rate','CRIT DMG'], ['PEN Ratio','Ice DMG'], ['Impact']],
    weights:{...critAttack,'Anomaly Proficiency':5},
  },
  1181: {
    engines:[14118],
    fours:['Chaos Jazz','Feathered Fate','Thunder Metal','Freedom Blues'],
    pairs:['Chaos Jazz','Feathered Fate',"Phaethon's Melody",'Puffer Electro','Freedom Blues'],
    mains:[['Anomaly Proficiency'], ['PEN Ratio','ATK%','Electric DMG'], ['Anomaly Mastery','ATK%']],
    weights:anomalyAttack, capUnreachable:true,
  },
  1191: {
    engines:[14119,14129],
    fours:['Hormone Punk','Woodpecker Electro','Puffer Electro'],
    pairs:['Astral Voice','Notes From the Chained','Woodpecker Electro','Puffer Electro','Hormone Punk','Polar Metal','Branch & Blade Song'],
    mains:[['ATK%','CRIT Rate'], ['ATK%','Ice DMG','PEN Ratio'], ['ATK%']],
    weights:critAttack,
  },
  1241: {
    engines:[14124],
    fours:['Woodpecker Electro','Puffer Electro','Hormone Punk','Chaotic Metal','The Sky Ablaze'],
    pairs:['Woodpecker Electro','Shining Aria','Puffer Electro','Hormone Punk','Chaotic Metal','The Sky Ablaze','Branch & Blade Song','Astral Voice'],
    mains:[['CRIT Rate','CRIT DMG'], ['PEN Ratio','ATK%','Ether DMG'], ['ATK%']],
    weights:critAttack,
  },
  1261: {
    engines:[14126],
    fours:['Fanged Metal'],
    pairs:['Puffer Electro','Freedom Blues','Feathered Fate','Chaos Jazz'],
    mains:[['Anomaly Proficiency'], ['PEN Ratio','Physical DMG'], ['Anomaly Mastery']],
    weights:anomalyAttack,
    // Full-credit mains + signature + allowed sets cannot reach 100% normal CR.
    capUnreachable:true,
  },
  1371: {
    engines:[14137],
    fours:['Yunkui Tales'],
    pairs:['Branch & Blade Song','The Sky Ablaze','Shining Aria','Woodpecker Electro','Chaotic Metal'],
    mains:[['CRIT Rate','CRIT DMG'], ['Ether DMG'], ['HP%']],
    weights:{'CRIT Rate':10, 'CRIT DMG':10, 'HP%':6.5, 'ATK%':3.5, HP:2.5, ATK:1.5},
  },
  1661: {
    engines:[14166],
    fours:['Bunny in Wonderland'],
    pairs:['King of the Summit','Yunkui Tales','Shockstar Disco','Moonlight Lullaby','Swing Jazz','Bloodwing Nocturne'],
    mains:[['HP%'], ['HP%'], ['Impact','Energy Regen','HP%']],
    weights:{'HP%':10,HP:4}, capUnreachable:true,
  },
};

export const classicAgentIds = Object.freeze(Object.keys(rules).map(Number));

export function createClassicModel(id, engineId, mindscape, refinement, critIndex=3) {
  const rule = rules[id];
  if (!rule) return {};
  const idealSets = [...new Set([...rule.fours, ...rule.pairs])];
  const base = {weights:rule.weights, idealSets};
  if (!rule.engines.includes(engineId)) return base;
  const baseRate = agentStats[id][4] / 100 + (engineStats[engineId][3] === 20103 ? engineStats[engineId][4] / 100 : 0);
  const engineRate = engineId === 14119 ? 2 * [10,12.5,15,17.5,20][refinement-1] :
    engineId === 14137 ? [20,23,26,29,32][refinement-1] :
    engineId === 14124 ? [15,18.8,22.6,26.4,30][refinement-1] : 0;
  const cinemaRate = (id === 1021 && mindscape >= 4 ? 14 : 0) + (id === 1191 && mindscape >= 1 ? 12 : 0) +
    (id === 1371 && mindscape >= 1 ? 10 : 0) + (id === 1111 && mindscape >= 4 ? 10 : 0);
  function classic(v, counts, points) {
    const validSets = rule.fours.some(four => counts[four] === 4 &&
      rule.pairs.some(pair => pair !== four && counts[pair] === 2));
    if (!validSets) return null;
    const raw = (rule.engineBaseline ?? 44) + points / 10;
    if (rule.capUnreachable) return raw;
    const critRate = baseRate + v.at(critIndex) + engineRate + cinemaRate +
      ((counts['Woodpecker Electro'] ?? 0) >= 2 ? 8 : 0) + ((counts['Yunkui Tales'] ?? 0) >= 4 ? 12 : 0) +
      ((counts['Inferno Metal'] ?? 0) >= 4 ? 28 : 0);
    if (id !== 1371 && critRate > 100 + 1e-8) return null;
    return raw - Math.max(0, Math.round(critRate * 100) - 10000) / 240;
  }
  const fixed = ['HP','ATK','DEF'];
  function eligibleClassic(disc) {
    if (disc.level !== 15 || disc.rarity !== 'S' || !idealSets.includes(disc.set)) return false;
    return disc.slot < 4 ? disc.main.stat === fixed[disc.slot-1] : rule.mains[disc.slot-4]?.includes(disc.main.stat) === true;
  }
  return {...base, classic, eligibleClassic, classicLimit: points => (rule.engineBaseline ?? 44) + points / 10,
    classicSets: rule.fours.length === 1 ? {four:rule.fours[0], pairs:rule.pairs} : undefined};
}
