"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

const ARROW: React.CSSProperties = {
  width: 48, height: 48, borderRadius: "50%", border: "1px solid var(--stone-200)",
  background: "var(--bone-raised)", color: "var(--ink)", cursor: "pointer",
  display: "grid", placeItems: "center", flexShrink: 0,
  zoom: "calc(1 / var(--text-zoom, 1))", // bigger text needs the room between the arrows
};

/** A heading with an arrow on each side: the day (or month) before and after. */
export function DayNav({ small, title, before, after, onBefore, onAfter }: {
  small?: string;
  title: string;
  before: string;
  after: string;
  onBefore: () => void;
  onAfter: () => void;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, width: "100%" }}>
      <button type="button" className="pw-iconbtn" style={ARROW} onClick={onBefore} aria-label={before}><ChevronLeft size={22} strokeWidth={1.8} /></button>
      <div aria-live="polite" style={{ textAlign: "center", minWidth: 0 }}>
        {small && <div style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 14, color: "var(--ink-500)" }}>{small}</div>}
        <div style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: "calc(14px + 10px / var(--text-zoom, 1))", letterSpacing: "-.01em", color: "var(--ink)", lineHeight: 1.2, hyphens: "auto", wordBreak: "normal" }}>{title}</div>
      </div>
      <button type="button" className="pw-iconbtn" style={ARROW} onClick={onAfter} aria-label={after}><ChevronRight size={22} strokeWidth={1.8} /></button>
    </div>
  );
}

/** The day's color in the Church, as a small dot. */
export function LitDot({ color, size = 10 }: { color: string; size?: number }) {
  const fill: Record<string, string> = {
    green: "var(--lit-green)", violet: "var(--lit-violet)", red: "var(--lit-red)",
    rose: "var(--lit-rose)", gold: "var(--lit-festal)", white: "var(--lit-festal)",
  };
  return <span aria-hidden style={{ width: size, height: size, borderRadius: "50%", background: fill[color] ?? fill.green, flexShrink: 0, display: "inline-block" }} />;
}

/** Holy days, fasting and days without meat. */
export function DayRules({ rules }: { rules: string[] }) {
  if (!rules.length) return null;
  return (
    <div style={{ display: "grid", gap: 6, background: "var(--gold-faint)", borderRadius: 12, padding: "12px 16px" }}>
      {rules.map((r) => (
        <p key={r} style={{ margin: 0, fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 15, lineHeight: 1.5, color: "var(--ink)" }}>{r}</p>
      ))}
    </div>
  );
}
