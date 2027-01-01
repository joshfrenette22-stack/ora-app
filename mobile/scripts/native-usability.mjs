// Applied only to the disposable native export. Keep the original prayer
// strings and word offsets intact, including in the audio request.
export function adaptMobileUI(edit) {
  const missal = 'src/components/Missal.tsx';
  const beads = 'src/components/BeadPrayer.tsx';
  const devotions = 'src/app/devotions/parts.tsx';
  const readings = 'src/app/readings/parts.tsx';
  const player = 'src/components/PrayerPlayer.tsx';

  // A phone can keep Today mounted overnight. Refresh only this screen on a
  // new day. An hour change should not reload readings or interrupt audio.
  edit('src/app/page.tsx', 'export default function TodayPage() {', `export default function TodayPage() {
  const [day, setDay] = useState(() => localDateISO());
  useEffect(() => {
    let date = localDateISO();
    let hour = timeOfDay(new Date());
    const refresh = () => {
      if (document.hidden) return;
      const nextDay = localDateISO();
      const nextHour = timeOfDay(new Date());
      if (date !== nextDay) {
        date = nextDay;
        setDay(date);
      } else if (hour !== nextHour) {
        window.dispatchEvent(new Event("pw-hour-change"));
      }
      hour = nextHour;
    };
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("pw-resume", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("pw-resume", refresh);
    };
  }, []);
  return <TodayForDate key={day} />;
}

function TodayForDate() {`);
  edit('src/app/page.tsx', '    setHere(readHere());', `    setHere(readHere());
    const newHour = () => setHere(readHere());
    window.addEventListener("pw-hour-change", newHour);`);
  edit('src/app/page.tsx', '      alive = false;', `      alive = false;
      window.removeEventListener("pw-hour-change", newHour);`);
  edit('src/app/page.tsx', '<HourPages time={here.time}', '<HourPages key={here.time} time={here.time}');

  // Align the edges of the Office schedule with Today's night window.
  edit('src/data/content.ts', 'if (h >= 5 && h < 8) return "Lauds";', 'if (h >= 4 && h < 8) return "Lauds";');
  edit('src/data/content.ts', 'if (h >= 17 && h < 21) return "Vespers";', 'if (h >= 17 && h < 20) return "Vespers";');

  // Keep the tab row, the end of the page and the collapsed player aligned
  // from the first paint. Only the iOS WebView has the extra home-indicator
  // margin. Android needs its entire inset for three-button navigation.
  const shell = 'src/components/AppShell.tsx';
  const css = 'src/app/globals.css';
  edit(css, '.pw-bottomnav { display: none; }', `.pw-bottomnav { display: none; }
:root {
  --pw-tab-row: 65px;
  --pw-tab-inset: env(safe-area-inset-bottom, 0px);
  --pw-tab-height: calc(var(--pw-tab-row) + 1px + var(--pw-tab-inset));
}
@supports (-webkit-touch-callout: none) {
  :root { --pw-tab-inset: min(20px, env(safe-area-inset-bottom, 0px)); }
}`);
  edit(shell, 'paddingBottom: "env(safe-area-inset-bottom, 0px)"', 'paddingBottom: "var(--pw-tab-inset)"');
  edit(shell, 'height: 69, display: "flex"', 'height: "var(--pw-tab-row)", display: "flex"');
  edit(shell, 'paddingBottom: 9, color: on', 'paddingBottom: 5, color: on');
  edit(css, 'calc(70px + env(safe-area-inset-bottom, 0px))', 'var(--pw-tab-height)');
  edit(player, 'calc(80px + env(safe-area-inset-bottom, 0px))', 'calc(var(--pw-tab-height) + 10px)');

  // Some Android fonts have neither liturgical glyph. Keep the marks
  // readable everywhere, and give screen readers the full words.
  edit(missal, 'export function Versicle(', `export function PrayerMark({ response = false }: { response?: boolean }) {
  return (
    <span className="red" style={{ fontWeight: 600, fontStyle: "normal" }}>
      <span aria-hidden="true">{response ? "R." : "V."}</span>
      <span className="pw-sr">{response ? "Response. " : "Versicle. "}</span>
    </span>
  );
}

export function Versicle(`);
  edit(missal, '<span className="red" aria-hidden="true">℣.</span>', '<PrayerMark />');
  edit(missal, '<span className="red" aria-hidden="true">℟.</span>', '<PrayerMark response />');
  for (const file of [beads, devotions, readings]) {
    edit(file, /import \{ ([^\n]+) \} from "(.*\/Missal)";/, 'import { $1, PrayerMark } from "$2";');
  }
  edit(readings, /return <span className="red" aria-hidden="true" [^\n]+\{r \? "℟\." : "℣\."\}<\/span>;/, 'return <PrayerMark response={r} />;');
  edit(devotions, '<span className="red" style={MARK} aria-hidden="true">{l.a}</span>', '<PrayerMark response={response} />');
  edit(devotions, '<span className="red" style={MARK} aria-hidden="true">{"\\u2123."}</span>', '<PrayerMark />');
  edit(devotions, '<span className="red" style={MARK} aria-hidden="true">{"\\u211F."}</span>', '<PrayerMark response />');
  edit(beads, '<span className="red">{l.a}</span>', '<PrayerMark response={l.a === "℟."} />');

  // Today is already mounted when the first-run welcome saves a name.
  edit('src/lib/user.ts', 'else localStorage.removeItem(key);', `else localStorage.removeItem(key);
  window.dispatchEvent(new Event("pw-name-change"));`);
  edit('src/app/page.tsx', 'window.addEventListener("online", signal);', `const refreshName = () => setHere(h => h && { ...h, name: getCachedName() });
    window.addEventListener("pw-name-change", refreshName);
    window.addEventListener("online", signal);`);
  edit('src/app/page.tsx', 'window.removeEventListener("online", signal);', `window.removeEventListener("pw-name-change", refreshName);
      window.removeEventListener("online", signal);`);

  // Mobile WebViews may not supply a fallback speech engine. Voice choices
  // remain editable, but only offer previews after a successful probe.
  const voice = 'src/app/settings/voice/page.tsx';
  edit(voice, 'const [cloud, setCloud] = useState(true);', `const [availability, setAvailability] = useState<"checking" | "ready" | "offline" | "unavailable">("checking");
  const cloud = availability === "ready";`);
  edit(voice, /    let alive = true;\n    mobileFetch\("\/api\/tts\?probe=1"\)[^\n]+\n    return \(\) => \{ alive = false; audioRef\.current\?\.pause\(\); \};/, `    let probe = 0;
    const refresh = async () => {
      const request = ++probe;
      if (!navigator.onLine) {
        audioRef.current?.pause();
        setPreviewing(null);
        setAvailability("offline");
        return;
      }
      setAvailability("checking");
      const ready = await mobileFetch("/api/tts?probe=1").then(r => r.status === 204).catch(() => false);
      if (request === probe) setAvailability(ready ? "ready" : "unavailable");
    };
    void refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      ++probe;
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
      audioRef.current?.pause();
    };`);
  edit(voice, 'if (!a || !cloud) return;', 'if (!a || !cloud || !navigator.onLine) return;');
  edit(voice, /          These premium voices activate[^\n]+\n          device[^\n]+/, `          {availability === "checking" ? "Checking voice previews…"
            : availability === "offline" ? "Connect to the internet to hear a preview. You can still choose a voice and reading speed."
            : "Voice previews are unavailable right now. Your voice and speed choices will still be saved."}`);

  // The full-screen prayer covers the floating player. Show its status in
  // the prayer layout, reserving room for the controls on short screens.
  edit(player, 'function Notice({ text, style }:', 'export function Notice({ text, style }:');
  edit(player, /minWidth: 30, justifyContent: "center"/g, 'minWidth: 44, justifyContent: "center"');
  edit(beads, 'import { SpokenText,', 'import { Notice, SpokenText,');
  edit(beads, 'flex: "1 0 16px", minWidth: 0, height: 44', 'flex: "1 0 44px", minWidth: 44, height: 44');
  edit(beads, 'loading={narration.loading}', 'loading={narration.loading} notice={narration.notice}');
  edit(beads, 'playing, loading, speaking, wordIndex,', 'playing, loading, notice, speaking, wordIndex,');
  edit(beads, '  loading: boolean;', '  loading: boolean;\n  notice: string | null;');
  edit(beads, 'const plate = room > 600 ?', 'const plate = room > (notice ? 720 : 600) ?');
  edit(beads, 'const small = room <= 720;', 'const small = room <= 720 || !!notice;');
  edit(beads, '          {row.length > 1 && (', `          {aloud && notice && (
            <Notice text={notice} style={{ flexShrink: 0, maxHeight: "18dvh", overflowY: "auto", margin: 0 }} />
          )}

          {row.length > 1 && (`);
  edit(beads, 'loading ? "One moment" : "Pause"', 'loading ? "Cancel loading" : "Pause"');
  edit(beads, '<Ic name={playing ? "pause" : "play"} size={20} />', '{playing && loading ? <span aria-hidden="true">…</span> : <Ic name={playing ? "pause" : "play"} size={20} />}');
  adaptSmallScreens(edit, { beads, voice, css });
}

