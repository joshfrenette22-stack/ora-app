# Prayer Warrior · store handoff

**December 31, 2026 · Local draft · Version 1.0 (1)**

Josh confirmed Apple Developer membership and Samsung commercial seller status. Support is **support@acutixmarketing.com**. The registered publisher name, signing team, app identifiers, pricing and territories still need confirmation. No changes were made to either store, the public repository, the production database or the live site.

## Before the first upload

1. Check [App Store Connect](https://appstoreconnect.apple.com/apps) and [Samsung Seller Portal](https://seller.samsungapps.com/) for existing records. Match the legal publisher, identifiers and signing keys before registering anything. Proposed ID is com.joshfrenette.prayerwarrior. Confirm title availability. Record the publisher in contact.json and check that support mail is monitored.
2. Review the policy and the actual release binary together. Confirm hosting log retention, provider settings, audio licensing, SDK behavior and the content sources below. Then publish the approved pages with the web release. Verify the proposed [privacy URL](https://ora-app-theta.vercel.app/mobile/privacy.html) and [support URL](https://ora-app-theta.vercel.app/mobile/support.html) in a signed-out browser. They were not live at preparation time.
3. Merge final web fixes into the mobile checkout, rebuild and run the automated checks in the mobile README. Review the existing web lint finding in src/app/hours/page.tsx at line 281. The original component increments a word offset inside a map callback. The web and mobile production builds still pass.
4. Install signed candidates on actual devices. Run the test matrix below. Capture final screens, verify both store forms, and choose manual release where available. Request review only after explicit go-ahead.

## Store copy

Use listing.json for the English title, proposed Lifestyle category, subtitle, keywords, promotional text, common description and private review notes. Choose the closest category available in each portal. The app does not require a test account. Leave pricing and country selections for the publisher. Use the support address above for the public listing and complete private reviewer contact fields separately.

**Apple** — Select the matching bundle ID, SKU and primary language. Complete the age rating, privacy answers, rights declaration, export questions and availability. Attach the processed TestFlight build, screenshots, support and privacy links and review notes. Explain offline Rosary progress and local reminders for [minimum functionality review](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality). Use [Apple’s screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications). The proposed iPhone portrait target is 1320 × 2868. If iPad support is added, retest the layout and supply the required iPad set.

**Samsung** — Confirm commercial status, seller disclosures, developer verification for target markets, category, age rating, privacy and data safety information, supported devices and regions. Upload the signed release APK only after verifying the registered signing certificate and 64-bit compatibility. Check all target SDK and device filters in the current portal. Run closed beta and supply English review instructions. See [registration](https://developer.samsung.com/galaxy-store/launch.html), [distribution rules](https://developer.samsung.com/galaxy-store/distribution-guide.html) and [binary guidance](https://developer.samsung.com/galaxy-store/faq.html).

## Privacy and rights review

| Area | Candidate behavior and remaining evidence |
|---|---|
| Identity and activity | Local first name, playlist, device settings, prayer history, position and confession marks. Check that native network traces contain no account, profile, prayer log, sync code or confession data. Test reinstall and device backup behavior. |
| Content requests | Vercel sees request metadata and dates, passages or voice selections. Review whether logs or processors retain IPs or requests and whether these could identify someone or reveal religious beliefs. Map actual retention and use to [Apple’s privacy definitions](https://developer.apple.com/app-store/app-privacy-details/) and Samsung’s form before making any no-collection claim. |
| Voice and support | Published passages may reach Google Cloud or ElevenLabs and generated audio may be cached in Supabase. Verify enabled providers, terms, voice redistribution rights and logging. Confirm support correspondence retention and who handles privacy requests. |
| SDKs and permissions | Inspect Xcode’s archive privacy report and Android’s merged release manifest. Confirm declared reasons for any covered APIs and no advertising identifiers, unexpected tracking, microphone, calendar or exact-alarm requests. Check that notifications are optional and only requested after Save. |
| Text and art | A live sample on Dec 31 used Douay–Rheims. The web service also supports ESV and a scraped fallback. Confirm permitted translations for all dates or restrict to cleared text before release. Keep evidence covering the audiobooks, Hours adaptations, art, Rosary slides, fonts and voice providers. Verify calendar coverage beyond 2027 before the next annual rollover. |

## Device test and screenshot plan

- Test a new install on an iPhone and a physical Samsung Galaxy. Start online and in airplane mode. Check safe areas, Android back gestures, large text, night mode, contrast, rotation and accessibility labels.
- Open Today, Readings, Church year and The Hours. Try yesterday, tomorrow, time-zone changes and a network failure. Ensure a retry recovers. Check speech, cloud audio, interruption by a call, screen lock, Bluetooth and resume.
- Choose one decade in silence, advance, leave, relaunch and resume. Build a playlist and verify it survives relaunch. Confirm offline prayer works and network-only content fails gracefully.
- Deny notifications first. Confirm the rest of the app works. Grant permission, set a reminder a few minutes ahead, close the app, tap the alert, change it, then remove it. Test reboot, daylight saving changes and no duplicate reminders.
- Capture Today, Pray, an active Rosary and Readings on both final builds without personal details. The browser previews are for planning. Aim for four to eight portrait images per store, then validate against the current portals. Check titles, icon masks, support links, the privacy dialog and email handling.
- Run TestFlight and Galaxy beta. Record package versions, certificate identity, device and OS, test date and defects. Mark approvals only after the relevant evidence exists.
