import { ImageResponse } from "next/og";
import { IconArt, uncial } from "../../pwIcon";

// The icon shapes only Android asks for, named in the `icons` list of manifest.ts
// (design/boards/IconSet.html). They are kept out of icon.tsx so the page's head does
// not offer them to browsers as the tab icon.
const SHAPES: Record<string, { size: number; border: false; paper?: false }> = {
  "maskable-192": { size: 192, border: false },           // cut to a circle: the border is dropped so nothing is clipped
  "maskable-512": { size: 512, border: false },
  "mono-512": { size: 512, border: false, paper: false }, // one colour (themed icons): only the letter's shape counts
};

export const dynamic = "force-static";
export const generateStaticParams = () => Object.keys(SHAPES).map((shape) => ({ shape }));

export async function GET(_request: Request, { params }: { params: Promise<{ shape: string }> }) {
  const shape = SHAPES[(await params).shape];
  if (!shape) return new Response("No such icon", { status: 404 });
  return new ImageResponse(<IconArt {...shape} />, {
    width: shape.size, height: shape.size,
    fonts: [{ name: "Uncial Antiqua", data: await uncial(), weight: 400, style: "normal" }],
  });
}
