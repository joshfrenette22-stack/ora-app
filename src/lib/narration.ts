// How Ora's pages turn their content into spoken words, and the reading speeds
// they offer. The pages build their audio requests from these, and the server
// recognises the same words with them (src/lib/oraText.ts). Change how something
// is read aloud here, not in a page, or the server will turn the new words away.

import type { OfficePart } from "@/data/office";
import type { Section } from "./lectionary";
import type { Reading } from "./readings";
import type { SaintDay } from "./dayTypes";

/** The speed steps offered by the player and by Settings. */
export const SPEEDS = [0.75, 1, 1.25, 1.5];

/** What a voice says when it is tried out in Settings. */
export const PREVIEW_TEXT = "The Lord be with you, and with your spirit.";

/** One part of an hour of the Office: its antiphon, then its text. */
export function officeSpeech(p: OfficePart): string {
  return (p.antiphon ? `${p.antiphon} ` : "") + p.text;
}

/** One reading as it is proclaimed at Mass: introduction, text, closing words. */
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

/** What is read aloud on a day's Saints page, in order. */
export function saintSpeeches(day: Pick<SaintDay, "name" | "note" | "entries">): { id: string; label: string; text: string }[] {
  if (!day.entries.length) return [{ id: "note", label: day.name, text: `${day.name}. ${day.note}` }];
  return day.entries.flatMap((e, i) => [
    { id: `life-${i}`, label: e.name, text: `${e.name}. ${e.life}` },
    ...(e.verse ? [{ id: `verse-${i}`, label: "From Scripture", text: e.verse.text }] : []),
    { id: `pray-${i}`, label: "Pray today", text: e.pray },
  ]);
}
