"use client";

import { Fragment, useEffect, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { Divider } from "@/components/Missal";
import { countWords } from "@/lib/words";
import { setLeafHead } from "@/lib/pageTitles";
import { ListenButton, SpokenText, wordHandler, type Narration } from "@/components/PrayerPlayer";
import { TextSizeButtons } from "@/components/TextSizeButtons";

/* Parts shared by the pages of Part 4 (devotions, the prayers for protection, the audiobook, Confession,
   My Playlist). The look is on design/boards/Angelus.html. */

/** The page's column: the board's margins, and never wider than a book's page. */
export function Page({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div className="gut" style={{ maxWidth: 640, margin: "0 auto", padding: "18px 22px 28px", display: "flex", flexDirection: "column", gap: 18, ...style }}>
      {children}
    </div>
  );
}

/** The line of tools over a prayer: read aloud and its speed, then the size of the text. */
export function Tools({ narration, label }: { narration: Narration; label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
      <ListenButton narration={narration} label={label} />
      <span style={{ flex: 1 }} />
      <TextSizeButtons />
    </div>
  );
}

/** A heading in the middle of a red rule, in spaced capitals. */
export function RuleHead({ children, as: Tag = "h2" }: { children: ReactNode; as?: "h2" | "h3" }) {
  return (
    <div className="hr">
      <Tag className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>{children}</Tag>
    </div>
  );
}

/** The words after "#" in the address, kept in step with the back button. A page with
 *  more than one leaf uses it to say which leaf is open, since the list of pages kept
 *  for use without signal is fixed. */
export function useLeaf(): [string | null, (leaf: string) => void] {
  // Not known until the page is on the phone: the server never sees what follows "#".
  const [leaf, setLeaf] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setLeaf(window.location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    window.addEventListener("popstate", read);
    return () => {
      window.removeEventListener("hashchange", read);
      window.removeEventListener("popstate", read);
    };
  }, []);
  const open = (next: string) => {
    window.history.pushState(null, "", next ? `#${next}` : window.location.pathname);
    setLeaf(next);
    document.querySelector(".pw-scroll")?.scrollTo(0, 0);
  };
  return [leaf, open];
}

/** While a leaf is open, its line stands in the running head; pass undefined on the list. */
export function useLeafHead(sub: string | null | undefined, title?: string) {
  useEffect(() => {
    setLeafHead(sub === undefined ? null : { sub, title });
    return () => setLeafHead(null);
  }, [sub, title]);
}

export type PrayerBlock =
  | { type: "rule" }
  | { type: "heading"; text: string }
  | { type: "versicle"; a: string; text: string }
  | { type: "petition"; text: string; r: string }
  | { type: "lead"; text: string }
  | { type: "body"; text: string };

export type SpokenBlockProps = Pick<ComponentProps<typeof SpokenText>, "active" | "wordIndex" | "onWord">;
const MARK: CSSProperties = { fontWeight: 600 };
const isLine = (b: PrayerBlock) => b.type === "versicle" || b.type === "petition";

/** A prayer set out as in a missal: versicles and responses under their red marks,
 *  the first paragraph with its red initial, a red rule between the parts. Each spoken
 *  block is one segment of the narration, in order; the word being read is marked. */
export function PrayerBlocks({ blocks, narration, body, boxed = false }: {
  blocks: readonly PrayerBlock[];
  narration: Narration;
  /** A page's own way of setting a body paragraph (the Angelus's Hail Mary). */
  body?: (text: string, spoken: SpokenBlockProps, nth: number) => ReactNode | undefined;
  /** Sets the versicles in the ruled box (the Regina Caeli). */
  boxed?: boolean;
}) {
  const speaking = narration.status !== "idle";
  // Count every passage even before playback starts. A response and its
  // petition share one segment, while rules and headings have no recording.
  let segment = 0;
  function nextPassage(): SpokenBlockProps {
    const index = segment++;
    return {
      active: speaking && narration.index === index,
      wordIndex: narration.wordIndex,
      onWord: wordHandler(narration, index),
    };
  }
  const seen = new Map<string, number>();
  const out: ReactNode[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (isLine(b)) {
      // Versicles, responses and litany lines that follow each other share one grid.
      const cells: ReactNode[] = [];
      let j = i;
      for (; j < blocks.length && isLine(blocks[j]); j++) {
        const l = blocks[j] as Extract<PrayerBlock, { type: "versicle" | "petition" }>;
        const spoken = nextPassage();
        if (l.type === "versicle") {
          const response = l.a.startsWith("\u211F");
          cells.push(
            <Fragment key={j}>
              <span className="red" style={MARK} aria-hidden="true">{l.a}</span>
              <SpokenText as="span" text={l.text} {...spoken} style={response ? MARK : undefined} />
            </Fragment>,
          );
        } else {
          cells.push(
            <Fragment key={j}>
              <span className="red" style={MARK} aria-hidden="true">{"\u2123."}</span>
              <SpokenText as="span" text={l.text} {...spoken} />
              <span className="red" style={MARK} aria-hidden="true">{"\u211F."}</span>
              <SpokenText as="span" text={l.r} {...spoken} wordOffset={countWords(l.text)} style={MARK} />
            </Fragment>,
          );
        }
      }
      out.push(boxed
        ? <div key={i} className="box"><div><div className="vr">{cells}</div></div></div>
        : <div key={i} className="vr">{cells}</div>);
      i = j - 1;
    } else if (b.type === "rule") {
      out.push(<Divider key={i} />);
    } else if (b.type === "heading") {
      out.push(<RuleHead key={i}>{b.text}</RuleHead>);
    } else {
      const spoken = nextPassage();
      const nth = seen.get(b.text) ?? 0;
      seen.set(b.text, nth + 1);
      const own = b.type === "body" ? body?.(b.text, spoken, nth) : undefined;
      out.push(
        own !== undefined
          ? <Fragment key={i}>{own}</Fragment>
          : <SpokenText key={i} as="p" className={b.type === "lead" ? "drop" : undefined} text={b.text} {...spoken} />,
      );
    }
  }
  return <article style={{ display: "flex", flexDirection: "column", gap: 12 }}>{out}</article>;
}

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
/** A count in words, as the boards write it ("five prayers"). */
export const inWords = (n: number) => NUMBERS[n] ?? String(n);
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
