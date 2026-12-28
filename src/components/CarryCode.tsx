"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { carryReady, carryState, joinCode, makeCode, noCarry, onCarryChange, stopCarrying } from "@/lib/carry";
import { showCode } from "@/lib/carried";

const TITLE: React.CSSProperties = { fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 17, lineHeight: 1.35, color: "var(--ink)" };
const NOTE: React.CSSProperties = { margin: 0, fontFamily: "var(--font-body)", fontSize: 14, lineHeight: 1.5, color: "var(--ink-500)" };
const BUTTON: React.CSSProperties = { minHeight: 48, padding: "10px 20px", borderRadius: 12, border: "none", cursor: "pointer", background: "var(--ink)", color: "var(--bone)", fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 16 };
const QUIET: React.CSSProperties = { ...BUTTON, border: "1px solid var(--stone-300)", background: "var(--bone)", color: "var(--ink)" };
const ROW: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: 10 };

const NO_SIGNAL = "That needs a signal. Nothing has changed; try again in a moment.";
const WAIT = "Too many tries for now. Try again in an hour.";

const prayers = (n: number) => `${n} ${n === 1 ? "prayer" : "prayers"}`;

/** Put the streak and playlist on another phone with a code typed once. */
export function CarryCode() {
  const { code, at, behind, ended } = useSyncExternalStore(onCarryChange, carryState, noCarry);
  const [ready, setReady] = useState(false);
  const [typing, setTyping] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { void carryReady().then(setReady); }, []);
  useEffect(() => { if (typing) input.current?.focus(); }, [typing]);

  // Not offered before the server can do it; still here to say what just happened.
  if (!ready && !code && !note) return null;

  async function act(work: () => Promise<string>) {
    setBusy(true);
    setNote("One moment…");
    setNote(await work());
    setBusy(false);
  }

  const make = () => act(async () => ({ ok: "", wait: WAIT, later: NO_SIGNAL })[await makeCode()]);

  const join = (e: React.FormEvent) => {
    e.preventDefault();
    void act(async () => {
      const joined = await joinCode(typed);
      if (joined === "typo") return "A code has 12 letters and numbers. Check it against the other phone.";
      if (joined === "unknown") return "No phone has that code. Check it against the other phone.";
      if (joined === "ended") return "That code was turned off. Get a new one on the other phone.";
      if (joined === "wait") return WAIT;
      if (joined === "later") return NO_SIGNAL;
      setTyping(false);
      setTyped("");
      const streak = joined.streak > 1 ? ` Your streak is ${joined.streak} days.` : "";
      const both = joined.here ? ` The playlists are now one: ${prayers(joined.there)} from the other phone, then ${joined.here} from this one.` : "";
      return `Both phones are together, and nothing from either was lost.${streak}${both}`;
    });
  };

  const stop = (everywhere: boolean) => act(async () => {
    if (await stopCarrying(everywhere) === "later") return NO_SIGNAL;
    setStopping(false);
    return everywhere
      ? "The code is off and the saved copy is deleted. Each phone keeps what it has."
      : "This phone is off the code. It keeps what it has.";
  });

  const copy = () => navigator.clipboard.writeText(showCode(code!)).then(() => setNote("Copied"), () => setNote("Your phone didn’t allow copying. Write the code down instead."));

  return (
    <section aria-label="Another phone" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12, marginTop: 10, padding: "14px 16px", borderRadius: 12, background: "var(--bone-raised)", border: "1px solid var(--stone-200)" }}>
      <div>
        <div style={TITLE}>{code ? "Your code for another phone" : "Your streak and playlist on another phone"}</div>
        <p role="status" style={{ ...NOTE, color: "var(--ink)", fontWeight: 600, marginTop: note ? 6 : 0 }}>{note}</p>
      </div>
      {code ? (
        <>
          <div style={{ ...ROW, alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontWeight: 600, fontSize: 22, letterSpacing: ".04em", color: "var(--ink)", userSelect: "all", WebkitUserSelect: "all" }}>{showCode(code)}</span>
            <button type="button" onClick={copy} style={QUIET}>Copy</button>
          </div>
          <p style={NOTE}>On the other phone, open Ora&rsquo;s Settings, tap &ldquo;I have a code&rdquo; and type it once. Write it down too: Ora can&rsquo;t look it up for you.</p>
          <p style={NOTE}>Keep it to yourself. Anyone with the code can see and change your streak and playlist. Confession marks never leave your phone.</p>
          <p style={NOTE}>
            {behind || !at
              ? "This phone hasn’t caught up yet. It will when there’s a signal."
              : `Caught up ${new Date(at).toLocaleString("en-US", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })}.`}
          </p>
          {stopping ? (
            <div style={{ display: "grid", gap: 10 }}>
              <button type="button" disabled={busy} onClick={() => stop(false)} style={QUIET}>Take only this phone off</button>
              <button type="button" disabled={busy} onClick={() => stop(true)} style={QUIET}>Turn the code off for every phone</button>
              <button type="button" disabled={busy} onClick={() => setStopping(false)} style={BUTTON}>Keep using it</button>
            </div>
          ) : (
            <button type="button" onClick={() => { setStopping(true); setNote(""); }} style={{ ...QUIET, justifySelf: "start" }}>Stop using this code</button>
          )}
        </>
      ) : (
        <>
          <p style={NOTE}>
            {ended && !note
              ? "The code this phone was using was turned off. Your streak and playlist are still here."
              : "Get a code here and type it once on the other phone. Both then stay the same. There’s no account."}
          </p>
          {typing ? (
            <form onSubmit={join} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
              <label htmlFor="ora-code" style={NOTE}>The code from your other phone</label>
              <input ref={input} id="ora-code" value={typed} onChange={(e) => { setTyped(e.target.value.toUpperCase()); setNote(""); }} placeholder="XXXX-XXXX-XXXX" maxLength={20}
                autoComplete="off" autoCorrect="off" autoCapitalize="characters" spellCheck={false}
                style={{ minWidth: 0, minHeight: 52, padding: "0 14px", borderRadius: 12, border: "1px solid var(--stone-300)", background: "var(--bone)", color: "var(--ink)", fontFamily: "ui-monospace, Menlo, monospace", fontSize: 20, letterSpacing: ".04em" }} />
              <div style={ROW}>
                <button type="submit" disabled={busy || !typed.trim()} style={{ ...BUTTON, opacity: busy || !typed.trim() ? 0.6 : 1 }}>Use this code</button>
                <button type="button" onClick={() => { setTyping(false); setNote(""); }} style={QUIET}>Cancel</button>
              </div>
            </form>
          ) : (
            <div style={ROW}>
              <button type="button" disabled={busy} onClick={make} style={BUTTON}>Get a code</button>
              <button type="button" disabled={busy} onClick={() => { setTyping(true); setNote(""); }} style={QUIET}>I have a code</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
