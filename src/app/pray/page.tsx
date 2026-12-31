"use client";

import { useEffect, useState } from "react";
import { Row } from "@/components/Missal";
import { currentHourName, HOURS, WEEKDAY_SET } from "@/data/content";
import { reginaCaeliDay } from "@/lib/churchYear";
import { localDateISO } from "@/lib/clientDate";
import { unfinishedRosary } from "@/lib/rosaryPlace";

type Line = [title: string, detail: string, href: string];

// A long name may take a second line; the leader and the detail keep their place.
const NAME: React.CSSProperties = { fontSize: 21, fontWeight: 500, maxWidth: 215, lineHeight: 1.2, whiteSpace: "normal" };

/** Everything there is to pray, each in one place: the contents of the book
 *  (design/boards/Pray.html). */
export default function PrayPage() {
  // What the phone knows: a Rosary left halfway, the hour, the season.
  const [now, setNow] = useState<{ rosary: string; hour: string; easter: boolean } | null>(null);
  useEffect(() => {
    const [y, m, d] = localDateISO().split("-").map(Number);
    const kept = unfinishedRosary();
    const hour = HOURS.find((h) => h.name === currentHourName());
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow({
      rosary: kept ? `Carry on at ${kept.at}` : `${WEEKDAY_SET[new Date().getDay()]} today`,
      hour: hour ? `${hour.en} now` : "",
      easter: reginaCaeliDay(new Date(Date.UTC(y, m - 1, d))),
    });
  }, []);

  const groups: [string, Line[]][] = [
    ["Every day", [
      ["The Rosary", now?.rosary ?? "Five mysteries, or one decade", "/rosary"],
      ["The Hours", now?.hour || "Morning, midday, evening and night", "/hours"],
      now?.easter
        ? ["The Regina Caeli", "Noon, in place of the Angelus", "/devotions#regina"]
        : ["The Angelus", "Morning, noon, evening", "/devotions#angelus"],
    ]],
    ["Chaplets", [
      ["Divine Mercy", "At 3 PM", "/divine-mercy"],
      ["The Holy Face", "In reparation", "/holy-face"],
    ]],
    ["For help and protection", [
      ["Prayer to St. Michael", "Defend us in battle", "/devotions#michael"],
      ["The Memorare", "To Our Lady", "/devotions#memorare"],
      ["Auxilium Christianorum", "Daily", "/auxilium"],
    ]],
    ["More", [
      ["Prepare for Confession", "Examination", "/confession"],
      ["My playlist", "Your own order", "/playlist"],
      ["The Practice of the Love of Jesus Christ", "St. Alphonsus", "/practice-love"],
    ]],
  ];

  return (
    <div className="gut" style={{ padding: "18px 22px 28px", display: "flex", flexDirection: "column", gap: 18, maxWidth: 640, margin: "0 auto" }}>
      {groups.map(([title, lines]) => (
        <section key={title}>
          <div className="hr"><h2 className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>{title}</h2></div>
          {lines.map(([name, detail, href]) => (
            <Row key={href} href={href} name={<span style={NAME}>{name}</span>} detail={<span style={{ fontSize: 16.5 }}>{detail}</span>} />
          ))}
        </section>
      ))}
    </div>
  );
}
