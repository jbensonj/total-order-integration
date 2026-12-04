import {agentStats, engineStats} from './max-stats.mjs';
import {anomalyVector} from './anomaly-vector.mjs';

const sets = ['Hormone Punk', 'Astral Voice', 'Inferno Metal', 'Chaos Jazz', 'Freedom Blues',
  'Feathered Fate', 'Thorned Rose', 'Puffer Electro', 'Woodpecker Electro',
  'The Sky Ablaze', "Phaethon's Melody", 'Wuthering Salon'];

export function createBurniceModel(gear) {
  const engineId = Number(gear.w_engine_id);
  const rank = Number(gear.refinement.slice(1)) - 1;
  if (![13008, 13009, 14117].includes(engineId)) {
    throw new RangeError('Burnice’s solo Burn benchmark supports Weeping Gemini, Electro-Lip Gloss and Flamemaker Shaker.');
  }
  const [, , agentAtk, , , , , agentAp] = agentStats[1171];
  const [, , engineAtk, secondary, value] = engineStats[engineId];
  const baseAtk = agentAtk + engineAtk;
  const panelAtkBonus = secondary === 12102 ? value / 100 : 0;
  const engineAp = (secondary === 31203 ? value : 0) +
    (engineId === 13008 ? [30,34,38,42,46][rank] : 0) +
    (engineId === 14117 ? [50,62,75,87,100][rank] : 0);
  const engineCombatAtk = engineId === 13009 ? [10,11.5,13,14.5,16][rank] : 0;
  const engineDamage = engineId === 13009 ? [15,17.5,20,22.5,25][rank] :
    engineId === 14117 ? 10 * [3.5,4.4,5.2,6.1,7][rank] : 0;

  function damage([addedAtk, addedAp, fire, penRatio, flatPen], counts) {
    const pair = name => Number((counts[name] ?? 0) >= 2);
    const full = name => Number((counts[name] ?? 0) >= 4);
    const panelAtk = baseAtk * (1 + (panelAtkBonus + 10 * (pair('Hormone Punk') + pair('Astral Voice'))) / 100) + addedAtk;
    const attack = panelAtk * (1 + (engineCombatAtk + 9 * full('Woodpecker Electro') + 10 * full('The Sky Ablaze')) / 100);
    const proficiency = agentAp + addedAp + engineAp +
      30 * (pair('Chaos Jazz') + pair('Feathered Fate') + pair('Freedom Blues')) +
      45 * full("Phaethon's Melody") + 50 * full('Wuthering Salon');
    const damageBonus = fire + engineDamage + 10 * pair('Inferno Metal') +
      15 * (full('Chaos Jazz') + full('Thorned Rose'));
    const defense = Math.max(0, 952.8 * (1 - Math.min(100, penRatio + 8 * pair('Puffer Electro')) / 100) - flatPen);
    return .5 * attack * (proficiency / 100) * 2 * (1 + damageBonus / 100) * 794 / (794 + defense);
  }

  return {name:'Burnice', vector:anomalyVector(baseAtk, 'Fire'), damage, weights:null, idealSets:[],
    monotone:true, strictDamageDimension:0, damageSets:sets,
    setKey:counts => sets.map(set => (counts[set] ?? 0) >= 4 ? 2 : (counts[set] ?? 0) >= 2 ? 1 : 0).join(''),
    benchmark:'One tick of Burnice’s second solo Burn. She supplies all Fire buildup with single-nozzle EX attacks on one already-Burning, unstunned enemy with neutral Fire resistance and 952.8 DEF. This measures tick size. No teammates, Double Shot, Afterburn or Potential Awakening.',
    setAssumptions:'Entry buffs have expired. Throughout buildup she maintains ten Flamemaker Shaker stacks if equipped, two recent EX activations and one active Woodpecker EX critical-hit buff if equipped. One prior Burn supplies one Gemini stack. No Basic, dodge, assist or Ultimate effects.'};
}
