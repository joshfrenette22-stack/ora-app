"use client";

import { useState } from "react";
import { CONTACT_EMAIL } from "../blanks";
import "../settings.css";

const ABOUT = ["A wrong or missing text", "Something is broken", "An idea"];
const LABEL: React.CSSProperties = { fontSize: 20, fontWeight: 500 };

/** Write to us (design/boards/Contact.html). There is no place on the server to send a
 *  note to yet, so Send hands it to the phone's own mail, once an address is given in
 *  blanks.ts; until then it says the note was not sent. */
export default function ContactPage() {
  const [about, setAbout] = useState(ABOUT[0]);
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [said, setSaid] = useState("");

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) { setSaid("Write your note first."); return; }
    if (!CONTACT_EMAIL) { setSaid("Notes can’t be sent from the app yet. Your note was not sent."); return; }
    const body = email.trim() ? `${note.trim()}\n\nReply to: ${email.trim()}` : note.trim();
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Prayer Warrior: ${about}`)}&body=${encodeURIComponent(body)}`;
  }

  return (
    <form className="gut set-page" onSubmit={send}>
      <p>Report a wrong reading, a misprint or a fault. We will put it right.</p>

      <section>
        <div className="hr"><h2 className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>What is it about</h2></div>
        <div role="radiogroup" aria-label="What is it about" style={{ marginTop: 8, borderBottom: "1px solid var(--edge)" }}>
          {ABOUT.map((a) => (
            <button key={a} type="button" role="radio" aria-checked={about === a} className="set-pick" onClick={() => setAbout(a)} style={{ width: "100%", borderTop: "1px solid var(--edge)" }}>
              <span className="ck" aria-hidden="true" style={{ borderRadius: "50%" }}>
                {about === a && <span style={{ width: 12, height: 12, borderRadius: "50%", background: "var(--red)" }} />}
              </span>
              {a}
            </button>
          ))}
        </div>
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <label htmlFor="pw-note" style={LABEL}>Your note</label>
        <textarea id="pw-note" className="set-area" rows={5} value={note} onChange={(e) => { setNote(e.target.value); setSaid(""); }} />
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <label htmlFor="pw-reply" style={LABEL}>Your email, if you want a reply</label>
        <input id="pw-reply" className="set-field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ flex: "none" }} />
      </section>

      <button type="submit" className="btn">Send</button>
      {said && <p role="alert" className="rub" style={{ fontSize: 17 }}>{said}</p>}
    </form>
  );
}
