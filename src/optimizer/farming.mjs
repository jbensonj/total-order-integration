import {catalog, mainStats, mainValue, subStats} from './inventory.mjs';
import rules from './catalog.mjs';
import {candidates, legalCounts, possibleCounts, slots, sumVector} from './search.mjs';

export const methods=['Random slot','Select slot','Slot + calibrator','Slot + calibrator + 1 core','Slot + calibrator + 2 cores'];
export const craftCosts = methods.map((_,i)=>({copies:i?6:3,calibrators:i>=2?1:0,cores:Math.max(0,i-2)}));
const factorial=[1,1,2,6,24,120];
function partitions(n) {
  const rows=[];
  for(let a=0;a<=n;a++) for(let b=0;b<=n-a;b++) for(let c=0;c<=n-a-b;c++){
    const d=n-a-b-c;
    rows.push({hits:[a+1,b+1,c+1,d+1],weight:factorial[n]/(factorial[a]*factorial[b]*factorial[c]*factorial[d])});
  }
  return rows;
}
const rolls=[partitions(4),partitions(5)];

function combinations(pool,n) {
  if(!n) return [[]];
  return pool.flatMap((a,i)=>combinations(pool.slice(i+1),n-1).map(rest=>[a,...rest]));
}

function craftCeiling(slot, model) {
  let ceiling=null, points=0;
  for(const main of mainStats(slot)) {
    const piece={slot,level:15,rarity:'S',main:{stat:main,value:mainValue(slot,main,15)},substats:[]};
    const base=model.vector(piece), legal=subStats.filter(s=>s!==main);
    const deltas=legal.map(stat=>model.vector({...piece,substats:[{stat,rolls:1,value:rules.sub.S[stat]}]}).map((v,i)=>v-base[i]));
    const peak=values=>{const xs=values.sort((a,b)=>b-a);return 5*xs[0]+xs.slice(0,4).reduce((a,b)=>a+b,0);};
    const hi=base.map((v,i)=>v+peak(deltas.map(ds=>ds[i])));
    ceiling=ceiling?ceiling.map((v,i)=>Math.max(v,hi[i])):hi;
    points=Math.max(points,peak(legal.map(s=>model.weights?.[s]??0)));
  }
  return {stats:ceiling,points};
}

function betterContext(a,b,goal,model) {
  if(goal==='classic') return model.classicDominates?.(a,b)??false;
  return model.monotone && a.stats.every((v,i)=>v>=b.stats[i]);
}

function companionPools(pools,goal,model,filter) {
  return pools.map(pool=>{
    const grouped=new Map();
    for(const entry of pool){
      const set=entry.disc.set, key=goal==='damage' && !filter?.four && model.damageSets && !model.damageSets.includes(set)?'':set, group=grouped.get(key)??[];
      const c={stats:entry.v,points:entry.points};
      if(group.some(e=>betterContext(e,c,goal,model))) continue;
      for(let j=group.length-1;j>=0;j--) if(betterContext(c,group[j],goal,model)) group.splice(j,1);
      group.push({...entry,...c});grouped.set(key,group);
    }
    return [...grouped.values()].flat();
  });
}

function effectKey(counts,goal,model) {
  const key = goal==='damage' ? model.setKey : model.classicSetKey;
  return key?.(counts) ?? JSON.stringify(Object.entries(counts).sort());
}

