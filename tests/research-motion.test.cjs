const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../research-viewer/motion.js'),'utf8')
 .replace('export function','function');

test('CV clips share a continuous Projects timeline without crossing file boundaries',()=>{
 const code=fs.readFileSync(path.join(__dirname,'../research-viewer/segments.js'),'utf8');
 const {joinChapters,chapters}=vm.runInNewContext(code.replace('export function','function')+';({joinChapters,chapters})');
 for(const group of ['convlstm','pinn']){
  const [a,b]=Object.keys(chapters).filter(k=>chapters[k][0]===group)
   .map(k=>require('../assets/seek-previews/'+k+'.json'));
  const config=clip=>{
   const init=Buffer.from(clip.init,'base64'),i=init.indexOf('avcC');
   assert.ok(i>3);
   return init.subarray(i-4,i-4+init.readUInt32BE(i-4));
  };
  assert.deepEqual(config(a),config(b));
  const joined=joinChapters(a,b);
  assert.equal(joined.duration,a.duration+b.duration);
  assert.equal(joined.segments[joined.split][1],a.end);
  assert.equal(joined.end-joined.delta,b.end);
  for(const [i,[time,offset,header]] of b.segments.entries()){
   const [t,o,h]=joined.segments[joined.split+i];
   assert.equal(t,time+a.duration);
   assert.equal(o-joined.delta,offset);
   assert.equal(h,header);
  }
 }
});

test('combined card offsets point to every original encoded byte, including the second chapter',()=>{
 const code=fs.readFileSync(path.join(__dirname,'../research-viewer/segments.js'),'utf8');
 const chapters=vm.runInNewContext(code.replace('export function','function')+';chapters');
 const root=path.join(__dirname,'..'),dir=path.join(root,'images/research');
 const a=Buffer.alloc(256*1024),b=Buffer.alloc(a.length);
 assert.equal(Object.keys(chapters).length,4);
 for(const [name,[collection,shift,size]] of Object.entries(chapters)){
  const index=JSON.parse(fs.readFileSync(path.join(root,'assets/seek-previews',name+'.json'),'utf8'));
  const joined=fs.openSync(path.join(dir,'projects-'+collection+'.mp4'),'r');
  const single=fs.openSync(path.join(dir,name+'.seek.mp4'),'r');
  try{
   assert.equal(fs.fstatSync(joined).size,size);
   for(let i=index.segments[0][1];i<index.end;i+=a.length){
    const n=Math.min(a.length,index.end-i);
    assert.equal(fs.readSync(single,a,0,n,i),n);
    assert.equal(fs.readSync(joined,b,0,n,i+shift),n);
    assert.ok(a.subarray(0,n).equals(b.subarray(0,n)),name+' offset '+i);
   }
  }finally{fs.closeSync(joined);fs.closeSync(single);}
 }
});

