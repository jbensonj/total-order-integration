import assert from 'node:assert/strict';
import test from 'node:test';
import { modelFor } from '../../src/optimizer/models.mjs';
import { findBuilds } from '../../src/optimizer/search.mjs';

const haru={id:1201,owner:'Harumasa',mindscape:'M0',w_engine:'Zanshin Herb Case',w_engine_id:14120,refinement:'R1'};
const eve={id:1321,owner:'Evelyn',mindscape:'M0',w_engine:'Heartstring Nocturne',w_engine_id:14132,refinement:'R1'};
const zero=Array(9).fill(0);
const match=(a,b)=>assert.ok(Math.abs(a-b) < 1e-7,a+' vs '+b);

test('Harumasa’s first Zanshin applies actual skill level and signature crit, without a Dash buff or anomaly',()=>{
  for (const [m,scalar] of [['M0',39.086],['M2',39.086],['M3',42.64],['M4',42.64],['M6',46.194]]) {
    for (const [i,cr] of [10,11.5,13,14.5,16].entries()) {
      const model=modelFor({...haru,mindscape:m,refinement:'R'+(i+1)});
      match(model.damage(zero,{}),(915+713)*scalar*(1+(.194+cr/100)*.98)*794/(794+952.8));
    }
  }
});

test('bound solo Evelyn uses her own CRIT, two Heartstring stacks and M1 DEF ignore',()=>{
  for(const [i,cd] of [50,57.5,65,72.5,80].entries()) {
    const res=2*[.125,.145,.165,.185,.20][i];
    for(const m of [0,1,2,3,4,5,6]) {
      const model=modelFor({...eve,mindscape:'M'+m,refinement:'R'+(i+1)});
      const crit=(.194+.24+.25);
      const skill=m>=5 ? 47.005 : m>=3 ? 43.389 : 39.773;
      match(model.damage(zero,{}),skill*(929+713)*(m>=2 ? 1.15:1)*(1+crit*(.50+cd/100+(m>=4?.4:0)))*(1+res)*794/(794+952.8*(m? .88:1)));
    }
  }
  const model=modelFor(eve);
  const crPlus=[0,0,0,12,0,0,0,0,0];
  // Crossing 80% solo gives only the normal CRIT contribution.
  match(model.damage(crPlus,{})/model.damage(zero,{}),(1+.804)/(1+.684));
  // M2 is combat ATK on the panel (including flat ATK); Hormone's 25% adds in the same bucket.
  const m2=modelFor({...eve,mindscape:'M2'});
  const m1=modelFor({...eve,mindscape:'M1'});
  const flat=[316,0,0,0,0,0,0,0,0];
  match(m2.damage(flat,{'Hormone Punk':4})/m1.damage(flat,{'Hormone Punk':4}),1.4/1.25);
});

test('shared inventory search picks each attack’s matching element',()=>{
  const d=(id,slot,stat,value)=>({id,slot,scan_index:slot,level:15,rarity:'S',set:'Soul Rock',main:{stat,value},substats:[]});
  const inv=[d('1',1,'HP',2200),d('2',2,'ATK',316),d('3',3,'DEF',184),d('4',4,'CRIT Rate',24),
    d('5e',5,'Electric DMG',30),d('5f',5,'Fire DMG',30),d('6',6,'ATK%',30)];
  assert.equal(findBuilds(inv,modelFor(haru)).damage.pieces[4].id,'5e');
  assert.equal(findBuilds(inv,modelFor(eve)).damage.pieces[4].id,'5f');
});
