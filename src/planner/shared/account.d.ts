export interface Wallet {
  polychrome: number;
  encrypted_tapes: number;
  monochrome: number;
  residual_signals: number;
}

export interface AccountImport {
  snapshotId?: string;
  outcomes?: RecordedOutcome[];
  fields: Record<string, number | string>;
  history: { kind: 'pulls' | 'outfit'; name: string; amount: number; unit: string; date: null; copies: null }[];
  warnings: string[];
  currentBalancesConfirmed: boolean;
  importedAt?: string;
  walletSavedAt?: string;
}

export interface OutcomeInput {
  id: string;
  snapshotId: string;
  appearanceId: string;
  occurredAt: string;
  method: 'pulls' | 'free';
  copies: number;
  tapes: number;
  polychrome: number;
  balanceAction: 'deduct' | 'already-included';
}

export interface RecordedOutcome extends OutcomeInput {
  name: string;
  kind: 'character' | 'engine';
  pulls: number;
  recordedAt: string;
}
