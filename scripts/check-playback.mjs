// Run with Node 24: node --experimental-transform-types scripts/check-playback.mjs
// The reader runs against simulated device speech and audio without a network or credentials.
import assert from 'node:assert/strict';
import './ts-hooks.mjs';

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
// Every clip is at the normal pace; the sound element does the reading speed.
// The fake decoder provides two equal spoken phrases with a long interior rest.
const SECONDS = 500*0.024;
globalThis.fetch = async url => {
  const u = new URL(url,'https://example.invalid');
  assert.equal(u.pathname,'/synthetic');
  const frames=500;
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

const {Reader}=await import('../src/lib/reader.ts');
const words='One two three four five six seven eight nine ten. One two three four five six seven eight nine ten.';
const count=words.split(/\s+/).length;
const noop=()=>{};
const syntheticFetch=globalThis.fetch;
let live;
function make(cloud=false,rate=1,text=words) {
  live?.close();
  const passages=[text].flat().map((text,i)=>({id:String(i),text}));
  const setup={passages,rate,loop:false,ahead:1,
    clipUrl:cloud ? (t=>'/synthetic?text='+encodeURIComponent(t)) : null};
  live=new Reader(setup,{change:noop,place:noop,passage:noop,finished:noop});
  return live;
}
let failures=0, passed=0;
async function test(name,f) {
  try{await f();console.log('PASS',name);passed++;}
  catch(e){console.error('FAIL',name,'—',e.message);failures++;}
  finally{live?.close();live=null;intervals.clear();globalThis.fetch=syntheticFetch;}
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
await test('device jumps while idle, speaking and paused, then continues into the next passage',()=>{
  const r=make(false,1,['A shew o’er the chapel. All kneel here.','The next prayer.']);
  r.playWord(0,2);
  assert.equal(utterance.text,'over the chapel. All kneel here.');
  assert.equal(r.state.word,2);
  boundary(utterance,1);assert.equal(r.state.word,3);
  const old=utterance;
  r.playWord(1,2);assert.equal(utterance.text,'prayer.');
  boundary(old,3);old.onend();
  assert.deepEqual([r.state.index,r.state.word],[1,2]);
  r.pause();r.playWord(0,1);
  assert.equal(utterance.text,'show over the chapel. All kneel here.');
  assert.equal(r.state.status,'playing');
  boundary(utterance,4);assert.equal(r.state.word,5);
  r.playWord(0,1);assert.equal(r.state.word,1);
  utterance.onend();
  assert.equal(utterance.text,'The next prayer.');
  assert.deepEqual([r.state.index,r.state.word],[1,0]);
});
await test('device estimates from the tapped word and excludes paused time',()=>{
  const r=make();
  r.playWord(0,13);step(750);
  assert.equal(r.state.word,15);
  r.pause();step(10000);r.resume();step(750);
  assert.equal(r.state.word,17);
  r.playWord(0,2);step(750);assert.equal(r.state.word,4);
});
await test('device keeps one offset across a long prayer split into several utterances',()=>{
  const r=make(false,1,words.repeat(4).replaceAll('ten.One','ten. One'));
  r.playWord(0,8);
  const first=utterance;
  const spoken=first.text.trim().split(/\s+/).length;
  first.onend();
  assert.notEqual(utterance,first);
  boundary(utterance,2);
  assert.equal(r.state.word,8+spoken+2);
});
await test('cloud refusal falls back to device speech at the chosen word',async()=>{
  const r=make(true);
  globalThis.fetch=async url=>{
    assert.equal(new URL(url,'https://example.invalid').searchParams.get('text'),words);
    return new Response(null,{status:429});
  };
  r.playWord(0,17);await drain();
  assert.equal(utterance.text,'eight nine ten.');
  boundary(utterance,1);assert.equal(r.state.word,18);
});
await test('a late clip cannot replace a newer tap or start playback while paused',async()=>{
  const r=make(true,1,[words,words+' Amen.']);
  const pending=Promise.withResolvers();
  globalThis.fetch=url=>url.includes('Amen') ? syntheticFetch(url) : pending.promise;
  r.playWord(0,17);
  assert.equal(r.state.word,17);
  r.playWord(1,2);await drain();
  const source=Audio.current.src;
  pending.resolve(await syntheticFetch('/synthetic?speed=1'));await drain();
  assert.equal(Audio.current.src,source);
  assert.deepEqual([r.state.index,r.state.word],[1,2]);
  r.playWord(0,14);r.pause();await drain();
  assert.equal(r.state.status,'paused');assert(Audio.current.paused);
  r.resume();await drain();
  assert(Audio.current.currentTime>7);
  assert.deepEqual([r.state.index,r.state.word],[0,14]);
});
await test('a late voice probe keeps the tapped word when switching to device narration',async()=>{
  const r=make(true);
  r.playWord(0,16);
  r.change({passages:[{id:'0',text:words}],clipUrl:null,rate:1,loop:false,ahead:1});
  await drain();
  assert.equal(utterance.text,'seven eight nine ten.');
  assert.equal(r.state.word,16);
  assert(Audio.current.paused);
});
await test('rapid taps on a single uncached passage reuse the full clip and only the latest plays',async()=>{
  const r=make(true);
  const urls=[];
  globalThis.fetch=url=>{urls.push(url);return syntheticFetch(url);};
  r.playWord(0,1);r.playWord(0,7);r.playWord(0,17);await drain();
  assert.equal(urls.length,1);
  assert.equal(new URL(urls[0],'https://example.invalid').searchParams.get('text'),words);
  assert.equal(r.state.word,17);assert(Audio.current.currentTime>8);
  const src=Audio.current.src;
  Audio.current.dispatchEvent(new Event('ended'));
  Audio.current.dispatchEvent(new Event('error'));
  assert.equal(Audio.current.src,src);
  assert.equal(r.state.status,'playing');
});
for(const rate of [1,1.5]){
  await test(`cloud ${rate}× seeks forward, backward and across passages while playing or paused`,async()=>{
    const r=make(true,rate,[words,words+' Amen.']);
    const seek=async (index,word)=>{
      r.playWord(index,word);
      assert.deepEqual([r.state.status,r.state.index,r.state.word],['playing',index,word]);
      await drain();
      const t=Audio.current.currentTime;
      Audio.current.at(t+.01);assert.equal(r.state.word,word);
      Audio.current.at(t+.05);assert.equal(r.state.word,word);
      return t;
    };
    const start=await seek(0,3);
    const later=await seek(0,15);
    assert(later>start);
    r.pause();assert.equal(await seek(0,3),start);
    await seek(1,8);
    assert.equal(await seek(0,15),later);
    assert.equal(await seek(0,15),later);
    assert.equal(await seek(0,0),0);
    assert.deepEqual([Audio.current.playbackRate,Audio.current.preservesPitch],[rate,true]);
  });
  await test(`cloud ${rate}×, highlight holds or clears during internal silence and resumes`,async()=>{
    const r=make(true,rate); r.play(0);await drain();
    const duration=SECONDS;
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
  await test(`cloud ${rate}×, tapping final word seeks near the end instead of restarting`,async()=>{
    const r=make(true,rate);r.play(0);await drain();
    const duration=SECONDS;
    Audio.current.at(duration*.30);
    await r.playWord(0,count-1);await drain();
    const t=Audio.current.currentTime;
    assert(t>duration*.82 && t<duration,`seek to ${t} of ${duration}s`);
    Audio.current.at(t+.01);Audio.current.at(Math.min(t+.25,duration-.01));
    assert(r.state.word>=count-2,`highlight index ${r.state.word} after seek`);
  });
}
await test('another speed keeps the place, the clip and the length of the rests',async()=>{
  const asked=[];
  globalThis.fetch=url=>{asked.push(String(url));return syntheticFetch(url);};
  const r=make(true,1,[words,words+' Amen.']);
  r.change({...r.setup,ahead:60});
  r.play(0);await drain();r.play(0);await drain();
  assert.equal(r.run.clips.length,2);
  const quiet=()=>r.run.starts[1]-r.run.clips[0].seconds;
  const slow=quiet();
  Audio.current.at(5);Audio.current.at(5.2);
  const word=r.state.word, before=asked.length;
  r.change({...r.setup,rate:1.5});await drain();
  assert.deepEqual([r.state.status,r.state.index,Audio.current.playbackRate],['playing',0,1.5]);
  assert.equal(r.state.word,word,'the marked word moved');
  assert(Math.abs(Audio.current.currentTime-5.2)<1,`went to ${Audio.current.currentTime}`);
  assert(Math.abs(quiet()/1.5-slow)<.03,`a rest of ${slow}s became ${quiet()/1.5}s`);
  assert.equal(asked.length,before,'asked for the sound again');
  r.pause();
  r.change({...r.setup,rate:.75});await drain();
  assert.equal(r.state.status,'paused');
  r.resume();await drain();
  assert.deepEqual([r.state.index,Audio.current.playbackRate],[0,.75]);
  assert(Math.abs(Audio.current.currentTime-5.2)<1,`resumed at ${Audio.current.currentTime}`);
  assert.equal(asked.length,before,'asked for the sound again');
});
console.log(`${passed} passed, ${failures} failed`);
process.exitCode=failures?1:0;
