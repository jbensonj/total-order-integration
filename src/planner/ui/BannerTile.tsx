import type { ReactNode } from 'react';
import type { Banner } from '../shared/banner';
import type { BannerEvidence } from '../model/banner-plan';
import { NumberInput } from './NumberInput';

const copyText = (n: number) => n.toLocaleString() + (n === 1 ? ' copy' : ' copies');

export function BannerTile({ banner, evidence, target, archived, expanded, onToggle, onTarget, children }: {
  banner: Banner; evidence: BannerEvidence; target: number; archived: boolean;
  expanded: boolean; onToggle: () => void; onTarget: (value: number) => void; children?: ReactNode;
}) {
  const { owned, onBanner } = evidence;
  const maxTarget = banner.kind === 'character' ? 7 : Math.max(1_000_000, owned);
  const count = archived ? onBanner : target;
  const status = count > 0 || (expanded && !archived) ? copyText(count) : archived ? '' : '+ Add';
  const evidenceText = [
    evidence.fromHistory && `${copyText(evidence.fromHistory)} in pull history` +
      (evidence.fromStable ? ` (${evidence.fromStable} from Stable Channel)` : ''),
    evidence.fromShowcase && (banner.kind === 'character'
      ? `Showcase M${evidence.fromShowcase - 1}`
      : `Showcase: ${copyText(evidence.fromShowcase)}${evidence.refinement ? `, highest R${evidence.refinement}` : ''}`),
    evidence.recorded && `${copyText(evidence.recorded)} in recorded results`,
  ].filter(Boolean).join(' · ');
  return <article className={`banner-tile${archived ? ' past-tile' : ''}${count ? ' selected' : ''}`}
    data-testid={`tile-${banner.id}`} data-selected={count > 0}>
    <button type="button" className="tile-header" onClick={onToggle} aria-expanded={expanded}
      aria-controls={`controls-${banner.id}`} aria-label={`${banner.name}${status ? ', ' + status : ''}`}>
      <span className="avatar" aria-hidden="true">{banner.initial}</span>
      <span className="tile-name">{banner.name}</span>
      <span className="tile-status">{status}</span>
      {(count > 0 || expanded) && <span className={`chevron ${expanded ? 'up' : ''}`} aria-hidden="true" />}
    </button>
    {expanded && <div id={`controls-${banner.id}`}>
      {archived ? <div className="tile-evidence">
        {onBanner ? `${copyText(onBanner)} recorded on this banner` : 'No copy recorded on this banner'}
      </div> : owned > 0 && <div className="tile-evidence">
        {onBanner > 0 && <div>{copyText(onBanner)} recorded on this banner</div>}
        {onBanner > 0 && owned > onBanner && <div>{copyText(owned)} owned in total</div>}
        {evidenceText || 'No ownership recorded'}
      </div>}
      {!archived && <div className="tile-controls">
        <button type="button" className="clear-copies" aria-label={`Clear ${banner.name} copies`}
          onClick={() => { onTarget(owned); onToggle(); }}>{owned ? 'Reset target' : 'Clear'}</button>
        <div className="stepper"><span>Target</span>
          <button aria-label={`Decrease ${banner.name} copies`} disabled={target <= owned} onClick={() => onTarget(target - 1)}>−</button>
          <NumberInput label={`${banner.name} copy count`} min={owned} max={maxTarget} value={target} onValue={onTarget}/>
          <button aria-label={`Increase ${banner.name} copies`} disabled={target >= maxTarget} onClick={() => onTarget(target + 1)}>+</button>
        </div>
      </div>}
      {children}
    </div>}
  </article>;
}