function setup(file='/images/research/test.gif'){
 const nodes=new Map(),timers=new Map(),seeks=[],notices=[];
 function node(){
  return Object.assign(new EventTarget(),{
   dataset:{},style:{setProperty(key,value){this[key]=value;}},classList:{remove(){}},
   setAttribute(name,value){this[name]=value;},removeAttribute(name){delete this[name];},
   querySelector(key){if(!nodes.has(key))nodes.set(key,node());return nodes.get(key);},
   fire(type,extra={}){this.dispatchEvent(Object.assign(new Event(type),extra));}
  });
 }
 const document=node(),window=node(),controls=node(),movie=node();
 window.matchMedia=()=>({matches:false});
 document.createElement=()=>movie;
 let time=0;
 Object.defineProperty(movie,'currentTime',{get(){return time;},set(t){seeks.push(t);time=t;}});
 Object.assign(movie,{duration:140,paused:true,readyState:3,buffered:{length:1,start:()=>0,end:()=>5},
  play(){this.paused=false;this.fire('play');return Promise.resolve();},
  pause(){this.paused=true;this.fire('pause');},loads:0,load(){this.loads++;time=0;this.paused=true;}});
 const fallbacks=[],reveals=[];
 const attach=vm.runInNewContext(source+';attachMotion',{
  document,window,AbortController,cancelAnimationFrame(){},requestAnimationFrame(){},performance,
  setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout:fn=>timers.delete(fn)
 });
 const stop=attach({entry:{file},container:Object.assign(node(),{parentElement:node()}),controls,
  playbackStatus:(...args)=>notices.push(args),reveal:v=>reveals.push(v),fallback:()=>fallbacks.push(true)});
 const seek=nodes.get('#motion-seek'),toggle=nodes.get('#motion-toggle'),hint=nodes.get('#motion-hint');
 const tick=delay=>{for(const [fn,ms] of timers)if(ms<=delay){timers.delete(fn);fn();}};
 const drag=()=>seek.fire('pointerdown',{button:0,isPrimary:true,pointerId:1});
 const move=t=>{seek.valueAsNumber=t;seek.fire('input');};
 return {window,movie,stop,seek,toggle,hint,tick,drag,move,seeks,notices,fallbacks,reveals,controls};
}

test('the reader starts nine workflows at 1.5x and four results at 1x, respecting manual changes',()=>{
 const files=fs.readdirSync(path.join(__dirname,'../images/research')).filter(f=>f.endsWith('.seek.mp4'));
 assert.equal(files.length,13);
 let workflows=0;
 for(const file of files){
  const app=setup('/images/research/'+file),speed=app.controls.querySelector('#motion-speed');
  const rate=/^(battery_|burgers_shock_)/.test(file)?1:1.5;
  if(rate===1.5)workflows++;
  app.movie.fire('loadedmetadata');app.movie.fire('canplay');
  assert.equal(speed.value,String(rate),file);
  assert.equal(app.movie.defaultPlaybackRate,rate,file);
  assert.equal(app.movie.playbackRate,rate,file);
  speed.value='1';speed.fire('change');app.movie.fire('loadedmetadata');
  assert.equal(app.movie.playbackRate,1);
  app.stop();
 }
 assert.equal(workflows,9);
});
test('long drags update the displayed time without opening a range on every move',()=>{
 const app=setup();
 app.movie.fire('canplay');
 app.drag();
 for(let t=10;t<=90;t+=2)app.move(t);
 assert.equal(app.movie.paused,true);
 assert.equal(app.seek.value,'90');
 assert.equal(app.hint.textContent,'1:30');
 assert.deepEqual(app.seeks,[]);
 app.window.fire('pointerup',{pointerId:2});
 assert.equal(app.movie.paused,true);
 app.window.fire('pointerup',{pointerId:1});
 assert.equal(app.movie.paused,false);
 assert.equal(app.hint.hidden,true);
 app.tick(10000);
 assert.deepEqual(app.seeks,[90]);
 app.stop();
});

test('only buffered frames preview during a drag, and release respects pause',()=>{
 const app=setup();
 app.movie.fire('canplay');app.toggle.fire('click');
 app.drag();app.move(2);app.move(72);app.move(48);
 assert.deepEqual(app.seeks,[2]);
 app.tick(1500);
 assert.deepEqual(app.seeks,[2]);
 app.window.fire('blur');
 assert.deepEqual(app.seeks,[2,48]);
 assert.equal(app.movie.paused,true);
 app.move(100); // No pointer held, e.g. keyboard or assistive technology.
 assert.deepEqual(app.seeks,[2,48,100]);
 app.drag();app.move(120);app.stop();
 app.tick(10000);app.window.fire('pointerup');
 assert.deepEqual(app.seeks,[2,48,100]);
});

