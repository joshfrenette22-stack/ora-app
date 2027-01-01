"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { carryReady, carryState, joinCode, makeCode, noCarry, onCarryChange, stopCarrying } from "@/lib/carry";
import { showCode } from "@/lib/carried";

const NO_SIGNAL = "That needs a signal. Nothing has changed; try again in a moment.";
const WAIT = "Too many tries for now. Try again in an hour.";
const COLUMN: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 10 };

const prayers = (n: number) => `${n} ${n === 1 ? "prayer" : "prayers"}`;

/** Whether the server can keep codes yet. Until it can, a code isn't offered. */
function useCarryReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => { void carryReady().then(setReady); }, []);
  return ready;
}

/** The box on "Your streak, other phone and data" that leads to the code
 *  (design/boards/YourPrayer.html). */
export function AnotherPhone() {
  const { code, ended } = useSyncExternalStore(onCarryChange, carryState, noCarry);
  const ready = useCarryReady();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  // Not offered before the server can do it; still here to say what just happened.
  if (!ready && !code && !note) return null;

  async function make() {
    setBusy(true);
    setNote("One moment…");
    const made = await makeCode();
    setBusy(false);
    setNote({ ok: "", wait: WAIT, later: NO_SIGNAL }[made]);
    if (made === "ok") router.push("/settings/code");
  }

  return (
    <section className="box" aria-label="Another phone">
      <div style={COLUMN}>
        <h2 className="h2">Another phone</h2>
        {code ? (
          <Link className="btn btn2" href="/settings/code" style={{ width: "100%" }}>Your code for another phone</Link>
        ) : (
          <>
            <p>
              {ended && !note
                ? "The code this phone was using was turned off. Your streak and playlist are still here."
                : "Get a code here and type it once on the other phone. Both then stay the same. There’s no account."}
            </p>
            <button type="button" className="btn" disabled={busy} onClick={make} style={{ width: "100%" }}>Get a code</button>
            <Link className="btn btn2" href="/settings/code" style={{ width: "100%" }}>I have a code</Link>
          </>
        )}
        <p role="status" className="rub" style={{ fontSize: 17 }}>{note}</p>
      </div>
    </section>
  );
}

/** Put the streak and playlist on another phone with a code typed once
 *  (design/boards/Code.html): the code this phone has, or the place to type one. */
