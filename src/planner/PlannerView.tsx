import './planner.css';
import { usePlannerAccount } from './PlannerAccount';
import type { ShowcaseGear } from './model/pulled-items';
import { additionalTargets, bannersFor, buildBannerEvidence } from './model/banner-plan';
import { participatedPatches } from './model/patch-participation';
import { exchangePulls } from './model/wallet';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Banner } from './shared/banner';
import type { ScheduleData, ScheduleEntry, UndatedAgent } from './shared/history';
import { BannerTile } from './ui/BannerTile';
import { BannerHistory } from './ui/BannerHistory';
import { UndatedBanners } from './ui/UndatedBanners';
import { Forecast } from './ui/Forecast';
import { initialBudget } from './ui/forecast-model';
import { TimelinePatch, TimelinePhase } from './ui/Timeline';
import { TimelineSpine } from './ui/TimelineSpine';
import { groupHistory } from './ui/history-layout';

interface PlannerProps {
  onAccount: () => void;
  showcase?: ShowcaseGear[] | null;
  showcaseUid?: string | null;
}

function availability(entries: ScheduleEntry[]): ScheduleEntry['status'] {
  if (entries.every(entry => entry.status === 'past')) return 'past';
  if (entries.every(entry => entry.status === 'upcoming')) return 'upcoming';
  return 'current';
}

