import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
const read = file => readFileSync(file,'utf8');
const json = file => JSON.parse(read(file));
const requireRelease=process.argv.includes('--release');
const blockers=[];
const check=(pass,message)=>{if(!pass)blockers.push(message);};
const config=json('capacitor.config.json'), listing=json('store/listing.json'), contact=json('store/contact.json');
const ios='ios/App/App', android='android/app/src/main';
const project=read(ios+'.xcodeproj/project.pbxproj'), gradle=read('android/app/build.gradle');
check(config.loggingBehavior === 'none', 'Disable native bridge logging before sign-in');
check(!config.server && !config.android.allowMixedContent,'Remove development server or insecure networking');
check(project.includes('PRODUCT_BUNDLE_IDENTIFIER = '+config.appId+';') && gradle.includes('applicationId "'+config.appId+'"'),'Align native identifiers with Capacitor');
check(/<key>UIBackgroundModes<\/key>\s*<array>\s*<string>audio<\/string>/.test(read(ios+'/Info.plist')),'Let prayers go on when the iPhone is locked (UIBackgroundModes: audio)');
check(!read(ios+'/App.entitlements').includes('carplay') && read(ios+'/AppCarPlay.entitlements').includes('com.apple.developer.carplay-audio'),'Keep the CarPlay permission in AppCarPlay.entitlements until Apple grants it');
check(read(ios+'/AppCarPlay.entitlements').replace(/\s*<key>com\.apple\.developer\.carplay-audio<\/key>\s*<true\/>/,'')===read(ios+'/App.entitlements'),'Give both entitlement files the same other permissions');
for(const f of ['car/prayers.json','car/rows/rosary.jpg','car/signs/today.png','covers/rosary.jpg','bible/text/john.json','music/peaceful.mp3']) check(existsSync(ios+'/public/'+f),'Rebuild what the car reads: '+f);
const version=gradle.match(/versionName "([^"]+)"/)?.[1], build=gradle.match(/versionCode (\d+)/)?.[1];
check(project.includes('MARKETING_VERSION = '+version+';') && project.includes('CURRENT_PROJECT_VERSION = '+build+';'),'Match release version and build across platforms');
for(const [key,max] of Object.entries({name:30,subtitle:30,keywords:100,promotionalText:170,description:4000,reviewNotes:4000})) {
  const field=listing[key]||'';
  check(field.length>0 && (key==='keywords'?Buffer.byteLength(field):[...field].length)<=max,'Check listing length for '+key);
}
check(listing.name===config.appName || listing.name.startsWith(config.appName+': '),'Store title must identify the installed app');
for(const [file,sz] of [['store/icons/apple.png',1024],['store/icons/galaxy.png',512],[ios+'/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',1024]]){
  const m=await sharp(file).metadata();check(m.width===sz&&m.height===sz&&!m.hasAlpha,'Check opaque icon '+file);
}
const routeFiles = readdirSync('../src/app',{withFileTypes:true}).filter(d=>d.isDirectory()&&existsSync('../src/app/'+d.name+'/page.tsx')).map(d=>d.name+'/index.html');
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const out=config.webDir;
for(const file of ['index.html',...routeFiles,'mobile/privacy.html','mobile/support.html','now-playing.png']){
  check(existsSync(out+'/'+file),'Missing export '+file);
  for(const dest of [ios+'/public',android+'/assets/public']) check(existsSync(dest+'/'+file)&&hash(dest+'/'+file)===hash(out+'/'+file),'Rebuild '+dest+'/'+file);
}
for(const file of ['privacy','support']) {
  const path='mobile/'+file+'.html';
  check(hash('../public/'+path)===hash(out+'/'+path)&&read(out+'/'+path).includes(contact.email),'Update '+file+' page and rebuild');
}
check(!existsSync(out+'/api')&&!existsSync(out+'/sw.js'),'Native builds must exclude server and PWA code');
// The lock screen and CarPlay show the picture the player names: a square PNG that is in the export.
const art=existsSync(out+'/now-playing.png')?await sharp(out+'/now-playing.png').metadata():{};
check(art.format==='png'&&art.width===art.height&&art.width>=512&&!art.hasAlpha,'Bundle a square now-playing picture');
// Check the same compiled API adapter in both native packages. The local
// shell uses Capacitor's scheme, with no live-reload server configured.
const production='https://ora-app-theta.vercel.app';
const targets=[ios,android+'/assets'];
for (const target of targets) {
  const native=json(target+'/capacitor.config.json');
  check(native.loggingBehavior === 'none', 'Disable bridge logs in '+target);
  check(!native.server && native.appId===config.appId,'Check installed app settings for '+target);
}
let adapterFound=false, artNamed=false;
for(const file of readdirSync(out+'/_next/static/chunks',{recursive:true}).filter(s=>s.endsWith('.js'))){
  const path='/_next/static/chunks/'+file;
  const s=read(out+path);
  const urls=s.match(/https?:\/\/(?:[a-z0-9.-]+\.vercel\.app|localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])/gi) || [];
  check(urls.every(url=>url===production),'Check content host in '+file);
  if(s.includes(production) && s.includes('/api/today')) adapterFound=true;
  if(s.includes('"/now-playing.png"')) artNamed=true;
  check(!/src:"\/(apple-)?icon"/.test(s),'Now-playing picture points at a website route in '+file);
  for(const target of targets) {
    const asset=target+'/public'+path;
    check(existsSync(asset) && hash(asset)===hash(out+path),'Resync '+asset);
  }
  check(!/SUPABASE_SERVICE_ROLE_KEY|GOOGLE_TTS_API_KEY|ELEVENLABS_API_KEY|\.signInAnonymously\s*\(|prayer_logs|\/api\/carry/.test(s),'Check bundled data access in '+file);
}
check(!/\.signInAnonymously\s*\(/.test(read('overlays/lib__phoneAccount.ts.in')), 'No remote guest logins');
for (const path of ['settings/account/index.html','settings/terms/index.html','settings/privacy/index.html']) {
  check(existsSync(out+'/'+path), 'Missing account page '+path);
}
// The same words as verify-iphone-archive.py, so that a missing license shows before the archive is made.
const credits=existsSync(out+'/settings/credits/index.html')?read(out+'/settings/credits/index.html'):'';
for(const words of ['SIL OPEN FONT LICENSE','Uncial Antiqua','EB Garamond Project Authors','Petteri Aimonen','Landon J. Fuller','Drifty Co.','Apache License','Permission is hereby granted']) check(credits.includes(words),'Missing from the offline Credits page: '+words);
check(adapterFound,'Missing production content adapter');
check(artNamed,'The player does not name the bundled now-playing picture');
if(!blockers.length)console.log('Local checks passed · '+(1+routeFiles.length)+' top-level screens, production API, synced native assets, privacy and support pages, icons, version '+version+' ('+build+'), listing lengths and bundle scan.');
if(requireRelease){
  check(!!contact.publisher.trim(),'Confirm and enter the publisher name');
  for(const [name,approved] of Object.entries(json('store/approvals.json'))) check(approved===true,'Pending review: '+name);
  for(const [name,path] of [['privacyURL','privacy'],['supportURL','support']]){
    try {
      const u=new URL(contact[name]);
      if(u.protocol!=='https:')throw Error();
      const response=await fetch(u,{signal:AbortSignal.timeout(10000),redirect:'error'});
      check(response.ok&&(await response.text()).trim()===read('../public/mobile/'+path+'.html').trim(),'Publish matching '+name+' and verify public access');
    }catch{blockers.push('Verify '+name+' is live and accessible');}
  }
  for(const platform of ['iphone','galaxy']){
    const path='artifacts/final/'+platform;
    const pictures=existsSync(path)?readdirSync(path).filter(f=>/\.(png|jpe?g)$/i.test(f)):[];
    check(pictures.length>=4&&pictures.length<=8,'Add 4–8 approved device screenshots to '+path+' (project target)');
    for(const f of pictures) {
      const m=await sharp(path+'/'+f).metadata();
      check(!m.hasAlpha && (platform==='iphone' ? [[1320,2868],[1290,2796],[1260,2736]].some(([w,h])=>m.width===w&&m.height===h) : m.width>=720&&m.height>m.width),'Validate portrait screenshot '+path+'/'+f);
    }
  }
  try{
    const upstream=execFileSync('git',['ls-remote','origin','refs/heads/main'],{encoding:'utf8'}).split(/\s/)[0];
    execFileSync('git',['merge-base','--is-ancestor',upstream,'HEAD'],{stdio:'ignore'});
  }catch{blockers.push('Fetch and integrate the final main branch before archiving');}
}
if(blockers.length){console.error(blockers.map(s=>'• '+s).join('\n'));process.exitCode=1;}
else if(requireRelease)console.log('Review checklist complete. No upload or submission was performed.');
