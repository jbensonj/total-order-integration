import { useState } from 'react';

// Keep unfinished text separate from the numeric value used by the forecast.
export function NumberInput({ value, onValue, max = 1_000_000, label }: {
  value: number;
  onValue: (value: number) => void;
  max?: number;
  label?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input type="number" min="0" max={max} step="1" aria-label={label}
    value={draft ?? value}
    onFocus={() => setDraft(String(value))}
    onChange={event => {
      const text = event.target.value;
      const parsed = event.target.valueAsNumber;
      const next = Number.isFinite(parsed) ? Math.min(max, Math.max(0, Math.trunc(parsed))) : 0;
      setDraft(text === '' ? '' : String(next));
      onValue(next);
    }}
    onBlur={() => setDraft(null)}
    onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />;
}