function contextsFor(pools,slot,set,goal,model,filter,kept,baseline,craftMax) {
  const groups=new Map();
  const counts={[set]:1};
  const initial=Array(craftMax.stats.length).fill(0);
  const tails=Array(7);
  tails[6]={stats:craftMax.stats,points:craftMax.points,sets:{}};
  for(let i=5;i>=0;i--) {
    const pool=pools[i],next=tails[i+1];
    if(i+1===slot || !pool.length){tails[i]=next;continue;}
    const sets={...next.sets};
    for(const set of new Set(pool.map(e=>e.disc.set))) sets[set]=(sets[set]??0)+1;
    tails[i]={stats:next.stats.map((v,j)=>v+Math.max(...pool.map(e=>e.v[j]))),
      points:next.points+Math.max(...pool.map(e=>e.points)),sets};
  }
  function walk(i,stats,points,reserve) {
    const remaining=6-i-(slot>i?1:0);
    if(!possibleCounts(counts,remaining,filter) || (goal==='classic' && !possibleCounts(counts,remaining,model.classicSets))) return;
    if(goal==='classic' && model.classicLimit?.(points+tails[i].points)<=baseline+1e-8) return;
    if(goal==='damage' && model.monotone) {
      const optimistic={...counts};
      for(const s in tails[i].sets) optimistic[s]=(optimistic[s]??0)+tails[i].sets[s];
      if(model.damage(sumVector(stats,tails[i].stats),optimistic)<=baseline+1e-8) return;
    }
    if(i===6) {
      if(!legalCounts(counts,filter) || (goal==='classic' && !legalCounts(counts,model.classicSets))) return;
      // Only active bonuses affect identical full-build vectors in this model.
      const key=effectKey(counts,goal,model);
      const list=groups.get(key)??[];
      const dominates=(a,b)=>betterContext(a,b,goal,model);
      const row={stats,points,sets:{...counts},reserve};
      if(list.some(other=>dominates(other,row) || (other.points===points && other.stats.every((v,j)=>v===stats[j])))) return;
      for(let j=list.length-1;j>=0;j--) if(dominates(row,list[j])) list.splice(j,1);
      list.push(row); groups.set(key,list);
      return;
    }
    if(i+1===slot) {walk(i+1,stats,points,reserve);return;}
    for(const entry of pools[i]) {
      const d=entry.disc;
      counts[d.set]=(counts[d.set]??0)+1;
      walk(i+1,sumVector(stats,entry.v),points+entry.points,reserve??(kept.has(d.id)?d.id:null));
      if(--counts[d.set]===0) delete counts[d.set];
    }
  }
  walk(0,initial,0,null);
  return [...groups.values()].flat();
}

function distribution(slot,main,model) {
  const legal=subStats.filter(s=>s!==main), rows=[];
  const base={slot,level:15,rarity:'S',main:{stat:main,value:mainValue(slot,main,15)},substats:[]};
  const baseVector=model.vector(base);
  const vectors=Object.fromEntries(legal.map(stat=>[stat,model.vector({...base,
    substats:[{stat,rolls:1,value:rules.sub.S[stat]}]}).map((v,i)=>v-baseVector[i])]));
  const signatures=new Map();
  for(const lines of combinations(legal,4)) {
    const locks=[[],...combinations(lines,1),...combinations(lines,2)].map(lock=>lock.join('|'));
    // Group line sets with the same effective stats. Enhancement probabilities are symmetric.
    const sorted=lines.map(stat=>({v:vectors[stat],p:model.weights?.[stat]??0})).sort((a,b)=>
      JSON.stringify(a).localeCompare(JSON.stringify(b)));
    const key=JSON.stringify(sorted);
    if(!signatures.has(key)){
      const outcomes=rolls.map(partitions=>{
        const compressed=new Map();
        for(const {hits,weight} of partitions){
          const v=[...baseVector];
          let p=0;
          for(let i=0;i<4;i++){
            p+=sorted[i].p*hits[i];
            for(let j=0;j<v.length;j++) v[j]+=sorted[i].v[j]*hits[i];
          }
          const signature=JSON.stringify([p,...v.map(n=>Math.round(n*1e8))]);
          const row=compressed.get(signature)??{v,p,weight:0};
          row.weight+=weight; compressed.set(signature,row);
        }
        return [...compressed.values()];
      });
      signatures.set(key,{outcomes,locks:[]});
      rows.push(signatures.get(key));
    }
    signatures.get(key).locks.push(locks);
  }
  return rows;
}

function improve(outcome,contexts,goal,model,baseline,cache){
  const signature=JSON.stringify([outcome.p,...outcome.v.map(n=>Math.round(n*1e8))]);
  if(cache.has(signature)) return cache.get(signature);
  let result=false;
  for(const c of contexts){
    const v=sumVector(c.stats,outcome.v);
    const metric=goal==='classic'?model.classic(v,c.sets,c.points+outcome.p):model.damage(v,c.sets);
    if(metric!=null && metric>baseline+1e-8) {result=c.reserve??true;break;}
  }
  cache.set(signature,result);
  return result;
}

