# Prayer Warrior · mobile release

This is an isolated packaging branch for [ora-app](https://github.com/joshfrenette22-stack/ora-app). It started at main commit 73b0332, which matched the [deployed version](https://ora-app-theta.vercel.app/api/version) on December 31, 2026. Private build snapshots are kept in [prayer-warrior-builds](https://github.com/joshfrenette22-stack/prayer-warrior-builds). The private builder and website use separate repositories. The original packaging pass created no store record or distribution signing identity. The mobile features branch adds reminders, widgets and opt-in announcements for review. These changes do not constitute a release.

## Rebuild after a web change

On the local mobile branch, fetch the final changes with `git fetch origin main` and review `git diff HEAD origin/main -- src public`. Merge the approved web revision into this branch, resolving any conflicts. Keep current user work intact. The mobile package is inside the same repository, so the next export picks up the merged screens. Recheck any edits to settings, data access, reminders, server routes or player code. Mobile-specific overlays in this directory replace those portions of the web app during staging.

Before building, put the public client key for the Prayer Warrior Supabase project in `mobile/.env.local` as `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Copy the publishable key or legacy anon key from the project’s API Keys page. This ignored file is local to the builder. Never use an admin key. Only the public client key is compiled into the app. The server owns privileged operations. Firebase client configuration and signing files stay local as described below.

From the repository root with Node 24, npm and Chrome installed, run

```sh
npm ci
npm --prefix mobile ci
npm --prefix mobile run build
npm --prefix mobile run check
npm --prefix mobile test
npm --prefix mobile run test:account
```

The build regenerates the two public HTML files, creates a temporary Next.js static export, type-checks it and syncs Capacitor for both platforms. The smoke test launches local Chrome, reads the production content API through a test adapter, exercises two phone sizes and writes draft screenshots under `artifacts/previews`. It walks first-run setup three times on each size, with reminders allowed, refused and skipped, hears a voice preview without calling the voice provider, and opens and leaves the account page from setup. It makes no store calls. Run `npm --prefix mobile run assets` again if the website’s icon (src/app/pwIcon.tsx) changes. Run `npm run build` separately to check the standard Vercel web build. Keep generated native web bundles, secrets, provisioning profiles, keystores and device screenshots out of Git.

## Optional phone accounts

Open Settings → Your account, streak and sources → Your account. Signing in or creating an account is optional. First-run setup offers it once, as its fifth step. **Sign in or create an account** opens this same page, and setup goes on to the tour when the page is left. **Continue without an account** skips it. Read the Terms and Privacy Policy. Confirm eligibility and choose Apple, Google or email. Use the same way in on the website. The app opens an iOS authentication session or Android browser. The provider returns to Supabase, then to the exact allowed address `com.joshfrenette.prayerwarrior://auth/callback`. Keep the website return address `https://ora-app-theta.vercel.app/settings/you` as well. Never use wildcard callbacks.

Each phone creates a fresh S256 PKCE challenge using platform cryptography. Only an active request can consume the callback. The app exchanges the code with the existing Supabase Auth client. Session and verifier use the device Keychain or Keystore-backed private storage. Provider tokens are stripped before saving. Bridge logging is disabled. If the system quits the app during a handoff, restart sign-in. No unsolicited return opens a page. App sign-in records the terms version and acceptance time. It does not upload prayer history or names entered on this phone.

Sign out affects this phone. Account deletion requires another confirmation and a verified identity. It calls the existing production account deletion endpoint, with redirects off. Account deletion removes the website login and online history. Local prayer records remain. No Apple credentials are kept for later revocation. Users who linked Apple get instructions to disconnect it in Apple Account settings after deletion.

The account tests intercept all Auth traffic, simulate the secure store and deletion endpoint, and preserve the local journey. Use a disposable, authorized test account for a real provider round trip before distribution. Confirm cancellation, provider return, relaunch, sign-out, account removal and offline prayer. Never test deletion with a real member’s account. Recheck the privacy labels and public policy before release.

## What the mobile candidate includes

- The iPhone and Android projects bundle 16 top-level screens, fonts, prayers and illustrations. The installed app loads local code. Daily content and audio rely on the existing HTTPS service. The mobile request adapter allows only the named public content and voice routes. Native messaging uses the providers described below. The PWA updater and service worker are excluded. New code requires another signed release.
- First-run setup has five steps on the phone: name, size of words, reminders, voice and account, then the offer of the tour. The website has four, and its reminders step hands a file to the calendar. The phone’s reminders and account steps are in `overlays/components__welcome__PhoneSteps.tsx.in`. The voice step is the website’s, with its previews pointed at the production voice route as in Settings.
- Name, prayer progress and playlist stay local. Mobile omits anonymous account creation, community counts, remote prayer logs and cross-device codes. Web behavior is unchanged. Revisit consent, account deletion, retention and labels before restoring any of those services.
- Five local prayer reminders each support a time and a choice of weekdays. All seven days use a single daily trigger. Older daily settings keep their times and preview preference. New installs hide prayer names in alerts by default. Notification permission is requested in two places only, and never on launch: in setup when the person presses **Yes, remind me** with a prayer ticked, and in Settings when an enabled prayer is saved. Both go through `saveReminders` in the reminder overlay, so Settings shows what setup chose. **No reminders** in setup asks nothing and schedules nothing. A refusal is stated on the step and setup continues. Tapping an alert opens that prayer. There is no calendar or exact-alarm permission. The web-only fast-day calendar export and automatic week-ahead cache are excluded.
- iPhone Home Screen widgets include **Today** (small), **Prayer for this hour** and **Your day** (medium), and **Today’s Gospel** (large). **Feast line** is an inline Lock Screen widget and **Next prayer** is circular. Android offers **Today**, **Prayer for this hour** and **Your day**. Tap the checkboxes directly on Android or iOS 17 and newer. On iOS 16 the checklist opens Today.
- Occasional announcements are a separate opt-in. They use Firebase Cloud Messaging (FCM) and Apple Push Notification service (APNs) on iPhone. They must remain off by default. The release checklist below applies even if local builds have no provider configuration. Delivery and timing are best effort.
- Settings contains the public support and privacy pages plus offline font and software licenses. The current voice picker offers Google Cloud voices. Device narration can take over if a recording is unavailable. The mobile app has ID `com.joshfrenette.prayerwarrior`, version 1.0, build 1. The iOS extension uses `com.joshfrenette.prayerwarrior.widget`.

## Widget behavior and privacy

Open the app once to initialize the local record. Until then the widgets invite the reader to open the app. The compact circular widget uses “Open app” and provides the full message to VoiceOver. Open online to populate the feast, rules and Gospel. Your progress is visible to anyone who can see the widget.

The suggestion switches at 04:00, 11:00, 14:00, 17:00 and 20:00 local time, matching `src/lib/goodForNow.ts`. From Easter Sunday through Pentecost, the noon prayer is the Regina Caeli. The circular widget counts forward to 07:00, 12:00, 15:00, 18:00 and 21:00 and reads “Now” for that hour. These times do not schedule or alter reminders. The operating system may delay widget updates.

- The mobile request allowlist admits date-only widget GETs to `/api/today` and `/api/readings` on the production origin. Separate native transports avoid the WebView cookie jar and refuse redirects. No account, tracking ID, checklist or authorization header goes with the request. The app requests today and tomorrow. Background refresh uses the same restricted public endpoints as needed. The public calendar cache retains the previous six dates, today and prefetched tomorrow. Missing dates never use an earlier feast.
- The private device store holds the four daily prayer marks and pending changes. The app merges those changes into `ora-journey` by date and key, preserving other marks and listening seconds. It acknowledges each change after local readback. Unacknowledged changes survive a restart. Widget access requires no sign-in, notification subscription or permission. Android uses app-private storage. The iPhone app and extension both require the `group.com.joshfrenette.prayerwarrior` App Group. Before a physical-device build, confirm that both signing profiles permit that group. Simulator signing does not establish this.
- The only accepted widget URLs have the form `prayerwarrior://prayer/<key>`. Keys are today, morning, angelus, regina, mercy, evening, night, readings and listen. Rosary is retained for older widgets. Gospel actions select the Gospel tab, including on Saturday evening. Listen starts narration there. The widget stores an excerpt, so reading the full text or playing a cloud voice can still require a connection.
- Fonts come from `src/app/picture-parts`. To regenerate the four ink masks from the original engravings, run `node mobile/scripts/widget-plates.mjs` from the repository root. Keep the generated PNGs in version control so both native builds use the same artwork.

## Playback and checks

The packaged app uses the shared reader and word timing from the merged source. The export skips the legacy timing overlay and playback patch. The website draws its lock-screen picture on the server at `/icon` and `/apple-icon`, which the export leaves out. The build copies `store/icons/galaxy.png` into the export as `now-playing.png` and points the player at it, so the lock screen and CarPlay have a picture. `npm --prefix mobile run check` fails if that file is missing or the player names another. Cloud words are estimates aligned to the media clock and detected pauses. On-device narration uses word events when available and excludes paused time from the fallback estimate. A tap starts at the chosen word or changes the current position. Test both the spoken text and the highlighted word when moving in either direction.

After building the export, run the following from the repository root with Node 24, Xcode and the Android SDK installed.

```sh
node --experimental-transform-types mobile/scripts/test-playback.mjs
TZ=America/Denver mobile/ios/DataTests/run.sh
(cd mobile/android && ./gradlew :app:testDebugUnitTest :app:assembleDebug)
```

Add `--public` to the Swift test command for read-only live API coverage. With an isolated Android emulator running, use `:app:connectedDebugAndroidTest` for storage and bridge checks. The browser smoke suite simulates native events, checkmarks and audio requests. It sends no alerts. Review real hardware separately for operating-system placement, background refresh, audio output and signed App Group access.

## CarPlay

The car's screens are native (`ios/App/App/CarScene.swift`), because CarPlay can start the app without its web pages. `CarPlayer.swift` reads aloud, `CarStore.swift` fetches the day and the voice, and `CarBook.swift` holds the lists and the prayers. `PrayerCarPlugin.swift` and the overlay `lib__car.ts.in` keep the places, speed, music and Bible the same on both sides. `npm run build` writes the prayers, pictures and signs to `public/car` (`scripts/car.mjs`), from the website's own code. The screens are drawn on `design/boards/CarPlay.html`.

**Apple has allowed it.** On January 2, 2027 Apple assigned the CarPlay audio permission to the developer account. It must still be turned on for the app's identifier, and the App Store profile made again so that it includes it. An ordinary build leaves the permission out and no car shows the app. Signing a build that asks for a permission the profile lacks fails, so it is a switch:

```sh
PW_CARPLAY=CarPlay npm --prefix mobile run archive:iphone
```

Use it only once the App Store profile for `com.joshfrenette.prayerwarrior` includes `com.apple.developer.carplay-audio`. It selects `AppCarPlay.entitlements` in place of `App.entitlements`, and the archive check then fails unless the permission is both signed and in the profile. Simulator needs no permission from Apple: build with `PW_CARPLAY=CarPlay` after the xcodebuild arguments, then choose I/O > External Displays > CarPlay.

Before release, check in Simulator and in a real car: the four tabs by day and by night, a tap on every kind of row, the wheel's buttons, the speed button (it must show the speed chosen while reading, paused, resumed and in the next part), a phone call, a spoken direction, a lost signal, the phone locked from the start, and a prayer begun in the car and finished on the phone.

The Swift that needs no iPhone is held against the website, word for word, from the repository root (Xcode or Swift for Linux):

```sh
node --experimental-transform-types --no-warnings --import ./scripts/ts-hooks.mjs mobile/scripts/test-car.mjs
```

## Announcement setup and release checks

This branch uses the [Prayer Warrior Notifications project](https://console.firebase.google.com/project/prayer-warrior-notifications/settings/general) on Spark. Keep it separate from the Google sign-in project. Each platform uses the same application identifier, `com.joshfrenette.prayerwarrior`. For a fresh build, obtain the Android and Apple client configuration files from the corresponding app registrations in Project settings. Place them at `mobile/android/app/google-services.json` and `mobile/ios/App/App/GoogleService-Info.plist` before building. They are ignored by Git. Without them the widget and on-device reminders still work. The announcements switch requires Google Play services on Galaxy and a distribution build on iPhone. No development APNs key is configured.

The first build used the project and app identifiers and platform-specific Firebase client keys shown in the provider consoles to assemble minimal messaging configurations when the browser did not download the files. Before distribution, compare with official downloads and test delivery on actual devices. The notification sender uses the public topic `prayer-warrior-announcements`. Use the Firebase Cloud Messaging HTTP v1 API from an authorized server or admin environment. Keep sender credentials outside the app. Never post private prayer details or send test messages to this topic.

1. Use only Prayer Warrior’s Firebase project and registrations for the iPhone and Galaxy app IDs. Verify the app configuration on each release build. Keep private keys, service account files, APNs credentials and signing material out of source control, app bundles and logs. Enable push on the iOS host app and verify its signed entitlement and Firebase APNs configuration. The widget needs no push credential.
2. Keep Analytics disabled. Disable messaging registration before opt-in. Check a clean install on each target platform. Opening the app, finishing setup, adding a widget or saving a local reminder must not subscribe to announcements. The user must opt in separately in Settings.
3. With consent, FCM uses installation and registration identifiers to deliver general updates to the shared topic `prayer-warrior-announcements`. APNs routes messages on iPhone using an app-specific device token. The topic can be joined by app clients. Send only public, nonpersonal content. Never include names, individual prayers, histories, confession details or reminder preferences. Never use device identifiers as sign-in credentials or log raw tokens.
4. Confirm Settings can unsubscribe without canceling local reminders. Check a denied permission, an offline change, a token refresh, reinstall and a failed opt-out. Distinguish a pending change from a completed one. Verify the [Firebase retention policy](https://firebase.google.com/support/privacy) and how installation deletion requests are handled. A topic unsubscribe alone does not delete the installation ID.
5. Use an isolated test environment and consenting devices for delivery tests only when authorized. Never send a test to the public audience. Confirm foreground, background and cold-start behavior, including unavailable provider configuration. Review data disclosures and store forms against the final binary. See [the store handoff](store/REVIEW.md).

## Build and sign

**One cloud run for both platforms** — The private builder script accepts a clean local `codex/store-prep` branch. After integrating and committing the approved mobile and web changes there, run `npm --prefix mobile run test:cloud`. The script verifies that the destination is private, copies the committed tree without prior web history and dispatches one manual [GitHub Actions build](https://github.com/joshfrenette22-stack/prayer-warrior-builds/actions/workflows/mobile-check.yml). It waits and downloads available files into mobile/artifacts/runs. Use `npm --prefix mobile run test:cloud -- --sync-only` to refresh source without running jobs. The Run workflow button builds the last private snapshot. Neither method modifies the public site or submits to stores.

Cloud jobs use GitHub-hosted macOS and Linux runners and retain artifacts for seven days. Each dispatch may use billable minutes. The iOS simulator zip is for Simulator, not a physical phone. Use the debug APK for Android testing. Clean cloud runners create a new debug identity, so an earlier testing install may resist an update. Do not delete personal data to force an update. Use an isolated emulator or arrange a stable signing identity first. Provision Apple signing and App Store Connect access for TestFlight, and Galaxy signing and Seller Portal access for a closed beta, before automating distribution.

Local checks after the mobile export are `npm --prefix mobile run test:android` and `npm --prefix mobile run test:iphone`. Xcode’s iOS runtime is required to run Simulator. The Android test script assembles both APK variants and verifies the debug signature and bundled page. Native test artifacts are under mobile/artifacts/cloud.

**iPhone** — The app targets iPhone and iOS 16 or later. Check [Apple’s requirements](https://developer.apple.com/app-store/submitting/) before upload. In `mobile`, run `npm run ios` for Xcode. To archive locally with installed App Store profiles, set `PW_APPLE_TEAM`, `PW_APP_PROFILE` and `PW_WIDGET_PROFILE` to the team ID and matching profile names. Run `npm run archive:iphone`. The script uses the installed distribution identity and checks the local archive without uploading it. Rerun the checks with `python3 scripts/verify-iphone-archive.py /path/to/App.xcarchive`. Verify the current mobile export matches the archive, review privacy and export answers and obtain separate authorization before uploading or submitting.

**Galaxy** — Install JDK 21 and Android SDK platform 37 with build tools 37.0.0, or the matching version after a dependency update. Set ANDROID_HOME. From mobile run `npm run android` for Android Studio or `npm run galaxy` for an unsigned APK. Use an existing release keystore if registered. Keep a secure backup outside this repository. For a local signed APK, supply PW_KEYSTORE, PW_ALIAS, PW_STORE_PASS and PW_KEY_PASS from a secure local environment and run `npm run sign:galaxy`. It rebuilds, checks alignment, signs and verifies the certificate. Compare the printed certificate with the registered key. Never paste passwords into chat or commit them. A signed universal APK is the proposed path. An AAB instead requires deciding how Galaxy Store will manage signing.

## Ready for review

Read [the store handoff](store/REVIEW.md). Complete the checks in `store/approvals.json` only when verified. Save final portrait device captures in `artifacts/final/iphone` and `artifacts/final/galaxy`. From mobile run `npm run preflight`. The check intentionally fails until the latest main revision is included, public pages match local copies, contacts and screenshots are present and all review checks are marked complete. It does not validate account ownership or substitute for store validation. No command submits an app.
