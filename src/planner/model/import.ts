import type { AccountImport } from '../shared/account';

export function parseAccount(text: unknown): AccountImport {
  if (typeof text !== 'string' || text.length > 100_000 || !text.trim()) throw new Error('Choose a nonempty text file under 100 KB.');
  const fields: AccountImport['fields'] = {};
  const history: AccountImport['history'] = [];
  let section: 'fields' | 'pulls' | 'outfit' = 'fields';
  for (const [index, raw] of text.replace(/^\uFEFF/, '').split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.toLowerCase() === 'pull totals:') { section = 'pulls'; continue; }
    if (line.toLowerCase() === 'outfits:') { section = 'outfit'; continue; }
    if (section === 'fields') {
      const match = /^([a-z][a-z0-9_]*):\s*(.+)$/i.exec(line);
      if (!match || Object.hasOwn(fields, match[1])) throw new Error(`Invalid or duplicate field on line ${index + 1}.`);
      const [, key, value] = match;
      if (['snapshot_at', 'current_patch'].includes(key)) {
        if (key === 'snapshot_at' && (!value.endsWith('Z') || !Number.isFinite(Date.parse(value)))) throw new Error('snapshot_at must be a UTC timestamp ending in Z.');
        fields[key] = value;
      } else {
        const number = Number(value);
        if (!/^\d+(\.\d+)?$/.test(value) || !Number.isFinite(number) || number > 1_000_000_000) throw new Error(`Invalid amount on line ${index + 1}.`);
        fields[key] = number;
      }
    } else {
      const match = /^(.+?)\s+-\s+(\d+)(?:\s+(tapes|pulls|monochrome|polychrome))?$/i.exec(line);
      if (!match || Number(match[2]) > 1_000_000_000) throw new Error(`Invalid history entry on line ${index + 1}.`);
      history.push({ kind: section, name: match[1], amount: Number(match[2]),
        unit: match[3]?.toLowerCase() ?? (section === 'pulls' ? 'pulls' : 'unspecified'), date: null, copies: null });
    }
  }
  for (const key of ['monochrome', 'polychrome', 'encrypted_tapes']) {
    if (typeof fields[key] !== 'number' || !Number.isInteger(fields[key])) throw new Error(`Provide a whole-number ${key} balance (zero is allowed).`);
  }
  if (typeof fields.currency_per_pull !== 'number' || !Number.isInteger(fields.currency_per_pull) || fields.currency_per_pull <= 0) {
    throw new Error('Provide a positive whole-number currency_per_pull.');
  }
  const warnings = ['Imported balances are checkpoints; listed expenses are never deducted from them again.',
    'Names are preserved as written. History is not yet matched to catalog characters or banners.',
    'Cost averages, price budgets, reserves, and top-up amounts are assumptions, not recorded transactions.'];
  if (!fields.snapshot_at) warnings.push('Snapshot time is unknown; import time will be stored separately.');
  if (history.length) warnings.push('History dates, copies obtained, and whether pull totals include engines are unknown.');
  if (history.some(row => row.unit === 'unspecified')) warnings.push('An outfit expense has an unspecified currency.');
  for (const key of ['character_pity', 'character_guaranteed', 'engine_pity', 'engine_guaranteed']) {
    if (!Object.hasOwn(fields, key)) warnings.push(`${key.replaceAll('_', ' ')}: unknown.`);
  }
  return { fields, history, warnings, currentBalancesConfirmed: false };
}
