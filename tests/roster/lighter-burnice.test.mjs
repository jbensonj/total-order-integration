import assert from 'node:assert/strict';
import test from 'node:test';
import {modelFor} from '../../src/optimizer/models.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';
import {createBurniceModel} from '../../src/roster/burnice.mjs';

const lighter = {id:1161, owner:'Lighter', mindscape:'M0', w_engine_id:14116, w_engine:'Blazing Laurel', refinement:'R1'};
const burnice = {id:1171, owner:'Burnice', mindscape:'M0', w_engine_id:14117, w_engine:'Flamemaker Shaker', refinement:'R1'};
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, actual + ' vs ' + expected);
const mitigation = 794 / (794 + 952.8);

test('Lighter’s solo opening Ultimate uses each verified skill level and no Wilt or team buffs', () => {
  for (const [m, multiplier] of [30.161,30.161,30.161,32.903,32.903,35.645].entries()) {
    for (let r = 1; r <= 5; r++) {
      const model = modelFor({...lighter, mindscape:'M' + m, refinement:'R' + r});
      close(model.damage(Array(9).fill(0), {}), (797 + 713) * multiplier * 1.025 * mitigation);
    }
  }
  assert.throws(() => modelFor({...lighter, mindscape:'M6'}), /no validated|unavailable/i);
});

test('Burnice’s sustained single-nozzle Burn uses all five refinement values for each engine', () => {
  for (let r = 0; r < 5; r++) {
    const configurations = [
      [14117, 'Flamemaker Shaker', 1576 * 1.3, 120 + [50,62,75,87,100][r], [1.35,1.44,1.52,1.61,1.70][r]],
      [13008, 'Weeping Gemini', 1457 * 1.25, 120 + [30,34,38,42,46][r], 1],
      [13009, 'Electro-Lip Gloss', 1457 * [1.10,1.115,1.13,1.145,1.16][r], 195, [1.15,1.175,1.20,1.225,1.25][r]],
    ];
    for (const [id, name, attack, ap, bonus] of configurations) {
      for (let m = 0; m <= 6; m++) {
        const model = createBurniceModel({...burnice, w_engine_id:id, w_engine:name, mindscape:'M'+m, refinement:'R'+(r+1)});
        close(model.damage([0,0,0,0,0], {}), .50 * 2 * attack * ap / 100 * bonus * mitigation);
      }
    }
  }
});

test('Burn buildup respects the selected EX set window and all six-slot searches use the registered models', () => {
  const model = modelFor(burnice);
  const v = [316,92,30,0,0];
  const attack = 1576 * 1.30 + 316;
  const ap = 120 + 50 + 92;
  for (const [set, extraAtk, extraAp, extraBonus] of [
    ['Woodpecker Electro',.09,0,0], ['The Sky Ablaze',.1,0,0], ['Wuthering Salon',0,50,0],
    ["Phaethon's Melody",0,45,0], ['Chaos Jazz',0,30,.15], ['Feathered Fate',0,30,0],
  ]) {
    close(model.damage(v, {[set]:4}), attack * (1 + extraAtk) * (ap + extraAp) / 100 * (1.65 + extraBonus) * mitigation);
  }
  const piece=(slot,id,stat,value)=>({slot,id,scan_index:slot,level:15,rarity:'S',set:'Soul Rock',main:{stat,value},substats:[]});
  const inv=[piece(1,'a','HP',2200),piece(2,'b','ATK',316),piece(3,'c','DEF',184),piece(4,'ap','Anomaly Proficiency',92),
    piece(4,'crit','CRIT Rate',24),piece(5,'e','Fire DMG',30),piece(6,'f','ATK%',30)];
  assert.equal(findBuilds(inv,model).damage.pieces[3].id, 'ap');
  assert.equal(findBuilds(inv,modelFor(lighter)).damage.pieces[3].id, 'crit');
});
