"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Ic } from "@/components/Missal";
import type { CalendarDay, ChurchDay } from "@/lib/dayTypes";
import { fromISO, localDateISO } from "@/lib/clientDate";
import "./calendar.css";

const DAY_HEADERS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const LONG = { weekday: "long", month: "long", day: "numeric" } as const;
const HEAD: React.CSSProperties = { margin: 0, fontSize: 14, textAlign: "center" };

/** A feast or a day of fasting: printed a little heavier in the grid. */
const isBig = (d: ChurchDay) => d.rank === "solemnity" || d.rank === "feast" || /^(Holy Week|The Sacred Triduum)$/.test(d.label) || d.name === "Ash Wednesday";
/** Red-letter days are Sundays and solemnities. */
const isRed = (d: ChurchDay) => d.rank === "solemnity" || fromISO(d.date).getDay() === 0;

/** The Church's colour for a day, as the small diamond the boards draw. */
function Diamond({ color, size = 6 }: { color: string; size?: number }) {
  const fill: Record<string, React.CSSProperties> = {
    white: { background: "var(--paper)", border: "1.5px solid var(--lit-white)" },
    gold: { background: "var(--paper)", border: "1.5px solid var(--lit-white)" },
    violet: { background: "var(--lit-violet)" },
    red: { background: "var(--red)" },
    rose: { background: "var(--lit-rose)" },
    green: { background: "var(--lit-green)" },
  };
  return <span aria-hidden="true" style={{ display: "inline-block", width: size, height: size, transform: "rotate(45deg)", flexShrink: 0, ...(fill[color] ?? fill.green) }} />;
}

/** What a day asks, in two or three words, for the red line under its name. */
function asks(rules: string[]): string {
  if (rules.some((r) => r.startsWith("Holy day"))) return "holy day";
  if (rules.some((r) => r.startsWith("Fast"))) return "fast, and no meat";
  if (rules.some((r) => r.startsWith("No meat"))) return "no meat";
  return "";
}

/** The red line under a day's name: its rank and what it asks, or the saint who may be remembered. */
function under(d: ChurchDay): string {
  const rank = d.feast && d.rank !== "feria" && d.rankLabel !== d.name ? d.rankLabel : "";
  const line = [rank, asks(d.rules)].filter(Boolean).join(" · ");
  return line || d.optional.join(" or ");
}

