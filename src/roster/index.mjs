import {agentNames} from './catalog.mjs';

export {agentNames, engineNames} from './catalog.mjs';

export const releasedAgents = Object.freeze(Object.entries(agentNames).map(([id, name]) =>
  Object.freeze({
    id: Number(id),
    name,
    classic: name === 'Sunbringer' ? 'Estimated Classic, full-credit domain' : 'Awaiting score validation',
    damage: name === 'Sunbringer' ? 'Solo Sharp benchmark' : 'Awaiting solo benchmark',
  })
));

export function getAgentModel(gear) {
  const name = agentNames[gear?.id] ?? gear?.owner ?? 'This agent';
  throw new RangeError(`${name} has no validated build objective for this equipment yet.`);
}
