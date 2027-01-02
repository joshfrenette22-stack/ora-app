"use client";

// What follows the hours on the Today page: the Mass of the day, the mysteries of the
// day, the week as beads, the doors into the rest of the book, and the count of prayers.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Pattee, Plate } from "@/components/Missal";
import { MYSTERY_SETS, WEEKDAY_SET } from "@/data/content";
import { localDateISO } from "@/lib/clientDate";
import { getStreak, getTotals, onJourneyChange, savedDays, type JourneyKey } from "@/lib/journey";
import { chaptersOf, cite } from "@/lib/bibleBooks";
import { carryOn, useBibleSaved } from "@/lib/biblePlace";
import { PLATES, type PlateKey } from "@/lib/plates";
import { getCommunityStats } from "@/lib/prayers";
import type { TodayData } from "@/lib/todayData";
import "./today.css";

const Head = ({ children }: { children: string }) => (
  <div className="hr" style={{ color: "var(--red)" }}><h2 className="caps red" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>{children}</h2></div>
);

/** A part of the page that rises into place when it is first scrolled to. */
export function Rise({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => setSeen(true));
      return () => cancelAnimationFrame(frame);
    }
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setSeen(true); watch.disconnect(); }
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <div ref={box} className="td-rise" data-seen={seen ? "" : undefined}>{children}</div>;
}

/** The Mass of the day: its three readings, and the way in. */
export function MassDoor({ readings }: { readings: TodayData["readings"] }) {
  const rows: [string, string][] = [["First reading", readings.first.cite], ["Psalm", readings.psalm.cite], ["Gospel", readings.gospel.cite]];
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Head>The Mass of the day</Head>
      <div className="td-rows">
        {rows.map(([name, cite]) => (
          <Link key={name} href="/readings" style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 10, minHeight: 44, padding: "9px 0 7px" }}>
            <span className="sc" style={{ fontSize: 18, fontWeight: 600 }}>{name}</span>
            <span className="lead" aria-hidden="true" />
            <span style={{ fontStyle: "italic", fontSize: 18, marginLeft: "auto", wordBreak: "normal", overflowWrap: "normal" }}>{cite}</span>
          </Link>
        ))}
      </div>
      <Link className="btn btn2" href="/readings">Read or listen</Link>
    </section>
  );
}

/** The way into the Bible: new to it, partway through a book, or at the end of one
 *  (board CardStates). Only the phone knows which, so it waits for it. */
export function BibleCard() {
  const saved = useBibleSaved();
  if (!saved) return <section className="box" aria-hidden="true"><div style={{ minHeight: 190 }} /></section>;
  const on = carryOn(saved);
  const [title, text, button, leaf] = !on
    ? ["Read all 73 books", "Genesis to Revelation, in the Douay-Rheims.", "Open the Bible", ""]
    : on.kind === "on"
      ? [`Carry on at ${cite(on.book, on.chapter).replace(/ /g, "\u00a0")}`, on.verse > 1 ? `From verse ${on.verse}.` : `${on.book.title}.`, "Carry on", `#${on.book.slug}/${on.chapter}`]
      : on.next
        ? [`You finished ${on.finished.label}`, `${on.next.label} follows it, ${chaptersOf(on.next)}.`, `Begin ${on.next.label}`, `#${on.next.slug}/1`]
        : [`You finished ${on.finished.label}`, "It is the last book of the Bible.", "Open the Bible", ""];
  return (
    <section className="box">
      <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
        <div style={{ display: "flex", gap: 15, alignItems: "center" }}>
          <Plate name={(on?.kind === "on" ? on.book : on?.next)?.plate ?? "lectern"} width={100} height={100} alt="" lazy />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="rub" style={{ fontSize: 16.5 }}>The Holy Bible</div>
            <h2 style={{ margin: 0, fontSize: 25, lineHeight: 1.12, fontWeight: 500 }}>{title}</h2>
            <p className="soft" style={{ fontSize: 17, lineHeight: 1.28, marginTop: 4 }}>{text}</p>
          </div>
        </div>
        <Link className="btn" href={`/bible${leaf}`}>{button}</Link>
      </div>
    </section>
  );
}

const SET_PLATE: Record<string, PlateKey> = { Joyful: "nativity", Sorrowful: "sorrowful", Glorious: "resurrection", Luminous: "luminous" };

