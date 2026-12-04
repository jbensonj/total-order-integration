import {agentStats, engineStats} from './max-stats.mjs';

const critAttack = {'CRIT Rate':10, 'CRIT DMG':10, 'ATK%':10, ATK:4, PEN:4};
// Only the highest observed equipment/main/set credit tiers are evaluated.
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
  1191: {
    engines:[14119,14129],
    fours:['Hormone Punk','Woodpecker Electro','Puffer Electro'],
    pairs:['Astral Voice','Notes From the Chained','Woodpecker Electro','Puffer Electro','Hormone Punk','Polar Metal','Branch & Blade Song'],
    mains:[['ATK%','CRIT Rate'], ['ATK%','Ice DMG','PEN Ratio'], ['ATK%']],
    weights:critAttack,
  },
  1371: {
    engines:[14137],
    fours:['Yunkui Tales'],
    pairs:['Branch & Blade Song','The Sky Ablaze','Shining Aria','Woodpecker Electro','Chaotic Metal'],
    mains:[['CRIT Rate','CRIT DMG'], ['Ether DMG'], ['HP%']],
    weights:{'CRIT Rate':10, 'CRIT DMG':10, 'HP%':6.5, 'ATK%':3.5, HP:2.5, ATK:1.5},
  },
};

export const classicAgentIds = Object.freeze(Object.keys(rules).map(Number));

export function createClassicModel(id, engineId, mindscape, refinement) {
  const rule = rules[id];
  if (!rule) return {};
  const idealSets = [...new Set([...rule.fours, ...rule.pairs])];
  const base = {weights:rule.weights, idealSets};
  if (!rule.engines.includes(engineId)) return base;
  const baseRate = agentStats[id][4] / 100 + (engineStats[engineId][3] === 20103 ? engineStats[engineId][4] / 100 : 0);
  const engineRate = engineId === 14119 ? 2 * [10,12.5,15,17.5,20][refinement-1] :
    engineId === 14137 ? [20,23,26,29,32][refinement-1] : 0;
  const cinemaRate = (id === 1021 && mindscape >= 4 ? 14 : 0) + (id === 1191 && mindscape >= 1 ? 12 : 0) +
    (id === 1371 && mindscape >= 1 ? 10 : 0);
  function classic(v, counts, points) {
    const validSets = rule.fours.some(four => counts[four] === 4 &&
      rule.pairs.some(pair => pair !== four && counts[pair] === 2));
    if (!validSets) return null;
    const critRate = baseRate + v[3] + engineRate + cinemaRate +
      ((counts['Woodpecker Electro'] ?? 0) >= 2 ? 8 : 0) + ((counts['Yunkui Tales'] ?? 0) >= 4 ? 12 : 0);
    if (id !== 1371 && critRate > 100 + 1e-8) return null;
    return 44 + points / 10 - Math.max(0, Math.round(critRate * 100) - 10000) / 240;
  }
  const fixed = ['HP','ATK','DEF'];
  function eligibleClassic(disc) {
    if (disc.level !== 15 || disc.rarity !== 'S' || !idealSets.includes(disc.set)) return false;
    return disc.slot < 4 ? disc.main.stat === fixed[disc.slot-1] : rule.mains[disc.slot-4]?.includes(disc.main.stat) === true;
  }
  return {...base, classic, eligibleClassic, classicLimit: points => 44 + points / 10,
    classicSets: rule.fours.length === 1 ? {four:rule.fours[0], pairs:rule.pairs} : undefined};
}
