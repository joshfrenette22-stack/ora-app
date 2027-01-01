"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { User } from "@supabase/supabase-js";
import { stopCarrying } from "@/lib/carry";
import { sendWaitingPrayers } from "@/lib/prayers";
import { supabase } from "@/lib/supabase";
import { cacheName, getCachedName } from "@/lib/user";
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

const PROVIDERS = { google: "Google", apple: "Apple" } as const;
type Provider = keyof typeof PROVIDERS;

// Supabase advertises enabled providers publicly. Don't send someone to a
// provider that isn't configured, or block the rest of Settings while offline.
async function availableProviders(): Promise<Provider[]> {
  const response = await fetch(new URL("/auth/v1/settings", process.env.NEXT_PUBLIC_SUPABASE_URL!), {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
    cache: "no-store",
  });
  if (!response.ok) return [];
  const { external } = await response.json();
  return (Object.keys(PROVIDERS) as Provider[]).filter((key) => external?.[key] === true);
}

function Account({ refreshName }: { refreshName: () => void }) {
  const [enabled, setEnabled] = useState<Provider[]>([]);
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [existing, setExisting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    let active = true;
    const check = () => { void availableProviders().then((list) => { if (active) setEnabled(list); }).catch(() => {}); };
    check();
    window.addEventListener("online", check);
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user ?? null);
    });
    // The browser client exchanges the one-use PKCE code on initialization.
    void supabase.auth.initialize().then(({ error }) => {
      if (!active || !error) return;
      const details = "details" in error ? error.details : null;
      const taken = details && typeof details === "object" && "code" in details && details.code === "identity_already_exists";
      setExisting(Boolean(taken));
      setMessage(taken ? "That account already exists. Sign in below." : "Sign-in did not finish. Please try again.");
      window.history.replaceState(window.history.state, "", "/settings/you");
    });
    return () => {
      active = false;
      window.removeEventListener("online", check);
      data.subscription.unsubscribe();
    };
  }, []);

  const accountId = user && !user.is_anonymous ? user.id : null;
  useEffect(() => {
    if (!accountId) return;
    let active = true;
    const before = getCachedName();
    void supabase.from("profiles").select("display_name").eq("id", accountId).maybeSingle()
      .then(({ data, error }) => {
        if (!active || error || before !== getCachedName()) return;
        const name = data?.display_name ?? null;
        if (name === before) return;
        cacheName(name);
        refreshName();
      });
    return () => { active = false; };
  }, [accountId, refreshName]);

  async function synced() {
    if (await sendWaitingPrayers()) return true;
    setBusy(false);
    setMessage("Some prayers are waiting for a signal. Please try again in a moment.");
    return false;
  }

  async function enter(provider: Provider) {
    setBusy(true);
    setMessage("");
    try {
      if (!await synced()) return;
      const { data, error } = await supabase.auth.getSession();
      if (error || !navigator.onLine) throw new Error("offline");
      const options = { redirectTo: new URL("/settings/you", window.location.origin).href };
      // New accounts keep the guest's UUID, profile and prayer count.
      const result = data.session?.user.is_anonymous && !existing
        ? await supabase.auth.linkIdentity({ provider, options })
        : await supabase.auth.signInWithOAuth({ provider, options });
      if (result.error || !result.data.url) throw new Error("sign-in");
    } catch {
      setBusy(false);
      setMessage(navigator.onLine ? "Sign-in did not finish. Please try again." : "That needs a signal. Try again in a moment.");
    }
  }

  async function leave() {
    setBusy(true);
    try {
      if (!await synced()) return;
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      await stopCarrying(false);
      cacheName(null);
      refreshName();
      setExisting(false);
      setMessage("Signed out on this phone.");
    } catch {
      setMessage("Could not sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (user === undefined || (!accountId && !enabled.length && !message)) return null;
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="hr"><h2 className="caps" style={HEAD}>Your account</h2></div>
      {accountId ? (
        <>
          <p className="soft">Signed in{user?.email ? ` as ${user.email}` : ""}. Signing out disconnects this phone from your code. Your streak, playlist and Confession marks stay on this phone.</p>
          <button type="button" className="btn btn2" onClick={leave} disabled={busy}>Sign out</button>
        </>
      ) : (
        <>
          {user?.is_anonymous ? (
            <>
              <p className="soft">{existing ? "Guest prayers won’t move to an existing account. Your marks, streak and playlist stay on this phone." : "Create an account to keep your name and prayer count."}</p>
              <button type="button" className="row" disabled={busy} onClick={() => { setExisting(!existing); setMessage(""); }}>
                {existing ? "Create a new account instead" : "I already have an account"}
              </button>
            </>
          ) : <p className="soft">Sign in or create an account. You can also keep praying without one.</p>}
          {enabled.map((provider) => (
            <button key={provider} type="button" className="btn btn2" disabled={busy} onClick={() => enter(provider)}>
              Continue with {PROVIDERS[provider]}
            </button>
          ))}
        </>
      )}
      {message && <p role="status" className="rub">{message}</p>}
    </section>
  );
}

/** Your streak, other phone and data (design/boards/YourPrayer.html). */
export default function YouPage() {
  const [nameVersion, setNameVersion] = useState(0);
  const refreshName = useCallback(() => setNameVersion((v) => v + 1), []);
  const [refreshing, setRefreshing] = useState(false);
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

      <Account refreshName={refreshName} />
      <AnotherPhone />

      <section>
        <div className="hr"><h2 className="caps" style={{ ...HEAD, textAlign: "center" }}>About the book</h2></div>
        <PageRow href="/settings/privacy" name="Privacy" detail="What is kept, and where" />
        <PageRow href="/settings/about" name="About and sources" detail="The texts" />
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
