"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { Divider, Ic, Plate } from "@/components/Missal";
import { SpokenText, useNarration, useRegisterNarration, type NarrationSegment } from "@/components/PrayerPlayer";
import { DEVOTION_ART, type IllustrationKey } from "@/lib/illustrations";
import type { PlateKey } from "@/lib/plates";
import { countWords } from "@/lib/words";
import { markPrayed } from "@/lib/journey";
import { reginaCaeliDay } from "@/lib/churchYear";
import { localDateISO } from "@/lib/clientDate";
import { DEVOTIONS, ROSARY_PRAYERS } from "@/data/content";
import { Page, PrayerBlocks, Tools, useLeaf, useLeafHead, type SpokenBlockProps } from "./parts";

type DevotionKey = keyof typeof DEVOTIONS;
type Block = (typeof DEVOTIONS)[DevotionKey]["blocks"][number];

// The Angelus leads: it is the most prayed.
const ORDER: DevotionKey[] = ["angelus", "michael", "memorare", "eternal"];

/** The plate at the head of each devotion, its size on the page, and the line under it. */
const HEAD: Record<DevotionKey, { plate: PlateKey; width: number; height: number; alt?: string; caption: string; size?: number }> = {
  angelus: { plate: "angelus", width: 170, height: 236, alt: "Engraving of the angel Gabriel kneeling before Mary", caption: "Morning, noon and evening, at the bell", size: 34 },
  regina: { plate: "angelus", width: 170, height: 236, caption: "From Easter to Pentecost, in place of the Angelus" },
  michael: { plate: "michael", width: 170, height: 236, caption: DEVOTIONS.michael.sub },
  memorare: { plate: "motherofgod", width: 150, height: 258, caption: DEVOTIONS.memorare.sub },
  eternal: { plate: "allsouls", width: 170, height: 223, caption: "For the dead, and when passing a graveyard" },
};

function segmentsFor(blocks: readonly Block[], title: string): NarrationSegment[] {
  return blocks
    .filter((b): b is Exclude<Block, { type: "rule" }> => b.type !== "rule")
    .map((b, i) => ({ id: `${title}-${i}`, label: title, text: b.text }));
}

// The Hail Mary is said by two: the second half is the answer, and is set heavier.
const HAIL = ROSARY_PRAYERS.hail;
const HAIL_TURN = HAIL.indexOf("Holy Mary");
const HAIL_FIRST = HAIL.slice(0, HAIL_TURN).trim();
const HAIL_SECOND = HAIL.slice(HAIL_TURN);

/** The Hail Mary of the Angelus: in full the first time, and after that the rubric,
 *  which opens into the words while they are being read aloud. */
function hailMary(text: string, spoken: SpokenBlockProps, nth: number): ReactNode | undefined {
  if (text !== HAIL || HAIL_TURN < 0) return undefined;
  if (nth > 0 && !spoken.active) {
    return <p className="rub"><SpokenText as="span" text="Hail Mary," {...spoken} /> as above.</p>;
  }
  return (
    // The two halves stand in one line, so the paragraph carries the red rule for both.
    <p className={spoken.active ? "pw-spoken-on" : undefined}>
      <SpokenText as="span" text={HAIL_FIRST} {...spoken} />{" "}
      <SpokenText as="strong" text={HAIL_SECOND} {...spoken} wordOffset={countWords(HAIL_FIRST)} style={{ fontWeight: 600 }} />
    </p>
  );
}

/** The Regina Caeli is set as on its board: the six lines in the ruled box, then the
 *  prayer under its rubric. The rule between the lines is left out; the words are the same. */
const REGINA_BLOCKS = DEVOTIONS.regina.blocks.filter((b) => b.type !== "rule");
function reginaPrayer(text: string, spoken: SpokenBlockProps): ReactNode {
  return (
    <>
      <p className="rub">Let us pray.</p>
      <SpokenText as="p" className="drop" text={text} {...spoken} />
    </>
  );
}

