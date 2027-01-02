"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { Pattee } from "@/components/Missal";
import { carryState, stopCarrying } from "@/lib/carry";
import { supabase } from "@/lib/supabase";
import "../settings.css";

// Everything of the person's that this phone keeps, by the names the app saves it under.
// Settings (text size, night pages, voice, speed) are not about the person and stay.
const ON_THIS_PHONE = ["ora_user_name", "ora-journey", "ora-playlist", "ora-examen", "ora-prayers-waiting", "ora-rosary", "ora-carry", "pw-bible"];
const PLACE = /^pw-pos:/;
const configured = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const samePerson = (a: User | null, b: User | null) =>
  a?.id === b?.id && Boolean(a?.is_anonymous) === Boolean(b?.is_anonymous);

async function currentSession() {
  if (!configured) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

/** A carry code is shared independently of Auth. End it while this phone still
 *  has the code, so a failed request never strands the server copy. */
async function removeFromServer(confirmed: User | null) {
  const session = await currentSession();
  if (!samePerson(confirmed, session?.user ?? null)) return "changed";
  if (carryState().code) {
    if (await stopCarrying(true) !== "ok") throw new Error("carry");
    if (!samePerson(confirmed, (await currentSession())?.user ?? null)) return "changed";
  }
  if (!session) return "phone";

  // Never substitute a different account's token after confirmation.
  const response = await fetch("/api/account/delete", {
    method: "POST",
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (response.status !== 204) throw new Error("delete");
  // Another tab may have switched accounts while the request was in flight.
  try {
    const current = await currentSession();
    if (current && !samePerson(confirmed, current.user)) return "serverOnly";
    if (current && (await supabase.auth.signOut({ scope: "local" })).error) return "serverOnly";
    if (await currentSession()) return "serverOnly";
  } catch { return "serverOnly"; }
  return session.user.is_anonymous ? "guest" : "account";
}

function forgetThisPhone() {
  try {
    for (const key of ON_THIS_PHONE) localStorage.removeItem(key);
    for (const key of Object.keys(localStorage)) if (PLACE.test(key)) localStorage.removeItem(key);
  } catch { /* storage may be unavailable */ }
}

/** Delete my data (design/boards/Delete.html). */
export default function DeletePage() {
  const [user, setUser] = useState<User | null | undefined>(configured ? undefined : null);
  const [state, setState] = useState<"ask" | "busy" | Awaited<ReturnType<typeof removeFromServer>>>("ask");
  const [said, setSaid] = useState("");

  useEffect(() => {
    if (!configured) return;
    let shown: User | null | undefined;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user ?? null;
      if (shown !== undefined && !samePerson(shown, next)) {
        setState((current) => current === "ask" ? "changed" : current);
      }
      shown = next;
      setUser(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function deleteEverything() {
    if (user === undefined || state !== "ask") return;
    setState("busy");
    try {
      const result = await removeFromServer(user);
      if (result !== "changed" && result !== "serverOnly") forgetThisPhone();
      setState(result);
    } catch {
      setState("ask");
      setSaid("That needs a signal. Try again in a moment.");
    }
  }

  const account = user && !user.is_anonymous;
  const action = account ? "Delete everything" : user ? "Delete guest data" : "Clear app data";
  const mark = <span className="red" aria-hidden="true"><Pattee size={15} /></span>;
  return (
    <div className="gut set-middle fx">
      <div className="box">
        <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "22px 18px" }}>
          <span className="red" aria-hidden="true" style={{ alignSelf: "center" }}><Pattee size={18} /></span>
          {state === "busy" || user === undefined ? (
            <p role="status" className="rub" style={{ fontSize: 17, textAlign: "center" }}>One moment…</p>
          ) : state === "changed" || state === "serverOnly" ? (
            <>
              <p role="alert" style={{ textAlign: "center" }}>
                {state === "changed" ? "Your sign-in changed. Check your account before trying again." : "Your data on our server was deleted, but this phone couldn’t be cleared."}
              </p>
              <Link className="btn btn2" href="/settings/you">Back to You</Link>
            </>
          ) : state !== "ask" ? (
            <>
              <h1 className="h1" role="status" style={{ textAlign: "center" }}>
                {state === "account" ? "It is deleted." : state === "guest" ? "Your guest data is deleted." : "Your app data is cleared on this phone."}
              </h1>
              {state !== "account" && <Link className="btn btn2" href="/settings/account">Sign in to delete an account</Link>}
              <Link className="btn btn2" href="/">Today</Link>
            </>
          ) : (
            <>
              <h1 className="h1" style={{ textAlign: "center" }}>{action}?</h1>
              <p style={{ textAlign: "center" }}>
                {account ? `This also deletes your Prayer Warrior account${user?.email ? ` (${user.email})` : ""}.` : "If you have a Prayer Warrior account, it will stay."} This cannot be undone.
              </p>
              <div className="vr" style={{ gridTemplateColumns: "24px 1fr", borderTop: "1px solid var(--edge)", borderBottom: "1px solid var(--edge)", padding: "12px 0" }}>
                {mark}<span>{user ? "Your name and prayer count" : "Your name and unsent prayers on this phone"}</span>
                {mark}<span>Your code, on every phone that uses it</span>
                {mark}<span>Your streak, playlist and Confession marks, on this phone</span>
              </div>
              <button type="button" className="btn" onClick={deleteEverything} style={{ width: "100%" }}>{action}</button>
              {!account && <Link className="btn btn2" href="/settings/account">Sign in to delete an account</Link>}
              <Link className="btn btn2" href="/settings/you">Keep it</Link>
              {said && <p role="alert" className="rub" style={{ fontSize: 17, textAlign: "center" }}>{said}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
