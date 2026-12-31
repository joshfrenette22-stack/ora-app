import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const {email,publisher}=JSON.parse(readFileSync('store/contact.json','utf8'));
if (!/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(email)) throw Error('Check support address');
const by = publisher ? publisher.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;') : 'Prayer Warrior';
const link = '<a href="mailto:'+email+'">'+email+'</a>';
const out='../public/mobile';
mkdirSync(out,{recursive:true});
function page(file,title,html){
  writeFileSync(out+'/'+file+'.html',`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Prayer Warrior</title>
<style>
:root{color-scheme:light dark;--paper:#faf6ed;--ink:#30261c;--accent:#73501f;--line:#d7ccb8}
@media(prefers-color-scheme:dark){:root{--paper:#1b1916;--ink:#f4ede1;--accent:#e6c081;--line:#564734}}
body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.62 system-ui,sans-serif;overflow-wrap:anywhere}
main{max-width:41rem;margin:auto;padding:clamp(24px,6vw,68px) 24px 60px}
header,footer{font-size:.9rem;letter-spacing:.02em;color:var(--accent);border-bottom:1px solid var(--line);padding-block:16px}
h1,h2{font-family:Georgia,serif;line-height:1.15;font-weight:500}h1{font-size:clamp(2.3rem,6vw,3.2rem);margin:32px 0 20px}
h2{margin:32px 0 8px;font-size:1.45rem}p{margin:8px 0 16px}a{color:var(--accent);text-underline-offset:4px}footer{border-top:1px solid var(--line);border-bottom:none;margin-top:32px}
</style></head><body><main><header>✝ &nbsp; PRAYER WARRIOR &nbsp; / &nbsp; MOBILE</header>
<h1>${title}</h1>${html}
<footer>${by} &nbsp; · &nbsp; <a href="${file==='support'?'privacy':'support'}.html">${file==='support'?'Privacy policy':'Support'}</a></footer>
</main></body></html>\n`);
}
page('privacy','Privacy policy',`
<p>This policy covers the iPhone and Galaxy editions of Prayer Warrior. It does not cover the separate website. Contact ${by} at ${link} with privacy questions or requests.</p>
<h2>What stays on your device</h2>
<p>You can pray without creating an account. Your optional greeting name, display preferences, prayer progress, playlists, examination of conscience marks and reminder choices are stored locally. This edition does not send them to a community prayer log or sync them across devices. Device backup and transfer settings may affect local copies.</p>
<p>Clear your name in Settings and tap Save. Uncheck reminders and save to stop them. To clear all app records, delete the app and its data. Offloading an app can keep its data.</p>
<h2>Daily content and audio</h2>
<p>The app connects to our service hosted by Vercel to retrieve daily readings, saints, calendar entries, prayers for the Hours and audio. Requests can reveal the content you selected and may imply religious interests. They include technical information such as your IP address, the requested date or passage, and relevant voice and speed choices.</p>
<p>For cloud narration, our service can send published text and voice settings to Google Cloud or ElevenLabs. It may reuse generated audio through a cache on Vercel or Supabase. The app does not record your voice. Your phone’s speech service may also process text under its own settings.</p>
<h2>Notifications</h2>
<p>Daily reminders are optional and scheduled on your phone. Prayer names can appear on the lock screen. You can hide previews or revoke permission in system settings.</p>
<h2>Use and retention</h2>
<p>We use network requests to deliver content, maintain reliability and protect the service. We do not sell personal data or use it for cross-app advertising. Hosting and voice providers may process technical logs under their service agreements. Reusable audio may be kept until removed or replaced. Local settings remain until you change them or delete app data.</p>
<h2>Contact and choices</h2>
<p>If you email us, we use your address and message to handle your request. To ask about access, correction or deletion, contact ${link}. Please avoid sending private prayer or confession details.</p>`);
page('support','Help with Prayer Warrior',`
<p>Email ${link} for help. Include your phone model, system version and the step where you got stuck. Please leave out personal prayer and confession details.</p>
<h2>Resume a Rosary</h2><p>Open Pray, select The Rosary and choose the same mysteries and length. Tap Carry on when a saved place is available.</p>
<h2>Change reminders</h2><p>In Settings, select a prayer, choose a time and tap Save reminders. Allow notifications when asked. To stop a reminder, uncheck it and save again. Check your phone’s notification and Focus settings if a reminder is silent. Battery saving may delay alerts on Android.</p>
<h2>Missing readings or audio</h2><p>Daily readings, the Hours and cloud voices need a connection. Reconnect, reopen the screen and check the device date and volume. The Rosary and other bundled prayers are available without a connection.</p>
<h2>Keep your place</h2><p>Prayer progress and playlists are stored on this device. Deleting the app and its data will remove them. Contact support before reinstalling if you need help.</p>`);
