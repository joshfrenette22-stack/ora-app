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
<script>
// Inside the app the page is told the size of words and the pages (day or night) in use.
(function(){var q=new URLSearchParams(location.search),s=parseFloat(q.get('size')),t=q.get('theme'),r=document.documentElement;
if(s>=1&&s<=1.5)r.style.fontSize=18*s+'px';if(t==='night'||t==='day')r.setAttribute('data-theme',t);
addEventListener('DOMContentLoaded',function(){[].forEach.call(document.querySelectorAll('footer a'),function(a){a.href+=location.search;});});})();
</script>
<style>
:root{color-scheme:light dark;font-size:18px;--paper:#faf6ea;--ink:#1c1815;--accent:#a51d17;--line:#cbbfa6}
@media(prefers-color-scheme:dark){:root:not([data-theme=day]){--paper:#15120f;--ink:#ede5d3;--accent:#e8705f;--line:#4a4238}}
:root[data-theme=night]{color-scheme:dark;--paper:#15120f;--ink:#ede5d3;--accent:#e8705f;--line:#4a4238}
:root[data-theme=day]{color-scheme:light}
body{margin:0;background:var(--paper);color:var(--ink);font:1rem/1.55 "EB Garamond",Georgia,"Times New Roman",serif;overflow-wrap:break-word}
main{max-width:41rem;margin:auto;padding:clamp(20px,6vw,68px) 22px 60px}
header,footer{font-size:.8rem;letter-spacing:.14em;color:var(--accent);border-bottom:1px solid var(--line);padding-block:14px}
h1,h2{line-height:1.15;font-weight:500}h1{font-size:clamp(1.9rem,8vw,2.8rem);margin:28px 0 18px}
h2{margin:30px 0 8px;font-size:1.4rem}p{margin:8px 0 16px}a{color:var(--accent);text-underline-offset:4px;overflow-wrap:anywhere}footer{border-top:1px solid var(--line);border-bottom:none;margin-top:32px;letter-spacing:.02em;font-size:.95rem}
</style></head><body><main><header>PRAYER WARRIOR &nbsp; / &nbsp; MOBILE</header>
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
<h2>Prayer reminders and widgets</h2>
<p>Your phone schedules reminders for the times and days you choose. You can hide prayer names in Settings and control notification previews on your phone.</p>
<p>Widgets request the public calendar and Mass readings for today and tomorrow. Each request sends a date, with no account, device identifier or prayer record attached. The server receives ordinary connection information, including the IP address. The app and its widgets share a local copy of the last seven calendar days, including today, plus tomorrow when available. It contains the feast, season, rules, Gospel excerpt and credit.</p>
<p>Your day shares four checkmarks per day with this app on this phone. Tapping a box saves the change locally until the app picks it up. These marks are never sent to our service. People who can see your Home or Lock Screen may see prayers, Gospel text or progress even when notification previews are hidden.</p>
<h2>Optional announcements</h2>
<p>Announcements are off by default. You can use reminders and widgets without them. If available in your version, turn announcements on or off separately in Settings. This choice applies to this phone. Blocking alerts in your phone’s system settings can hide them without ending a subscription.</p>
<p>If you opt in, Google’s Firebase Cloud Messaging uses an installation ID, a registration token and a shared announcement subscription to deliver occasional updates. On iPhone, Apple’s push service also uses a device token. These identifiers let the services route messages to this app installation without a Prayer Warrior account. Subscribing may reveal an interest in prayer.</p>
<p>We do not send your name, prayer history, reminder choices or examination marks to the notification services. We do not use Google Analytics for announcements. An announcement can appear on your lock screen. Delivery and timing can vary.</p>
<p>Turn announcements off in the app while connected to stop future updates. A message already on its way may still arrive. Unsubscribing does not guarantee immediate removal of installation records. See <a target="_blank" rel="noopener noreferrer" href="https://firebase.google.com/support/privacy">Firebase’s privacy and retention information</a> and <a target="_blank" rel="noopener noreferrer" href="https://www.apple.com/legal/privacy/">Apple’s privacy policy</a> for how the services handle data.</p>
<h2>Use and retention</h2>
<p>We use network requests to deliver content and optional announcements, maintain reliability and protect the service. We do not sell personal data or use it for cross-app advertising. Hosting and voice providers may process technical logs under their service agreements. Reusable audio may be kept until removed or replaced. Local settings remain until you change them or delete app data.</p>
<h2>Contact and choices</h2>
<p>If you email us, we use your address and message to handle your request. To ask about access, correction or deletion, contact ${link}. Please avoid sending private prayer or confession details.</p>`);
page('support','Help with Prayer Warrior',`
<p>Email ${link} for help. Include your phone model, system version and the step where you got stuck. Please leave out personal prayer and confession details.</p>
<h2>Resume a Rosary</h2><p>Open Pray, select The Rosary and choose the same mysteries and length. Tap Carry on when a saved place is available.</p>
<h2>Choose reminder days</h2>
<p>In Settings, check a prayer and choose a time. All seven days start selected. Tap any day to turn it off or back on. Leave at least one day selected, then tap Save reminders and allow notifications if asked. Tap the reminder to open that prayer.</p>
<p>To stop a reminder, uncheck the prayer and save. To keep the prayer name private, turn off “Show prayer names on my lock screen” and save. Your phone may still show the app name.</p>
<h2>Add a prayer widget</h2>
<p>Open Prayer Warrior once with a connection. Press and hold an empty area of your Home Screen, choose Widgets, then find Prayer Warrior. Choose Today, Prayer for this hour or Your day. On iPhone you can also choose Today’s Gospel, or add Feast line and Next prayer while customizing the Lock Screen.</p>
<p>Tap a box in Your day to mark or unmark a prayer on Android or iOS 17 and later. Open the app to see your changes. On earlier iPhone software, tap through to Today. The suggested prayer follows the local clock, independently of reminders. Open the app online again if a day is missing.</p>
<h2>Choose announcements</h2>
<p>Where available, use the separate announcements control in Settings to opt in or out on this device. Connect to the internet and wait for the change to finish. You can keep prayer reminders on either way. If a change fails, reconnect and try again.</p>
<h2>If an alert is missing</h2>
<p>Check notification permission, Focus or Do Not Disturb, your time zone and the selected days. Battery saving may delay reminders on Galaxy. Announcements need an internet connection. Delivery is not guaranteed.</p>
<h2>Missing readings or audio</h2><p>Daily readings, the Hours and cloud voices need a connection. Reconnect, reopen the screen and check the device date and volume. The Rosary and other bundled prayers are available without a connection.</p>
<h2>Keep your place</h2><p>Prayer progress and playlists are stored on this device. Deleting the app and its data will remove them. Contact support before reinstalling if you need help.</p>`);
