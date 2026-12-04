import test from 'node:test';
import assert from 'node:assert/strict';
import { createBillyModel } from '../../src/roster/billy.mjs';
import { modelFor } from '../../src/optimizer/models.mjs';
import { findBuilds } from '../../src/optimizer/search.mjs';

const gear = {id:1081,owner:'Billy',mindscape:'M0',w_engine:'Starlight Engine Replica',w_engine_id:13108,refinement:'R1'};
const zero = Array(8).fill(0);
const defense = 794 / (794 + 952.8);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, actual + ' vs ' + expected);

test('Clearance Time uses the actual skill scalar, cinema, engine panel and point-blank bonus', () => {
  const check = (mindscape, scalar, crit) => close(createBillyModel({...gear,mindscape}).damage(zero, {}),
    (787 + 624) * 1.25 * scalar * (1 + crit * .5) * defense);
  check('M0', 10.883, .194);
  check('M3', 11.873, .194);
  check('M4', 11.873, .514);
  check('M6', 12.863, .514);
  for (const r of [1,2,3,4,5]) {
    const model = createBillyModel({...gear,w_engine:'Steel Cushion',w_engine_id:14102,refinement:'R'+r});
    close(model.damage(zero, {}), (787+684) * 10.883 * (1+.434*.5) * (1+(20+5*(r-1))/100) * defense);
  }
  assert.throws(() => createBillyModel({...gear,refinement:null}), /refinement/);
  assert.throws(() => createBillyModel({...gear,w_engine_id:14001}), /supports/);
});

test('first EX distinguishes set thresholds, cast bonuses and hit-triggered effects', () => {
  const model=createBillyModel(gear);
  const base=model.damage(zero,{});
  close(model.damage(zero,{'The Sky Ablaze':4}),base*1.10);
  close(model.damage(zero,{'Fanged Metal':4}),base*1.10);
  close(model.damage(zero,{'Woodpecker Electro':4}),model.damage(zero,{'Woodpecker Electro':2}));
  const branch={'Branch & Blade Song':4};
  const threshold=Array(8).fill(0);
  threshold[7]=24.9;
  const before=model.damage(threshold,branch);
  threshold[7]=25;
  close(model.damage(threshold,branch)/before,(1+.194*.96)/(1+.194*.66));
});

test('the disc search changes slot 4 after M4 changes Billy’s crit balance', () => {
  const disc=(slot,id,stat,value,substats=[])=>({slot,id,set:'Freedom Blues',main:{stat,value},substats,
    scan_index:slot*10+(id.endsWith('b') ? 1 : 0),rarity:'S',level:15});
  const inventory=[disc(1,'1','HP',2200,[{stat:'CRIT DMG',value:19.2,rolls:4}]),disc(2,'2','ATK',316),
    disc(3,'3','DEF',184,[{stat:'CRIT DMG',value:19.2,rolls:4}]),disc(4,'4a','CRIT Rate',24),
    disc(4,'4b','CRIT DMG',48),disc(5,'5','Physical DMG',30),disc(6,'6','ATK%',30)];
  const before=findBuilds(inventory,modelFor(gear));
  const after=findBuilds(inventory,modelFor({...gear,mindscape:'M4'}));
  assert.equal(before.damage.pieces[3].id,'4a');
  assert.equal(after.damage.pieces[3].id,'4b');
  assert.equal(after.classic,null);
});
