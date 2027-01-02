"use client";

// Signing in and creating an account (the sign-in boards): the door, a guest keeping what
// they have prayed, coming back to an account, the wait on the way back from Apple or
// Google, the account once signed in, and what to say when sign-in does not finish.

import { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { Pattee } from "@/components/Missal";
import { stopCarrying } from "@/lib/carry";
import { getTotals, onJourneyChange } from "@/lib/journey";
import { PLATES, type PlateKey } from "@/lib/plates";
import { sendWaitingPrayers } from "@/lib/prayers";
import { supabase } from "@/lib/supabase";
import { cacheName, getCachedName } from "@/lib/user";
import { TERMS_VERSION } from "@/app/settings/blanks";

const PROVIDERS = { apple: "Apple", google: "Google" } as const;
type Provider = keyof typeof PROVIDERS;
type Trouble = "exists" | "failed" | "signal" | "waiting" | "signout" | "wrong" | "taken" | "weak" | "mail";
type Way = Provider | "email";

const TERMS_KEY = "pw-terms";
const accepted = () => ({ terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() });

/** Apple or Google has sent the phone back with an answer in the address. */
export const cameBack = () => typeof window !== "undefined" && /[?&#](code|error)=/.test(window.location.search + window.location.hash);

// Supabase advertises enabled providers publicly. Don't send someone to a
// provider that isn't configured, or block the rest of Settings while offline.
async function availableProviders(): Promise<Way[]> {
  const response = await fetch(new URL("/auth/v1/settings", process.env.NEXT_PUBLIC_SUPABASE_URL!), {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
    cache: "no-store",
  });
  if (!response.ok) return [];
  const { external } = await response.json();
  return ([...Object.keys(PROVIDERS), "email"] as Way[]).filter((key) => external?.[key] === true);
}

/** Who is signed in on this phone, and the ways in and out. */
export function useAccount(onName?: () => void) {
  const [enabled, setEnabled] = useState<Way[]>([]);
  // A letter is on its way to this address: to confirm it, or to choose a new password.
  const [sent, setSent] = useState<{ to: string; why: "confirm" | "reset" } | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [existing, setExisting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [arriving, setArriving] = useState(false);
  const [left, setLeft] = useState(false);
  // A letter's link opened away from where it was asked for, such as the phone app.
  const [elsewhere, setElsewhere] = useState(false);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (cameBack()) setArriving(true);
    const check = () => { void availableProviders().then((list) => { if (active) setEnabled(list); }).catch(() => {}); };
    check();
    window.addEventListener("online", check);
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
    });
    // The browser client exchanges the one-use PKCE code on initialization.
    void supabase.auth.initialize().then(({ error }) => {
      if (!active) return;
      setArriving(false);
      if (!error) {
        // The address is confirmed, but only the place that asked can spend the code.
        if (new URLSearchParams(window.location.search).has("code")) {
          setElsewhere(true);
          window.history.replaceState(window.history.state, "", window.location.pathname);
        }
        return;
      }
      const details = "details" in error ? error.details : null;
      const taken = details && typeof details === "object" && "code" in details && details.code === "identity_already_exists";
      setExisting(Boolean(taken));
      setTrouble(taken ? "exists" : "failed");
      if (cameBack()) window.history.replaceState(window.history.state, "", window.location.pathname);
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
        onName?.();
      });
    return () => { active = false; };
  }, [accountId, onName]);

  // Accepted before leaving for Apple or Google: written to the account once it is there.
  useEffect(() => {
    if (!accountId || user?.user_metadata?.terms_version) return;
    let kept: unknown = null;
    try { kept = JSON.parse(localStorage.getItem(TERMS_KEY) ?? "null"); } catch { /* nothing kept */ }
    if (!kept || typeof kept !== "object") return;
    void supabase.auth.updateUser({ data: kept as Record<string, string> }).then(({ error }) => {
      if (!error) localStorage.removeItem(TERMS_KEY);
    });
  }, [accountId, user]);

  async function synced() {
    // The native edition's own version of this sends nothing and answers nothing.
    const sent: unknown = await sendWaitingPrayers();
    if (sent) return true;
    setBusy(false);
    setTrouble("waiting");
    return false;
  }

  async function enter(provider: Provider) {
    setBusy(true);
    setTrouble(null);
    setLeft(false);
    try {
      if (!existing) localStorage.setItem(TERMS_KEY, JSON.stringify(accepted()));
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
      setTrouble(navigator.onLine ? "failed" : "signal");
    }
  }

  const home = () => new URL("/settings/you", window.location.origin).href;
  const said = (error: { code?: string; message?: string }): Trouble => {
    if (!navigator.onLine) return "signal";
    const code = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
    if (/invalid_credentials|invalid login/.test(code)) return "wrong";
    if (/email_exists|user_already_exists|already registered|already been registered/.test(code)) return "taken";
    if (/weak_password|same_password|password should/.test(code)) return "weak";
    if (/rate_limit|email_address_invalid|email_not_confirmed/.test(code)) return "mail";
    return "failed";
  };

  /** With an email address and a password: a new account, or an account there already. */
  async function withEmail(email: string, password: string) {
    setBusy(true);
    setTrouble(null);
    setLeft(false);
    try {
      if (!await synced()) return;
      const { data } = await supabase.auth.getSession();
      if (existing) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return;
      }
      if (data.session?.user.is_anonymous) {
        // The guest becomes the account: the same number, name and prayer count.
        const { data: made, error } = await supabase.auth.updateUser({ email, password, data: accepted() }, { emailRedirectTo: home() });
        if (error) throw error;
        if (made.user?.is_anonymous !== false) setSent({ to: email, why: "confirm" });
        return;
      }
      const { data: made, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: home(), data: accepted() } });
      if (error) throw error;
      // An address that has an account already comes back with nothing linked to it.
      if (made.user && !made.user.identities?.length) { setTrouble("taken"); return; }
      if (!made.session) setSent({ to: email, why: "confirm" });
    } catch (error) {
      setTrouble(said(error as { code?: string; message?: string }));
    } finally {
      setBusy(false);
    }
  }

  async function forgot(email: string) {
    setBusy(true);
    setTrouble(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: home() });
      if (error) throw error;
      setSent({ to: email, why: "reset" });
    } catch (error) {
      setTrouble(said(error as { code?: string; message?: string }));
    } finally {
      setBusy(false);
    }
  }

  async function newPassword(password: string) {
    setBusy(true);
    setTrouble(null);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setRecovering(false);
    } catch (error) {
      setTrouble(said(error as { code?: string; message?: string }));
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    setBusy(true);
    setTrouble(null);
    try {
      if (!await synced()) return;
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      await stopCarrying(false);
      cacheName(null);
      onName?.();
      setExisting(false);
      setLeft(true);
    } catch {
      setTrouble("signout");
    } finally {
      setBusy(false);
    }
  }

  return {
    ready: user !== undefined, user, accountId, enabled, existing, setExisting, busy, trouble, setTrouble, arriving, left, elsewhere, setElsewhere,
    sent, setSent, recovering, enter, leave, withEmail, forgot, newPassword,
  };
}

