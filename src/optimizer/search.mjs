export const slots = [1, 2, 3, 4, 5, 6];
export const sumVector = (a, b) => a.map((value, i) => value + b[i]);
export const pointsFor = (piece, model) => piece.substats.reduce(
  (total, line) => total + (model.weights?.[line.stat] ?? 0) * line.rolls, 0);

export function legalCounts(counts, filter) {
  if (!filter?.four) return true;
  return counts[filter.four] === 4 && Object.keys(counts).some(set =>
    set !== filter.four && counts[set] === 2 && (!filter.pairs?.length || filter.pairs.includes(set)));
}

function possibleCounts(counts, remaining, filter) {
  if (!filter?.four) return true;
  if ((counts[filter.four] ?? 0) + remaining < 4 || counts[filter.four] > 4) return false;
  let pair;
  for (const set in counts) {
    if (!counts[set] || set === filter.four) continue;
    if (pair || counts[set] > 2 || (filter.pairs?.length && !filter.pairs.includes(set))) return false;
    pair = set;
  }
  return true;
}

export function describe(pieces, model) {
  const counts = {}, vectors = pieces.map(model.vector);
  for (const p of pieces) counts[p.set] = (counts[p.set] ?? 0) + 1;
  const totals = vectors.reduce(sumVector);
  const points = pieces.reduce((n, d) => n + pointsFor(d, model), 0);
  const classic = pieces.every(d => !model.eligibleClassic || model.eligibleClassic(d))
    ? model.classic?.(totals, counts, points) ?? null : null;
  return {pieces, totals, counts, points, classic, damage:model.damage?.(totals, counts) ?? null};
}

function prefer(next, best, objective,model) {
  if (!Number.isFinite(next[objective])) return false;
  if (!best) return true;
  const keys = objective==='damage' ? ['damage','critGap','classic'] : ['classic','damage','critGap'];
  for (const key of keys) {
    if(key==='critGap' && !model.critGap)continue;
    const a=key==='critGap' ? -model.critGap(next.totals,next.counts) : next[key];
    const b=key==='critGap' ? -model.critGap(best.totals,best.counts) : best[key];
    if (a == null && b == null) continue;
    if (a == null) return false;
    if (b == null) return true;
    if (Math.abs(a-b) > 1e-8) return a > b;
  }
  const slot = next.pieces.findIndex((d, i) => d.id !== best.pieces[i].id);
  return slot >= 0 && next.pieces[slot].scan_index < best.pieces[slot].scan_index;
}

export function candidates(discs, model, filter, pins={}, goal='damage') {
  return slots.map(slot => {
    const group = new Map();
    for (const disc of discs) {
      if (disc.slot !== slot || (pins[slot] && disc.id !== pins[slot])) continue;
      if (filter?.four && filter.pairs?.length && disc.set !== filter.four && !filter.pairs.includes(disc.set)) continue;
      if (goal === 'classic' && model.eligibleClassic && !model.eligibleClassic(disc)) continue;
      const v = model.vector(disc), points = pointsFor(disc, model);
      // Equal inputs have equal objective values across all complements. Retain stable physical identity.
      const key = JSON.stringify([disc.set,v,points,Boolean(model.eligibleClassic?.(disc))]);
      const prev = group.get(key);
      if (!prev || prev.disc.scan_index > disc.scan_index) group.set(key,{disc,v,points});
    }
    return [...group.values()].sort((a,b)=>b.points-a.points || a.disc.scan_index-b.disc.scan_index);
  });
}

