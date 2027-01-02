"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Dots, keepTabInside } from "./parts";
import { useTheme } from "@/components/ThemeProvider";

/* The tour: seven notes, each lighting one part of the real page behind it
   (design/boards/Tour1.html to Tour6.html, and one for the Bible). A part is found by its data-tour mark.
   When a mark is not on the page, the note still shows, with nothing lit. */

interface Note {
  /** The page the note is read on. */
  path: string;
  /** The data-tour mark of the part it lights. */
  mark: string;
  title: string;
  text: string;
  /** How far the red rule stands off the part, across and down. */
  off?: [number, number];
  /** The one control the note is about. When the whole part and the note cannot both
   *  be seen, this alone is lit, just under the note. */
  key?: string;
}

const NOTES: Note[] = [
  { path: "/", mark: "hour", title: "The prayer for this hour", text: "Each time you open the app it offers the prayer that fits the hour. Press Begin and it leads you through.", key: "[data-on] a.btn" },
  { path: "/", mark: "day", title: "Your day", text: "Four things to pray. Check each one off as you finish.", key: "div" },
  { path: "/pray", mark: "nav-cross", title: "Every prayer", text: "The Rosary, the Hours, the Chaplets and the devotions are all here, like the contents of a missal.", off: [-3, 3] },
  { path: "/readings", mark: "listen", title: "The app reads aloud", text: "Press Listen and a voice reads the page. Each word lights as it is spoken." },
  { path: "/bible", mark: "nav-bible", title: "The whole Bible", text: "All 73 books, to read or to hear. The app keeps your place.", off: [-3, 3] },
  { path: "/calendar", mark: "nav-cal", title: "The liturgical year", text: "Every feast, fast and holy day, with its color. Tap a day to see its saint and its Mass.", off: [-3, 3] },
  { path: "/", mark: "settings", title: "Settings", text: "The size of the words, night pages, the voice and your notifications are kept here." },
];

const START = "pw-tour-start";

/** Starts the tour from its first note, on any page. Settings calls this to replay it. */
export function startTour() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(START));
}

interface Seen {
  note: number;
  /** The lit part, in the window's own measure, or null when its mark is not on the page. */
  part: { left: number; top: number; width: number; height: number } | null;
  wide: number;
  tall: number;
}

/** The part of the page that carries a mark, if it is there and can be seen. Never throws. */
function findPart(mark: string): HTMLElement | null {
  try {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${mark}"]`))) {
      const r = el.getBoundingClientRect();
      if (r.width >= 1 && r.height >= 1) return el;
    }
  } catch { /* an odd page: the note shows with nothing lit */ }
  return null;
}

const GAP = 17;   // between the lit part and the note
const EDGE = 16;  // between the note and the side of the screen
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(v, Math.max(low, high)));

