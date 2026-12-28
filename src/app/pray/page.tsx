"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LucideIcon } from "@/components/UI";
import { currentHourName, HOURS, WEEKDAY_SET } from "@/data/content";
import { reginaCaeliDay } from "@/lib/churchYear";
import { localDateISO } from "@/lib/clientDate";
import { unfinishedRosary } from "@/lib/rosaryPlace";

type Row = [title: string, sub: string, href: string];

/** Everything there is to pray, each in one place. */
export default function PrayPage() {
  // What the phone knows: a Rosary left halfway, the hour, the season.
  const [now, setNow] = useState<{ rosary: string; hour: string; easter: boolean } | null>(null);
  useEffect(() => {
    const [y, m, d] = localDateISO().split("-").map(Number);
    const kept = unfinishedRosary();
    const hour = HOURS.find((h) => h.name === currentHourName());
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow({
      rosary: kept ? `Carry on at ${kept.at}` : `${WEEKDAY_SET[new Date().getDay()]} Mysteries today`,
      hour: hour ? `${hour.en} now` : "",
      easter: reginaCaeliDay(new Date(Date.UTC(y, m - 1, d))),
    });
  }, []);

  const groups: [string, Row[]][] = [
    ["Every day", [
      ["The Rosary", now?.rosary ?? "Five mysteries, or one decade", "/rosary"],
      ["The Hours", now?.hour || "Morning, midday, evening and night", "/hours"],
      now?.easter
        ? ["The Regina Caeli", "Noon, in place of the Angelus", "/devotions#regina"]
        : ["The Angelus", "Morning, noon and evening", "/devotions#angelus"],
    ]],
    ["Chaplets", [
      ["Divine Mercy", "At 3 PM, the hour of mercy", "/divine-mercy"],
      ["Holy Face", "In reparation, bead by bead", "/holy-face"],
    ]],
    ["For help and protection", [
      ["Prayer to St. Michael", "Defend us in battle", "/devotions#michael"],
      ["The Memorare", "To Our Lady", "/devotions#memorare"],
      ["Auxilium Christianorum", "Help of Christians, a prayer for each day", "/auxilium"],
    ]],
    ["More", [
      ["Prepare for Confession", "Examination of conscience", "/confession"],
      ["My playlist", "Your own order of prayers", "/playlist"],
      ["The Practice of the Love of Jesus Christ", "By St. Alphonsus, to read or hear", "/practice-love"],
    ]],
  ];

  return (
    <div className="pw-today-pad" style={{ padding: "28px 44px 64px", maxWidth: 640, margin: "0 auto", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 26 }}>
      {groups.map(([title, rows]) => (
        <section key={title} style={{ display: "grid", gap: 12 }}>
          <h2 style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 24, lineHeight: 1.2, color: "var(--ink)", margin: 0 }}>{title}</h2>
          <div style={{ background: "var(--bone-raised)", border: "1px solid var(--stone-200)", borderRadius: 18, padding: "2px 18px" }}>
            {rows.map(([name, sub, href], i) => (
              <Link key={href} href={href} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 66, padding: "11px 0", borderTop: i ? "1px solid var(--stone-200)" : "none", textDecoration: "none", color: "var(--stone-400)" }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 17, lineHeight: 1.35, color: "var(--ink)" }}>{name}</span>
                  <span style={{ display: "block", fontFamily: "var(--font-body)", fontSize: 15, lineHeight: 1.5, color: "var(--ink-500)" }}>{sub}</span>
                </span>
                <LucideIcon name="chevron-right" size={18} />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
