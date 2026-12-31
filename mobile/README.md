# Prayer Warrior · mobile release

This is an isolated packaging branch for [ora-app](https://github.com/joshfrenette22-stack/ora-app). It started at main commit 73b0332, which matched the [deployed version](https://ora-app-theta.vercel.app/api/version) on December 31, 2026. No branch or workflow was pushed. No store record or signing identity was created.

## After the web fixes land

On the local mobile branch, fetch the final changes with `git fetch origin main` and review `git diff HEAD origin/main -- src public`. Merge the approved web revision into this branch, resolving any conflicts. Keep current user work intact. The mobile package is inside the same repository, so the next export picks up the merged screens. Recheck any edits to settings, data access, reminders, server routes or player code. Mobile-specific overlays in this directory replace those portions of the web app during staging.

From the repository root with Node 24, npm and Chrome installed, run

```sh
npm ci
npm --prefix mobile ci
npm --prefix mobile run build
npm --prefix mobile run check
npm --prefix mobile test
```

The build regenerates the two public HTML files, creates a temporary Next.js static export, type-checks it and syncs Capacitor for both platforms. The smoke test launches local Chrome, reads the production content API through a test adapter, exercises two phone sizes and writes draft screenshots under `artifacts/previews`. It makes no store calls. Run `npm --prefix mobile run assets` again if the crucifix artwork changes. Run `npm run build` separately to check the standard Vercel web build. Keep generated native web bundles, secrets, provisioning profiles, keystores and device screenshots out of Git.

## What ships in this candidate

- The iPhone and Android projects bundle 15 screens, fonts, prayers and illustrations. The installed app loads local code. Daily content and audio rely on the existing HTTPS service. Only the named public content and voice routes are permitted by the mobile request adapter. The PWA updater and service worker are excluded. New code requires another signed release.
- Name, prayer progress and playlist stay local. Mobile omits anonymous account creation, community counts, remote prayer logs and cross-device codes. Web behavior is unchanged. Revisit consent, account deletion, retention and labels before restoring any of those services.
- Five optional daily reminders use local notifications and open a selected prayer. This replaces the calendar-file picker in mobile. No calendar access, remote push or exact-alarm permission is requested. The web-only fast-day calendar export and automatic week-ahead cache are excluded. Cold offline launch, alert delivery, Android Back, voice playback and resuming after backgrounding still need device tests.
- Support and privacy documents are inside Settings and generated for the web under `public/mobile`. Confirm the policy with the publisher before merging those public files. Rebuild after changing contact information. The current proposed app ID is `com.joshfrenette.prayerwarrior`, version 1.0, build 1. It is provisional. If an ID already exists, use that ID and the corresponding Android key and Apple team. Align Capacitor, Xcode target, Gradle application ID, Java namespace and folder, Android strings and instrumented test before signing.

## Build and sign

The optional manual GitHub workflow in `.github/workflows/mobile-check.yml` compiles unsigned iOS and Android targets and retains test APKs for seven days. It runs only after it is available on the default branch and manually invoked. No store credentials or deployment steps. It has not been executed.

**iPhone** — Install full Xcode and the appropriate SDK. The template targets iOS 16 and iPhone. Use Xcode 26 or newer with an accepted SDK, preferably the latest stable Xcode. Check [Apple’s requirements](https://developer.apple.com/app-store/submitting/) again on archive day, especially from April 2027. From mobile run `npm run ios`, select the correct signing team and bundle ID, test on an iPhone, then archive via Xcode or set PW_APPLE_TEAM and run `npm run archive:iphone`. Validate the archive, examine the privacy report and included SDK manifests, resolve required reasons and export compliance, then use Organizer to upload for TestFlight when authorized. The script only creates a local archive.

**Galaxy** — Install JDK 21 and Android SDK platform 37 with build tools 37.0.0, or the matching version after a dependency update. Set ANDROID_HOME. From mobile run `npm run android` for Android Studio or `npm run galaxy` for an unsigned APK. Use an existing release keystore if registered. Keep a secure backup outside this repository. For a local signed APK, supply PW_KEYSTORE, PW_ALIAS, PW_STORE_PASS and PW_KEY_PASS from a secure local environment and run `npm run sign:galaxy`. It rebuilds, checks alignment, signs and verifies the certificate. Compare the printed certificate with the registered key. Never paste passwords into chat or commit them. A signed universal APK is the proposed path. An AAB instead requires deciding how Galaxy Store will manage signing.

## Ready for review

Read [the store handoff](store/REVIEW.md). Complete the checks in `store/approvals.json` only when verified. Save final portrait device captures in `artifacts/final/iphone` and `artifacts/final/galaxy`. From mobile run `npm run preflight`. The check intentionally fails until the latest main revision is included, public pages match local copies, contacts and screenshots are present and all review checks are marked complete. It does not validate account ownership or substitute for store validation. No command submits an app.
