// The one prayer the Today page puts forward, by the time of day.

export type TimeOfDay = "Morning" | "Noon" | "3 PM" | "Evening" | "Night";

export interface Suggestion { title: string; line: string; href: string }

export const TIMES: TimeOfDay[] = ["Morning", "Noon", "3 PM", "Evening", "Night"];

export function timeOfDay(now: Date): TimeOfDay {
  const h = now.getHours();
  if (h < 4 || h >= 20) return "Night";
  if (h < 11) return "Morning";
  if (h < 14) return "Noon";
  if (h < 17) return "3 PM";
  return "Evening";
}

/** From Easter to Pentecost the Regina Caeli takes the Angelus's place at noon. */
export function goodFor(time: TimeOfDay, reginaCaeli: boolean): Suggestion {
  switch (time) {
    case "Morning": return { title: "Morning Prayer", line: "Lauds, to begin the day", href: "/hours?hour=morning" };
    case "Noon": return reginaCaeli
      ? { title: "The Regina Caeli", line: "In place of the Angelus until Pentecost", href: "/devotions#regina" }
      : { title: "The Angelus", line: "Three verses and a prayer", href: "/devotions#angelus" };
    case "3 PM": return { title: "Divine Mercy Chaplet", line: "The hour of mercy", href: "/divine-mercy" };
    case "Evening": return { title: "Evening Prayer", line: "Vespers, to give thanks for the day", href: "/hours?hour=evening" };
    case "Night": return { title: "Night Prayer", line: "Compline, to end the day", href: "/hours?hour=night" };
  }
}
