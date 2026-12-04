import {agentNames, engineNames} from './catalog.mjs';
import {classicAgentIds, createClassicModel} from './classic.mjs';
import {createSoloModel, soloAgentIds} from './solo.mjs';
import {createBillyModel} from './billy.mjs';
import {createCorinModel} from './corin.mjs';
import {createClaretModel} from './claret.mjs';
import {createJaneModel} from './jane.mjs';
import {createGraceModel} from './grace.mjs';
import {createPiperModel} from './piper.mjs';
import {createNicoleModel} from './nicole.mjs';
import {createBenModel} from './ben.mjs';
import {createRinaModel} from './rina.mjs';
import {createCaesarModel} from './caesar.mjs';
import {createYanagiModel} from './yanagi.mjs';
import {createBurniceModel} from './burnice.mjs';

export {agentNames, engineNames} from './catalog.mjs';

const dedicated = {
  1031: [createNicoleModel, 'Solo first Stuffed Sugarcoated Bullet EX charge hit, supported gear'],
  1061: [createCorinModel, 'Solo Wipeout first Basic hit, supported gear'],
  1071: [createCaesarModel, 'Solo Savage Smash with Radiant Aegis, supported gear'],
  1081: [createBillyModel, 'Solo Clearance Time EX, three supported engines'],
  1121: [createBenModel, 'Solo Complete Payback Ultimate after a Perfect Dodge, supported gear'],
  1171: [createBurniceModel, 'Solo Burn tick after single-nozzle EX buildup, three supported engines'],
  1181: [createGraceModel, 'Solo second Shock tick, four supported engines'],
  1211: [createRinaModel, 'Solo Shoo the Fool recall Basic, supported gear'],
  1221: [createYanagiModel, 'Solo refreshed Shock tick with both stances, supported gear'],
  1261: [createJaneModel, 'Solo first Assault in Passion, supported gear'],
  1281: [createPiperModel, 'Solo first Assault from Tire Spin, supported gear'],
  1611: [createClaretModel, 'Solo Bloodforging Four Forms first strike, Crimson Thirst R1'],
};
const scored = new Set([...classicAgentIds,1281,1601,1611]);

export const releasedAgents = Object.freeze(Object.entries(agentNames).map(([key, name]) => {
  const id = Number(key);
  const benchmark = ({1601:'Solo Sharp benchmark',1131:'Solo Frosted Banner Basic benchmark, supported gear',
    1161:'Solo W-Form Crowned Inferno Ultimate, M0–M5, supported gear'})[id] ?? dedicated[id]?.[1];
  return Object.freeze({id, name,
    classic: scored.has(id) ? 'Estimated Classic, supported gear' : 'Awaiting score validation',
    damage: benchmark ?? (soloAgentIds.includes(id) ? 'Solo Ultimate benchmark, supported gear' : 'Awaiting solo benchmark'),
  });
}));

export function getAgentModel(gear) {
  const id = Number(gear?.id ?? Object.keys(agentNames).find(key => agentNames[key] === gear?.owner));
  const name = agentNames[id] ?? 'This agent';
  const engineId = Number(gear?.w_engine_id ?? Object.keys(engineNames).find(key => engineNames[key] === gear?.w_engine));
  const cinema = /^M([0-6])$/.exec(gear?.mindscape);
  const phase = /^R([1-5])$/.exec(gear?.refinement);
  if (!cinema || !phase || !engineNames[engineId] ||
      (gear.w_engine && engineNames[engineId] !== gear.w_engine) || (agentNames[id] && gear.owner && name !== gear.owner)) {
    throw new RangeError(`The showcase must provide ${name}'s Mindscape, equipped W-Engine and refinement.`);
  }
  const params = [id, engineId, Number(cinema[1]), Number(phase[1])];
  const critIndex = dedicated[id] ? 2 : 3;
  const scoring = createClassicModel(...params, critIndex);
  let solo;
  if (dedicated[id]) {
    const equipment = {...gear,id,owner:name,w_engine_id:engineId,w_engine:engineNames[engineId]};
    try {
      solo = dedicated[id][0](equipment);
    } catch (error) {
      if (!scoring.classic) throw error;
    }
  } else {
    solo = createSoloModel(...params);
  }
  if (!solo && !scoring.classic) {
    throw new RangeError(`${name} has no validated build objective for ${engineNames[engineId]} yet.`);
  }
  function classicVector(disc) {
    const v = Array(critIndex + 1).fill(0);
    v[critIndex] = [disc.main,...disc.substats].filter(line => line.stat === 'CRIT Rate').reduce((sum,line) => sum + line.value, 0);
    return v;
  }
  return {name, weights:null, idealSets:[], vector:classicVector,
    benchmark:`Solo damage is unavailable for ${name} with ${engineNames[engineId]}.`,
    ...solo, ...scoring};
}
