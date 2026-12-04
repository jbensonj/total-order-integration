import {agentNames, engineNames} from './catalog.mjs';
import {classicAgentIds, createClassicModel} from './classic.mjs';
import {createSoloModel, soloAgentIds} from './solo.mjs';
import {createBillyModel} from './billy.mjs';
import {createCorinModel} from './corin.mjs';
import {createClaretModel} from './claret.mjs';
import {createJaneModel} from './jane.mjs';
import {createGraceModel} from './grace.mjs';

export {agentNames, engineNames} from './catalog.mjs';

export const releasedAgents = Object.freeze(Object.entries(agentNames).map(([id, name]) =>
  Object.freeze({
    id: Number(id),
    name,
    classic: name === 'Sunbringer' || name === 'Claret' || classicAgentIds.includes(Number(id)) ? 'Estimated Classic, full-credit domain' : 'Awaiting score validation',
    damage: name === 'Sunbringer' ? 'Solo Sharp benchmark' :
      name === 'Claret' ? 'Solo Bloodforging Four Forms first strike, Crimson Thirst R1' :
      Number(id) === 1081 ? 'Solo Clearance Time EX, three supported engines' :
      Number(id) === 1061 ? 'Solo Wipeout first Basic hit, supported gear' :
      Number(id) === 1261 ? 'Solo first Assault in Passion, supported gear' :
      Number(id) === 1181 ? 'Solo second Shock tick, three supported engines' :
      soloAgentIds.includes(Number(id)) ? 'Solo Ultimate benchmark, supported gear' : 'Awaiting solo benchmark',
  })
));

export function getAgentModel(gear) {
  const id = Number(gear?.id ?? Object.keys(agentNames).find(key => agentNames[key] === gear?.owner));
  const name = agentNames[id] ?? 'This agent';
  const engineId = Number(gear?.w_engine_id ?? Object.keys(engineNames).find(key => engineNames[key] === gear?.w_engine));
  const cinema = /^M([0-6])$/.exec(gear?.mindscape);
  const phase = /^R([1-5])$/.exec(gear?.refinement);
  if (!cinema || !phase || !engineNames[engineId]) {
    throw new RangeError(`The showcase must provide ${name}'s Mindscape, equipped W-Engine and refinement.`);
  }
  const params = [id, engineId, Number(cinema[1]), Number(phase[1])];
  if (id === 1081) return createBillyModel(gear);
  if (id === 1061) return createCorinModel(gear);
  if (id === 1611) return createClaretModel(gear);
  if (id === 1261) return createJaneModel(gear);
  if (id === 1181) return createGraceModel(gear);
  const solo = createSoloModel(...params);
  const scoring = createClassicModel(...params);
  if (!solo && !scoring.classic) {
    throw new RangeError(`${name} has no validated build objective for ${engineNames[engineId]} yet.`);
  }
  const classicVector = disc => [0,0,0,[disc.main,...disc.substats]
    .filter(line => line.stat === 'CRIT Rate').reduce((sum, line) => sum + line.value, 0)];
  return {name, weights:null, idealSets:[], vector:classicVector,
    benchmark:`Solo damage is unavailable for ${name} with ${engineNames[engineId]}.`,
    ...solo, ...scoring};
}
