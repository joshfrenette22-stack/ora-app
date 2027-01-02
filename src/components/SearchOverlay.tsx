"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Ic, Pattee } from "./Missal";
import { ContentsRow } from "@/app/pray/ContentsRow";
import { ListenButton, SpokenText, useNarration, useRegisterNarration, wordHandler, type NarrationSegment } from "./PrayerPlayer";
import { PRAYER_CATALOG, type Prayer } from "@/data/prayers";
import { placeOf } from "@/lib/bibleBooks";
import { markPrayed } from "@/lib/journey";
import { goToLeaf } from "@/lib/pageTitles";

// Every place in the app, searchable alongside the prayer catalog.
const SECTIONS: { label: string; sub: string; href: string; terms?: string }[] = [
  { label: "Today", sub: "Home", href: "/" },
  { label: "Pray", sub: "All the prayers", href: "/pray", terms: "prayers" },
  { label: "Daily Mass Readings", sub: "Lectionary of the day", href: "/readings", terms: "gospel psalm first reading mass" },
  { label: "The Bible", sub: "All 73 books, Douay-Rheims", href: "/bible", terms: "scripture genesis psalms gospel old new testament verse" },
  { label: "Liturgy of the Hours", sub: "The Divine Office", href: "/hours", terms: "office lauds vespers compline sext breviary" },
  { label: "The Holy Rosary", sub: "Bead by bead, silent or read aloud", href: "/rosary", terms: "mysteries joyful sorrowful glorious luminous beads" },
  { label: "My Playlist", sub: "Your prayers, in your order", href: "/playlist" },
  { label: "Saint of the Day", sub: "Life, patronage & feast", href: "/saints", terms: "saints feast" },
  { label: "The liturgical year", sub: "Feasts & seasons", href: "/calendar", terms: "month feast season calendar church year" },
  { label: "Devotions", sub: "Chaplets & prayers", href: "/devotions", terms: "angelus divine mercy michael memorare" },
  { label: "Divine Mercy Chaplet", sub: "Five decades, in silence or read aloud", href: "/divine-mercy", terms: "faustina three o'clock" },
  { label: "Chaplet of the Holy Face", sub: "Bead by bead, silent or read aloud", href: "/holy-face", terms: "chaplet reparation" },
  { label: "Prayers for Protection", sub: "St. Michael · Psalm 90", href: "/protection", terms: "protection spiritual warfare psalm 90 humility guardian angel" },
  { label: "The Practice of the Love of Jesus Christ", sub: "St. Alphonsus · audiobook", href: "/practice-love", terms: "liguori audiobook book" },
  { label: "Confession", sub: "Examination of conscience", href: "/confession", terms: "examen sins penance reconciliation" },
  { label: "Settings", sub: "Voice, speed & display", href: "/settings", terms: "voice night mode speed" },
];

const NUMBER = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];

/** Rank a haystack against the query: prefix > word-prefix > substring. */
function score(hay: string, q: string): number {
  const h = hay.toLowerCase();
  if (h.startsWith(q)) return 3;
  if (h.includes(" " + q)) return 2;
  if (h.includes(q)) return 1;
  return 0;
}

