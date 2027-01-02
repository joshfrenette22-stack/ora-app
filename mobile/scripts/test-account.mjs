// From mobile/: node scripts/test-account.mjs after building the native export.
// Only loopback assets are served. The native browser, vault, Auth and deletion
// service are all fakes. Never use an existing Chrome profile or a real account.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const root = resolve('.stage/out');
assert(existsSync(root + '/settings/account/index.html'), 'Build the mobile export first');
const types = {'.js':'text/javascript','.css':'text/css','.html':'text/html','.txt':'text/plain','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = resolve(root, '.' + (extname(path) ? path : path + '/index.html'));
  if (!file.startsWith(root + '/') || !existsSync(file)) return res.writeHead(404).end();
  res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
  res.end(readFileSync(file));
});
const auth = 'https://uncflxmdzoiqyfmoumpc.supabase.co/auth/v1';
const callback = 'com.joshfrenette.prayerwarrior://auth/callback';
const journey = JSON.stringify({'2026-12-31': {done:['rosary'], seconds:127}});
const verifier = 'v'.repeat(43), challenge = 'c'.repeat(43);
// Shaped like the real thing, since setting a session reads the day it ends.
const part = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const access = [part({alg:'HS256',typ:'JWT'}), part({exp:Math.floor(Date.now() / 1000) + 3600}), 'simulated-access-only-00'].join('.');
const email = 'long-address-for-mobile-layout-verification@example.invalid';

