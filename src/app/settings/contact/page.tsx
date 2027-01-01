"use client";

import { useState } from "react";
import "../settings.css";

const ABOUT = ["A wrong or missing text", "Something is broken", "An idea"];
const LABEL: React.CSSProperties = { fontSize: 20, fontWeight: 500 };

/** Write to us (design/boards/Contact.html). Keep the draft until the server saves it. */
export default function ContactPage() {
  const [about, setAbout] = useState(ABOUT[0]);
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [said, setSaid] = useState("");
  const [sending, setSending] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    if (!note.trim()) { setSaid("Write your note first."); return; }
    const reply = email.trim() ? `\n\nReply to: ${email.trim()}` : "";
    const message = `${about}\n\n${note.trim()}${reply}`;
    const over = Array.from(message).length - 4000;
    if (over > 0) {
      setSaid(`Shorten your note by ${over} ${over === 1 ? "character" : "characters"}.`);
      return;
    }
    setSending(true);
    setSaid("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: message }),
      });
      if (response.status === 429) {
        setSaid("Five notes have been sent from this network today. Try again tomorrow.");
      } else if (!response.ok) {
        setSaid("Your note was not sent. Please try again later.");
      } else {
        setNote("");
        setEmail("");
        setSaid("Your note was sent.");
      }
    } catch {
      setSaid("That needs a signal. Try again in a moment.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="gut set-page" onSubmit={send}>
      <p>Report a wrong reading, a misprint or a fault. We will put it right.</p>

      <section>
        <div className="hr"><h2 className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>What is it about</h2></div>
        <div role="radiogroup" aria-label="What is it about" style={{ marginTop: 8, borderBottom: "1px solid var(--edge)" }}>
          {ABOUT.map((a) => (
            <button key={a} type="button" role="radio" aria-checked={about === a} className="set-pick" disabled={sending} onClick={() => { setAbout(a); setSaid(""); }} style={{ width: "100%", borderTop: "1px solid var(--edge)" }}>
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
        <textarea id="pw-note" className="set-area" rows={5} disabled={sending} value={note} onChange={(e) => { setNote(e.target.value); setSaid(""); }} />
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <label htmlFor="pw-reply" style={LABEL}>Your email, if you want a reply</label>
        <input id="pw-reply" className="set-field" type="email" autoComplete="email" disabled={sending} value={email} onChange={(e) => { setEmail(e.target.value); setSaid(""); }} style={{ flex: "none" }} />
      </section>

      <button type="submit" className="btn" disabled={sending}>{sending ? "Sending…" : "Send"}</button>
      {said && <p role="alert" className="rub" style={{ fontSize: 17 }}>{said}</p>}
    </form>
  );
}
