# Prayer Warrior · store handoff

**December 31, 2026 · Local draft · Version 1.0 (1)**

Acutix LLC is the publisher of the iPhone draft. Support is **support@acutixmarketing.com**. The iPhone release is free, United States only, with manual release. No store submission, live notification or release is authorized by this checklist.

## Before the first upload

1. Keep the existing [iPhone draft](https://appstoreconnect.apple.com/apps/6854957370/distribution/ios/version/inflight). Verify `com.joshfrenette.prayerwarrior` and its `.widget` extension, the shared App Group and production push entitlement against the signed archive. Check Galaxy identifiers and signing separately.
2. The [privacy policy](https://ora-app-theta.vercel.app/mobile/privacy.html) and [support page](https://ora-app-theta.vercel.app/mobile/support.html) are live. Publish the revised account disclosures with the approved site release and compare both pages to the signed release. Confirm log retention, any association between requests and devices, the provider disclosures and the content permissions before publishing the privacy label.
3. Keep the approved website updates in the mobile checkout. Run the checks in the mobile README. The installed app uses the shared tap-to-read player, with local mobile settings, progress and widget storage. Retest disclosures if account features change.
4. Install signed candidates on actual devices. Run the test matrix below. Capture final screens, verify both store forms, and choose manual release where available. Request review only after explicit go-ahead.

## Store copy

Use listing.json for the English listing and private reviewer notes. No test account is required. The reviewer can decline both reminders and announcements. Keep contact details for the reviewer in the private App Store Connect fields only.

**Apple** — The current draft has an age rating of 13+ in the US on iOS 26 and later. Review all sources before answering Content Rights. Confirm privacy disclosures and export compliance. Follow [Apple’s screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications). Use the current Today design. Attach a processed build only after upload approval. Manual release and submission are separate.

**Samsung** — Confirm commercial status, seller disclosures, developer verification for target markets, category, age rating, privacy and data safety information, supported devices and regions. Upload the signed release APK only after verifying the registered signing certificate and 64-bit compatibility. Check all target SDK and device filters in the current portal. Run closed beta and supply English review instructions. See [registration](https://developer.samsung.com/galaxy-store/launch.html), [distribution rules](https://developer.samsung.com/galaxy-store/distribution-guide.html) and [binary guidance](https://developer.samsung.com/galaxy-store/faq.html).

## Privacy and rights review

| Area | Candidate behavior and remaining evidence |
|---|---|
| Identity and activity | Sign in with Apple or Google is optional. Supabase receives the provider identity, account ID, email (including Apple relay), available profile name and potentially an avatar URL, plus terms acceptance. Review linked Name, Email Address and User ID for App Functionality and any additional retained metadata in both store forms. Confirm whether any profile image is actually collected. Local greeting, playlist, prayer history and confession marks stay local. |
| Deletion and recovery | Check the production deletion service on a disposable account. Confirm online history and profile removal. Local prayer records remain. The client discards provider credentials. Verify the Apple disconnect fallback and review revocation requirements before submission. |
| Content requests | Vercel sees request metadata and dates, passages or voice selections. Review whether logs or processors retain IPs or requests and whether these could identify someone or reveal religious beliefs. Map actual retention and use to [Apple’s privacy definitions](https://developer.apple.com/app-store/app-privacy-details/) and Samsung’s form before making any no-collection claim. |
| Voice and support | The current picker has 12 Google voices. Mobile narration uses a voice-specific cache and may fall back to the phone. The server retains dormant ElevenLabs support and the public policy mentions it as a possibility. Recheck disclosures if providers change. Confirm permission for all underlying texts. |
| SDKs and permissions | Inspect Xcode’s archive privacy report and Android’s merged release manifest. Confirm declared reasons for any covered APIs and no advertising identifiers, unexpected tracking, microphone, calendar or exact-alarm requests. Check that permission is requested only after saving an enabled reminder or separately choosing announcements. Inspect SDK startup before consent and verify Analytics and advertising collection stay disabled. |
| Announcements | Google’s Firebase Cloud Messaging processes an installation ID, registration token and subscription to `prayer-warrior-announcements`. Apple routes iPhone pushes with a device token. Treat these as app installation identifiers, even without a named account. Assess inferred religious interests, identifiers, linkage, sharing and app functionality in each store. Inspect provider logs, [FCM retention](https://firebase.google.com/support/privacy), token rotation, unsubscribe and installation deletion. Verify both platforms send no names, prayer history, confession marks or reminder preferences through messaging. |
| Widgets and previews | Today and tomorrow use public, date-only requests. Reading excerpts, local checkmarks and pending changes share device storage. Home Screen widgets can show progress and the Lock Screen can show a prayer title independently of notification previews. |
| Text and art | The publisher confirms that all 57 illustrations were created for Prayer Warrior. Keep the source and license records. Stored readings use Douay–Rheims. No ESV key was listed for the current deployment. Verify all text editions, including hymns, devotional books and adaptations of the Hours. Review calendar coverage before 2028. |

## Device test and screenshot plan

- Test a new install on an iPhone and a physical Samsung Galaxy. Start online and in airplane mode. Check safe areas, Android back gestures, large text, night mode, contrast, rotation and accessibility labels.
- Open Today, Readings, Church year and The Hours. Try yesterday, tomorrow, time-zone changes and a network failure. Ensure a retry recovers. Check speech, cloud audio, interruption by a call, screen lock, Bluetooth and resume.
- Choose one decade in silence, advance, leave, relaunch and resume. Build a playlist and verify it survives relaunch. Confirm offline prayer works and network-only content fails gracefully.
- Deny notification permission first. Confirm prayers and widgets still work and no announcement registration occurs. Grant permission for local reminders only. Verify daily and Monday, Wednesday and Friday alerts, time changes, tap destinations with the app closed, and no duplicate alerts after changing days. Test legacy daily settings, hidden titles, reboot, daylight saving changes and removing all reminders after revoking permission.
- Check all six iPhone widgets, including small, medium and large Home Screen sizes and inline and circular Lock Screen sizes. Check Galaxy separately. Test correct suggestions, links, resume, cold start, time-zone change, offline use and rejection of unknown links.
- Verify announcements are off on first launch, including after scheduling reminders. Test permission refusal, missing configuration, offline subscribe and unsubscribe, token changes and confirmation after relaunch. Opting out in Settings must preserve local reminders. Disabling system notification display alone must not be represented as unsubscribing.
- After separate authorization, use a dedicated test project and opted-in physical devices to validate FCM and APNs. Check foreground, background and cold starts, then confirm no new messages after opt-out. Keep test traffic separate from the public topic. Never include personal data in messages, screenshots or device logs. Record any delivery delays and confirm the app makes no guarantee of delivery.
- Capture Today, Pray, an active Rosary and Readings on both final builds without personal details. The browser previews are for planning. Aim for four to eight portrait images per store, then validate against the current portals. Check titles, icon masks, support links, the privacy dialog and email handling.
- Run TestFlight and Galaxy beta. Record package versions, certificate identity, device and OS, test date and defects. Mark approvals only after the relevant evidence exists.
