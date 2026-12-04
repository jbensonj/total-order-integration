import React, {useEffect,useRef,useState} from 'react';
import {api} from './api.mjs';

export default function AccountPanel({account,onClose,onAgents,onAccount,onLogout}) {
  const dialog=useRef(null);
  const [uid,setUid]=useState(account?.uid || '');
  const [mode,setMode]=useState('lookup');
  const [code,setCode]=useState('');
  const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  useEffect(()=>{dialog.current.showModal();},[]);
  async function run(action) {
    setBusy(true);setError('');setNotice('');
    try {await action();} catch(e){setError(e.message);}
    finally {setBusy(false);}
  }
  async function submit(event) {
    event.preventDefault();
    await run(async()=>{
      if(mode==='lookup'){
        const data=await api('showcase/'+uid);
        onAgents(data.agents);setNotice(data.agents.length+' visible showcase agents loaded.');
      } else if(mode==='claim'){
        const result=await api('claim','POST',{uid});setCode(result.code);setMode('verify');
      } else {
        const result=await api(mode,'POST',{uid,password});setPassword('');setCode('');
        await onAccount(result.account);setMode('lookup');setNotice('Signed in to your inventory.');
      }
    });
  }
  function changeMode(next){setError('');setNotice('');setPassword('');setCode('');setMode(next);}
  return <dialog ref={dialog} className="toi-dialog" aria-labelledby="showcase-title" onClose={onClose} onCancel={e=>{if(busy)e.preventDefault();}}>
    <header><h2 id="showcase-title">Showcase</h2><button type="button" aria-label="Close showcase" disabled={busy} onClick={()=>dialog.current.close()}>×</button></header>
    <form onSubmit={submit}>
      <label>ZZZ UID<input value={uid} onChange={e=>setUid(e.target.value)} inputMode="numeric" pattern="[1-9][0-9]{7,9}" maxLength={10} required readOnly={!!account || mode==='verify'}/></label>
      {mode==='lookup' && <p>Load your visible agents, Mindscapes, and equipped W-Engines from Enka.Network.</p>}
      {mode==='claim' && <p>Verify your in-game signature to save a private disc inventory.</p>}
      {mode==='verify' && <p>Place <strong className="toi-code">{code}</strong> in your in-game profile signature. Choose a passphrase for future sign-ins. You can remove the code once verified.</p>}
      {(mode==='login'||mode==='verify') && <label>Passphrase<input type="password" autoComplete={mode==='login'?'current-password':'new-password'} value={password} minLength={12} maxLength={128} required onChange={e=>setPassword(e.target.value)} /></label>}
      <button type="submit" className="toi-primary" disabled={busy}>{busy?'Working…':({lookup:'Load agents',claim:'Get verification code',login:'Sign in',verify:'Verify signature'})[mode]}</button>
    </form>
    {!account && <nav aria-label="Showcase account options">
      {mode!=='lookup' && <button disabled={busy} onClick={()=>changeMode('lookup')}>Showcase lookup</button>}
      {mode!=='claim' && mode!=='verify' && <button disabled={busy} onClick={()=>changeMode('claim')}>Claim UID</button>}
      {mode!=='login' && <button disabled={busy} onClick={()=>changeMode('login')}>Returning player? Sign in</button>}
    </nav>}
    {account && <section className="toi-sharing"><h3>Disc inventory</h3>
      <label>Upload visibility<select value={account.visibility} disabled={busy} onChange={e=>{const visibility=e.target.value;run(async()=>{const result=await api('visibility','PATCH',{visibility},account.uid);await onAccount(result.account,false);setNotice('Visibility saved.');});}}>
        <option value="private">Private · only me</option><option value="public">Public · share by link or UID</option>
      </select></label>
      {account.visibility==='public' && <a href={'?shared='+account.uid}>View public inventory</a>}
      <button disabled={busy} onClick={()=>run(async()=>{await api('logout','POST',{},account.uid);onLogout();dialog.current.close();})}>Sign out</button>
    </section>}
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
  </dialog>;
}
