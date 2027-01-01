"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pattee, SectionHead } from "./Missal";
import { currentHourName, HOURS, WEEKDAY_SET } from "@/data/content";
import { type JourneyKey, getDay, getStreak, markPrayed, unmarkPrayed, onJourneyChange } from "@/lib/journey";
import { getCommunityStats } from "@/lib/prayers";
import type { TodayData } from "@/lib/todayData";

/** "1 Jn 2:18-21" as the list has room for it: "1 Jn 2". */
const shortCite = (cite: string) => cite.split(":")[0];

const COUNT = ["None of four", "One of four", "Two of four", "Three of four", "All four"];

/** Four prayers for the day. The name opens the prayer; the box ticks it by hand
 *  (design/boards/Today.html). */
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
    { key: "readings", label: "Mass readings", sub: readings ? [readings.first, readings.psalm, readings.gospel].map((r) => shortCite(r.cite)).join(" · ") : "The Mass of the day", href: "/readings" },
    { key: "rosary", label: "The Rosary", sub: state ? `${state.mysteries} Mysteries` : "Today’s mysteries", href: "/rosary" },
    { key: "hours", label: "The Hours", sub: state?.hour ? `${state.hour} now` : "Whenever you can", href: "/hours" },
    { key: "devotion", label: "A devotion", sub: "Your choice", href: "/pray" },
  ];
  const done = state?.done.length ?? 0;

  return (
    <section>
      <SectionHead>Your Day</SectionHead>
      <div data-tour="day" style={{ marginTop: 10, borderBottom: "1px solid var(--edge)" }}>
        {plan.map((p) => {
          const on = state?.done.includes(p.key) ?? false;
          return (
            <div key={p.key} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 54, borderTop: "1px solid var(--edge)" }}>
              <button
                type="button"
                className="ib"
                onClick={() => (on ? unmarkPrayed(p.key) : markPrayed(p.key))}
                aria-pressed={on}
                aria-label={`${p.label}: mark as prayed`}
                style={{ marginLeft: -10 }}
              >
                <span className="ck">{on && <Pattee size={13} />}</span>
              </button>
              {/* A detail with no room beside its name goes whole onto the next line. */}
              <Link href={p.href} style={{ flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 8, minHeight: 44, padding: "9px 0 6px" }}>
                <span style={{ fontSize: 20, fontWeight: 500, whiteSpace: "normal" }}>{p.label}</span>
                <span className="lead" aria-hidden="true" />
                <span className="soft" style={{ fontStyle: "italic", fontSize: 16.5, flex: "1000 1 8.5em", maxWidth: "max-content", marginLeft: "auto", wordBreak: "normal", overflowWrap: "normal" }}>{p.sub}</span>
              </Link>
            </div>
          );
        })}
      </div>
      <p className="soft" style={{ fontStyle: "italic", fontSize: 17, marginTop: 10, minHeight: 24 }}>
        {state && `${COUNT[done]} prayed today.`}
        {state && state.streak > 1 && ` ${state.streak} days in a row.`}
        {together && ` ${together.toLocaleString("en-US")} prayers offered together.`}
      </p>
    </section>
  );
}
