import { ImageResponse } from "next/og";
import { readFile } from "fs/promises";
import { join } from "path";
import { INK, PAPER, RED } from "./pwIcon";

export const alt = "Prayer Warrior: the old school app for Catholic prayers and devotions";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const part = (file: string) => readFile(join(process.cwd(), "src/app/picture-parts", file));

// The picture a link to the app shows (design/boards/Share.html), in the manner of the
// share card (ShareCard.html): the cream page inside a double rule, the crucifix
// engraving, the name in spaced capitals, a red rule with its cross, the one line.
export default async function OGImage() {
  const [medium, semibold, italic, plate] = await Promise.all([
    part("EBGaramond-Medium.ttf"), part("EBGaramond-SemiBold.ttf"), part("EBGaramond-Italic.ttf"), part("crucifix.png"),
  ]);
  const rule = <div style={{ flex: 1, height: 1, background: RED }} />;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", padding: 26, background: PAPER, color: INK, fontFamily: "EB Garamond" }}>
        <div style={{ flex: 1, display: "flex", border: `1.5px solid ${INK}`, padding: 6 }}>
          <div style={{ flex: 1, display: "flex", alignItems: "center", border: `1.5px solid ${INK}`, padding: "0 70px" }}>
            <img src={`data:image/png;base64,${plate.toString("base64")}`} alt="" width={300} height={406} style={{ flexShrink: 0 }} />
            <div style={{ display: "flex", flexDirection: "column", marginLeft: 60 }}>
              <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: "0.16em", textTransform: "uppercase", color: RED }}>A book of prayer</div>
              <div style={{ display: "flex", flexDirection: "column", marginTop: 22, fontSize: 84, fontWeight: 500, letterSpacing: "0.14em", lineHeight: 1.08, textTransform: "uppercase" }}>
                <span>Prayer</span>
                <span>Warrior</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", width: 260, marginTop: 22 }}>
                {rule}
                <svg width="14" height="14" viewBox="0 0 24 24" style={{ margin: "0 12px" }}>
                  <path fill={RED} d="M9 2h6l-1.5 8.5L22 9v6l-8.5-1.5L15 22H9l1.5-8.5L2 15V9l8.5 1.5z" />
                </svg>
                {rule}
              </div>
              <div style={{ marginTop: 22, fontSize: 34, fontStyle: "italic", lineHeight: 1.25, maxWidth: 560 }}>
                The old school app for Catholic prayers and devotions.
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "EB Garamond", data: medium, weight: 500, style: "normal" },
        { name: "EB Garamond", data: semibold, weight: 600, style: "normal" },
        { name: "EB Garamond", data: italic, weight: 400, style: "italic" },
      ],
    },
  );
}
