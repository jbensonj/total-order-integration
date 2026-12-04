import rules from './catalog.mjs';
const setIds = new Map(Object.values(rules.sets).map(([id, name]) => [name, id]));
export const catalog = [...setIds.keys()].sort();
export const subStats = Object.keys(rules.sub.S);
export const mainStats = slot => rules.slotMains[slot] ?? [];
const maxLevel = {S:15, A:12, B:9};
const startLines = {S:3, A:2, B:1};
const flat = new Set(['HP','ATK','DEF','Anomaly Proficiency']);

export function mainValue(slot, stat, level, rarity='S') {
  const row = rules.main[rarity]?.[stat];
  if (!row || !mainStats(slot).includes(stat)) return null;
  if (level === maxLevel[rarity]) return row[2];
  const value = Math.min(row[2], row[0] + level * row[1]);
  return flat.has(stat) ? Math.floor(value + 1e-8) : Math.round(value * 100) / 100;
}

function numeric(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+(?:\.\d+)?%?$/.test(value.trim()))) {
    throw Error('Enter a numeric stat value.');
  }
  const number = Number(String(value).replace('%', ''));
  if (!Number.isFinite(number) || number < 0) throw Error('Enter a finite, nonnegative stat value.');
  return number;
}

function scannerStat(obj, rarity, slot) {
  if (!obj || Object.keys(obj).length !== 1) throw Error('The scanner stat must contain one name and value.');
  const [[name, input]] = Object.entries(obj);
  const value = numeric(input);
  let stat = rules.stats[name.replace(/%$/, '')];
  if (!stat) throw Error('Unknown scanner stat: ' + name);
  if (['HP','ATK','DEF'].includes(stat)) {
    if (name.endsWith('%') || String(input).endsWith('%') || slot > 3) stat += '%';
    else if (!slot) {
      const fits = key => {
        const step = rules.sub[rarity]?.[key], n = value / step;
        return Math.abs(n - Math.round(n)) < 1e-7 && n >= 1 && n <= Math.floor(maxLevel[rarity]/3)+1;
      };
      if (fits(stat) === fits(stat+'%')) throw Error('Ambiguous flat or percent scanner value for ' + name);
      if (fits(stat+'%')) stat += '%';
    }
  }
  return {stat,value};
}

const integer = value => typeof value === 'number' || typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : NaN;
function physical(input, index) {
  if(!input || typeof input!=='object' || Array.isArray(input)) throw Error('Expected a disc object.');
  const raw = Object.hasOwn(input, '名称');
  const slot = integer(raw ? input['槽位'] : input.slot);
  const rarity = String(raw ? input['品质'] : input.rarity).toUpperCase();
  const level = integer(raw ? input['等级'] : input.level);
  if (!Object.hasOwn(maxLevel,rarity) || !Number.isInteger(level) || level<0 || level>maxLevel[rarity] ||
      !Number.isInteger(slot) || slot<1 || slot>6) throw Error('Invalid disc slot, rarity or level.');
  const set = raw ? rules.sets[input['名称']]?.[1] : input.set;
  if (input.set_id!=null && input.set_id!==setIds.get(set)) throw Error('The set ID does not match its name.');
  if (!setIds.has(set)) throw Error('Unknown disc set: ' + (set ?? input['名称']));
  const fromMain = raw ? scannerStat(input['主属性'], rarity, slot) : input.main;
  if (!fromMain || !mainStats(slot).includes(fromMain.stat)) throw Error('Invalid main stat for slot ' + slot);
  const main = {stat:fromMain.stat, value:numeric(fromMain.value)};
  const expected = mainValue(slot,main.stat,level,rarity);
  const discrepancy = Math.abs(main.value - expected) > (flat.has(main.stat) ? 1.001 : .011);
  if (discrepancy) throw Error('The main stat does not match this rarity and level (expected ' + expected + ').');
  const taken = new Set([main.stat]);
  const lines = raw ? input['副属性'].map(s=>scannerStat(s,rarity,0)) : input.substats;
  if (!Array.isArray(lines) || lines.length>4) throw Error('A disc needs its substats.');
  const substats = lines.map(s => {
    const stat = s.stat, value = numeric(s.value), unit = rules.sub[rarity][stat];
    const rolls = Math.round(value / unit);
    if (!subStats.includes(stat) || taken.has(stat) || !(rolls>=1 && rolls<=1+Math.floor(maxLevel[rarity]/3)) ||
        Math.abs(value - rolls*unit) > .001 || (s.rolls != null && s.rolls !== rolls) || (s.enhancements != null && s.enhancements !== rolls-1)) {
      throw Error('Invalid or repeated substat: ' + stat + ' ' + value);
    }
    taken.add(stat);
    return {stat,value,rolls,enhancements:rolls-1};
  });
  const total = substats.reduce((n,s)=>n+s.rolls,0), start = total - Math.floor(level/3);
  if (![startLines[rarity], startLines[rarity]+1].includes(start) || substats.length !== Math.min(4,total)) {
    throw Error('The number of substat rolls does not match this disc’s rarity and level.');
  }
  const scanIndex = integer(input.scan_index ?? input['序号'] ?? index);
  if (!Number.isSafeInteger(scanIndex) || scanIndex<1) throw Error('Invalid disc number.');
  const id = input.id ?? 'scan-'+scanIndex;
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw Error('Invalid physical disc ID.');
  return {id, scan_index:scanIndex, slot, rarity, level, set, main, substats};
}

function checkInventory(input, recover) {
  const rows = Array.isArray(input) ? input : input?.discs;
  if (!Array.isArray(rows) || input?.format === 'ZOD') throw Error('Choose a Scanner.Next export or a saved optimizer inventory.');
  if (input?.normalization && input?.retrieved_utc || rows.some(d=>String(d?.id || '').startsWith('zfae-'))) {
    throw Error('This is an equipped showcase. Import a warehouse scan.');
  }
  if (rows.length > 5000) throw Error('Inventory exceeds 5,000 discs.');
  if (input.record_count != null && input.record_count !== rows.length) throw Error('Inventory record count differs from the number of discs.');
  const discs=[], rejected=[], ids=new Set(), numbers=new Set();
  for (const [index,row] of rows.entries()) {
    let piece;
    try {piece=physical(row,index+1);} catch(error) {
      const message='Disc '+(index+1)+': '+error.message;
      if(!recover) throw Error(message);
      rejected.push({row:index+1,message});
      continue;
    }
    if(ids.has(piece.id) || numbers.has(piece.scan_index)) throw Error('Disc '+(index+1)+': Repeated physical ID or scan number.');
    ids.add(piece.id);numbers.add(piece.scan_index);discs.push(piece);
  }
  const complete = input?.complete_for_displayed_count;
  if (complete === true && input.displayed_warehouse_count != null && input.displayed_warehouse_count !== rows.length) {
    throw Error('The warehouse count and the scan disagree.');
  }
  if(!discs.length && rejected.length) throw Error(rejected[0].message);
  return {inventory:{discs},rejected};
}

export function normalizeInventory(input) {
  return checkInventory(input,false).inventory;
}

// Recovery produces a local preview. Only an explicit action can save these rows.
export function previewInventory(input) {
  return checkInventory(input,true);
}
