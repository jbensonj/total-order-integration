import test from 'node:test';
import assert from 'node:assert/strict';
import {createGraceModel} from '../../src/roster/grace.mjs';
import {modelFor} from '../../src/optimizer/models.mjs';
import {findBuilds} from '../../src/optimizer/search.mjs';

const grace={id:1181,owner:'Grace',mindscape:'M0',w_engine_id:13008,w_engine:'Weeping Gemini',refinement:'R1'};
const zhu={id:1241,owner:'Zhu Yuan',mindscape:'M0',w_engine_id:14124,w_engine:'Riot Suppressor Mark VI',refinement:'R1'};
const def=794/(794+952.8);
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' vs '+expected);

test('Grace snapshots one Shock tick, including one existing Gemini stack, direct M2 RES reduction, and full-build stats',()=>{
  const zero=[0,0,0,0,0], base=825+594;
  for (const r of [1,2,3,4,5]) {
    const model=createGraceModel({...grace,refinement:'R'+r});
    close(model.damage(zero,{}),1.25*base*1.25*((116+[30,34,38,42,46][r-1])/100)*2*def);
  }
  const m2=createGraceModel({...grace,mindscape:'M2'});
  close(m2.damage(zero,{}),createGraceModel(grace).damage(zero,{})*1.085);
  close(m2.damage([316,92,30,24,18],{'Thunder Metal':4,'Freedom Blues':2}),
    1.25*(base*1.25+316)*1.28*(116+30+92+30)/100*2*1.4*794/(794+952.8*.76-18)*1.085);
});

test('Grace evaluates conditional engines and excludes unrelated CRIT and buildup-speed stats',()=>{
  const zero=[0,0,0,0,0];
  const gourmet=createGraceModel({...grace,w_engine_id:13003,w_engine:'Rainforest Gourmet',refinement:'R5'});
  close(gourmet.damage(zero,{}),1.25*(825+594)*(116+75)/100*2*def);
  const gloss=createGraceModel({...grace,w_engine_id:13009,w_engine:'Electro-Lip Gloss',refinement:'R5'});
  close(gloss.damage(zero,{}),gourmet.damage(zero,{})*1.16*1.25);
  assert.deepEqual(gloss.vector({main:{stat:'Anomaly Mastery',value:30},substats:[{stat:'CRIT Rate',value:12.0}]}),zero);
  for (const [i,ap] of [25,31,37,43,50].entries()) {
    const compiler=createGraceModel({...grace,w_engine_id:14118,w_engine:'Fusion Compiler',refinement:'R'+(i+1)});
    close(compiler.damage([316,0,0,0,0],{'Thunder Metal':4}),
      1.25*(825+684+316)*(1+.28+[.12,.15,.18,.21,.24][i])*(116+3*ap)/100*2*1.1*794/(794+952.8*.76));
  }
  assert.throws(()=>createGraceModel({...grace,w_engine_id:14120,w_engine:'Zanshin Herb Case'}),/supports/);
});

test('Zhu Yuan scores her actual front-facing solo Ultimate by cinema and signature refinement',()=>{
  for (const [cinema,scalar] of [['M0',39.554],['M2',39.554],['M3',43.15],['M4',43.15],['M6',46.746]]) {
    for (const [i,passiveCrit] of [15,18.8,22.6,26.4,30].entries()) {
      const model=modelFor({...zhu,mindscape:cinema,refinement:'R'+(i+1)});
      close(model.damage(Array(9).fill(0),{}),(919+713)*scalar*(1+(5+passiveCrit)/100*(.788+.48))*def);
    }
  }
});

test('normal inventory search chooses distinct slot 4 stats for a solo Shock and an Ether Ultimate',()=>{
  const piece=(id,slot,stat,value)=>({id,slot,scan_index:slot,level:15,rarity:'S',set:'Soul Rock',main:{stat,value},substats:[]});
  const inv=[piece('1',1,'HP',2200),piece('2',2,'ATK',316),piece('3',3,'DEF',184),
    piece('4-ap',4,'Anomaly Proficiency',92),piece('4-crit',4,'CRIT Rate',24),
    piece('5',5,'PEN Ratio',24),piece('6',6,'ATK%',30)];
  assert.equal(findBuilds(inv,modelFor(grace)).damage.pieces[3].id,'4-ap');
  assert.equal(findBuilds(inv,modelFor(zhu)).damage.pieces[3].id,'4-crit');
});
