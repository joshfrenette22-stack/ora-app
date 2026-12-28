// Which Rosary was left unfinished, and where. Kept on the phone.

import { buildSteps, SET_KEYS, type SetKey } from "./rosarySteps";

/** Which Rosary: a set of mysteries, and one decade of it or (null) all five. */
export interface RosaryPick { set: SetKey; only: number | null }

const LAST_KEY = "ora-rosary";
const DAY_MS = 24 * 60 * 60 * 1000;

export const rosaryPlaceKey = ({ set, only }: RosaryPick) => `rosary:${set}:${only ?? "all"}`;

export function rememberRosary({ set, only }: RosaryPick) {
  try { localStorage.setItem(LAST_KEY, JSON.stringify({ set, only, at: Date.now() })); } catch { /* ignore */ }
}

/** The Rosary left unfinished in the last day, if there is one, and the prayer it stopped at. */
export function unfinishedRosary(): (RosaryPick & { at: string }) | null {
  try {
    const { set, only, at } = JSON.parse(localStorage.getItem(LAST_KEY) ?? "{}");
    if (!SET_KEYS.includes(set) || !(Date.now() - at < DAY_MS)) return null;
    const { i } = JSON.parse(localStorage.getItem(`pw-pos:${rosaryPlaceKey({ set, only })}`) ?? "{}");
    const step = i > 0 ? buildSteps(set, only)[i] : undefined;
    return step ? { set, only, at: step.heading ? `${step.heading}, ${step.title}` : step.title } : null;
  } catch {
    return null;
  }
}
