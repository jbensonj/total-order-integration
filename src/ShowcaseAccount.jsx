import React, {useEffect, useRef, useState} from 'react';
import {api} from './api.mjs';

export default function ShowcaseAccount({account, suggestedUid, onAgents, onAccount, onLogout, onClose, children}) {
  const uidField = useRef(null);
  const lookupRequest = useRef(null);
  const [draftUid, setDraftUid] = useState(null);
  const [mode, setMode] = useState('');
  const [code, setCode] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [lookupFeedback, setLookupFeedback] = useState(false);
  const uid = account?.uid ?? draftUid ?? suggestedUid ?? '';
  const busy = Boolean(working);
  useEffect(() => () => lookupRequest.current?.abort(), [account?.uid]);

  function chooseMode(next) {
    setMode(next);
    setCode('');
    setPassphrase('');
    setError('');
    setNotice('');
  }

  async function run(progress, action, forLookup = false) {
    if (busy) return;
    setLookupFeedback(forLookup);
    setWorking(progress);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (cause) {
      if (cause.name !== 'AbortError') setError(cause.message);
    } finally {
      setWorking('');
    }
  }

  function loadShowcase(event) {
    event.preventDefault();
    return run('Loading showcase…', async () => {
      const request = new AbortController();
      lookupRequest.current = request;
      const result = await api('showcase/' + uid, 'GET', undefined, undefined, request.signal);
      if (request.signal.aborted) return;
      onAgents(result.agents, uid);
      setNotice(`${result.agents.length} visible showcase ${result.agents.length === 1 ? 'agent' : 'agents'} loaded.`);
    }, true);
  }

  function claim() {
    if (!uidField.current.reportValidity()) return;
    return run('Requesting verification code…', async () => {
      const result = await api('claim', 'POST', {uid});
      setCode(result.code);
      setMode('verify');
    });
  }

  function signIn(event) {
    event.preventDefault();
    if (!uidField.current.reportValidity()) return;
    return run(mode === 'verify' ? 'Checking your signature…' : 'Signing in…', async () => {
      const result = await api(mode, 'POST', {uid, password:passphrase});
      chooseMode('');
      await onAccount(result.account);
      setNotice('Signed in.');
    });
  }

  const feedback = <>{(working || notice) && <p role="status">{working || notice}</p>}
    {error && <p role="alert">{error}</p>}</>;
  return <>
    <section className="account-showcase" aria-labelledby="account-showcase-heading">
      <h3 id="account-showcase-heading">Showcase</h3>
      <form onSubmit={loadShowcase} className="account-showcase-lookup">
        <label>ZZZ UID<input ref={uidField} name="uid" value={uid} onChange={event => setDraftUid(event.target.value)}
          inputMode="numeric" pattern="[1-9][0-9]{7,9}" maxLength={10} required
          readOnly={Boolean(account) || mode === 'verify' || busy} /></label>
        <button type="submit" disabled={busy} title="Load visible agents, Mindscapes and equipped W-Engines from Enka.Network">Load agents</button>
      </form>
      {lookupFeedback && feedback}
    </section>
    {children}
    <section aria-label="Sign-in and privacy">
      <details className="account-privacy">
        <summary><span>Sign-in and privacy</span>{account && <small> · Signed in</small>}</summary>
        {account ? <div className="account-sharing">
          <label>Disc inventory visibility<select value={account.visibility} disabled={busy} onChange={event => {
            const visibility = event.target.value;
            void run('Saving visibility…', async () => {
              const result = await api('visibility', 'PATCH', {visibility}, uid);
              await onAccount(result.account, false);
              setNotice('Disc inventory visibility saved.');
            });
          }}>
            <option value="private">Private · only me</option>
            <option value="public">Public · share by link or UID</option>
          </select></label>
          {account.visibility === 'public' && <a href={'?shared=' + uid}>View public inventory</a>}
          <button type="button" disabled={busy} onClick={() => run('Signing out…', async () => {
            await api('logout', 'POST', {}, uid);
            onLogout();
            onClose();
          })}>Sign out</button>
        </div> : mode ? <form onSubmit={signIn} className="account-auth">
          {mode === 'verify' && <p>Place <strong className="toi-code">{code}</strong> in your in-game profile signature. Choose a passphrase of at least 12 characters for future sign-ins. You can remove the code after verification.</p>}
          <input type="text" name="uid" autoComplete="username" value={uid} readOnly hidden />
          <label>Passphrase<input type="password" name="passphrase" value={passphrase} required minLength={12} maxLength={128}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            onChange={event => setPassphrase(event.target.value)} /></label>
          <div className="account-auth-actions">
            <button type="submit" disabled={busy}>{mode === 'verify' ? 'Verify signature' : 'Sign in'}</button>
            <button type="button" disabled={busy} onClick={() => chooseMode('')}>Cancel</button>
          </div>
        </form> : <div className="account-auth-actions">
          <button type="button" disabled={busy} onClick={claim}>Claim UID</button>
          <button type="button" disabled={busy} onClick={() => chooseMode('login')}>Sign in</button>
        </div>}
      </details>
      {!lookupFeedback && feedback}
    </section>
  </>;
}
