"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AccountFlow, AccountRow, cameBack } from "@/components/account/AccountFlow";
import Link from "next/link";
import { AnotherPhone } from "@/components/CarryCode";
import { NameField } from "@/components/NameField";
import { fromISO, localDateISO } from "@/lib/clientDate";
import { getStreak, onJourneyChange } from "@/lib/journey";
import { forgetKept, keptThrough, onKeptChange } from "@/lib/noSignal";
import { HEAD } from "../SettingsBody";
import "../settings.css";

const NAME: React.CSSProperties = { fontSize: 21, fontWeight: 500, maxWidth: 230, lineHeight: 1.2 };
const DETAIL: React.CSSProperties = { fontStyle: "italic", fontSize: 16.5, textAlign: "right" };

function PageRow({ href, name, detail }: { href: string; name: string; detail: string }) {
  return (
    <Link className="row" href={href}>
      <span style={NAME}>{name}</span>
      <span className="lead" aria-hidden="true" />
      <span className="soft" style={DETAIL}>{detail}</span>
    </Link>
  );
}

/** Your streak, other phone and data (design/boards/YourPrayer.html). */
export default function YouPage() {
  const [nameVersion, setNameVersion] = useState(0);
  const refreshName = useCallback(() => setNameVersion((v) => v + 1), []);
  const [refreshing, setRefreshing] = useState(false);
  const [arrived, setArrived] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (cameBack()) setArrived(true); }, []);
  const through = useSyncExternalStore(onKeptChange, keptThrough, () => null);
  // Counted in the browser: the days prayed are kept on the phone.
  const streak = useSyncExternalStore<number | null>(onJourneyChange, getStreak, () => null);

  // Force the freshest deployed build: drop any cached service worker / caches,
  // then reload so the latest version comes down from the server.
  async function refreshApp() {
    setRefreshing(true);
    await forgetKept().catch(() => { /* best effort: reload regardless */ });
    // Navigate to a unique URL so iOS (which caches the installed app's shell
    // and ignores a plain reload) is forced to fetch the latest build.
    window.location.replace(`/?_r=${Date.now()}`);
  }

  // Apple or Google sends the phone back to this page: the sign-in screens take it from there.
  if (arrived) {
    return (
      <div className="gut set-page">
        <AccountFlow onName={refreshName} />
        <button type="button" className="btn btn2" onClick={() => setArrived(false)}>Back to You</button>
      </div>
    );
  }

  return (
    <div className="gut set-page">
      <section style={{ display: "flex", flexDirection: "column" }}>
        <h2 className="caps red" style={{ ...HEAD, marginBottom: 8 }}>You</h2>
        <NameField key={nameVersion} id="pw-name-you" hint={false} />
        <div className="row" style={{ borderTop: "1px solid var(--edge)", marginTop: 8 }}>
          <span style={{ fontSize: 20 }}>Days in a row</span>
          <span className="lead" aria-hidden="true" />
          <span className="sc red" style={{ fontSize: 20, fontWeight: 600 }}>{streak ?? " "}</span>
        </div>
      </section>

      <AccountRow onName={refreshName} />
      <AnotherPhone />

      <section>
        <div className="hr"><h2 className="caps" style={{ ...HEAD, textAlign: "center" }}>About the app</h2></div>
        <PageRow href="/settings/privacy" name="Privacy" detail="What is kept, and where" />
        <PageRow href="/settings/terms" name="Terms" detail="For an account" />
        <PageRow href="/settings/about" name="About and sources" detail="The texts" />
        <PageRow href="/settings/credits" name="Credits" detail="Fonts and software" />
        <PageRow href="/settings/contact" name="Write to us" detail="A wrong text, an idea" />
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="hr"><h2 className="caps" style={{ ...HEAD, textAlign: "center" }}>The app</h2></div>
        <p role="status" className="soft" style={{ fontSize: 17.5 }}>
          {through && through >= localDateISO()
            ? `Every prayer still opens, with the readings and the Hours through ${fromISO(through).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}. Your phone\u2019s own voice reads aloud.`
            : "Leave Prayer Warrior open for a minute with a signal, and it keeps every prayer and the week ahead on your phone."}
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ flex: 1, fontSize: 20 }}>Load the latest version</span>
          <button type="button" className="btn btn2" onClick={refreshApp} disabled={refreshing} style={{ minHeight: 44, fontSize: 14 }}>{refreshing ? "Refreshing…" : "Refresh"}</button>
        </div>
      </section>

      <Link className="btn btn2" href="/settings/delete" style={{ color: "var(--red)", borderColor: "var(--red)" }}>Delete my data</Link>
    </div>
  );
}
