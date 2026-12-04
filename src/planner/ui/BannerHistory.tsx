import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { ScheduleEntry } from '../shared/history';
import { TimelinePatch, TimelinePhase } from './Timeline';
import { groupHistory } from './history-layout';

export function BannerHistory({ entries, onExpandedChange, hasOwned, renderPair }: {
  entries: ScheduleEntry[]; onExpandedChange: (expanded: boolean) => void;
  hasOwned: (entry: ScheduleEntry, kind: 'character' | 'engine') => boolean;
  renderPair: (entry: ScheduleEntry, hideUnknown?: boolean) => ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showOther, setShowOther] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const previousTop = useRef<number | null>(null);
  useLayoutEffect(() => {
    const button = toggleRef.current;
    const scroller = button?.closest('.timeline-scroll');
    if (!button || !scroller || previousTop.current === null) return;
    const content = button.closest<HTMLElement>('.timeline-content')!;
    content.style.removeProperty('--history-scroll-space');
    const target = scroller.scrollTop + button.getBoundingClientRect().top - previousTop.current;
    if (expanded) {
      const extra = Math.max(0, target + scroller.clientHeight - scroller.scrollHeight);
      content.style.setProperty('--history-scroll-space', `${extra}px`);
    }
    scroller.scrollTop = target;
    previousTop.current = null;
  }, [expanded]);
  if (!entries.length) return null;
  const owned = entries.filter(e => hasOwned(e, 'character') || hasOwned(e, 'engine'));
  const hasOther = entries.some(e => !hasOwned(e, 'character') || (e.engineAppearanceId && !hasOwned(e, 'engine')));
  const patches = groupHistory(expanded && showOther ? entries : owned);
  const last = patches.at(-1)?.phases.at(-1)?.entries.at(-1);
  return <>
    <div className={`history${expanded ? ' expanded' : ''}`} id="previous-banners">
      {expanded ? <>
        {hasOther && <button type="button" className="other-banners" aria-expanded={showOther}
          aria-controls="archive-patches" onClick={() => setShowOther(value => !value)}>
          {showOther ? 'Hide' : 'Show'} other past banners
        </button>}
        {!patches.length && <p className="archive-empty">No ownership recorded for previous banners.</p>}
        <div className="patches past-patches" id="archive-patches">
          {patches.map(patch => <TimelinePatch key={patch.name} name={patch.name}>
            {patch.phases.map(phase => <TimelinePhase key={phase.key} patch={patch.name} number={phase.number}
              phaseLabel={phase.label} channel={phase.channel} state="past" dates={{ start: phase.start, end: phase.end }}>
              {phase.entries.map(entry => renderPair(entry, !showOther))}
            </TimelinePhase>)}
          </TimelinePatch>)}
        </div>
      </> : last && renderPair(last, true)}
    </div>
    <button type="button" ref={toggleRef} className="history-toggle" aria-expanded={expanded} aria-controls="previous-banners"
      onClick={() => {
        previousTop.current = toggleRef.current!.getBoundingClientRect().top;
        setExpanded(!expanded); onExpandedChange(!expanded);
        if (expanded) setShowOther(false);
      }}>{expanded ? 'Hide' : 'Show'} previous banners</button>
  </>;
}
