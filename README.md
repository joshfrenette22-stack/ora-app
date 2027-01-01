# ORA — Prayer Warrior

A reverent Catholic prayer companion: daily Mass readings, the Liturgy of the
Hours, the Holy Rosary, the saint of the day, and the liturgical calendar — with
optional human-voice narration.

Built with Next.js 16 (App Router), React 19, and TypeScript.

## Features

- **Today** — the day in the Church, one prayer that fits the hour (or the Rosary you left halfway), and four prayers to tick.
- **Pray** — every prayer in the app, each in one place.
- **Daily Mass** — any day's readings, with arrows to the day before and after and a follow-along audio player.
- **Liturgy of the Hours** — all seven hours for every day of the Church year, with their own psalms, readings and prayers, to read or hear.
- **The Holy Rosary** — the whole Rosary or one decade, in silence or read aloud, with per-bead artwork. It keeps your place.
- **Devotions** — the Angelus (the Regina Caeli from Easter to Pentecost), St. Michael prayer, Memorare, and more.
- **Divine Mercy Chaplet** — all five decades bead by bead, in silence or read aloud, keeping your place.
- **Chaplet of the Holy Face** — bead by bead, in silence or read aloud, keeping your place.
- **Prayers for Protection** — the St. Michael prayer, the Guardian Angel prayer, the Litany of the Most Precious Blood, the Litany of Humility and August Queen of the Heavens.
- **The Practice of the Love of Jesus Christ** — St. Alphonsus Liguori, as a narrated audiobook.
- **Confession** — how to prepare, plus a checkable examination of conscience.
- **My Playlist** — build a personal prayer sequence and pray through it in one session.
- **Saints** — the life of each day's saint, with its sources, day by day.
- **The Church year** — every day of the month with its feast, color, fast days and holy days, and its readings.
- **No signal** — every page, and the readings and Hours for the week ahead, are kept on the phone (`public/sw.js`); prayers said meanwhile are counted later.
- **Reminders** — pick prayers and times in Settings; the phone's own calendar adds them (`/api/reminders`), so they need no account.
- **Another phone** — a code from Settings, typed once, keeps the streak and playlist the same on every phone (`src/lib/carry.ts`, `/api/carry`). Offered once `supabase/migrations/0004_carry.sql` has been run; confession marks never leave the phone.
- **Settings** — pick a narration voice (with live previews), your name if you like, reading speed, text size, night mode, and force-refresh the app.
- Installable PWA with an app icon; responsive (sidebar on desktop, four tabs on phones).

## Data sources

- **Liturgical calendar** — [`romcal`](https://github.com/romcal/romcal) (General Roman Calendar, US).
- **Saint lives** — `src/data/saintLives.json`: a short life for each of the 222 celebrations
  from November 29, 2026 to December 31, 2027, written for Ora from the sources each one lists.
  Days outside those dates show their name and season.
- **Dated entries** — `src/data/dayLives.json`: for each day of 2027 on which the calendar names
  no one, a saint the Church remembers on that date (weekdays) or a note on the day's Gospel
  (Sundays, Holy Week, the Easter octave), each written from the sources it lists.
- **Liturgy of the Hours** — `src/data/hours/` says which psalms, antiphons, readings and prayers
  belong to each hour from November 29, 2026 to December 31, 2027, for the US calendar. The official
  English book is under copyright and none of it is here: Scripture is the Douay–Rheims; hymns are
  Edward Caswall's and other public-domain translations; the second readings are public-domain
  translations of the Church Fathers; antiphons, responses and prayers were translated for Ora or
  come from older public-domain books; the intercessions were written for Ora. Which text is used on
  which day was checked against two independent open projects,
  [liturgia-horarum-engine](https://github.com/Clemensdsh/liturgia-horarum-engine) and
  [liturgia-horarum-texts](https://github.com/buliasz/liturgia-horarum-texts).
  `node scripts/check-hours.mjs` opens every hour of every day.
- **Mass readings** — which passages are read each day is stored in
  `src/data/lectionary.json` (November 29, 2026 to December 31, 2027), taken from
  the USCCB liturgical calendars. Outside those dates the *citations* are looked up
  on the USCCB site. The file holds references only, no scripture, and those days always
  use the Douay–Rheims. For other days the text is rendered from a chosen translation:
  **ESV** (if configured) → **Douay–Rheims 1899** (public domain, bundled). The USCCB
  page's own text (the NABRE, under copyright) is never shown: a day with a passage neither
  translation can render falls back to the public-domain sample readings.
- **Narration** — Google Cloud Text-to-Speech (natural voices) when configured,
  otherwise the browser's Web Speech API.

## Configuration

All environment variables are **optional** — the app runs without them and
degrades gracefully. See [`.env.example`](./.env.example).

| Variable | Purpose |
| --- | --- |
| `ESV_API_KEY` | Crossway ESV API key. Renders the protocanon in the ESV. Non-commercial free tier; a public app needs a Crossway licence. |
| `GOOGLE_TTS_API_KEY` | Google Cloud TTS key (enable "Cloud Text-to-Speech API"). Switches narration to a human voice. |
| `KOKORO_TTS_URL` | Address of the Kokoro voice server (`scripts/kokoro-server.py`) that reads our own voices (Michael and the others). These are set aside for now (see `src/lib/voices.ts`), so it is only used if they are offered again. Without it, a Google voice reads in their place. |
| `KOKORO_TTS_KEY` | The key the voice server expects, if it was started with one. |
| `GOOGLE_TTS_VOICE` | Optional default voice, e.g. `en-US-Neural2-D`. Users can override it in Settings. |

Copy `.env.example` to `.env.local` and fill in what you need.

## Development

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint
```

## Regenerating the bundled bible

The Douay–Rheims text in `src/data/dra.json` is generated from public-domain
sources:

```bash
node scripts/build-dra.mjs
```

## Adding the next year

The USCCB publishes each year's liturgical calendar well ahead. Add its days to
`src/data/lectionary.json`, one line per day, then check that every day is there and
every reference opens real text. Write a life in `src/data/saintLives.json` for any
new celebration, and check that every day has its name, color, rules and life:

```bash
node scripts/check-lectionary.mjs
node scripts/check-church-days.mjs
node scripts/check-narration.mjs
node scripts/check-two-phones.mjs
```

Citations use the Lectionary's verse numbers. Where the Douay–Rheims numbers a
passage differently, `src/lib/versification.ts` translates.

## Licensing notes

- The bundled **Douay–Rheims 1899** is public domain.
- The **ESV** is © Crossway. It is used only when configured, with attribution shown in the
  readings source line. Confirm you hold a Crossway licence before deploying publicly.
- The **NABRE** (© CCD/USCCB) is never shown. The USCCB page is read only for its citations.
