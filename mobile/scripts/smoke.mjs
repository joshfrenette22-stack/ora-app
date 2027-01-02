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
    let offline=false;
    const issues=[];
    // Each call is a newly installed phone: its own storage, the same fakes and network rules.
    const open=async()=>{
    const responses=new Map();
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
      window.book = {pending:[],requests:[],days:[],done:[],spoken:[]};
      window.Capacitor={
        PluginHeaders:[
          {name:'MissalWidgets',methods:['sync','publicDay'].map(name=>({name,rtype:'promise'}))},
          {name:'CapacitorHttp',methods:[{name:'get',rtype:'promise'}]},
          {name:'App',methods:[{name:'getLaunchUrl',rtype:'promise'},{name:'addListener',rtype:'callback'},{name:'removeListener',rtype:'promise'}]},
          {name:'PrayerAnnouncements',methods:['status','setEnabled'].map(name=>({name,rtype:'promise'}))},
          {name:'LocalNotifications',methods:['requestPermissions','schedule','cancel','addListener','removeListener'].map(name=>({name,rtype:name==='addListener'?'callback':'promise'}))}
        ],
        nativeCallback:(_plugin,_method,data,cb)=>{window.listeners[data.eventName]=cb;return data.eventName;},
        nativePromise:async(plugin,method,data)=>{
          if(plugin==='MissalWidgets') {
            const book=window.book;
            if(method==='publicDay') {
              book.requests.push(data);
              const res=await fetch('https://ora-app-theta.vercel.app'+data.endpoint+'?date='+data.date);
              if(!res.ok) throw Error('no public day');
              return {body:await res.text()};
            }
            book.iso=data.iso;
            book.done=data.done;
            book.pending=book.pending.filter(x=>!data.ack.includes(x.id));
            if(data.days) book.days=data.days;
            return {changes:book.pending};
          }
          if(plugin==='PrayerAnnouncements'){
            if(method==='setEnabled'){window.news=data.enabled;window.newsChoices.push(data.enabled);}
            return {available:true,enabled:window.news};
          }
          if(plugin==='App' && method==='getLaunchUrl')return {url:sessionStorage.getItem('launchURL')};
          if(plugin==='CapacitorHttp'){
            const u=new URL(data.url);
            if(u.pathname==='/api/tts' && u.searchParams.has('text')) {
              window.book.spoken.push(u.searchParams.get('text'));
              return {status:403,data:''}; // No generated audio or provider calls.
            }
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
      // A voice preview is an audio element pointed at the service. See it asked for; play nothing.
      if(u.origin==='https://ora-app-theta.vercel.app'&&u.pathname==='/api/tts'&&u.searchParams.has('text')&&req.resourceType()==='media') return route.abort();
      if(u.origin!=='https://ora-app-theta.vercel.app'||!['/api/saints','/api/readings','/api/today','/api/tts','/api/hours','/api/calendar'].includes(u.pathname)||req.method()!=='GET'||(u.pathname==='/api/tts'&&!u.searchParams.has('probe'))){
        issues.push('Unexpected request: '+u.pathname);return route.abort();
      }
      if(offline) return route.abort();
      if(!responses.has(u.href)) responses.set(u.href,route.fetch({timeout:15000,maxRedirects:0}));
      const response=await responses.get(u.href);
      if(!response.ok() && u.pathname!=='/api/tts') issues.push(response.status()+' '+u.pathname);
      return route.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':url}});
    });
    return page;
    };
    // The welcome as far as its reminders step. The phone is asked nothing on the way.
    const toReminders=async page=>{
      const button=name=>page.getByRole('button',{name,exact:true});
      await page.goto(url,{waitUntil:'networkidle'});
      await button('Open the app').click();
      await page.getByRole('textbox',{name:'Your first name'}).fill('Guest');
      await button('Continue').click();
      await page.getByRole('group',{name:'Night pages'}).waitFor();
      await button('Continue').click();
      const step=page.getByRole('dialog',{name:'Before you begin, step 3 of 5'});
      await step.getByRole('img',{name:'Step 3 of 5'}).waitFor();
      assert.equal(await step.locator('a[href*="/api/reminders"]').count(),0);
      assert.deepEqual(await step.getByRole('checkbox',{checked:true}).allInnerTexts().then(rows=>rows.map(row=>row.split('\n')[0])),['Morning Prayer','The Angelus','Night Prayer']);
      assert.equal(await page.evaluate(()=>window.permissionRequests),0);
      return step;
    };
    const kept=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('pw-local-reminders-v2')));
    // Setup with reminders refused, then allowed. Either way the voice is chosen and heard,
    // and the account page is opened from setup and left without signing in.
    for(const allowed of [false,true]){
      const page=await open();
      const button=name=>page.getByRole('button',{name,exact:true});
      const step=await toReminders(page);
      await page.evaluate(ok=>{window.allowAlerts=ok;},allowed);
      await step.getByRole('checkbox',{name:/^The Angelus/}).click();
      await step.getByRole('checkbox',{name:/^The Rosary/}).click();
      await button('Yes, remind me').click();
      if(!allowed){
        await step.getByText(/Notifications are off for Prayer Warrior, so no reminders were set/).waitFor();
        assert.equal(await button('Yes, remind me').count(),0);
        await button('Continue').click();
      }
      const voices=page.getByRole('dialog',{name:'Before you begin, step 4 of 5'});
      await voices.getByRole('img',{name:'Step 4 of 5'}).waitFor();
      assert.equal(await page.evaluate(()=>window.permissionRequests),1);
      assert.deepEqual(await page.evaluate(()=>window.scheduled.map(n=>[n.id,n.extra.prayer,n.schedule.on.hour,n.schedule.on.minute,n.schedule.on.weekday??null,n.body,n.isExactNotification])),
        allowed?[[8100,'morning',7,0,null,'Time to pray.',false],[8103,'rosary',19,0,null,'Time to pray.',false],[8104,'night',21,0,null,'Time to pray.',false]]:[]);
      const saved=await kept(page);
      if(allowed) assert.deepEqual([Object.keys(saved.choices),Object.keys(saved.off),saved.showNames],[['morning','rosary','night'],['angelus','mercy'],false]);
      else assert.equal(saved,null);
      await voices.getByRole('radio',{name:/^Raphael/}).click();
      assert.equal(await page.evaluate(()=>localStorage.getItem('ora-voice')),'en-US-Neural2-J');
      const [preview]=await Promise.all([page.waitForRequest(r=>new URL(r.url()).pathname==='/api/tts'),button('Hear Raphael').click()]);
      const asked=new URL(preview.url());
      assert.deepEqual([asked.origin,asked.searchParams.get('voice'),!!asked.searchParams.get('text'),preview.resourceType()],['https://ora-app-theta.vercel.app','en-US-Neural2-J',true,'media']);
      await button('Continue').click();
      await page.getByRole('dialog',{name:'Before you begin, step 5 of 5'}).getByRole('img',{name:'Step 5 of 5'}).waitFor();
      await button('Continue without an account').waitFor();
      await button('Sign in or create an account').click();
      await page.waitForURL(url+'/settings/account/');
      await page.getByRole('dialog').waitFor({state:'hidden'});
      await page.getByRole('heading',{name:'Your account',exact:true}).waitFor();
      await page.getByRole('link',{name:'Continue without signing in'}).click();
      await page.getByRole('dialog',{name:'Before you begin: a short tour'}).waitFor();
      await button('Not now').click();
      await page.getByRole('dialog').waitFor({state:'hidden'});
      await page.waitForURL(url+'/');
      assert.deepEqual(await page.evaluate(()=>window.newsChoices),[]);
      if(allowed){
        // Settings shows what setup saved, through the same card.
        await button('Settings').first().click();
        const picker=page.getByRole('group',{name:'Prayer reminders'});
        await picker.getByLabel('Time for Morning Prayer').waitFor();
        for(const [prayer,on] of [['Morning Prayer',true],['The Angelus',false],['Divine Mercy Chaplet',false],['The Rosary',true],['Night Prayer',true]])
          assert.equal(await picker.getByRole('checkbox',{name:prayer,exact:true}).isChecked(),on,prayer);
        assert.equal(await picker.getByLabel('Time for The Rosary').inputValue(),'19:00');
        assert.equal(await picker.getByRole('checkbox',{name:'Show prayer names on my lock screen'}).isChecked(),false);
      }
      assert.deepEqual(issues,[]);
      console.log(name,'PASS · setup with reminders '+(allowed?'allowed: three scheduled and shown in Settings':'refused: said so, nothing scheduled')+', voice chosen and heard, account page opened and left');
      await page.close();
    }
    const page=await open();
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
    // Setup with reminders and the account both skipped: nothing is asked, kept or sent.
    await toReminders(page);
    await shot('00-reminders');
    await button('No reminders').click();
    await page.getByRole('dialog',{name:'Before you begin, step 4 of 5'}).waitFor();
    await shot('00-voice');
    await button('Continue').click();
    await page.getByRole('dialog',{name:'Before you begin, step 5 of 5'}).waitFor();
    await shot('00-account');
    await button('Continue without an account').click();
    await button('Not now').click();
    await page.getByRole('dialog').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>window.permissionRequests),0);
    assert.equal(await kept(page),null);
    assert.deepEqual(await page.evaluate(()=>window.newsChoices),[]);
    assert.equal(await page.evaluate(()=>window.scheduled.length),0);
    await shot('01-today');
    // Exercise the same clearance on a flush screen, an inset screen and
    // a phone with a three-button system bar. Never leave a test override.
    for (const inset of [0,20,48]) {
      const layout=await page.evaluate(bottom=>{
        const root=document.documentElement;
        root.style.setProperty('--pw-tab-inset',bottom+'px');
        try {
          const nav=document.querySelector('.pw-bottomnav');
          const bar=nav.getBoundingClientRect();
          // The icon and name stand midway between the bar's line and the home indicator (globals.css).
          const gap=(65-40-Math.min(Math.max(bottom-13,0),11))/2;
          const tabs=Array.from(nav.querySelectorAll('a'),tab=>{
            const rect=tab.getBoundingClientRect();
            const label=tab.querySelector('.pw-navlabel').getBoundingClientRect();
            return rect.height>=44 && rect.width>=44 && label.right<=rect.right &&
              label.left>=rect.left && Math.abs(innerHeight-label.bottom-bottom-gap)<1 &&
              tab.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
          });
          return {tabs,flush:bar.bottom===innerHeight,
            clear:Math.abs(parseFloat(getComputedStyle(document.querySelector('.pw-scroll')).paddingBottom)-bar.height)<1};
        } finally {root.style.removeProperty('--pw-tab-inset');}
      },inset);
      assert.deepEqual(layout,{tabs:[true,true,true,true,true],flush:true,clear:true},name+' bottom menu at '+inset+'px');
    }
    await page.waitForFunction(()=>window.book.days.length===2);
    const book=await page.evaluate(()=>window.book);
    assert.equal(book.requests.length,4);
    assert.equal(book.days[0].date,book.iso);
    assert.notEqual(book.days[1].date,book.iso);
    for (const req of book.requests) {
      assert.deepEqual(Object.keys(req).sort(),['date','endpoint']);
      assert(['/api/readings','/api/today'].includes(req.endpoint));
      assert(/^\d{4}-\d{2}-\d{2}$/.test(req.date));
    }
    assert(book.days[0].gospelText.length>0 && book.days[0].gospelText.length<=331);
    const tick=button('The Rosary: mark as prayed');
    await tick.click();
    await page.waitForFunction(()=>window.book.done.includes('rosary'));
    await page.evaluate(()=>{
      const iso=window.book.iso;
      const days=JSON.parse(localStorage.getItem('ora-journey'));
      days[iso].seconds=47;
      localStorage.setItem('ora-journey',JSON.stringify(days));
      window.book.pending=[{id:'a',iso,key:'rosary',on:false},{id:'b',iso,key:'hours',on:true}];
      window.listeners.appStateChange({isActive:true});
    });
    await page.waitForFunction(()=>!window.book.pending.length && window.book.done.includes('hours'));
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ora-journey'))[window.book.iso]),{done:['hours'],seconds:47});
    await page.getByRole('button',{name:'The Rosary: mark as prayed',pressed:false}).waitFor();
    await page.getByRole('button',{name:'The Hours: mark as prayed',pressed:true}).waitFor();
    await button('The Hours: mark as prayed').click();
    await page.waitForFunction(()=>window.book.done.length===0);
    for (const [section, label] of [['first','First Reading'],['psalm','Psalm'],['gospel','Gospel']]) {
      await page.locator('.td-rows a[href*="section='+section+'"]').click();
      await page.getByRole('tab',{name:label,exact:true,selected:true}).waitFor();
      await page.locator('.pw-bottomnav a[href="/"]').click();
      await page.locator('.td-page[data-on]').waitFor();
    }
    console.log(name,'PASS · all three Today citations open their own Mass reading');
    await go('/pray'); await shot('02-pray');
    await go('/rosary'); await page.getByText('One decade',{exact:true}).first().click(); await page.getByText('In silence',{exact:true}).first().click();
    await page.getByRole('button',{name:'Begin',exact:true}).click();
    await page.getByRole('button',{name:'Next',exact:true}).click();
    await shot('03-rosary');
    await button('Close and keep my place').click();
    await page.getByRole('button',{name:'Carry on'}).waitFor();
    await go('/readings'); await page.waitForLoadState('networkidle'); await page.waitForTimeout(1200); await shot('04-readings');
    await page.getByRole('button',{name:'Settings',exact:true}).first().click();
    await page.getByRole('group',{name:'Prayer reminders'}).waitFor();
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
    const announcements=page.getByRole('checkbox',{name:'Send me news about Prayer Warrior'});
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
    await page.getByRole('status').filter({hasText:/Announcements are off/}).waitFor();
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
    const widget=key=>page.evaluate(k=>window.listeners.appUrlOpen({url:'prayerwarrior://prayer/'+k}),key);
    await widget('evening');
    await page.waitForURL(url+'/hours/?hour=evening');
    await page.getByRole('heading',{name:'Vespers',exact:true}).first().waitFor();
    await widget('readings');
    const gospelTab=page.getByRole('tab',{name:'Gospel',selected:true});
    await gospelTab.waitFor();
    assert.deepEqual(await page.evaluate(()=>window.book.spoken),[]);
    await widget('listen');
    await page.waitForFunction(()=>window.book.spoken.length>0);
    assert.match(await page.evaluate(()=>window.book.spoken[0]),/Gospel/i);
    await gospelTab.waitFor();
    await widget('today');
    await page.waitForURL(url+'/');
    await page.evaluate(()=>sessionStorage.setItem('launchURL','prayerwarrior://prayer/rosary'));
    await page.goto(url);
    await page.waitForURL(url+'/rosary/');
    await button('Carry on').waitFor();
    assert.equal(await button('Open the app').count(),0);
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
    // A retired entry must not offset edits on the next prayer or its duplicates.
    await page.evaluate(()=>localStorage.setItem('ora-playlist',JSON.stringify(['retired-id','our-father','hail-mary','our-father'])));
    await page.goto(url);
    await go('/pray'); await go('/playlist');
    const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ora-playlist')));
    await button('Move Hail Mary up').click();
    assert.deepEqual(await saved(),['hail-mary','our-father','our-father']);
    await button('Move Hail Mary down').click();
    await button('Take Hail Mary out').click();
    assert.deepEqual(await saved(),['our-father','our-father']);
    assert.deepEqual(issues,[]);
    console.log(name,'PASS · setup skipped, local name, two-way ticks, widget day requests, Gospel read and listen, widget startup and resume, alert opening, opt-in and opt-out, chosen days and cancellation, offline Rosary resume and playlist');
    await page.close();
  }
}finally{await browser?.close();server.closeAllConnections();server.close();}
