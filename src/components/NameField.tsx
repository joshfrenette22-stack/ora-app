"use client";

import { useEffect, useState } from "react";
import { getCachedName, setUserName } from "@/lib/user";

/** The name Ora greets you by. Nobody has to give one. */
export function NameField() {
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(getCachedName() ?? "");
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setNote("Saving…");
    // The phone keeps the name even when the copy on the server fails.
    await setUserName(name.trim()).catch(() => {});
    setNote(name.trim() ? "Saved" : "Ora won’t use a name");
  }

  return (
    <form onSubmit={save} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, padding: "14px 16px", borderRadius: 12, background: "var(--bone-raised)", border: "1px solid var(--stone-200)", marginBottom: 10 }}>
      <label htmlFor="ora-name" style={{ fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 17, color: "var(--ink)" }}>Your first name</label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <input id="ora-name" value={name} maxLength={40} autoComplete="given-name" onChange={(e) => { setName(e.target.value); setNote(""); }}
          style={{ flex: "1 1 140px", minWidth: 0, minHeight: 48, padding: "0 14px", borderRadius: 12, border: "1px solid var(--stone-300)", background: "var(--bone)", color: "var(--ink)", fontFamily: "var(--font-body)", fontSize: 17 }} />
        <button type="submit" style={{ minHeight: 48, padding: "0 22px", borderRadius: 12, border: "none", cursor: "pointer", background: "var(--ink)", color: "var(--bone)", fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 16 }}>Save</button>
      </div>
      <p role="status" style={{ margin: 0, fontFamily: "var(--font-body)", fontSize: 14, lineHeight: 1.5, color: "var(--ink-500)" }}>{note || "Only used to greet you. You can leave it empty."}</p>
    </form>
  );
}
