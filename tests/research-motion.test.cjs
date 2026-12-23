const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../research-viewer/motion.js'),'utf8')
 .replace('export function','function');

function setup({pending=false}={}){
 const nodes=new Map(),timers=new Map(),seeks=[],notices=[];
 function node(){
  return Object.assign(new EventTarget(),{
   dataset:{},style:{setProperty(){}},classList:{remove(){}},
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
 Object.assign(movie,{duration:140,paused:true,buffered:{length:1,start:()=>0,end:()=>5},
  play(){this.paused=false;this.fire('play');return Promise.resolve();},
  pause(){this.paused=true;this.fire('pause');},load(){}});
 const downloads=[],revoked=[];
 class Download{
  open(method,url){this.url=url;}
  send(){downloads.push(this);}
  complete(status=200){this.status=status;this.response={size:100};this.onload();}
  abort(){this.aborted=true;}
 }
 const attach=vm.runInNewContext(source+';attachMotion',{
  document,window,AbortController,cancelAnimationFrame(){},requestAnimationFrame(){},performance,
  XMLHttpRequest:Download,URL:{createObjectURL:()=>'blob:movie',revokeObjectURL:url=>revoked.push(url)},
  setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout:fn=>timers.delete(fn)
 });
 const stop=attach({entry:{file:'/images/research/test.gif'},container:Object.assign(node(),{parentElement:node()}),controls,
  playbackStatus:(...args)=>notices.push(args),reveal(){},fallback:assert.fail});
 const seek=nodes.get('#motion-seek'),toggle=nodes.get('#motion-toggle'),hint=nodes.get('#motion-hint');
 const tick=delay=>{for(const [fn,ms] of timers)if(ms<=delay){timers.delete(fn);fn();}};
 const drag=()=>seek.fire('pointerdown',{button:0,isPrimary:true,pointerId:1});
 const move=t=>{seek.valueAsNumber=t;seek.fire('input');};
 if(!pending)downloads[0].complete();
 return {window,movie,stop,seek,toggle,hint,tick,drag,move,seeks,notices,downloads,revoked,controls};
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

test('buffered frames seek immediately, resting previews once, and release respects pause',()=>{
 const app=setup();
 app.movie.fire('canplay');app.toggle.fire('click');
 app.drag();app.move(2);app.move(72);app.move(48);
 assert.deepEqual(app.seeks,[2]);
 app.tick(150);
 assert.deepEqual(app.seeks,[2,48]);
 app.window.fire('blur');
 assert.equal(app.movie.paused,true);
 app.move(100); // No pointer held, e.g. keyboard or assistive technology.
 assert.deepEqual(app.seeks,[2,48,100]);
 app.drag();app.move(120);app.stop();
 app.tick(10000);app.window.fire('pointerup');
 assert.deepEqual(app.seeks,[2,48,100]);
});

test('a slow download does not play or seek until the full MP4 and a decoded frame are available',()=>{
 const app=setup({pending:true});
 assert.equal(app.toggle.disabled,true);
 assert.equal(app.seek.disabled,true);
 app.tick(15000);assert.equal(app.notices.at(-1)[1],true);
 assert.equal(app.downloads[0].url,'/images/research/test.seek.mp4');
 app.downloads[0].onprogress({loaded:40,total:100,lengthComputable:true});
 app.toggle.fire('click');app.move(11);
 assert.equal(app.movie.src,undefined);
 assert.equal(app.movie.paused,true);
 assert.deepEqual(app.seeks,[]);
 app.downloads[0].complete();
 assert.equal(app.movie.src,'blob:movie');
 assert.equal(app.seek.disabled,true);
 app.movie.fire('loadeddata');app.movie.fire('canplay');
 assert.equal(app.movie.paused,false);
 assert.equal(app.seek.disabled,false);
 assert.deepEqual(app.notices.at(-1),[]);
 app.stop();
 assert.deepEqual(app.revoked,['blob:movie']);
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

test('retry a failed transfer once and abort it on gallery navigation',()=>{
 const app=setup({pending:true});
 app.downloads[0].complete(503);
 assert.equal(app.downloads.length,2);
 app.stop();
 assert.equal(app.downloads[1].aborted,true);
 app.downloads[1].complete();
 assert.equal(app.movie.src,undefined);
 assert.equal(app.controls.hidden,true);
});