const AppleMark = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ marginTop: -3 }}>
    <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
  </svg>
);
const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

const Arch = ({ plate }: { plate: PlateKey }) => (
  <div className="acct-arch">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="eng" src={PLATES[plate].src} alt={PLATES[plate].alt} draggable={false} />
  </div>
);

const Line = ({ name, value }: { name: string; value: string }) => (
  <div className="row" style={{ minHeight: 34, padding: "4px 0 0" }}>
    <span style={{ fontSize: 19 }}>{name}</span>
    <span className="lead" aria-hidden="true" />
    <b style={{ fontSize: 19 }}>{value}</b>
  </div>
);

const SAID: Record<Trouble, [string, string]> = {
  exists: ["That account already exists", "Sign in to it below. Prayers counted as a guest on this phone stay on this phone."],
  failed: ["Sign-in didn’t finish", "Nothing was changed. You can try again, or keep praying as you are."],
  signal: ["That needs a signal", "Nothing was changed. Try again in a moment."],
  waiting: ["Some prayers are still waiting", "They go up when there is a signal. Try again in a moment."],
  signout: ["Could not sign out", "Please try again."],
  wrong: ["That email and password don’t match", "Check both and try again, or choose a new password."],
  taken: ["That email already has an account", "Sign in to it instead. Prayers counted as a guest on this phone stay on this phone."],
  weak: ["Choose another password", "Use at least eight characters, and not the one you had before."],
  mail: ["We couldn’t use that email", "Check the address, or wait a few minutes and try again."],
};

