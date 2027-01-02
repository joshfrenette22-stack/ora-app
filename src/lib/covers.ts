// The picture on the locked phone and in the car: the prayer's engraving in an arched
// window with its name below. They are drawn by scripts/covers.mjs into public/covers, one
// for each name here, so run that again after changing this list. A prayer with no cover
// of its own shows the app's icon.

import { BOOKS } from "./bibleBooks";
import type { BookPlate, PlateKey } from "./plates";

export interface Cover { name: string; plate: PlateKey | BookPlate }

/** The mysteries, in the order of the Rosary, by the names the Rosary gives them. */
const MYSTERIES: [name: string, plate: PlateKey][] = [
  ["The Annunciation", "angelus"], ["The Visitation", "visitation"], ["The Nativity", "nativity"], ["The Presentation", "presentation"], ["Finding in the Temple", "finding"],
  ["The Baptism of the Lord", "luminous"], ["The Wedding at Cana", "cana"], ["Proclamation of the Kingdom", "sermon"], ["The Transfiguration", "transfig"], ["Institution of the Eucharist", "supper"],
  ["The Agony in the Garden", "agony"], ["The Scourging at the Pillar", "scourging"], ["The Crowning with Thorns", "thorns"], ["The Carrying of the Cross", "carrying"], ["The Crucifixion", "crucifix"],
  ["The Resurrection", "resurrection"], ["The Ascension", "ascension"], ["Descent of the Holy Spirit", "pentecost"], ["The Assumption", "assumption"], ["Coronation of Mary", "queen"],
];

const slug = (name: string) => name.toLowerCase().replace(/^the /, "").replace(/[^a-z0-9]+/g, "-");

export const COVERS: Record<string, Cover> = {
  rosary: { name: "The Rosary", plate: "rosary" },
  ...Object.fromEntries(MYSTERIES.map(([name, plate]) => [`mystery-${slug(name)}`, { name, plate }])),
  first: { name: "First Reading", plate: "chalice" },
  psalm: { name: "The Psalm", plate: "chalice" },
  second: { name: "Second Reading", plate: "chalice" },
  reading: { name: "The Reading", plate: "chalice" },
  gospel: { name: "The Gospel", plate: "chalice" },
  "hour-office-of-readings": { name: "Office of Readings", plate: "lectern" },
  "hour-lauds": { name: "Morning Prayer", plate: "lectern" },
  "hour-terce": { name: "Mid-Morning", plate: "lectern" },
  "hour-sext": { name: "Midday Prayer", plate: "lectern" },
  "hour-none": { name: "Mid-Afternoon", plate: "lectern" },
  "hour-vespers": { name: "Evening Prayer", plate: "lectern" },
  "hour-compline": { name: "Night Prayer", plate: "compline" },
  angelus: { name: "The Angelus", plate: "angelus" },
  regina: { name: "Regina Caeli", plate: "queen" },
  michael: { name: "Saint Michael", plate: "michael" },
  memorare: { name: "The Memorare", plate: "motherofgod" },
  protection: { name: "For Protection", plate: "shepherd" },
  eternal: { name: "Eternal Rest", plate: "allsouls" },
  mercy: { name: "Divine Mercy", plate: "mercy" },
  holyface: { name: "The Holy Face", plate: "holyface" },
  saints: { name: "Saint of the Day", plate: "allsaints" },
  playlist: { name: "My Playlist", plate: "hands" },
  audiobook: { name: "Saint Alphonsus", plate: "alphonsus" },
  ...Object.fromEntries(BOOKS.map((b) => [`book-${b.slug}`, { name: b.label, plate: b.plate }])),
};

/** A prayer by its name, wherever it is said: on its own page or in someone's playlist. */
const BY_NAME: [RegExp, string][] = [
  [/angelus/i, "angelus"], [/regina caeli/i, "regina"], [/michael/i, "michael"], [/memorare/i, "memorare"],
  [/protection/i, "protection"], [/eternal rest/i, "eternal"], [/divine mercy/i, "mercy"], [/holy face/i, "holyface"],
  [/love of jesus christ/i, "audiobook"],
];

/** The cover for what is being read, by its title and the part it has reached; null when it has none. */
export function coverOf(title: string, part: { label?: string; group?: string } = {}): string | null {
  const { label = "", group = "" } = part;
  if (/rosary/i.test(title)) {
    const mystery = `mystery-${slug(label.split(" · ")[0])}`;
    return mystery in COVERS ? mystery : "rosary";
  }
  if (title === "The Readings") {
    const kind = group.split("-")[0];
    return kind in COVERS ? kind : "gospel";
  }
  if (title === "The Bible") {
    const book = BOOKS.find((b) => label.replace(/ \d+$/, "") === b.name);
    return book ? `book-${book.slug}` : null;
  }
  if (`hour-${slug(title)}` in COVERS) return `hour-${slug(title)}`;
  const named = BY_NAME.find(([name]) => name.test(title === "My Playlist" ? label : title))?.[1];
  return named ?? (title === "My Playlist" ? "playlist" : null);
}

export const coverSrc = (key: string) => `/covers/${key}.jpg`;
/** Every cover is a square this many points wide. */
export const COVER_SIZE = 600;
