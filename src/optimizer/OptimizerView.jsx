import React, {useEffect, useId, useMemo, useRef, useState} from 'react';
import {catalog, mainStats, previewInventory} from './inventory.mjs';
import {exampleGear, exampleInventory, splitExampleInventory} from './example.mjs';
import {slots} from './search.mjs';
import {craftCosts, methods} from './farming.mjs';
import {modelFor} from './models.mjs';
import './optimizer.css';

const format=n=>new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(n);
const percent=n=>n===1?'100%':n===0?'0%': n>.9995?'>99.9%':n<.0005?'<0.1%':(n*100).toFixed(1)+'%';
const goalName={classic:'Best ZFAE score',damage:'Highest damage'};
const statText=({stat,value})=>{
  const pct=stat.endsWith('%') || stat.includes('DMG') || ['CRIT Rate','PEN Ratio','Impact','Energy Regen','Anomaly Mastery'].includes(stat);
  return stat.replace(/%$/,'')+' '+(pct?'':'+')+format(value)+(pct?'%':'');
};
function Info({text}) {
  const [open,setOpen]=useState(false),id=useId();
  return <span className="disc-tip" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget)) setOpen(false);}}
    onKeyDown={event=>{if(event.key==='Escape') setOpen(false);}}>
    <button type="button" className="damage-info" aria-label="Highest damage calculation assumptions" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)}><span aria-hidden="true">i</span></button>
    {open&&<span id={id} className="disc-tooltip" role="note">{text}</span>}
  </span>;
}
const PieceTitle=({p})=><span className="item"><b>{p.set}</b><span className="main-stat">{statText(p.main)}{p.level<15?' · +'+p.level:''}</span></span>;
const Rolls=({p})=><span className="rolls">{p.substats.map(statText).join(' · ')}</span>;
const Piece=({p})=><><PieceTitle p={p}/><Rolls p={p}/></>;
function BuildResults({builds,gear,model,discs}) {
  const {classic,damage,same,kept}=builds,split=classic&&damage&&!same,build=classic??damage;
  return <section id="disc-build-comparison"><div className="result"><div className="title-row"><h2>Discs to equip</h2><span className="context">{gear.owner} · {discs.length} discs</span></div>
    {!build&&<p>No complete build qualifies for these objectives and set filters.</p>}
    {build&&<>
    {!split&&<div className="build-goals">{classic&&<strong>Best ZFAE score</strong>}{same&&<span> · </span>}{damage&&<><strong>Highest damage</strong><Info text={model.benchmark}/></>}</div>}
    <table aria-label={split?'Two builds compared by slot':'Six discs to equip'}><colgroup><col className="slot-col"/><col/><col/></colgroup>
      <thead><tr><th scope="col">Slot</th><th scope="col">{split?'Best ZFAE score':'Set and main stat'}</th>
        <th scope="col">{split?<>Highest damage <Info text={model.benchmark}/></>:'Substats in game order'}</th></tr></thead>
      <tbody>{slots.map((slot,i)=>{
        const p=build.pieces[i],other=damage?.pieces[i],changed=split&&p.id!==other.id;
        return <tr key={slot} className={changed?'changed':undefined}><th scope="row"><span className="slot">{slot}</span></th>
          <td>{split?<><span className="disc-mobile-goal">Best ZFAE score</span><Piece p={p}/></>:<PieceTitle p={p}/>}</td>
          <td>{split?<><span className="disc-mobile-goal">Highest damage</span>{changed?<Piece p={other}/>:<span className="disc-same">Same disc</span>}</>:<Rolls p={p}/>}</td></tr>;
      })}</tbody></table></>}
    {!classic&&<p className="opt-subtle">Estimated Classic score unavailable for this equipment or set of discs.</p>}
    {!damage&&<p className="opt-subtle">Solo damage unavailable for this equipment or set of discs.</p>}
    <details><summary>Build stats and calculation assumptions</summary><div className="detail-body">
      {[['classic',classic],['damage',damage]].filter(([key,b])=>b&&!(same&&key==='damage')).map(([key,b])=><p key={key}><b>{same?'Both objectives':goalName[key]}</b> · {b.classic!=null?format(b.classic)+' estimated Classic points · ':''}{b.damage!=null?format(b.damage)+' expected solo damage':''}</p>)}
      <p>{gear.mindscape} {gear.owner} · {gear.w_engine} {gear.refinement}. {model.benchmark} Disc levels and substat rolls come from the inventory.</p>
      {model.setAssumptions&&<p>{model.setAssumptions}</p>}
      {model.classic&&<p>Classic uses an empirical whole-build model within its validated equipment, set and main-stat conditions. This calculation does not supply an observed leaderboard rank.</p>}
      </div></details>
    <section className="keep"><h3>Discs to keep</h3>{kept.length===0?<p className="opt-subtle">{model.weights?'No higher-scoring spare disc qualifies for these builds.':'Substat scoring is unavailable for this profile.'}</p>:kept.map(({piece,goals})=><div key={piece.id}><div className="keep-item"><span className="slot">{piece.slot}</span><div><Piece p={piece}/></div></div>
      <p>{goals.map(g=>goalName[g.goal]+' · +'+g.gain+' substat points, breaks '+g.brokenSet+' '+g.from+'-piece').join(' / ')}</p></div>)}</section>
    </div></section>;
}
function sendWorker(data,onMessage,onError) {
  const worker=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{if(data.error) onError(data.error);else onMessage(data);};
  worker.onerror=event=>onError(event.message||'Calculation failed.');
  worker.postMessage(data);
  return worker;
}
function Farming({run,builds,model}) {
  const [goal,setGoal]=useState(builds.classic?'classic':'damage'),[method,setMethod]=useState(1);
  const [start,setStart]=useState(0),[computing,setComputing]=useState(true),[result,setResult]=useState(null),[error,setError]=useState(''),[progress,setProgress]=useState(0);
  useEffect(()=>{
    setResult(null);setError('');setProgress(0);setComputing(true);
    if(!builds[goal]) {setComputing(false);return;}
    const worker=sendWorker({...run,action:'farm',builds,goal},data=>{
      if(data.progress){setProgress(data.progress);return;}
      setResult(data.routes);setComputing(false);worker.terminate();
    },err=>{setError(err);setComputing(false);worker.terminate();});
    return ()=>worker.terminate();
  },[run,goal,builds]);
  const rows=result?.[start],route=rows?.[method],cost=craftCosts[method];
  const reserve=route?.reserve&&builds.kept.find(k=>k.piece.id===route.reserve)?.piece;
  return <section className="farm"><h2>Farming options</h2><div className="objective-tools"><div className="objectives" role="radiogroup" aria-label="Objective to improve">
    {['classic','damage'].map(key=><label key={key} className="choice"><input type="radio" name="farm-objective" checked={goal===key} disabled={!builds[key]} onChange={()=>{setResult(null);setGoal(key);}}/><span>{key==='classic'?'ZFAE score':'Highest damage'}</span></label>)}</div><Info text={model.benchmark}/></div>
    <div className="method-grid" role="radiogroup" aria-label="Modeled upgrade odds per craft"><div className="method-head"><span>Modeled upgrade odds per craft</span><span>3 starting substats</span><span>4 starting substats</span></div>
      {methods.map((name,i)=><label className="method" key={name}><span className="method-name"><input type="radio" name="craft-method" checked={method===i} onChange={()=>setMethod(i)}/>{name}</span>
      {[0,1].map(c=><span className="pct" key={c}>{rows?.[i]?percent(rows[i].odds[c]):'—'}</span>)}</label>)}</div>
    {computing&&<p role="status" className="opt-subtle">Comparing farming outcomes… {progress>0&&progress+'/6 slots'}</p>}{error&&<p role="alert">{error}</p>}
    {route&&route.odds.some(Boolean)?<figure className="target"><figcaption className="target-head"><span>Recommended set</span><b>{route.set}</b></figcaption>
      <div className="dial">{slots.map(s=><span key={s} className={'disc-node'+(route.slot===s?' selected':'')} data-slot={s} aria-hidden="true">{s}</span>)}
        <div className="hub"><strong>{route.slot?'Slot '+route.slot:'Any slot'}</strong><span className="main-lock">{route.main?route.main+' main stat':route.slot&&mainStats(route.slot).length===1?mainStats(route.slot)[0]+' main stat':'Random main stat'}</span>
        {!!route.locks.length&&<span className="sub-lock">{route.locks.join(' + ')}</span>}</div></div>
      {reserve&&<p className="route">A qualifying {route.slot?'slot '+route.slot+' ':''}{route.set} disc can improve the build alongside your saved slot {reserve.slot} {reserve.set}.</p>}</figure>:
      !computing&&!error&&<p className="opt-subtle">No modeled improvement is available with this method.</p>}
    <details><summary>Craft details</summary><p><b>Cost per disc</b> · {cost.copies} Hi-Fi Master Copies{cost.calibrators?' + 1 Tuning Calibrator':''}{cost.cores?' + '+cost.cores+' Resonating Core'+(cost.cores>1?'s':''):''}</p>
      <p>Each percentage is the chance that one S-rank craft at +15 improves your best complete build for the selected objective. All eligible owned companions, including saved discs, are considered.</p>
      <p>Both columns use the same recommended recipe. The model assumes equally likely eligible slots, main stats, distinct substats and enhancement rolls. Cores lock starting substats. In-game distributions may differ.</p>
      <label className="farm-first">Choose the target using<select value={start} onChange={e=>setStart(Number(e.target.value))}><option value="0">Three starting substats</option><option value="1">Four starting substats</option></select></label>
    </details></section>;
}
export default function OptimizerView({agents=[],inventory=null,onInventoryChange,onShowcase,readOnly=false}) {
  const [example,setExample]=useState(''),[id,setId]=useState(''),[four,setFour]=useState(''),[pairs,setPairs]=useState([]);
  const [filterOpen,setFilterOpen]=useState(false),[run,setRun]=useState(null),[result,setResult]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(false),[uploading,setUploading]=useState(false);
  const [pendingImport,setPendingImport]=useState(null);
  const liveContext=JSON.stringify((agents??[]).map(a=>[a.id,a.mindscape,a.w_engine,a.refinement]));
  useEffect(()=>{setExample('');setRun(null);setError('');setPendingImport(null);},[liveContext,inventory,readOnly]);
  const upload=useRef(null), seq=useRef(0);
  const activeInventory=example?(example==='split'?splitExampleInventory:exampleInventory):inventory;
  const activeAgents=example?[exampleGear]:(agents??[]);
  const gear=activeAgents.find(a=>String(a.id)===id)??activeAgents[0];
  const model=useMemo(()=>{
    if(!gear) return null;
    try {return modelFor(gear);} catch(e){return {reason:e.message};}
  },[gear]);
  const gearKey=gear?JSON.stringify([gear.id,gear.owner,gear.mindscape,gear.w_engine,gear.refinement,gear.w_engine_id]):'';
  const filterKey=JSON.stringify([four,pairs]);
  const currentRun=run?.discs===activeInventory?.discs && run?.gearKey===gearKey && run?.filterKey===filterKey ? run:null;
  useEffect(()=>{
    setResult(null);setLoading(false);
    if(!currentRun) return;
    setLoading(true);setError('');
    const worker=sendWorker({...currentRun,action:'builds'},data=>{
      setResult({run:currentRun,...data});setLoading(false);worker.terminate();
    },err=>{setError(err);setLoading(false);worker.terminate();});
    return ()=>worker.terminate();
  },[currentRun]);
  const shown=result?.run===currentRun?result?.result:null;
  function find() {
    if(!gear||!activeInventory?.discs.length||model?.reason) return;
    setRun({id:++seq.current,gear,gearKey,filterKey,filter:{four,pairs},discs:activeInventory.discs});
  }
  async function importFile(event) {
    const file=event.target.files?.[0];
    event.target.value='';
    if(!file||readOnly) return;
    setUploading(true);setError('');setPendingImport(null);
    try {
      if(file.size>5*1024*1024) throw Error('Choose a JSON export smaller than 5 MiB.');
      const preview=previewInventory(JSON.parse(await file.text()));
      if(preview.rejected.length) {setPendingImport(preview);return;}
      if(!preview.inventory.discs.length) throw Error('The export contains no discs.');
      await onInventoryChange(preview.inventory);
      setExample('');setRun(null);
    } catch(e) {setError(e instanceof SyntaxError?'The selected file is not valid JSON.':e.message);}
    finally {setUploading(false);}
  }
  async function acceptPartial() {
    if(!pendingImport || readOnly || uploading) return;
    setUploading(true);setError('');
    try {
      await onInventoryChange(pendingImport.inventory);
      setExample('');setRun(null);setPendingImport(null);
    } catch(error) {setError(error.message);}
    finally {setUploading(false);}
  }
  const setExampleMode=mode=>{setExample(mode);setError('');setRun(null);setFour('');setPairs([]);};
  return <div className="disc-page">
    <header className="disc-head"><h1>Drive Disc Optimizer</h1><button type="button" onClick={onShowcase}>Showcase</button></header>
    <div className="disc-toolbar">
      <input ref={upload} type="file" accept=".json,application/json" aria-label="Scanner.Next inventory file" hidden onChange={importFile}/>
      <button type="button" hidden={readOnly} disabled={readOnly||uploading} onClick={()=>upload.current?.click()}>{uploading?'Importing…':'Upload inventory'}</button>
      {!!activeInventory?.discs?.length&&<span>{activeInventory.discs.length} {example?'example ':''}discs</span>}
      <label>Agent<select value={gear?String(gear.id):''} onChange={e=>{setId(e.target.value);setError('');}}>
        {!gear&&<option value="">Connect showcase</option>}
        {activeAgents.map(a=><option key={a.id} value={String(a.id)}>{a.owner}</option>)}</select></label>
      <button type="button" aria-expanded={filterOpen} aria-controls="disc-set-filter" onClick={()=>setFilterOpen(!filterOpen)}>{four?'Set filter · '+four:'Set filter · All sets'}</button>
      <button type="button" className="disc-primary" disabled={!gear||!activeInventory?.discs?.length||!!model?.reason||loading} onClick={find}>{loading?'Finding builds…':'Find builds'}</button>
      {example&&<label>Example<select value={example} onChange={e=>setExampleMode(e.target.value)}><option value="same">Shared winner</option><option value="split">Different winners</option><option value="">My inventory</option></select></label>}
    </div>
    {filterOpen&&<div id="disc-set-filter" className="disc-filter"><label>Required four-piece set<select value={four} onChange={e=>{setFour(e.target.value);setPairs([]);}}><option value="">All sets</option>{catalog.map(s=><option key={s}>{s}</option>)}</select></label>
      {four&&<fieldset><legend>Acceptable two-piece sets · leave empty to allow any</legend>{catalog.filter(s=>s!==four).map(set=><label key={set}><input type="checkbox" checked={pairs.includes(set)} onChange={e=>setPairs(e.target.checked?[...pairs,set]:pairs.filter(s=>s!==set))}/>{set}</label>)}</fieldset>}</div>}
    {pendingImport&&<section className="disc-message" aria-label="Review incomplete import">
      <p role="status">{pendingImport.rejected.length} of {pendingImport.rejected.length+pendingImport.inventory.discs.length} rows need correction. The current inventory is still in use.</p>
      <details><summary>Review affected rows</summary><ul>{pendingImport.rejected.map(r=><li key={r.row}>{r.message}</li>)}</ul></details>
      <button type="button" disabled={uploading} onClick={acceptPartial}>Import {pendingImport.inventory.discs.length} valid discs and skip {pendingImport.rejected.length}</button>
      {' '}<button type="button" disabled={uploading} onClick={()=>setPendingImport(null)}>Keep current inventory</button>
    </section>}
    {error&&<p className="disc-message" role="alert">{error}</p>}
    {model?.reason&&<p className="disc-message" role="status">{model.reason}</p>}
    {!shown&&!loading&&<section className="disc-empty"><h2>Discs to equip</h2><p>{!activeInventory?.discs?.length?'Upload a Scanner.Next disc inventory and choose a showcased agent.':!gear?'Connect a showcase to use the agent’s Mindscape and equipped W-Engine.':model?.reason?'Choose an agent with a supported solo benchmark.':'Find builds to compare the six physical discs for each objective.'}</p>
      {!example&&<button type="button" onClick={()=>setExampleMode('same')}>Try example</button>}</section>}
    {loading&&<p role="status" className="disc-message">Comparing complete six-disc builds…</p>}
    {shown&&<div id="disc-farming-routes"><div className="columns"><BuildResults builds={shown} gear={gear} model={model} discs={activeInventory.discs}/>
      {(shown.classic||shown.damage)&&<Farming key={currentRun.id} run={currentRun} model={model} builds={shown}/>}</div></div>}
  </div>;
}