const FIELD: React.CSSProperties = { flex: "none", width: "100%" };
const LABEL: React.CSSProperties = { fontSize: 18, textAlign: "left", display: "flex", flexDirection: "column", gap: 4 };

/** An email address and a password, for a new account or one there already. */
function EmailForm({ fresh, busy, ok, onSend, onForgot }: {
  fresh: boolean; busy: boolean; ok: boolean; onSend: (email: string, password: string) => void; onForgot: (email: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [hint, setHint] = useState("");
  const good = /^\S+@\S+\.\S+$/.test(email.trim());
  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!good) return setHint("Write your email address.");
    if (fresh && password.length < 8) return setHint("Use at least eight characters for the password.");
    if (!password) return setHint("Write your password.");
    if (fresh && !ok) return setHint("Check the box above to accept the terms.");
    setHint("");
    onSend(email.trim(), password);
  }
  return (
    <form className="acct-form" onSubmit={send} noValidate>
      <label style={LABEL}>Email
        <input className="set-field" style={FIELD} type="email" name="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false}
          value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label style={LABEL}>Password
        <span style={{ display: "flex", gap: 8 }}>
          <input className="set-field" type={shown ? "text" : "password"} name="password" autoComplete={fresh ? "new-password" : "current-password"}
            value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" className="btn btn2" aria-pressed={shown} onClick={() => setShown(!shown)} style={{ minHeight: 48, fontSize: 13, padding: "0 12px", width: "auto" }}>{shown ? "Hide" : "Show"}</button>
        </span>
      </label>
      {fresh && <p className="soft" style={{ fontStyle: "italic", fontSize: 16, textAlign: "left" }}>At least eight characters.</p>}
      {hint && <p className="rub" role="alert" style={{ textAlign: "left" }}>{hint}</p>}
      <button type="submit" className="btn" disabled={busy}>{fresh ? "Create my account" : "Sign in"}</button>
      {!fresh && (
        <button type="button" className="acct-out" disabled={busy}
          onClick={() => (good ? onForgot(email.trim()) : setHint("Write your email address first, then tap this again."))}>I forgot my password</button>
      )}
    </form>
  );
}