test('a drag catches up to the latest cached target after a slow frame decodes',()=>{
 const app=setup();
 app.movie.fire('canplay');
 app.drag();app.move(4);
 app.movie.seeking=true;
 app.move(65);app.move(2.5);app.move(1);
 assert.deepEqual(app.seeks,[4]);
 app.movie.seeking=false;app.movie.fire('seeked');
 assert.deepEqual(app.seeks,[4,1]);
 assert.equal(app.movie.paused,true);
 app.movie.seeking=true;app.move(40);
 app.movie.seeking=false;app.movie.fire('seeked');
 assert.deepEqual(app.seeks,[4,1]);
 app.window.fire('pointerup');
 assert.deepEqual(app.seeks,[4,1,40]);
 assert.equal(app.movie.paused,false);
 app.stop();
});

test('play the original MP4 from its first playable range, never from a full-file Blob',()=>{
 const app=setup();
 assert.equal(app.movie.src,'/images/research/test.seek.mp4');
 app.movie.readyState=2;
 assert.equal(app.toggle.disabled,true);
 assert.equal(app.seek.disabled,true);
 app.tick(15000);assert.equal(app.notices.at(-1)[1],true);
 app.movie.fire('progress');app.movie.fire('loadeddata');
 app.toggle.fire('click');app.move(11);
 assert.equal(app.movie.paused,true);
 assert.deepEqual(app.seeks,[]);
 assert.equal(app.seek.disabled,true);
 assert.equal(app.reveals.length,0);
 app.movie.readyState=3;app.movie.fire('canplay');app.movie.fire('canplay');
 assert.equal(app.reveals.length,1);
 assert.equal(app.movie.paused,false);
 assert.equal(app.seek.disabled,false);
 assert.deepEqual(app.notices.at(-1),[]);
 assert.match(app.seek.style['--buffered'],/3\.57%/);
 app.movie.buffered={length:2,start:i=>i*70,end:i=>i*70+5};
 app.movie.fire('progress');
 assert.match(app.seek.style['--buffered'],/50\.00% 53\.57%/);
 app.stop();
 assert.equal(app.movie.src,undefined);
});

test('rapid repeated drags retain play intent until the final seek resolves',()=>{
 const app=setup();app.movie.fire('canplay');
 app.movie.seeking=true;
 for(const t of [129,12,78]){
  app.drag();app.move(t);app.window.fire('pointerup',{pointerId:1});
  assert.equal(app.movie.paused,true);
 }
 app.movie.seeking=false;app.movie.fire('seeked');
 assert.equal(app.movie.currentTime,78);
 assert.equal(app.movie.paused,false);
 app.movie.fire('click');
 app.drag();app.move(110);app.seek.fire('lostpointercapture',{pointerId:1});
 app.movie.fire('seeked');
 assert.equal(app.movie.paused,true);
 assert.equal(app.movie.currentTime,110);
 app.stop();
});

test('a seek waits for the target range, even if seeked precedes canplay',()=>{
 const app=setup();
 app.movie.fire('canplay');app.drag();app.move(63);
 app.movie.readyState=2;app.movie.seeking=true;app.window.fire('pointerup');
 app.movie.seeking=false;app.movie.fire('seeked');
 assert.equal(app.movie.paused,true);
 app.tick(400);
 assert.equal(app.notices.at(-1)[0],'Buffering…');
 app.movie.readyState=3;app.movie.fire('canplay');
 assert.equal(app.movie.paused,false);
 assert.equal(app.movie.currentTime,63);
 app.stop();
});

test('resume after one network error, then fall back on repeated errors',()=>{
 const app=setup();
 app.movie.fire('canplay');app.move(43);
 app.movie.error={code:2};app.movie.fire('error');
 assert.equal(app.movie.loads,1);
 app.movie.fire('loadedmetadata');app.movie.fire('canplay');
 assert.equal(app.movie.currentTime,43);
 assert.equal(app.movie.paused,false);
 app.movie.fire('error');
 assert.equal(app.fallbacks.length,1);
 app.stop();
});