export function Tour({ onEnd }: { onEnd?: () => void }) {
  const [at, setAt] = useState<number | null>(null);
  const [seen, setSeen] = useState<Seen | null>(null);
  // The note waits a moment for its page and its part; then it shows regardless.
  const [waited, setWaited] = useState<number | null>(null);
  const [noteTall, setNoteTall] = useState(0);
  const noteRef = useRef<HTMLDivElement | null>(null);
  const noteTallRef = useRef(0);
  const pathname = usePathname();
  const router = useRouter();
  const note = at == null ? null : NOTES[at];
  // The note is set in the size of words the reader chose, a little held back so it still fits a small phone.
  const grown = Math.min(useTheme().textSize, typeof window !== "undefined" && window.innerHeight < 640 ? 1.15 : 1.3);

  useEffect(() => {
    const begin = () => setAt(0);
    window.addEventListener(START, begin);
    return () => window.removeEventListener(START, begin);
  }, []);

  const end = useCallback(() => {
    setAt(null);
    onEnd?.();
  }, [onEnd]);

  // Turn to the note's page.
  useEffect(() => {
    if (note && pathname !== note.path) router.push(note.path);
  }, [note, pathname, router]);

  // Find the part and keep its place: pages fill in after they open, and windows turn.
  const there = !!note && pathname === note.path;
  useEffect(() => {
    if (at == null || !note || !there) return;
    let brought = false, eased = false;
    let lit: HTMLElement | null = null;
    function look() {
      let part: Seen["part"] = null;
      try {
        const el = findPart(note!.mark);
        if (el) {
          if (!brought) {
            brought = true;
            // Straight there, no sliding.
            el.scrollIntoView({ block: "center", behavior: "instant" });
          }
          const [dx, dy] = note!.off ?? [7, 7];
          let r = el.getBoundingClientRect();
          // On a short phone a tall part leaves no room for the note above or below it.
          // Then the part is set low on the page, so the note covers as little of it as may be.
          const high = noteTallRef.current, page = el.closest(".pw-scroll");
          if (!eased && high && page) {
            eased = true;
            const room = high + GAP + 8;
            if (r.top - dy < room && window.innerHeight - r.bottom - dy < room) {
              const key = note!.key ? el.querySelector<HTMLElement>(note!.key) : null;
              if (key) {
                // The note takes the top of the screen and the control sits just under it.
                lit = key;
                page.scrollTop += key.getBoundingClientRect().top - dy - (8 + high + GAP);
              } else {
                const bar = document.querySelector(".pw-bottomnav")?.getBoundingClientRect().height ?? 0;
                page.scrollTop += r.bottom + dy - (window.innerHeight - bar - 10);
              }
            }
          }
          if (lit && !lit.isConnected) lit = null;
          r = (lit ?? el).getBoundingClientRect();
          part = { left: Math.round(r.left - dx), top: Math.round(r.top - dy), width: Math.round(r.width + 2 * dx), height: Math.round(r.height + 2 * dy) };
        }
      } catch { part = null; }
      const wide = window.innerWidth, tall = window.innerHeight;
      setSeen((was) => {
        const same = was && was.note === at && was.wide === wide && was.tall === tall
          && (was.part === part || (!!was.part && !!part && was.part.left === part.left && was.part.top === part.top && was.part.width === part.width && was.part.height === part.height));
        return same ? was : { note: at!, part, wide, tall };
      });
    }
    const first = requestAnimationFrame(look);
    const again = setInterval(look, 200);
    const giveUp = setTimeout(() => setWaited(at), 1200);
    window.addEventListener("resize", look);
    return () => { cancelAnimationFrame(first); clearInterval(again); clearTimeout(giveUp); window.removeEventListener("resize", look); };
  }, [at, note, there]);

  const now = seen && seen.note === at ? seen : null;
  const shown = !!note && there && !!now && (!!now.part || waited === at);

  // Focus moves to each note as it shows, so it is read out.
  const measured = noteTall > 0;
  useEffect(() => {
    if (shown && measured) noteRef.current?.focus();
  }, [shown, measured, at]);

  // The note's own height decides whether it fits above or below the part.
  const measure = useCallback((el: HTMLDivElement | null) => {
    noteRef.current = el;
    if (!el) return;
    const watch = new ResizeObserver(() => { noteTallRef.current = el.offsetHeight; setNoteTall(el.offsetHeight); });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // Escape skips the tour.
  useEffect(() => {
    if (at == null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); end(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [at, end]);

  if (at == null || !note) return null;
  if (!shown || !now) return <div className="pw-veil pw-veil-full" />;

  // Where the note goes: below a part near the top, above one lower down; if neither
  // fits (a short phone, a tall part) it lies over the part, still on the screen.
  const { part, wide, tall } = now;
  const width = Math.min(wide - 2 * EDGE, 420);
  const high = noteTall || 230;
  let left = (wide - width) / 2, top = Math.max(8, (tall - high) / 2);
  let tip: { side: "up" | "down"; left: number } | null = null;
  if (part) {
    const mid = part.left + part.width / 2;
    left = clamp(mid - width / 2, EDGE, wide - EDGE - width);
    const below = part.top + part.height + GAP, above = part.top - GAP - high;
    const fitsBelow = below + high <= tall - 8, fitsAbove = above >= 8;
    const first = part.top + part.height / 2 < tall * 0.45 ? "below" : "above";
    const side = first === "below" ? (fitsBelow ? "below" : fitsAbove ? "above" : null) : (fitsAbove ? "above" : fitsBelow ? "below" : null);
    top = side === "below" ? below : side === "above" ? above : clamp(first === "below" ? below : above, 8, tall - 8 - high);
    if (side) tip = { side: side === "below" ? "up" : "down", left: clamp(mid - left - 8, 12, width - 28) };
  }
  const last = at === NOTES.length - 1;

  return (
    <>
      {/* Taps on the page behind do nothing while a note is up. */}
      <div className={part ? "pw-veil" : "pw-veil pw-veil-full"} />
      {part && <div className="pw-spot" aria-hidden="true" style={{ left: part.left, top: part.top, width: part.width, height: part.height }} />}
      <div ref={measure} className="pw-note" role="dialog" aria-modal="true" aria-label={`A short tour, note ${at + 1} of ${NOTES.length}`} aria-describedby="pw-note-text"
        tabIndex={-1} onKeyDown={keepTabInside} style={{ left, top, width, visibility: noteTall ? "visible" : "hidden" }}>
        {tip && <span aria-hidden="true" className={`pw-note-tip ${tip.side}`} style={{ left: tip.left }} />}
        <div className="pw-note-in" style={{ zoom: grown }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="caps red">A short tour</span>
            <Dots at={at + 1} of={NOTES.length} size={9} gap={7} label={`Note ${at + 1} of ${NOTES.length}`} />
          </div>
          <h2 className="h2" style={{ fontSize: 24 }}>{note.title}</h2>
          <p id="pw-note-text" style={{ fontSize: 19, lineHeight: 1.36 }}>{note.text}</p>
          <div className="pw-note-end" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 6 }}>
            {last
              ? <span className="rub" style={{ fontSize: 16 }}>Replay it in Settings.</span>
              : <button className="pw-note-skip" onClick={end}>Skip the tour</button>}
            {last
              ? <button className="btn" style={{ minHeight: 48, padding: "0 20px", whiteSpace: "nowrap", flexShrink: 0 }} onClick={end}>Begin praying</button>
              : <button className="btn" style={{ minHeight: 48, padding: "0 20px" }} onClick={() => setAt(at + 1)}>Next</button>}
          </div>
        </div>
      </div>
    </>
  );
}
