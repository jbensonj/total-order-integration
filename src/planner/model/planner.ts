import type { PlannerApi } from '../shared/history';
import { parseAccount } from './import';
import { addOutcome, currentAccount, type Ledger } from './ledger';
import { readSchedule, outcomeTarget } from './schedule';
import { updateWallet } from './wallet';

const storeName = 'planner';
let connection: Promise<IDBDatabase> | undefined;

export function openPlannerDatabase(): Promise<IDBDatabase> {
  if (connection) return connection;
  connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('total-order-pull-planner', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onerror = () => { connection = undefined; reject(request.error); };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => { database.close(); connection = undefined; };
      resolve(database);
    };
  });
  return connection;
}

// Keep validation, resubmission checks and debits in a single read/write transaction across tabs.
async function accountTransaction(key: string, change?: (data: Ledger) => void) {
  const database = await openPlannerDatabase();
  return new Promise<ReturnType<typeof currentAccount>>((resolve, reject) => {
    const tx = database.transaction(storeName, change ? 'readwrite' : 'readonly');
    const store = tx.objectStore(storeName);
    const request = store.get(key);
    let result: ReturnType<typeof currentAccount>;
    let failure: unknown;
    request.onsuccess = () => {
      try {
        const data: Ledger = request.result ?? { active: null, imports: {}, outcomes: [] };
        if (change) { change(data); store.put(data, key); }
        result = currentAccount(data);
      } catch (error) { failure = error; tx.abort(); }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure ?? tx.error ?? new Error('Unable to save the local account.'));
  });
}

export function createPlanner(scope: string): PlannerApi {
  if (scope !== 'guest' && scope !== 'shared' && !/^[1-9][0-9]{7,9}$/.test(scope)) {
    throw Error('Invalid planner account scope.');
  }
  const key = 'account:' + scope;
  function assertWritable() {
    if (scope === 'shared') throw Error('Open your own workspace to save a planner account.');
  }
  return {
    previewAccount: async text => parseAccount(text),
    async saveAccount(text, confirmed) {
      assertWritable();
      if (typeof confirmed !== 'boolean') throw new Error('Invalid balance confirmation.');
      const account = parseAccount(text);
      const serialized = JSON.stringify({ fields: account.fields, history: account.history, confirmed });
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(serialized));
      const id = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      const result = await accountTransaction(key, data => {
        data.imports[id] ??= { ...account, currentBalancesConfirmed: confirmed, importedAt: new Date().toISOString() };
        data.active = id;
      });
      return result!;
    },
    getAccount: () => scope === 'shared' ? Promise.resolve(null) : accountTransaction(key),
    async saveWallet(wallet, expected) {
      assertWritable();
      return (await accountTransaction(key, ledger => updateWallet(ledger, wallet, expected)))!;
    },
    async recordOutcome(input) { assertWritable(); return (await accountTransaction(key, data => addOutcome(data, input, outcomeTarget)))!; },
    getSchedule: async preview => readSchedule(preview),
    getBannerHistory: async () => readSchedule().entries.filter(entry => entry.status === 'past'),
  };
}
