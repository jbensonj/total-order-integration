import React, {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import PlannerView from './planner/PlannerView.tsx';
import OptimizerView from './optimizer/OptimizerView.jsx';
import AccountPanel from './AccountPanel.jsx';
import {PlannerAccountProvider} from './planner/PlannerAccount.tsx';
import {api} from './api.mjs';
import './shell.css';

const sharedUid=new URLSearchParams(location.search).get('shared');
const pages=['Pull Planner','Drive Disc Optimizer'];
function storedTheme(){try{return localStorage.getItem('toi.theme')==='dark'?'dark':'light';}catch{return 'light';}}
function App() {
  const [page,setPage]=useState(sharedUid?1:0), [theme,setTheme]=useState(storedTheme);
  const [account,setAccount]=useState(null),[agents,setAgents]=useState(null),[inventory,setInventory]=useState(null);
  const [showcaseUid,setShowcaseUid]=useState(null);
  const [panel,setPanel]=useState(false),[status,setStatus]=useState(''),[ready,setReady]=useState(false);
  const revision=useRef(0), currentUid=useRef(null);
  function notifySession(){try{localStorage.setItem('toi.session-change',String(Date.now()));}catch{}}
  useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem('toi.theme',theme);}catch{}},[theme]);
  async function loadAccount(next,refresh=true) {
    currentUid.current=next.uid;setAccount(next);
    if(!refresh)return;
    const id=++revision.current;
    setInventory({discs:[]});setAgents([]);setShowcaseUid(null);setStatus('');setReady(false);
    try {
      const [inv,gear]=await Promise.allSettled([api('inventory','GET',undefined,next.uid),api('showcase/'+next.uid)]);
      if(revision.current!==id)return;
      if(inv.status==='fulfilled')setInventory(inv.value);
      if(gear.status==='fulfilled'){setAgents(gear.value.agents);setShowcaseUid(next.uid);}
      const errors=[inv,gear].filter(x=>x.status==='rejected').map(x=>x.reason.message);
      setStatus(errors.join(' '));
    }finally{if(revision.current===id)setReady(true);}
  }
  useEffect(()=>{
    let active=true;
    if(sharedUid){
      Promise.allSettled([api('shared/'+encodeURIComponent(sharedUid)),api('showcase/'+encodeURIComponent(sharedUid))]).then(([inv,gear])=>{
        if(!active)return;
        setInventory(inv.status==='fulfilled'?inv.value:{discs:[]});
        setAgents(gear.status==='fulfilled'?gear.value.agents:[]);
        setStatus(inv.status==='rejected'?inv.reason.message:(gear.status==='rejected'?gear.reason.message:'Public inventory · read only'));
        setReady(true);
      });
    }
    let seq=0;
    async function sync(){
      if(sharedUid)return;
      const request=++seq,version=revision.current;
      try{
        const {account:next}=await api('me');
        if(!active || request!==seq || revision.current!==version)return;
        if(next?.uid && next.uid!==currentUid.current){setPanel(false);await loadAccount(next);}
        else if(!next && currentUid.current){setPanel(false);logout(false);}
        else if(!next)setReady(true);
        else setAccount(next);
      }catch(e){
        if(active && request===seq && revision.current===version){
          if(currentUid.current){logout(false);setPanel(false);}
          else setReady(true);
          setStatus(e.message);
        }
      }
    }
    function changed(e){if(e.key==='toi.session-change')void sync();}
    void sync();window.addEventListener('focus',sync);window.addEventListener('storage',changed);
    return ()=>{active=false;window.removeEventListener('focus',sync);window.removeEventListener('storage',changed);};
  },[]);
  function logout(announce=true){revision.current++;currentUid.current=null;setAccount(null);setAgents(null);setShowcaseUid(null);setInventory(null);setStatus('');setReady(true);if(announce)notifySession();}
  async function upload(value) {
    if(sharedUid)throw Error('Open your workspace to upload your own inventory.');
    if(currentUid.current!==(account?.uid ?? null))throw Error('The active account changed. Open Account and choose the file again.');
    if(!ready)throw Error('Please wait while your inventory loads.');
    const id=revision.current;
    if(account)await api('inventory','PUT',value,account.uid);
    if(revision.current===id)setInventory(value);
  }
  function key(event,index){
    const target=({ArrowRight:1-index,ArrowLeft:1-index,Home:0,End:1})[event.key];
    if(target===undefined)return;
    event.preventDefault();setPage(target);document.getElementById('toi-tab-'+target).focus();
  }
  const scope = sharedUid ? 'shared' : account?.uid || 'guest';
  const openAccount = () => sharedUid ? location.assign('./') : setPanel(true);
  return <div className="toi-app">
    <div className="toi-bar"><nav role="tablist" aria-label="Tools">{pages.map((name,i)=><button key={name} id={'toi-tab-'+i} role="tab" aria-controls={'toi-page-'+i} aria-selected={page===i} tabIndex={page===i?0:-1} onKeyDown={e=>key(e,i)} onClick={()=>setPage(i)}>{name}</button>)}</nav>
    <button className="toi-theme" aria-label={'Switch to '+(theme==='dark'?'light':'dark')+' theme'} title="Switch theme" onClick={()=>setTheme(theme==='light'?'dark':'light')}>{theme==='dark'?'☀':'☾'}</button></div>
    <PlannerAccountProvider key={scope} scope={scope}>
    <div className="toi-page planner-page" id="toi-page-0" role="tabpanel" aria-labelledby="toi-tab-0" hidden={page!==0}>{ready && <PlannerView onAccount={openAccount} showcase={agents} showcaseUid={showcaseUid}/>}</div>
    <div className="toi-page opt-page" id="toi-page-1" role="tabpanel" aria-labelledby="toi-tab-1" hidden={page!==1}>
      {status && <div className="toi-status" role="status">{status} {sharedUid && <a href="./">Open my workspace</a>}</div>}
      {ready && <OptimizerView agents={agents} inventory={inventory} readOnly={!!sharedUid} onAccount={openAccount}/>}
    </div>
    {panel && !sharedUid && ready && <AccountPanel account={account} inventory={inventory} showcaseUid={showcaseUid} onInventoryChange={upload}
      onAgents={(data,uid)=>{if(currentUid.current===(account?.uid ?? null)){setAgents(data);setShowcaseUid(uid);}}}
      onAccount={async (next,refresh)=>{await loadAccount(next,refresh);notifySession();}} onLogout={logout} onClose={()=>setPanel(false)}/>}
    </PlannerAccountProvider>
  </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
