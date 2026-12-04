export interface HistoryEntry {
  id: string;
  patch: string;
  phase: number | null;
  startDate: string | null;
  endDate: string;
  characterName: string;
  engineName: string | null;
  periodId?: string;
  phaseLabel?: string;
  channel?: string;
  displayOrder?: number;
  isRerun?: boolean;
}

export interface ScheduleEntry extends HistoryEntry {
  afterMaintenanceUtc?: string;
  patchEndUtc?: string;
  startServerTime?: string;
  endServerTime?: string;
  certainty: 'confirmed' | 'speculative';
  speculationNote?: string;
  reviewedOn?: string;
  sources: string[];
  periodId: string;
  phaseLabel: string;
  channel: string;
  characterId: string;
  engineId: string | null;
  engineAppearanceId: string | null;
  status: 'past' | 'current' | 'upcoming';
  featuredCharacters: string[];
  featuredEngines: string[];
}

export interface UndatedAgent {
  id: string;
  characterName: string;
  engineName?: string;
  patchHint?: string;
  sources: string[];
}

export interface ScheduleData {
  now: string;
  preview?: TransitionPreview;
  release?: ReleaseWindow & { state: 'upcoming' | 'maintenance' | 'expected-live' };
  asOf: string;
  entries: ScheduleEntry[];
  announced: UndatedAgent[];
  speculative: UndatedAgent[];
  coverage: { from: string; through: string; datePrecision: string; note: string };
  characters: number;
  engines: number;
  issues: { periodId: string; field: string; reason: string }[];
}

export type TransitionPreview = 'before' | 'maintenance' | 'after';
export interface ReleaseWindow {
  patch: string;
  previousPatch: string;
  maintenanceAt: string;
  opensAt: string;
  endsAt?: string;
  sourceUrl: string;
}

export interface PlannerApi {
  previewAccount(text: string): Promise<import('./account').AccountImport>;
  saveAccount(text: string, currentBalancesConfirmed: boolean): Promise<import('./account').AccountImport>;
  saveWallet(wallet: import('./account').Wallet, expected: import('./account').AccountImport | null): Promise<import('./account').AccountImport>;
  getAccount(): Promise<import('./account').AccountImport | null>;
  recordOutcome(input: import('./account').OutcomeInput): Promise<import('./account').AccountImport>;
  getBannerHistory(): Promise<HistoryEntry[]>;
  getSchedule(preview?: TransitionPreview): Promise<ScheduleData>;
}
