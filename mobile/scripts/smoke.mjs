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
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:scale,isMobile:true,hasTouch:true,locale:'en-US',timezoneId:'America/Denver'});
    page.setDefaultTimeout(10000);
    // Test the installed-app JS paths without claiming OS delivery or device coverage.
    await page.addInitScript(platform=>{
      if(platform==='iphone') window.webkit={messageHandlers:{bridge:{}}};
      else window.androidBridge={};
      window.scheduled=[];
      window.allowAlerts=false;
      window.Capacitor={
        PluginHeaders:[
          {name:'CapacitorHttp',methods:[{name:'get',rtype:'promise'}]},
          {name:'LocalNotifications',methods:['requestPermissions','schedule','cancel','addListener','removeListener'].map(name=>({name,rtype:name==='addListener'?'callback':'promise'}))}
        ],
        nativeCallback:(_plugin,_method,_data,cb)=>{window.onNotice=cb;return 'test';},
        nativePromise:async(plugin,method,data)=>{
          if(plugin==='CapacitorHttp'){
            const res=await fetch(data.url);
            return {status:res.status,data:res.status===204?'':await res.json(),headers:{}};
          }
          if(method==='requestPermissions')return {display:window.allowAlerts?'granted':'denied'};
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
      if(u.origin===url) return route.continue();
      if(offline) return route.abort();
      if(u.origin!=='https://ora-app-theta.vercel.app'||!['/api/saints','/api/readings','/api/today','/api/tts','/api/hours','/api/calendar'].includes(u.pathname)||req.method()!=='GET'||(u.pathname==='/api/tts'&&!u.searchParams.has('probe'))){
        issues.push('Unexpected request: '+u.pathname);return route.abort();
      }
      if(!responses.has(u.href)) responses.set(u.href,route.fetch({timeout:15000}));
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
    await page.goto(url,{waitUntil:'networkidle'});
    await page.waitForTimeout(2700);
    await shot('01-today');
    await go('/pray'); await shot('02-pray');
    await go('/rosary'); await page.getByText('One decade',{exact:true}).first().click(); await page.getByText('In silence',{exact:true}).first().click();
    await page.getByRole('button',{name:'Begin',exact:true}).click();
    await page.getByRole('button',{name:'Next',exact:true}).click();
    await shot('03-rosary');
    await page.getByRole('button',{name:'Leave and keep my place'}).click();
    await page.getByRole('button',{name:'Carry on'}).waitFor();
    await go('/readings'); await page.waitForLoadState('networkidle'); await page.waitForTimeout(1200); await shot('04-readings');
    await page.getByRole('button',{name:'Settings',exact:true}).first().click();
    await page.getByText('Daily prayer reminders').waitFor();
    await page.getByText('Privacy and support').click();
    await page.getByRole('button',{name:'Full privacy policy'}).click();
    await page.frameLocator('dialog iframe').getByText('What stays on your device').waitFor();
    await page.getByRole('button',{name:'Close document'}).click();
    await page.getByText('Privacy and support').click();
    const nameField=page.locator('#ora-name');
    await nameField.fill('Test');
    await page.getByRole('button',{name:'Save',exact:true}).click();
    assert.equal(await page.evaluate(()=>localStorage.getItem('ora_user_name')),'Test');
    await nameField.fill('');await page.getByRole('button',{name:'Save',exact:true}).click();
    await page.getByRole('checkbox',{name:'Morning Prayer'}).check();
    await page.getByRole('button',{name:'Save reminders'}).click();
    await page.getByText(/Allow notifications in your phone settings/).waitFor();
    assert.equal(await page.evaluate(()=>window.scheduled.length),0);
    await page.evaluate(()=>{window.allowAlerts=true;});
    await page.getByRole('button',{name:'Save reminders'}).click();
    await page.getByText('Daily reminders saved on this phone.').waitFor();
    assert.deepEqual(await page.evaluate(()=>window.scheduled.map(n=>[n.extra.prayer,n.schedule.on.hour,n.schedule.on.minute,n.isExactNotification])),[['morning',7,0,false]]);
    await page.getByRole('checkbox',{name:'Morning Prayer'}).uncheck();
    await page.getByRole('button',{name:'Save reminders'}).click();
    await page.getByText('All daily reminders are off.').waitFor();
    assert.equal(await page.evaluate(()=>window.scheduled.length),0);
    offline=true;
    await go('/pray'); await go('/rosary'); await page.getByText('One decade',{exact:true}).first().waitFor();
    await page.getByRole('button',{name:'Carry on'}).waitFor();
    await go('/pray'); await go('/playlist');
    await page.waitForTimeout(400);
    assert.deepEqual(issues,[]);
    console.log(name,'PASS · local name, mock permission denial, scheduling and cancellation, offline Rosary resume and playlist');
    await page.close();
  }
}finally{await browser?.close();server.closeAllConnections();server.close();}
