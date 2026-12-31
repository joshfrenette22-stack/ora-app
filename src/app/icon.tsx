import { ImageResponse } from "next/og";
import { IconArt, uncial } from "./pwIcon";

export const contentType = "image/png";

// The icon as browsers and home screens ask for it (design/boards/IconSet.html), each
// served at /icon/<id>. The shapes only Android uses are in icon-shapes/, so that the
// page's head does not offer them to browsers.
const SHAPES = {
  "32": { size: 32, border: false, tab: true }, // the browser tab: the letter alone
  "192": { size: 192, border: true },                 // home screens
  "512": { size: 512, border: true },
} as const;

export function generateImageMetadata() {
  return Object.entries(SHAPES).map(([id, { size }]) => ({ id, contentType, size: { width: size, height: size } }));
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const shape = SHAPES[String(await id) as keyof typeof SHAPES] ?? SHAPES["512"];
  return new ImageResponse(<IconArt {...shape} />, {
    width: shape.size, height: shape.size,
    fonts: [{ name: "Uncial Antiqua", data: await uncial(), weight: 400, style: "normal" }],
  });
}
