"use client";

import { useState } from "react";
import Link from "next/link";
import { Pattee } from "@/components/Missal";
import { carryState, stopCarrying } from "@/lib/carry";
import { supabase } from "@/lib/supabase";
import "../settings.css";

// Everything of the person's that this phone keeps, by the names the app saves it under.
// Settings (text size, night pages, voice, speed) are not about the person and stay.
const ON_THIS_PHONE = ["ora_user_name", "ora-journey", "ora-playlist", "ora-examen", "ora-prayers-waiting", "ora-rosary"];
const PLACE = /^pw-pos:/;

/** Take the name off the server. There is no route that deletes the row or the count of
 *  prayers, so this does what the app is already allowed to do: blank the name it saved,
 *  then forget the random number on this phone. False when the server could not be reached. */
async function removeName(): Promise<boolean> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return true; // no server to hold a name
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return true; // this phone never sent one
  const { error } = await supabase.from("profiles").upsert({ id: session.user.id, display_name: "" });
  if (error) return false;
  await supabase.auth.updateUser({ data: { display_name: null } }).catch(() => {});
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  return true;
}

function forgetThisPhone() {
  try {
    for (const key of ON_THIS_PHONE) localStorage.removeItem(key);
    for (const key of Object.keys(localStorage)) if (PLACE.test(key)) localStorage.removeItem(key);
  } catch { /* storage may be unavailable */ }
}

/** Delete my data (design/boards/Delete.html). */
export default function DeletePage() {
  const [state, setState] = useState<"ask" | "busy" | "done">("ask");
  const [said, setSaid] = useState("");

  async function deleteEverything() {
    setState("busy");
    setSaid("One moment…");
    try {
      // The server first: if it can't be reached, the phone still has everything to try again with.
      const named = await removeName();
      const coded = named && (!carryState().code || await stopCarrying(true) === "ok");
      if (!named || !coded) throw new Error("later");
    } catch {
      setState("ask");
      setSaid("That needs a signal. Try again in a moment.");
      return;
    }
    forgetThisPhone();
    setSaid("");
    setState("done");
  }

  const mark = <span className="red" aria-hidden="true"><Pattee size={15} /></span>;
  return (
    <div className="gut set-middle fx">
      <div className="box">
        <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "22px 18px" }}>
          <span className="red" aria-hidden="true" style={{ alignSelf: "center" }}><Pattee size={18} /></span>
          {state === "done" ? (
            <>
              <h1 className="h1" role="status" style={{ textAlign: "center" }}>It is deleted.</h1>
              <Link className="btn btn2" href="/">Today</Link>
            </>
          ) : (
            <>
              <h1 className="h1" style={{ textAlign: "center" }}>Delete everything?</h1>
              <p style={{ textAlign: "center" }}>This cannot be undone.</p>
              <div className="vr" style={{ gridTemplateColumns: "24px 1fr", borderTop: "1px solid var(--edge)", borderBottom: "1px solid var(--edge)", padding: "12px 0" }}>
                {/* The board adds "and prayer count": nothing in the app can remove the count yet. */}
                {mark}<span>Your name, from our server</span>
                {mark}<span>Your code, on every phone that uses it</span>
                {mark}<span>Your streak, playlist and Confession marks, on this phone</span>
              </div>
              <button type="button" className="btn" disabled={state === "busy"} onClick={deleteEverything} style={{ width: "100%" }}>Delete everything</button>
              <Link className="btn btn2" href="/settings/you">Keep it</Link>
              {said && <p role={state === "busy" ? "status" : "alert"} className="rub" style={{ fontSize: 17, textAlign: "center" }}>{said}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