async function check(browser, url, platform, width, height) {
  const page = await browser.newPage({viewport:{width,height}, isMobile:true, hasTouch:true, serviceWorkers:'block'});
  page.setDefaultTimeout(7000);
  const issues = [], vault = new Map(), seen = [];
  let scenario = 'cancel', provider, user, deleteStatus = 503, letter = 'sent';
  const secret = 'simulated-password';
  page.on('pageerror', error => issues.push(error.message));
  const mock = async (plugin, method, data) => {
    if (plugin === 'App' || plugin === 'LocalNotifications') return {};
    if (plugin === 'PrayerAccount') {
      if (method === 'prepare') {
        vault.set('pw-auth-code-verifier', JSON.stringify(verifier));
        return {challenge};
      }
      if (method === 'open') {
        const dest = new URL(data.url);
        provider = dest.searchParams.get('provider');
        assert.equal(dest.origin + dest.pathname, auth + '/authorize');
        assert.deepEqual(Object.fromEntries(dest.searchParams), {provider,redirect_to:callback,code_challenge:challenge,code_challenge_method:'s256'});
        assert(['google','apple'].includes(provider));
        seen.push('open-' + provider);
        if (scenario === 'cancel') return {cancelled:true};
        if (scenario === 'bad') return {url:callback + '?code=test&code=second'};
        return {url:callback + '?code=simulated-' + provider};
      }
      assert(['pw-auth', 'pw-auth-code-verifier'].includes(data.key));
      if (method === 'read') return {value:vault.get(data.key) ?? null};
      if (method === 'write') { vault.set(data.key, data.value); return {}; }
      if (method === 'remove') { vault.delete(data.key); return {}; }
    }
    if (plugin === 'CapacitorHttp' && method === 'post') {
      assert.equal(data.url, 'https://ora-app-theta.vercel.app/api/account/delete');
      assert.equal(data.disableRedirects, true);
      assert.equal(data.headers.Authorization, 'Bearer ' + access);
      assert.equal(data.data, undefined);
      assert.equal(seen.at(-1), 'verify');
      seen.push('delete-' + deleteStatus);
      return {status:deleteStatus, data:'', headers:{}};
    }
    throw Error('Unexpected native method ' + plugin + '.' + method);
  };
  await page.exposeFunction('fakeNative', async (...args) => {
    try { return await mock(...args); }
    catch (e) { issues.push(e.message); throw e; }
  });
  await page.addInitScript(({platform,journey}) => {
    if (!sessionStorage.getItem('started')) {
      localStorage.setItem('ora-journey', journey);
      sessionStorage.setItem('started','1');
    }
    if (platform === 'iphone') window.webkit = {messageHandlers:{bridge:{}}};
    else window.androidBridge = {};
    window.Capacitor = {
      PluginHeaders: Object.entries({
        App:['getLaunchUrl','addListener','removeListener'],
        LocalNotifications:['addListener','removeListener'],
        PrayerAccount:['prepare','open','read','write','remove'],
        CapacitorHttp:['post'],
      }).map(([name, methods]) => ({name,methods:methods.map(name=>({name,rtype:name==='addListener'?'callback':'promise'}))})),
      nativeCallback:(_plugin,_method,data)=> data.eventName,
      nativePromise:async (...args) => {
        const result = await window.fakeNative(...args);
        if (result.cancelled) throw Object.assign(Error('Canceled'), {code:'CANCELLED'});
        return result;
      },
    };
  }, {platform,journey});

  await page.context().route('**/*', async route => {
    const req = route.request(), u = new URL(req.url());
    if (u.origin === url && ['GET','HEAD'].includes(req.method()) && !u.pathname.startsWith('/api/')) return route.continue();
    const headers = {'access-control-allow-origin':url, 'access-control-allow-headers':'*', 'access-control-allow-methods':'GET, PUT, POST, OPTIONS'};
    try {
      if (u.origin !== new URL(auth).origin) throw Error('Unexpected ' + req.method() + ' ' + u.pathname);
      if (req.method() === 'OPTIONS') return route.fulfill({status:204,headers});
      const action = req.method() + ' ' + u.pathname;
      if (action === 'POST /auth/v1/token') {
        if (u.searchParams.get('grant_type') === 'password') {
          const sent = req.postDataJSON();
          assert.equal(sent.email, email);
          const refuse = code => route.fulfill({headers,status:400,json:{error_code:code,code:400,msg:code}});
          if (sent.password !== secret) { seen.push('wrong'); return refuse('invalid_credentials'); }
          if (letter !== 'opened') { seen.push('unconfirmed'); return refuse('email_not_confirmed'); }
          seen.push('password');
          return route.fulfill({headers,json:{user,access_token:access,token_type:'bearer',expires_in:3600,refresh_token:'simulated-refresh-only'}});
        }
        assert.equal(u.searchParams.get('grant_type'),'pkce');
        assert.deepEqual(req.postDataJSON(), {auth_code:'simulated-' + provider,code_verifier:verifier});
        user = {id:'fixture-' + provider,email,app_metadata:{provider},user_metadata:{},is_anonymous:false};
        seen.push('token-' + provider);
        return route.fulfill({headers,json:{user,access_token:access,token_type:'bearer',expires_in:3600,
          refresh_token:'simulated-refresh-only',provider_token:'discard-me',provider_refresh_token:'discard-me'}});
      }
      if (action === 'POST /auth/v1/signup') {
        const sent = req.postDataJSON();
        assert.equal(u.searchParams.get('redirect_to'), 'https://prayerwarriordaily.com/settings/you');
        assert.deepEqual([sent.email,sent.password,sent.code_challenge,sent.code_challenge_method],[email,secret,challenge,'s256']);
        assert(sent.data.terms_version && Date.parse(sent.data.terms_accepted_at));
        seen.push('signup-' + letter);
        user = {id:'fixture-email',email,app_metadata:{provider:'email'},user_metadata:sent.data,is_anonymous:false,identities:letter === 'taken' ? [] : [{provider:'email'}]};
        return route.fulfill({headers,json:letter === 'none' ? {user,access_token:access,token_type:'bearer',expires_in:3600,refresh_token:'simulated-refresh-only'} : user});
      }
      assert.equal(req.headers().authorization,'Bearer ' + access);
      if (action === 'PUT /auth/v1/user') {
        const {data} = req.postDataJSON();
        assert.deepEqual(Object.keys(data).sort(), ['terms_accepted_at','terms_version']);
        assert(data.terms_version && Date.parse(data.terms_accepted_at));
        user.user_metadata = data;
        seen.push('terms');
        return route.fulfill({headers,json:user});
      }
      if (action === 'GET /auth/v1/user') {
        seen.push('verify');
        return route.fulfill({headers,json:user});
      }
      if (action === 'POST /auth/v1/logout') {
        assert.equal(u.searchParams.get('scope'), 'local');
        seen.push('out');
        return route.fulfill({headers,status:204});
      }
      throw Error('Unexpected ' + action);
    } catch (error) { issues.push(error.message); return route.abort(); }
  });

  const button = name => page.getByRole('button',{name,exact:true});
  const apple = button('Continue with Apple'), google = button('Continue with Google');
  const consent = page.getByLabel('I confirm and agree');
  const fit = async state => {
    await page.evaluate(() => document.fonts.ready);
    const result = await page.evaluate(() => ({
      overflow:document.documentElement.scrollWidth > innerWidth + 1,
      short:[...document.querySelectorAll('.set-page button')].filter(b => b.offsetHeight && b.offsetHeight < 44).map(b => b.innerText),
      journey:localStorage.getItem('ora-journey'), leaked:/pw-auth|simulated-access|simulated-refresh|simulated-password|discard-me/.test(JSON.stringify(localStorage))
    }));
    assert.deepEqual(result,{overflow:false,short:[],journey,leaked:false},platform + ' ' + state);
    assert.deepEqual(issues,[]);
  };
  const signedIn = async () => {
    await page.getByText(email,{exact:true}).waitFor();
    await button('Sign out').waitFor();
    assert(!vault.has('pw-auth-code-verifier'));
    assert(!vault.get('pw-auth').includes('discard-me'));
    assert(JSON.parse(vault.get('pw-auth')).user.user_metadata.terms_version);
    await fit('signed in');
  };
  try {
    await page.goto(url + '/settings/account/');
    await apple.waitFor();
    assert(await apple.isDisabled() && await google.isDisabled());
    await fit('guest');
    await page.getByRole('link',{name:'Continue without signing in'}).click();
    await page.getByRole('link',{name:/Your account/}).click();
    await page.getByRole('link',{name:'Terms',exact:true}).click();
    await page.getByText(/Last changed/).waitFor();
    await fit('terms');
    await page.getByRole('link',{name:'Your account',exact:true}).click();
    await page.getByRole('link',{name:'Privacy Policy',exact:true}).click();
    const policy = page.frameLocator('iframe[title="Prayer Warrior mobile privacy policy"]');
    await policy.getByRole('heading',{name:'Privacy policy',exact:true}).waitFor();
    await fit('privacy');
    await page.getByRole('link',{name:'Back to your account'}).click();
    await consent.check();
    assert.deepEqual(seen,[]);
    await apple.click();
    await page.getByText(/Sign-in canceled/).waitFor();
    assert.equal(vault.size,0);
    scenario = 'bad';
    await google.click();
    await page.getByText(/couldn’t finish/).waitFor();
    assert.equal(vault.size,0);
    assert.deepEqual(seen,['open-apple','open-google']);
    scenario = 'ok';
    await google.click();
    await signedIn();
    await page.reload();
    await signedIn();
    await button('Sign out').click();
    await apple.waitFor();
    assert(await apple.isDisabled());
    assert.equal(vault.size,0);
    await fit('signed out');
    await consent.check();
    await apple.click();
    await signedIn();
    await button('Delete my account').click();
    await button('Keep my account').click();
    assert(!seen.includes('verify'));
    for (deleteStatus of [503,204]) {
      await button('Delete my account').click();
      await button('Permanently delete account').waitFor();
      await fit('confirmation');
      await button('Permanently delete account').click();
      if (deleteStatus === 503) {
        await page.getByText(/couldn’t confirm deletion/).waitFor();
        await signedIn();
      }
    }
    await page.getByText(/account has been deleted/).waitFor();
    await page.getByText(/disconnect Apple/).waitFor();
    assert.equal(vault.size,0);
    await fit('deleted');
    await page.reload();
    await apple.waitFor();
    assert.deepEqual(seen,['open-apple','open-google','open-google','token-google','terms','out',
      'open-apple','token-apple','terms','verify','delete-503','verify','delete-204']);
    await fit('guest after deletion');

    // With an email address: what is missing is said, a letter goes out, and the account opens.
    seen.length = 0;
    await consent.check();
    await button('Continue with email').click();
    await button('Create my account').click();
    await page.getByText('Write your email address.').waitFor();
    await page.getByLabel('Email',{exact:true}).fill(' ' + email + ' ');
    await page.getByLabel('Password',{exact:true}).fill('short');
    await button('Create my account').click();
    await page.getByText(/eight characters for the password/).waitFor();
    await page.getByLabel('Password',{exact:true}).fill(secret);
    await fit('new account by email');
    assert.deepEqual(seen,[]);
    letter = 'taken';
    await button('Create my account').click();
    await page.getByText(/already has an account/).waitFor();
    await button('Create a new account instead').click();
    letter = 'sent';
    await button('Create my account').click();
    await page.getByText('Check your email').waitFor();
    assert.equal(vault.size,0);
    await fit('letter sent');
    await button('I’ve confirmed it. Sign in').click();
    assert.equal(await page.getByRole('link',{name:'I forgot my password'}).getAttribute('href'),'https://prayerwarriordaily.com/settings/account#signin');
    await page.getByLabel('Email',{exact:true}).fill(email);
    for (const [word, answer] of [['not-it',/don’t match/],[secret,/isn’t confirmed yet/]]) {
      await page.getByLabel('Password',{exact:true}).fill(word);
      await button('Sign in').click();
      await page.getByText(answer).waitFor();
      assert.equal(vault.size,0);
    }
    await fit('sign in by email');
    letter = 'opened';
    await button('Sign in').click();
    await signedIn();
    assert.equal(await page.evaluate(() => /simulated-password/.test(document.body.innerHTML)), false);
    await button('Sign out').click();
    await apple.waitFor();
    // Should the service ever stop asking for the letter, the new account opens at once.
    await page.reload();
    await consent.check();
    letter = 'none';
    await button('Continue with email').click();
    await page.getByLabel('Email',{exact:true}).fill(email);
    await page.getByLabel('Password',{exact:true}).fill(secret);
    await button('Create my account').click();
    await signedIn();
    assert.deepEqual(seen,['signup-taken','signup-sent','wrong','unconfirmed','password','out','signup-none','verify']);
    console.log(platform,width,height,'PASS guest, consent, cancellation, invalid callback, Google and Apple, email with its letter, wrong and unconfirmed passwords, reload, sign-out, deletion guards, local progress and fit');
  } catch (error) {
    console.error(platform,seen,issues,(await page.locator('body').innerText()).slice(0,320));
    throw error;
  } finally { await page.close(); }
}

let browser;
try {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({channel:'chrome',headless:true});
  await check(browser, origin, 'iphone', 390, 844);
  await check(browser, origin, 'galaxy', 360, 780);
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
}
