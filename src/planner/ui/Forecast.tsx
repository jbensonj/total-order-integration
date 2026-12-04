import type { ScheduleData } from '../shared/history';
import { forecast, type BudgetAssumptions } from './forecast-model';
import { NumberInput } from './NumberInput';

export function Forecast({ schedule, copies, budget, onBudget, showHistory }: {
  showHistory: boolean;
  schedule: ScheduleData | null;
  copies: Record<string, number>;
  budget: BudgetAssumptions;
  onBudget: (value: BudgetAssumptions) => void;
}) {
  const data = forecast(schedule?.entries ?? [], copies, schedule?.asOf ?? new Date().toISOString().slice(0, 10), budget, showHistory);
  const chartWidth = Math.max(550, data.patches.length * 72);
  const left = 58, right = chartWidth - 20, top = 30, bottom = 365;
  const low = Math.floor(Math.min(0, data.minimum) / 100) * 100;
  const high = Math.max(100, Math.ceil(Math.max(budget.saved, data.withoutPulls) / 100) * 100);
  const x = (day: number) => left + (day - data.start) / (data.end - data.start) * (right - left);
  const y = (balance: number) => bottom - (balance - low) / (high - low) * (bottom - top);
  const fields: [keyof BudgetAssumptions, string][] = [
    ['saved', 'Pulls available now'], ['income', 'Income per patch (42 days)'],
    ['characterCost', 'Pulls per character copy'], ['engineCost', 'Pulls per engine copy'],
  ];
  const format = (value: number) => Math.round(value).toLocaleString();
  let nextLabelX = left;
  const patchLabels = data.patches.map(([patch, day]) => {
    const width = patch.length * 9;
    const labelX = Math.max(nextLabelX, x(day) - width / 2);
    nextLabelX = labelX + width + 18;
    return { patch, day, labelX, width };
  });
  // Pull labels back from the right edge while preserving their spacing.
  let labelRight = right;
  for (const label of [...patchLabels].reverse()) {
    label.labelX = Math.min(label.labelX, labelRight - label.width);
    labelRight = label.labelX - 18;
  }
  return <aside className="forecast" aria-labelledby="forecast-heading">
    <h2 id="forecast-heading">Pulls remaining</h2>
    <p className="forecast-subtitle">Your plan · dashed line shows saving without pulls</p>
    <div className="chart-scroll" tabIndex={0} aria-label="Forecast timeline">
    <svg className="budget-chart" style={{ minWidth: chartWidth > 550 ? chartWidth : undefined }} viewBox={`0 0 ${chartWidth} 420`} role="img" aria-labelledby="chart-title chart-description">
      <title id="chart-title">Projected pull balance by banner date</title>
      <desc id="chart-description">Planned costs are positioned at each banner's start, including active banners. These are budget allocations, not recorded historical balances. Income accrues from today. Final balance: {format(data.balance)} pulls.</desc>
      <text x="12" y="14" className="axis-title">Pulls</text>
      {Array.from({ length: 5 }, (_, index) => low + (high - low) * index / 4).map(value => <g key={value}>
        <line x1={left} y1={y(value)} x2={right} y2={y(value)} className="gridline" />
        <text x={left - 8} y={y(value) + 5} textAnchor="end">{format(value)}</text>
      </g>)}
      <path d={`M${left},${top} V${bottom} H${right}`} className="axis" />
      <line x1={left} y1={y(0)} x2={right} y2={y(0)} className="axis" />
      <line x1={x(data.today)} x2={x(data.today)} y1={top} y2={bottom} className="gridline" />
      <text x={x(data.today) + 4} y={top - 8}>Now</text>
      <path d={`M${x(data.allocationStart)},${y(budget.saved)} H${x(data.today)} L${right},${y(data.withoutPulls)}`} className="saving-line" />
      <polyline points={data.points.map(point => `${x(point.day)},${y(point.balance)}`).join(' ')} className="balance-line" />
      {data.points.map((point, index) => <circle key={index} cx={x(point.day)} cy={y(point.balance)} r="3" fill="var(--accent)">
        <title>{new Date(point.day * 86_400_000).toISOString().slice(0, 10)} · {point.label} · {format(point.balance)} remaining</title>
      </circle>)}
      {patchLabels.map(({ patch, day, labelX, width }) => <g key={patch}>
        <path d={`M${x(day)},${bottom} v6`} className="axis" />
        <text className="patch-axis-label" x={labelX} y={bottom + 31}>{patch}</text>
      </g>)}
    </svg>
    </div>
    {showHistory && <p className="budget-help">Scroll the graph horizontally to explore all patches. Past balances have not been recorded.</p>}
    <p className="budget-total">End balance: <output data-testid="forecast-total">{format(data.balance)}</output> pulls
      {data.minimum < 0 && <span> · Short by up to {format(-data.minimum)}</span>}</p>
    <div className="budget-inputs">
      {fields.map(([key, label]) => <label key={key}>{label}
        <NumberInput value={budget[key]} onValue={value => onBudget({ ...budget, [key]: value })} />
      </label>)}
    </div>
    <p className="budget-help">Costs start at example assumptions of 100/80, not probabilities or guarantees. Planned costs appear at banner start, including active banners; this is not historical spending. Income accrues only from today. Manual edits and selections reset on restart; a confirmed account snapshot reloads.</p>
  </aside>;
}
