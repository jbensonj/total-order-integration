import {directPanel,panelSets} from './direct-panel.mjs';
const sets=[...panelSets,'Inferno Metal','Chaos Jazz','The Sky Ablaze','Yunkui Tales','Swing Jazz'];

export function createBenModel(gear) {
  const {vector,panel,engineId,cinema,rank}=directPanel(gear,1121,'Ben','Fire',[13112,13007,13010,13011,14107]);
  const motion=cinema>=5?38.84:cinema>=3?35.852:32.864;
  const dodgeBuff=engineId===14107?[18,22.5,27,31.5,36][rank]:0;
  function damage(v,counts) {
    const {baseAtk,baseDef,rate,critDmg,pen,two,four}=panel(v,counts);
    // Max-Core Guardian converts initial DEF into initial ATK. On-cast combat
    // ATK modifiers apply after that conversion.
    const initialAtk=baseAtk+.8*baseDef;
    const atk=initialAtk*(1+.25*four('Hormone Punk')+.15*four('Puffer Electro')+.1*four('The Sky Ablaze'));
    const effectiveCrit=Math.min(100,rate+4*four('Yunkui Tales'));
    const boost=v[4]+dodgeBuff+10*two('Inferno Metal')+15*(four('Chaos Jazz')+four('Thorned Rose')+four('Swing Jazz'))+20*four('Puffer Electro');
    const enemyDef=Math.max(0,952.8*(1-pen)-v[6]);
    return atk*motion*(1+effectiveCrit*critDmg/10000)*(1+boost/100)*794/(794+enemyDef);
  }
  return {name:'Ben',vector,damage,classic:null,weights:null,idealSets:[],monotone:true,strictDamageDimension:0,damageSets:sets,
    setKey:counts=>sets.map(s=>(counts[s]??0)>=4?2:(counts[s]??0)>=2?1:0).join(''),
    benchmark:'Expected damage of Ben’s Complete Payback Ultimate against an unstunned target with neutral Fire resistance and 952.8 DEF. He enters with full Decibels and uses a Perfect Dodge before striking, without taking damage, shielding or blocking. Max scales include Guardian’s 80% initial DEF-to-ATK conversion. Solo, max agent, engine and skill levels, no preceding anomaly.',
    setAssumptions:'On-entry and Ultimate-activation bonuses are active. Ben can trigger Tusks of Fury himself by dodging. Big Cylinder’s retaliation needs an incoming hit and is inactive. His additional ability requires a teammate.'};
}