function evaluate(distribution,contexts,goal,model,baseline) {
  const tally=new Map(),cache=new Map();
  for(const group of distribution) {
    const totals=[0,0], wins=[0,0];
    let reserve=null;
    for(let i=0;i<2;i++) for(const outcome of group.outcomes[i]) {
      const result=improve(outcome,contexts,goal,model,baseline,cache);
      totals[i]+=outcome.weight;
      if(result) wins[i]+=outcome.weight;
      if(typeof result==='string') reserve=result;
    }
    for(const keys of group.locks) for(const key of keys) {
      const row=tally.get(key)??{wins:[0,0],totals:[0,0],reserve:null};
      for(let i=0;i<2;i++) {row.wins[i]+=wins[i];row.totals[i]+=totals[i];}
      row.reserve??=reserve;
      tally.set(key,row);
    }
  }
  return [...tally].map(([key,r])=>({locks:key?key.split('|'):[],odds:r.wins.map((n,i)=>n/r.totals[i]),reserve:r.reserve}));
}

export function routeRanking(routes,start=0) {
  return routes.map(options=>{
    let best=null;
    for(const r of options) if(!best || r.odds[start]>best.odds[start]+1e-12 ||
      (Math.abs(r.odds[start]-best.odds[start])<1e-12 && r.odds[1-start]>best.odds[1-start]+1e-12)) best=r;
    return best;
  });
}

// Owned companions are reselected for each new craft. Every method uses the same baseline.
export function farmingRoutes(discs,model,filter,builds,goal,progress=()=>{}) {
  if(!builds[goal]) return null;
  let sets=filter?.four?[filter.four,...(filter.pairs?.length?filter.pairs:catalog.filter(s=>s!==filter.four))]:
    goal==='classic' && model.classicSets ? [model.classicSets.four,...model.classicSets.pairs]:catalog;
  if(goal==='damage' && !filter?.four && model.damageSets) {
    // The craft source cannot change a bonus for any set omitted from this model.
    const neutral=sets.find(set=>!model.damageSets.includes(set));
    sets=sets.filter(set=>set===neutral || model.damageSets.includes(set));
  }
  const pools=companionPools(candidates(discs,model,filter,{},goal),goal,model,filter),kept=new Set(builds.kept.map(row=>row.piece.id));
  const routes=methods.map(()=>[]),random=new Map();
  const baseline=builds[goal][goal];
  for(const slot of slots){
    const mains=mainStats(slot), dist=new Map(),memo=new Map(),craftMax=craftCeiling(slot,model);
    for(const set of new Set(sets)) {
      const contexts=contextsFor(pools,slot,set,goal,model,filter,kept,baseline,craftMax);
      if(!contexts.length) continue;
      const target={set,slot,locks:[],odds:[0,0],reserve:null};
      for(const main of mains) {
        if(goal==='classic' && model.eligibleClassic && !model.eligibleClassic({set,slot,main:{stat:main},level:15,rarity:'S'})) continue;
        // Equivalent set thresholds have the same probabilities for all outcomes.
        const signature=main+JSON.stringify(contexts.map(c=>[effectKey(c.sets,goal,model),c.points,c.stats,c.reserve]));
        if(!memo.has(signature)) {
          if(!dist.has(main)) dist.set(main,distribution(slot,main,model));
          memo.set(signature,evaluate(dist.get(main),contexts,goal,model,baseline));
        }
        for(const out of memo.get(signature)){
          if(!out.locks.length) {
            for(let i=0;i<2;i++) target.odds[i]+=out.odds[i]/mains.length;
            target.reserve??=out.reserve;
          }
          if(mains.length>1) routes[2+out.locks.length].push({set,slot,main,...out});
        }
      }
      routes[1].push(target);
      const row=random.get(set)??{set,slot:null,locks:[],odds:[0,0],reserve:null};
      for(let i=0;i<2;i++) row.odds[i]+=target.odds[i]/6;
      random.set(set,row);
    }
    progress(slot);
  }
  routes[0]=[...random.values()];
  return [routeRanking(routes,0),routeRanking(routes,1)];
}
