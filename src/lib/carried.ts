// What goes from phone to phone under a code: the days prayed and the playlist.
// Nothing else does. Confession marks never leave the phone.
// Shared by the app (carry.ts) and the server (api/carry).

import type { DayRecord, JourneyKey } from "./journey";

export interface Carried {
  days: Record<string, DayRecord>;
  playlist: string[];
}

export const NOTHING: Carried = { days: {}, playlist: [] };

const KEYS: JourneyKey[] = ["readings", "rosary", "hours", "devotion"];
export const KEEP_DAYS = 400;
const MOST_PRAYERS = 500;

/** Only what belongs, always in the same order, so two copies can be compared as text. */
export function clean(value: unknown): Carried {
  const { days, playlist } = (value ?? {}) as { days?: unknown; playlist?: unknown };
  const kept: Carried["days"] = {};
  const entries = Object.entries(days && typeof days === "object" ? days : {})
    .filter(([iso]) => /^20\d\d-[01]\d-[0-3]\d$/.test(iso)).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-KEEP_DAYS);
  for (const [iso, day] of entries) {
    const { done, seconds } = (day ?? {}) as { done?: unknown; seconds?: unknown };
    kept[iso] = {
      done: KEYS.filter((key) => Array.isArray(done) && done.includes(key)),
      seconds: Math.min(86_400, Math.max(0, Math.round(Number(seconds) || 0))),
    };
  }
  const prayers = Array.isArray(playlist) ? playlist : [];
  return { days: kept, playlist: prayers.filter((id) => typeof id === "string" && /^[a-z0-9-]{1,60}$/.test(id)).slice(0, MOST_PRAYERS) };
}

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** `list` without one of each of `gone`. */
function without(list: string[], gone: string[]): string[] {
  const left = [...gone];
  return list.filter((id) => {
    const at = left.indexOf(id);
    if (at >= 0) left.splice(at, 1);
    return at < 0;
  });
}

function mergePlaylists(base: string[], mine: string[], theirs: string[]): string[] {
  if (same(mine, base)) return theirs;
  if (same(theirs, base)) return mine;
  // Both changed: theirs, less what was taken off here, then what was added here.
  const added = without(without(mine, base), without(theirs, base));
  return [...without(theirs, without(base, mine)), ...added];
}

/**
 * Bring together this phone's copy and the saved one. `base` is the saved copy as this
 * phone last saw it, so a tick taken off or a prayer removed stays gone on both phones.
 * With no base yet (a phone just joining) everything from both is kept.
 */
export function merge(base: Carried, mine: { days: Carried["days"]; playlist: string[] | null }, theirs: Carried): Carried {
  const days: Carried["days"] = { ...theirs.days };
  for (const [iso, here] of Object.entries(mine.days)) {
    const there = theirs.days[iso];
    const before = base.days[iso]?.done ?? [];
    days[iso] = there
      ? {
          done: KEYS.filter((key) => (here.done.includes(key) !== before.includes(key) ? here : there).done.includes(key)),
          seconds: Math.max(here.seconds, there.seconds),
        }
      : here;
  }
  return clean({ days, playlist: mine.playlist ? mergePlaylists(base.playlist, mine.playlist, theirs.playlist) : theirs.playlist });
}

// ── The code ────────────────────────────────────────────────────────────────
// Twelve of 32 letters and digits, 60 bits. No I, L, O or U, so none is misread.

const LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const LENGTH = 12;

export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(LENGTH)), (n) => LETTERS[n % 32]).join("");

/** A code as typed, or null when it can't be one. O is read as 0, I and L as 1. */
export function readCode(typed: unknown): string | null {
  if (typeof typed !== "string") return null;
  const code = typed.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  return code.length === LENGTH && [...code].every((letter) => LETTERS.includes(letter)) ? code : null;
}

export const showCode = (code: string) => code.match(/.{4}/g)!.join("-");
