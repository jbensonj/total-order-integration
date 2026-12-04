import rules from '../../src/optimizer/catalog.mjs';
import {mainValue, normalizeInventory} from '../../src/optimizer/inventory.mjs';
const MONUMENT='Monument of the Star', THORNED='Thorned Rose';
function piece(id, slot, set, main, rolls) {
  const substats = Object.entries(rolls).map(([stat, hits]) => ({
    stat, value: hits * rules.sub.S[stat], rolls: hits,
  }));
  return {id, slot, set, rarity:'S', level:15, main: {stat: main, value: mainValue(slot, main, 15)}, substats};
}

const exampleDiscs = [
  piece('1-rose', 1, THORNED, 'HP', {'CRIT Rate':2, DEF:1, 'CRIT DMG':3, 'ATK%':2}),
  piece('2-rose', 2, THORNED, 'ATK', {'DEF%':2, 'CRIT Rate':3, HP:1, 'CRIT DMG':2}),
  piece('3-monument', 3, MONUMENT, 'DEF', {'CRIT DMG':3, ATK:1, 'CRIT Rate':2, 'DEF%':2}),
  piece('3-rose-reserve', 3, THORNED, 'DEF', {'CRIT DMG':3, PEN:1, 'CRIT Rate':2, 'DEF%':2}),
  piece('4-A', 4, MONUMENT, 'CRIT Rate', {'ATK%':1, ATK:2, 'HP%':1, DEF:4}),
  piece('4-B', 4, MONUMENT, 'CRIT Rate', {ATK:2, 'DEF%':1, 'HP%':4, PEN:1}),
  piece('5-A', 5, MONUMENT, 'Fire DMG', {'DEF%':3, DEF:3, 'CRIT DMG':1, 'ATK%':2}),
  piece('5-B', 5, MONUMENT, 'Fire DMG', {ATK:2, PEN:3, 'CRIT Rate':3, DEF:1}),
  piece('6-monument', 6, MONUMENT, 'DEF%', {ATK:1, 'CRIT Rate':3, 'CRIT DMG':3, PEN:1}),
];

export const exampleGear={id:1601, owner:'Sunbringer',mindscape:'M0',w_engine:'Dragonfire Mirage',w_engine_id:14160,refinement:'R1'};
export const exampleInventory=normalizeInventory(exampleDiscs);
export const splitExampleInventory=normalizeInventory(exampleDiscs.map(disc=>{
  if (disc.id==='4-B') return piece(disc.id,4,MONUMENT,'CRIT Rate',{PEN:2,'HP%':2,'ATK%':3,'CRIT DMG':1});
  if (disc.id==='5-B') return piece(disc.id,5,MONUMENT,'Fire DMG',{ATK:1,PEN:2,'CRIT Rate':3,'CRIT DMG':2});
  return disc;
}));