test('abort pending playback on gallery navigation and ignore late events',()=>{
 const app=setup();
 app.stop();
 app.movie.fire('canplay');app.movie.fire('error');app.tick(15000);
 assert.equal(app.movie.loads,1);
 assert.equal(app.reveals.length,0);
 assert.equal(app.fallbacks.length,0);
 assert.equal(app.movie.src,undefined);
 assert.equal(app.controls.hidden,true);
});

test('the elapsed clock follows the presented frame, even after reversing a seek',()=>{
 const app=setup(),elapsed=app.controls.querySelector('#motion-time strong');
 let frame;
 app.movie.requestVideoFrameCallback=fn=>{frame=fn;return 1;};
 app.movie.fire('canplay');
 app.move(117);
 const oldFrame=frame;
 app.move(19);
 oldFrame(0,{mediaTime:117});
 frame(0,{mediaTime:117});
 assert.equal(app.seek.value,'19');
 assert.equal(elapsed.textContent,'0:00');
 app.tick(180);
 assert.equal(app.hint.textContent,'Loading 0:19…');
 frame(0,{mediaTime:19});
 assert.equal(elapsed.textContent,'0:19');
 assert.equal(app.hint.hidden,true);
 app.stop();
});

test('a decoded drag preview does not wait for a duplicate paused frame',()=>{
 const app=setup();
 app.movie.requestVideoFrameCallback=()=>1;
 app.movie.fire('canplay');app.toggle.fire('click');
 app.drag();app.move(3);app.window.fire('pointerup');
 app.tick(200);
 assert.equal(app.controls.querySelector('#motion-time strong').textContent,'0:03');
 assert.equal(app.controls.dataset.waiting,undefined);
 assert.equal(app.movie.paused,true);
 assert.deepEqual(app.seeks,[3]);
 app.stop();
});

test('a stalled range recovers at the requested time with the chosen rate and play state',()=>{
 for(const paused of [false,true]){
  const app=setup(),elapsed=app.controls.querySelector('#motion-time strong');
  app.movie.fire('canplay');
  if(paused)app.toggle.fire('click');
  const speed=app.controls.querySelector('#motion-speed');
  speed.value='1.5';speed.fire('change');
  app.drag();app.move(100);
  app.movie.readyState=1;app.movie.seeking=true;app.window.fire('pointerup');
  app.tick(200);
  assert.equal(elapsed.textContent,'0:00');
  assert.equal(app.seek.value,'100');
  app.movie.fire('progress');app.tick(8000);
  assert.equal(app.movie.loads,1);
  app.movie.playbackRate=1;
  app.movie.fire('loadedmetadata');
  assert.equal(app.movie.currentTime,100);
  assert.equal(app.movie.playbackRate,1.5);
  app.movie.readyState=3;app.movie.seeking=false;app.movie.fire('seeked');
  assert.equal(elapsed.textContent,'1:40');
  assert.equal(app.movie.paused,paused);
  assert.equal(app.hint.hidden,true);
  app.stop();
 }
});

test('a network error during a drag retries only at the final destination',()=>{
 const app=setup();
 app.movie.fire('canplay');app.drag();app.move(32);
 app.movie.error={code:2};app.movie.fire('error');
 assert.equal(app.movie.loads,0);
 app.move(71);app.window.fire('pointerup');
 assert.equal(app.movie.loads,1);
 app.movie.fire('loadedmetadata');
 assert.equal(app.movie.currentTime,71);
 app.stop();
});

