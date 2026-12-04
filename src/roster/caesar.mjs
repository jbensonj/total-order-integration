import {directPanel,panelSets} from './direct-panel.mjs';
const sets=[...panelSets,'Fanged Metal','White Water Ballad','The Sky Ablaze','Yunkui Tales','Swing Jazz'];

export function createCaesarModel(gear) {
  const {vector,panel,engineId,cinema,rank}=directPanel(gear,1071,'Caesar','Physical',[14107,13112,13007,13010,13011]);
  const skillLevel=12+(cinema>=3?2:0)+(cinema>=5?2:0);
  const motion=20.123+1.83*(skillLevel-1);
  const aegis=cinema>=2?1500:1000;
  const engineAtk=engineId===13010?[.10,.115,.13,.145,.16][rank]:0;
  const dodgeBuff=engineId===14107?[18,22.5,27,31.5,36][rank]:0;
  function damage(v,counts) {
    const {baseAtk,rate,critDmg,pen,two,four}=panel(v,counts);
    const atk=baseAtk*(1+engineAtk+.15*four('Puffer Electro')+.10*four('The Sky Ablaze'))+aegis;
    const effectiveCrit=Math.min(100,rate+4*four('Yunkui Tales'));
    const bonus=v[4]+dodgeBuff+10*(two('Fanged Metal')+two('White Water Ballad'))+15*(four('Swing Jazz')+four('Thorned Rose'))+
      20*four('Puffer Electro');
    const enemyDef=Math.max(0,952.8*(1-pen)-v[6]);
    const resistance=cinema>=1?1.15:1;
    return atk*motion*(1+effectiveCrit*critDmg/10000)*(1+bonus/100)*resistance*794/(794+enemyDef);
  }
  return {name:'Caesar',vector,damage,classic:null,weights:null,idealSets:[],monotone:true,strictDamageDimension:0,damageSets:sets,
    setKey:counts=>sets.map(s=>(counts[s]??0)>=4?2:(counts[s]??0)>=2?1:0).join(''),
    benchmark:'Expected Savage Smash Ultimate with Caesar’s own Radiant Aegis active and the target within 5 m. Unstunned, neutral Physical resistance, 952.8 DEF. A prior solo Ultimate granted the 60-second shield; its shorter buffs expired. Caesar uses a Perfect Dodge before the measured Ultimate. Max agent, engine, Core and skills. No teammates, anomaly or recent EX.',
    setAssumptions:'On-Ultimate set buffs are active and on-entry effects have expired. The snapshot includes shielded Bunny Band ATK or the self-triggered Tusks of Fury buff. The shield supplies 1,000 flat ATK, increased to 1,500 at M2. M1 reduces nearby resistance. Her team-gated damage-taken debuff is inactive.'};
}
