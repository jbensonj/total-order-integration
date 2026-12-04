import {agentStats, engineStats} from './max-stats.mjs';
import {supportBenchmark} from './support-benchmarks.mjs';

// Skill multiplier at level 1 and its increment per level (fraction, not percent).
const ultimates = {
  1011: ['Electric', 'Overdrive Engine', 15.126, 1.376],
  1021: ['Physical', 'Claw Smash', 15.711, 1.429],
  1041: ['Fire', 'Bellowing Flame', 21.030, 1.912],
  1101: ['Fire', 'Hammerquake', 15.488, 1.408],
  1111: ['Electric', 'Go Go Go Go Go!', 18.164, 1.652],
  1131: ['Ice', 'Making Rice Cakes (Frosted Banner)', .766, .070],
  1141: ['Ice', 'Mission Complete', 16.941, 1.541],
  1151: ['Fire', 'Walk-Off Home Run!', 17.186, 1.563],
  1161: ['Fire', 'W-Form Crowned Inferno', 15.080, 1.371],
  1201: ['Electric', 'Zanshin', 19.539, 1.777],
  1321: ['Fire', 'Lunalux Garrote – Timbre', 19.885, 1.808],
  1241: ['Ether', 'Max Eradication Mode', 19.776, 1.798],
  1251: ['Electric', 'Eight Sounds of Ganzhou', 16.707, 1.519],
  1271: ['Electric', 'Justice Prevails', 20.243, 1.841],
  1191: ['Ice', 'Endless Winter', 18.908, 1.719],
  1371: ['Ether', 'Qingming Skyshade', 18.534, 1.685],
};

const elementSets = {
  Electric: ['Thunder Metal'],
  Fire: ['Inferno Metal'],
  Physical: ['Fanged Metal', 'White Water Ballad'],
  Ice: ['Polar Metal', 'Notes From the Chained'],
  Ether: ['Chaotic Metal', 'Shining Aria', 'The Sky Ablaze'],
};

// These same-specialty passives have known effects in this particular snapshot.
// Off-specialty engines still supply both panel stats.
const knownPassives = {
  Support: [12004, 12005, 12006, 13113],
  Stun: [13005, 13006, 13101, 14110, 14114, 14125],
  Defense: [13112,13127,14107],
  Attack: [14102, 14119],
  Rupture: [14137],
};
const secondaryNames = {
  12102: 'ATK%', 13102: 'DEF%', 11102: 'HP%', 20103: 'CRIT Rate', 21103: 'CRIT DMG',
  23103: 'PEN Ratio', 31402: 'Anomaly Mastery',
};

export const soloAgentIds = Object.freeze(Object.keys(ultimates).map(Number));