test('each seekable movie has a matching WebP timeline and range index',()=>{
 const root=path.join(__dirname,'..');
 const movies=fs.readdirSync(path.join(root,'images/research')).filter(name=>name.endsWith('.seek.mp4'));
 assert.ok(movies.length>0);
 for(const name of movies){
  const file=path.join(root,'assets/seek-previews',name.replace('.seek.mp4','.webp'));
  assert.equal(fs.readFileSync(file).toString('ascii',8,12),'WEBP',name);
  const index=JSON.parse(fs.readFileSync(file.replace(/\.webp$/,'.json'),'utf8'));
  assert.equal(index.size,fs.statSync(path.join(root,'images/research',name)).size,name);
  assert.equal(index.segments[0][0],0);
  assert.ok(index.end<=index.size);
  if(index.duration>=30){
   const opening=fs.readFileSync(file.replace(/\.webp$/,'.m4s'));
   const fd=fs.openSync(path.join(root,'images/research',name),'r');
   try{
    let pos=0;
    for(let i=0;i<index.opening;i++){
     const [,offset,encoded]=index.segments[i];
     const header=Buffer.from(encoded,'base64');
     const data=Buffer.alloc(index.segments[i+1][1]-offset);
     assert.equal(fs.readSync(fd,data,0,data.length,offset),data.length);
     assert.ok(opening.subarray(pos,pos+header.length).equals(header),name);
     pos+=header.length;
     assert.ok(opening.subarray(pos,pos+data.length).equals(data),name);
     pos+=data.length;
    }
    assert.equal(pos,opening.length,name);
   }finally{fs.closeSync(fd);}
  }
  for(const [i,[time,offset,encoded]] of index.segments.entries()){
   const [next,end]=index.segments[i+1]||[index.duration,index.end];
   const header=Buffer.from(encoded,'base64');
   assert.ok(next>time&&end>offset);
   assert.equal(header.toString('ascii',4,8),'moof');
   assert.equal(header.toString('ascii',header.length-4),'mdat');
   assert.equal(header.readUInt32BE(header.length-8),end-offset+8);
  }
 }
});

test('missing opening, cold jumps and decoder eviction keep exact frames available offline',async()=>{
 const code=fs.readFileSync(path.join(__dirname,'../research-viewer/segments.js'),'utf8');
 const movie=Object.assign(new EventTarget(),{paused:true,currentTime:0,readyState:3});
 const bytes=128*1024,count=20,ranges=[],resident=new Set(),removed=[];
 const index={duration:count,segments:Array.from({length:count},(_,i)=>[i,100+i*bytes,'']),
  init:'',end:100+count*bytes,size:100+count*bytes,opening:4};
 let quota=false,updates=0;
 const track=Object.assign(new EventTarget(),{
  buffered:{get length(){return resident.size;},start:i=>[...resident][i],end:i=>[...resident][i]+1},
  complete(){
   this.updating=true;
   queueMicrotask(()=>{this.updating=false;this.dispatchEvent(new Event('updateend'));});
  },
  appendBuffer(data){
   assert.ok(!this.updating);
   if(quota){quota=false;throw new DOMException('decoder full','QuotaExceededError');}
   if(data.length)resident.add(data[0]);
   this.complete();
  },
  remove(start,end){
   removed.push([start,end]);
   for(const i of resident)if(i>=start&&i<end)resident.delete(i);
   this.complete();
  }
 });
 class Source extends EventTarget{
  static isTypeSupported(){return true;}
  readyState='open';
  addSourceBuffer(){return track;}
 }
 const start=vm.runInNewContext(code.replace('export function','function')+';startStream',{
  MediaSource:Source,performance,setTimeout,clearTimeout,AbortController,atob,Blob,
  URL:{revokeObjectURL(){},createObjectURL(source){
   movie.open=()=>source.dispatchEvent(new Event('sourceopen'));return 'blob:movie';
  }},
  fetch:async(url,options)=>{
   if(url==='movie.json')return {ok:true,json:async()=>index};
   if(url==='movie.m4s')return {ok:false,status:404};
   assert.equal(url,'movie.mp4');
   const [a,b]=options.headers.Range.slice(6).split('-').map(Number);
   const data=Buffer.alloc(b-a+1);
   ranges.push([(a-100)/bytes,data.length/bytes]);
   for(let i=0;i<data.length;i+=bytes)data.fill((a-100+i)/bytes,i,i+bytes);
   return new Response(data,{status:206,headers:{'content-range':'bytes '+a+'-'+b+'/'+index.size}});
  }
 });
 const settle=()=>new Promise(r=>setImmediate(r));
 async function expectResident(i){
  for(let n=0;n<100&&!resident.has(i);n++)await new Promise(r=>setTimeout(r,2));
  assert.ok(resident.has(i),'no restored fragment '+i);
 }
 const player=start(movie,'movie.mp4','movie.json',()=>assert.fail('unexpected native fallback'),()=>updates++);
 await settle();movie.open();await expectResident(1);
 assert.deepEqual(ranges,[[0,2]]);
 assert.deepEqual([...resident],[0,1]);
 quota=true;
 movie.currentTime=13.25;player.seek(13.25);await expectResident(14);
 assert.deepEqual(ranges,[[0,2],[13,2]]);
 assert.ok(removed.length>0&&!resident.has(0)&&resident.has(13));
 movie.currentTime=.25;player.seek(.25);await expectResident(1);
 assert.ok(resident.has(0)&&resident.has(1));
 assert.ok(updates>=7);
 assert.equal(ranges.length,2);
 player.stop();
});

