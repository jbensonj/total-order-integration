import test from 'node:test';
import assert from 'node:assert/strict';
import {getAgentModel, releasedAgents} from '../../src/roster/index.mjs';
import {agentNames,engineNames} from '../../src/roster/catalog.mjs';
import {modelFor} from '../../src/optimizer/models.mjs';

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

test('the published per-objective coverage agrees with the actual modelFor showcase route',()=>{
  for (const agent of releasedAgents) {
    let damage=false, classic=false;
    for (const key of Object.keys(engineNames)) {
      let m;
      try { m=modelFor(gear(agent.id,Number(key))); }
      catch (error) {
        // The registry reports a player-readable reason for an unsupported configuration.
        assert.ok(error instanceof Error && error.message.length>0);
        continue;
      }
      damage ||= typeof m.damage==='function';
      classic ||= typeof m.classic==='function';
      if (damage && classic) break;
    }
    assert.equal(damage,!agent.damage.startsWith('Awaiting'),agent.name+' damage');
    assert.equal(classic,!agent.classic.startsWith('Awaiting'),agent.name+' Classic');
  }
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

test('Soldier 11: The Brimstone full-credit Classic score matches three public totals',()=>{
  const m=getAgentModel(gear(1041,14104,2,4));
  const c={'Woodpecker Electro':4,'Branch & Blade Song':2};
  for (const [major,minor,expected] of [[44,4,89.6],[43,6,89.4],[44,3,89.2]]) {
    close(m.classic(noDiscStats,c,major*m.weights['ATK%']+minor*m.weights.PEN),expected);
  }
});

test('Corin uses her own observed 75%-credit Housekeeper baseline and direct-panel CR dimension',()=>{
  const m=getAgentModel(gear(1061,13106,6,5));
  const counts={'Hormone Punk':4,'Fanged Metal':2};
  const v=[0,0,40,95,0,0,0,0];
  for(const [major,minor,score] of [[42,2,84.8],[40,4,83.6],[39,4,82.6]]) {
    close(m.classic(v,counts,major*10+minor*4), score);
  }
  assert.equal(m.classic([0,0,100,0,0,0,0,0],counts,420),null);
});

test('Billy: Starlight Engine Replica full-credit Classic uses the observed ranged cohort',()=>{
  const m=getAgentModel(gear(1081,13108,6,5));
  const c={'Woodpecker Electro':4,'Puffer Electro':2};
  for (const [major,minor,score] of [[44,3,89.2],[42,6,88.4],[42,2,86.8]]) {
    close(m.classic([0,0,40,110,0,0,0,0],c,major*10+minor*4),score);
  }
});

test('Zhu Yuan: three full-credit Classic builds with Riot Suppressor Mark VI',()=>{
  const m=getAgentModel(gear(1241,14124));
  const c={'The Sky Ablaze':4,'Branch & Blade Song':2};
  for (const [major,minor,score] of [[42,5,88],[42,4,87.6],[43,1,87.4]]) {
    close(m.classic(noDiscStats,c,major*10+minor*4),score);
  }
});

test('Jane: Sharpened Stinger Classic includes small CR and CD rolls independently of Assault CRIT',()=>{
  const m=getAgentModel(gear(1261,14126));
  const c={'Fanged Metal':4,'Feathered Fate':2};
  for (const [major,minor,cr,cd,score] of [[38,7,0,3,84.92],[38,6,0,2,84.48],[37,6,4,1,84.24]]) {
    close(m.classic([0,0,120,0,0],c,major*10+minor*4+cr*2+cd*.4),score);
  }
});

test('Grace: Fusion Compiler Classic includes substats that do not affect plain Shock',()=>{
  const m=getAgentModel(gear(1181,14118));
  const c={'Feathered Fate':4,'Freedom Blues':2};
  for (const [major,minor,cr,cd,score] of [[36,7,2,2,83.28],[35,8,1,4,82.56],[33,12,1,1,82.04]]) {
    close(m.classic([0,0,120,0,0],c,major*10+minor*4+cr*2+cd*.4),score);
  }
});

test('Robin: Iridescent Starsong Classic cares about HP% and flat HP',()=>{
  const m=getAgentModel(gear(1661,14166));
  const c={'Bunny in Wonderland':4,'Yunkui Tales':2};
  for(const [hpPct,hp,score] of [[18,8,65.2],[16,11,64.4],[16,10,64]]) {
    close(m.classic(noDiscStats,c,hpPct*m.weights['HP%']+hp*m.weights.HP),score);
  }
});

test('Lycaon: AP carries a separate half-point per roll on the 75%-engine-credit boards',()=>{
  const c={'Astral Voice':4,'Moonlight Lullaby':2};
  for(const [engine,major,minor,ap,score] of [[14110,42,5,1,86.5],[14114,42,3,1,85.7],[14114,38,7,5,85.3]]) {
    const m=getAgentModel(gear(1141,engine));
    close(m.classic(noDiscStats,c,major*10+minor*4+ap*m.weights['Anomaly Proficiency']),score);
  }
});

test('Koleda and Anton have different engine-credit baselines, set rules and cap states',()=>{
  const koleda=getAgentModel(gear(1101,14110));
  for(const [major,minor,score] of [[41,8,87],[41,3,85],[40,4,84.4]]) {
    close(koleda.classic(noDiscStats,{'King of the Summit':4,'Shockstar Disco':2},major*10+minor*4),score);
  }
  const anton=getAgentModel(gear(1111,13004,6,5));
  const sets={'Hormone Punk':4,'Branch & Blade Song':2};
  for(const [major,minor,score] of [[41,7,85.8],[41,2,83.8],[38,3,81.2]]) {
    close(anton.classic(noDiscStats,sets,major*10+minor*4),score);
  }
  assert.equal(anton.classic([0,0,0,90,0,0,0,0,0],sets,400),null);
});

test('a validated Classic profile remains usable when a solo engine benchmark is missing',()=>{
  const m=getAgentModel(gear(1191,14129,1));
  assert.equal(typeof m.damage,'undefined');
  const v=m.vector({main:{stat:'CRIT Rate',value:24},substats:[{stat:'CRIT Rate',value:2.4}]});
  close(v[3],26.4);
  close(m.classic(v,{'Hormone Punk':4,'Astral Voice':2},464),90.4);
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

test('Piper matches two weapon tiers and isolates Assault damage from move damage',()=>{
  const m=getAgentModel(gear(1281,13128,6,5));
  const c={'Fanged Metal':4,'Freedom Blues':2};
  for(const [[ap,atkPct,flatAtkAndPen,cr,cd],expected] of [
    [[19,15,8,3,1],72.29],[[17,16,5,3,4],70.21],[[17,12,11,4,1],69.59],
    [[18,13,6,1,5],69.45],[[18,11,9,3,2],69.38],
  ]) {
    const points=ap*m.weights['Anomaly Proficiency']+atkPct*m.weights['ATK%']+flatAtkAndPen*m.weights.PEN+
      cr*m.weights['CRIT Rate']+cd*m.weights['CRIT DMG'];
    close(m.classic([],c,points),expected);
  }
  const gemini=getAgentModel(gear(1281,13008));
  close(gemini.classic([],c,18*10+12*5.5+8*2.5),69.4);
  close(m.damage([0,0,0,0,0],{}),7.13*2*(758+624)*1.25*1.18*794/(794+952.8));
});
