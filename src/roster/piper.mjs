import {agentStats, engineStats} from './max-stats.mjs';

const four = 'Fanged Metal';
const pairs = ["Phaethon's Melody",'Feathered Fate','Freedom Blues','Chaos Jazz'];
const idealSets = [four,...pairs];
const weights = {'Anomaly Proficiency':10,'ATK%':5.5,ATK:2.5,PEN:2.5,'CRIT Rate':2,'CRIT DMG':.4};
const mains = [['HP'],['ATK'],['DEF'],['Anomaly Proficiency'],['Physical DMG','PEN Ratio'],['Anomaly Mastery','ATK%','Energy Regen']];
const sets = ['Freedom Blues','Chaos Jazz','Feathered Fate','Hormone Punk','Astral Voice',
  'Fanged Metal','White Water Ballad','Thorned Rose','Puffer Electro'];

export function createPiperModel(gear) {
  const id = Number(gear.w_engine_id);
  const [specialty,primary,base,secondary,bonus] = engineStats[id];
  if (specialty === 'Anomaly' && ![13003,13008,13128].includes(id)) {
    throw new RangeError('Piper’s opening Assault supports Rainforest Gourmet, Weeping Gemini and Roaring Ride.');
  }
  const [, , atk, , , , , ap] = agentStats[1281];
  const baseAtk = atk + (primary === 12101 ? base : 0);
  const dims = ['ATK','Anomaly Proficiency','Physical DMG','PEN Ratio','PEN'];
  function vector(disc) {
    const v = Array(dims.length).fill(0);
    for (const {stat,value} of [disc.main,...disc.substats]) {
      const index = dims.indexOf(stat);
      if (index >= 0) v[index] += value;
      if (stat === 'ATK%') v[0] += baseAtk * value / 100;
    }
    return v;
  }
  function damage(v,counts) {
    const pair = set => Number((counts[set] ?? 0) >= 2);
    const full = set => Number((counts[set] ?? 0) >= 4);
    const proficiency = ap + v[1] + (secondary === 31203 ? bonus : 0) +
      30 * (pair('Freedom Blues') + pair('Feathered Fate') + pair('Chaos Jazz')) + 50 * full('Feathered Fate');
    const panelAtk = baseAtk * (1 + (secondary === 12102 ? bonus/10000 : 0) + .1 * (pair('Hormone Punk') + pair('Astral Voice'))) + v[0];
    const combatAtk = panelAtk * (1 + .25 * full('Hormone Punk'));
    const physical = v[2] + 10 * (pair('Fanged Metal') + pair('White Water Ballad')) + 15 * full('Thorned Rose');
    const pen = (secondary === 23103 ? bonus / 100 : 0) + v[3] + 8 * pair('Puffer Electro');
    const effectiveDef = Math.max(0,952.8 * (1 - Math.min(100,pen) / 100) - v[4]);
    return 7.13 * 2 * combatAtk * proficiency / 100 * (1 + physical / 100) * 794 / (794 + effectiveDef);
  }
  const classicBase = id === 13128 ? 42.4 : id === 13008 ? 42.8 : null;
  const classic = classicBase === null ? undefined : (_v,counts,points) =>
    counts[four] === 4 && pairs.some(set => counts[set] === 2) ? classicBase + points / 10 : null;
  return {name:'Piper', vector, damage, weights, idealSets, monotone:true, strictDamageDimension:0,
    damageSets:sets, setKey:counts=>sets.map(s=>counts[s]>=4?2:counts[s]>=2?1:0).join(''),
    classic, classicSets:{four,pairs}, classicLimit:points => classicBase + points / 10,
    eligibleClassic:disc=>disc.level===15 && disc.rarity==='S' && idealSets.includes(disc.set) && mains[disc.slot-1]?.includes(disc.main.stat),
    benchmark:'First solo Assault on an unstunned, neutral target with 952.8 DEF. All buildup comes from non-EX Tire Spin in the same entry-buff window, with no previous Assault or energy spent. Spin motion damage, Power buildup speed and teammate bonuses are excluded. Mindscape and refinement do not change this isolated proc for these engines.'};
}
