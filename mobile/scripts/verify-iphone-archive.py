"""Inspect a local distribution archive. No upload or portal calls."""
import datetime
import html
import os
import plistlib
import subprocess
import sys
from pathlib import Path


def check(ok, message):
    if not ok:
        raise SystemExit("FAIL " + message)
    print("PASS " + message)


def plist(path):
    return plistlib.loads(path.read_bytes())


def command(*args):
    return subprocess.check_output(args, stderr=subprocess.PIPE)


def verify(archive):
    meta = plist(archive / 'Info.plist')['ApplicationProperties']
    app = archive / 'Products' / meta['ApplicationPath']
    bundle = 'com.joshfrenette.prayerwarrior'
    extension = app / 'PlugIns' / 'PrayerWidget.appex'
    command('codesign', '--verify', '--strict', '--deep', str(app))
    check(meta.get('SigningIdentity', '').startswith('Apple Distribution:'),
          "Distribution signature and nested code")
    for target, identifier in [(app, bundle), (extension, bundle + '.widget')]:
        info = plist(target / 'Info.plist')
        check(info['CFBundleIdentifier'] == identifier and
              all(info[key] == meta[key] for key in ['CFBundleVersion', 'CFBundleShortVersionString']),
              f'{target.name} identifier and build version')
        check('arm64' in command('lipo', '-archs', str(target / info['CFBundleExecutable'])).decode().split(),
              f'{target.name} arm64')
        profile = plistlib.loads(command('security', 'cms', '-D', '-i', str(target / 'embedded.mobileprovision')))
        signed = plistlib.loads(command('codesign', '-d', '--entitlements', ':-', str(target)))
        allowed = profile['Entitlements']
        check('ProvisionedDevices' not in profile and not profile.get('ProvisionsAllDevices') and
              profile['ExpirationDate'] > datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None),
              f'{target.name} active App Store profile')
        for e in (signed, allowed):
            check(e.get('application-identifier') == meta['Team'] + '.' + identifier and
                  not e.get('get-task-allow') and
                  e.get('com.apple.security.application-groups') == ['group.' + bundle] and
                  (target != app or e.get('aps-environment') == 'production'),
                  f'{target.name} {("signed" if e is signed else "profile")} ID, permissions and shared group')
        if target == app:
            car = 'com.apple.developer.carplay-audio'
            wanted = os.environ.get('PW_CARPLAY') == 'CarPlay'
            check(bool(signed.get(car)) == wanted and (not wanted or allowed.get(car) is True),
                  'CarPlay ' + ('permission signed and in the profile' if wanted else 'left out of this build'))
    check(plist(extension / 'Info.plist')['NSExtension']['NSExtensionPointIdentifier'] ==
          'com.apple.widgetkit-extension', 'WidgetKit extension embedded')
    cfg = plist(app / 'GoogleService-Info.plist')
    info = plist(app / 'Info.plist')
    check(cfg['BUNDLE_ID'] == bundle and cfg['PROJECT_ID'] == 'prayer-warrior-notifications' and
          cfg.get('IS_GCM_ENABLED') and all(cfg.get(k) for k in ['API_KEY', 'GCM_SENDER_ID', 'GOOGLE_APP_ID']) and
          not cfg.get('IS_ANALYTICS_ENABLED') and info.get('FirebaseMessagingAutoInitEnabled') is False and
          info.get('FIREBASE_ANALYTICS_COLLECTION_DEACTIVATED') is True, 'Opt-in messaging configuration')
    manifests = [plist(f) for f in app.rglob('PrivacyInfo.xcprivacy')]
    check((app / 'PrivacyInfo.xcprivacy').is_file() and all(not m.get('NSPrivacyTracking') for m in manifests),
          f'{len(manifests)} privacy manifests with no tracking declared')
    declarations = plist(app / 'PrivacyInfo.xcprivacy').get('NSPrivacyCollectedDataTypes', [])
    account_types = {item['NSPrivacyCollectedDataType'] for item in declarations
                     if item.get('NSPrivacyCollectedDataTypeLinked') and not item.get('NSPrivacyCollectedDataTypeTracking')
                     and 'NSPrivacyCollectedDataTypePurposeAppFunctionality' in item.get('NSPrivacyCollectedDataTypePurposes', [])}
    check(all('NSPrivacyCollectedDataType' + field in account_types for field in ('EmailAddress', 'UserID', 'Name')),
          'Account disclosures for app functionality')
    check(not any(f.name.startswith('.env') or f.suffix in {'.p8','.pem','.p12','.jks','.keystore'}
                  or f.name == 'google-services.json' for f in app.rglob('*')), 'No unexpected credential files')
    for document in ['privacy.html', 'support.html']:
        check((app / 'public/mobile' / document).read_bytes() ==
              (Path(__file__).resolve().parents[2] / 'public/mobile' / document).read_bytes(), document)
    scripts = '\n'.join(f.read_text() for f in (app / 'public/_next/static/chunks').rglob('*.js'))
    check(all(marker in scripts for marker in ['com.joshfrenette.prayerwarrior://auth/callback',
              'Continue with Apple', 'Continue with Google', 'Permanently delete account', 'PrayerAccount'])
          and (app / 'public/settings/account/index.html').is_file()
          and 'Optional account' in (app / 'public/mobile/privacy.html').read_text(),
          'Optional phone sign-in, privacy and account deletion')
    check('Read from this word.' in scripts, 'Tap-to-read player present')
    check(all(marker in scripts for marker in ['pw-hour-change', 'pw-resume', 'td-pages',
                                              '/readings?section=', 'Eternal Rest', 'The wave']),
          'Updated Today screen, clock refresh, Mass links and prayer options')
    check('Created for Prayer Warrior' in (app / 'public/settings/about/index.html').read_text()
          and 'The voices in this edition use Google Cloud Text-to-Speech' in scripts,
          'Artwork credit and current Google narration summary')
    current = Path(__file__).resolve().parents[1] / '.stage/out'
    if (current / 'index.html').is_file():
        files = [p.relative_to(current) for p in current.rglob('*') if p.is_file()]
        check(all((app / 'public' / f).is_file() and
                  (app / 'public' / f).read_bytes() == (current / f).read_bytes() for f in files),
              f'All {len(files)} exported assets match the archive')
    # The licenses are kept on the offline Credits page, which Settings opens.
    credits = html.unescape((app / 'public/settings/credits/index.html').read_text())
    check('/settings/credits' in scripts and
          all(s in credits for s in ['SIL OPEN FONT LICENSE', 'Uncial Antiqua', 'EB Garamond Project Authors',
                                     'Petteri Aimonen', 'Landon J. Fuller', 'Drifty Co.',
                                     'Apache License', 'Permission is hereby granted']),
          'Bundled font and software notices')
    print('Local checks only. Apple processing and device testing are separate.')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python3 verify-iphone-archive.py <archive.xcarchive>')
    verify(Path(sys.argv[1]))
