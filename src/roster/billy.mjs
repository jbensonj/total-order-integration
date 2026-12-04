import {agentStats, engineStats} from './max-stats.mjs';
import {engineNames} from './catalog.mjs';

// Released action, Mindscapes and level-60 stats: https://zzz.gachabase.net/agents/1081/billy/release
// Max-level EX multipliers: https://zzz.honeyhunterworld.com/1081-special-skill/?lang=EN
// Engine descriptions: https://zzz.gachabase.net/w-engines/13108/starlight-engine-replica/release
// https://zzz.gachabase.net/w-engines/13004/starlight-engine/release
// https://zzz.gachabase.net/w-engines/14102/steel-cushion/release
// Set bonuses: https://zzz.gachabase.net/drive-discs/release
const engines = new Set([13004, 13108, 14102]);
const dimensions = ['ATK', 'DEF', 'CRIT Rate', 'CRIT DMG', 'Physical DMG', 'PEN Ratio', 'PEN', 'Anomaly Mastery'];
const relevantSets = [
  'Astral Voice', 'Hormone Punk', 'The Sky Ablaze', 'Woodpecker Electro',
  'Monument of the Star', 'Soul Rock', 'Thorned Rose', 'Yunkui Tales',
  'Branch & Blade Song', 'Chaotic Metal', 'Bloodwing Nocturne', "Phaethon's Melody",
  'Fanged Metal', 'White Water Ballad', 'Puffer Electro',
];

export function createBillyModel(gear) {
  if (Number(gear?.id) !== 1081 || !/^M[0-6]$/.test(gear?.mindscape) || !/^R[1-5]$/.test(gear?.refinement)) {
    throw Error('Billy needs a recorded Mindscape, W-Engine, and refinement.');
  }
  const engineId = Number(gear.w_engine_id);
  if (!engines.has(engineId) || gear.w_engine !== engineNames[engineId]) {
    throw Error('This Billy benchmark supports Starlight Engine Replica, Starlight Engine, and Steel Cushion.');
  }
  const cinema = Number(gear.mindscape[1]);
  const refinement = Number(gear.refinement[1]);
  const [, , agentAtk, agentDef, baseCrit, baseCritDmg, baseMastery] = agentStats[1081];
  const [, , engineAtk, engineStat, engineValue] = engineStats[engineId];
  const baseAtk = agentAtk + engineAtk;
  const engineAtkPercent = engineStat === 12102 ? engineValue / 100 : 0;
  const engineCrit = engineStat === 20103 ? engineValue / 100 : 0;
  const enginePhysical = engineId === 14102 ? 20 + 5 * (refinement - 1) : 0;
  const exMultiplier = cinema >= 5 ? 12.863 : cinema >= 3 ? 11.873 : 10.883;

  function vector(disc) {
    const values = Array(dimensions.length).fill(0);
    for (const {stat, value} of [disc.main, ...disc.substats]) {
      const index = dimensions.indexOf(stat);
      if (index >= 0) values[index] += value;
      if (stat === 'ATK%') values[0] += baseAtk * value / 100;
      if (stat === 'DEF%') values[1] += agentDef * value / 100;
    }
    return values;
  }

  function damage(values, counts) {
    const two = set => Number((counts[set] ?? 0) >= 2);
    const four = set => Number((counts[set] ?? 0) >= 4);
    const [addedAtk, addedDef, addedCrit, addedCritDmg, physical, penRatio, pen, mastery] = values;
    const panelAtk = baseAtk * (1 + (engineAtkPercent + 10 * (two('Hormone Punk') + two('Astral Voice'))) / 100) + addedAtk;
    const combatAtk = panelAtk * (1 + .10 * four('The Sky Ablaze'));
    const panelDef = agentDef * (1 + .16 * (two('Soul Rock') + two('Monument of the Star') + two('Thorned Rose'))) + addedDef;
    const thornedCrit = four('Thorned Rose') * (panelDef >= 1800 ? 16 : panelDef >= 1000 ? 8 : 0);
    const crit = baseCrit / 100 + engineCrit + addedCrit + (cinema >= 4 ? 32 : 0) + thornedCrit
      + 8 * two('Woodpecker Electro') + 12 * four('Monument of the Star') + 4 * four('Yunkui Tales');
    const panelMastery = baseMastery * (1 + (mastery + 8 * two("Phaethon's Melody")) / 100);
    const critDmg = baseCritDmg / 100 + addedCritDmg + 16 * two('Branch & Blade Song')
      + 20 * four('Chaotic Metal') + 30 * four('Bloodwing Nocturne')
      + (panelMastery >= 115 ? 30 * four('Branch & Blade Song') : 0);
    const bonus = physical + enginePhysical + 10 * (two('Fanged Metal') + two('White Water Ballad')) + 15 * four('Thorned Rose');
    const defense = Math.max(0, 952.8 * (1 - Math.min(100, penRatio + 8 * two('Puffer Electro')) / 100) - pen);
    return combatAtk * exMultiplier * (1 + Math.min(100, crit) * critDmg / 10000)
      * (1 + bonus / 100) * 794 / (794 + defense);
  }

  return {
    name: 'Billy', vector, damage, weights: null, idealSets: [], monotone: true,
    strictDamageDimension: 0, damageSets: relevantSets,
    setKey: counts => relevantSets.map(set => Math.min(2, Math.floor((counts[set] ?? 0) / 2))).join(''),
    benchmark: 'Billy’s solo Clearance Time EX Special against one unstunned target at point-blank range from the front. Neutral Physical resistance and 952.8 DEF. Billy is level 60 and starts standing with enough Energy. He has spent 12 seconds on-field with no prior attacks, dodges, anomalies, or teammate buffs. M3 and M5 raise the skill level. M4 grants the maximum 32-point CRIT Rate bonus on this shot.',
    setAssumptions: 'Entry buffs have expired. Bonuses applied on EX use are active for the shot. Bonuses triggered by landing this hit affect later attacks. Starlight Engine and its Replica retain their panel stats. Steel Cushion contributes its unconditional Physical bonus. Uses the base kit without Potential Awakening.',
  };
}
