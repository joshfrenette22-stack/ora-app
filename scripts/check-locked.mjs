// Checks that the music stops with the voice while the phone is locked, when no screen is
// drawn: as a chapter ends, and when it is paused from the lock screen. The voice is a
// short stand-in, so nothing is recorded or paid for.
//   npx next build && npx next start -p 3322
//   node scripts/check-locked.mjs [http://localhost:3322]
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.argv[2] ?? "http://localhost:3322";
const all = readFileSync("public/music/peaceful.mp3");
let o=0;
if(all.toString('latin1',0,3)==='ID3')o=10+((all[6]<<21)|(all[7]<<14)|(all[8]<<7)|all[9]);
const clip=all.subarray(o,o+12000);
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
let bad=0;
async function run(name,iphone,act){const c=await b.newContext({...devices['iPhone 15 Pro'],serviceWorkers:'block'});
await c.route('**/api/tts**',r=>r.request().url().includes('probe')?r.fulfill({status:200,body:'{}'}):r.fulfill({status:200,contentType:'audio/mpeg',body:clip}));
await c.addInitScript(ip=>{localStorage.setItem('ora_user_name','Anna');localStorage.setItem('pw-splash-shown','1');sessionStorage.setItem('pw-splash-shown','1');
 window.__a=[];
const A=window.Audio;
window.Audio=function(...x){const a=new A(...x);
window.__a.push(a);
return a};
 if(ip)Object.defineProperty(HTMLMediaElement.prototype,'volume',{get(){return 1},set(){}});
 const raf=window.requestAnimationFrame.bind(window);
window.requestAnimationFrame=f=>window.__locked?0:raf(t=>{if(!window.__locked)f(t)});
 window.__lock=()=>{window.__locked=true;Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))};
 const h={};
const set=navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);navigator.mediaSession.setActionHandler=(k,f)=>{h[k]=f;set(k,f)};
window.__h=h;
},iphone);
const p=await c.newPage();
await p.goto(BASE+'/bible#ephesians/6');
await p.getByRole('button',{name:/listen/i}).first().click();
const sounding=()=>p.evaluate(()=>window.__a.map(a=>!a.paused&&!a.ended));
const until=async(f,ms)=>{const e=Date.now()+ms;for(;;){if(await f())return true;
if(Date.now()>e)return false;
await p.waitForTimeout(200)}};
const both=await until(async()=>{const s=await sounding();
return s.length>1&&s.every(Boolean)&&await p.evaluate(()=>window.__a.every(a=>a.src.startsWith('blob:')))},12000);
await p.evaluate(()=>window.__lock());
const how=await act(p);
const voiceOff=await until(async()=>!(await sounding())[0],45000);
const state=()=>p.evaluate(()=>navigator.mediaSession.playbackState);
await p.waitForTimeout(6000);
const s=await sounding();
const ok=both&&voiceOff&&s.every(x=>!x);
if(!ok)bad++;
let more='';
if(ok&&how==='paused'){await p.evaluate(()=>window.__h.play());
const back=await until(async()=>(await sounding()).every(Boolean),4000);more=' back on play: '+back;
if(!back)bad++}
console.log(ok?'PASS':'FAIL',name,'| both began',both,'| voice stopped',voiceOff,'| sounding after 6s [voice,music]',JSON.stringify(s),'| lock screen says',await state(),more);
await c.close()}
const end=async()=>'ended',pause=async p=>{await p.evaluate(()=>window.__h.pause());
return 'paused'};
await Promise.all([run('iPhone, locked, chapter ends',true,end),run('Android, locked, chapter ends',false,end),run('iPhone, locked, paused',true,pause),run('Android, locked, paused',false,pause)]);
await b.close();process.exit(bad?1:0)})()
