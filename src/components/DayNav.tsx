"use client";

import type { CSSProperties } from "react";
import { Ic } from "./Missal";

// Bigger text needs the room between the arrows, so the arrows keep their own size.
const ARROW: CSSProperties = { zoom: "calc(1 / var(--text-zoom, 1))" };

/** A heading with an arrow on each side: the day (or month) before and after
 *  (design/boards/Readings.html). */
export function DayNav({ small, title, before, after, onBefore, onAfter }: {
  small?: string;
  title: string;
  before: string;
  after: string;
  onBefore: () => void;
  onAfter: () => void;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, width: "100%" }}>
      <button type="button" className="ib" style={ARROW} onClick={onBefore} aria-label={before}><Ic name="back" /></button>
      <div aria-live="polite" style={{ textAlign: "center", minWidth: 0 }}>
        {small && <div className="rub" style={{ fontSize: 16 }}>{small}</div>}
        <h1 className="h1" style={{ fontSize: 25, overflowWrap: "anywhere" }}>{title}</h1>
      </div>
      <button type="button" className="ib" style={ARROW} onClick={onAfter} aria-label={after}><Ic name="fwd" /></button>
    </div>
  );
}

/** The day's color in the Church, as a small diamond. */
export function LitDot({ color, size = 9 }: { color: string; size?: number }) {
  const hollow: CSSProperties = { background: "var(--paper)", border: "1.5px solid var(--lit-white)" };
  const fill: Record<string, CSSProperties> = {
    green: { background: "var(--lit-green)" }, violet: { background: "var(--lit-violet)" }, red: { background: "var(--red)" },
    rose: { background: "var(--lit-rose)" }, gold: hollow, white: hollow,
  };
  return <span aria-hidden style={{ display: "inline-block", width: size, height: size, transform: "rotate(45deg)", flexShrink: 0, ...(fill[color] ?? fill.green) }} />;
}

/** Holy days, fasting and days without meat: the day's own rubrics. */
export function DayRules({ rules }: { rules: string[] }) {
  if (!rules.length) return null;
  return (
    <div style={{ display: "grid", gap: 4 }}>
      {rules.map((r) => <p key={r} className="rub">{r}</p>)}
    </div>
  );
}
