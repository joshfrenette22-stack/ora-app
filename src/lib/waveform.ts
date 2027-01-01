// The shape of a clip's sound, for the moving wave and for keeping the marked word in step.

import { speechBounds } from "./wordTiming";
import type { Clip } from "./clips";

export interface Wave {
  bounds: ReturnType<typeof speechBounds>;
  /** Loudness, 0 to 1, about 30 times a second. */
  points: number[];
  /** Where the speaking starts and ends, as fractions of the clip. */
  from: number;
  to: number;
}

const POINTS_PER_SEC = 30;
/** Drawing takes far more memory than playing, so a very long passage gets the plain wave. */
const LONGEST = 240; // seconds

let decoder: OfflineAudioContext | undefined;

/** Draws a clip, or null when it can't be. It works on a copy and never touches what's playing. */
export async function waveOf(clip: Clip): Promise<Wave | null> {
  if (clip.seconds > LONGEST) return null;
  try {
    decoder ??= new OfflineAudioContext(1, 1, 44100);
    const ctx = decoder;
    // Callback form too: some iOS Safari versions only support that one.
    const audio = await new Promise<AudioBuffer>((resolve, reject) => {
      const p = ctx.decodeAudioData(clip.bytes.slice().buffer as ArrayBuffer, resolve, reject);
      if (p && typeof p.then === "function") p.then(resolve, reject);
    });
    const samples = audio.getChannelData(0);
    const n = Math.max(8, Math.round(audio.duration * POINTS_PER_SEC));
    const size = Math.floor(samples.length / n) || 1;
    const loud: number[] = [];
    let max = 0.0001;
    for (let i = 0; i < n; i++) {
      let peak = 0;
      for (let j = i * size; j < (i + 1) * size && j < samples.length; j++) {
        const v = Math.abs(samples[j]);
        if (v > peak) peak = v;
      }
      loud.push(peak);
      if (peak > max) max = peak;
    }
    const SILENT = 0.12; // of the peak
    let s = 0;
    while (s < n - 1 && loud[s] / max < SILENT) s++;
    let e = n - 1;
    while (e > s && loud[e] / max < SILENT) e--;
    // Expand the range so syllables spike and pauses drop near zero: a lively,
    // speech-shaped wave rather than a flat band.
    return { bounds: speechBounds(audio, clip.seconds), points: loud.map((v) => Math.max(0.03, Math.min(1, (v / max) ** 1.5))), from: s / n, to: (e + 1) / n };
  } catch {
    return null;
  }
}
