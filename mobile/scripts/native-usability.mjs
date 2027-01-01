// Applied only to the disposable native export. Keep the original prayer
// strings and word offsets intact, including in the audio request.
export function adaptMobileUI(edit) {
  const missal = 'src/components/Missal.tsx';
  const beads = 'src/components/BeadPrayer.tsx';
  const devotions = 'src/app/devotions/parts.tsx';
  const readings = 'src/app/readings/parts.tsx';
  const player = 'src/components/PrayerPlayer.tsx';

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
}
