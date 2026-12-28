"use client";

/** A small set of choices, one of them on. Wraps to two columns when there are four. */
export function Segmented<T extends string | number | boolean>({ label, value, onChange, options }: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly (readonly [T, string])[];
}) {
  const columns = options.length === 4 ? 2 : options.length;
  return (
    <div role="group" aria-label={label} style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: 4, background: "var(--paper-edge)", borderRadius: 14, padding: 4 }}>
      {options.map(([v, text]) => {
        const on = v === value;
        return (
          <button key={text} type="button" aria-pressed={on} onClick={() => onChange(v)}
            style={{ minHeight: 48, padding: "8px 6px", border: "none", borderRadius: 11, cursor: "pointer", fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 16, background: on ? "var(--ink)" : "transparent", color: on ? "var(--bone)" : "var(--ink)" }}>
            {text}
          </button>
        );
      })}
    </div>
  );
}
