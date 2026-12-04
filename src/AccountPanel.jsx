import React, {useEffect,useRef} from 'react';
import ShowcaseAccount from './ShowcaseAccount.jsx';
import InventoryImport from './optimizer/InventoryImport.jsx';
import {PullHistoryImport} from './planner/ui/PullHistoryImport.tsx';
import {CurrentSavings} from './planner/ui/CurrentSavings.tsx';
import {usePlannerAccount} from './planner/PlannerAccount.tsx';

export default function AccountPanel({account, inventory, showcaseUid, onInventoryChange, onClose, onAgents, onAccount, onLogout}) {
  const dialog = useRef(null);
  const {history, error, refresh} = usePlannerAccount();
  const selected = history.archives.find(profile => profile.key === history.activeKey);
  useEffect(() => {
    dialog.current.showModal();
    refresh();
  }, [refresh]);
  return <dialog ref={dialog} className="toi-dialog account-panel" aria-labelledby="account-title" onClose={onClose}>
    <header><h2 id="account-title">Account</h2>
      <button type="button" aria-label="Close" onClick={() => dialog.current.close()}>×</button>
    </header>
    {error && <p role="alert">{error}</p>}
    <PullHistoryImport/>
    <InventoryImport inventory={inventory} onInventoryChange={onInventoryChange}
      storageNote={account ? (account.visibility === 'public' ? 'Public disc inventory' : 'Private disc inventory') : 'Guest discs last for this visit. Sign in to save them.'}/>
    <ShowcaseAccount account={account} suggestedUid={selected?.uid || showcaseUid} onClose={onClose} onAgents={onAgents} onAccount={onAccount} onLogout={onLogout}>
      <CurrentSavings/>
    </ShowcaseAccount>
  </dialog>;
}
