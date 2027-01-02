"use client";

import { useEffect, useRef, useState } from "react";
import { Ic } from "@/components/Missal";
import { ContentsRow } from "@/app/pray/ContentsRow";
import { LoadFailed } from "@/app/readings/parts";
import { Page } from "@/app/devotions/parts";
import { chapterTitle, chaptersOf, cite, placeOf } from "@/lib/bibleBooks";
import { searchBible, snippet, wordsOf, type Found } from "@/lib/bibleSearch";
import { turn, type Open } from "./turn";

const SHOWN = 60;

/** Looking for a word or a place (board Search). The words stand in the address, so Back
 *  from a verse returns to what was found. */
export function Search({ typed, open }: { typed: string; open: Open }) {
  const [query, setQuery] = useState(typed);
  const [found, setFound] = useState<(Found & { query: string }) | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [shown, setShown] = useState(SHOWN);
  const input = useRef<HTMLInputElement>(null);
  const words = query.trim();
  const place = placeOf(words);
  const enough = wordsOf(words).join("").length > 2;

  useEffect(() => { if (!typed) input.current?.focus(); }, [typed]);
  useEffect(() => {
    if (!enough) return;
    const stop = new AbortController();
    const wait = setTimeout(() => {
      window.history.replaceState(null, "", `#search/${encodeURIComponent(words)}`);
      setShown(SHOWN);
      setFailed(false);
      searchBible(words, stop.signal, (f) => setFound({ ...f, query: words })).catch(() => { if (!stop.signal.aborted) setFailed(true); });
    }, 350);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [words, enough, attempt]);

  const now = enough && found?.query === words ? found : null;
  const apart = !!now && !now.looking && !now.together.length && now.apart.length > 0;
  const hits = now ? (apart ? now.apart : now.together) : [];
  return (
    <Page style={{ gap: 14 }}>
      <form role="search" onSubmit={(e) => { e.preventDefault(); input.current?.blur(); if (place) open([place.book.slug, place.chapter, place.verse].filter(Boolean).join("/")); }}>
        <label htmlFor="bi-q" className="rub" style={{ fontSize: 17 }}>A word, or a place such as John 3:16</label>
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--shade)", borderBottom: "2px solid var(--ink)", paddingLeft: 12, marginTop: 5 }}>
          <Ic name="search" size={19} />
          <input id="bi-q" ref={input} type="text" enterKeyHint="search" autoComplete="off" autoCapitalize="none" value={query} onChange={(e) => setQuery(e.target.value)}
            style={{ flex: 1, minWidth: 0, height: 50, border: 0, background: "none", font: "inherit", fontSize: 21, color: "inherit", outline: "none" }} />
          {query && <button type="button" className="ib" aria-label="Clear" onClick={() => { setQuery(""); input.current?.focus(); }}><Ic name="x" size={18} /></button>}
        </div>
      </form>

      {place && (
        <ContentsRow name={place.chapter ? cite(place.book, place.chapter, place.verse) : place.book.label} detail={place.chapter ? (place.verse ? "Open the verse" : `Open ${chapterTitle(place.book, place.chapter)}`) : chaptersOf(place.book)}
          onClick={() => open([place.book.slug, place.chapter, place.verse].filter(Boolean).join("/"))} />
      )}

      {enough && failed && (
        <LoadFailed onRetry={() => setAttempt((n) => n + 1)}>Some books aren’t on this phone yet. Searching them needs a signal the first time.</LoadFailed>
      )}
      {enough && !failed && (!now || now.looking) && (
        <p role="status" className="rub" style={{ fontSize: 17 }}>{now?.looking ? `Looking in ${now.looking.label}…` : "Looking…"}</p>
      )}
      {now && !now.looking && !hits.length && (!place || place.chapter === undefined) && (
        <p role="status">No verse has “{words}”. This is the Douay-Rheims, so an older word may find it: “thou”, “charity”, “Holy Ghost”.</p>
      )}
      {hits.length > 0 && (
        <section>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <h2 className="h2" style={{ flex: 1 }}>{hits.length.toLocaleString("en-US")} {hits.length === 1 ? "verse" : "verses"}</h2>
            <span className="soft" style={{ fontStyle: "italic", fontSize: 16.5 }}>in Bible order</span>
          </div>
          {apart && <p className="soft" style={{ fontStyle: "italic", fontSize: 17 }}>No verse has those words together. These have them all.</p>}
          <div style={{ borderTop: "1px solid var(--ink)", marginTop: 6 }}>
            {hits.slice(0, shown).map((h) => (
              <a key={`${h.book.slug}/${h.chapter}/${h.verse}`} className="bi-hit" {...turn(open, `${h.book.slug}/${h.chapter}/${h.verse}`)}>
                <span className="sc" style={{ fontWeight: 600, fontSize: 19 }}>{cite(h.book, h.chapter, h.verse)}</span>
                <span style={{ display: "block", lineHeight: 1.35 }}>
                  {snippet(h.text, words).map(([t, looked], i) => (looked ? <strong key={i} className="red" style={{ fontWeight: 600 }}>{t}</strong> : t))}
                </span>
              </a>
            ))}
          </div>
          {hits.length > shown && <button type="button" className="btn btn2" style={{ marginTop: 14, width: "100%" }} onClick={() => setShown((n) => n + SHOWN)}>Show more</button>}
        </section>
      )}
    </Page>
  );
}
