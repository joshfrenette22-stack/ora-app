import { connectWidgetPages } from './widget-pages.mjs';
import { existsSync, cpSync, rmSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { adaptMobileUI } from './native-usability.mjs';
import { connectCarPages, writeCar } from './car-pages.mjs';
import { connectCredits } from './credits-pages.mjs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
// Only a public client credential from the local build environment is bundled.
if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const clientKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const claims = (() => { try { return JSON.parse(Buffer.from(clientKey.split('.')[1],'base64url')); } catch { return {}; } })();
if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(clientKey) &&
    !(claims.role === 'anon' && claims.ref === 'uncflxmdzoiqyfmoumpc' && clientKey.split('.').length === 3)) {
  throw Error('Set the Prayer Warrior public Supabase key in mobile/.env.local. Never supply a service key.');
}
const stage = resolve('.stage');
const read = file => readFileSync(file,'utf8');
const write = (file,text) => writeFileSync(file,text);
const edit = (file,pattern,value) => {
  const src = read(file);
  if (!src.match(typeof pattern === 'string' ? new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')) : pattern)) throw Error('Review mobile overlay after web change: '+file+' '+pattern);
  write(file,src.replace(pattern,value));
};
rmSync(stage,{recursive:true,force:true});
mkdirSync(stage);
for(const f of ['public','postcss.config.mjs','tsconfig.json','package.json']) cpSync('../'+f,stage+'/'+f,{recursive:true});
cpSync('../src',stage+'/src',{recursive:true});
for(const f of ['src/app/api','src/app/icon.tsx','src/app/apple-icon.tsx','src/app/opengraph-image.tsx','src/app/manifest.ts','public/sw.js','public/welcome']) rmSync(stage+'/'+f,{recursive:true,force:true});
for(const f of readdirSync('overlays')) {
  if (f === 'lib__wordTiming.ts.in') continue;
  const dest = f.replace(/\.in$/,'').replaceAll('__','/');
  mkdirSync(resolve(stage,'src',dest,'..'),{recursive:true});
  cpSync('overlays/'+f,stage+'/src/'+dest);
}
cpSync('store/contact.json',stage+'/src/contact.json');
// Keep the notices available offline. Read JS package licenses from the
// installed versions. Native notices also need to work on non-Mac builders.
const notices = [
  ['EB Garamond and Uncial Antiqua', 'store/notices/fonts.txt'],
  ['React, React DOM and Scheduler', '../node_modules/react/LICENSE'],
  ['Next.js', '../node_modules/next/license.md'],
  ['Lucide icons', '../node_modules/lucide-react/LICENSE'],
  ['Supabase Auth', '../node_modules/@supabase/auth-js/LICENSE'],
  ['Supabase JS', '../node_modules/@supabase/supabase-js/LICENSE'],
  ['Capacitor', 'node_modules/@capacitor/core/LICENSE'],
  ['App and Local Notifications plugins', 'node_modules/@capacitor/app/LICENSE'],
  ['iPhone · Firebase Core, Installations, Messaging, Google Data Transport, Google Utilities, IsAppEncrypted and Promises', 'store/notices/messaging-ios.txt'],
  ['iPhone · nanopb', 'store/notices/nanopb.txt'],
].map(([name, path]) => ({name, license: read(path).trim()}));
write(stage+'/src/notices.json', JSON.stringify(notices));
process.chdir(stage);
write('next.config.mjs',`import {resolve} from 'node:path';
export default {
  webpack(config) {
    config.module.rules.push({
      test: /@supabase[/]auth-js[/]dist[/](module|main)[/]lib[/]constants[.]js$/,
      use: [resolve('../scripts/mobile-auth-default.cjs')]
    });
    return config;
  },
  output:'export',outputFileTracingRoot:process.cwd()+'/../..',trailingSlash:true,images:{unoptimized:true},devIndicators:false};\n`);
edit('src/app/layout.tsx',/import \{ (CarryOver|NoSignal|UpdateChecker) \} .*;\n/g,'');
edit('src/app/layout.tsx',/          <UpdateChecker \/>[\s\S]*?<CarryOver \/>/,'          <MobileEvents />');
edit('src/app/layout.tsx','import "./globals.css";','import "./globals.css";\nimport { MobileEvents } from "@/components/MobileEvents";');
edit('src/components/AppShell.tsx','const pathname = usePathname();','const pathname = usePathname().replace(/\\/$/, "") || "/";');
// All edits below affect only the disposable native export.
for (const route of ['code', 'contact', 'delete', 'reminder']) {
  rmSync('src/app/settings/' + route, {recursive:true, force:true});
}
// Reuse the site's two brand marks without its browser-only login, password or carry flows.
const flow = read('src/components/account/AccountFlow.tsx');
const marks = flow.slice(flow.indexOf('const AppleMark ='), flow.indexOf('const Arch ='));
if (!marks.includes('const GoogleMark =')) throw Error('Refresh account icons from the website');
write('src/components/AccountMarks.tsx',marks+'\nexport { AppleMark, GoogleMark };\n');
edit('src/app/settings/terms/page.tsx','/settings/delete','/settings/account');
edit('src/app/settings/terms/page.tsx','An account keeps your name and your prayer count.', 'An account lets you sign in to Prayer Warrior. Your prayer record on this phone stays here.');
edit('src/app/settings/terms/page.tsx','Delete my data','Your account');
rmSync('src/components/account', {recursive:true, force:true});
edit('src/components/welcome/Tour.tsx','const pathname = usePathname();','const pathname = usePathname().replace(/\\/$/, "") || "/";');
edit('src/components/SplashScreen.tsx','sheetDue.current = true;', '// The app is already installed.');
const welcome = 'src/components/welcome/Pages.tsx';
edit(welcome, /import \{ (REMINDERS|localDateISO) \} .*;\n/g, '');
edit(welcome, 'Divider, Pattee, Plate', 'Divider, Plate');
// The phone asks leave to remind and offers an account: five steps, not the website's four.
// Those two pages are in the PhoneSteps overlay. The board's names and ticks stay shared.
edit(welcome, /\/\*\* "07:00" as "7:00 am"\. \*\/[\s\S]*?(?=\/\*\* The offer of the tour)/, '');
edit(welcome, /^const (REMINDER_NAME|TICKED)\b/gm, 'export const $1');
edit(welcome, 'export const STEPS = 4;', 'export const STEPS = 5;');
const splash = 'src/components/SplashScreen.tsx';
edit(splash, 'WelcomeName, WelcomeReminders, WelcomeSize } from "./welcome/Pages";', 'WelcomeName, WelcomeSize } from "./welcome/Pages";\nimport { AccountVisit, WelcomeAccount, WelcomeReminders } from "./welcome/PhoneSteps";');
edit(splash, '"voice" | "offer"', '"voice" | "account" | "signin" | "offer"');
edit(splash, '<WelcomeVoice onNext={() => setStage("offer")} />}', `<WelcomeVoice onNext={() => setStage("account")} />}
      {stage === "account" && <WelcomeAccount onSignIn={() => setStage("signin")} onNext={() => setStage("offer")} />}
      {stage === "signin" && <AccountVisit onBack={() => setStage("offer")} />}`);
// The account page must take taps while the welcome stands aside for it.
edit(splash, 'useRestOfPageStill(mine, stage != null ||', 'useRestOfPageStill(mine, (stage != null && stage !== "signin") ||');
const settings = 'src/app/settings/SettingsBody.tsx';
edit('src/app/settings/blanks.ts', 'export const ENGRAVINGS_CREDIT = "";',
  'export const ENGRAVINGS_CREDIT = "Created for Prayer Warrior";');
edit('src/app/settings/blanks.ts', 'export const VERSION = "";',
  'export const VERSION = ' + JSON.stringify(JSON.parse(read('../package.json')).version.replace(/\.0$/, '')) + ';');
edit(settings,'import { ReminderPicker } from "@/components/ReminderPicker";','import { ReminderPicker } from "@/components/ReminderPicker";\nimport { Announcements } from "@/components/Announcements";\nimport { MobileInfo } from "@/components/MobileInfo";');
edit(settings,'<ReminderPicker />','<ReminderPicker />\n        <Announcements />');
edit(settings,'</button>\n    </div>', '</button>\n      <MobileInfo />\n    </div>');
for (const file of [settings, 'src/lib/pageTitles.ts']) {
  edit(file, 'Your streak, other phone and data', 'Your account, streak and sources');
}
edit('src/app/settings/about/page.tsx', /Every text here is in the public domain[^<]+/, 'This devotional companion uses the sources above. See each reading for its translation and credit. The prayers for the Hours are not the official English edition.');
// Show the same disclosure in place. A second row label crowds the text at
// large sizes and a link to the top of Settings leaves the reader searching.
edit('src/app/settings/about/page.tsx', 'import Link from "next/link";', 'import { MobileInfo } from "@/components/MobileInfo";');
edit('src/app/settings/about/page.tsx', /        \{\(\[\["\/settings\/privacy"[\s\S]*?\)\)\}/, '        <MobileInfo />');
edit('src/app/playlist/page.tsx','Kept on this phone, and on your other phone if you use a code.', 'Kept on this phone.');
// Voice previews play from the service, in Settings and in the welcome's voice step.
for (const file of ['src/app/settings/voice/page.tsx', 'src/components/welcome/VoiceStep.tsx']) {
  edit(file, 'a.src = `/api/tts?', 'a.src = `https://ora-app-theta.vercel.app/api/tts?');
}
// The website draws its icon on the server (/icon, /apple-icon). Those routes are not in
// the export, so the lock screen and CarPlay get the phone's own icon, bundled as a file.
cpSync('../store/icons/galaxy.png', 'public/now-playing.png');
edit('src/components/PrayerPlayer.tsx', /const LOCK_ART = \[[\s\S]*?\];/, 'const LOCK_ART = [{ src: "/now-playing.png", sizes: "512x512", type: "image/png" }];');
for (const f of ['app/calendar/page.tsx','app/hours/page.tsx','app/readings/page.tsx','app/saints/page.tsx','app/page.tsx','app/settings/voice/page.tsx','components/PrayerPlayer.tsx','lib/todayData.ts','lib/clips.ts']) {
  const file = 'src/'+f;
  edit(file,/\bfetch\(/g,'mobileFetch(');
  write(file,read(file)+'\nimport { mobileFetch } from "@/lib/mobileFetch";\n');
}
adaptMobileUI(edit);
connectWidgetPages(edit);
connectCarPages(edit);
connectCredits(edit);
writeCar('public/car');
const env = {...process.env, NEXT_TELEMETRY_DISABLED:'1'};
for (const key of Object.keys(env)) if (key.startsWith('NEXT_PUBLIC_')) delete env[key];
env.NEXT_PUBLIC_SUPABASE_ANON_KEY = clientKey;
execFileSync(process.execPath,['../../node_modules/next/dist/bin/next','build','--webpack'],{stdio:'inherit',env});
