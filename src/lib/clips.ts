// Fetches the voice's clips ahead of the listener, and tries again when one fails.

import { mp3Sound } from "./mp3";

export interface Clip {
  /** The sound alone, ready to be joined to the clips around it. */
  bytes: Uint8Array;
  seconds: number;
}

/**
 * Why there is no clip. "refused": Ora won't read these words. "limit": today's
 * ceiling on new audio. "broken": the voice failed. "unreachable": no answer.
 */
export type NoClip = "refused" | "limit" | "broken" | "unreachable";
export class ClipError extends Error {
  constructor(readonly why: NoClip) { super(why); }
}

const AT_ONCE = 3;
/** One request, a little less than the server allows itself: a long passage takes a while to make. */
const TRY_MS = 55_000;
const WAITS_MS = [500, 1500, 3000, 6000];
/** How soon a clip that failed is asked for again, when nobody is waiting for it. */
const REST_MS: Record<NoClip, number> = { refused: 600_000, limit: 300_000, broken: 15_000, unreachable: 15_000 };

interface Entry { clip?: Clip; error?: ClipError; at: number; job?: Promise<Clip> }

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class Clips {
  private entries = new Map<string, Entry>();
  private wanted: string[] = [];
  private running = 0;

  /** The clip if it's here already. */
  ready(url: string): Clip | undefined {
    return this.entries.get(url)?.clip;
  }

  /** The clip, as soon as it can be had. A failed one is tried again. */
  get(url: string): Promise<Clip> {
    const entry = this.entries.get(url);
    if (entry?.clip) return Promise.resolve(entry.clip);
    if (entry?.job) return entry.job;
    if (entry?.error && this.resting(entry)) return Promise.reject(entry.error);
    return this.start(url);
  }

  /** Have these ready soon, first ones first. Takes the place of the last such list. */
  want(urls: string[]) {
    this.wanted = [...new Set(urls)].filter((url) => {
      const entry = this.entries.get(url);
      return !entry || (!entry.clip && !entry.job && Date.now() - entry.at > REST_MS[entry.error!.why]);
    });
    this.next();
  }

  /** Only a refusal is final for a while; anything else is worth another try at once. */
  private resting({ error, at }: Entry): boolean {
    return (error!.why === "refused" || error!.why === "limit") && Date.now() - at < REST_MS[error!.why];
  }

  private next() {
    while (this.running < AT_ONCE && this.wanted.length) this.start(this.wanted.shift()!).catch(() => {});
  }

  private start(url: string): Promise<Clip> {
    this.running++;
    // One that has just failed gets a quick second chance: the listener may be waiting.
    const waits = this.entries.get(url)?.error ? WAITS_MS.slice(0, 1) : WAITS_MS;
    const entry: Entry = { at: Date.now() };
    this.entries.set(url, entry);
    entry.job = fetchClip(url, waits)
      .then((clip) => (entry.clip = clip))
      .catch((error) => { throw (entry.error = error as ClipError); })
      .finally(() => {
        entry.at = Date.now();
        entry.job = undefined;
        this.running--;
        this.next();
      });
    return entry.job;
  }
}

async function fetchClip(url: string, waits: number[]): Promise<Clip> {
  for (let n = 0; ; n++) {
    let why: NoClip = "unreachable";
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), TRY_MS);
    try {
      const response = await fetch(url, { signal: stop.signal });
      if (response.status === 429) why = "limit";
      else if (response.status >= 400 && response.status < 500) why = "refused";
      else why = "broken";
      if (response.ok) {
        const clip = mp3Sound(new Uint8Array(await response.arrayBuffer().catch((e) => { why = "unreachable"; throw e; })));
        if (clip) return clip;
      }
    } catch { /* no answer, or it broke off */ } finally {
      clearTimeout(timer);
    }
    if (why === "limit" || why === "refused" || n === waits.length) throw new ClipError(why);
    if (!navigator.onLine) throw new ClipError("unreachable"); // no signal: don't keep the listener waiting
    await sleep(waits[n]);
  }
}
