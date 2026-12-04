import type { ScheduleEntry } from '../shared/history';

export interface BudgetAssumptions {
  saved: number;
  income: number;
  characterCost: number;
  engineCost: number;
}

export const initialBudget: BudgetAssumptions = { saved: 0, income: 0, characterCost: 100, engineCost: 80 };
const day = (value: string) => Date.parse(`${value}T00:00:00Z`) / 86_400_000;

export function forecast(entries: ScheduleEntry[], copies: Record<string, number>, asOf: string, budget: BudgetAssumptions, showHistory = false, undatedReserve = 0) {
  const start = day(asOf);
  const dated = entries.filter(entry => entry.certainty === 'confirmed' && entry.startDate && entry.endDate);
  const active = dated.filter(entry => entry.status !== 'past' && day(entry.endDate) >= start);
  const end = Math.max(start + 1, ...active.map(entry => day(entry.endDate)));
  const patches = new Map<string, number>();
  const activePatches = new Set(active.map(entry => entry.patch));
  let currentStart = start;
  for (const entry of dated.filter(entry => showHistory || activePatches.has(entry.patch))) {
    const when = day(entry.startDate ?? entry.endDate);
    patches.set(entry.patch, Math.min(patches.get(entry.patch) ?? Infinity, when));
    if (activePatches.has(entry.patch)) currentStart = Math.min(currentStart, when);
  }
  const events = new Map<number, { cost: number; names: string[] }>();
  for (const entry of active) {
    const when = Math.max(start, day(entry.startDate ?? asOf));
    const characterCopies = copies[entry.id] ?? 0;
    const engineCopies = copies[entry.engineAppearanceId ?? ''] ?? 0;
    const cost = characterCopies * budget.characterCost + engineCopies * budget.engineCost;
    if (characterCopies + engineCopies > 0) {
      const event = events.get(when) ?? { cost: 0, names: [] };
      event.cost += cost;
      if (characterCopies) event.names.push(`${entry.characterName} × ${characterCopies}`);
      if (engineCopies) event.names.push(`${entry.engineName} × ${engineCopies}`);
      events.set(when, event);
    }
  }
  const points = [{ day: start, balance: budget.saved, label: 'Starting balance for this forecast' }];
  let balance = budget.saved;
  if (undatedReserve > 0) {
    balance -= undatedReserve;
    points.push({ day: start, balance, label: `Reserved for undated targets · ${undatedReserve} pulls` });
  }
  let previous = start;
  for (const [when, event] of [...events].sort(([a], [b]) => a - b)) {
    balance += (when - previous) * budget.income / 42;
    points.push({ day: when, balance, label: 'Before pulls' });
    balance -= event.cost;
    points.push({ day: when, balance, label: `${event.names.join(', ')}: ${event.cost} pulls` });
    previous = when;
  }
  balance += (end - previous) * budget.income / 42;
  points.push({ day: end, balance, label: 'End of forecast' });
  return { start: Math.min(start, ...patches.values()), currentStart, today: start, end, points, patches: [...patches].sort((a, b) => a[1] - b[1]),
    balance, minimum: Math.min(...points.map(point => point.balance)),
    withoutPulls: budget.saved + (end - start) * budget.income / 42 };
}
