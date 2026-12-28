// How Ora's pages turn their content into spoken words, and the reading speeds
// they offer. The pages build their audio requests from these, and the server
// recognises the same words with them (src/lib/oraText.ts). Change how something
// is read aloud here, not in a page, or the server will turn the new words away.

import type { OfficePart } from "@/data/office";
import type { Section } from "./lectionary";
import type { Reading } from "./readings";
import type { Saint } from "./saints";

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

/** The opening of a saint's page. */
export function lifeSpeech(name: string, life: string): string {
  return `${name}. ${life}`;
}

/** What the Saints page holds until the day's own saint arrives. */
export const FIRST_PAINT_SAINT: Saint = {
  name: "St. Ephrem",
  title: "the Syrian · Deacon & Doctor · c. 306–373",
  color: "white",
  rank: "memorial",
  monogram: "E",
  bio: "Deacon, hymnographer, and Doctor of the Church, called the “Harp of the Holy Spirit.” His hymns and metrical homilies defended the faith against the heresies of his day and adorned the liturgy of the Syriac Church with a poetry that is still sung today.",
  collect: "O God, who didst illumine thy Church with the learning and sanctity of the Deacon Saint Ephrem, grant that we, following his example, may ever seek thee above all things and delight in singing thy praises. Through our Lord Jesus Christ. Amen.",
};
