import {directPanel,panelSets} from './direct-panel.mjs';

const sets=[...panelSets,'Fanged Metal','White Water Ballad',"Dawn's Bloom",'Polar Metal'];

export function createCorinModel(gear) {
  const {panel,vector,engineId,cinema,rank}=directPanel(gear,1061,'Corin','Physical',[13001,13004,13106,14102]);
  const motion=cinema>=5?1.945:cinema>=3?1.795:1.645;
  const engineDmg=engineId===14102?[20,25,30,35,40][rank]:0;
  function damage(v,counts) {
    const {baseAtk,rate,critDmg,pen,two,four}=panel(v,counts);
    const entryAtk=baseAtk*(1+.25*four('Hormone Punk'));
    const boost=engineDmg+v[4]+10*(two('Fanged Metal')+two('White Water Ballad'))+
      15*two("Dawn's Bloom")+20*(four("Dawn's Bloom")+four('Polar Metal'))+15*four('Thorned Rose');
    const enemyDef=Math.max(0,952.8*(1-pen)-v[6]);
    return entryAtk*motion*(1+Math.min(100,rate)*critDmg/10000)*(1+boost/100)*794/(794+enemyDef);
  }
  return {name:'Corin',vector,damage,weights:null,classic:null,idealSets:[],monotone:true,strictDamageDimension:0,damageSets:sets,
    setKey:counts=>sets.map(s=>(counts[s]??0)>=4?2:(counts[s]??0)>=2?1:0).join(''),
    benchmark:'Expected damage of Corin’s first Wipeout Basic Attack, from the front immediately after entering combat. Both agent and engine are level 60 with max Core and skills. The target has neutral Physical resistance, 952.8 DEF and no stun. No teammate, prior EX, anomaly, extended slash, or on-hit stacks.',
    setAssumptions:'Basic Attack, Physical DMG, unconditional stat bonuses and Hormone Punk’s entry effect are active. Bonuses requiring earlier attacks, Ether Veil, an Ultimate, attribute anomaly, teammate or stun are inactive. This is an opening-hit benchmark.'};
}
