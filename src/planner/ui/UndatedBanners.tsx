import type { ReactNode } from 'react';
import type { Banner } from '../shared/banner';
import type { UndatedAgent } from '../shared/history';

export function UndatedBanners({ agents, renderPair, layout = 'grid' }: {
  agents: UndatedAgent[];
  renderPair: (agent: UndatedAgent, details: (banner: Banner) => ReactNode) => ReactNode;
  layout?: 'timeline' | 'grid';
}) {
  const timeline = layout === 'timeline';
  // Alphabetical order keeps the two expected slots independent of release order.
  const rows = timeline ? [...agents].sort((a, b) => a.characterName.localeCompare(b.characterName)) : agents;
  return <div className={timeline ? 'undated-timeline' : 'undated-grid'}>
    {timeline && rows.length > 1 && <p className="phase-order-note">Phase order unconfirmed</p>}
    {rows.map(agent => {
      const pair = renderPair(agent, banner =>
        <div className="undated-source">
          <span>{timeline ? 'Banner date unconfirmed' : 'Unconfirmed banner'}</span>
          {banner.kind === 'character' && agent.sources.length > 0 &&
            <a href={agent.sources[0]} target="_blank" rel="noreferrer">Source</a>}
        </div>);
      return timeline ? <section key={agent.id} className="phase" aria-label={`${agent.characterName} expected phase`}>
        <div className="phase-marker upcoming"><span>Phase TBD</span><i aria-hidden="true" /></div>
        <div className="phase-pairs">{pair}</div>
      </section> : pair;
    })}
  </div>;
}
