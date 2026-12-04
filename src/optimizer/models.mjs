import {getAgentModel} from '../roster/index.mjs';
import {sunbringerModel} from './sunbringer.mjs';

export function modelFor(gear) {
  if(gear?.owner==='Sunbringer' || Number(gear?.id)===1601) return sunbringerModel(gear);
  return getAgentModel(gear);
}
