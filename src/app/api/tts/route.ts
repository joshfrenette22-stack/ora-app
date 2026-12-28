import { type NextRequest } from "next/server";
import { cloudTtsEnabled } from "@/lib/tts";
import { synthesizeCached } from "@/lib/audioCache";
import { SPEEDS } from "@/lib/narration";
import { isOraText } from "@/lib/oraText";
import { isValidVoice } from "@/lib/voices";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // the longest passages are made in several pieces

// Turned away: the player then reads the passage with the device's own voice.
const refuse = (message: string, status: number) =>
  new Response(message, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  // Capability probe — the client checks this once to choose its audio engine.
  if (params.has("probe")) {
    return new Response(null, { status: cloudTtsEnabled() ? 204 : 503 });
  }

  if (!cloudTtsEnabled()) return refuse("TTS not configured", 503);

  // TEST BRANCH: "25|Lamb of God,502|Glory be" is slow or fails for passages holding those words.
  for (const fault of (request.cookies.get("oratest")?.value ?? "").split(",")) {
    const [what, words] = decodeURIComponent(fault).split("|");
    if (!words || !params.get("text")?.includes(words)) continue;
    if (Number(what) >= 400) return refuse("test", Number(what));
    await new Promise((r) => setTimeout(r, Number(what) * 1000));
  }

  const text = params.get("text")?.trim();
  if (!text) return refuse("Missing text", 400);
  if (text.length > 15000) return refuse("Text too long", 413);
  // Audio costs money, so only Ora's own prayers, readings and saints are read.
  if (!(await isOraText(text))) return refuse("Not something Ora reads aloud", 403);

  // Only the offered speeds and voices, so one passage can't be bought over and over
  // in endless variations. An old saved speed gets the nearest one offered now.
  const asked = Number(params.get("rate")) || undefined;
  const rate = asked && SPEEDS.reduce((best, s) => (Math.abs(s - asked) < Math.abs(best - asked) ? s : best));
  const requested = params.get("voice");
  const voice = requested && isValidVoice(requested) ? requested : undefined;

  const audio = await synthesizeCached(text, { rate, voice });
  if (audio === "over-budget") return refuse("Today's limit on new audio has been reached", 429);
  if (!audio) return refuse("Synthesis failed", 502);

  return new Response(new Uint8Array(audio), {
    status: 200,
    headers: {
      "Content-Type": "audio/mpeg",
      // The text is the cache key (it's in the URL), and a passage never changes,
      // so cache forever — repeated prayers cost one synthesis, then come from cache.
      "Cache-Control": "no-store",
    },
  });
}
