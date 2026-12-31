import { ImageResponse } from "next/og";
import { IconArt, uncial } from "./pwIcon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iPhone and iPad round the corners themselves, so the square is sent whole.
export default async function AppleIcon() {
  return new ImageResponse(<IconArt size={180} />, {
    ...size,
    fonts: [{ name: "Uncial Antiqua", data: await uncial(), weight: 400, style: "normal" }],
  });
}
