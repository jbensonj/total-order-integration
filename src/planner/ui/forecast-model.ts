import type { ScheduleEntry } from '../shared/history';

export interface BudgetAssumptions {
  saved: number;
  income: number;
  characterCost: number;
  engineCost: number;
}

export const initialBudget: BudgetAssumptions = { saved: 0, income: 0, characterCost: 100, engineCost: 80 };
const day = (value: string) => Date.parse(`${value}T00:00:00Z`) / 86_400_000;

export function forecast(entries: ScheduleEntry[], copies: Record<string, number>, asOf: string, budget: BudgetAssumptions, showHistory = false) {
  const start = day(asOf);
  const active = entries.filter(entry => entry.status !== 'past' && day(entry.endDate) >= start);
  const end = Math.max(start + 1, ...active.map(entry => day(entry.endDate)));
  const patches = new Map<string, number>();
  const activePatches = new Set(active.map(entry => entry.patch));
  for (const entry of entries.filter(entry => showHistory || activePatches.has(entry.patch))) {
    const when = day(entry.startDate ?? entry.endDate);
    patches.set(entry.patch, Math.min(patches.get(entry.patch) ?? Infinity, when));
  }
  const events = new Map<number, { cost: number; names: string[] }>();
  for (const entry of active) {
    const when = day(entry.startDate ?? asOf);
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
  const allocationStart = Math.min(start, ...events.keys());
  const points = [{ day: allocationStart, balance: budget.saved, label: 'Current savings before planned allocations' }];
  let balance = budget.saved;
  let previous = allocationStart;
  for (const [when, event] of [...events].sort(([a], [b]) => a - b)) {
    if (previous < start && when > start) points.push({ day: start, balance, label: 'Now' });
    balance += (Math.max(start, when) - Math.max(start, previous)) * budget.income / 42;
    points.push({ day: when, balance, label: 'Before pulls' });
    balance -= event.cost;
    points.push({ day: when, balance, label: `${event.names.join(', ')}: ${event.cost} pulls` });
    previous = when;
  }
  if (previous < start) points.push({ day: start, balance, label: 'Now' });
  balance += (end - Math.max(start, previous)) * budget.income / 42;
  points.push({ day: end, balance, label: 'End of forecast' });
  return { start: Math.min(start, ...patches.values()), today: start, allocationStart, end, points, patches: [...patches].sort((a, b) => a[1] - b[1]),
    balance, minimum: Math.min(...points.map(point => point.balance)),
    withoutPulls: budget.saved + (end - start) * budget.income / 42 };
}
