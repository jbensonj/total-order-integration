import test from 'node:test';
import assert from 'node:assert/strict';
import {getAgentModel, releasedAgents} from '../../src/roster/index.mjs';
import {agentNames,engineNames} from '../../src/roster/catalog.mjs';

function gear(id, engineId, mindscape=0, refinement=1) {
  return {id,owner:agentNames[id],w_engine_id:engineId,w_engine:engineNames[engineId],
    mindscape:`M${mindscape}`,refinement:`R${refinement}`};
}
function close(a,b) { assert.ok(Math.abs(a-b)<1e-6, `${a} vs ${b}`); }
const noDiscStats = Array(9).fill(0);

test('release catalog agrees with 3.4 phase I and rejects missing or future equipment',()=>{
  assert.equal(releasedAgents.length,64);
  assert.equal(engineNames[14160],'Dragonfire Mirage');
  assert.equal(agentNames[1661],'Robin');
  assert.equal(agentNames[1651],undefined);
  assert.equal(engineNames[14165],undefined);
  assert.throws(()=>getAgentModel({...gear(1011,13005),mindscape:null}),/Mindscape/);
  assert.throws(()=>getAgentModel(gear(9999,13005)),/validated/);
});

test('Anby, Nekomata, Ellen: independently observed full-credit Classic totals',()=>{
  const anby=getAgentModel(gear(1011,13005,6));
  for(const [major,minor,score] of [[43,3,88.2],[41,4,86.6],[37,7,83.8]]) {
    close(anby.classic(noDiscStats,{'King of the Summit':4,'Shockstar Disco':2},10*major+4*minor),score);
  }
  const neko=getAgentModel(gear(1021,14102,4));
  close(neko.classic(noDiscStats,{'Woodpecker Electro':4,'Branch & Blade Song':2},10*44+4*5),90);
  close(neko.classic(noDiscStats,{'Woodpecker Electro':4,'Branch & Blade Song':2},10*41+4*7),87.8);
  const ellen=getAgentModel(gear(1191,14129,1));
  close(ellen.classic(noDiscStats,{'Hormone Punk':4,'Astral Voice':2},10*44+4*6),90.4);
  close(ellen.classic(noDiscStats,{'Hormone Punk':4,'Astral Voice':2},10*45+4*2),89.8);
  assert.equal(ellen.classic(noDiscStats,{'Shockstar Disco':6},400),null);
  assert.equal(neko.eligibleClassic({rarity:'S',level:15,slot:5,set:'Woodpecker Electro',main:{stat:'Physical DMG'}}),false);
});

test('Yixuan Classic matches held-out weights and her own in-combat CR cap',()=>{
  const m=getAgentModel(gear(1371,14137,1));
  const c={'Yunkui Tales':4,'Branch & Blade Song':2};
  const sums=[[[31,13,5,1,1],85.6],[[33,11,3,1,0],85.45],[[33,11,1,1,2],85.05],[[32,11,3,2,2],85]];
  for(const [[crit,hpPct,atkPct,hp,atk],score] of sums) {
    close(m.classic(noDiscStats,c,crit*10+hpPct*m.weights['HP%']+atkPct*m.weights['ATK%']+hp*m.weights.HP+atk*m.weights.ATK),score);
  }
  const v=[...noDiscStats]; v[3]=41.4; // 19.4 + 41.4 + 20 + 12 + 10 = 102.8
  close(m.classic(v,c,422),86.2-2.8/2.4);
});

test('Claret cap and roll weights match three public breakdowns including an overcap',()=>{
  const m=getAgentModel(gear(1611,14161));
  const c={'Thorned Rose':4,'Woodpecker Electro':2};
  for(const [[defPct,cr,cd,pen,def],combatRate,score] of [
    [[19,12,11,5,1],201.58,86.1-1.58/2.4],[[11,19,12,3,3],196.06,85.4],[[8,22,8,4,8],196.54,85.2],
  ]) {
    const v=[1600,combatRate-(33.8+17.5+8+25+16+30),0,0,0];
    const p=defPct*m.weights['DEF%']+cr*m.weights['CRIT Rate']+cd*m.weights['CRIT DMG']+pen*m.weights.PEN+def*m.weights.DEF;
    close(m.classic(v,c,p),score);
  }
});

test('solo direct, Sheer, Sharp and skill-level branches have independent numeric controls',()=>{
  const z=noDiscStats;
  const anby=getAgentModel(gear(1011,13005));
  close(anby.damage(z,{}),(658+594)*30.262*1.025*794/(794+952.8));
  const neko=getAgentModel(gear(1021,14102,1));
  close(neko.damage(z,{}),(910+684)*31.43*(1+.434*.50)*1.45*1.16*794/(794+952.8));
  const ellen=getAgentModel(gear(1191,14119,5));
  close(ellen.damage(z,{}),(938+713)*(18.908+15*1.719)*(1+.434*1.5)*1.25*794/(794+952.8));
  const yixuan=getAgentModel(gear(1371,14137));
  close(yixuan.damage(z,{}),(.3*(872+743)+.1*8373*1.3)*(18.534+11*1.685)*(1+.394*.5)*1.76*1.2);
  const claret=getAgentModel(gear(1611,14161));
  close(claret.damage([0,0,0,0,0],{}),(441+431)*1.48*1.094*(1+.763*1.5)*1.15*794/(794+952.8));
});
