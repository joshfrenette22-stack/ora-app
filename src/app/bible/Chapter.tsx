"use client";

import { moodOfBook } from "@/lib/moods";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Ic, Plate } from "@/components/Missal";
import { SpokenText, useNarration, useRegisterNarration, type Narration, type NarrationSegment } from "@/components/PrayerPlayer";
import { ListenRow, LoadFailed, Opening } from "@/app/readings/parts";
import { Page } from "@/app/devotions/parts";
import { chapterAfter, chapterBefore, chapterTitle, cite, olderPsalm, type Book } from "@/lib/bibleBooks";
import { keepPlace, isKept, markChapterRead, savedPlace, toggleKept, useBibleSaved } from "@/lib/biblePlace";
import { chapterPieces, loadBook } from "@/lib/bibleText";
import { countWords } from "@/lib/words";
import { turn, type Open } from "./turn";

const TEXT: React.CSSProperties = { fontSize: 21, lineHeight: 1.46 };
/** How long the foot of a chapter is in sight before the chapter counts as read. */
const READ_MS = 4000;

const scroller = () => document.querySelector<HTMLElement>(".pw-scroll");

export function Chapter({ book, chapter, verse: asked, open }: { book: Book; chapter: number; verse: number | null; open: Open }) {
  const [verses, setVerses] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    loadBook(book.slug).then((text) => { if (alive) { setVerses(text[chapter - 1]); setFailed(false); } }, () => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [book, chapter, attempt]);

  if (verses) return <Text book={book} chapter={chapter} verses={verses} asked={asked} open={open} />;
  return (
    <Page>
      <div style={{ textAlign: "center" }}><p className="rub">{book.title}</p><h1 className="h1">{chapterTitle(book, chapter)}</h1></div>
      {failed ? (
        <LoadFailed onRetry={() => { setFailed(false); setAttempt((n) => n + 1); }}>{book.label} isn’t on this phone yet. The first time, it needs a signal.</LoadFailed>
      ) : <Opening />}
    </Page>
  );
}

