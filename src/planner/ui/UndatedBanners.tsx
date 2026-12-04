import type { BannerEvidence } from '../model/banner-plan';
import type { UndatedAgent } from '../shared/history';
import { BannerTile } from './BannerTile';

const noEvidence: BannerEvidence = {
  owned: 0, onBanner: 0, fromHistory: 0, fromStable: 0, fromShowcase: 0, refinement: 0, recorded: 0,
};

export function UndatedBanners({ agents, targets, evidence, openId, onToggle, onTarget, layout = 'grid' }: {
  agents: UndatedAgent[]; targets: Readonly<Record<string, number>>; evidence: Readonly<Record<string, BannerEvidence>>;
  openId: string | null; layout?: 'timeline' | 'grid';
  onToggle: (id: string, owned: number, archived: boolean) => void; onTarget: (id: string, value: number) => void;
}) {
  return <div className={layout === 'timeline' ? 'undated-timeline' : 'undated-grid'}>{agents.map(agent => {
    const item = evidence[agent.id] ?? noEvidence;
    const banner = { id: agent.id, name: agent.characterName, initial: agent.characterName.charAt(0), kind: 'character' as const };
    return <BannerTile key={agent.id} banner={banner} archived={false} evidence={item}
      target={Math.max(item.owned, targets[agent.id] ?? 0)} expanded={openId === agent.id}
      onToggle={() => onToggle(agent.id, item.owned, false)} onTarget={value => onTarget(agent.id, value)}>
      <div className="undated-source">
        <span>{layout === 'timeline' ? 'Banner date unconfirmed' : 'Unconfirmed banner'}</span>
        {agent.sources.length > 0 && <a href={agent.sources[0]} target="_blank" rel="noreferrer">Source</a>}
      </div>
    </BannerTile>;
  })}</div>;
}