function adaptSmallScreens(edit, { beads, voice, css }) {
  // At larger type sizes the entire prayer scrolls. Reset only on a new
  // bead, so tapping a different word in the same bead keeps its place.
  edit(beads, 'useEffect, useMemo, useRef', 'useEffect, useLayoutEffect, useMemo, useRef');
  // With multiple rows of 44-point beads, a mystery's introduction can
  // fill the entire inner pane. Use one scroll area on short screens.
  edit(beads, 'const tight = room < 480;', 'const tight = room < 480 || (room <= 720 && (row.length > 8 || !!notice));');
  edit(beads, 'useEffect(() => { wordsRef.current?.scrollTo(0, 0); pageRef.current?.scrollTo(0, 0); }, [at]);', `useLayoutEffect(() => {
    const words = wordsRef.current;
    words?.scrollTo(0, 0);
    pageRef.current?.scrollTo(0, 0);
  }, [at]);`);

  // The full-page prayer covers both bars. Let the browser account for
  // zoom and the actual scroll container instead of jumping four lines in
  // a pane that may hold fewer than that.
  const follow = 'src/components/player/follow.ts';
  edit(follow, 'el.closest(".pw-fullscreen-player")', 'el.closest(".pw-fullscreen-player, .pw-pray")');
  edit(follow, '  const view = floor - top;', `$&
  if (el.closest(".pw-pray")) {
    const margin = Math.min(line, view / 5);
    if (r.top >= top + margin && r.bottom <= floor - margin) return;
    if (r.top >= top && r.bottom <= floor && Date.now() - lastMove < 700) return;
    lastMove = Date.now();
    el.scrollIntoView({ block: "center", inline: "nearest", behavior: smooth() });
    return;
  }`);

  // The preview status can grow after the network check. Keep the shortcut
  // visible through that first response unless the reader has moved on.
  edit(voice, '  function preview(v: Voice) {', `  const speedPositioned = useRef(false);
  useEffect(() => {
    if (speedPositioned.current) return;
    if (window.location.hash !== "#speed") return;
    const stop = () => { speedPositioned.current = true; };
    const events = ["pointerdown", "wheel", "keydown"];
    events.forEach(name => window.addEventListener(name, stop, { passive: true }));
    const frame = requestAnimationFrame(() => {
      if (speedPositioned.current) return;
      const speed = document.querySelector('#speed [aria-pressed="true"]');
      speed?.scrollIntoView({ block: "center", behavior: "instant" });
      if (availability !== "checking") stop();
    });
    return () => {
      cancelAnimationFrame(frame);
      events.forEach(name => window.removeEventListener(name, stop));
    };
  }, [availability]);

  function preview(v: Voice) {`);

  // These widths refer to the room left *after* the app's text zoom.
  // Flex wrapping keeps the engraving beside the text when both fit.
  const contents = 'src/app/pray/ContentsRow.tsx';
  edit(contents, /const LONG_NAME:.*\n/, '');
  edit(contents, 'style={name.length > 26 ? LONG_NAME : NAME}', 'style={NAME}');
  edit(contents, /className="row"/g, 'className="row pw-native-index"');
  edit('src/app/settings/about/page.tsx', '<section>\n        <div className="hr">',
    '<section className="pw-source-list">\n        <div className="hr">');
  edit('src/app/hours/page.tsx', 'key={h.name} type="button" onClick={() => pickHour(h.name)}', 'key={h.name} className="pw-native-index" type="button" onClick={() => pickHour(h.name)}');
  edit(css, '.pw-scroll > *, .pw-pray-in { zoom: var(--text-zoom, 1); }', `$&

.pw-source-list { container: pw-sources / inline-size; }
@container pw-sources (max-width: 320px) {
  .pw-source-list .row { flex-direction: column; align-items: flex-start; gap: 2px; }
  .pw-source-list .row > span { white-space: normal; text-align: left !important; }
  .pw-source-list .lead { display: none; }
}
[data-tour="day"] { container: pw-day / inline-size; }
@container pw-day (max-width: 319px) {
  [data-tour="day"] .ib { align-self: flex-start; }
  [data-tour="day"] a { flex-direction: column; gap: 0 !important; }
  [data-tour="day"] a > span:last-child { flex: none !important; margin-left: 0 !important; }
  [data-tour="day"] a .lead { display: none; }
  [data-tour="day"] a span { white-space: normal; text-align: left; }
}
.pw-native-index { container: pw-index / inline-size; }
.pw-native-index > span { min-width: 0; max-width: 100%; white-space: normal; }
@container pw-index (max-width: 315px) {
  .pw-native-index > .lead { display: none; }
  .pw-native-index > span:first-child { flex-basis: 100%; }
  .pw-native-index > span:last-child { text-align: left; margin-left: 0 !important; }
}
#speed { container: pw-speed / inline-size; }
@container pw-speed (max-width: 230px) {
  #speed > .set-choice { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
  #speed > .set-choice > :nth-child(3) { border-left: 0; }
  #speed > .set-choice > :nth-child(n+3) { border-top: 1px solid var(--ink); }
}`);
  // The seven day buttons keep their full hit area on small phones.
  edit('src/components/today/today.css', '.td-pages {', '.td-pages { position: relative;');
  edit('src/components/today/today.css', '@media (prefers-reduced-motion: reduce)', `@media (max-width: 559px) {
  .td-doors { grid-template-columns: repeat(auto-fit, minmax(min(100%, max(107px, 50% - 5px)), 1fr)); }
  .td-week { margin-inline: min(0px, calc(50% - 154px / var(--text-zoom, 1))); gap: 0; }
  .td-bead i { width: min(24px, 25px / var(--text-zoom, 1)); height: min(24px, 25px / var(--text-zoom, 1)); }
}
.td-myst-line[data-open] { max-height: none; }
@media (prefers-reduced-motion: reduce)`);
  adaptTour(edit);
}