/** The mysteries the Rosary keeps today. Tap a name to read its line. */
export function MysteriesDoor() {
  const [set, setSet] = useState<keyof typeof MYSTERY_SETS | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  // The weekday is the phone's, so it is read once the page is there.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setSet(WEEKDAY_SET[new Date().getDay()]); }, []);
  if (!set) return null;
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Head>Today’s mysteries</Head>
      <div className="td-door">
        <Plate name={SET_PLATE[set]} width={96} height={140} lazy />
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3 className="h2" style={{ fontSize: 23 }}>The {set} Mysteries</h3>
          <p className="rub" style={{ fontSize: 16.5, marginTop: 2 }}>Tap a mystery to read its line.</p>
        </div>
      </div>
      <div className="td-rows">
        {MYSTERY_SETS[set].map(([name, line], i) => (
          <div key={name}>
            <button type="button" className="td-myst" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
              <span className="n" aria-hidden="true">{i + 1}</span>
              <span style={{ fontSize: 19.5, fontWeight: open === i ? 600 : 500 }}>{name}</span>
            </button>
            <div className="td-myst-line" data-open={open === i ? "" : undefined} aria-hidden={open !== i}>{line}</div>
          </div>
        ))}
      </div>
      <Link className="btn btn2" href="/rosary">Pray the Rosary</Link>
    </section>
  );
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const NAMED: Record<JourneyKey, string> = { readings: "the Mass readings", rosary: "the Rosary", hours: "the Hours", devotion: "a devotion" };
const list = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`);

/** This week as seven beads, filled for the days with a prayer. Tap one to see the day. */
export function WeekBeads() {
  const [week, setWeek] = useState<{ iso: string; done: JourneyKey[]; listened: boolean }[] | null>(null);
  const [streak, setStreak] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const today = week ? new Date().getDay() : 0;

  useEffect(() => {
    const read = () => {
      const store = savedDays(), now = new Date();
      setWeek(DAYS.map((_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + i);
        const iso = localDateISO(d), rec = store[iso];
        return { iso, done: Array.isArray(rec?.done) ? rec.done : [], listened: (rec?.seconds ?? 0) >= 60 };
      }));
      setStreak(getStreak());
    };
    read();
    return onJourneyChange(read);
  }, []);

  if (!week) return null;
  const shown = pick ?? today;
  const day = week[shown];
  const said = day.done.length
    ? `${shown === today ? "Today" : DAYS[shown]}: ${list(day.done.map((k) => NAMED[k]))}.`
    : day.listened ? `${shown === today ? "Today" : DAYS[shown]}: time spent listening.`
    : shown > today ? `${DAYS[shown]} is still to come.`
    : shown === today ? "Nothing marked yet today." : `Nothing marked on ${DAYS[shown]}.`;

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <Head>This week</Head>
      <div className="td-week" role="group" aria-label="This week">
        {week.map((d, i) => {
          const full = d.done.length > 0 || d.listened;
          return (
            <button key={d.iso} type="button" className="td-bead" aria-pressed={shown === i} aria-label={`${DAYS[i]}${full ? ", prayed" : ""}`}
              style={{ "--i": i } as React.CSSProperties} data-full={full ? "" : undefined} data-today={i === today ? "" : undefined} data-later={i > today ? "" : undefined} onClick={() => setPick(i)}>
              <i>{full && <Pattee size={11} />}</i>
              {DAYS[i].slice(0, 2)}
            </button>
          );
        })}
      </div>
      <p className="soft" aria-live="polite" style={{ fontStyle: "italic", fontSize: 17, textAlign: "center", minHeight: 24 }}>
        {said}{streak > 1 && shown === today ? ` ${streak} days in a row.` : ""}
      </p>
    </section>
  );
}

const DOORS: [name: string, detail: string, href: string, plate: PlateKey][] = [
  ["The Hours", "The Church’s daily prayer", "/hours", "lectern"],
  ["Divine Mercy", "The Chaplet", "/divine-mercy", "mercy"],
  ["The Holy Face", "In reparation", "/holy-face", "holyface"],
  ["St. Michael", "Defend us in battle", "/devotions#michael", "michael"],
  ["Confession", "Examine and prepare", "/confession", "prodigal"],
  ["The saints", "The saint of the day", "/saints", "allsaints"],
  ["The liturgical year", "Feasts and fasts", "/calendar", "altar"],
  ["Eternal Rest", "For the dead", "/devotions#eternal", "allsouls"],
];

/** Doors into the rest of the book. */
export function Doors() {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Head>More in the app</Head>
      <div className="td-doors">
        {DOORS.map(([name, detail, href, plate], i) => (
          <Link key={href} href={href} className="td-tile" style={{ "--i": i } as React.CSSProperties}>
            <div className="td-arch">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="eng" src={PLATES[plate].src} alt="" loading="lazy" draggable={false} />
            </div>
            <b>{name}</b>
            <span>{detail}</span>
          </Link>
        ))}
      </div>
      <Link className="rub" href="/pray" style={{ alignSelf: "center", minHeight: 44, display: "inline-flex", alignItems: "center", textDecoration: "underline", textUnderlineOffset: 3 }}>Every prayer in the app</Link>
    </section>
  );
}

const CANDLE = "pw-candle";

/** A candle to light for an intention. It is kept on the phone and burns for the day. */
export function Candle() {
  const [lit, setLit] = useState<boolean | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try { setLit(localStorage.getItem(CANDLE) === localDateISO(new Date())); } catch { setLit(false); }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  if (lit === null) return null;
  const light = () => {
    if (lit) return;
    try { localStorage.setItem(CANDLE, localDateISO(new Date())); } catch { /* it still burns while the page is open */ }
    navigator.vibrate?.(12);
    setLit(true);
  };
  return (
    <section className="td-candle" data-lit={lit ? "" : undefined}>
      <Head>Light a candle</Head>
      <button type="button" onClick={light} aria-pressed={lit} aria-label={lit ? "Your candle is lit" : "Light a candle"}>
        <svg width="78" height="132" viewBox="0 0 60 102" aria-hidden="true">
          <circle className="td-glow" cx="30" cy="28" r="30" fill="url(#tdGlow)" />
          <defs>
            <radialGradient id="tdGlow"><stop offset="0" stopColor="#C8962E" stopOpacity=".42" /><stop offset="1" stopColor="#C8962E" stopOpacity="0" /></radialGradient>
          </defs>
          <g className="td-flame"><g>
            <path d="M30 10c6 9 8.5 13.5 8.5 19a8.5 8.5 0 0 1-17 0c0-5.5 2.5-10 8.5-19z" fill="#C8962E" />
            <path d="M30 22c3 4.5 4 6.5 4 9a4 4 0 0 1-8 0c0-2.5 1-4.5 4-9z" fill="#F6E7B4" />
          </g></g>
          <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M30 40v7" />
            <path d="M23 47h14v39H23z" />
            <path d="M27 47v11M33 47v6" strokeWidth="1" />
            <path d="M12 86h36l-5 9H17z" />
            <path d="M22 95v4M38 95v4M16 99h28" />
          </g>
        </svg>
      </button>
      <p className="rub" aria-live="polite" style={{ fontSize: 17.5 }}>{lit ? "Your candle burns for today." : "Tap the candle to light it for an intention."}</p>
    </section>
  );
}

/** At the foot of the page: every prayer prayed in Prayer Warrior, by everyone. The number
 *  counts up as it comes into view. */
export function Together() {
  const [all, setAll] = useState<number | null>(null);
  const [mine, setMine] = useState<{ days: number; best: number } | null>(null);
  const [shown, setShown] = useState(0);
  const box = useRef<HTMLElement>(null);

  useEffect(() => {
    getCommunityStats().then((s) => setAll(s.prayers || null)).catch(() => {});
    const read = () => { const t = getTotals(); setMine({ days: t.daysPrayed, best: t.bestStreak }); };
    read();
    return onJourneyChange(read);
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el || all === null) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined";
    let frame = 0;
    // With motion turned down the number simply stands there.
    if (still) { frame = requestAnimationFrame(() => setShown(all)); return () => cancelAnimationFrame(frame); }
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      const began = performance.now();
      const step = (now: number) => {
        const part = Math.min(1, (now - began) / 1400);
        setShown(Math.round(all * (1 - Math.pow(1 - part, 3))));
        if (part < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    seen.observe(el);
    return () => { seen.disconnect(); cancelAnimationFrame(frame); };
  }, [all]);

  if (all === null && !mine?.days) return null;
  return (
    <section ref={box} className="td-count">
      <span className="red"><Pattee size={18} /></span>
      {all !== null && (
        <>
          <div className="num" aria-hidden="true">{shown.toLocaleString("en-US")}</div>
          <p style={{ fontSize: 20 }}><span className="sr-only">{all.toLocaleString("en-US")} </span>{all === 1 ? "prayer" : "prayers"} prayed in Prayer Warrior</p>
        </>
      )}
      {!!mine?.days && (
        <p className="caps red" style={{ fontSize: 13, marginTop: 2 }}>{`You have prayed on ${mine.days} ${mine.days === 1 ? "day" : "days"}${mine.best > 1 ? ` · best run ${mine.best} days` : ""}`}</p>
      )}
    </section>
  );
}
