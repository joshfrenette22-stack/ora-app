"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LucideIcon } from "./UI";
import { currentHourName, HOURS, WEEKDAY_SET } from "@/data/content";
import { type JourneyKey, getDay, getStreak, markPrayed, unmarkPrayed, onJourneyChange } from "@/lib/journey";
import { getCommunityStats } from "@/lib/prayers";
import type { TodayData } from "@/lib/todayData";

const NOTE: React.CSSProperties = { fontFamily: "var(--font-body)", fontSize: 15, lineHeight: 1.5, color: "var(--ink-500)" };

/** Four prayers for the day. The name opens the prayer; the circle ticks it by hand. */
export function YourDay({ readings }: { readings?: TodayData["readings"] }) {
  // Kept on the phone, so read once the page is there.
  const [state, setState] = useState<{ done: JourneyKey[]; streak: number; mysteries: string; hour: string } | null>(null);
  const [together, setTogether] = useState<number | null>(null);

  useEffect(() => {
    const read = () => setState({
      done: getDay().done,
      streak: getStreak(),
      mysteries: WEEKDAY_SET[new Date().getDay()],
      hour: HOURS.find((h) => h.name === currentHourName())?.en ?? "",
    });
    read();
    const off = onJourneyChange(read);
    const onVisible = () => { if (!document.hidden) read(); };
    document.addEventListener("visibilitychange", onVisible);
    getCommunityStats().then((s) => setTogether(s.prayers || null)).catch(() => {});
    return () => { off(); document.removeEventListener("visibilitychange", onVisible); };
  }, []);

  const plan: { key: JourneyKey; label: string; sub: string; href: string }[] = [
    { key: "readings", label: "Mass readings", sub: readings ? [readings.first, readings.psalm, readings.gospel].map((r) => r.cite).join(" · ") : "The Mass of the day", href: "/readings" },
    { key: "rosary", label: "The Rosary", sub: state ? `${state.mysteries} Mysteries` : "Today’s mysteries", href: "/rosary" },
    { key: "hours", label: "The Hours", sub: state?.hour ? `${state.hour} now` : "Whenever you can", href: "/hours" },
    { key: "devotion", label: "A devotion", sub: "Your choice", href: "/pray" },
  ];
  const done = state?.done.length ?? 0;

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <h2 style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 24, lineHeight: 1.2, color: "var(--ink)", margin: "6px 0 0" }}>Your day</h2>
      <div style={{ background: "var(--bone-raised)", border: "1px solid var(--stone-200)", borderRadius: 18, padding: "2px 16px" }}>
        {plan.map((p, i) => {
          const on = state?.done.includes(p.key) ?? false;
          return (
            <div key={p.key} style={{ display: "flex", alignItems: "center", gap: 10, borderTop: i ? "1px solid var(--stone-200)" : "none" }}>
              <button
                type="button"
                onClick={() => (on ? unmarkPrayed(p.key) : markPrayed(p.key))}
                aria-pressed={on}
                aria-label={`${p.label}: ${on ? "prayed today" : "mark as prayed"}`}
                style={{ width: 44, height: 56, flexShrink: 0, marginLeft: -6, border: "none", background: "transparent", cursor: "pointer", display: "grid", placeItems: "center" }}
              >
                <span style={{ width: 28, height: 28, borderRadius: "50%", display: "grid", placeItems: "center", border: on ? "none" : "2px solid var(--stone-400)", background: on ? "var(--lit-green)" : "transparent", color: "#fff" }}>
                  {on && <LucideIcon name="check" size={16} stroke={2.6} />}
                </span>
              </button>
              <Link href={p.href} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, minHeight: 64, padding: "10px 0", textDecoration: "none", color: "var(--stone-400)" }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 17, lineHeight: 1.35, color: "var(--ink)" }}>{p.label}</span>
                  <span style={{ ...NOTE, display: "block" }}>{p.sub}</span>
                </span>
                <LucideIcon name="chevron-right" size={18} />
              </Link>
            </div>
          );
        })}
      </div>
      <p style={{ ...NOTE, margin: 0 }}>
        {state && (done === plan.length ? "All four prayed today." : `${done} of ${plan.length} prayed today.`)}
        {state && state.streak > 1 && ` ${state.streak} days in a row.`}
        {together && ` ${together.toLocaleString("en-US")} prayers offered together.`}
      </p>
    </section>
  );
}
