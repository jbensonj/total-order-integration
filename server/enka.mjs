import { agentNames, engineNames } from '../src/roster/catalog.mjs';

export const validUid = uid => typeof uid === 'string' && /^[1-9][0-9]{7,9}$/.test(uid);
export function failure(status, message) {
  return Object.assign(new Error(message), { status });
}

export function parseShowcase(raw, uid) {
  const player = raw?.PlayerInfo;
  const avatars = player?.ShowcaseDetail?.AvatarList ?? [];
  if (String(raw?.uid) !== uid || !player || (!player.SocialDetail && !player.ShowcaseDetail) ||
      !Array.isArray(avatars) || !Number.isSafeInteger(raw.ttl) || raw.ttl < 0) {
    throw failure(502, 'The showcase provider returned incomplete data.');
  }
  const agents = [];
  const seen = new Set();
  for (const avatar of avatars) {
    if (!avatar || avatar.IsHidden === true) continue;
    if ((avatar.IsHidden !== undefined && avatar.IsHidden !== false) || !Number.isSafeInteger(avatar.Id) || seen.has(avatar.Id)) {
      throw failure(502, 'The showcase provider returned inconsistent agent data.');
    }
    seen.add(avatar.Id);
    const w = avatar.Weapon;
    const cinema = avatar.TalentLevel;
    agents.push({
      id: avatar.Id, owner: agentNames[avatar.Id] ?? `Agent #${avatar.Id}`,
      mindscape: Number.isInteger(cinema) && cinema >= 0 && cinema <= 6 ? `M${cinema}` : null,
      w_engine_id: Number.isSafeInteger(w?.Id) && w.Id > 0 ? w.Id : null,
      w_engine: w?.Id > 0 ? (engineNames[w.Id] ?? `W-Engine #${w.Id}`) : null,
      refinement: Number.isInteger(w?.UpgradeLevel) && w.UpgradeLevel >= 1 && w.UpgradeLevel <= 5 ? `R${w.UpgradeLevel}` : null,
    });
  }
  return {uid, ttl:raw.ttl, signature:typeof player.SocialDetail?.Desc === 'string' ? player.SocialDetail.Desc : '', agents};
}

export function showcaseProvider(request = fetch, now = Date.now) {
  const cache = new Map(), pending = new Map();
  let cooldown = 0;
  async function read(uid) {
    const response = await request(`https://enka.network/api/zzz/uid/${uid}`, {
      redirect:'error', signal:AbortSignal.timeout(9000),
      headers:{Accept:'application/json', 'User-Agent':'TotalOrderIntegration/0.1 (github.com/jbensonj/total-order-integration)'},
    });
    if (response.status === 429) {
      const retry = response.headers.get('retry-after');
      const delay = retry && /^\d+$/.test(retry) ? Number(retry)*1000 : (Date.parse(retry)-now());
      cooldown = now() + (delay > 0 ? delay : 60_000);
      throw failure(429, 'Enka is limiting requests. Try again later.');
    }
    if (response.status === 404) throw failure(404, 'Enka could not find this public showcase.');
    if (!response.ok) throw failure(502, 'Enka could not return the showcase.');
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 1024*1024) throw failure(502, 'The showcase response exceeded the size limit.');
      chunks.push(chunk);
    }
    const result = parseShowcase(JSON.parse(Buffer.concat(chunks).toString()), uid);
    if (result.ttl > 0) {
      if (cache.size >= 256) cache.delete(cache.keys().next().value);
      cache.set(uid, {until:now()+result.ttl*1000, result});
    }
    return result;
  }
  return async uid => {
    if (!validUid(uid)) throw failure(400, 'Enter an 8- to 10-digit game UID.');
    if (cache.get(uid)?.until > now()) return cache.get(uid).result;
    if (cooldown > now()) throw failure(429, 'Enka is limiting requests. Try again later.');
    if (!pending.has(uid)) {
      if (pending.size >= 10) throw failure(503, 'Showcase lookups are busy. Try again shortly.');
      pending.set(uid, read(uid).catch(e => {throw e.status ? e : failure(502,'Enka could not be reached. Try again shortly.');}).finally(() => pending.delete(uid)));
    }
    return pending.get(uid);
  };
}