test('a hung request cannot block buffered frames, including a return to the end of a loop',async()=>{
 const moduleText=fs.readFileSync(path.join(__dirname,'../research-viewer/segments.js'),'utf8');
 const movie=Object.assign(new EventTarget(),{paused:false,currentTime:0,readyState:3});
 const track=Object.assign(new EventTarget(),{
  buffered:{length:1,start:()=>0,end:()=>6},
  appendBuffer(){queueMicrotask(()=>this.dispatchEvent(new Event('updateend')));}
 });
 class Source extends EventTarget{
  static isTypeSupported(){return true;}
  readyState='open';
  endOfStream(){this.readyState='ended';}
  addSourceBuffer(){return track;}
 }
 const index={duration:50,segments:Array.from({length:50},(_,i)=>[i,100+i,'']),init:'',end:150};
 const requests=[];
 const start=vm.runInNewContext(moduleText.replace('export function','function')+';startStream',{
  MediaSource:Source,performance,setTimeout,clearTimeout,AbortController,atob,
  URL:{revokeObjectURL(){},createObjectURL(source){
   movie.source=source;
   movie.open=()=>source.dispatchEvent(new Event('sourceopen'));return 'blob:movie';
  }},
  fetch:async(url,options)=>{
   if(url==='index')return {ok:true,json:async()=>index};
   requests.push(options);
   return new Promise(()=>{});
  }
 });
 const player=start(movie,'movie','index',()=>assert.fail('native fallback'));
 await new Promise(resolve=>setImmediate(resolve));
 movie.open();
 await new Promise(resolve=>setImmediate(resolve));
 player.seek(6);
 assert.equal(requests[0].headers.Range,'bytes=106-137');
 player.seek(9);
 assert.equal(requests.length,1);
 assert.equal(requests[0].signal.aborted,false);
 player.seek(40);
 assert.equal(requests[0].signal.aborted,true);
 assert.equal(requests.at(-1).headers.Range,'bytes=140-149');
 const before=requests.length;
 player.seek(1.5);
 assert.equal(requests.at(-1).signal.aborted,true);
 assert.equal(requests.length,before);
 // A previously downloaded ending remains playable after an earlier append
 // has opened the MediaSource again.
 track.buffered={length:2,start:i=>i?49:0,end:i=>i?50:6};
 player.seek(49);
 assert.equal(movie.source.readyState,'ended');
 movie.source.readyState='open';
 track.dispatchEvent(new Event('updateend'));
 assert.equal(movie.source.readyState,'ended');
 assert.equal(requests.length,before);
 player.stop();
});
