import { supabase } from "./supabase";
import { ensureSession } from "./user";

export interface PrayerLog {
  prayer_type: string;
  prayer_name?: string;
  segments_count?: number;
  duration_seconds?: number;
}

// Prayers said with no signal wait here until there is one.
const WAITING_KEY = "ora-prayers-waiting";
const MOST_WAITING = 200;

function waiting(): PrayerLog[] {
  try { return JSON.parse(localStorage.getItem(WAITING_KEY) ?? "[]") as PrayerLog[]; } catch { return []; }
}

function setWaiting(logs: PrayerLog[]) {
  try {
    if (logs.length) localStorage.setItem(WAITING_KEY, JSON.stringify(logs.slice(-MOST_WAITING)));
    else localStorage.removeItem(WAITING_KEY);
  } catch { /* storage may be unavailable */ }
}

async function insert(logs: PrayerLog[]) {
  // Only someone who prays gets a (nameless) account; opening the app makes none.
  const user = await ensureSession().catch(() => null);
  // A log without a user could never be removed by Delete my data.
  if (!user) return { error: true, status: 0 };
  return supabase.from("prayer_logs").insert(logs.map((log) => ({
    user_id: user.id,
    prayer_type: log.prayer_type,
    prayer_name: log.prayer_name ?? null,
    segments_count: log.segments_count ?? 1,
    duration_seconds: log.duration_seconds ?? null,
  })));
}

/** Log a completed prayer. Works for both authed and anonymous users. */
export async function logPrayer(log: PrayerLog) {
  // No answer at all (status 0) means it never arrived; a refusal won't change.
  const { error, status } = navigator.onLine ? await insert([log]) : { error: true, status: 0 };
  if (error && !status) setWaiting([...waiting(), log]);
}

// Account switches must wait for the same upload started by the online listener.
let sending: Promise<boolean> | undefined;
export function sendWaitingPrayers(): Promise<boolean> {
  sending ??= flush().finally(() => { sending = undefined; });
  return sending;
}

async function flush() {
  const logs = waiting();
  if (!logs.length) return true;
  if (!navigator.onLine) return false;
  setWaiting([]);
  try {
    const { error } = await insert(logs);
    if (!error) return waiting().length === 0;
  } catch { /* Keep these prayers with the current person for another try. */ }
  setWaiting([...logs, ...waiting()]);
  return false;
}

export interface CommunityStats {
  prayers: number;
  minutes: number;
  users: number;
}

/** Fetch all-time community prayer stats. */
export async function getCommunityStats(): Promise<CommunityStats> {
  const { data, error } = await supabase.rpc("community_stats_all_time");
  if (error || !data) return { prayers: 0, minutes: 0, users: 0 };
  return data as CommunityStats;
}
