// Draws the covers of the locked phone and the car (src/lib/covers.ts) into public/covers:
//   node --experimental-transform-types --no-warnings --import ./scripts/ts-hooks.mjs scripts/covers.mjs [name…]
// With names, only those are drawn again.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";
import sharp from "sharp";
import { COVERS, COVER_SIZE } from "../src/lib/covers.ts";
import { PLATES } from "../src/lib/plates.ts";

const INK = "#17120F", PAPER = "#FAF6EA";
const K = COVER_SIZE / 345; // the board draws a cover 345 wide
const W = 240 * K, H = 244 * K;
/** Where the window stands on a tall plate: 0 at its top, 1 at its foot. The middle when not named. */
const AT = {
  apostle: 0, chalice: 0.3, compline: 0.55, angelus: 0.25, mercy: 0, holyface: 0.35, michael: 0.15, motherofgod: 0.1, shepherd: 0.1, allsouls: 0,
  alphonsus: 0.1, nativity: 1, visitation: 0.05, presentation: 0.3, finding: 0, agony: 0, scourging: 0, thorns: 0, carrying: 0.1,
  resurrection: 0, ascension: 0, pentecost: 0, assumption: 0.02, queen: 0.03, luminous: 0.3, cana: 0, sermon: 0.2,
  transfig: 0.15, supper: 0, allsaints: 0.1, peterpaul: 0.05,
};
/** Plates whose subject reaches the top edge need air under the arch: [above, at the sides], in the board's points. */
const AIR = {
  apostle: [18, 9], agony: [16, 10], peterpaul: [34, 20], motherofgod: [14, 6], shepherd: [14, 6], alphonsus: [8, 4], ascension: [12, 6], assumption: [12, 6],
  queen: [14, 6], transfig: [8, 4], supper: [14, 8], allsaints: [8, 4], mercy: [12, 6], pentecost: [14, 8], nativity: [14, 38], allsouls: [14, 8], resurrection: [22, 14], crucifix: [8, 4], cana: [36, 18], scourging: [36, 18],
  thorns: [32, 14], finding: [26, 12], carrying: [14, 7], sermon: [10, 5], rosary: [10, 5], visitation: [6, 3],
};
/** Some plates were drawn inside a ruled frame, which would show as stripes in the window: [left, top, width, height] of what is inside it. */
const INSIDE = { luminous: [0.125, 0.1, 0.75, 0.795], chalice: [0.05, 0, 0.9, 1], hands: [0.06, 0.06, 0.88, 0.88] };
/** Ruled lines standing clear of the drawing, painted over with paper: [left, width]. */
const LINES = { rosary: [[0.085, 0.03], [0.885, 0.03]] };

const fonts = [{ name: "EB Garamond", data: readFileSync("src/app/picture-parts/EBGaramond-SemiBold.ttf"), weight: 600, style: "normal" }];
const pictures = {};
async function picture(plate) {
  return (pictures[plate] ??= (async () => {
    const file = `public${PLATES[plate].src}`, whole = await sharp(file).metadata();
    const [l, t, w0, h0] = INSIDE[plate] ?? [0, 0, 1, 1];
    const left = Math.round(l * whole.width), top = Math.round(t * whole.height), width = Math.floor(w0 * whole.width), height = Math.floor(h0 * whole.height);
    const side = Math.min(width, height), [air, sides] = AIR[plate] ?? [0, 0];
    const w = Math.round(W - 2 * sides * K), tall = Math.round(H - air * K), cut = Math.min(Math.round(side * tall / w), height);
    const clear = (LINES[plate] ?? []).map(([x, wide]) => ({ input: { create: { width: Math.round(wide * whole.width), height: whole.height, channels: 3, background: PAPER } }, left: Math.round(x * whole.width), top: 0 }));
    const plain = await sharp(file).flatten({ background: PAPER }).composite(clear).png().toBuffer();
    const png = await sharp(plain)
      .extract({ left: left + Math.round((width - side) / 2), top: top + Math.round((height - cut) * (AT[plate] ?? 0.5)), width: side, height: cut })
      .resize(w, tall, { fit: "cover" }).png().toBuffer();
    return { src: `data:image/png;base64,${png.toString("base64")}`, w, tall, top: air * K };
  })());
}

/** The name in small capitals, which the picture-maker has to be given one size at a time. */
function name(text) {
  const size = (text.length > 22 ? 20 : text.length > 17 ? 24 : 29) * K;
  const runs = text.match(/[A-Z0-9]+|[^A-Z0-9 ]+| +/g);
  return h("div", { style: { display: "flex", alignItems: "baseline", fontSize: size, lineHeight: 1, letterSpacing: 0.04 * size } },
    ...runs.map((run, i) => h("span", { key: i, style: /^ /.test(run) ? { width: 0.26 * size } : /^[A-Z0-9]/.test(run) ? {} : { fontSize: 0.76 * size } }, /^ /.test(run) ? "" : run.toUpperCase())));
}

const asked = process.argv.slice(2);
mkdirSync("public/covers", { recursive: true });
for (const [key, cover] of Object.entries(COVERS)) {
  if (asked.length && !asked.includes(key)) continue;
  const { src, w, tall, top } = await picture(cover.plate);
  const art = h("div", { style: { width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", background: INK, color: PAPER, padding: `${20 * K}px 0 ${17 * K}px`, fontFamily: "EB Garamond" } },
    h("div", { style: { display: "flex", border: `${1.5 * K}px solid ${PAPER}`, borderRadius: `${128 * K}px ${128 * K}px 0 0`, padding: 6 * K } },
      h("div", { style: { display: "flex", justifyContent: "center", width: W, height: H, paddingTop: top, background: PAPER, borderRadius: `${120 * K}px ${120 * K}px 0 0`, overflow: "hidden" } },
        h("img", { src, width: w, height: tall }))),
    name(cover.name));
  const png = Buffer.from(await new ImageResponse(art, { width: COVER_SIZE, height: COVER_SIZE, fonts }).arrayBuffer());
  writeFileSync(`public/covers/${key}.jpg`, await sharp(png).jpeg({ quality: 78, mozjpeg: true }).toBuffer());
}
