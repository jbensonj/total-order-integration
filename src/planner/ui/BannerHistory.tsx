import { useLayoutEffect, useRef, useState } from 'react';
import type { ScheduleEntry } from '../shared/history';
import { TimelinePatch, TimelinePhase } from './Timeline';
import { groupHistory } from './history-layout';
import { BannerTile } from './BannerTile';

type AppearanceCounts = Readonly<Record<string, number>>;

export function HistoryPair({ entry, pulledByAppearance }: { entry: ScheduleEntry; pulledByAppearance?: AppearanceCounts }) {
  return (
    <div className="banner-pair">
      <div className="tile-slot">
        <BannerTile readOnly pulledCopies={pulledByAppearance?.[entry.id]} banner={{ id: entry.id, name: entry.characterName,
          initial: entry.characterName.charAt(0), kind: 'character' }} />
      </div>
      {entry.engineName && (
        <div className="tile-slot">
          <BannerTile readOnly pulledCopies={entry.engineAppearanceId ? pulledByAppearance?.[entry.engineAppearanceId] : undefined}
            banner={{ id: entry.engineAppearanceId ?? `${entry.id}-engine`, name: entry.engineName,
            initial: entry.engineName.charAt(0), kind: 'engine' }} />
        </div>
      )}
    </div>
  );
}

export function BannerHistory({ entries, onExpandedChange, pulledByAppearance }: {
  entries: ScheduleEntry[]; onExpandedChange: (expanded: boolean) => void; pulledByAppearance?: AppearanceCounts;
}) {
  const [expanded, setExpanded] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const previousTop = useRef<number | null>(null);

  useLayoutEffect(() => {
    const button = toggleRef.current;
    const scroller = button?.closest('.timeline-scroll');
    if (button && scroller && previousTop.current !== null) {
      // Keep the toggle (and the current banners below it) in place after resizing history.
      const content = button.closest<HTMLElement>('.timeline-content')!;
      content.style.removeProperty('--history-scroll-space');
      const target = scroller.scrollTop + button.getBoundingClientRect().top - previousTop.current;
      if (expanded) {
        // Preserve the original empty space below a schedule shorter than the viewport.
        const extra = Math.max(0, target + scroller.clientHeight - scroller.scrollHeight);
        content.style.setProperty('--history-scroll-space', `${extra}px`);
      }
      scroller.scrollTop = target;
    }
    previousTop.current = null;
  }, [expanded]);

  if (entries.length === 0) return null;

  const patches = groupHistory(entries);

  return (
    <>
      <div className={`history ${expanded ? 'expanded' : ''}`} id="previous-banners">
        {expanded ? (
          <>
            <div className="patches past-patches">
              {patches.map(patch => (
                <TimelinePatch key={patch.name} name={patch.name}>
                  {patch.phases.map(phase => (
                    <TimelinePhase key={phase.key} patch={patch.name} number={phase.number} phaseLabel={phase.label} channel={phase.channel}
                      state="past" dates={{ start: phase.start, end: phase.end }}>
                      {phase.entries.map(entry => <HistoryPair key={entry.id} entry={entry} pulledByAppearance={pulledByAppearance} />)}
                    </TimelinePhase>
                  ))}
                </TimelinePatch>
              ))}
            </div>
          </>
        ) : (
          <HistoryPair entry={patches.at(-1)!.phases.at(-1)!.entries.at(-1)!} pulledByAppearance={pulledByAppearance} />
        )}
      </div>
      <button
        ref={toggleRef}
        className="history-toggle"
        aria-expanded={expanded}
        aria-controls="previous-banners"
        onClick={() => {
          previousTop.current = toggleRef.current!.getBoundingClientRect().top;
          setExpanded(previous => !previous);
          onExpandedChange(!expanded);
        }}
      >
        {expanded ? 'Hide' : 'Show'} previous banners
      </button>
    </>
  );
}
