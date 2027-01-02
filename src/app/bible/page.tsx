"use client";

import { useEffect, useState } from "react";
import { Ic, Plate } from "@/components/Missal";
import { Segmented } from "@/components/Segmented";
import { ContentsRow } from "@/app/pray/ContentsRow";
import { Page, useLeaf, useLeafHead } from "@/app/devotions/parts";
import { BOOKS, GROUPS, bookOf, chaptersOf, chapterTitle, cite, type Book } from "@/lib/bibleBooks";
import { carryOn, useBibleSaved } from "@/lib/biblePlace";
import { Chapter } from "./Chapter";
import { Search } from "./Search";
import { turn, type Open } from "./turn";
import "./bible.css";

/* The whole Bible on one page, each part of it a leaf: the contents, a book (#john), a
   chapter (#john/4), a verse (#john/4/15) and the search (#search/living%20water). */

/** A book of one chapter opens at its chapter. */
const leafOf = (book: Book) => (book.chapters === 1 ? `${book.slug}/1` : book.slug);

function Contents({ open }: { open: Open }) {
  const saved = useBibleSaved();
  const on = saved && carryOn(saved);
  const at = on?.kind === "on" ? on.book : on?.next ?? on?.finished;
  const [chosen, setChosen] = useState<"old" | "new" | null>(null);
  const testament = chosen ?? at?.testament ?? "new";
  const groups = GROUPS.filter((g) => g.testament === testament);
  return (
    <Page>
      <h1 style={{ position: "absolute", left: -9999 }}>The Bible</h1>
      {on && at && (
        <section className="box"><div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <Plate name={at.plate} width={104} height={104} alt="" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="rub" style={{ fontSize: 16.5 }}>{on.kind === "on" ? "Where you left off" : `You finished ${on.finished.label}`}</div>
            <h2 className="h1" style={{ fontSize: 28, margin: "1px 0 2px" }}>{on.kind === "on" ? cite(on.book, on.chapter) : on.next?.label ?? "The whole Bible"}</h2>
            <p className="soft" style={{ fontSize: 17, lineHeight: 1.25 }}>
              {on.kind === "on" ? (on.verse > 1 ? `From verse ${on.verse}` : on.book.title) : on.next ? `The next book, ${chaptersOf(on.next)}` : "From Genesis to Revelation"}
            </p>
            {(on.kind === "on" || on.next) && (
              <a className="btn" style={{ marginTop: 10, minHeight: 46 }} {...turn(open, on.kind === "on" ? `${on.book.slug}/${on.chapter}` : `${on.next!.slug}/1`)}>
                {on.kind === "on" ? "Carry on" : "Begin"}
              </a>
            )}
          </div>
        </div></section>
      )}
      <Segmented label="Testament" value={testament} onChange={setChosen} options={[["old", "Old Testament"], ["new", "New Testament"]]} />
      <div key={testament} style={{ borderTop: "1px solid var(--ink)", marginTop: -4 }}>
        {groups.map((g, i) => (
          <details key={g.name} className="bi-group" open={at?.testament === testament ? g.name === at.group : i === 0}>
            <summary>
              <h2 className="h2" style={{ fontSize: 21 }}>{g.name}</h2>
              <span className="soft" style={{ fontStyle: "italic", fontSize: 16.5 }}>{g.books.length} {g.books.length === 1 ? "book" : "books"}</span>
              <span className="bi-turn"><Ic name="fwd" size={17} /></span>
            </summary>
            <div style={{ padding: "0 0 12px 14px" }}>
              {g.books.map((b) => <ContentsRow key={b.slug} name={b.label} detail={chaptersOf(b)} onClick={() => open(leafOf(b))} />)}
            </div>
          </details>
        ))}
      </div>
      {!!saved?.kept.length && (
        <section>
          <h2 className="h2" style={{ fontSize: 21, borderBottom: "1px solid var(--ink)", paddingBottom: 6 }}>Verses you keep</h2>
          {saved.kept.map((k) => {
            const book = bookOf(k.book);
            return book && (
              <a key={`${k.book}/${k.chapter}/${k.verse}`} className="bi-hit" {...turn(open, `${k.book}/${k.chapter}/${k.verse}`)}>
                <span className="sc" style={{ fontWeight: 600, fontSize: 19 }}>{cite(book, k.chapter, k.verse)}</span>
                <span style={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden", lineHeight: 1.35 }}>{k.text}</span>
              </a>
            );
          })}
        </section>
      )}
      <p className="rub" style={{ textAlign: "center", fontSize: 17 }}>All {BOOKS.length} books, in the Catholic order.</p>
    </Page>
  );
}

function BookLeaf({ book, open }: { book: Book; open: Open }) {
  const saved = useBibleSaved();
  const read = saved?.read[book.slug] ?? [];
  const on = saved && carryOn(saved);
  const here = on?.kind === "on" && on.book === book ? on.chapter : null;
  // Without a ribbon in this book, the first chapter not yet read.
  const next = here ?? Array.from({ length: book.chapters }, (_, i) => i + 1).find((n) => !read.includes(n)) ?? 1;
  const psalms = book.name === "Psalm";
  const name = `${psalms ? "Psalm" : "chapter"} ${next}`;
  return (
    <Page>
      <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
        <Plate name={book.plate} width={210} height={210} alt="" />
        <h1 className="h1">{book.title}</h1>
        <p className="rub" style={{ fontSize: 17 }}>{chaptersOf(book)}</p>
      </div>
      {saved && <a className="btn" {...turn(open, `${book.slug}/${next}`)}>{here || read.length ? `Carry on at ${name}` : `Begin at ${name}`}</a>}
      <section>
        <h2 className="h2" style={{ marginBottom: 8 }}>{psalms ? "The Psalms" : "Chapters"}</h2>
        <div className="bi-chapters">
          {Array.from({ length: book.chapters }, (_, i) => i + 1).map((n) => {
            const isRead = read.includes(n), isHere = n === here;
            return (
              <a key={n} {...turn(open, `${book.slug}/${n}`)} data-read={isRead && !isHere ? "" : undefined} data-here={isHere ? "" : undefined}
                aria-label={`${chapterTitle(book, n)}${isHere ? ", where you left off" : isRead ? ", read" : ""}`}>{n}</a>
            );
          })}
        </div>
        {(read.length > 0 || here) && <p className="soft" style={{ fontStyle: "italic", fontSize: 16.5, marginTop: 8 }}>Shaded {psalms ? "psalms" : "chapters"} are read. The ribbon keeps your place.</p>}
      </section>
    </Page>
  );
}

export default function BiblePage() {
  const [leaf, open] = useLeaf();
  const [slug, c, v] = (leaf ?? "").split("/");
  const book = bookOf(slug);
  const chapter = book && Number(c) >= 1 && Number(c) <= book.chapters ? Number(c) : null;
  const searching = slug === "search";

  useLeafHead(
    searching ? "The Bible" : !book ? undefined : chapter ? "Douay-Rheims" : book.group,
    searching ? "Search" : !book ? undefined : chapter ? cite(book, chapter) : book.label,
  );
  // Leaves changed by Back, or from outside the page, start at their top too.
  useEffect(() => { document.querySelector(".pw-scroll")?.scrollTo(0, 0); }, [slug, chapter]);

  if (leaf === null) return <Page><div role="status" className="rub">Opening the page…</div></Page>;
  if (searching) {
    let typed = "";
    try { typed = decodeURIComponent(c ?? ""); } catch { /* a broken address: an empty search */ }
    return <Search key="search" typed={typed} open={open} />;
  }
  if (book && chapter) return <Chapter key={`${slug}/${chapter}/${v ?? ""}`} book={book} chapter={chapter} verse={Number(v) || null} open={open} />;
  return book ? <BookLeaf book={book} open={open} /> : <Contents open={open} />;
}
