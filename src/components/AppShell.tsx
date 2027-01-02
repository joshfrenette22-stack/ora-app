"use client";
import { Fragment, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Ic, LitMark, Pattee } from "./Missal";
import { PARENT, TITLES, goToLeaf, leafHead, subscribeLeafHead } from "@/lib/pageTitles";
import { useTheme } from "./ThemeProvider";
import { fetchToday } from "@/lib/todayData";
import { MusicUnderVoice } from "./player/Music";
import { FloatingPlayer, MediaSessionManager } from "./PrayerPlayer";
import { SearchOverlay } from "./SearchOverlay";

/** The five places of the app. Everything prayed lives under Pray. */
const NAV = [
  { id: "/", label: "Today", icon: "sun" },
  { id: "/pray", label: "Pray", icon: "cross" },
  { id: "/readings", label: "Readings", icon: "book" },
  { id: "/bible", label: "Bible", icon: "bible" },
  { id: "/calendar", label: "Church year", icon: "cal" },
] as const;

// Shortcuts under Pray, on a computer only: a phone finds them on the Pray page.
const PRAY_LINKS = [
  { id: "/rosary", label: "The Rosary" },
  { id: "/hours", label: "The Hours" },
  { id: "/devotions", label: "Devotions" },
  { id: "/confession", label: "Confession" },
  { id: "/playlist", label: "My playlist" },
];

const navActive = (pathname: string) => (pathname === "/settings" ? "" : PARENT[pathname] ?? pathname);

// Sunday lectionary cycle (A/B/C). The liturgical year is named for the
// calendar year it ends in; it begins on the First Sunday of Advent
// (the fourth Sunday before Christmas).
function lectionaryYear(now: Date): string {
  const y = now.getFullYear();
  const dec25 = new Date(y, 11, 25);
  const dow = dec25.getDay();
  const adventStart = new Date(y, 11, 25 - (dow === 0 ? 7 : dow) - 21);
  const litYear = now >= adventStart ? y + 1 : y;
  return ["C", "A", "B"][litYear % 3];
}

function Sidebar({ active, pathname }: { active: string; pathname: string }) {
  const { night, setNight } = useTheme();
  // Empty until the day is known: a guess would be read as today's.
  const [lit, setLit] = useState<{ label: string; badgeSeason: string } | null>(null);
  // Resolved on the client — the server may render in a different timezone.
  const [dateLabel, setDateLabel] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDateLabel(new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }));
    let alive = true;
    fetchToday()
      .then((d) => { if (alive) setLit(d.liturgical); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  return (
    <div className="pw-sidebar" style={{ width: 256, flexShrink: 0, background: "var(--paper)", display: "flex", flexDirection: "column", padding: "26px 22px", borderRight: "1px solid var(--ink)" }}>
      <div style={{ textAlign: "center", fontSize: 19, fontWeight: 500, letterSpacing: ".2em", textIndent: ".2em", textTransform: "uppercase", lineHeight: 1.2 }}>
        Prayer<br />Warrior
      </div>
      <div className="rule2" style={{ margin: "16px 0 6px" }} />
      <nav aria-label="Main" style={{ display: "flex", flexDirection: "column" }}>
        {NAV.map((n) => {
          const on = active === n.id;
          return (
            <Fragment key={n.id}>
              <Link href={n.id} aria-current={pathname === n.id ? "page" : undefined} className="sc pw-sidelink" data-tour={`nav-${n.icon}`}
                style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 46, fontSize: 19, fontWeight: on ? 600 : 500, color: on ? "var(--red)" : "var(--ink)" }}>
                <Ic name={n.icon} size={20} />
                {n.label}
              </Link>
              {n.id === "/pray" && PRAY_LINKS.map((l) => (
                <Link key={l.id} href={l.id} aria-current={pathname === l.id ? "page" : undefined}
                  style={{ minHeight: 36, display: "flex", alignItems: "center", paddingLeft: 32, fontSize: 17, fontStyle: "italic", color: pathname === l.id ? "var(--red)" : "var(--soft)" }}>
                  {l.label}
                </Link>
              ))}
            </Fragment>
          );
        })}
      </nav>
      <div style={{ marginTop: "auto" }}>
        <div className="hr" style={{ marginBottom: 12 }}><Pattee size={11} /></div>
        <div className="rub" style={{ fontSize: 15.5, display: "flex", alignItems: "center", gap: 8, minHeight: 20 }}>
          {lit && <LitMark colour={lit.badgeSeason} />}
          {lit?.label ?? " "}
        </div>
        <div className="soft" style={{ fontSize: 15, marginTop: 2, minHeight: 20 }}>{dateLabel ?? " "}</div>
        <button onClick={() => setNight(!night)} className="sc"
          style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10, minHeight: 44, border: 0, background: "none", padding: 0, fontSize: 17 }}>
          <Ic name={night ? "sun" : "moon"} size={19} />
          {night ? "Day pages" : "Night pages"}
        </button>
      </div>
    </div>
  );
}

/** The running head, over a double red rule. The five places show the search bar and the
 *  gear, and their name stands under the rule (PlaceName); every other page shows Back, its
 *  name in small capitals, and the two as buttons (the boards "The gear and the search bar"). */
