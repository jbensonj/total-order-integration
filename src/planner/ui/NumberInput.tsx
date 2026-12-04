import { useState } from 'react';

// Keep unfinished text separate from the numeric value used by the forecast.
export function NumberInput({ value, onValue, min = 0, max = 1_000_000, label }: {
  value: number;
  onValue: (value: number) => void;
  min?: number;
  max?: number;
  label?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input type="number" min={min} max={max} step="1" aria-label={label}
    value={draft ?? value}
    onFocus={() => setDraft(String(value))}
    onChange={event => {
      const text = event.target.value;
      const parsed = event.target.valueAsNumber;
      const next = Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.trunc(parsed))) : min;
      setDraft(text === '' ? '' : String(next));
      onValue(next);
    }}
    onBlur={() => setDraft(null)}
    onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />;
}
