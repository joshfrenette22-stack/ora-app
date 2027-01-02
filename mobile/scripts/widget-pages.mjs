// Only the disposable Capacitor export receives these hooks. A deep link
// arriving while the destination is already visible must be handled once.
export function connectWidgetPages(edit) {
  const shell = "src/components/AppShell.tsx";
  edit(shell, "  const [searchOpen, setSearchOpen] = useState(false);", `  const [searchOpen, setSearchOpen] = useState(false);
  const [visit, setVisit] = useState(0);
  useEffect(() => {
    const open = (event: Event) => {
      setSearchOpen(false);
      if ((event as CustomEvent<boolean>).detail) {
        setVisit(n => n + 1);
        scrollRef.current?.scrollTo(0, 0);
      }
    };
    window.addEventListener("pw-widget-open", open);
    return () => window.removeEventListener("pw-widget-open", open);
  }, []);`);
  edit(shell, "          {children}", "          <Fragment key={visit}>{children}</Fragment>");

  // Keep Today’s three citations on their named sections, even during the Saturday vigil.
  edit('src/components/today/TodayParts.tsx', '<Link key={name} href="/readings"',
    '<Link key={name} href={"/readings?section=" + (name === "Psalm" ? "psalm" : name === "Gospel" ? "gospel" : "first")}');
  const page = "src/app/readings/page.tsx";
  edit(page, '  const [active, setActive] = useState<string>("first");', `  const [active, setActive] = useState<string>("first");
  const requestedReading = useRef<{ section: "first" | "psalm" | "gospel"; listen: boolean } | null>(null);`);
  edit(page, '    const asked = new URLSearchParams(window.location.search).get("date");', `    const query = new URLSearchParams(window.location.search);
    const asked = query.get("date");
    const section = query.get("section");
    if (section === "first" || section === "psalm" || section === "gospel") {
      requestedReading.current = { section, listen: section === "gospel" && query.get("listen") === "1" };
    }`);
  // The widget always shows today's Gospel, including after the Saturday vigil begins.
  edit(page, "    setVigil(iso === localDateISO(now)", "    setVigil(!requestedReading.current && iso === localDateISO(now)");
  edit(page, "  // A new day starts at its first reading.", `  useEffect(() => {
    const requested = requestedReading.current;
    if (!requested || !ready) return;
    const index = parts.findIndex(p => p.section === requested.section);
    if (index < 0) return;
    requestedReading.current = null;
    window.history.replaceState(null, "", window.location.pathname);
    narration.reset(index);
    if (requested.listen) narration.play(index);
  }, [parts, ready, narration]);

  // A new day starts at its first reading.`);
  edit(page, "  function go(iso: string) {", "  function go(iso: string) {\n    requestedReading.current = null;");
}
