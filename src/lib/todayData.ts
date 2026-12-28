// Today's information for the pages. The Today page, the sidebar and the top bar all
// need it, so they share one request instead of asking three times.

import { localDateISO } from "./clientDate";

export interface TodayData {
  date: string;
  liturgical: { label: string; badgeSeason: string; name: string; rank: string };
  verse: { text: string; cite: string };
  saint: { name: string; title: string; rank: string; rankLabel: string; hasLife: boolean };
  church: { label: string; text: string }[];
  readings: {
    first: { cite: string; title: string };
    psalm: { cite: string; title: string };
    gospel: { cite: string; title: string };
  };
}

let held: { date: string; data: Promise<TodayData> } | undefined;

export function fetchToday(): Promise<TodayData> {
  const date = localDateISO();
  if (held?.date !== date) {
    const data = fetch(`/api/today?date=${date}`).then((r) => {
      if (!r.ok) throw new Error(`today: ${r.status}`);
      return r.json() as Promise<TodayData>;
    });
    held = { date, data };
    // A failed try isn't kept: the next page to ask tries again.
    data.catch(() => { if (held?.data === data) held = undefined; });
  }
  return held.data;
}