/** One day in a list: the date, the weekday, the name and the line under it. */
function DayLine({ d, onPick, month }: { d: ChurchDay; onPick?: () => void; month?: boolean }) {
  const at = fromISO(d.date);
  const red = isRed(d);
  const line = under(d);
  const inner = (
    <>
      <span style={{ fontSize: 21, fontWeight: 600, textAlign: "right" }}>{at.getDate()}</span>
      <span className="sc soft" style={{ fontSize: 16 }}>{DAY_HEADERS[at.getDay()]}</span>
      <span>
        <span style={{ display: "block", fontSize: 19, lineHeight: 1.2, fontWeight: red ? 600 : 500 }}>{d.name}</span>
        {(line || month) && <span className="rub" style={{ fontSize: 16 }}>{[month && at.toLocaleDateString("en-US", { month: "long" }), line].filter(Boolean).join(" · ")}</span>}
      </span>
    </>
  );
  const style = red ? { color: "var(--red)" } : undefined;
  const label = `${at.toLocaleDateString("en-US", LONG)}, ${d.name}`;
  return onPick
    ? <button type="button" className="cal-line" style={style} aria-label={label} onClick={onPick}>{inner}</button>
    : <Link className="cal-line" style={style} aria-label={label} href={`/saints?date=${d.date}`}>{inner}</Link>;
}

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

  const at = days?.findIndex((d) => d.date === selected) ?? -1;
  const day = at >= 0 ? days![at] : undefined;
  const firstDay = view ? new Date(view.year, view.month - 1, 1).getDay() : 0;
  const count = view ? new Date(view.year, view.month, 0).getDate() : 0;

  // The days listed under the grid: up to a week of the chosen day's part of the year.
  let week: CalendarDay[] = [];
  if (days && day) {
    let from = at, to = at;
    while (from > 0 && days[from - 1].label === day.label) from--;
    while (to < days.length - 1 && days[to + 1].label === day.label) to++;
    const start = Math.max(from, Math.min(at - 3, to - 6));
    week = days.slice(start, Math.min(to, start + 6) + 1);
  }

  return (
    <div className="gut cal-page">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <button type="button" className="ib" aria-label="The month before" onClick={() => view && show(view.year, view.month - 1)}><Ic name="back" /></button>
        <div aria-live="polite" style={{ textAlign: "center" }}>
          <div className="rub" style={{ fontSize: 16 }}>Anno Domini</div>
          <div className="h1" style={{ fontSize: 25 }}>{view ? new Date(view.year, view.month - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : " "}</div>
        </div>
        <button type="button" className="ib" aria-label="The month after" onClick={() => view && show(view.year, view.month + 1)}><Ic name="fwd" /></button>
      </div>

      <div className="cal-grid">
        {DAY_HEADERS.map((d, i) => (
          <div key={d} className="caps soft" style={{ fontSize: 12.5, paddingBottom: 6, borderBottom: "1px solid var(--ink)", color: i === 0 ? "var(--red)" : undefined }}>{d}</div>
        ))}
        {Array.from({ length: firstDay }, (_, i) => <span key={`blank-${i}`} />)}
        {view && Array.from({ length: count }, (_, i) => {
          const iso = isoOf(view.year, view.month, i + 1);
          const d = days?.[i];
          const red = d ? isRed(d) : (firstDay + i) % 7 === 0;
          return (
            <button
              key={iso}
              type="button"
              className="cal-day"
              onClick={() => setSelected(iso)}
              aria-pressed={iso === selected}
              aria-current={iso === today ? "date" : undefined}
              aria-label={`${fromISO(iso).toLocaleDateString("en-US", LONG)}${d ? `, ${d.name}` : ""}`}
              style={{ color: red ? "var(--red)" : undefined, fontWeight: red ? 700 : d && isBig(d) ? 600 : undefined }}
            >
              <span style={{ textDecoration: iso === today && iso !== selected ? "underline" : undefined, textUnderlineOffset: 3 }}>{i + 1}</span>
              {d ? <Diamond color={d.color} /> : <span style={{ width: 6, height: 6 }} />}
            </button>
          );
        })}
      </div>

      <div className="soft" style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", fontSize: 15.5, fontStyle: "italic" }}>
        {([["violet", "Advent, Lent"], ["white", "Feasts of joy"], ["red", "Martyrs, the Spirit"], ["rose", "Rose"], ["green", "Ordinary Time"]] as const).map(([c, label]) => (
          <span key={c} style={{ display: "inline-flex", gap: 7, alignItems: "center" }}><Diamond color={c} size={9} />{label}</span>
        ))}
      </div>

      {day && selected ? (
        <>
          <section>
            <div className="hr"><h2 className="caps" style={HEAD}>{day.label}</h2></div>
            <div style={{ marginTop: 8, borderBottom: "1px solid var(--edge)" }}>
              {week.map((d) => <DayLine key={d.date} d={d} />)}
            </div>
            <p className="soft" style={{ fontStyle: "italic", fontSize: 16.5, marginTop: 10 }}>Red-letter days are Sundays and solemnities.</p>
          </section>

          {/* The chosen day in full: what it asks, and the readings at Mass. */}
          <section aria-live="polite">
            <div className="hr"><h2 className="caps" style={HEAD}>{fromISO(selected).toLocaleDateString("en-US", LONG)}</h2></div>
            <p style={{ fontSize: 21, fontWeight: 600, lineHeight: 1.2, marginTop: 10 }}>{day.name}</p>
            {(day.feast || day.rank === "sunday") && day.rankLabel !== day.name && day.rankLabel !== day.label && <p className="rub" style={{ fontSize: 16.5 }}>{day.rankLabel}</p>}
            {day.rules.map((r) => <p key={r} className="rub" style={{ fontSize: 17.5, marginTop: 6 }}>{r}</p>)}
            {day.optional.length > 0 && <p style={{ marginTop: 6 }}>You may also remember {day.optional.join(" or ")}.</p>}
            {day.readings.length > 0 && (
              <dl style={{ margin: "8px 0 0" }}>
                {day.readings.map((r) => (
                  <div key={r.label} className="row">
                    <dt>{r.label}</dt>
                    <span className="lead" aria-hidden="true" />
                    <dd className="soft" style={{ margin: 0, fontStyle: "italic", fontSize: 16.5, textAlign: "right" }}>{r.cite}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0 22px", marginTop: 6 }}>
              <Link className="tab rub" href={`/readings?date=${selected}`} style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>Read the Mass readings</Link>
              <Link className="tab rub" href={`/saints?date=${selected}`} style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>About this day</Link>
            </div>
          </section>
        </>
      ) : failed && (
        <p role="status" className="rub">The calendar couldn’t be loaded. Check your connection, then open this page again.</p>
      )}

      {upcoming.length > 0 && (
        <section>
          <div className="hr"><h2 className="caps" style={HEAD}>Coming up</h2></div>
          <div style={{ marginTop: 8, borderBottom: "1px solid var(--edge)" }}>
            {upcoming.map((d) => {
              const on = fromISO(d.date);
              return <DayLine key={d.date} d={d} month onPick={() => show(on.getFullYear(), on.getMonth() + 1, d.date)} />;
            })}
          </div>
        </section>
      )}
    </div>
  );
}