export function createSoloModel(id, engineId, mindscape, refinement) {
  const move = ultimates[id];
  if (!move) return null;
  const [specialty, hp, atk, def, crit, critDmg, mastery] = agentStats[id];
  const engine = engineStats[engineId];
  if (!engine) return null;
  const [engineType, primary, baseValue, secondary, secondaryValue] = engine;
  const passiveActive = specialty === engineType;
  // At M6 an additional Impact-scaling hit can change the winning build.
  // Its attack classification has not been independently verified.
  if (id === 1161 && mindscape === 6) return null;
  // Neither a basic-hit stack (Brimstone) nor a Dodge Counter / Quick Assist
  // trigger (Starlight Engine) occurs before Soldier 11's opening Ultimate.
  const inactiveSoldierPassive = id === 1041 && [14104, 13004].includes(engineId);
  const inactiveAntonPassive = id === 1111 && [13111, 13004].includes(engineId);
  // Riot Suppressor provides its unconditional CRIT; its charged attack applies only to Basic/Dash.
  const supportedZhuEngine = id === 1241 && [13004, 14104, 14124].includes(engineId);
  const supportedHarumasaEngine = id === 1201 && [13004, 14104, 14120].includes(engineId);
  const supportedEvelynEngine = id === 1321 && [13004, 14104, 14132].includes(engineId);
  const supportedLighterEngine = id === 1161 && engineId === 14116;
  if (passiveActive && !supportedLighterEngine && !supportedHarumasaEngine && !supportedEvelynEngine && !supportedZhuEngine && !inactiveSoldierPassive && !inactiveAntonPassive && !knownPassives[specialty].includes(engineId)) return null;
  const [element, moveName, baseMotion, growth] = move;
  const skillLevel = 12 + (mindscape >= 3 ? 2 : 0) + (mindscape >= 5 ? 2 : 0);
  const motion = baseMotion + (skillLevel - 1) * growth;
  const baseAtk = atk + (primary === 12101 ? baseValue : 0);
  const baseDef = def + (primary === 13101 ? baseValue : 0);
  const baseHp = hp + (primary === 11101 ? baseValue : 0);
  const secondaryStat = secondaryNames[secondary];
  const engineBonus = stat => stat === secondaryStat ? secondaryValue / 100 : 0;
  const dimensions = ['ATK', 'DEF', 'HP', 'CRIT Rate', 'CRIT DMG', element + ' DMG', 'PEN Ratio', 'PEN', 'Anomaly Mastery'];
  const rank = refinement - 1;
  const support = supportBenchmark(id,mindscape,skillLevel,engineId,rank);
  const hasPassive = number => passiveActive && engineId === number;
  const evelynBound = id === 1321;
  const heartstring = evelynBound && hasPassive(14132);
  // One Heartstring stack at entry and one on the first Ultimate, both within 30 s.
  const heartstringResIgnore = heartstring ? 2 * [12.5, 14.5, 16.5, 18.5, 20][rank] / 100 : 0;
  const back = id === 1021;
  const sheer = id === 1371;
  const etherStack = hasPassive(14137) ? 2 * [8, 9.2, 10.4, 11.6, 12.8][rank] : 0;
  const sheerBonus = hasPassive(14137) ? 2 * [10, 11.5, 13, 14.5, 16][rank] : 0;
  const combatBonus = hasPassive(13101) && element === 'Electric' ? [15, 17.5, 20, 22, 24][rank] :
    hasPassive(14119) && element === 'Ice' ? [25, 31.5, 38, 44.5, 50][rank] :
    hasPassive(14102) ? (element === 'Physical' ? [20, 25, 30, 35, 40][rank] : 0) +
      (back ? [25, 31.5, 38, 44, 50][rank] : 0) : 0;

  function vector(disc) {
    const values = Array(dimensions.length).fill(0);
    for (const line of [disc.main, ...disc.substats]) {
      const idx = dimensions.indexOf(line.stat);
      if (idx >= 0) values[idx] += line.value;
      if (line.stat === 'ATK%') values[0] += baseAtk * line.value / 100;
      if (line.stat === 'DEF%') values[1] += baseDef * line.value / 100;
      if (line.stat === 'HP%') values[2] += baseHp * line.value / 100;
    }
    return values;
  }

  function damage(v, counts) {
    const two = set => Number((counts[set] ?? 0) >= 2);
    const four = set => Number((counts[set] ?? 0) >= 4);
    const panelAtk = baseAtk * (1 + (engineBonus('ATK%') + 10 * (two('Hormone Punk') + two('Astral Voice'))) / 100) + v[0];
    const panelDef = baseDef * (1 + (engineBonus('DEF%') + 16 * (two('Soul Rock') + two('Thorned Rose') + two('Monument of the Star'))) / 100) + v[1];
    const panelHp = baseHp * (1 + (engineBonus('HP%') + 10 * (two('Yunkui Tales') + two('Bunny in Wonderland'))) / 100) + v[2];
    const panelMastery = mastery * (1 + (engineBonus('Anomaly Mastery') + v[8] + 8 * two("Phaethon's Melody")) / 100);
    const combatAtk = panelAtk * (1 + (evelynBound && mindscape >= 2 ? .15 : 0) + .25 * four('Hormone Punk') + .15 * four('Puffer Electro') + .10 * four('The Sky Ablaze')) + (support?.attack(panelAtk) ?? 0);
    const critRate = crit / 100 + v[3] + engineBonus('CRIT Rate') + (support?.crit ?? 0) +
      (hasPassive(14124) && id === 1241 ? [15,18.8,22.6,26.4,30][rank] : 0) +
      (id === 1201 && hasPassive(14120) ? [10, 11.5, 13, 14.5, 16][rank] : 0) +
      (evelynBound ? 25 : 0) +
      (id === 1111 && mindscape >= 4 ? 10 : 0) +
      (hasPassive(14137) ? [20, 23, 26, 29, 32][rank] : 0) + (sheer && mindscape >= 1 ? 10 : 0) +
      8 * two('Woodpecker Electro') + 12 * four('Monument of the Star') + 4 * four('Yunkui Tales') +
      four('Thorned Rose') * (panelDef >= 1800 ? 16 : panelDef >= 1000 ? 8 : 0);
    const critDamage = critDmg / 100 + v[4] + engineBonus('CRIT DMG') + (support?.critDamage ?? 0) +
      (heartstring ? [50, 57.5, 65, 72.5, 80][rank] : 0) + (evelynBound && mindscape >= 4 ? 40 : 0) +
      16 * two('Branch & Blade Song') + 20 * four('Chaotic Metal') + 30 * four('Bloodwing Nocturne') +
      (panelMastery >= 115 ? 30 * four('Branch & Blade Song') : 0) +
      (element === 'Ether' ? 30 * four('The Sky Ablaze') : 0) +
      (id === 1191 ? 100 : 0) + (back && mindscape >= 6 ? 18 : 0);
    const attribute = elementSets[element].reduce((total, set) => total + 10 * two(set), 0);
    const damageBonus = v[5] + combatBonus + attribute + etherStack + (sheer ? 60 : 0) + (id === 1111 ? 24 : 0) +
      (id === 1131 ? 0 : 20 * four('Puffer Electro')) + (support?.bonus(two,four) ?? 0) +
      15 * four('Swing Jazz') + 15 * four('Thorned Rose') +
      (element === 'Electric' || element === 'Fire' ? 15 * four('Chaos Jazz') : 0);
    const pen = Math.min(100, engineBonus('PEN Ratio') + v[6] + 8 * two('Puffer Electro'));
    const defenseIgnore = evelynBound && mindscape >= 1 ? .12 : 0;
    const effectiveDef = Math.max(0, 952.8 * (1 - defenseIgnore) * (1 - pen / 100) - v[7]);
    const scale = sheer ? (.3 * combatAtk + .1 * panelHp) * (1 + sheerBonus / 100) :
      combatAtk * 794 / (794 + effectiveDef);
    const resist = back && mindscape >= 1 ? 1.16 : sheer && mindscape >= 2 ? 1.15 : (support?.resistance ?? 1);
    return motion * scale * (1 + Math.min(100, critRate) * critDamage / 10000) * (1 + damageBonus / 100) * (resist + heartstringResIgnore);
  }

  const conditions = id === 1201 ? 'Core and Electro Blitz enhance his Dash Attack. The target has no anomaly or stun, and has not been hit by Ha-Oto no Ya. The base-kit Zanshin hit excludes Potential Awakening follow-ups.' :
    evelynBound ? 'Evelyn first lands regular Special Attack: Locked Position to bind the target, then immediately casts Timbre. Her own Binding Seal gives 25% CRIT Rate. Her M4 shield is intact where unlocked. Ambush Point requires a teammate, so its 80% CRIT threshold is inactive.' :
    id === 1241 ? 'Standing frontal hit. No Enhanced Shotshell is consumed by this Ultimate. Tactical Coordination requires another squad member. No pre-existing attacks, Shotshell stacks or engine charges.' : back ? 'Rear hit. No preceding Dodge Counter.' :
    sheer ? 'At entry with Qingming Companion where equipped. Vital View inactive. Excludes separate damage instances.' :
    id === 1191 ? 'No Flash Freeze charges consumed earlier. Sharp-Toothed active on the Ultimate.' :
    id === 1041 ? 'Front hit. Fire Suppression, its Heatwave bonus, and M6 Charge consumption apply to subsequent eligible moves. No earlier Dodge Counter, Basic Attack, or Quick Assist.' :
    id === 1101 ? 'Main solo explosion. No Charge stacks or coordinated attack with Ben. The separate M6 explosion is outside this benchmark.' :
    id === 1111 ? 'The Ultimate is a Piledriver Attack and receives the max-Core bonus. M4 activates his own CRIT Rate buff. No Burst Mode or Shock.' :
    id === 1141 ? 'Opening kicks before any EX Special, Assist Follow-Up or charged attack. The target has no Ice RES reduction or M6 vulnerability stacks.' :
    id === 1161 ? 'No Morale Burst punches, Collapse, Basic Attack, or Assist before the hit. Fighting Spirit requires a teammate. At M6 the separate Blazing Impact proc needs further validation.' :
    id === 1251 ? 'No prior Enchanted Moonlit Blossoms, Subjugation, Ice-Jade Teapot stacks or stun. Qingyi’s additional Impact-to-ATK conversion requires a teammate.' :
    id === 1271 ? 'No prior shield, incoming hit, Assist or Perfect Dodge. Resolve generated by the Ultimate affects later actions. M6 enhances Lightning Strike – Electrified.' :
    support?.conditions ?? 'No earlier attack or Shock proc.';
  return {vector, damage, monotone: true,
    benchmark: support?.benchmark ?? `Solo ${moveName}, skill level ${skillLevel}. Expected ${element} damage from the first Ultimate after entering with full Decibels. Neutral, unstunned target with 952.8 DEF. No teammates, anomaly procs or Potential Awakening. ${evelynBound ? 'One prior binding hit.' : 'No prior hits.'} ${conditions}`};
}
