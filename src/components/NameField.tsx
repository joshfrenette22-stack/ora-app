"use client";

import { useEffect, useState } from "react";
import { getCachedName, setUserName } from "@/lib/user";

/** The name Prayer Warrior greets you by. Nobody has to give one. */
export function NameField({ id = "pw-name", hint = true }: { id?: string; hint?: boolean }) {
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
    setNote(name.trim() ? "Saved" : "Prayer Warrior won’t use a name");
  }

  const words = note || (hint ? "Only used to greet you. You can leave it empty." : "");
  return (
    <form onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <label htmlFor={id} style={{ fontSize: 20, fontWeight: 500 }}>Your first name</label>
      <div style={{ display: "flex", gap: 10 }}>
        <input id={id} className="set-field" type="text" value={name} maxLength={40} autoComplete="given-name"
          onChange={(e) => { setName(e.target.value); setNote(""); }} />
        <button type="submit" className="btn btn2" style={{ minHeight: 48 }}>Save</button>
      </div>
      <p role="status" className="soft" style={{ fontStyle: "italic", fontSize: 16.5, minHeight: words ? undefined : 0 }}>{words}</p>
    </form>
  );
}
