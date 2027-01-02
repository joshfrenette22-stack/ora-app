// What the phone's pages need so that they and the car's screens go on from the same place.
// Only the disposable Capacitor export receives these edits.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

/** The prayers, lists and pictures the car reads (car.mjs), written into the app. */
export const writeCar = (folder) => {
  const to = resolve(folder), root = new URL('../..', import.meta.url).pathname;
  execFileSync(process.execPath, ['--experimental-transform-types', '--no-warnings', '--import', './scripts/ts-hooks.mjs', 'mobile/scripts/car.mjs', to], { cwd: root, stdio: 'inherit' });
};

export function connectCarPages(edit) {
  const shell = 'src/components/AppShell.tsx';
  edit(shell, '<MusicUnderVoice />', '<MusicUnderVoice />\n      <CarEvents />');
  edit(shell, /(import \{[^}]*\bMusicUnderVoice\b[^}]*\} from "[^"]+";)/, '$1\nimport { CarEvents } from "./CarEvents";');
  edit('src/components/VoiceProvider.tsx', '  function setVoice(next: string) {', `  useEffect(() => {
    const changed = () => setSpeed(Number(localStorage.getItem("ora-rate")) || 1);
    window.addEventListener("pw-rate-change", changed);
    return () => window.removeEventListener("pw-rate-change", changed);
  }, []);

  function setVoice(next: string) {`);
  // A prayer left open on the phone takes up the place the car has reached.
  edit('src/components/PrayerPlayer.tsx', '  const play = useCallback((from?: number) => {', `  useEffect(() => {
    const moved = (event: Event) => {
      const { key, place } = (event as CustomEvent<{ key: string; place: { i: number; t: number } | null }>).detail;
      const reader = readerRef.current;
      if (!reader || key !== storageKeyRef.current || reader.state.status === "playing") return;
      const kept = place && place.i < setupRef.current.passages.length ? place : null;
      finishedRef.current = false;
      keptRef.current = kept;
      reader.stop(kept?.i ?? 0);
      changeRef.current?.(kept?.i ?? 0);
    };
    window.addEventListener("pw-car-place", moved);
    return () => window.removeEventListener("pw-car-place", moved);
  }, []);

  const play = useCallback((from?: number) => {`);
}
