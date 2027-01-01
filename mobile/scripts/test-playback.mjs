// From the mobile checkout, Node 24:
// node --experimental-transform-types mobile/scripts/test-playback.mjs
// Pass src/lib/reader.ts as an argument to compare with the shared reader.
// No network, SDK, provider, hardware, time-based sleeps or writes.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';

const path = resolve(process.argv[2] || 'mobile/.stage/src/lib/reader.ts');
const src = pathToFileURL(dirname(dirname(path)) + '/').href;
registerHooks({
  resolve(id, context, next) {
    if (context.parentURL?.startsWith(src)) {
      if (/(^|\/)mobileFetch(?:\.ts)?$/.test(id)) {
        return {url:'data:text/javascript,export%20const%20mobileFetch%3DglobalThis.fetch',shortCircuit:true};
      }
      if (id.startsWith('@/') || id.startsWith('.')) {
        const u = new URL(id.startsWith('@/') ? id.slice(2) : id, id.startsWith('@/') ? src : context.parentURL);
        if (existsSync(new URL(u.href + '.ts'))) return {url:u.href + '.ts',shortCircuit:true};
      }
    }
    return next(id, context);
  },
});

let now = 10000, utterance;
// Pending failure guards in the reader must not keep Node alive after tests finish.
const nativeTimeout = globalThis.setTimeout;
globalThis.setTimeout = (...args) => nativeTimeout(...args).unref();
const intervals = new Map();
let serial = 0;
Date.now = () => now;
Object.defineProperty(globalThis, 'performance', {value:{now:()=>now}});
globalThis.setInterval = (fn,ms) => { intervals.set(++serial,{fn,ms,next:now+ms});return serial; };
globalThis.clearInterval = id => intervals.delete(id);
const step = ms => {
  const end = now + ms;
  while (intervals.size) {
    const due = Math.min(...Array.from(intervals.values(), x=>x.next));
    if (due>end) break;
    now=due;
    for (const t of Array.from(intervals.values())) if (t.next<=now) { t.next+=t.ms; t.fn(); }
  }
  now=end;
};
const drain = async () => { for(let i=0;i<4;i++) await new Promise(r=>setImmediate(r)); };
const synth = {
  paused:false,speaking:false,pending:false,getVoices:()=>[],
  speak(u){ utterance=u;this.speaking=true;u.onstart?.(); },
  cancel(){this.speaking=false;},pause(){this.paused=true;},resume(){this.paused=false;},
};
globalThis.window = {speechSynthesis:synth};
globalThis.document = {hidden:false};
globalThis.SpeechSynthesisUtterance = class { constructor(text){ this.text=text; } };
globalThis.Audio = class extends EventTarget {
  currentTime=0; paused=true; readyState=0; ended=false;
  static current;
  constructor(){ super();Audio.current=this; }
  set src(v){this._src=v;this.readyState=0;this.currentTime=0;}
  get src(){return this._src;}
  removeAttribute(){this.src='';}
  async play(){
    this.paused=false;
    await Promise.resolve();
    if(!this.readyState){this.readyState=4;this.dispatchEvent(new Event('loadedmetadata'));}
    this.dispatchEvent(new Event('playing'));
    this.dispatchEvent(new Event('timeupdate'));
  }
  pause(){this.paused=true;this.dispatchEvent(new Event('pause'));}
  at(t){this.currentTime=t;this.dispatchEvent(new Event('timeupdate'));}
};
// MPEG-1, 128kbps / 48kHz. Each frame holds 24ms. The real frame parser is used.
// The fake decoder provides two equal spoken phrases with a long interior rest.
const seconds = rate => Math.round(500/rate)*0.024;
globalThis.fetch = async url => {
  const u = new URL(url,'https://example.invalid');
  assert.equal(u.pathname,'/synthetic');
  const frames=Math.round(500/Number(u.searchParams.get('speed')));
  const bytes=new Uint8Array(frames*384);
  for(let i=0;i<frames;i++) bytes.set([0xff,0xfb,0x94,0xc0],i*384);
  return new Response(bytes,{headers:{'content-type':'audio/mpeg'}});
};
globalThis.OfflineAudioContext = class {
  async decodeAudioData(bytes,ok){
    const duration=bytes.byteLength/384*0.024, sampleRate=48000;
    const samples=new Float32Array(Math.round(duration*sampleRate));
    for(let i=0;i<samples.length;i++){
      const f=i/samples.length;
      if(f>=.02 && f<.98 && (f<5/12 || f>=7/12))samples[i]=.7*Math.sin(i/10);
    }
    const decoded={duration,sampleRate,length:samples.length,numberOfChannels:1,getChannelData:()=>samples};
    ok?.(decoded);return decoded;
  }
};

