import Link from "next/link";
import { Plate } from "@/components/Missal";
import { ENGRAVINGS_CREDIT, VERSION } from "../blanks";
import "../settings.css";

const SOURCES: [string, string][] = [
  ["Scripture", "Douay–Rheims, 1899"],
  ["Which readings", "Lectionary for Mass"],
  ["The calendar", "General Roman, United States"],
  ["Hymns", "Edward Caswall, 1849"],
  ["Prayers", "Prayer books of 1880 to 1908"],
  ["Second readings", "Translations of 1844 to 1921"],
  ["St. Alphonsus", "Benziger, 1887"],
  ["Lives of the saints", "Written for this app"],
];
const DETAIL: React.CSSProperties = { fontStyle: "italic", fontSize: 16.5, textAlign: "right" };
const HEAD: React.CSSProperties = { margin: 0, fontSize: 14, textAlign: "center" };

/** About and sources (design/boards/About.html). */
export default function AboutPage() {
  const foot = [VERSION && `Version ${VERSION}`, ENGRAVINGS_CREDIT && `Engravings: ${ENGRAVINGS_CREDIT}`].filter(Boolean).join(" · ");
  return (
    <div className="gut set-page">
      <figure style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <Plate name="lectern" width={170} height={170} alt="Engraving of an open book on a lectern before the rising sun" />
        <figcaption className="rub" style={{ fontSize: 17, textAlign: "center" }}>The old school app for Catholic prayers and devotions</figcaption>
      </figure>
      <h1 className="h1" style={{ textAlign: "center", fontSize: 30, textTransform: "uppercase", letterSpacing: ".16em" }}>Prayer Warrior</h1>

      <section>
        <div className="hr"><h2 className="caps" style={HEAD}>Where the texts come from</h2></div>
        {SOURCES.map(([name, from]) => (
          <div key={name} className="row">
            <span style={{ fontSize: 19, fontWeight: 500, maxWidth: 230, lineHeight: 1.2 }}>{name}</span>
            <span className="lead" aria-hidden="true" />
            <span className="soft" style={DETAIL}>{from}</span>
          </div>
        ))}
      </section>

      <p>Every text here is in the public domain or was written for this app. The official English book of the Hours is under copyright, and none of it is used.</p>

      <section>
        <div className="hr"><h2 className="caps" style={HEAD}>More</h2></div>
        {([["/settings/privacy", "Privacy", "What is kept"], ["/settings/credits", "Credits", "Pictures, sound, software"], ["/settings/contact", "Write to us", "A wrong text, an idea"]] as const).map(([href, name, detail]) => (
          <Link key={href} className="row" href={href}>
            <span style={{ fontSize: 21, fontWeight: 500, maxWidth: 230, lineHeight: 1.2 }}>{name}</span>
            <span className="lead" aria-hidden="true" />
            <span className="soft" style={DETAIL}>{detail}</span>
          </Link>
        ))}
      </section>

      {foot && <p className="soft" style={{ fontStyle: "italic", fontSize: 16.5, textAlign: "center" }}>{foot}</p>}
    </div>
  );
}
