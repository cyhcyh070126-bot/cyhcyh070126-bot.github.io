const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../research-viewer/motion.js'),'utf8')
 .replace('export function','function');

function setup(){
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
 const attach=vm.runInNewContext(source+';attachMotion',{
  document,window,AbortController,cancelAnimationFrame(){},
  setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout:fn=>timers.delete(fn)
 });
 const stop=attach({entry:{file:'/images/research/test.gif'},container:node(),controls,
  playbackStatus:(...args)=>notices.push(args),reveal(){},fallback:assert.fail});
 const seek=nodes.get('#motion-seek'),toggle=nodes.get('#motion-toggle'),hint=nodes.get('#motion-hint');
 const tick=delay=>{for(const [fn,ms] of timers)if(ms<=delay){timers.delete(fn);fn();}};
 const drag=()=>seek.fire('pointerdown',{button:0,isPrimary:true,pointerId:1});
 const move=t=>{seek.valueAsNumber=t;seek.fire('input');};
 return {window,movie,stop,seek,toggle,hint,tick,drag,move,seeks,notices};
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

test('a stalled poster allows manual play and a retry, without overriding a manual pause',()=>{
 const app=setup();
 assert.equal(app.toggle.disabled,false);
 assert.equal(app.seek.disabled,true);
 app.tick(10000);assert.equal(app.notices.at(-1)[1],true);
 app.toggle.fire('click');assert.equal(app.movie.paused,false);
 app.toggle.fire('click');app.movie.fire('canplay');
 assert.equal(app.movie.paused,true);
 assert.equal(app.seek.disabled,false);
 assert.deepEqual(app.notices.at(-1),[]);
 app.stop();
});
