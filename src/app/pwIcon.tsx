import { readFile } from "fs/promises";
import { join } from "path";

// The app icon (design/boards/Icon.html and IconSet.html): a red Uncial Antiqua P on
// the cream page inside a black double-ruled border. The pictures made in code cannot
// use the web fonts, so the letter is set from the font file kept in src/app/picture-parts.

export const PAPER = "#FAF6EA";
export const INK = "#1C1815";
export const RED = "#A51D17";

export const uncial = () => readFile(join(process.cwd(), "src/app/picture-parts/UncialAntiqua-Regular.ttf"));

/** The letter and, unless left out, the two rules round it, on a square of `size`.
 *  The board draws it on 260: every measure here is the board's, scaled.
 *  - `border: false` is the shape Android cuts to a circle, and the browser tab's: the
 *    letter alone, so nothing is clipped.
 *  - `paper: false` leaves the page out, for the one-colour (themed) icon. */
export function IconArt({ size, border = true, paper = true, tab = false }: { size: number; border?: boolean; paper?: boolean; tab?: boolean }) {
  const k = size / 260;
  // The board's letter size and how far it lifts the letter, as parts of the square:
  // 150 on 260 lifted 34 inside the border, 96 on 150 lifted 21 alone, 52 on 64 lifted 11 in a tab.
  const [letter, lift] = border ? [150 / 260, 34 / 260] : tab ? [52 / 64, 11 / 64] : [96 / 150, 21 / 150];
  const font = letter * size;
  // The picture-maker sets a line of type about a tenth of the letter's size higher
  // than a browser does, so that much of the board's lift is already there.
  const up = (lift - 0.108 * letter) * size;
  return (
    <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", background: paper ? PAPER : "transparent" }}>
      {border && <div style={{ position: "absolute", left: 16 * k, top: 16 * k, right: 16 * k, bottom: 16 * k, border: `${Math.max(1, 2 * k)}px solid ${INK}`, borderRadius: 28 * k }} />}
      {border && <div style={{ position: "absolute", left: 23 * k, top: 23 * k, right: 23 * k, bottom: 23 * k, border: `${Math.max(1, k)}px solid ${INK}`, borderRadius: 22 * k }} />}
      <div style={{ display: "flex", fontFamily: "Uncial Antiqua", fontSize: font, lineHeight: 1, marginTop: -2 * up /* centred, so twice the lift moves it by the lift */, color: paper ? RED : INK }}>P</div>
    </div>
  );
}
