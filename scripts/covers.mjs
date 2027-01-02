// Draws the covers of the locked phone and the car (src/lib/covers.ts) into public/covers:
//   node --experimental-transform-types --no-warnings --import ./scripts/ts-hooks.mjs scripts/covers.mjs [name…]
// With names, only those are drawn again.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";
import sharp from "sharp";
import { COVERS, COVER_SIZE } from "../src/lib/covers.ts";
import { cutPlate } from "./plate-cuts.mjs";

const INK = "#17120F", PAPER = "#FAF6EA";
const K = COVER_SIZE / 345; // the board draws a cover 345 wide
const W = 240 * K, H = 244 * K;
const fonts = [{ name: "EB Garamond", data: readFileSync("src/app/picture-parts/EBGaramond-SemiBold.ttf"), weight: 600, style: "normal" }];
const pictures = {};
const picture = (plate) => (pictures[plate] ??= (async () => {
  const { data, w, h, top } = await cutPlate(plate, W, H, K);
  return { src: `data:image/png;base64,${data.toString("base64")}`, w, tall: h, top };
})());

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
