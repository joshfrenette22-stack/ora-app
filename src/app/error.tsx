"use client";

import Link from "next/link";
import { Divider, Pattee } from "@/components/Missal";

/** A page that broke while opening, set like the day that couldn't be loaded
 *  (design/boards/LoadFail.html). */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="gut" style={{ padding: "18px 22px 28px", display: "flex", flexDirection: "column", gap: 18, maxWidth: 560, margin: "0 auto" }}>
      <section role="alert" style={{ display: "flex", flexDirection: "column", gap: 10, textAlign: "center", padding: "14px 0" }}>
        <span className="red" style={{ alignSelf: "center" }}><Pattee size={22} /></span>
        <div className="caps red">Something went wrong</div>
        <h1 className="h1">An unexpected error occurred</h1>
        <p>Please try again. If the problem persists, return to Today.</p>
      </section>
      <Divider />
      <button type="button" className="btn" onClick={reset}>Try again</button>
      <Link className="btn btn2" href="/">Return to Today</Link>
    </div>
  );
}