// Mounted only while open, so query/reader state starts fresh each time.
export function SearchOverlay({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [reading, setReading] = useState<Prayer | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Inline reader: the found prayer is readable and listenable on the spot.
  const segments = useMemo<NarrationSegment[]>(
    () => (reading ? [{ id: reading.id, label: reading.title, text: reading.text }] : []),
    [reading],
  );
  const narration = useNarration({ segments, onComplete: () => markPrayed("devotion") });
  useRegisterNarration(narration, reading ? reading.title : "Search", false, reading?.illustration);

  useEffect(() => {
    // Focus after the overlay paints.
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, []);

  const q = query.trim().toLowerCase();

  const prayerHits = useMemo(() => {
    if (!q) return PRAYER_CATALOG.slice(0, 6);
    return PRAYER_CATALOG
      .map((p) => ({ p, s: Math.max(score(p.title, q), score(p.sub ?? "", q) * 0.9, score(p.category, q) * 0.7) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 8)
      .map((x) => x.p);
  }, [q]);

  const sectionHits = useMemo(() => {
    if (!q) return SECTIONS.slice(1, 6);
    return SECTIONS
      .map((s) => ({ s, r: Math.max(score(s.label, q), score(s.sub, q) * 0.9, score(s.terms ?? "", q) * 0.8) }))
      .filter((x) => x.r > 0)
      .sort((a, b) => b.r - a.r)
      .slice(0, 6)
      .map((x) => x.s);
  }, [q]);

  function close() {
    narration.stop();
    onClose();
  }

  // The same words can be looked for in the Bible, or are a place in it.
  const place = placeOf(q);
  function openBible() {
    const leaf = place ? [place.book.slug, place.chapter, place.verse].filter(Boolean).join("/") : q ? `search/${encodeURIComponent(query.trim())}` : "search";
    close();
    if (pathname.startsWith("/bible")) goToLeaf(leaf); // the phone app's addresses end in a slash
    else router.push(`/bible#${leaf}`);
  }

  // How many prayers the words found, said under the list.
  const named = q ? prayerHits.length : 0;

  // On the Bible's own tab its verses come first, and can be opened before a word is typed.
  const onBible = pathname.startsWith("/bible");
  const bibleFirst = onBible || !!place;
  const inBible = (onBible ? !q || q.length > 2 : q.length > 2) && (
    <div style={{ marginTop: bibleFirst ? 0 : 18, marginBottom: bibleFirst ? 18 : 0 }}>
      <div className="hr"><h2 className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>In the Bible</h2></div>
      <ContentsRow onClick={openBible} detail={place ? "Open the page" : "Search every verse"}
        name={place ? `${place.chapter ? place.book.name : place.book.label}${place.chapter ? ` ${place.chapter}${place.verse ? `:${place.verse}` : ""}` : ""}` : q ? `“${query.trim()}”` : "A word or a verse"} />
    </div>
  );
  return (
    <div role="dialog" aria-modal="true" aria-label="Search" className="fx" style={{ position: "fixed", inset: 0, zIndex: 320, background: "var(--paper)", display: "flex", flexDirection: "column", alignItems: "center", paddingTop: "env(safe-area-inset-top, 0px)" }}>
      <div style={{ width: "100%", maxWidth: 600, flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
        {reading ? (
          <>
            {/* The prayer that was found, to read or hear on the spot. */}
            <div style={{ padding: "14px 12px 0", display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
              <button type="button" className="ib" onClick={() => { narration.stop(); setReading(null); }} aria-label="Back to search"><Ic name="back" /></button>
              <div style={{ minWidth: 0, flex: 1, textAlign: "center" }}>
                <div className="sc" style={{ fontSize: 19, fontWeight: 600, lineHeight: 1.15 }}>{reading.title}</div>
                <div className="rub" style={{ fontSize: 15, lineHeight: 1.1 }}>{reading.category}</div>
              </div>
              <button type="button" className="ib" onClick={close} aria-label="Close search"><Ic name="x" /></button>
            </div>
            <div className="rule2" style={{ margin: "6px 22px 0", flexShrink: 0 }} />
            <div className="pw-scroll gut" style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "22px 22px 28px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                <SpokenText className="drop" text={reading.text} active={narration.status !== "idle"}
                  wordIndex={narration.wordIndex} onWord={wordHandler(narration, 0)}
                  style={{ fontSize: 20.5, whiteSpace: "pre-line" }} />
                <ListenButton narration={narration} label={`Pray ${reading.title} aloud`} />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="pw-contentbar" style={{ padding: "10px 10px 0", flexShrink: 0 }}>
              <label htmlFor="pw-search" style={{ position: "absolute", left: -9999 }}>Search the app</label>
              <div style={{ display: "flex", alignItems: "center", minHeight: 48, paddingLeft: 12 }}>
                <div className="pw-search-open" style={{ flex: 1, minWidth: 0, height: 46, display: "flex", alignItems: "center", gap: 9, border: "1px solid var(--red)", boxShadow: "inset 0 0 0 1px var(--red)", padding: "0 12px" }}>
                  <span className="red" style={{ display: "grid" }}><Ic name="search" size={19} /></span>
                  <input
                    id="pw-search"
                    ref={inputRef}
                    type="text"
                    enterKeyHint="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    autoComplete="off"
                    style={{ flex: 1, minWidth: 0, height: 42, border: 0, background: "none", font: "inherit", fontSize: 20, color: "inherit", outline: "none" }}
                  />
                </div>
                <button type="button" className="ib" onClick={close} aria-label="Close search"><Ic name="x" /></button>
              </div>
              <div className="rule2" style={{ margin: "6px 12px 0" }} />
            </div>

            <div className="gut pw-search-found" style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "22px 22px", display: "flex", flexDirection: "column", gap: 6 }}>
              {!q && <p className="rub" style={{ fontSize: 17, marginBottom: 10 }}>Try a prayer, a page, or a place like John 3:16.</p>}
              {bibleFirst && inBible}
              {!place && prayerHits.length === 0 && sectionHits.length === 0 && (
                <div role="status" style={{ textAlign: "center", padding: "8px 0", display: "flex", flexDirection: "column", gap: 6, alignItems: "center" }}>
                  <span className="red"><Pattee size={18} /></span>
                  <p style={{ fontSize: 21, fontWeight: 500, overflowWrap: "anywhere" }}>Nothing is called &ldquo;{query.trim()}&rdquo;.</p>
                  <p className="soft">Try fewer letters, or see all prayers.</p>
                  <Link className="btn btn2" href="/pray" onClick={close} style={{ minHeight: 44, fontSize: 14, marginTop: 4 }}>See all prayers</Link>
                </div>
              )}

              {prayerHits.length > 0 && (
                <>
                  <div className="hr"><h2 className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>Prayers</h2></div>
                  {prayerHits.map((p) => (
                    <ContentsRow key={p.id} onClick={() => setReading(p)} name={p.title} mark={q} detail={p.sub ?? p.category} />
                  ))}
                </>
              )}

              {sectionHits.length > 0 && (
                <>
                  <div className="hr" style={{ marginTop: prayerHits.length ? 18 : 0 }}><h2 className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>Go to</h2></div>
                  {sectionHits.map((s) => (
                    <ContentsRow key={s.href} onClick={() => { close(); router.push(s.href); }} name={s.label} mark={q} detail={s.sub} />
                  ))}
                </>
              )}

              {!bibleFirst && inBible}

              {named > 0 && (
                <p className="soft" role="status" style={{ fontStyle: "italic", fontSize: 17, marginTop: 18 }}>
                  {named === 1 ? "One prayer has" : `${NUMBER[named] ?? named} prayers have`} &ldquo;{query.trim()}&rdquo; in {named === 1 ? "its" : "their"} name.
                </p>
              )}

              <p className="pw-desktop-only soft" style={{ fontStyle: "italic", fontSize: 16, marginTop: "auto", paddingTop: 18 }}>
                esc to close · press / anywhere to search
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
