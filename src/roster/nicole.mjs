import {directPanel,panelSets} from './direct-panel.mjs';

const sets=[...panelSets,'Shining Aria','The Sky Ablaze','Moonlight Lullaby','Yunkui Tales'];
export function createNicoleModel(gear) {
  const {panel,vector,engineId,cinema,rank}=directPanel(gear,1031,'Nicole','Ether',[13103,13002,13115]);
  const motion=cinema>=5?5.09:cinema>=3?4.698:4.306;
  const kaboom=engineId===13115?[.025,.028,.032,.036,.04][rank]:0;
  function damage(v,counts) {
    const {baseAtk,rate,critDmg,pen,two,four}=panel(v,counts);
    const atk=baseAtk*(1+kaboom+.25*four('Hormone Punk')+.10*four('The Sky Ablaze'));
    const effectiveCrit=Math.min(100,rate+4*four('Yunkui Tales'));
    const critFactor=1+effectiveCrit*(critDmg+30*four('The Sky Ablaze'))/10000;
    const boost=v[4]+(cinema>=1?16:0)+10*(two('Chaotic Metal')+two('Shining Aria')+two('The Sky Ablaze'))+
      15*four('Thorned Rose')+18*four('Moonlight Lullaby');
    const enemyDef=Math.max(0,952.8*.6*(1-pen)-v[6]);
    return atk*motion*critFactor*(1+boost/100)*794/(794+enemyDef);
  }
  return {name:'Nicole',vector,damage,classic:null,weights:null,idealSets:[],monotone:true,strictDamageDimension:0,damageSets:sets,
    setKey:counts=>sets.map(s=>(counts[s]??0)>=4?2:(counts[s]??0)>=2?1:0).join(''),
    benchmark:'Expected first charge hit of Nicole’s EX Special, Stuffed Sugarcoated Bullet, against an unstunned target with neutral Ether resistance and 952.8 DEF. A preceding noncritical enhanced bullet applied her own 40% DEF reduction. No prior EX, energy field, Chain Attack, Ultimate or teammate. Max agent, engine, Core and skills. Excludes later bombard and energy-field hits.',
    setAssumptions:'The charge hit lands six seconds after entering combat. Its EX activation effects and first Yunkui Tales stack are active. Nicole supplies one Kaboom stack through her earlier bullet. The Vault’s on-hit debuff and M6 field stacks have yet to trigger. Nicole’s teammate-dependent Ether bonus is inactive.'};
}