/** The whole of signing in, on one page. */
export function AccountFlow({ onName }: { onName?: () => void }) {
  const a = useAccount(onName);
  // Kept on the phone, so read once the page is there.
  const [mine, setMine] = useState<{ days: number; best: number; name: string | null } | null>(null);
  useEffect(() => {
    const read = () => { const t = getTotals(); setMine({ days: t.daysPrayed, best: t.bestStreak, name: getCachedName() }); };
    read();
    return onJourneyChange(read);
  }, [a.accountId]);

  // Creating an account needs the terms accepted first; signing in to one does not.
  const [ok, setOk] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [byEmail, setByEmail] = useState(false);
  // The phone app sends someone who forgot their password straight to "Sign in".
  const { setExisting } = a;
  useEffect(() => {
    if (window.location.hash !== "#signin") return;
    setExisting(true);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setByEmail(true);
  }, [setExisting]);
  const fresh = !a.existing;
  const others = a.enabled.filter((p): p is Provider => p !== "email");
  const hasEmail = a.enabled.includes("email");
  const go = (p: Provider) => { if (fresh && !ok) { setNudge(true); return; } void a.enter(p); };
  const link: React.CSSProperties = { textDecoration: "underline", textUnderlineOffset: 3 };
  const buttons = a.enabled.length ? (
    <div className="acct-buttons">
      {fresh && (
        <>
          <label className="acct-terms">
            <input type="checkbox" checked={ok} onChange={(e) => { setOk(e.target.checked); setNudge(false); }} />
            <span>I accept the <Link href="/settings/terms" style={link}>Terms</Link> and the <Link href="/settings/privacy" style={link}>Privacy Policy</Link>.</span>
          </label>
          {nudge && <p className="rub" role="alert" style={{ textAlign: "left" }}>Check the box to accept the terms first.</p>}
        </>
      )}
      {others.map((p) => (
        <button key={p} type="button" className={`btn btn2 acct-btn${p === "apple" ? " acct-apple" : ""}`} disabled={a.busy} onClick={() => go(p)}>
          {p === "apple" ? <AppleMark /> : <GoogleMark />}
          <span>Continue with {PROVIDERS[p]}</span>
        </button>
      ))}
      {hasEmail && (byEmail || !others.length ? (
        <>
          {others.length > 0 && <div className="hr"><span className="caps" style={{ fontSize: 13 }}>or with email</span></div>}
          <EmailForm key={String(fresh)} fresh={fresh} busy={a.busy} ok={ok} onSend={a.withEmail} onForgot={a.forgot} />
        </>
      ) : (
        <button type="button" className="btn btn2 acct-btn" disabled={a.busy} onClick={() => setByEmail(true)}>
          <span>{fresh ? "Sign up with email" : "Sign in with email"}</span>
        </button>
      ))}
    </div>
  ) : (
    <p className="rub" role="status">Sign-in needs a signal. Try again in a moment.</p>
  );
  const out = <Link className="acct-out" href="/">Keep praying without an account</Link>;
  const note = (title: string, text: string) => (
    <div className="acct-note" role="status"><b className="sc">{title}</b><p>{text}</p></div>
  );

  // Still finding out who is here, or on the way back from Apple or Google.
  if (!a.ready || a.arriving) {
    return (
      <section className="acct acct-mid" aria-busy="true">
        <span className="ldc"><Pattee size={24} /></span>
        <h1 className="h1">{a.arriving ? "Signing you in" : "Your account"}</h1>
        <p className="rub" role="status">One moment…</p>
        <div className="ldr" style={{ width: "50%", height: 9 }} />
        <div className="ldr" style={{ width: "72%", height: 9, animationDelay: ".15s" }} />
      </section>
    );
  }

  if (a.recovering) {
    return (
      <section className="acct">
        <span className="red"><Pattee size={22} /></span>
        <h1 className="h1">Choose a new password</h1>
        {a.trouble && note(...SAID[a.trouble])}
        <NewPassword busy={a.busy} onSend={a.newPassword} />
      </section>
    );
  }

  if (a.sent) {
    return (
      <section className="acct">
        <span className="red"><Pattee size={22} /></span>
        <h1 className="h1">Check your email</h1>
        <p>We sent a letter to <b style={{ overflowWrap: "anywhere" }}>{a.sent.to}</b>.</p>
        <p className="rub">{a.sent.why === "confirm" ? "Open it on this phone and tap the link to finish your account." : "Open it on this phone and tap the link to choose a new password."}</p>
        <p className="soft" style={{ fontStyle: "italic", fontSize: 17 }}>Nothing there after a few minutes? Look in your junk folder, then try again.</p>
        <button type="button" className="btn btn2" onClick={() => a.setSent(null)}>Use a different email</button>
        {out}
      </section>
    );
  }

  if (a.elsewhere && !a.accountId) {
    return (
      <section className="acct">
        <span className="red"><Pattee size={22} /></span>
        <h1 className="h1">Your email is confirmed</h1>
        <p>Go back to the phone app, or to the browser you started in, and sign in.</p>
        <button type="button" className="btn btn2" onClick={() => { a.setElsewhere(false); a.setExisting(true); setByEmail(true); }}>Sign in here instead</button>
        {out}
      </section>
    );
  }

  if (a.accountId) {
    const by = a.user?.app_metadata?.provider as string | undefined;
    const how = by && by in PROVIDERS ? `Signed in with ${PROVIDERS[by as Provider]}` : by === "email" ? "Signed in with email" : "Signed in";
    return (
      <section className="acct" style={{ alignItems: "stretch", textAlign: "left" }}>
        <div className="hr"><h1 className="caps red" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>Your account</h1></div>
        <div className="box">
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, textAlign: "center" }}>
            <span className="red"><Pattee size={18} /></span>
            {mine?.name && <h2 className="h2" style={{ fontSize: 25 }}>{mine.name}</h2>}
            <p className="soft" style={{ fontStyle: "italic" }}>{how}</p>
            {a.user?.email && <p className="soft" style={{ fontStyle: "italic", overflowWrap: "anywhere" }}>{a.user.email}</p>}
          </div>
        </div>
        {mine && <Line name="Days prayed" value={String(mine.days)} />}
        {a.trouble && note(...SAID[a.trouble])}
        <button type="button" className="btn btn2" onClick={a.leave} disabled={a.busy}>Sign out</button>
        <p className="soft" style={{ fontStyle: "italic", fontSize: 17 }}>Signing out disconnects this phone from your code. Your streak, playlist and Confession marks stay on this phone.</p>
        <Link className="acct-out" href="/settings/delete" style={{ alignSelf: "flex-start" }}>Delete my account</Link>
      </section>
    );
  }

  const inline = a.trouble && ["wrong", "taken", "weak", "mail"].includes(a.trouble) ? note(...SAID[a.trouble]) : null;
  if (a.trouble && !inline) {
    const [title, text] = a.trouble === "exists" ? SAID.failed : SAID[a.trouble];
    return (
      <section className="acct">
        <span className="red"><Pattee size={22} /></span>
        <h1 className="h1">{title}</h1>
        <p>{text}</p>
        {a.trouble === "exists" && note(...SAID.exists)}
        {buttons}
        {out}
      </section>
    );
  }

  const guest = !!a.user?.is_anonymous;
  if (a.existing) {
    return (
      <section className="acct">
        <Arch plate="prodigal" />
        <h1 className="h1">Welcome back</h1>
        <p>Sign in the same way you did before.</p>
        {inline}
        {buttons}
        {note("Before you sign in", "Prayers counted as a guest on this phone stay here. They won’t be added to your account’s count.")}
        <button type="button" className="acct-out" onClick={() => { a.setExisting(false); a.setTrouble(null); }}>Create a new account instead</button>
      </section>
    );
  }

  if (guest && mine && mine.days > 0) {
    return (
      <section className="acct">
        <span className="red"><Pattee size={22} /></span>
        <h1 className="h1">Keep what you have prayed</h1>
        <div className="box" style={{ alignSelf: "stretch" }}>
          <div style={{ textAlign: "left" }}>
            <Line name="Days prayed" value={String(mine.days)} />
            {mine.best > 1 && <Line name="Best run" value={`${mine.best} days`} />}
            {mine.name && <Line name="Name" value={mine.name} />}
          </div>
        </div>
        <p className="rub">Your name and your prayer count stay with your new account.</p>
        {inline}
        {buttons}
        <button type="button" className="acct-out" onClick={() => { a.setExisting(true); a.setTrouble(null); }}>I already have an account</button>
        {out}
      </section>
    );
  }

  return (
    <section className="acct">
      <Arch plate="shepherd" />
      <p className="rub">“I know mine, and mine know me.”</p>
      <h1 className="h1">Create an account or sign in</h1>
      <p>An account keeps your name and your prayer count, on this phone and the next.</p>
      {a.left && <p className="rub" role="status">Signed out on this phone.</p>}
      {inline}
      {buttons}
      <button type="button" className="acct-out" onClick={() => { a.setExisting(true); a.setTrouble(null); }}>I already have an account</button>
      {out}
      <p className="soft" style={{ fontStyle: "italic", fontSize: 16 }}>
        Your sign-in and email are kept with your account.
      </p>
    </section>
  );
}