export default function PlannerView({ onAccount, showcase, showcaseUid }: PlannerProps) {
  const { scope: accountScope, planner, wallet: account, history, error: accountError } = usePlannerAccount();
  const [targets, setTargets] = useState<Record<string, number>>({});
  const [exchanges, setExchanges] = useState({ monochrome: false, residualSignals: false });
  const [openId, setOpenId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const [schedule, setSchedule] = useState<ScheduleData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const activeProfile = history.archives.find(archive => archive.key === history.activeKey);
  const sameShowcase = accountScope !== 'shared' && !!showcaseUid && (accountScope === 'guest'
    ? !activeProfile || activeProfile.uid === showcaseUid : accountScope === showcaseUid);
  const applicableShowcase = sameShowcase ? showcase : null;
  const outcomes = accountScope === 'guest' && history.archives.length > 1 ? undefined : account?.outcomes;
  const undatedAgents = useMemo(() => [...(schedule?.announced ?? []), ...(schedule?.speculative ?? [])], [schedule]);
  const evidence = useMemo(() => buildBannerEvidence(schedule?.entries ?? [], activeProfile?.records ?? [],
    applicableShowcase ?? null, outcomes ?? [], undatedAgents), [schedule, activeProfile, applicableShowcase, outcomes, undatedAgents]);
  const patchHistory = useMemo(() => participatedPatches(schedule?.entries ?? [], activeProfile?.records ?? [], outcomes, evidence),
    [schedule, activeProfile, outcomes, evidence]);
  const copies = useMemo(() => additionalTargets(schedule?.entries ?? [], evidence, targets, undatedAgents),
    [schedule, evidence, targets, undatedAgents]);
  const forecastBudget = { ...initialBudget };
  if (account?.currentBalancesConfirmed) {
    forecastBudget.saved = Number(account.fields.encrypted_tapes) +
      Math.floor(Number(account.fields.polychrome) / Number(account.fields.currency_per_pull)) + exchangePulls(account, exchanges);
    if (typeof account.fields.default_patch_income_pulls === 'number') forecastBudget.income = account.fields.default_patch_income_pulls;
  }
  const undatedReserve = undatedAgents.flatMap(bannersFor).reduce((total, banner) => {
    const cost = banner.kind === 'character' ? forecastBudget.characterCost : forecastBudget.engineCost;
    return total + (copies[banner.id] ?? 0) * cost;
  }, 0);

  const previousProfile = useRef(history.activeKey);
  useEffect(() => {
    if (previousProfile.current && previousProfile.current !== history.activeKey) {
      setTargets({}); setOpenId(null);
    }
    previousProfile.current = history.activeKey;
  }, [history.activeKey]);

  useEffect(() => {
    let cancelled = false;
    let sequence = 0;
    let boundaryTimer: number | undefined;
    async function load() {
      const request = ++sequence;
      try {
        const result = await planner.getSchedule();
        if (!cancelled && request === sequence) {
          setSchedule(result); setError(null);
          window.clearTimeout(boundaryTimer);
          if (result.release) {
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
  }, [planner]);

  function toggleTile(id: string, owned: number, archived: boolean) {
    if (openId === id) { setOpenId(null); return; }
    setOpenId(id);
    if (!owned && !archived) setTargets(previous => ({ ...previous, [id]: Math.max(1, previous[id] ?? 0) }));
  }

  function setTarget(id: string, value: number) {
    setTargets(previous => ({ ...previous, [id]: Math.max(evidence[id].owned, value) }));
  }

  function renderPair(entry: ScheduleEntry | UndatedAgent, details?: (banner: Banner) => ReactNode) {
    const archived = 'status' in entry && entry.status === 'past';
    const banners = bannersFor(entry);
    const openPair = banners.some(banner => banner.id === openId);
    return (
      <div className={`banner-pair ${openPair ? 'has-open-tile' : ''}`} key={entry.id}>
        {banners.map(banner => {
          const item = evidence[banner.id];
          const owned = item.owned;
          return <div className={`tile-slot ${banner.kind} ${openPair && openId !== banner.id ? 'with-stems' : ''}`} key={banner.id}>
            <BannerTile banner={banner} evidence={item} target={Math.max(owned, targets[banner.id] ?? 0)}
              archived={archived} expanded={openId === banner.id} onToggle={() => toggleTile(banner.id, owned, archived)}
              onTarget={value => setTarget(banner.id, value)}>
              {banner.kind === 'engine' && !entry.engineName
                ? <div className="undated-source">Expected signature W-Engine · Name unconfirmed</div>
                : details?.(banner)}
            </BannerTile>
          </div>;
        })}
      </div>
    );
  }

  const patches = groupHistory(schedule?.entries.filter(entry => entry.certainty === 'confirmed') ?? []).map(patch => {
    const entries = patch.phases.flatMap(phase => phase.entries);
    return { ...patch, entries, state: availability(entries) };
  });
  const archive = patches.filter(patch => patch.state === 'past').flatMap(patch => patch.entries);
  const referenceYear = new Date(schedule?.now ?? Date.now()).getFullYear();
  function renderPatch(patch: typeof patches[number]) {
    const ended = patch.entries[0].patchEndUtc;
    const current = patch.state === 'current' && (!ended || Date.parse(ended) > Date.parse(schedule!.now));
    return <TimelinePatch key={patch.name} name={patch.name} current={current}>
      {patch.phases.map(phase => <TimelinePhase key={phase.key} patch={patch.name} phase={phase}
        state={availability(phase.entries)} referenceYear={referenceYear} renderPair={renderPair} />)}
    </TimelinePatch>;
  }
  const announcedByPatch = new Map<string, UndatedAgent[]>();
  for (const agent of schedule?.announced ?? []) {
    const patch = agent.patchHint ?? '';
    if (!announcedByPatch.has(patch)) announcedByPatch.set(patch, []);
    announcedByPatch.get(patch)!.push(agent);
  }

  return (
    <div className="planner-screen">
      <header className="app-header">
        <h1>Pull Planner</h1>
        <div className="planner-account-totals">
          <span className="saved-pulls">{account?.currentBalancesConfirmed || forecastBudget.saved > 0
            ? `${forecastBudget.saved.toLocaleString()} ${forecastBudget.saved === 1 ? 'pull' : 'pulls'} available`
            : 'Savings not entered'}</span>
          {activeProfile && <span className="past-pull-count">{activeProfile.records.length.toLocaleString()} past {activeProfile.records.length === 1 ? 'pull' : 'pulls'}
            {history.archives.length > 1 && <span title="Change the selected profile in Account → Saved pull history"> · {activeProfile.uid ? `UID ${activeProfile.uid}` : `Backup profile ${activeProfile.profileId}`}</span>}
          </span>}
        </div>
        {accountScope !== 'shared' && <button className="account-button" onClick={onAccount}>Account</button>}
      </header>
      <div className="workspace">
        <section className="timeline-scroll" aria-label="Banner timeline" tabIndex={0}>
          <div className="timeline-content">
            <TimelineSpine />
            {(error || accountError) && <p className="history-message" role="alert">{error || accountError}</p>}
            {!schedule && !error && <p className="history-message" role="status">Loading banner schedule…</p>}
            {schedule && (
              <>
                <BannerHistory onExpandedChange={setShowHistory} entries={archive}
                  participatedPatches={patchHistory} referenceYear={referenceYear} renderPair={renderPair} />
                <div className="patches">{patches.filter(patch => patch.state === 'current').map(renderPatch)}</div>
                <section aria-label="Confirmed upcoming characters">
                  <h2 className="timeline-section-title">Confirmed upcoming characters</h2>
                  <div className="patches">{patches.filter(patch => patch.state === 'upcoming').map(renderPatch)}</div>
                  {[...announcedByPatch].map(([patch, agents]) => patch
                    ? <TimelinePatch key={patch} name={patch} note="Expected"><UndatedBanners agents={agents} layout="timeline" renderPair={renderPair} /></TimelinePatch>
                    : <UndatedBanners key="undated" agents={agents} layout="timeline" renderPair={renderPair} />)}
                </section>
                {schedule.speculative.length > 0 && <section aria-label="Speculative characters">
                  <h2 className="timeline-section-title">Speculative characters</h2>
                  <UndatedBanners agents={schedule.speculative} renderPair={renderPair} />
                </section>}
              </>
            )}
          </div>
        </section>
        <Forecast schedule={schedule} copies={copies} budget={forecastBudget} hasSavings={Boolean(account?.currentBalancesConfirmed)}
          exchanges={exchanges} onExchangesChange={setExchanges} showHistory={showHistory} undatedReserve={undatedReserve} />
      </div>
    </div>
  );
}
