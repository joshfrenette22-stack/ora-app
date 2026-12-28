// The saint or feast shown for a day (server-side only: it needs the calendar).

import { liturgicalForDate } from "./calendar";
import { saintExtras, monogramFor, FERIA_BIO, type Rank } from "./saints";

// Map romcal title keys to readable subtitles when we have no curated title.
const TITLE_WORDS: Record<string, string> = {
  DOCTOR_OF_THE_CHURCH: "Doctor of the Church",
  MARTYR: "Martyr",
  APOSTLE: "Apostle",
  EVANGELIST: "Evangelist",
  BISHOP: "Bishop",
  POPE: "Pope",
  VIRGIN: "Virgin",
  RELIGIOUS: "Religious",
};

// Shown when no life has been written for the day's saint, so the page is never blank.
const plainBio = (rank: Rank) =>
  `The Church keeps this ${rank} today, at Mass and in the Liturgy of the Hours.`;

export async function saintOfDay(date: Date) {
  const lit = await liturgicalForDate(date);
  const extras = saintExtras(date);
  const isFeria = lit.rank === "feria";
  const name = isFeria ? "Feria" : lit.name;
  const titleFromRomcal = lit.titles.map((t) => TITLE_WORDS[t]).filter(Boolean).join(" · ") || null;

  return {
    date: lit.date,
    name,
    title: extras.title ?? (isFeria ? "Weekday in Ordinary Time" : titleFromRomcal),
    color: lit.color,
    rank: lit.rank,
    monogram: extras.monogram ?? (isFeria ? "✝" : monogramFor(name)),
    bio: extras.bio ?? (isFeria ? FERIA_BIO : plainBio(lit.rank)),
    collect: extras.collect,
  };
}
