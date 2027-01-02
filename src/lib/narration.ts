// How Ora's pages turn their content into spoken words, and the reading speeds
// they offer. The pages build their audio requests from these, and the server
// recognises the same words with them (src/lib/oraText.ts). Change how something
// is read aloud here, not in a page, or the server will turn the new words away.

import type { HourPart } from "./hoursTypes";
import type { Section } from "./lectionary";
import type { Reading } from "./readings";
import type { SaintDay } from "./dayTypes";

/** The speed steps offered by the player and by Settings. */
export const SPEEDS = [0.75, 1, 1.25, 1.5];

/** What a voice says when it is tried out in Settings. */
export const PREVIEW_TEXT = "The Lord be with you, and with thy spirit.";

/** One part of an hour of the Liturgy of the Hours. */
export function hourPartSpeech(p: HourPart): string {
  return p.blocks.filter((b) => !b.silent).map((b) => b.text).join(" ");
}

/** One reading in a single piece, people's answers left out. Phones with an older copy of
 *  the app still ask for this, so the server goes on knowing it. */
export function readingSpeech(section: Section, r: Reading): string {
  return [
    `${r.title}.`,
    r.greeting?.say,
    r.intro,
    section === "psalm" ? r.refrain : undefined,
    r.body,
    r.acclamation?.say,
  ].filter(Boolean).join(" ");
}

/** Seconds of quiet: after a reading is announced, between its paragraphs, before the closing words, and between readings. */
const REST = { open: 1.1, para: 1.4, last: 1.1, reading: 2.6 };

/** Seconds of quiet between the parts of an hour or a set of prayers, and between the paragraphs of a book. */
export const PART_REST = 2, PARA_REST = REST.para;

/** A piece of a reading: one clip, and the quiet after it. */
export interface ReadingPiece { kind: "open" | "para" | "close"; text: string; rest: number }

/** A reading's paragraphs, or its whole text when it came without any. */
export const readingParas = (r: Reading): string[] => (r.paras?.length ? r.paras : [r.body]);

/**
 * One reading as it is heard: announced, then read a paragraph at a time, then closed.
 * Every line printed on the page is said, the people's answers with the rest. The page
 * marks words by their place in these pieces, so it must print them in this order.
 */
export function readingPieces(section: Section, r: Reading): ReadingPiece[] {
  const psalm = section === "psalm";
  const open = [`${r.title}.`, r.greeting?.say, r.greeting?.reply, r.intro, r.introReply, psalm ? r.refrain : undefined].filter(Boolean).join(" ");
  const close = [psalm ? r.refrain : undefined, r.acclamation?.say, r.acclamation?.reply].filter(Boolean).join(" ");
  const paras = readingParas(r);
  const pieces: ReadingPiece[] = [
    { kind: "open", text: open, rest: REST.open },
    ...paras.map((text, i) => ({ kind: "para" as const, text, rest: i < paras.length - 1 ? REST.para : REST.last })),
    ...(close ? [{ kind: "close" as const, text: close, rest: REST.reading }] : []),
  ];
  pieces[pieces.length - 1].rest = REST.reading;
  return pieces;
}

/** What is read aloud on a day's Saints page, in order. */
export function saintSpeeches(day: Pick<SaintDay, "name" | "note" | "entries">): { id: string; label: string; text: string }[] {
  if (!day.entries.length) return [{ id: "note", label: day.name, text: `${day.name}. ${day.note}` }];
  return day.entries.flatMap((e, i) => [
    { id: `life-${i}`, label: e.name, text: `${e.name}. ${e.life}` },
    ...(e.verse ? [{ id: `verse-${i}`, label: "From Scripture", text: e.verse.text }] : []),
    { id: `pray-${i}`, label: "Pray today", text: e.pray },
  ]);
}