function winner(discs, model, filter, pins, goal) {
  if (typeof model[goal] !== 'function') return null;
  let pools = candidates(discs,model,filter,pins,goal);
  if(goal==='damage' && model.monotone && Number.isInteger(model.strictDamageDimension)) {
    // Strict improvement in this uncapped dimension prevents an equal-damage physical tie.
    const equivalent=d=>filter?.four || !model.damageSets || model.damageSets.includes(d.set)?d.set:'';
    pools=pools.map(pool=>pool.filter(entry=>!pool.some(other=>
      equivalent(entry.disc)===equivalent(other.disc) &&
      other.v[model.strictDamageDimension]>entry.v[model.strictDamageDimension]+1e-7 &&
      other.v.every((n,i)=>n>=entry.v[i]))));
  }
  if (pools.some(pool=>!pool.length)) return null;
  const dimensions=pools[0][0].v.length, zero=Array(dimensions).fill(0);
  const tails=Array(7); tails[6]={v:zero,sets:{},points:0};
  for (let s=5;s>=0;s--) {
    const seen=new Set(pools[s].map(e=>e.disc.set)), next=tails[s+1];
    const sets={...next.sets};
    for(const set of seen) sets[set]=(sets[set]??0)+1;
    tails[s]={v:next.v.map((n,i)=>n+Math.max(...pools[s].map(e=>e.v[i]))),
      sets, points:next.points+Math.max(...pools[s].map(e=>e.points))};
  }
  const pieces=Array(6), counts={};
  let best=null;
  function search(s, totals, points, classicEligible) {
    if (!possibleCounts(counts,6-s,filter) || (goal==='classic' && !possibleCounts(counts,6-s,model.classicSets))) return;
    if (s===6) {
      if (!legalCounts(counts,filter)) return;
      const next={totals,counts,damage:model.damage?.(totals,counts)??null,
        classic:classicEligible ? model.classic?.(totals,counts,points)??null : null,pieces};
      if(prefer(next,best,goal,model)) best={...next,pieces:[...pieces],counts:{...counts},totals:[...totals],points};
      return;
    }
    if (best && goal==='classic' && model.classicLimit?.(points+tails[s].points)<best.classic-1e-8) return;
    if (best && goal==='damage' && model.monotone) {
      const optimistic={...counts};
      for(const set in tails[s].sets) optimistic[set]=(optimistic[set]??0)+tails[s].sets[set];
      if(model.damage(sumVector(totals,tails[s].v),optimistic)<best.damage-1e-8) return;
    }
    for (const entry of pools[s]) {
      const d=entry.disc;
      pieces[s]=d; counts[d.set]=(counts[d.set]??0)+1;
      search(s+1,sumVector(totals,entry.v),points+entry.points,classicEligible && (!model.eligibleClassic || model.eligibleClassic(d)));
      if (--counts[d.set]===0) delete counts[d.set];
    }
  }
  search(0,zero,0,true);
  return best;
}

export function findBuilds(discs, model, filter={}, pins={}) {
  const classic=winner(discs,model,filter,pins,'classic'),damage=winner(discs,model,filter,pins,'damage');
  const same=Boolean(classic && damage && classic.pieces.every((d,i)=>damage.pieces[i].id===d.id));
  const kept=new Map();
  if (model.weights) {
    for(const [goal,build] of Object.entries({classic,damage})) {
      if (!build) continue;
      for(const disc of discs) {
        const slot=disc.slot-1, current=build.pieces[slot];
        const gain=pointsFor(disc,model)-pointsFor(current,model);
        if(gain<=0 || current.set===disc.set || !model.idealSets?.includes(disc.set)) continue;
        if ((build.counts[current.set]??0)!==4 && (build.counts[current.set]??0)!==2) continue;
        const swap=build.pieces.map((p,i)=>i===slot?disc:p);
        const actual=describe(swap,model);
        const restored=describe(swap.map((p,i)=>i===slot?{...p,set:current.set}:p),model);
        const losesSet=!legalCounts(actual.counts,filter) || actual[goal]==null || actual[goal]<build[goal]-1e-8;
        if(!losesSet || restored[goal]==null || restored[goal]<=build[goal]+1e-8) continue;
        const item=kept.get(disc.id)??{piece:disc,goals:[]};
        item.goals.push({goal,gain,brokenSet:current.set,from:build.counts[current.set]});
        kept.set(disc.id,item);
      }
    }
  }
  return {classic,damage,same,kept:[...kept.values()]};
}
export {possibleCounts};
