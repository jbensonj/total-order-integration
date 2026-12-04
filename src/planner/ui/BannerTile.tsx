import type { Banner } from '../shared/banner';
import { NumberInput } from './NumberInput';

type Props = { banner: Banner; pulledCopies?: number } & ({ readOnly: true } | {
  readOnly?: false;
  copies: number; expanded: boolean;
  onToggle: () => void; onCopies: (copies: number) => void;
});

export function BannerTile(props: Props) {
  const { banner, pulledCopies = 0 } = props;
  const identity = <>
    <span className="avatar" aria-hidden="true">{banner.initial}</span>
    <span className="tile-name">{banner.name}
      {pulledCopies > 0 && <span className="tile-pulled" title="Recorded in this channel during this appearance">
        Pulled ×{pulledCopies.toLocaleString()}
      </span>}
    </span>
  </>;

  if (props.readOnly) {
    return <article className="banner-tile past-tile" data-testid={`tile-${banner.id}`}>
      <div className="tile-header">{identity}</div>
    </article>;
  }

  const { copies, expanded, onToggle, onCopies } = props;
  return <article className={`banner-tile ${copies > 0 ? 'selected' : ''}`}
    data-testid={`tile-${banner.id}`} data-selected={copies > 0}>
    <button className="tile-header" onClick={onToggle} aria-expanded={expanded}
      aria-controls={`controls-${banner.id}`}
      aria-label={`${banner.name}, ${copies} planned ${copies === 1 ? 'copy' : 'copies'}${pulledCopies > 0 ? `, pulled ×${pulledCopies}` : ''}`}>
      {identity}
      <span className="tile-status">{copies > 0 ? `${copies} ${copies === 1 ? 'copy' : 'copies'}` : expanded ? '0 copies' : '+ Add'}</span>
      {copies > 0 || expanded ? <span className={`chevron ${expanded ? 'up' : ''}`} aria-hidden="true" /> : null}
    </button>
    {expanded && <div className="tile-controls" id={`controls-${banner.id}`}>
      <button className="clear-copies" aria-label={`Clear ${banner.name} copies`}
        onClick={() => { onCopies(0); onToggle(); }}>Clear</button>
      <div className="stepper">
        <span>Copies</span>
        <button aria-label={`Decrease ${banner.name} copies`} disabled={copies === 0}
          onClick={() => onCopies(Math.max(0, copies - 1))}>−</button>
        <NumberInput label={`${banner.name} copy count`} value={copies} onValue={onCopies}
          max={banner.kind === 'character' ? 7 : 1_000_000} />
        <button aria-label={`Increase ${banner.name} copies`}
          disabled={banner.kind === 'character' && copies >= 7}
          onClick={() => onCopies(banner.kind === 'character' ? Math.min(7, copies + 1) : copies + 1)}>+</button>
      </div>
    </div>}
  </article>;
}
