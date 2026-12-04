import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { ScheduleEntry } from '../shared/history';
import { TimelinePatch, TimelinePhase } from './Timeline';
import { groupHistory } from './history-layout';

export function BannerHistory({ entries, onExpandedChange, participatedPatches, referenceYear, renderPair }: {
  entries: ScheduleEntry[]; onExpandedChange: (expanded: boolean) => void;
  participatedPatches: ReadonlySet<string>;
  referenceYear: number;
  renderPair: (entry: ScheduleEntry) => ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showOther, setShowOther] = useState(false);
  const anchor = useRef<{ button: HTMLButtonElement; top: number } | null>(null);
  function anchorAt(button: HTMLButtonElement) {
    anchor.current = { button, top: button.getBoundingClientRect().top };
  }
  useLayoutEffect(() => {
    if (!anchor.current) return;
    const { button, top } = anchor.current;
    anchor.current = null;
    const scroller = button.closest('.timeline-scroll');
    const content = button.closest<HTMLElement>('.timeline-content');
    if (!scroller || !content) return;
    content.style.removeProperty('--history-scroll-space');
    const target = scroller.scrollTop + button.getBoundingClientRect().top - top;
    if (expanded) {
      const extra = Math.max(0, target + scroller.clientHeight - scroller.scrollHeight);
      content.style.setProperty('--history-scroll-space', `${extra}px`);
    }
    scroller.scrollTop = target;
  }, [expanded, showOther]);
  if (!entries.length) return null;
  const patches = groupHistory(entries);
  const recorded = (patch: typeof patches[number]) => participatedPatches.has(patch.name);
  const played = patches.filter(recorded);
  const lastOther = patches.reduce((last, patch, index) => recorded(patch) ? last : index, -1);
  // The extra disclosure sits just after the newest hidden patch. Opening it
  // reveals patches above the button and preserves the timeline's date order.
  const earlier = patches.slice(0, lastOther + 1);
  const later = patches.slice(lastOther + 1);
  function preview(patch: typeof patches[number] | undefined) {
    const last = patch?.phases.at(-1)?.entries.at(-1);
    return last && <div className="archive-preview" aria-hidden="true" inert>
      <div className="archive-preview-content">
        <div className="phase-marker past"><i /></div>
        {renderPair(last)}
      </div>
    </div>;
  }
  function renderPatch(patch: typeof patches[number]) {
    return <TimelinePatch key={patch.name} name={patch.name}>
      {patch.phases.map(phase => <TimelinePhase key={phase.key} patch={patch.name} phase={phase} state="past"
        referenceYear={referenceYear} renderPair={renderPair} />)}
    </TimelinePatch>;
  }
  return <>
    <div className="history" id="previous-banners">
      {expanded ? <>
        {lastOther >= 0 && <>
          <div className="patches past-patches" id="archive-patches">
            {(showOther ? earlier : earlier.filter(recorded)).map(renderPatch)}
            {!showOther && preview(patches[lastOther])}
          </div>
          <button type="button" className="history-toggle" aria-expanded={showOther} aria-controls="archive-patches"
            onClick={event => { anchorAt(event.currentTarget); setShowOther(open => !open); }}>
            {showOther ? 'Hide' : 'Show'} other past banners
          </button>
        </>}
        {!played.length && !showOther && <p className="archive-empty">No pull history recorded for previous patches.</p>}
        <div className="patches past-patches">{later.map(renderPatch)}</div>
      </> : preview(played.at(-1))}
    </div>
    <button type="button" className="history-toggle" aria-expanded={expanded} aria-controls="previous-banners"
      onClick={event => {
        anchorAt(event.currentTarget);
        setExpanded(!expanded); onExpandedChange(!expanded);
        if (expanded) setShowOther(false);
      }}>{expanded ? 'Hide' : 'Show'} previous banners</button>
  </>;
}