function Text({ book, chapter, verses, asked, open }: { book: Book; chapter: number; verses: string[]; asked: number | null; open: Open }) {
  const saved = useBibleSaved();
  const [chosen, setChosen] = useState<number | null>(null);
  // Opened at the kept place, or at the verse that was asked for.
  const [start] = useState(() => {
    if (asked) return Math.min(asked, verses.length);
    const at = savedPlace();
    return at?.book === book.slug && at.chapter === chapter ? Math.min(at.verse, verses.length) : 1;
  });
  const psalms = book.name === "Psalm";
  const name = cite(book, chapter);

  const pieces = useMemo(() => chapterPieces(book, chapter, verses), [book, chapter, verses]);
  const segments = useMemo<NarrationSegment[]>(() => pieces.map(({ text, rest }, i) => ({ id: `${name}:${i}`, label: name, text, rest })), [pieces, name]);
  const voice = useNarration({ segments, onComplete: () => markChapterRead(book, chapter) });
  useRegisterNarration(voice, "The Bible", false, "section-daily-mass", moodOfBook(book.group));

  /** The piece a verse is in, and how many words stand before it there. */
  const spot = (verse: number) => {
    const piece = pieces.findIndex((p) => p.from <= verse && verse <= p.to);
    let words = 0;
    for (let v = pieces[piece].from; v < verse; v++) words += countWords(verses[v - 1]);
    return { piece, words };
  };
  const listenFrom = (verse: number) => { const { piece, words } = spot(verse); voice.playFromWord?.(piece, words); };
  // Listen starts where the page was opened, as the eye does.
  const narration: Narration = { ...voice, play: (i) => (i === undefined && start > 1 ? listenFrom(start) : voice.play(i)) };

  // ── Keeping the place ──
  // A verse that was only looked up doesn't move the ribbon until the reader goes on from it.
  const body = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLElement>(null);
  const reading = useRef(!asked);
  const active = voice.status !== "idle";
  useEffect(() => {
    const page = scroller(), text = body.current;
    if (!page || !text) return;
    if (start > 1) {
      const el = text.querySelector(`[data-v="${start}"]`);
      if (el) page.scrollTop += el.getBoundingClientRect().top - page.getBoundingClientRect().top - (asked ? 90 : 24);
    }
    if (reading.current) keepPlace(book, chapter, start);
    let wait: ReturnType<typeof setTimeout> | undefined;
    const scrolled = () => {
      clearTimeout(wait);
      wait = setTimeout(() => {
        const top = page.getBoundingClientRect().top;
        const first = Array.from(text.querySelectorAll<HTMLElement>("[data-v]")).find((el) => el.getBoundingClientRect().bottom > top + 30);
        // At the head of the page the chapter itself is in sight.
        if (reading.current && first) keepPlace(book, chapter, page.scrollTop < 40 ? 1 : Number(first.dataset.v));
      }, 300);
    };
    page.addEventListener("scroll", scrolled, { passive: true });
    return () => { clearTimeout(wait); page.removeEventListener("scroll", scrolled); };
  }, [book, chapter, start, asked]);
  const heard = active ? pieces[voice.index]?.from : 0;
  useEffect(() => {
    if (!heard) return;
    reading.current = true;
    keepPlace(book, chapter, heard);
  }, [heard, book, chapter]);
  // The chapter is read when its foot has been in sight for a while.
  useEffect(() => {
    if (!foot.current || typeof IntersectionObserver === "undefined") return;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const watch = new IntersectionObserver(([entry]) => {
      clearTimeout(wait);
      if (entry.isIntersecting) wait = setTimeout(() => { if (reading.current) markChapterRead(book, chapter); }, READ_MS);
    });
    watch.observe(foot.current);
    return () => { clearTimeout(wait); watch.disconnect(); };
  }, [book, chapter]);

  const before = chapterBefore(book, chapter), after = chapterAfter(book, chapter);
  const older = psalms ? olderPsalm(chapter) : null;
  const say = (piece: number) => ({ active: active && voice.index === piece, wordIndex: voice.wordIndex });
  const titleWords = countWords(book.title);

  const line = (v: number, piece: number, offset: number) => {
    const kept = isKept(saved, { book: book.slug, chapter, verse: v });
    const number = (
      <button type="button" className={v === 1 ? "bi-v bi-first" : "bi-v"} aria-label={`Verse ${v}${kept ? ", kept" : ""}`} aria-haspopup="dialog">
        {kept && <Ic name="ribbon" size={11} />}{v}
      </button>
    );
    return (
      // The number inside (joined to its first word, so neither ends a line alone) is the button; a tap anywhere on the words does the same.
      <span key={v} data-v={v} className="bi-verse" data-chosen={chosen === v || (asked === v && !active) ? "" : undefined}
        onClick={() => { if (window.getSelection()?.isCollapsed !== false) setChosen(v); }}>
        {v > 1 && <>{number}{"\u2060"}</>}<SpokenText as="span" text={verses[v - 1]} {...say(piece)} wordOffset={offset} />{v === 1 && number}{" "}
      </span>
    );
  };

  return (
    <Page>
      <div style={{ textAlign: "center" }}>
        {/* A book of one chapter has no page of its own, so its engraving stands here. */}
        {book.chapters === 1 && <Plate name={book.plate} width={210} height={210} alt="" style={{ margin: "0 auto 8px" }} />}
        <p className="rub"><a {...turn(open, book.slug)} style={{ display: "inline-flex", alignItems: "center", minHeight: 32, textDecoration: "underline", textUnderlineOffset: 3 }}><SpokenText as="span" text={book.title} {...say(0)} /></a></p>
        <h1 className="h1"><SpokenText as="span" text={chapterTitle(book, chapter)} {...say(0)} wordOffset={titleWords} /></h1>
        {older && <p className="soft" style={{ fontStyle: "italic", fontSize: 16.5 }}>Psalm {older} in older missals</p>}
      </div>
      <ListenRow narration={narration} />
      <div ref={body} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {pieces.slice(1).map((p, i) => {
          let offset = 0;
          const lines = Array.from({ length: p.to - p.from + 1 }, (_, n) => {
            const v = p.from + n, at = offset;
            offset += countWords(verses[v - 1]);
            return line(v, i + 1, at);
          });
          // A psalm is set verse by verse, the rest in paragraphs.
          return psalms ? lines.map((l, n) => <p key={p.from + n} className={p.from + n === 1 ? "drop" : undefined} style={TEXT}>{l}</p>) : (
            <p key={p.from} className={i ? undefined : "drop"} style={{ ...TEXT, ...(i ? { textIndent: "1.1em" } : {}) }}>{lines}</p>
          );
        })}
      </div>
      <nav ref={foot} aria-label="Chapters" style={{ display: "flex", justifyContent: "space-between", gap: 12, borderTop: "1px solid var(--red)", paddingTop: 10 }}>
        {before ? <a className="sc" {...turn(open, `${before.book.slug}/${before.chapter}`)} style={{ minHeight: 44, display: "flex", alignItems: "center", gap: 6 }}><Ic name="back" size={17} />{cite(before.book, before.chapter)}</a> : <span />}
        {after && (
          <a className="sc red" href={`#${after.book.slug}/${after.chapter}`} style={{ minHeight: 44, display: "flex", alignItems: "center", gap: 6, fontWeight: 600, textAlign: "right" }}
            onClick={(e) => { e.preventDefault(); markChapterRead(book, chapter); open(`${after.book.slug}/${after.chapter}`); }}>
            {cite(after.book, after.chapter)}<Ic name="fwd" size={17} />
          </a>
        )}
      </nav>
      {chosen && (
        <VerseSheet place={cite(book, chapter, chosen)} text={verses[chosen - 1]} kept={isKept(saved, { book: book.slug, chapter, verse: chosen })}
          onListen={voice.supported ? () => { reading.current = true; listenFrom(chosen); } : undefined}
          onKeep={() => toggleKept({ book: book.slug, chapter, verse: chosen, text: verses[chosen - 1] })}
          onClose={() => setChosen(null)} />
      )}
    </Page>
  );
}

