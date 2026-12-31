# Prayer Warrior: the missal design

The app is being rebuilt to look like an old Catholic hand missal. Every screen was drawn first.
The drawings are in `design/boards/`, one HTML file per screen. Open a file in a browser to see
the screen; read its markup to see how it is made. The pictures they use are in `public/plates/`.

The app is called **Prayer Warrior** in everything a person reads. (The repository and some code
still say Ora.)

## The rules

- **Two inks on paper.** Page `--paper`, words `--ink`, rubrics `--red`, secondary words `--soft`,
  fields `--shade`, hairlines `--edge`. Night pages reverse the inks (`.ora-night`). No other colours,
  except the Church's colour in the diamond beside the date.
- **Red is used only for instructions, your place and the main button.**
- **One typeface:** EB Garamond. The red initial at the head of a text is Uncial Antiqua (`.drop`).
- Text is 19 to 21, never smaller than 15. Labels are spaced capitals, 13 to 14.
- Square corners (2px at most), no shadows, no gradients, no pills, no cards with rounded corners.
- Everything a finger taps is at least 44 by 44.
- With motion turned down on the phone, nothing slides or pulses.
- The wording on the boards is final. Carry it over word for word; do not write new interface text
  where a board has it.
- It must work from 320 to 430 wide and on short phones: see `design/boards/Sizes.html`.

## What is already built (do not rebuild, do not edit)

| File | What it gives |
|---|---|
| `src/app/globals.css` | The colour and type tokens. The old names (`--gold`, `--bone`, `--stone-*`) now point at the missal inks, so pages not yet rebuilt already match in colour. New code uses the new names. |
| `src/app/missal.css` | The classes the boards use, under the same names: `.h1 .h2 .sc .caps .rub .red .soft .box .btn .btn2 .ib .drop .row .lead .hr .rule2 .fr .eng .tab .on .ck .vr .field .gut .two .fx .plate .ldr .ldb .ldc`. A board's markup carries over as it stands. |
| `src/components/Missal.tsx` | `Ic` (line icons), `Pattee`, `Divider`, `SectionHead`, `Label`, `Box`, `LitMark`, `Row`, `Tick`, `Plate`, `Versicle`, `PageLoading`. |
| `src/lib/plates.ts` | The engraved plates by name, for `<Plate name="…">`. |
| `src/components/AppShell.tsx` | The running head (title, red subtitle, double red rule, back or search, settings), the bottom bar with its ribbon, the side contents on a computer. |
| `src/lib/pageTitles.ts` | Each page's running head and where its back button goes. Change only your own pages' lines. |
| `src/app/layout.tsx` | The fonts. |

If one of these lacks something you need, do not edit it. Make the piece in your own files and say so
in your final report, so it can be moved into the shared files afterwards.

The pages were written with inline styles and the old look: rounded cards, pills, circles, sans-serif
weights, hard-coded colours. Rebuilding a page means replacing that markup with the board's, not
adjusting it. Keep all behaviour, data and accessibility that the page has now.

`AGENTS.md` applies: this Next.js has breaking changes. Read the guide in
`node_modules/next/dist/docs/` before writing code that uses a Next.js API.

## The work, in seven parts

Each part owns its files. Do not edit files owned by another part or the shared files above.

| Part | Files it owns | Boards |
|---|---|---|
| **1. Today** | `src/app/page.tsx`, `src/components/YourDay.tsx`, `src/app/saints/`, `src/app/pray/`, `src/components/SearchOverlay.tsx`, `src/app/not-found.tsx`, `src/app/error.tsx`, `src/components/NoSignal.tsx`, `src/components/UpdateChecker.tsx` | Today, FeastToday, SaintCommon, Saint, Pray, Search, Trouble (search part), NotFound, LoadFail, Loading, Notices, NightToday, NightPray, LargeToday |
| **2. Readings and Hours** | `src/app/readings/`, `src/app/hours/`, `src/components/DayNav.tsx`, `src/components/Segmented.tsx`, `src/components/TextSizeButtons.tsx` | Readings, Psalm, Gospel, Masses, Hours, HoursList, Seasons, NightReadings, NightHours, LargeReadings |
| **3. Rosary and chaplets** | `src/app/rosary/`, `src/app/divine-mercy/`, `src/app/holy-face/`, `src/components/BeadPrayer.tsx` | Rosary, Bead, BeadCana, BeadList, Resume, Finished, Mercy, MercyBead, HolyFace, HolyFaceBead, NightBead, NightBeadPlate, LargeBead |
| **4. Devotions** | `src/app/devotions/`, `src/app/auxilium/`, `src/app/practice-love/`, `src/app/confession/`, `src/app/playlist/` | Devotions, Angelus, ReginaCaeli, NightAngelus, Auxilium, Audiobook, Confession, Confession2, Playlist, PlaylistEmpty, PlaylistPick, SacredHeart, HolyHour, AllSouls |
| **5. The player** | `src/components/PrayerPlayer.tsx`, `src/components/NowPlayingProvider.tsx` | Player, NightPlayer, Wave, Follower, Listening, LockScreen, Trouble (voice part) |
| **6. Settings and the Church year** | `src/app/settings/` (and new pages under it), `src/components/NameField.tsx`, `src/components/ReminderPicker.tsx`, `src/components/CarryCode.tsx`, `src/app/calendar/`, `src/app/icon.tsx`, `src/app/apple-icon.tsx`, `src/app/opengraph-image.tsx`, the `icons` list in `src/app/manifest.ts` | Settings, NightSettings, Voices, YourPrayer, Code, ReminderTime, Privacy, Delete, About, Contact, Calendar, NightCalendar, Icon, IconSet, Share, ShareCard |
| **7. Welcome and the tour** | `src/components/SplashScreen.tsx`, new files for the welcome pages, the tour and the add-to-home-screen sheet | Main, Welcome1, Welcome2, Welcome3, HomeScreen, TourStart, Tour1 to Tour6 |

### Marks the tour points at

The tour (part 7) finds its targets by `data-tour`. The frame already carries `nav-sun`, `nav-cross`,
`nav-book`, `nav-cal` and `settings`. Part 1 puts `data-tour="hour"` on Today's ruled box and
`data-tour="day"` on the Your Day list. Part 2 puts `data-tour="listen"` on the Listen button of Readings.

### Not in these seven parts

- Notifications (the Notify boards and TodayBell): they need a push service and decisions first.
- The open book on a computer (Desktop, DesktopPray).
- The store listing and public web page (Store, Landing).
- New devotions on the boards whose text the app does not have yet: build the page only if a
  public-domain text is already in `src/data/`; otherwise leave it and say so.

## Checking your work

```bash
npx tsc --noEmit
```

```bash
npx eslint
```

```bash
node scripts/check-no-signal.mjs
```

Then run the app (`npx next dev`), open your pages at 390 by 844 and at 320 by 568 with Playwright
(it is installed; `require('playwright')` works), with night pages on and off, and compare each
against its board. `next dev` rewrites `AGENTS.md`; put it back with `git checkout AGENTS.md`.
