"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DayNav, DayRules, LitDot } from "@/components/DayNav";
import type { CalendarDay, ChurchDay } from "@/lib/dayTypes";
import { fromISO, localDateISO } from "@/lib/clientDate";

const DAY_HEADERS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const META: React.CSSProperties = { fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 14, color: "var(--ink-500)", lineHeight: 1.5 };
const CARD: React.CSSProperties = { background: "var(--bone-raised)", border: "1px solid var(--stone-200)", borderRadius: 18, boxShadow: "var(--shadow-sm)" };

/** A feast or a day of fasting: shown bolder in the grid. */
const isBig = (d: ChurchDay) => d.rank === "solemnity" || d.rank === "feast" || /^(Holy Week|The Sacred Triduum)$/.test(d.label) || d.name === "Ash Wednesday";

export default function CalendarPage() {
  // Today is worked out after mount: the server may be in another time zone.
  const [today, setToday] = useState<string | null>(null);
  const [view, setView] = useState<{ year: number; month: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [months, setMonths] = useState<Record<string, CalendarDay[]>>({});
  const [upcoming, setUpcoming] = useState<ChurchDay[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const iso = localDateISO();
    const [year, month] = iso.split("-").map(Number);
    /* eslint-disable react-hooks/set-state-in-effect */
    setToday(iso);
    setSelected(iso);
    setView({ year, month });
    /* eslint-enable react-hooks/set-state-in-effect */
    fetch(`/api/calendar?upcoming=${iso}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.upcoming) setUpcoming(d.upcoming as ChurchDay[]); })
      .catch(() => {});
  }, []);

  const key = view ? `${view.year}-${view.month}` : null;
  const days = key ? months[key] : undefined;
  const missing = !!key && !days;
  useEffect(() => {
    if (!view || !key || !missing) return;
    let alive = true;
    fetch(`/api/calendar?year=${view.year}&month=${view.month}`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d) => { if (alive) { setMonths((prev) => ({ ...prev, [key]: d.days as CalendarDay[] })); setFailed(false); } })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [view, key, missing]);

  function show(year: number, month: number, day?: string) {
    const t = new Date(year, month - 1, 1);
    const y = t.getFullYear(), m = t.getMonth() + 1;
    setView({ year: y, month: m });
    // Back in this month, today is what people look for; elsewhere, the first.
    setSelected(day ?? (today?.startsWith(`${y}-${pad(m)}-`) ? today : isoOf(y, m, 1)));
  }

  const day = days?.find((d) => d.date === selected);
  const firstDay = view ? new Date(view.year, view.month - 1, 1).getDay() : 0;
  const count = view ? new Date(view.year, view.month, 0).getDate() : 0;

  return (
    <div className="pw-calendar-pad" style={{ padding: "28px 44px 64px", maxWidth: 860, margin: "0 auto", display: "grid", gap: 22 }}>
      <DayNav
        title={view ? new Date(view.year, view.month - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : " "}
        before="The month before" after="The month after"
        onBefore={() => view && show(view.year, view.month - 1)} onAfter={() => view && show(view.year, view.month + 1)}
      />

      <div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 3 }}>
          {DAY_HEADERS.map((d) => <div key={d} style={{ ...META, fontSize: 13, textAlign: "center", padding: "4px 0 8px" }}>{d}</div>)}
          {Array.from({ length: firstDay }, (_, i) => <span key={`blank-${i}`} />)}
          {view && Array.from({ length: count }, (_, i) => {
            const iso = isoOf(view.year, view.month, i + 1);
            const d = days?.[i];
            const on = iso === selected;
            const big = d && isBig(d);
            return (
              <button
                key={iso}
                type="button"
                className="pw-cal-day"
                onClick={() => setSelected(iso)}
                aria-pressed={on}
                aria-label={`${fromISO(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}${d ? `, ${d.name}` : ""}`}
                style={{
                  minHeight: 56, minWidth: 0, borderRadius: 12, padding: "8px 2px", font: "inherit", cursor: "pointer",
                  display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
                  background: on ? "var(--ink)" : iso === today ? "var(--gold-faint)" : "transparent",
                  color: on ? "var(--bone)" : "var(--ink)",
                  border: iso === today ? "1.5px solid var(--gold)" : "1.5px solid transparent",
                }}
              >
                <span style={{ fontFamily: "var(--font-display)", fontSize: 16, fontWeight: big || (firstDay + i) % 7 === 0 ? 800 : 500, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", wordBreak: "normal", overflowWrap: "normal" }}>{i + 1}</span>
                <span style={{ background: on ? "var(--bone)" : "transparent", borderRadius: "50%", padding: on ? 2 : 0, display: "grid" }}>
                  {d ? <LitDot color={d.color} size={big ? 10 : 7} /> : <span style={{ width: 7, height: 7 }} />}
                </span>
                <span className="pw-cal-name" style={{ fontFamily: "var(--font-body)", fontSize: 13, lineHeight: 1.3, textAlign: "center", color: on ? "var(--bone)" : "var(--ink-500)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {d && (d.feast || d.rank === "sunday") ? d.name : ""}
                </span>
              </button>
            );
          })}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", marginTop: 14 }}>
          {([["green", "Ordinary Time"], ["violet", "Advent and Lent"], ["white", "White: feasts of joy"], ["red", "Red: martyrs, the Spirit"], ["rose", "Rose"]] as const).map(([c, label]) => (
            <span key={c} style={{ ...META, fontSize: 13, fontWeight: 500, display: "inline-flex", alignItems: "center", gap: 7 }}><LitDot color={c} size={8} /> {label}</span>
          ))}
        </div>
      </div>

      {day && selected ? (
        <section aria-live="polite" style={{ ...CARD, padding: "20px 22px", display: "grid", gap: 14 }}>
          <div style={{ ...META, display: "flex", alignItems: "center", gap: 9 }}>
            <LitDot color={day.color} />
            {fromISO(selected).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} · {day.label}
          </div>
          <div style={{ display: "grid", gap: 4 }}>
            <h2 style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 28, lineHeight: 1.15, letterSpacing: "-.015em", color: "var(--ink)", margin: 0 }}>{day.name}</h2>
            {(day.feast || day.rank === "sunday") && day.rankLabel !== day.name && day.rankLabel !== day.label && <div style={META}>{day.rankLabel}</div>}
          </div>
          <DayRules rules={day.rules} />
          {day.optional.length > 0 && (
            <p style={{ margin: 0, fontFamily: "var(--font-body)", fontSize: 16, lineHeight: 1.55, color: "var(--ink-700)" }}>
              You may also remember {day.optional.join(" or ")}.
            </p>
          )}
          {day.readings.length > 0 && (
            <dl style={{ margin: 0 }}>
              {day.readings.map((r) => (
                <div key={r.label} style={{ borderTop: "1px solid var(--stone-200)", padding: "10px 0" }}>
                  <dt style={META}>{r.label}</dt>
                  <dd style={{ margin: 0, fontFamily: "var(--font-body)", fontSize: 17, color: "var(--ink)" }}>{r.cite}</dd>
                </div>
              ))}
            </dl>
          )}
          {selected && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
              <Link href={`/readings?date=${selected}`} style={{ ...META, fontSize: 16, color: "var(--gold-deep)", minHeight: 44, display: "inline-flex", alignItems: "center" }}>Read the Mass readings</Link>
              <Link href={`/saints?date=${selected}`} style={{ ...META, fontSize: 16, color: "var(--gold-deep)", minHeight: 44, display: "inline-flex", alignItems: "center" }}>About this day</Link>
            </div>
          )}
        </section>
      ) : failed && (
        <p role="status" style={{ ...CARD, padding: "18px 22px", margin: 0, fontFamily: "var(--font-body)", fontSize: 16, color: "var(--ink-700)" }}>
          The calendar couldn’t be loaded. Check your connection, then open this page again.
        </p>
      )}

      {upcoming.length > 0 && (
        <section>
          <h2 style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 22, color: "var(--ink)", margin: "4px 0 12px" }}>Coming up</h2>
          <div style={{ ...CARD, overflow: "hidden" }}>
            {upcoming.map((d, i) => {
              const at = fromISO(d.date);
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => show(at.getFullYear(), at.getMonth() + 1, d.date)}
                  style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", minHeight: 56, textAlign: "left", padding: "10px 18px", border: "none", borderTop: i ? "1px solid var(--stone-200)" : "none", background: "transparent", cursor: "pointer" }}
                >
                  <LitDot color={d.color} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 16, color: "var(--ink)", lineHeight: 1.35 }}>{d.name}</span>
                    <span style={{ ...META, fontWeight: 500 }}>
                      {at.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                      {/^Holy day/.test(d.rules[0] ?? "") ? " · Holy day" : d.rules.some((r) => /^Fast/.test(r)) ? " · Fast, and no meat" : ""}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
