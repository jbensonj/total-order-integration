import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPlanner } from './model/planner';
import { pullHistoryTransaction, type SavedPullHistory } from './model/pull-storage';
import type { AccountImport } from './shared/account';
import type { PlannerApi } from './shared/history';

interface PlannerAccount {
  scope: string;
  planner: PlannerApi;
  wallet: AccountImport | null;
  setWallet: (value: AccountImport) => void;
  history: SavedPullHistory;
  setHistory: (value: SavedPullHistory) => void;
  error: string;
  refresh: () => void;
}
const Context = createContext<PlannerAccount | null>(null);

export function PlannerAccountProvider({ scope, children }: { scope: string; children: ReactNode }) {
  const planner = useMemo(() => createPlanner(scope), [scope]);
  const [wallet, setWallet] = useState<AccountImport | null>(null);
  const [history, setHistory] = useState<SavedPullHistory>({ archives: [], activeKey: '' });
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion(n => n + 1), []);
  useEffect(() => {
    if (scope === 'shared') return;
    let active = true;
    Promise.all([planner.getAccount(), pullHistoryTransaction(scope)]).then(([savedWallet, savedHistory]) => {
      if (active) { setWallet(savedWallet); setHistory(savedHistory); setError(''); }
    }).catch(() => { if (active) setError('Unable to read the data saved in this browser.'); });
    return () => { active = false; };
  }, [planner, scope, version]);
  return <Context.Provider value={{ scope, planner, wallet, setWallet, history, setHistory, error, refresh }}>{children}</Context.Provider>;
}

export function usePlannerAccount() {
  const data = useContext(Context);
  if (!data) throw Error('The planner account is unavailable.');
  return data;
}