function ContentBar({ title, sub, pathname, onSearch }: { title: string; sub: string | null; pathname: string; onSearch: () => void }) {
  const router = useRouter();
  const leaf = useSyncExternalStore(subscribeLeafHead, leafHead, () => null);
  const parent = PARENT[pathname];
  const inside = !!parent || !!leaf;
  const shownSub = leaf ? leaf.sub : sub;
  const gear = pathname.startsWith("/settings") ? null : (
    <button className="ib" aria-label="Settings" data-tour="settings" onClick={() => router.push("/settings")}><Ic name="gear" size={25} /></button>
  );
  return (
    <header className="pw-contentbar" style={{ padding: "calc(10px + env(safe-area-inset-top, 0px)) 10px 0", background: "var(--paper)" }}>
      {inside ? (
        <div style={{ display: "flex", alignItems: "center", minHeight: 48 }}>
          <button className="ib" aria-label="Back" onClick={() => (!leaf ? router.push(parent) : window.history.length > 1 ? window.history.back() : goToLeaf(""))}><Ic name="back" /></button>
          {/* As wide as the button across from it, so the name stands in the middle. */}
          {gear && <span className="pw-headspace" />}
          <div style={{ flex: 1, textAlign: "center", minWidth: 0 }}>
            <div className="sc" style={{ fontSize: 19, fontWeight: 600, lineHeight: 1.15 }}>{leaf?.title ?? title}</div>
            {shownSub && <div className="rub" style={{ fontSize: 14, lineHeight: 1.1 }}>{shownSub}</div>}
          </div>
          <button className="ib" aria-label="Search" onClick={onSearch}><Ic name="search" /></button>
          {gear}
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 4, minHeight: 48, paddingLeft: 12 }}>
          <button type="button" aria-label="Search the app" onClick={onSearch}
            style={{ flex: 1, minWidth: 0, minHeight: 46, display: "flex", alignItems: "center", gap: 9, border: "1px solid var(--ink)", background: "none", padding: "0 12px", textAlign: "left" }}>
            <span className="red" style={{ display: "grid" }}><Ic name="search" size={19} /></span>
            <span className="soft" style={{ fontStyle: "italic", fontSize: 18, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Search the app</span>
          </button>
          {gear}
        </div>
      )}
      <div className="rule2" style={{ margin: inside ? "6px 12px 0" : "9px 12px 0" }} />
    </header>
  );
}

/** The name of one of the five places, at the head of its page. It scrolls away with it. */
function PlaceName({ title, sub, pathname }: { title: string; sub: string | null; pathname: string }) {
  const leaf = useSyncExternalStore(subscribeLeafHead, leafHead, () => null);
  // What depends on the day is worked out in the browser, so it is right for the
  // person's own time zone. It stays empty until known.
  const [live, setLive] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (pathname === "/readings") setLive(`Lectionary · Year ${lectionaryYear(new Date())}`);
  }, [pathname]);
  if (leaf || !NAV.some((n) => n.id === pathname)) return null;
  return (
    <div style={{ textAlign: "center", padding: "14px 22px 0" }}>
      <div className="h1">{title}</div>
      {/* Today's page opens with the date itself. */}
      {pathname !== "/" && <div className="rub" style={{ fontSize: 17, lineHeight: 1.25, minHeight: 21 }}>{pathname === "/readings" ? live : sub}</div>}
    </div>
  );
}

/** The bottom bar: five names on one line, a red ribbon over the place you are. */
function BottomNav({ active, pathname }: { active: string; pathname: string }) {
  return (
    <nav
      className="pw-bottomnav"
      aria-label="Main"
      style={{
        position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 50,
        background: "var(--paper)", borderTop: "1px solid var(--ink)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        // Each tab is as wide as its name and an equal share of what's left, so the row
        // keeps the same margin at both ends though "Church year" is twice "Today".
        gridTemplateColumns: "repeat(5, auto)",
      }}
    >
      {NAV.map((n) => {
        const on = active === n.id;
        return (
          <Link
            key={n.id}
            href={n.id}
            aria-current={on ? "page" : undefined}
            data-tour={`nav-${n.icon}`}
            // On a leaf of this same page, its tab goes back to the page's list.
            onClick={(e) => { if (pathname === n.id && leafHead()) { e.preventDefault(); goToLeaf(""); } }}
            style={{
              position: "relative", height: 69, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", gap: 2,
              paddingBottom: 9, color: on ? "var(--red)" : "var(--ink)",
            }}
          >
            {on && <span aria-hidden="true" style={{ position: "absolute", top: -1, left: "50%", marginLeft: -7, width: 14, height: 12, background: "var(--red)", clipPath: "polygon(0 0,100% 0,100% 100%,50% 68%,0 100%)" }} />}
            <Ic name={n.icon} size={21} />
            <span className="sc pw-navlabel" style={{ fontSize: 15.5, letterSpacing: 0, fontWeight: on ? 600 : 500, lineHeight: 1.1, whiteSpace: "nowrap" }}>{n.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const titleEntry = TITLES[pathname] || ["Prayer Warrior", null];
  const active = navActive(pathname);
  const [searchOpen, setSearchOpen] = useState(false);

  // The scroll container persists across route changes, so reset it manually.
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // A link to one part of a page (Settings to the reading speed) opens at that part.
    const part = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
    if (part) part.scrollIntoView({ block: "center" });
    else scrollRef.current?.scrollTo(0, 0);
  }, [pathname]);

  // "/" or Cmd/Ctrl+K opens search anywhere (except while typing).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if (!typing && (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k"))) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div style={{ height: "100dvh", display: "flex" }}>
      <Sidebar active={active} pathname={pathname} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "var(--paper)", minWidth: 0 }}>
        <ContentBar
          title={titleEntry[0]}
          sub={titleEntry[1]}
          pathname={pathname}
          onSearch={() => setSearchOpen(true)}
        />
        <div ref={scrollRef} className="pw-scroll" style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
          <PlaceName title={titleEntry[0]} sub={titleEntry[1]} pathname={pathname} />
          {children}
        </div>
      </div>
      <FloatingPlayer />
      <MediaSessionManager />
      <MusicUnderVoice />
      <BottomNav active={active} pathname={pathname} />
      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
    </div>
  );
}
