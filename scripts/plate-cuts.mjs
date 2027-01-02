// Cuts an engraving to a smaller shape without cutting anyone's head, halo or hands. Used
// for the covers (covers.mjs) and the small pictures on the car's rows (mobile/scripts/car.mjs).

import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { PLATES } from "../src/lib/plates.ts";

const PAPER = "#FAF6EA";
/** Where the cut stands on a tall plate: 0 at its top, 1 at its foot. The middle when not named. */
const AT = {
  apostle: 0, chalice: 0.3, compline: 0.55, angelus: 0.25, mercy: 0, holyface: 0.35, michael: 0.15, motherofgod: 0.1, shepherd: 0.1, allsouls: 0,
  alphonsus: 0.1, nativity: 1, visitation: 0.05, presentation: 0.3, finding: 0, agony: 0, scourging: 0, thorns: 0, carrying: 0.1,
  resurrection: 0, ascension: 0, pentecost: 0, assumption: 0.02, queen: 0.03, luminous: 0.3, cana: 0, sermon: 0.2,
  transfig: 0.15, supper: 0, allsaints: 0.1, peterpaul: 0.05,
};
/** Plates whose subject reaches the top edge need air over it: [above, at the sides], in points of a cut 240 wide. */
const AIR = {
  apostle: [18, 9], agony: [16, 10], peterpaul: [34, 20], motherofgod: [14, 6], shepherd: [14, 6], alphonsus: [8, 4], ascension: [12, 6], assumption: [12, 6],
  queen: [14, 6], transfig: [8, 4], supper: [14, 8], allsaints: [8, 4], mercy: [12, 6], pentecost: [14, 8], nativity: [14, 38], allsouls: [14, 8], resurrection: [22, 14], crucifix: [8, 4], cana: [36, 18], scourging: [36, 18],
  thorns: [32, 14], finding: [26, 12], carrying: [14, 7], sermon: [10, 5], rosary: [10, 5], visitation: [6, 3],
};
/** Some plates were drawn inside a ruled frame, which would show as stripes: [left, top, width, height] of what is inside it. */
const INSIDE = { luminous: [0.125, 0.1, 0.75, 0.795], chalice: [0.05, 0, 0.9, 1], lectern: [0.05, 0.05, 0.9, 0.9], hands: [0.06, 0.06, 0.88, 0.88] };
/** Ruled lines standing clear of the drawing, painted over with paper: [left, width]. */
const LINES = { rosary: [[0.085, 0.03], [0.885, 0.03]] };

/** The plate cut for a space of W by H: its picture, its size, and the paper to leave above it. `k` scales the air. */
export async function cutPlate(plate, W, H, k = W / 240) {
  const file = fileURLToPath(new URL(`../public${PLATES[plate].src}`, import.meta.url)), whole = await sharp(file).metadata();
  const [l, t, w0, h0] = INSIDE[plate] ?? [0, 0, 1, 1];
  const left = Math.round(l * whole.width), from = Math.round(t * whole.height), width = Math.floor(w0 * whole.width), height = Math.floor(h0 * whole.height);
  const side = Math.min(width, height), [air, sides] = AIR[plate] ?? [0, 0];
  const w = Math.round(W - 2 * sides * k), h = Math.round(H - air * k), cut = Math.min(Math.round(side * h / w), height);
  const clear = (LINES[plate] ?? []).map(([x, wide]) => ({ input: { create: { width: Math.round(wide * whole.width), height: whole.height, channels: 3, background: PAPER } }, left: Math.round(x * whole.width), top: 0 }));
  const plain = await sharp(file).flatten({ background: PAPER }).composite(clear).png().toBuffer();
  const data = await sharp(plain)
    .extract({ left: left + Math.round((width - side) / 2), top: from + Math.round((height - cut) * (AT[plate] ?? 0.5)), width: side, height: cut })
    .resize(w, h, { fit: "cover" }).png().toBuffer();
  return { data, w, h, top: Math.round(air * k) };
}
