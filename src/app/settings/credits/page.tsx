import Link from "next/link";
import { Divider } from "@/components/Missal";
import licenses from "@/data/licenses.json";
import "../settings.css";

const MADE: [string, string][] = [
  ["Engravings", "Made for Prayer Warrior"],
  ["Music", "Made for Prayer Warrior"],
  ["Lives of the saints", "Written for Prayer Warrior"],
  ["The voices", "Google Cloud Text-to-Speech"],
  ["The lettering", "EB Garamond, Uncial Antiqua"],
];
const HEAD: React.CSSProperties = { margin: 0, fontSize: 14, textAlign: "center" };
const DETAIL: React.CSSProperties = { fontStyle: "italic", fontSize: 16.5, textAlign: "right" };

/** Who made what is in the app, with the whole license of each font and piece of software. */
export default function CreditsPage() {
  return (
    <div className="gut set-page">
      <header style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className="h1" style={{ fontSize: 34 }}>Credits</h1>
        <p style={{ fontStyle: "italic" }}>Who made what is in the app.</p>
      </header>
      <Divider />

      <section>
        <div className="hr"><h2 className="caps" style={HEAD}>Pictures and sound</h2></div>
        {MADE.map(([name, from]) => (
          <div key={name} className="row">
            <span style={{ fontSize: 19, fontWeight: 500, maxWidth: 230, lineHeight: 1.2 }}>{name}</span>
            <span className="lead" aria-hidden="true" />
            <span className="soft" style={DETAIL}>{from}</span>
          </div>
        ))}
      </section>

      <section>
        <div className="hr"><h2 className="caps" style={HEAD}>The prayers and readings</h2></div>
        <Link className="row" href="/settings/about">
          <span style={{ fontSize: 21, fontWeight: 500, lineHeight: 1.2 }}>About and sources</span>
          <span className="lead" aria-hidden="true" />
          <span className="soft" style={DETAIL}>Where each text comes from</span>
        </Link>
      </section>

      <section>
        <div className="hr"><h2 className="caps" style={HEAD}>Fonts and software</h2></div>
        <p style={{ margin: "10px 0 4px" }}>Prayer Warrior is built with work that others share freely. Tap a name to read its license.</p>
        {licenses.map(({ name, kind, text }) => (
          <details key={name} className="set-license">
            <summary>
              <span style={{ fontSize: 19, fontWeight: 500, lineHeight: 1.2 }}>{name}</span>
              <span className="soft" style={{ fontStyle: "italic", fontSize: 16.5 }}>{kind}</span>
            </summary>
            <p>{text}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