const {Reader}=await import(pathToFileURL(path).href);
const words='One two three four five six seven eight nine ten. One two three four five six seven eight nine ten.';
const count=words.split(/\s+/).length;
const noop=()=>{};
let live;
function make(cloud=false,rate=1,text=words) {
  live?.close();
  const setup={passages:[{id:'passage',text}],rate,loop:false,ahead:1,
    clipUrl:cloud ? (()=>'/synthetic?speed='+rate) : null};
  live=new Reader(setup,{change:noop,place:noop,passage:noop,finished:noop});
  return live;
}
let failures=0, passed=0, skipped=0;
async function test(name,f) {
  try{await f();console.log('PASS',name);passed++;}
  catch(e){console.error('FAIL',name,'—',e.message);failures++;}
  finally{live?.close();live=null;intervals.clear();}
}
function boundary(u,idx){
  const b=[...u.text.matchAll(/\S+/g)][idx];
  assert(b,'utterance does not contain selected word');
  u.onboundary?.({name:'word',charIndex:b.index,charLength:b[0].length});
}
await test('no boundary events, pause excludes ten seconds',()=>{
  const r=make();r.play(0);step(1000);
  const old=r.state.word;
  r.pause();step(10000);
  assert.equal(r.state.word,old);
  r.resume();step(250);
  const resumed=r.state.word;
  assert(resumed>=old && resumed<=old+1, `index ${old} before pause, ${resumed} just after resume`);
});
await test('real boundaries override estimates, preserve offsets, ignore old utterances on restart',()=>{
  const r=make(false,1.5,'A shew o’er the chapel. All kneel here.');
  r.play(0);
  const old=utterance;
  assert.equal(old.rate,1.5);
  boundary(old,3);assert.equal(r.state.word,3);
  step(1500);assert.equal(r.state.word,3);
  r.pause();step(10000);r.resume();boundary(old,5);assert.equal(r.state.word,5);
  r.play(0);assert.notEqual(utterance,old);
  boundary(utterance,0);boundary(old,7);
  assert.equal(r.state.word,0);
  boundary(utterance,2);assert.equal(r.state.word,2);
});
for(const rate of [1,1.5]){
  await test(`cloud ${rate}×, highlight holds or clears during internal silence and resumes`,async()=>{
    const r=make(true,rate); r.play(0);await drain();
    const duration=seconds(rate);
    const samples=[];
    let furthest=-1;
    for(let i=1;i<=99;i++){
      Audio.current.at(duration*i/100);
      step(10);
      furthest=Math.max(furthest,r.state.word);
      if(i>=44 && i<=56) samples.push(r.state.word);
    }
    assert.equal(r.state.loading,false,'simulated audio did not start');
    const visible=[...new Set(samples.filter(x=>x>=0))];
    assert(visible.length<=1,`word indices during silence [${visible}]`);
    assert.equal(furthest,count-1,'highlight did not reach the last word');
    assert.equal(r.state.word,-1,'highlight stayed on after speech ended');
  });
  if(typeof Reader.prototype.playWord==='function'){
    await test(`cloud ${rate}×, tapping final word seeks near the end instead of restarting`,async()=>{
      const r=make(true,rate);r.play(0);await drain();
      const duration=seconds(rate);
      Audio.current.at(duration*.30);
      await r.playWord(0,count-1);await drain();
      const t=Audio.current.currentTime;
      assert(t>duration*.82 && t<duration,`seek to ${t} of ${duration}s`);
      Audio.current.at(t+.01);Audio.current.at(Math.min(t+.25,duration-.01));
      assert(r.state.word>=count-2,`highlight index ${r.state.word} after seek`);
    });
  }else{skipped++;console.log('SKIP',`cloud ${rate}× final word seek — no Reader.playWord`);}
}
console.log(`${passed} passed, ${failures} failed, ${skipped} skipped`);
process.exitCode=failures?1:0;
