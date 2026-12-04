import './planner.css';
import { createPlanner } from './model/planner';
import { pullHistoryTransaction, type SavedPullHistory } from './model/pull-storage';
import { countPulledAppearances } from './model/pulled-items';
import { useEffect, useMemo, useState } from 'react';
import type { Banner } from './shared/banner';
import type { ScheduleData, ScheduleEntry, TransitionPreview } from './shared/history';
import { BannerTile } from './ui/BannerTile';
import { BannerHistory, HistoryPair } from './ui/BannerHistory';
import { Forecast } from './ui/Forecast';
import { initialBudget } from './ui/forecast-model';
import { TimelinePatch, TimelinePhase } from './ui/Timeline';
import { TimelineSpine } from './ui/TimelineSpine';
import { groupHistory } from './ui/history-layout';
import { AccountDialog } from './ui/AccountDialog';
import type { AccountImport } from './shared/account';
import { OutcomeDialog } from './ui/OutcomeDialog';

export default function PlannerView({ accountScope = 'guest' }: { accountScope?: string }) {
  return <ScopedPlanner key={accountScope} accountScope={accountScope} />;
}

function ScopedPlanner({ accountScope }: { accountScope: string }) {
  const planner = useMemo(() => createPlanner(accountScope), [accountScope]);
  const [copies, setCopies] = useState<Record<string, number>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [budget, setBudget] = useState(initialBudget);
  const [schedule, setSchedule] = useState<ScheduleData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<TransitionPreview | undefined>();
  const [account, setAccount] = useState<AccountImport | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountReady, setAccountReady] = useState(false);
  const [history, setHistory] = useState<SavedPullHistory>({ archives: [], activeKey: '' });
  const activeProfile = history.archives.find(archive => archive.key === history.activeKey);
  const pulledByAppearance = useMemo(() => activeProfile && schedule && !preview
    ? countPulledAppearances(activeProfile.records, schedule.entries) : {},
  [activeProfile, schedule, preview]);
  const [outcomeOpen, setOutcomeOpen] = useState(false);

  function applyAccount(value: AccountImport) {
    setAccount(value);
    if (value.currentBalancesConfirmed) setBudget(previous => ({ ...previous,
      saved: Math.floor(Number(value.fields.polychrome) / Number(value.fields.currency_per_pull)) + Number(value.fields.encrypted_tapes),
      income: typeof value.fields.default_patch_income_pulls === 'number' ? value.fields.default_patch_income_pulls : previous.income,
    }));
  }

  async function openAccount() {
    setAccountReady(false);
    try {
      const latest = await planner.getAccount();
      if (latest && (latest.snapshotId !== account?.snapshotId || latest.outcomes?.length !== account?.outcomes?.length)) {
        applyAccount(latest);
      }
      setAccountOpen(true);
    } catch { setError('Unable to open the saved planner account.'); }
    finally { setAccountReady(true); }
  }

  useEffect(() => {
    let cancelled = false;
    if (accountScope !== 'shared') void pullHistoryTransaction(accountScope).then(result => {
      if (!cancelled) setHistory(result);
    }).catch(() => { if (!cancelled) setError('Unable to read the saved pull history.'); });
    void planner.getAccount().then(value => {
      if (!cancelled && value) applyAccount(value);
    }).catch(() => { if (!cancelled) setError('Unable to read the saved account.'); })
      .finally(() => { if (!cancelled) setAccountReady(true); });
    return () => { cancelled = true; };
  }, [planner, accountScope]);

  useEffect(() => {
    let cancelled = false;
    let sequence = 0;
    let boundaryTimer: number | undefined;
    async function load() {
      const request = ++sequence;
      try {
        const result = await planner.getSchedule(preview);
        if (!cancelled && request === sequence) {
          setSchedule(result); setError(null);
          window.clearTimeout(boundaryTimer);
          if (!preview && result.release) {
            const boundary = [result.release.maintenanceAt, result.release.opensAt]
              .map(Date.parse).find(value => value > Date.parse(result.now));
            if (boundary) boundaryTimer = window.setTimeout(() => { void load(); },
              Math.min(60_000, Math.max(1, boundary - Date.parse(result.now))));
          }
        }
      } catch (cause) {
        console.error('Unable to load schedule:', cause);
        if (!cancelled && request === sequence) setError('Unable to refresh the banner schedule. Retrying automatically.');
      }
    }
    void load();
    const timer = window.setInterval(() => { void load(); }, 60_000);
    const refresh = () => { void load(); };
    window.addEventListener('focus', refresh);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.clearTimeout(boundaryTimer);
      window.removeEventListener('focus', refresh);
    };
  }, [preview, planner]);

  function toggleTile(id: string) {
    if (openId === id) { setOpenId(null); return; }
    setOpenId(id);
    setCopies(previous => ({ ...previous, [id]: Math.max(1, previous[id] ?? 0) }));
  }

  function renderPair(entry: ScheduleEntry) {
    if (entry.status === 'past') return <HistoryPair key={entry.id} entry={entry} pulledByAppearance={pulledByAppearance} />;
    const banners: Banner[] = [{ id: entry.id, name: entry.characterName,
      initial: entry.characterName.charAt(0), kind: 'character' }];
    if (entry.engineName && entry.engineAppearanceId) banners.push({ id: entry.engineAppearanceId,
      name: entry.engineName, initial: entry.engineName.charAt(0), kind: 'engine' });
    const openPair = banners.some(banner => banner.id === openId);
    return (
      <div className={`banner-pair ${openPair ? 'has-open-tile' : ''}`} key={entry.id}>
        {banners.map(banner => (
          <div className={`tile-slot ${openPair && openId !== banner.id ? 'with-stems' : ''}`} key={banner.id}>
            <BannerTile banner={banner} copies={copies[banner.id] ?? 0} expanded={openId === banner.id}
              pulledCopies={pulledByAppearance[banner.id]}
              onToggle={() => toggleTile(banner.id)}
              onCopies={value => setCopies(previous => ({ ...previous,
                [banner.id]: Math.max(0, banner.kind === 'character' ? Math.min(7, value) : value),
              }))} />
          </div>
        ))}
      </div>
    );
  }

  const patches = groupHistory(schedule?.entries ?? []);
  // Keep a patch together when patch-long and shorter banners overlap.
  const archived = patches.filter(patch => patch.phases.every(phase => phase.entries.every(entry => entry.status === 'past')));
  const visible = patches.filter(patch => !archived.includes(patch));

  return (
    <div className="planner-screen">
      <header className="app-header">
        <h1>Pull Planner</h1>
        <span className="example-label" title="Banner dates have calendar-day precision. Forecast costs and income use your assumptions; selections are not saved.">
          {schedule ? `Banners ${schedule.coverage.from}–${schedule.coverage.through}` : 'Loading schedule'}
        </span>
        <div className="planner-account-totals">
          <span className="saved-pulls">{account?.currentBalancesConfirmed || budget.saved > 0
            ? `${budget.saved.toLocaleString()} ${budget.saved === 1 ? 'pull' : 'pulls'} available`
            : 'Savings not entered'}</span>
          {activeProfile && <span className="past-pull-count">{activeProfile.records.length.toLocaleString()} past {activeProfile.records.length === 1 ? 'pull' : 'pulls'}
            {history.archives.length > 1 && <span title="Change the selected profile in Account → Saved pull history"> · {activeProfile.uid ? `UID ${activeProfile.uid}` : `Backup profile ${activeProfile.profileId}`}</span>}
          </span>}
        </div>
        {accountScope !== 'shared' && <button className="account-button" disabled={!accountReady || Boolean(preview)} onClick={openAccount}>
          {account || activeProfile ? 'Account' : 'Import account'}
        </button>}
        {account && <button className="account-button" disabled={Boolean(preview)} onClick={() => setOutcomeOpen(true)}>Record result</button>}
      </header>
      {schedule?.release && <div className="release-status">
        <span role="status">
          {preview && <strong>Read-only preview · </strong>}
          {schedule.release.state === 'upcoming' ? `Patch ${schedule.release.patch} scheduled`
            : schedule.release.state === 'maintenance' ? `Maintenance · Patch ${schedule.release.patch}`
              : `Patch ${schedule.release.patch} · Scheduled opening reached (server status unverified)`}
          {schedule.release.state !== 'expected-live' && ` · Expected opening ${schedule.release.opensAt.replace('T', ' ').replace(':00Z', ' UTC')}`}
          {schedule.release.state === 'maintenance' && ` · ${Math.max(0, Math.ceil((Date.parse(schedule.release.opensAt) - Date.parse(schedule.now)) / 60_000))} min remaining`}
        </span>
        <label>Transition preview
          <select aria-label="Transition preview" value={preview ?? 'live'}
            onChange={event => setPreview(event.target.value === 'live' ? undefined : event.target.value as TransitionPreview)}>
            <option value="live">Real time</option>
            <option value="before">Before maintenance</option>
            <option value="maintenance">During maintenance</option>
            <option value="after">After opening</option>
          </select>
        </label>
        {preview && <button onClick={() => setPreview(undefined)}>Exit preview</button>}
      </div>}
      <div className="workspace" inert={Boolean(preview)}>
        <section className="timeline-scroll" aria-label="Banner timeline" tabIndex={0}>
          <div className="timeline-content">
            <TimelineSpine />
            {error && <p className="history-message" role="alert">{error}</p>}
            {!schedule && !error && <p className="history-message" role="status">Loading banner schedule…</p>}
            {schedule && (
              <>
                <BannerHistory onExpandedChange={setShowHistory} entries={archived.flatMap(patch => patch.phases.flatMap(phase => phase.entries))} pulledByAppearance={pulledByAppearance} />
                <div className="patches">
                  {visible.map(patch => (
                    <TimelinePatch key={patch.name} name={patch.name}
                      note={patch.phases.some(phase => phase.entries.some(entry => entry.certainty === 'speculative')) ? 'Speculative' : undefined}
                      current={patch.phases.some(phase => phase.entries.some(entry => entry.status === 'current'))}>
                      {patch.phases.map(phase => (
                        <TimelinePhase key={phase.key} patch={patch.name} number={phase.number}
                          phaseLabel={phase.label} channel={phase.channel}
                          dates={{ start: phase.start, end: phase.end }} state={phase.entries[0].status}>
                          {phase.entries.map(renderPair)}
                          {phase.entries.some(entry => entry.certainty === 'speculative') && (
                            <details className="speculation-details">
                              <summary>Prediction notes</summary>
                              {phase.entries.filter(entry => entry.certainty === 'speculative').map(entry => (
                                <div key={entry.id}>
                                  <p><strong>{entry.characterName}</strong> · Reviewed {entry.reviewedOn}</p>
                                  <p>{entry.speculationNote}</p>
                                  {entry.sources.map(source => <p key={source} className="source-url">{source}</p>)}
                                </div>
                              ))}
                            </details>
                          )}
                        </TimelinePhase>
                      ))}
                    </TimelinePatch>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
        <Forecast schedule={schedule} copies={copies} budget={budget} hasSavings={Boolean(account?.currentBalancesConfirmed)} showHistory={showHistory} />
      </div>
      {accountOpen && <AccountDialog planner={planner} scope={accountScope} account={account} onSaved={applyAccount}
        onHistoryChange={setHistory} onClose={() => setAccountOpen(false)} />}
      {outcomeOpen && account && <OutcomeDialog planner={planner} account={account} entries={schedule?.entries ?? []} copies={copies}
        onClose={() => setOutcomeOpen(false)} onSaved={(updated, result) => {
          applyAccount(updated);
          setCopies(previous => ({ ...previous, [result.appearanceId]: Math.max(0, (previous[result.appearanceId] ?? 0) - result.copies) }));
          setOpenId(null);
        }} />}
    </div>
  );
}