/** One devotion on its own leaf: the plate, the name, and the prayer in full. */
function Devotion({ dkey }: { dkey: DevotionKey }) {
  const d = DEVOTIONS[dkey];
  const head = HEAD[dkey];
  const segments = useMemo(() => segmentsFor(d.blocks, d.title), [d]);
  const narration = useNarration({ segments, onComplete: () => markPrayed("devotion") });
  useRegisterNarration(narration, d.title, false, DEVOTION_ART[dkey] as IllustrationKey | undefined);
  const [prayed, setPrayed] = useState(false);

  return (
    <Page>
      <figure style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <Plate name={head.plate} width={head.width} height={head.height} alt={head.alt} />
        <figcaption className="rub" style={{ fontSize: 17, textAlign: "center" }}>{head.caption}</figcaption>
      </figure>
      <h1 className="h1" style={{ textAlign: "center", fontSize: head.size }}>{d.title}</h1>
      <Tools narration={narration} label="Pray aloud" />
      {dkey === "regina"
        ? <PrayerBlocks blocks={REGINA_BLOCKS} narration={narration} body={reginaPrayer} boxed />
        : <PrayerBlocks blocks={d.blocks} narration={narration} body={hailMary} />}
      <button
        type="button"
        className="btn btn2"
        aria-pressed={prayed}
        onClick={() => { markPrayed("devotion"); setPrayed(true); }}
        style={prayed ? { color: "var(--red)", borderColor: "var(--red)" } : undefined}
      >
        {prayed && <Ic name="check" size={18} />}
        {prayed ? "Prayed today" : "I prayed this"}
      </button>
    </Page>
  );
}

const ROW: CSSProperties = { display: "flex", alignItems: "center", gap: 10, minHeight: 66, padding: "10px 0", borderTop: "1px solid var(--edge)" };

function RowWords({ line, title }: { line: string; title: string }) {
  return (
    <>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="rub" style={{ display: "block", fontSize: 16.5, lineHeight: 1.2 }}>{line}</span>
        <span style={{ display: "block", fontSize: 23, fontWeight: 500, lineHeight: 1.2 }}>{title}</span>
      </span>
      <Ic name="fwd" size={18} />
    </>
  );
}

export default function DevotionsPage() {
  // "/devotions#angelus" opens that prayer; without it, the list.
  const [leaf, open] = useLeaf();
  // From Easter to Pentecost the Regina Caeli takes the Angelus's place. Known after
  // mount: the server may be in another time zone.
  const [easter, setEaster] = useState(false);
  useEffect(() => {
    const [y, m, d] = localDateISO().split("-").map(Number);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEaster(reginaCaeliDay(new Date(Date.UTC(y, m - 1, d))));
  }, []);

  useLeafHead(leaf && leaf in DEVOTIONS ? (leaf === "regina" ? "Easter season" : null) : undefined);

  if (leaf === null) return null;
  if (leaf in DEVOTIONS) return <Devotion key={leaf} dkey={leaf as DevotionKey} />;

  const rows = ORDER.map((key) => (key === "angelus" && easter ? ("regina" as const) : key));
  return (
    <Page>
      <p className="rub" style={{ textAlign: "center" }}>Tap a prayer to open it.</p>
      <Divider />
      <div style={{ borderBottom: "1px solid var(--edge)" }}>
        {rows.map((key) => (
          <a key={key} href={`#${key}`} style={ROW} onClick={(e) => { e.preventDefault(); open(key); }}>
            <RowWords line={DEVOTIONS[key].sub} title={DEVOTIONS[key].title} />
          </a>
        ))}
        <Link href="/divine-mercy" style={ROW}><RowWords line="Chaplet · at three o’clock" title="Divine Mercy" /></Link>
        <Link href="/holy-face" style={ROW}><RowWords line="Chaplet · bead by bead" title="Chaplet of the Holy Face" /></Link>
        <Link href="/protection" style={ROW}><RowWords line="St. Michael · Psalm 90" title="Prayers for Protection" /></Link>
        <Link href="/practice-love" style={ROW}><RowWords line="Audiobook · St. Alphonsus Liguori" title="The Practice of the Love of Jesus Christ" /></Link>
      </div>
    </Page>
  );
}
