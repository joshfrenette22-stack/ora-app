"use client";

// The hours of the day as pages to turn. Each has its engraving under an arch; a red
// ribbon marks the hour it is now. Swipe sideways, or tap a time underneath.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { goodFor, TIMES, type TimeOfDay } from "@/lib/goodForNow";
import { PLATES, type PlateKey } from "@/lib/plates";
import "./today.css";

/** The engraving for each prayer the page puts forward. */
const PLATE_FOR: Record<string, PlateKey> = {
  "Morning Prayer": "lectern", "Evening Prayer": "lectern", "Night Prayer": "compline",
  "The Angelus": "angelus", "The Regina Caeli": "angelus", "Divine Mercy Chaplet": "mercy", "The Rosary": "rosary",
};

const WHEN: Record<TimeOfDay, string> = { Morning: "In the morning", Noon: "At noon", "3 PM": "At three", Evening: "In the evening", Night: "At night" };
const sentence = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);

interface Page { tab: TimeOfDay | null; label: string; title: string; line: string; href: string; go: string; now: boolean }

export function HourPages({ time, reginaCaeli, name, rosary }: { time: TimeOfDay; reginaCaeli: boolean; name: string | null; rosary: string | null }) {
  const pages: Page[] = [
    // A Rosary left halfway comes first, before the hours.
    ...(rosary ? [{ tab: null, label: "Where you left off", title: "The Rosary", line: `You stopped at ${rosary}`, href: "/rosary", go: "Carry on", now: false }] : []),
    ...TIMES.map((t) => {
      const s = goodFor(t, reginaCaeli);
      const now = t === time;
      return { tab: t, label: now ? `Suggested for this hour${name ? `, ${name}` : ""}` : WHEN[t], title: s.title, line: s.line, href: s.href, go: "Begin", now };
    }),
  ];
  const first = rosary ? 0 : pages.findIndex((p) => p.now);
  const [on, setOn] = useState(first);
  const strip = useRef<HTMLDivElement>(null);

  const leftOf = (i: number) => {
    const el = strip.current, page = el?.children[i] as HTMLElement | undefined;
    return el && page ? page.offsetLeft - (el.clientWidth - page.offsetWidth) / 2 : 0;
  };

  // Open at the hour it is now (or the Rosary left halfway), and follow the swipe.
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    el.scrollLeft = leftOf(first);
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const mid = el.scrollLeft + el.clientWidth / 2;
        let best = 0, gap = Infinity;
        Array.from(el.children).forEach((c, i) => {
          const page = c as HTMLElement, off = page.offsetLeft + page.offsetWidth / 2 - mid, g = Math.abs(off);
          if (g < gap) { gap = g; best = i; }
          // How far the page is from the middle, for the lean as it turns (today.css).
          const d = Math.max(-1, Math.min(1, off / (page.offsetWidth || 1)));
          page.style.setProperty("--d", d.toFixed(3));
          page.style.setProperty("--a", Math.abs(d).toFixed(3));
        });
        setOn(best);
      });
    };
    el.addEventListener("scroll", follow, { passive: true });
    follow();
    return () => { el.removeEventListener("scroll", follow); cancelAnimationFrame(frame); };
  }, [first]);

  const turnTo = (i: number) => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip.current?.scrollTo({ left: leftOf(i), behavior: calm ? "auto" : "smooth" });
  };

  return (
    <section data-tour="hour" aria-label="The prayer for this hour">
      <div className="td-pages" ref={strip}>
        {pages.map((p, i) => {
          const plate = PLATES[PLATE_FOR[p.title] ?? "lectern"];
          return (
            <article key={p.tab ?? "rosary"} className="td-page" data-on={i === on ? "" : undefined} aria-hidden={i === on ? undefined : true}>
              {p.now && <span className="td-ribbon">Now</span>}
              <div>
                <div className="td-arch">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="eng" src={plate.src} alt={plate.alt} draggable={false} />
                </div>
                <div className="rub" style={{ fontSize: 16.5 }}>{p.label}</div>
                <h2 className="h2" style={{ fontSize: 25 }}>{p.title}</h2>
                <p style={{ marginBottom: 8 }}>{sentence(p.line)}</p>
                <Link className="btn" href={p.href} tabIndex={i === on ? undefined : -1}>{p.go}</Link>
              </div>
            </article>
          );
        })}
      </div>
      <div role="group" aria-label="Another time of day" className="td-tabs" style={{ marginTop: 8 }}>
        {pages.map((p, i) => p.tab && (
          <button key={p.tab} type="button" className={`tab sc${i === on ? " on" : ""}`} style={{ minWidth: 44, justifyContent: "center" }} aria-pressed={i === on} onClick={() => turnTo(i)}>{p.tab}</button>
        ))}
      </div>
    </section>
  );
}
