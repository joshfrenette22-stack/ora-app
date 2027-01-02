"use client";

import { useMemo, useState } from "react";
import {
  SpokenText,
  useNarration,
  useRegisterNarration,
  wordHandler,
  type NarrationSegment,
} from "@/components/PrayerPlayer";
import { PRACTICE_LOVE, blockSpeech, chapterSegments, type ReadingChapter } from "@/data/practiceLove";
import { markPrayed } from "@/lib/journey";
import { Page, RuleHead, Tools, inWords } from "../devotions/parts";
import { PARA_REST } from "@/lib/narration";

const BOOK = PRACTICE_LOVE;

/** The book's chapters as the contents lists them: a long chapter is one line, read in parts. */
const CONTENTS: { name: string; parts: number[] }[] = [];
BOOK.chapters.forEach((c: ReadingChapter, i) => {
  const name = c.number.split(" · ")[0];
  const last = CONTENTS[CONTENTS.length - 1];
  if (last?.name === name) last.parts.push(i);
  else CONTENTS.push({ name, parts: [i] });
});

export default function PracticeLovePage() {
  const [chapterIdx, setChapterIdx] = useState(0);
  const chapter = BOOK.chapters[chapterIdx];
  const entry = CONTENTS.find((e) => e.parts.includes(chapterIdx)) ?? CONTENTS[0];

  const segments = useMemo<NarrationSegment[]>(
    () => chapterSegments(BOOK, chapter).map((s) => ({ ...s, rest: PARA_REST })),
    [chapter],
  );

  // Remember the reader's place per chapter so closing the app resumes here.
  const narration = useNarration({ segments, onComplete: () => markPrayed("devotion"), storageKey: `practice-love:${chapter.id}` });
  useRegisterNarration(narration, `${BOOK.title}: ${chapter.number}`, false, "app-icon-crucifix");
  const speaking = narration.status !== "idle";

  function openChapter(i: number) {
    setChapterIdx(i);
    narration.reset(0);
    document.querySelector(".pw-scroll")?.scrollTo(0, 0);
  }

  // The chapter's own line (its thesis) sits in the box with the title, when it opens the chapter.
  const thesis = chapter.blocks[0]?.type === "lead" ? chapter.blocks[0] : null;
  // The first body paragraph takes the red initial.
  const firstBodyIdx = chapter.blocks.findIndex((b) => b.type === "body");
  // A running map from each block to its narration segment.
  let seg = -1;

  return (
    <Page>
      <header style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="caps red">Audiobook · {BOOK.author}</div>
        <h1 className="h1">{BOOK.title}</h1>
        <p>St. Paul’s hymn to charity turned into a rule of life for loving Jesus Christ. Read aloud.</p>
      </header>

      <section className="box">
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div>
            <div className="rub" style={{ fontSize: 16.5 }}>{chapter.number}</div>
            {chapter.title && <h2 className="h2" style={{ fontSize: 25 }}>{chapter.title}</h2>}
            {thesis && (
              <SpokenText as="p" text={thesis.text} active={speaking && narration.index === 0} wordIndex={narration.wordIndex} onWord={wordHandler(narration, 0)} style={{ fontStyle: "italic" }} />
            )}
          </div>
          {entry.parts.length > 1 && (
            <div role="group" aria-label={`Parts of ${entry.name}`} style={{ display: "flex", gap: 14, borderBottom: "1px solid var(--edge)" }}>
              {entry.parts.map((i, n) => {
                const on = i === chapterIdx;
                return (
                  <button key={i} className={`tab sc${on ? " on" : ""}`} aria-pressed={on} onClick={() => openChapter(i)} style={{ marginBottom: -1 }}>
                    Part {n + 1}
                  </button>
                );
              })}
            </div>
          )}
          <Tools narration={narration} label="Listen" />
        </div>
      </section>

      {/* The chapter, to follow as it is read: the word being spoken is marked. */}
      <article style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {chapter.blocks.map((b, i) => {
          const si = blockSpeech(b) ? ++seg : -1;
          if (b === thesis) return null;
          if (b.type === "heading") return <RuleHead key={i} as="h3">{b.text}</RuleHead>;
          const active = speaking && narration.index === si;
          return (
            <SpokenText key={i} as="p" className={i === firstBodyIdx ? "drop" : undefined} text={b.text} active={active} wordIndex={narration.wordIndex} onWord={wordHandler(narration, si)}
              style={b.type === "lead" ? { fontStyle: "italic" } : { fontSize: 20.5, textAlign: "justify", hyphens: "auto" }} />
          );
        })}
      </article>

      <section>
        <RuleHead>Contents</RuleHead>
        {CONTENTS.map((e) => {
          const on = e === entry;
          const detail = on ? BOOK.chapters[e.parts[0]].title : e.parts.length > 1 ? `in ${inWords(e.parts.length)} parts` : "open";
          return (
            <button key={e.name} className="row" aria-current={on ? "true" : undefined} onClick={() => openChapter(e.parts[0])}
              style={{ width: "100%", background: "none", border: 0, textAlign: "left", font: "inherit", color: on ? "var(--red)" : undefined }}>
              <span style={{ fontSize: 20, fontWeight: on ? 600 : 500, lineHeight: 1.2 }}>{e.name}</span>
              <span className="lead" aria-hidden="true" />
              <span className={on ? "" : "soft"} style={{ fontStyle: "italic", fontSize: 16.5, textAlign: "right" }}>{detail}</span>
            </button>
          );
        })}
      </section>

      <p className="soft" style={{ fontStyle: "italic", fontSize: 16, textAlign: "center" }}>
        {BOOK.author} · {BOOK.translator} · {BOOK.sourceLabel}
      </p>
    </Page>
  );
}