function adaptTour(edit) {
  const tour = 'src/components/welcome/Tour.tsx';

  // Welcome screens already use the reader’s chosen zoom. On the tour,
  // keep the bar and controls fixed while allowing the copy to scroll.
  edit(tour, 'let lit: HTMLElement | null = null;', '');
  edit(tour, '<div className="pw-note-in" style={{ zoom: grown }}>', '<div className="pw-note-in">');
  edit(tour, /  \/\/ The note is set in the size[^\n]*\n  const grown = [^\n]+\n/, '');
  edit(tour, 'import { useTheme } from "@/components/ThemeProvider";', '');
  edit(tour, 'let brought = false, eased = false;', 'let brought = false;');
  edit(tour, /          if \(!brought\) \{[\s\S]*?(?=          part = \{ left:)/, `          const [dx, dy] = note!.off ?? [7, 7];
          const page = el.closest(".pw-scroll");
          const target = note!.mark === "hour" ? el.querySelector("[data-on] a.btn")
            : note!.mark === "day" ? el.querySelector("button") : null;
          const bar = document.querySelector(".pw-bottomnav")?.getBoundingClientRect().height ?? 0;
          const floor = window.innerHeight - bar - dy - 12;
          // Anchor to the control itself. Basing this decision on a note
          // already squeezed by a large card can leave no room for text.
          const spot = target ?? el;
          if (target && page) {
            const delta = spot.getBoundingClientRect().bottom - floor;
            if (Math.abs(delta) > 1) page.scrollTop += delta;
          } else if (!brought) {
            el.scrollIntoView({ block: "center", behavior: "instant" });
            brought = true;
          }
          const r = spot.getBoundingClientRect();
`);
  edit(tour, '  const high = noteTall || 230;', `  const room = part ? Math.max(part.top - GAP, tall - part.top - part.height - GAP) : tall;
  const high = Math.min(noteTall || 230, room - 8);`);
  edit(tour, '<div className="pw-note-in">', '<div className="pw-note-in" style={{ maxHeight: `calc(${Math.max(160, room - 18)}px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))` }}>');
  edit(tour, /          <h2 className="h2" style=\{\{ fontSize: 24 \}\}>\{note.title\}<\/h2>\n          <p id="pw-note-text".*?<\/p>/, `          <div className="pw-note-copy" key={at}>
            <h2 className="h2">{note.title}</h2>
            <p id="pw-note-text" className="pw-welcome-copy">{note.text}</p>
          </div>`);
  edit('src/components/welcome/welcome.css', '.pw-note-tip {', `.pw-framed-sized .row > span:first-child { min-width: 0; white-space: normal; overflow-wrap: normal; }
.pw-framed-sized .row > span:last-child { flex-shrink: 0; white-space: nowrap; }
.pw-welcome-copy { font-size: calc(19px * var(--text-zoom, 1)); line-height: 1.36; }
.pw-note-copy { min-height: 0; overflow-y: auto; }
.pw-note-copy .h2 { font-size: calc(24px * var(--text-zoom, 1)); margin-bottom: 6px; }
.pw-note-in > :first-child, .pw-note-end { flex-shrink: 0; }
.pw-note-tip {`);
}
