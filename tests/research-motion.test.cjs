const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../research-viewer/motion.js'),'utf8')
 .replace('export function','function');

function setup(){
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
 const stop=attach({entry:{file:'/images/research/test.gif'},container:Object.assign(node(),{parentElement:node()}),controls,
  playbackStatus:(...args)=>notices.push(args),reveal:v=>reveals.push(v),fallback:()=>fallbacks.push(true)});
 const seek=nodes.get('#motion-seek'),toggle=nodes.get('#motion-toggle'),hint=nodes.get('#motion-hint');
 const tick=delay=>{for(const [fn,ms] of timers)if(ms<=delay){timers.delete(fn);fn();}};
 const drag=()=>seek.fire('pointerdown',{button:0,isPrimary:true,pointerId:1});
 const move=t=>{seek.valueAsNumber=t;seek.fire('input');};
 return {window,movie,stop,seek,toggle,hint,tick,drag,move,seeks,notices,fallbacks,reveals,controls};
}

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
