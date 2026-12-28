// Daily Mass readings: stored references first, then the USCCB site (server-side only).
//
// Days in src/data/lectionary.json never touch the network for their citations. For
// any other day we look the citations up on the USCCB site.
//
// USCCB pages are server-rendered HTML, so a plain `fetch` + parse is enough —
// no headless browser needed. The page lives at:
//   https://bible.usccb.org/bible/readings/MMDDYY.cfm
//
// We use USCCB only for the day's structure and citations (which passages are
// read), then render the text from a chosen translation:
//   ESV (api.esv.org, if ESV_API_KEY is set) → Douay–Rheims → scraped NABRE.
// Stored days always use the Douay–Rheims.
// The ESV is © Crossway and the NABRE © CCD/USCCB; each response carries the
// appropriate attribution in `source`.
//
// This module never throws: on any network/parse failure it returns null and
// the caller falls back to the public-domain representative readings.

import { parse } from "node-html-parser";
import { readingsForDate, type DailyReadings, type Reading } from "./readings";
import { renderPassage, parseRefs } from "./dra";
import { renderEsv, ESV_ATTRIBUTION } from "./esv";
import { frameFor } from "./lectionary";
import { storedReadings } from "./massReadings";

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const SOURCE_NABRE = "USCCB Lectionary for Mass · NABRE © Confraternity of Christian Doctrine, USCCB";

const GENERIC_REFLECT = {
  first: "What word or phrase in this reading stays with you? Sit with it before God.",
  psalm: "Pray the refrain slowly. What does it ask you to trust today?",
  second: "How does the apostle's exhortation meet a struggle you carry right now?",
  gospel: "Where is Christ calling you to follow him more closely today?",
};

/** USCCB date slug, e.g. 2026-06-16 → "061626". */
export function usccbSlug(date: Date): string {
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const yy = String(date.getUTCFullYear()).slice(-2);
  return `${mm}${dd}${yy}`;
}

type Section = "first" | "psalm" | "second" | "gospel" | null;

function classify(name: string): Section {
  const n = name.toLowerCase();
  if (n.startsWith("reading 1") || n.startsWith("reading i")) return "first";
  if (n.startsWith("reading 2") || n.startsWith("reading ii")) return "second";
  if (n.includes("psalm")) return "psalm";
  if (n.startsWith("gospel") && !n.includes("acclamation")) return "gospel";
  return null; // Alleluia / Gospel Acclamation / Sequence / Verse Before the Gospel
}

const ENTITIES: Record<string, string> = {
  "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"',
  "&apos;": "'", "&rsquo;": "’", "&lsquo;": "‘", "&ldquo;": "“",
  "&rdquo;": "”", "&mdash;": "—", "&ndash;": "–", "&hellip;": "…",
};

function decode(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&[a-z]+;/gi, (m) => ENTITIES[m.toLowerCase()] ?? m);
}