export function CarryCode() {
  const { code, at, behind } = useSyncExternalStore(onCarryChange, carryState, noCarry);
  const ready = useCarryReady();
  const router = useRouter();
  const [stopping, setStopping] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [wrong, setWrong] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { input.current?.focus(); }, []);

  async function act(work: () => Promise<string>) {
    setBusy(true);
    setWrong(false);
    setNote("One moment…");
    setNote(await work());
    setBusy(false);
  }

  const join = (e: React.FormEvent) => {
    e.preventDefault();
    void act(async () => {
      const joined = await joinCode(typed);
      if (typeof joined === "string") setWrong(true);
      if (joined === "typo") return "A code has 12 letters and numbers. Check it against the other phone.";
      if (joined === "unknown") return "No phone has that code. Check it against the other phone.";
      if (joined === "ended") return "That code was turned off. Get a new one on the other phone.";
      if (joined === "wait") return WAIT;
      if (joined === "later") return NO_SIGNAL;
      setTyped("");
      const streak = joined.streak > 1 ? ` Your streak is ${joined.streak} days.` : "";
      const both = joined.here ? ` The playlists are now one: ${prayers(joined.there)} from the other phone, then ${joined.here} from this one.` : "";
      return `Both phones are together, and nothing from either was lost.${streak}${both}`;
    });
  };

  const stop = (everywhere: boolean) => act(async () => {
    if (await stopCarrying(everywhere) === "later") { setWrong(true); return NO_SIGNAL; }
    setStopping(false);
    return everywhere
      ? "The code is off and the saved copy is deleted. Each phone keeps what it has."
      : "This phone is off the code. It keeps what it has.";
  });

  const copy = () => navigator.clipboard.writeText(showCode(code!)).then(() => setNote("Copied"), () => setNote("Your phone didn’t allow copying. Write the code down instead."));

  const said = note && <p role={wrong ? "alert" : "status"} className="rub" style={{ fontSize: 17 }}>{note}</p>;

  if (code && stopping) {
    return (
      <section className="box" aria-label="Stopping">
        <div style={COLUMN}>
          <div className="caps red">Stopping</div>
          <p>Each phone keeps what it has.</p>
          <button type="button" className="btn btn2" disabled={busy} onClick={() => stop(false)}>Stop using the code on this phone</button>
          <button type="button" className="btn btn2" disabled={busy} onClick={() => stop(true)} style={{ color: "var(--red)", borderColor: "var(--red)" }}>Turn the code off for every phone</button>
          <button type="button" className="btn" disabled={busy} onClick={() => { setStopping(false); setNote(""); }}>Keep using it</button>
          {said}
        </div>
      </section>
    );
  }

  if (code) {
    const parts = code.match(/.{4}/g)!;
    return (
      <section className="box" aria-label="Your code">
        <div style={COLUMN}>
          <div className="caps red">Your code</div>
          <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 10, fontFamily: "var(--font-initial)", fontSize: 23, color: "var(--red)", letterSpacing: ".04em", borderTop: "1px solid var(--edge)", borderBottom: "1px solid var(--edge)", padding: "12px 0", userSelect: "all", WebkitUserSelect: "all" }}>
            {parts.flatMap((part, i) => [i > 0 && <span key={`dot-${i}`} aria-hidden="true">·</span>, <span key={part + i}>{part}</span>])}
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="btn btn2" onClick={copy} style={{ flex: 1, minHeight: 44, fontSize: 14 }}>Copy</button>
            <span className="soft" style={{ flex: 1.4, fontSize: 16.5, fontStyle: "italic", alignSelf: "center" }}>
              {behind || !at
                ? "This phone hasn’t caught up yet. It will when there’s a signal."
                : `Both phones last matched ${new Date(at).toLocaleString("en-US", { month: "long", day: "numeric" })}, ${new Date(at).toLocaleString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase()}.`}
            </span>
          </div>
          <p style={{ fontSize: 18 }}>On the other phone, open Settings, tap &ldquo;I have a code&rdquo; and type it once. Write it down too: it can&rsquo;t be looked up for you.</p>
          <p className="rub" style={{ fontSize: 17 }}>Keep it to yourself. Anyone with the code can see and change your streak and playlist.</p>
          {said}
          <button type="button" className="tab rub" onClick={() => { setStopping(true); setNote(""); }} style={{ alignSelf: "flex-start", textDecoration: "underline", textUnderlineOffset: 3 }}>Stop using this code</button>
        </div>
      </section>
    );
  }

  return (
    <section className="box" aria-label="Typing a code">
      <div><form onSubmit={join} style={COLUMN}>
        <div className="caps red">Typing a code</div>
        <label htmlFor="pw-code" style={{ fontSize: 20, fontWeight: 500 }}>The code from your other phone</label>
        <input ref={input} id="pw-code" type="text" value={typed} onChange={(e) => { setTyped(e.target.value.toUpperCase()); setNote(""); }} placeholder="XXXX-XXXX-XXXX" maxLength={20}
          autoComplete="off" autoCorrect="off" autoCapitalize="characters" spellCheck={false} className="set-field"
          style={{ flex: "none", height: 52, fontSize: 22, letterSpacing: ".1em", width: "100%" }} />
        <div style={{ display: "flex", gap: 10 }}>
          <button type="submit" className="btn" disabled={busy || !typed.trim() || !ready} style={{ flex: 1.4 }}>Use this code</button>
          <button type="button" className="btn btn2" onClick={() => router.push("/settings/you")} style={{ flex: 1 }}>Cancel</button>
        </div>
        {said}
      </form></div>
    </section>
  );
}
