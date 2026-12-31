"use client";

/** A small set of choices, one of them on: a ruled strip, the chosen one in ink
 *  (design/boards/Masses.html). Four choices wrap to two columns unless `columns` says otherwise. */
export function Segmented<T extends string | number | boolean>({ label, value, onChange, options, columns }: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly (readonly [T, string])[];
  columns?: number;
}) {
  const cols = columns ?? (options.length === 4 ? 2 : options.length);
  return (
    // The gaps between the buttons show the ink behind them: the rules of the strip.
    <div role="group" aria-label={label} style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 1, background: "var(--ink)", border: "1px solid var(--ink)" }}>
      {options.map(([v, text]) => {
        const on = v === value;
        return (
          <button key={text} type="button" aria-pressed={on} onClick={() => onChange(v)} className="sc"
            style={{ minHeight: 44, padding: "6px 4px", border: 0, borderRadius: 0, fontSize: 17, lineHeight: 1.15, fontWeight: on ? 600 : 500, background: on ? "var(--ink)" : "var(--paper)", color: on ? "var(--paper)" : "var(--ink)" }}>
            {text}
          </button>
        );
      })}
    </div>
  );
}