/** Convert a content-body innerHTML fragment to clean plain text. */
function htmlToText(html: string): string {
  const cut = html.search(/<strong>\s*OR/i); // drop optional alternate readings
  const main = cut > -1 ? html.slice(0, cut) : html;
  return decode(
    main
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/ /g, " ")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

function tidyCite(s: string): string {
  return decode(s).replace(/\s+/g, " ").trim();
}

const TITLES: Record<Exclude<Section, null>, string> = {
  first: "First Reading",
  psalm: "Responsorial Psalm",
  second: "Second Reading",
  gospel: "Gospel",
};

/** Parse a USCCB readings page. Returns null if the expected structure is absent. */
export function parseUsccbHtml(html: string, date: string): DailyReadings | null {
  const root = parse(html);
  const blocks = root.querySelectorAll(".innerblock");
  const found: Partial<Record<Exclude<Section, null>, Reading>> = {};

  for (const block of blocks) {
    const nameEl = block.querySelector(".content-header h3.name") || block.querySelector("h3.name");
    const bodyEl = block.querySelector(".content-body");
    if (!nameEl || !bodyEl) continue;
    const section = classify(nameEl.text.trim());
    if (!section || found[section]) continue;

    const citeEl = block.querySelector(".address a") || block.querySelector(".address");
    const cite = citeEl ? tidyCite(citeEl.text) : "";
    const body = htmlToText(bodyEl.innerHTML);
    if (!body) continue;

    // …plus the Order of Mass frame ("A reading from …" / "The word of the Lord.").
    const reading: Reading = {
      label: TITLES[section],
      cite,
      title: TITLES[section],
      body,
      ...frameFor(cite, section),
    };

    // Capture the psalm refrain sentence + verse number from the "R. (21a) ..."
    // marker; the refrain is re-rendered in the chosen translation later.
    if (section === "psalm") {
      const flat = body.replace(/\s+/g, " ");
      const m = flat.match(/R\.?\s*(?:\((\d+)[a-z]*\)\s*)?([^.]*\.)/);
      if (m) {
        if (m[1]) reading.refrainVerse = Number(m[1]);
        reading.refrain = m[2].trim();
      }
    }

    found[section] = reading;
  }

  if (!found.first || !found.gospel) return null; // not a readings page we understand

  const psalm = found.psalm ?? { label: "Responsorial Psalm", cite: "", title: "Responsorial Psalm", body: found.first.body };
  return {
    date,
    representative: false,
    source: SOURCE_NABRE, // replaced by translateReadings() with the rendered translation
    first: found.first,
    psalm,
    second: found.second,
    gospel: found.gospel,
    reflect: {
      first: GENERIC_REFLECT.first,
      psalm: GENERIC_REFLECT.psalm,
      ...(found.second ? { second: GENERIC_REFLECT.second } : {}),
      gospel: GENERIC_REFLECT.gospel,
    },
  };
}

// ── Translation pipeline: ESV (protocanon) → Douay–Rheims → scraped NABRE ─────

type Provider = "esv" | "dra";
interface Translated { text: string; provider: Provider; book: string; chapter: number }

async function translateCitation(cite: string, useEsv: boolean): Promise<Translated | null> {
  const esv = useEsv ? await renderEsv(cite) : null;
  if (esv) {
    const refs = parseRefs(cite);
    return { text: esv, provider: "esv", book: refs?.book ?? "", chapter: refs?.refs[0]?.chapter ?? 0 };
  }
  const dra = renderPassage(cite);
  if (dra) return { text: dra.text, provider: "dra", book: dra.book, chapter: dra.chapter };
  return null;
}

const SECTIONS: Exclude<Section, null>[] = ["first", "psalm", "second", "gospel"];

/**
 * Replace each reading's text with the best available translation. Stored readings
 * skip the ESV: it numbers many psalms and some chapters differently from the
 * Lectionary, and only the Douay–Rheims has those differences mapped and checked.
 */
export async function translateReadings(readings: DailyReadings, useEsv = true): Promise<DailyReadings> {
  let esv = 0, dra = 0, nabre = 0;
  const all = readings.parts
    ? readings.parts.map((p) => p.reading)
    : SECTIONS.map((key) => readings[key]).filter((r): r is Reading => !!r);

  await Promise.all(all.map(async (r) => {
    const { refrainVerse, refrainCite } = r;
    delete r.refrainVerse;
    delete r.refrainCite;
    if (!r.cite) return;
    const t = await translateCitation(r.cite, useEsv);
    if (!t) {
      nabre++; // keep the scraped NABRE text for this reading
      return;
    }
    r.body = t.text;
    if (t.provider === "esv") esv++; else dra++;
    // The refrain, in the same translation as the body.
    const from = refrainCite ?? (refrainVerse && t.book && t.chapter ? `${t.book} ${t.chapter}:${refrainVerse}` : null);
    if (from) r.refrain = (await translateCitation(from, useEsv))?.text ?? undefined;
  }));

  readings.source = buildSource(esv, dra, nabre);
  return readings;
}

function buildSource(esv: number, dra: number, nabre: number): string {
  const parts: string[] = [];
  if (esv) parts.push("English Standard Version © Crossway");
  if (dra) parts.push("Douay–Rheims (public domain)");
  if (nabre) parts.push("USCCB/NABRE © CCD");
  const tail = esv ? ` ${ESV_ATTRIBUTION}` : "";
  return `${parts.join(" · ")} · citations from the USCCB Lectionary.${tail}`;
}

/** Fetch + parse the USCCB readings for a date. Returns null on any failure. */
export async function fetchUsccbReadings(date: Date): Promise<DailyReadings | null> {
  const url = `https://bible.usccb.org/bible/readings/${usccbSlug(date)}.cfm`;
  try {
    const res = await fetch(url, {
      headers: { "user-agent": UA, accept: "text/html" },
      // Readings for a given day never change — cache hard.
      next: { revalidate: 21_600 },
    });
    if (!res.ok) return null;
    return parseUsccbHtml(await res.text(), date.toISOString().slice(0, 10));
  } catch {
    return null;
  }
}

/**
 * The day's readings: the stored Lectionary, else the USCCB site, else the
 * public-domain samples. `mass` picks one Mass on days that have several.
 */
export async function getDailyReadings(date: Date, mass?: string | null): Promise<DailyReadings> {
  const stored = storedReadings(date.toISOString().slice(0, 10), mass);
  if (stored) {
    const { second, ...reflect } = GENERIC_REFLECT;
    return translateReadings({
      ...stored,
      source: "",
      reflect: { ...reflect, ...(stored.second ? { second } : {}) },
    }, false);
  }
  const scraped = await fetchUsccbReadings(date);
  if (scraped) return translateReadings(scraped);
  return readingsForDate(date);
}
