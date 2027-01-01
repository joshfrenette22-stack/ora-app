/** Typed illustration registry — the single source of truth for all art assets.
 *  Every key points at one of the plates in public/plates (made for this app).
 *  Reference by key; never import raw paths. A bad key is a compile error. */

export type IllustrationKey =
  | "app-icon-crucifix"
  | "splash-altar"
  | "section-daily-mass"
  | "section-hours"
  | "section-rosary"
  | "section-devotions"
  | "mystery-joyful"
  | "mystery-sorrowful"
  | "mystery-glorious"
  | "mystery-luminous"
  | "hours-office-readings"
  | "hours-lauds"
  | "hours-terce"
  | "hours-sext"
  | "hours-none"
  | "hours-vespers"
  | "hours-compline"
  | "devotion-angelus"
  | "devotion-divine-mercy"
  | "devotion-st-michael"
  | "devotion-memorare"
  | "today-greeting-band"
  | "today-daily-readings"
  | "today-daily-readings-alt"
  | "today-hero-verse-ornament";

export interface IllustrationEntry {
  src: string;
  alt: string;
  defaultWidth: number;
  defaultHeight: number;
  /** The soft edge this picture needs when the usual oval would cut into it. */
  feather?: string;
}

export const ILLUSTRATIONS: Record<IllustrationKey, IllustrationEntry> = {
  "app-icon-crucifix": {
    src: "/plates/crucifix.webp",
    alt: "Crucifix",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "splash-altar": {
    src: "/plates/altar.webp",
    alt: "Holy Spirit descending over an altar",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "section-daily-mass": {
    src: "/plates/chalice.webp",
    alt: "Chalice and host",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "section-hours": {
    src: "/plates/lectern.webp",
    alt: "Liturgy of the Hours",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "section-rosary": {
    src: "/plates/rosary.webp",
    alt: "Praying hands with rosary",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "section-devotions": {
    src: "/plates/hands.webp",
    alt: "Hands in prayer",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "mystery-joyful": {
    src: "/plates/nativity.webp",
    alt: "The Nativity",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "mystery-sorrowful": {
    src: "/plates/sorrowful.webp",
    alt: "The Crucifixion",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "mystery-glorious": {
    src: "/plates/resurrection.webp",
    alt: "The Resurrection",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "mystery-luminous": {
    src: "/plates/luminous.webp",
    alt: "The Baptism of the Lord",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "hours-office-readings": {
    src: "/plates/lectern.webp",
    alt: "Office of Readings",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "hours-lauds": {
    src: "/plates/monk.webp",
    alt: "Dawn breaking",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "hours-terce": {
    src: "/plates/monk.webp",
    alt: "Mid-morning sun",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "hours-sext": {
    src: "/plates/monk.webp",
    alt: "Midday sun",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "hours-none": {
    src: "/plates/monk.webp",
    alt: "Afternoon light",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "hours-vespers": {
    src: "/plates/monk.webp",
    alt: "Sunset",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "hours-compline": {
    src: "/plates/compline.webp",
    alt: "Night sky",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "devotion-angelus": {
    src: "/plates/angelus.webp",
    alt: "The Annunciation",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "devotion-divine-mercy": {
    src: "/plates/mercy.webp",
    alt: "Divine Mercy",
    defaultWidth: 636,
    defaultHeight: 900,
    // The figure fills the middle third from top to bottom, inside a ruled frame. Fade
    // the sides, so the frame goes and the head stays.
    // The picture itself cuts the halo and the feet, so those two edges fade a little too.
    feather: "linear-gradient(to right, transparent 34%, #000 39%, #000 61%, transparent 66%), linear-gradient(to bottom, transparent, #000 4%, #000 90%, transparent)",
  },
  "devotion-st-michael": {
    src: "/plates/michael.webp",
    alt: "St. Michael the Archangel",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "devotion-memorare": {
    src: "/plates/motherofgod.webp",
    alt: "Our Lady",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "today-greeting-band": {
    src: "/plates/wreath.webp",
    alt: "",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "today-daily-readings": {
    src: "/plates/lectern.webp",
    alt: "",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "today-daily-readings-alt": {
    src: "/plates/lectern.webp",
    alt: "",
    defaultWidth: 636,
    defaultHeight: 900,
  },
  "today-hero-verse-ornament": {
    src: "/plates/wreath.webp",
    alt: "",
    defaultWidth: 636,
    defaultHeight: 900,
  },
};

/** Map Rosary mystery set names to illustration keys */
export const MYSTERY_ART: Record<string, IllustrationKey> = {
  Joyful: "mystery-joyful",
  Sorrowful: "mystery-sorrowful",
  Glorious: "mystery-glorious",
  Luminous: "mystery-luminous",
};

/** Map canonical hour names to illustration keys */
export const HOUR_ART: Record<string, IllustrationKey> = {
  "Office of Readings": "hours-office-readings",
  Lauds: "hours-lauds",
  Terce: "hours-terce",
  Sext: "hours-sext",
  None: "hours-none",
  Vespers: "hours-vespers",
  Compline: "hours-compline",
};

/** Map devotion keys to illustration keys */
export const DEVOTION_ART: Record<string, IllustrationKey> = {
  angelus: "devotion-angelus",
  regina: "devotion-angelus",
  mercy: "devotion-divine-mercy",
  michael: "devotion-st-michael",
  memorare: "devotion-memorare",
};
