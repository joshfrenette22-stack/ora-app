// Reads the frames of an MP3, so that clips can be joined into one sound.
//
// An MP3 is a row of small frames. A clip may open with a tag, or with a frame that
// says how long the clip is. Left in the middle of a joined sound, that frame can
// make a phone stop there, so only the frames that hold sound are kept.

const KBPS_1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const KBPS_2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const HZ = [44100, 48000, 32000];

/** The length in bytes and seconds of the layer 3 frame at `p`, or null when there is none. */
function frameAt(b: Uint8Array, p: number): { size: number; seconds: number; side: number } | null {
  if (p + 4 > b.length || b[p] !== 0xff || (b[p + 1] & 0xe6) !== 0xe2) return null;
  const version = (b[p + 1] >> 3) & 3; // 3: MPEG-1, 2: MPEG-2, 0: MPEG-2.5
  const rate = (b[p + 2] >> 2) & 3;
  if (version === 1 || rate === 3) return null;
  const one = version === 3;
  const kbps = (one ? KBPS_1 : KBPS_2)[b[p + 2] >> 4];
  if (!kbps) return null;
  const hz = HZ[rate] / (one ? 1 : version === 2 ? 2 : 4);
  const mono = b[p + 3] >> 6 === 3;
  return {
    size: Math.floor(((one ? 144_000 : 72_000) * kbps) / hz) + ((b[p + 2] >> 1) & 1),
    seconds: (one ? 1152 : 576) / hz,
    side: one ? (mono ? 17 : 32) : mono ? 9 : 17,
  };
}

/** True for the frame that only describes the clip ("Xing", "Info" or "VBRI"). */
function describes(b: Uint8Array, p: number, side: number): boolean {
  const says = (at: number, word: string) => [...word].every((c, i) => b[at + i] === c.charCodeAt(0));
  return says(p + 4 + side, "Xing") || says(p + 4 + side, "Info") || says(p + 36, "VBRI");
}

/** The sound of an MP3 and how long it lasts, or null when it holds none. */
export function mp3Sound(b: Uint8Array): { bytes: Uint8Array; seconds: number } | null {
  const out = new Uint8Array(b.length);
  let kept = 0, seconds = 0, p = 0;
  while (p < b.length) {
    const f = frameAt(b, p);
    if (!f || p + f.size > b.length) { p++; continue; } // a tag, or a frame cut short
    if (!describes(b, p, f.side)) {
      out.set(b.subarray(p, p + f.size), kept);
      kept += f.size;
      seconds += f.seconds;
    }
    p += f.size;
  }
  return kept ? { bytes: out.slice(0, kept), seconds } : null;
}

/**
 * A rest of about `seconds`, to put after a clip. It's made of the clip's own kind of
 * frame with nothing in it, so that the joined sound stays all of a kind.
 */
export function rest(clip: Uint8Array, seconds: number): { bytes: Uint8Array; seconds: number } {
  const f = frameAt(clip, 0);
  if (!f) return { bytes: new Uint8Array(0), seconds: 0 };
  const n = Math.round(seconds / f.seconds);
  const bytes = new Uint8Array(n * f.size);
  for (let i = 0; i < n; i++) bytes.set(clip.subarray(0, 4), i * f.size);
  return { bytes, seconds: n * f.seconds };
}
