"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Divider, Plate, Tick } from "@/components/Missal";
import { EXAMINATION, ACT_OF_CONTRITION } from "@/data/confession";
import { Page, RuleHead, inWords, useLeaf, useLeafHead } from "../devotions/parts";

const STORE_KEY = "ora-examen";
// Marks are kept only long enough to reach the confessional.
const KEEP_MS = 24 * 60 * 60 * 1000;

// The wording of the steps is the design's (design/boards/Confession.html, Confession2.html).
const BEFORE: [string, string][] = [
  ["Examine your conscience", "Quietly call to mind the sins you have committed since your last confession. Ask the Holy Spirit to help you see yourself truthfully."],
  ["Be truly sorry", "Be sorry for your sins, above all because they offend God, who is all good. Then firmly resolve, with his grace, to sin no more."],
  ["Greet the priest", "Make the Sign of the Cross and say: “Bless me, Father, for I have sinned. It has been [time] since my last confession.”"],
  ["Confess your sins", "Tell your sins simply and honestly. For grave sins, mention the kind and, as far as you can, the number of times."],
];
const WITHIN: [string, string, string | null][] = [
  ["Five", "Confess your sins", "Kneel or sit. Begin: “Bless me, Father, for I have sinned. It has been … since my last confession.” Then say your sins plainly."],
  ["Six", "Listen", "The priest may give counsel, and will give you a penance."],
  ["Seven", "Make your Act of Contrition", null],
  ["Eight", "Receive absolution", "Answer “Amen”, and do your penance soon."],
];

const LINK: CSSProperties = { minHeight: 44, display: "inline-flex", alignItems: "center", alignSelf: "flex-start", textDecoration: "underline", textUnderlineOffset: 3 };

export default function ConfessionPage() {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [loaded, setLoaded] = useState(false);
  // "/confession#steps" is the second leaf: steps five to eight.
  const [leaf, open] = useLeaf();
  useLeafHead(leaf === "steps" ? "Steps five to eight" : undefined);

  useEffect(() => {
    try {
      const { at, marks } = JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Date.now() - at < KEEP_MS) setChecked(marks);
      else localStorage.removeItem(STORE_KEY);
    } catch { /* ignore */ }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      try {
        if (Object.values(checked).some(Boolean)) localStorage.setItem(STORE_KEY, JSON.stringify({ at: Date.now(), marks: checked }));
        else localStorage.removeItem(STORE_KEY);
      } catch { /* ignore */ }
    }
  }, [checked, loaded]);

  const markedCount = Object.values(checked).filter(Boolean).length;

  function toggle(id: string) {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  }
  function clearAll() {
    setChecked({});
  }

  if (leaf === null) return null;

  if (leaf === "steps") {
    return (
      <Page>
        <figure style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
          <Plate name="prodigal" width={170} height={250} alt="Engraving of the father embracing the prodigal son" />
          <figcaption className="rub" style={{ fontSize: 17, textAlign: "center" }}>The father ran to meet him. Luke 15</figcaption>
        </figure>

        <section>
          <RuleHead>In the confessional</RuleHead>
          <ol style={{ listStyle: "none", margin: "8px 0 0", padding: 0, borderBottom: "1px solid var(--edge)" }}>
            {WITHIN.map(([n, title, text]) => (
              <li key={n} style={{ display: "grid", gridTemplateColumns: "62px 1fr", padding: "10px 0", borderTop: "1px solid var(--edge)" }}>
                <span className="sc red" style={{ fontSize: 19, fontWeight: 600 }}>{n}</span>
                <span>
                  <span style={{ fontSize: 21, fontWeight: 500 }}>{title}</span>
                  {text && <span className="soft" style={{ display: "block", fontSize: 18, lineHeight: 1.35 }}>{text}</span>}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="box">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h2 className="h2" style={{ textAlign: "center" }}>Act of Contrition</h2>
            <p className="drop" style={{ fontSize: 21 }}>{ACT_OF_CONTRITION}</p>
          </div>
        </section>

        <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <RuleHead>When you are done</RuleHead>
          <p>Your marks are only on this phone. Clear them once you have been to Confession.</p>
          {markedCount > 0 && (
            <button className="btn btn2" onClick={clearAll} style={{ color: "var(--red)", borderColor: "var(--red)" }}>
              {markedCount === 1 ? "Clear my mark" : `Clear my ${inWords(markedCount)} marks`}
            </button>
          )}
          <a className="rub" href="#" style={LINK} onClick={(e) => { e.preventDefault(); open(""); }}>Steps one to four</a>
        </section>
      </Page>
    );
  }

  return (
    <Page>
      <header style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 10 }}>
        <h1 className="h1" style={{ fontSize: 34 }}>Preparing for Confession</h1>
        <p style={{ fontStyle: "italic" }}>
          “If we confess our sins, he is faithful and just to forgive us our sins, and to cleanse us from all iniquity.”{" "}
          <span className="sc red" style={{ fontStyle: "normal" }}>1 John 1:9</span>
        </p>
      </header>
      <Divider />

      <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 className="caps red" style={{ margin: 0, fontSize: 14 }}>How to make a good confession</h2>
        <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 14 }}>
          {BEFORE.map(([title, text], i) => (
            <li key={title} style={{ display: "grid", gridTemplateColumns: "34px 1fr", gap: 4 }}>
              <span className="red" aria-hidden="true" style={{ fontFamily: "var(--font-initial)", fontSize: 26, lineHeight: 1.05 }}>{i + 1}</span>
              <div>
                <h3 className="sc" style={{ margin: 0, fontSize: 21, fontWeight: 700, lineHeight: 1.2 }}>{title}</h3>
                <p style={{ marginTop: 2 }}>{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <a className="rub" href="#steps" style={LINK} onClick={(e) => { e.preventDefault(); open("steps"); }}>Steps five to eight</a>
      </section>

      <section className="box">
        <div>
          <h2 className="h2" style={{ textAlign: "center" }}>An Examination</h2>
          <p className="rub" style={{ textAlign: "center", fontSize: 17, margin: "2px 0 6px" }}>What you mark stays on this phone.</p>
          {EXAMINATION.map((sec) => (
            <div key={sec.id} role="group" aria-label={sec.commandment}>
              <div style={{ borderTop: "1px solid var(--ink)", padding: "12px 0 8px" }}>
                <h3 className="caps red" style={{ margin: 0 }}>{sec.commandment}</h3>
                <p style={{ fontStyle: "italic", fontSize: 18, lineHeight: 1.3 }}>{sec.summary}</p>
              </div>
              {sec.questions.map((q, i) => {
                const id = `${sec.id}-${i}`;
                const on = !!checked[id];
                return (
                  <button
                    key={id}
                    onClick={() => toggle(id)}
                    aria-pressed={on}
                    style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 48, width: "100%", padding: "8px 0", textAlign: "left", background: "none", border: 0, borderTop: "1px solid var(--edge)", font: "inherit" }}
                  >
                    <Tick on={on} />
                    <span>{q}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      {markedCount > 0 && (
        <button className="btn btn2" onClick={clearAll} style={{ color: "var(--red)", borderColor: "var(--red)" }}>
          {markedCount === 1 ? "Clear my mark" : `Clear my ${inWords(markedCount)} marks`}
        </button>
      )}
    </Page>
  );
}
