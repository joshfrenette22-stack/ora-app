import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('.stage/out');
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.txt':'text/plain','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.jpg':'image/jpeg','.avif':'image/avif'};
const server=createServer((req,res)=>{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const asset=resolve(root,'.'+(extname(path)?path:'/index.html'));
  if(!asset.startsWith(root+'/') || !existsSync(asset)){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',(types[extname(asset)]||'application/octet-stream')+(asset.endsWith('.html')?'; charset=utf-8':''));
  res.end(readFileSync(asset));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
  browser=await chromium.launch({channel:'chrome',headless:true});

  for(const [name,width,height,scale] of [['iphone',440,956,3],['galaxy',360,780,3]]) {
    const responses=new Map();
    let offline=false;
    const issues=[];
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:scale,isMobile:true,hasTouch:true,locale:'en-US',timezoneId:'America/Denver',serviceWorkers:'block'});
    page.setDefaultTimeout(10000);
    // Test the installed-app JS paths without claiming OS delivery or device coverage.
    await page.addInitScript(platform=>{
      if(platform==='iphone') window.webkit={messageHandlers:{bridge:{}}};
      else window.androidBridge={};
      window.scheduled=[];
      window.allowAlerts=false;
      window.permissionRequests=0;
      window.news=false;
      window.newsChoices=[];
      window.listeners={};
      window.Capacitor={
        PluginHeaders:[
          {name:'CapacitorHttp',methods:[{name:'get',rtype:'promise'}]},
          {name:'App',methods:[{name:'getLaunchUrl',rtype:'promise'},{name:'addListener',rtype:'callback'},{name:'removeListener',rtype:'promise'}]},
          {name:'PrayerAnnouncements',methods:['status','setEnabled'].map(name=>({name,rtype:'promise'}))},
          {name:'LocalNotifications',methods:['requestPermissions','schedule','cancel','addListener','removeListener'].map(name=>({name,rtype:name==='addListener'?'callback':'promise'}))}
        ],
        nativeCallback:(_plugin,_method,data,cb)=>{window.listeners[data.eventName]=cb;return data.eventName;},
        nativePromise:async(plugin,method,data)=>{
          if(plugin==='PrayerAnnouncements'){
            if(method==='setEnabled'){window.news=data.enabled;window.newsChoices.push(data.enabled);}
            return {available:true,enabled:window.news};
          }
          if(plugin==='App' && method==='getLaunchUrl')return {url:sessionStorage.getItem('launchURL')};
          if(plugin==='CapacitorHttp'){
            const res=await fetch(data.url);
            return {status:res.status,data:res.status===204?'':await res.json(),headers:{}};
          }
          if(method==='requestPermissions'){
            window.permissionRequests++;
            return {display:window.allowAlerts?'granted':'denied'};
          }
          if(method==='schedule')window.scheduled=data.notifications;
          if(method==='cancel')window.scheduled=window.scheduled.filter(n=>!data.notifications.some(x=>x.id===n.id));
          return {};
        }
      };
    },name);
    page.on('pageerror',e=>issues.push(e.message));
    page.on('response',r=>{if(r.status()>=400 && r.url().startsWith(url)) issues.push(r.status()+' '+r.url());});
    await page.route('**/*',async route=>{
      const req=route.request(), u=new URL(req.url());
      if(u.origin===url && !u.pathname.startsWith('/api/')) return route.continue();
      if(u.origin!=='https://ora-app-theta.vercel.app'||!['/api/saints','/api/readings','/api/today','/api/tts','/api/hours','/api/calendar'].includes(u.pathname)||req.method()!=='GET'||(u.pathname==='/api/tts'&&!u.searchParams.has('probe'))){
        issues.push('Unexpected request: '+u.pathname);return route.abort();
      }
      if(offline) return route.abort();
      if(!responses.has(u.href)) responses.set(u.href,route.fetch({timeout:15000,maxRedirects:0}));
      const response=await responses.get(u.href);
      if(!response.ok() && u.pathname!=='/api/tts') issues.push(response.status()+' '+u.pathname);
      return route.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':url}});
    });
    const dir='artifacts/previews/'+name;
    mkdirSync(dir,{recursive:true});
    const shot=async id=>{
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(450);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' horizontal overflow');
      await page.screenshot({path:dir+'/'+id+'.png',animations:'disabled'});
      console.log(name,id,page.url().slice(url.length),(await page.locator('body').innerText()).slice(0,95).replaceAll('\n',' '));
    };
    const go=async path=>{await page.locator('a[href="'+path+'/"]:visible, a[href="'+path+'"]:visible').first().click();await page.waitForURL(url+path+'/');};
    const button=name=>page.getByRole('button',{name,exact:true});
    await page.goto(url,{waitUntil:'networkidle'});
    await button('Open the book').click();
    await page.getByRole('textbox',{name:'Your first name'}).fill('Guest');
    await button('Continue').click();
    await page.getByRole('group',{name:'Night pages'}).waitFor();
    await button('Continue').click();
    const reminders=page.getByRole('dialog').filter({hasText:'Prayer reminders'});
    await reminders.waitFor();
    assert.equal(await reminders.locator('a[href*="/api/reminders"]').count(),0);
    await reminders.getByRole('button',{name:'Continue',exact:true}).click();
    await button('Not now').click();
    await page.getByRole('dialog').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>window.permissionRequests),0);
    assert.deepEqual(await page.evaluate(()=>window.newsChoices),[]);
    assert.equal(await page.evaluate(()=>window.scheduled.length),0);
    await shot('01-today');
    await go('/pray'); await shot('02-pray');
    await go('/rosary'); await page.getByText('One decade',{exact:true}).first().click(); await page.getByText('In silence',{exact:true}).first().click();
    await page.getByRole('button',{name:'Begin',exact:true}).click();
    await page.getByRole('button',{name:'Next',exact:true}).click();
    await shot('03-rosary');
    await button('Close and keep my place').click();
    await page.getByRole('button',{name:'Carry on'}).waitFor();
    await go('/readings'); await page.waitForLoadState('networkidle'); await page.waitForTimeout(1200); await shot('04-readings');
    await page.getByRole('button',{name:'Settings',exact:true}).first().click();
    await page.getByText('Prayer reminders',{exact:true}).waitFor();
    await page.getByText('Privacy and support').click();
    await page.getByRole('button',{name:'Full privacy policy'}).click();
    await page.frameLocator('dialog iframe').getByText('What stays on your device').waitFor();
    await page.getByRole('button',{name:'Close document'}).click();
    await page.getByText('Privacy and support').click();
    const nameField=page.getByRole('textbox',{name:'Your first name'});
    assert.equal(await nameField.inputValue(),'Guest');
    await nameField.fill('Test');
    await page.getByRole('button',{name:'Save',exact:true}).click();
    assert.equal(await page.evaluate(()=>localStorage.getItem('ora_user_name')),'Test');
    await nameField.fill('');await page.getByRole('button',{name:'Save',exact:true}).click();
    assert.equal(await page.evaluate(()=>localStorage.getItem('ora_user_name')),null);
    const announcements=page.getByRole('checkbox',{name:'Receive occasional updates'});
    await announcements.waitFor();
    assert.equal(await announcements.isChecked(),false);
    await announcements.click();
    await page.getByText(/Allow notifications in your phone settings to receive announcements/).waitFor();
    assert.deepEqual(await page.evaluate(()=>window.newsChoices),[]);
    await page.getByRole('checkbox',{name:'Morning Prayer'}).check();
    await page.getByRole('button',{name:'Save reminders'}).click();
    await page.getByText(/Allow notifications in your phone settings, then save/).waitFor();
    assert.equal(await page.evaluate(()=>window.scheduled.length),0);
    await page.evaluate(()=>{window.allowAlerts=true;});
    await page.getByRole('button',{name:'Save reminders'}).click();
    await page.getByText('Daily reminders saved on this phone.').waitFor();
    assert.deepEqual(await page.evaluate(()=>window.scheduled.map(n=>[n.extra.prayer,n.schedule.on.hour,n.schedule.on.minute,n.isExactNotification])),[['morning',7,0,false]]);
    assert.equal(await page.evaluate(()=>window.scheduled[0].body),'Time to pray.');
    assert.deepEqual(await page.evaluate(()=>window.newsChoices),[]);
    for(const day of ['Tuesday','Thursday','Saturday','Sunday']) await page.getByRole('button',{name:day,exact:true}).click();
    await page.getByRole('button',{name:'Save reminders'}).click();
    await page.getByText('Reminders saved for your chosen days.').waitFor();
    assert.deepEqual(await page.evaluate(()=>window.scheduled.map(n=>n.schedule.on.weekday)),[2,4,6]);
    await announcements.click();
    await page.getByText(/Announcements are on/).waitFor();
    await announcements.click();
    await page.getByText(/Announcements are off/).waitFor();
    assert.deepEqual(await page.evaluate(()=>window.newsChoices),[true,false]);
    assert.equal(await page.evaluate(()=>window.scheduled.length),3);
    await page.getByRole('checkbox',{name:'Morning Prayer'}).uncheck();
    await page.getByRole('button',{name:'Save reminders'}).click();
    await page.getByText('All daily reminders are off.').waitFor();
    assert.equal(await page.evaluate(()=>window.scheduled.length),0);
    await page.evaluate(()=>window.listeners.appUrlOpen({url:'prayerwarrior://prayer/https://example.org'}));
    assert.equal(new URL(page.url()).pathname,'/settings/');
    await page.evaluate(()=>window.listeners.appUrlOpen({url:'prayerwarrior://prayer/mercy'}));
    await page.waitForURL(url+'/divine-mercy/');
    await page.evaluate(()=>window.listeners.localNotificationActionPerformed({notification:{extra:{prayer:'night'}}}));
    await page.waitForURL(url+'/hours/?hour=night');
    await page.evaluate(()=>sessionStorage.setItem('launchURL','prayerwarrior://prayer/rosary'));
    await page.goto(url);
    await page.waitForURL(url+'/rosary/');
    await button('Carry on').waitFor();
    assert.equal(await button('Open the book').count(),0);
    await page.evaluate(()=>sessionStorage.removeItem('launchURL'));
    offline=true;
    await go('/pray'); await go('/rosary'); await page.getByText('One decade',{exact:true}).first().waitFor();
    await page.getByRole('button',{name:'Carry on'}).waitFor();
    await go('/pray'); await go('/playlist');
    await button('Add your first prayer').click();
    await page.getByRole('dialog',{name:'Add a Prayer'}).getByRole('button',{name:/^Our Father\b/}).click();
    await button('Add one prayer').click();
    await button('Take Our Father out').waitFor();
    // Reopen from the app shell with networking still unavailable.
    await page.goto(url);
    await page.getByRole('heading',{name:'You can still pray'}).waitFor();
    await go('/pray'); await go('/playlist');
    await button('Take Our Father out').click();
    await button('Add your first prayer').waitFor();
    assert.deepEqual(issues,[]);
    console.log(name,'PASS · welcome, local name, widget startup and resume, alert opening, opt-in and opt-out, chosen days and cancellation, offline Rosary resume and playlist');
    await page.close();
  }
}finally{await browser?.close();server.closeAllConnections();server.close();}