function NewPassword({ busy, onSend }: { busy: boolean; onSend: (password: string) => void }) {
  const [password, setPassword] = useState("");
  const [hint, setHint] = useState("");
  return (
    <form className="acct-form" noValidate onSubmit={(e) => { e.preventDefault(); if (password.length < 8) return setHint("Use at least eight characters."); setHint(""); onSend(password); }}>
      <label style={LABEL}>New password
        <input className="set-field" style={FIELD} type="password" name="new-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <p className="soft" style={{ fontStyle: "italic", fontSize: 16, textAlign: "left" }}>At least eight characters.</p>
      {hint && <p className="rub" role="alert" style={{ textAlign: "left" }}>{hint}</p>}
      <button type="submit" className="btn" disabled={busy}>Save my password</button>
    </form>
  );
}

/** On the You page: one line that says who is signed in, or offers the way in. */
export function AccountRow({ onName }: { onName?: () => void }) {
  const a = useAccount(onName);
  if (!a.ready || (!a.accountId && !a.enabled.length)) return null;
  return (
    <section>
      <div className="hr"><h2 className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>Your account</h2></div>
      <Link className="row" href="/settings/account">
        <span style={{ fontSize: 21, fontWeight: 500, maxWidth: 230, lineHeight: 1.2 }}>{a.accountId ? "Signed in" : "Sign in"}</span>
        <span className="lead" aria-hidden="true" />
        <span className="soft" style={{ fontStyle: "italic", fontSize: 16.5, textAlign: "right", overflowWrap: "anywhere" }}>{a.accountId ? a.user?.email ?? "Your account" : "Or create an account"}</span>
      </Link>
    </section>
  );
}