/** What can be done with a verse (board Verse). */
function VerseSheet({ place, text, kept, onListen, onKeep, onClose }: {
  place: string; text: string; kept: boolean; onListen?: () => void; onKeep: () => void; onClose: () => void;
}) {
  const [said, setSaid] = useState("");
  const sheet = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    const first = sheet.current?.querySelector<HTMLElement>("button");
    first?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close.current(); }
      if (e.key !== "Tab" || !sheet.current) return;
      const all = sheet.current.querySelectorAll<HTMLElement>("button"), edge = all[e.shiftKey ? 0 : all.length - 1];
      if (document.activeElement === edge) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); from?.focus?.({ preventScroll: true }); };
  }, []);

  const whole = `“${text}” ${place}, Douay-Rheims`;
  const copy = () => navigator.clipboard.writeText(whole).then(() => setSaid("Copied."), () => setSaid("It couldn’t be copied."));
  const act = (icon: "play" | "ribbon" | "copy" | "share", label: string, run: () => void) => (
    <button type="button" className="bi-act" onClick={run}><span className="red" style={{ display: "grid" }}><Ic name={icon} size={21} /></span>{label}</button>
  );
  return createPortal(
    <div className="bi-shade" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section ref={sheet} className="bi-sheet" role="dialog" aria-modal="true" aria-label={place}>
        <div style={{ zoom: "var(--text-zoom, 1)" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <h2 className="h2" style={{ flex: 1 }}>{place}</h2>
            <button type="button" className="ib" aria-label="Close" style={{ marginRight: -11 }} onClick={onClose}><Ic name="x" /></button>
          </div>
          <p style={{ fontStyle: "italic", padding: "2px 0 14px", lineHeight: 1.35 }}>{text}</p>
          {onListen && act("play", "Listen from here", () => { onClose(); onListen(); })}
          {act("ribbon", kept ? "Stop keeping this verse" : "Keep this verse", () => { onKeep(); setSaid(kept ? "No longer kept." : "Kept. Your verses are on the Bible’s first page."); })}
          {act("copy", "Copy", () => void copy())}
          {typeof navigator.share === "function" && act("share", "Share", () => { navigator.share({ text: whole }).catch(() => {}); })}
          <p role="status" className="rub" style={{ minHeight: 26, fontSize: 17, borderTop: "1px solid var(--edge)", paddingTop: 6 }}>{said}</p>
        </div>
      </section>
    </div>,
    document.body,
  );
}
