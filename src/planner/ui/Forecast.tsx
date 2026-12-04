import { useLayoutEffect, useRef, useState } from 'react';
import type { ScheduleData } from '../shared/history';
import type { ForecastExchanges } from '../model/wallet';
import { forecast, type BudgetAssumptions } from './forecast-model';

export function Forecast({ schedule, copies, budget, hasSavings, showHistory, exchanges, onExchangesChange, undatedReserve = 0 }: {
  showHistory: boolean;
  schedule: ScheduleData | null;
  copies: Record<string, number>;
  budget: BudgetAssumptions;
  hasSavings: boolean;
  exchanges: ForecastExchanges;
  onExchangesChange: (use: ForecastExchanges) => void;
  undatedReserve?: number;
}) {
  const [infoOpen, setInfoOpen] = useState(false);
  const infoButton = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const chart = useRef<SVGSVGElement>(null);
  const [viewport, setViewport] = useState({ width: 550, height: 420 });
  useLayoutEffect(() => {
    const container = scroller.current!;
    function measure() {
      const width = container.clientWidth, height = chart.current?.clientHeight ?? 0;
      if (width && height) setViewport(previous => previous.width === width && previous.height === height ? previous : { width, height });
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  const data = forecast(schedule?.entries ?? [], copies, schedule?.asOf ?? new Date().toISOString().slice(0, 10), budget, showHistory, undatedReserve);
  const left = 58, top = 30, bottom = Math.max(85, viewport.height - 55);
  // Retain the current window's scale as the archive extends to the left.
  const pixelsPerDay = Math.max(1, viewport.width - left - 20) / Math.max(42, data.end - data.currentStart);
  const historyWidth = Math.ceil((data.currentStart - data.start) * pixelsPerDay);
  const chartWidth = historyWidth + viewport.width;
  const right = chartWidth - 20;
  const lastView = useRef({ expanded: false, anchor: 0 });
  useLayoutEffect(() => {
    const container = scroller.current!;
    const previous = lastView.current;
    if (previous.expanded !== showHistory || Math.abs(container.scrollLeft - previous.anchor) < 2) {
      container.scrollLeft = historyWidth;
    }
    lastView.current = { expanded: showHistory, anchor: historyWidth };
  }, [showHistory, historyWidth]);
  const low = Math.floor(Math.min(0, data.minimum) / 100) * 100;
  const high = Math.max(100, Math.ceil(Math.max(budget.saved, data.withoutPulls) / 100) * 100);
  const ticks = Array.from({ length: 5 }, (_, index) => low + (high - low) * index / 4);
  const x = (day: number) => left + (day - data.start) * pixelsPerDay;
  const y = (balance: number) => bottom - (balance - low) / (high - low) * (bottom - top);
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
    <div className="forecast-heading-row" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setInfoOpen(false);
    }} onKeyDown={event => {
      if (event.key === 'Escape' && infoOpen) { setInfoOpen(false); infoButton.current?.focus(); }
    }}>
      <h2 id="forecast-heading">Pulls remaining</h2>
      <button type="button" ref={infoButton} className="forecast-info-button" aria-label="Forecast assumptions"
        aria-controls="forecast-assumptions" aria-expanded={infoOpen} onClick={() => setInfoOpen(open => !open)}>
        <span aria-hidden="true">i</span>
      </button>
      <div id="forecast-assumptions" className="forecast-info-panel" hidden={!infoOpen} role="note" tabIndex={-1}>
        <dl>
          <div><dt>Starting balance</dt><dd>{format(budget.saved)} pulls{!hasSavings && ' assumed until you enter savings'}</dd></div>
          {undatedReserve > 0 && <div><dt>Reserved for undated targets</dt><dd>{format(undatedReserve)} pulls set aside today</dd></div>}
          <div><dt>Income per 42 days</dt><dd>{format(budget.income)} pulls</dd></div>
          <div><dt>Budget per agent copy</dt><dd>{format(budget.characterCost)} pulls</dd></div>
          <div><dt>Budget per W-Engine copy</dt><dd>{format(budget.engineCost)} pulls</dd></div>
          <div><dt>Projected end balance</dt><dd><output data-testid="forecast-total">{format(data.balance)}</output> pulls</dd></div>
          {data.minimum < 0 && <div><dt>Largest planned shortfall</dt><dd>{format(Math.ceil(-data.minimum))} pulls</dd></div>}
        </dl>
        <p>Income accrues from today. The chart budgets each additional copy today for active or undated banners, and on opening day for dated future banners.</p>
        <p>Earlier wallet balances are unknown. The chart leaves them blank. Zero is the lower bound before your first balance entry.</p>
      </div>
    </div>
    <p className="forecast-subtitle">Your plan · dashed line shows saving without pulls</p>
    <div className="forecast-plot">
    <div ref={scroller} className="chart-scroll" tabIndex={0} aria-label="Forecast timeline">
    <svg ref={chart} className="budget-chart" style={{ width: chartWidth }} viewBox={`0 0 ${chartWidth} ${viewport.height}`} role="img" aria-labelledby="chart-title chart-description">
      <title id="chart-title">Projected pull balance by banner date</title>
      <desc id="chart-description">The projection starts today. The dashed line shows saving without planned pulls. {undatedReserve > 0 && `The solid line sets aside ${format(undatedReserve)} pulls today for undated targets. `}The plan ends at {format(data.balance)} pulls after budgeting for selected copies.</desc>
      {ticks.map(value => <line key={value} x1={left} y1={y(value)} x2={right} y2={y(value)} className="gridline" />)}
      <line x1={left} y1={bottom} x2={right} y2={bottom} className="axis" />
      <line x1={left} y1={y(0)} x2={right} y2={y(0)} className="axis" />
      <line x1={x(data.today)} x2={x(data.today)} y1={top} y2={bottom} className="gridline" />
      <text x={x(data.today) + 4} y={top - 8}>Now</text>
      <path d={`M${x(data.today)},${y(budget.saved)} L${x(data.end)},${y(data.withoutPulls)}`} className="saving-line" />
      <polyline points={data.points.map(point => `${x(point.day)},${y(point.balance)}`).join(' ')} className="balance-line" />
      {data.points.map((point, index) => <circle key={index} cx={x(point.day)} cy={y(point.balance)} r="3" fill="var(--accent)">
        <title>{`${new Date(point.day * 86_400_000).toISOString().slice(0, 10)} · ${point.label} · ${format(point.balance)} remaining`}</title>
      </circle>)}
      {patchLabels.map(({ patch, day, labelX, width }) => <g key={patch}>
        <path d={`M${x(day)},${bottom} v6`} className="axis" />
        <text className="patch-axis-label" x={labelX} y={bottom + 31}>{patch}</text>
      </g>)}
    </svg>
    </div>
    <svg className="forecast-y-axis" width={left} height={viewport.height} aria-hidden="true">
      <rect width={left} height={bottom + 1} fill="var(--bg)" />
      <text x="12" y="14" className="axis-title">Pulls</text>
      <line x1={left - 1} x2={left - 1} y1={top} y2={bottom} className="axis" />
      {ticks.map(value => <text key={value} x={left - 8} y={y(value) + 5} textAnchor="end">{format(value)}</text>)}
    </svg>
    </div>
    <div className="forecast-exchanges">
      <label><input type="checkbox" checked={exchanges.monochrome} disabled={!hasSavings}
        onChange={event => onExchangesChange({ ...exchanges, monochrome: event.target.checked })} /> Use Monochrome</label>
      <label><input type="checkbox" checked={exchanges.residualSignals} disabled={!hasSavings}
        onChange={event => onExchangesChange({ ...exchanges, residualSignals: event.target.checked })} /> Use Residual Signals</label>
    </div>
  </aside>;
}
