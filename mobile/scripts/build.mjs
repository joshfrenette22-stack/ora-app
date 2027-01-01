import { cpSync, rmSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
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
for(const f of ['src','public','postcss.config.mjs','tsconfig.json','package.json']) cpSync('../'+f,stage+'/'+f,{recursive:true});
for(const f of ['src/app/api','src/app/icon.tsx','src/app/apple-icon.tsx','src/app/opengraph-image.tsx','src/app/manifest.ts','public/sw.js']) rmSync(stage+'/'+f,{recursive:true,force:true});
for(const f of readdirSync('overlays')) {
  const dest = f.replace(/\.in$/,'').replaceAll('__','/');
  mkdirSync(resolve(stage,'src',dest,'..'),{recursive:true});
  cpSync('overlays/'+f,stage+'/src/'+dest);
}
cpSync('store/contact.json',stage+'/src/contact.json');
process.chdir(stage);
write('next.config.mjs',`export default {output:'export',outputFileTracingRoot:process.cwd()+'/../..',trailingSlash:true,images:{unoptimized:true},devIndicators:false};\n`);
edit('src/app/layout.tsx',/import \{ (CarryOver|NoSignal|UpdateChecker) \} .*;\n/g,'');
edit('src/app/layout.tsx',/          <UpdateChecker \/>[\s\S]*?<CarryOver \/>/,'          <MobileEvents />');
edit('src/app/layout.tsx','import "./globals.css";','import "./globals.css";\nimport { MobileEvents } from "@/components/MobileEvents";');
edit('src/components/AppShell.tsx','const pathname = usePathname();','const pathname = usePathname().replace(/\\/$/, "") || "/";');
const settings = 'src/app/settings/page.tsx';
edit(settings,'import { CarryCode } from "@/components/CarryCode";','import { MobileInfo } from "@/components/MobileInfo";');
edit(settings,'<CarryCode />','<MobileInfo />');
edit(settings,'import { ReminderPicker } from "@/components/ReminderPicker";','import { ReminderPicker } from "@/components/ReminderPicker";\nimport { Announcements } from "@/components/Announcements";');
edit(settings,'<ReminderPicker />','<ReminderPicker />\n      <Announcements />');
edit(settings,/      \{\/\* App section \*\/\}[\s\S]*?\n    <\/div>\n  \);/,'    </div>\n  );');
edit(settings,/  const \[refreshing, setRefreshing\].*\n/,'');
edit(settings,/  const through = useSyncExternalStore[\s\S]*?  useEffect\(\(\) => \{/,'  useEffect(() => {');
edit(settings,'a.src = `/api/tts?', 'a.src = `https://ora-app-theta.vercel.app/api/tts?');
for (const f of ['app/calendar/page.tsx','app/hours/page.tsx','app/readings/page.tsx','app/saints/page.tsx','app/settings/page.tsx','components/PrayerPlayer.tsx','lib/todayData.ts','lib/clips.ts']) {
  const file = 'src/'+f;
  edit(file,/\bfetch\(/g,'mobileFetch(');
  write(file,read(file)+'\nimport { mobileFetch } from "@/lib/mobileFetch";\n');
}
const env = {...process.env, NEXT_TELEMETRY_DISABLED:'1'};
for (const key of Object.keys(env)) if (key.startsWith('NEXT_PUBLIC_')) delete env[key];
execFileSync(process.execPath,['../../node_modules/next/dist/bin/next','build','--webpack'],{stdio:'inherit',env});
