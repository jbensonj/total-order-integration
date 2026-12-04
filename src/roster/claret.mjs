import {agentStats, engineStats} from './max-stats.mjs';

const thorn = 'Thorned Rose', wood = 'Woodpecker Electro', branch = 'Branch & Blade Song';
const pairs = [branch, 'Thunder Metal', 'Soul Rock', 'Monument of the Star', wood, 'Puffer Electro'];
const idealSets = [thorn, ...pairs];
const allowedMain = [['HP'],['ATK'],['DEF'],['DEF%','CRIT Rate'],['DEF%','PEN Ratio','Electric DMG'],['DEF%']];
const weights = {'DEF%':10, 'CRIT Rate':10, 'CRIT DMG':7, PEN:6, DEF:4};

export function createClaretModel(gear) {
  const id = Number(gear.w_engine_id);
  if (id !== 14161 || gear.refinement !== 'R1') {
    throw new RangeError('Claret’s checked profile uses Crimson Thirst R1.');
  }
  const mindscape = Number(gear.mindscape.slice(1));
  const level = 12 + 2 * Number(mindscape >= 3) + 2 * Number(mindscape >= 5);
  const motion = .544 + (level - 1) * .05;
  const baseDef = agentStats[1611][3] + engineStats[id][2];
  const defPercent = engineStats[id][4] / 100;

  function vector(disc) {
    const values = [0,0,0,0,0];
    for (const {stat, value} of [disc.main,...disc.substats]) {
      if (stat === 'DEF') values[0] += value;
      if (stat === 'DEF%') values[0] += value / 100 * baseDef;
      if (stat === 'CRIT Rate') values[1] += value;
      if (stat === 'CRIT DMG') values[1] += .35 * value;
      if (stat === 'Electric DMG') values[2] += value;
      if (stat === 'PEN Ratio') values[3] += value;
      if (stat === 'PEN') values[4] += value;
    }
    return values;
  }

  function combat(v, counts) {
    const two = set => Number((counts[set] ?? 0) >= 2);
    const four = set => Number((counts[set] ?? 0) >= 4);
    const defense = baseDef * (1 + defPercent / 100 + .16 * (two(thorn) + two('Soul Rock') + two('Monument of the Star'))) + v[0];
    const initialRate = 33.8 + .35 * 50 + v[1] + 8 * two(wood) + 5.6 * two(branch);
    const rate = initialRate + 25 + 12 * four('Monument of the Star') + four(thorn) * (defense >= 1800 ? 16 : defense >= 1000 ? 8 : 0);
    return {defense, rate};
  }
  function damage(v, counts) {
    const two = set => Number((counts[set] ?? 0) >= 2);
    const four = set => Number((counts[set] ?? 0) >= 4);
    const {defense, rate} = combat(v,counts);
    const laceration = (1 + 1.5 * Math.min(1,rate / 100)) * (1 + 1.5 * Math.min(1,Math.max(0,rate / 100 - 1)));
    const bonus = 15 + v[2] + 10 * two('Thunder Metal') + 15 * two("Dawn's Bloom") +
      20 * four("Dawn's Bloom") + 20 * four('Polar Metal') + 15 * four('Chaos Jazz') + 15 * four(thorn);
    const enemyDef = Math.max(0, 952.8 * (1 - Math.min(100, v[3] + 8 * two('Puffer Electro')) / 100) - v[4]);
    return defense * motion * laceration * (1 + bonus / 100) * 794 / (794 + enemyDef);
  }
  function classic(v, counts, points) {
    if (counts[thorn] !== 4 || !pairs.some(set => counts[set] === 2)) return null;
    const {rate} = combat(v,counts);
    // Her assessed combat window includes the 30-point Crimson Inscription buff.
    const penalty = Math.max(0, Math.round((rate + 30) * 100) - 20000) / 240;
    return 44 + points / 10 - penalty;
  }
  const eligibleClassic = disc => disc.rarity === 'S' && disc.level === 15 &&
    idealSets.includes(disc.set) && allowedMain[disc.slot - 1]?.includes(disc.main.stat);
  return {name:'Claret', damage, classic, vector, weights, eligibleClassic, idealSets,
    monotone:true, classicSets:{four:thorn,pairs}, classicLimit:points => 44 + points / 10,
    benchmark:`Solo Bloodforging Four Forms first strike, skill level ${level}. Electric Sharp damage against a neutral, unstunned 952.8 DEF target. Before Crimson Inscription, Maim, EX Special or any allied effects. Each successful Laceration check multiplies this hit by 2.5.`};
}
