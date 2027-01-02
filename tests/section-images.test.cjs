const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const script = fs.readFileSync(path.join(__dirname, '../assets/js/section-images.js'), 'utf8');
test('the card GIFs exist and chapter timing matches every source movie in order',()=>{
  const projectData=fs.readFileSync(path.join(__dirname,'../_data/projects.yml'),'utf8');
  let total=0;
  for(const section of projectData.split(/^- id: /m).slice(1)){
    const clips=[...section.matchAll(/\/images\/research\/([\w-]+)\.seek\.mp4/g)];
    if(clips.length<2)continue;
    const timing=section.match(/preview_seconds: "([\d. ]+)"/)[1].split(' ').map(Number);
    assert.deepEqual(timing,clips.map(([,stem])=>JSON.parse(fs.readFileSync(
      path.join(__dirname,'../assets/seek-previews',stem+'.json'),'utf8')).duration));
    total+=clips.length;
  }
  assert.equal(total,8);
  const dir=path.join(__dirname,'../images/research');
  const files=fs.readdirSync(dir);
  const gifs=files.filter(f=>f.endsWith('.card.gif'));
  assert.deepEqual(gifs,files.filter(f=>f.endsWith('.seek.mp4')).map(f=>f.replace('.seek.mp4','.card.gif')));
  for(const gif of gifs){
    const head=Buffer.alloc(1024),fd=fs.openSync(path.join(dir,gif),'r');
    try{
      fs.readSync(fd,head);
      assert.equal(head.toString('ascii',0,6),'GIF89a');
      assert.ok(head.includes(Buffer.from('NETSCAPE2.0\x03\x01\0\0\0')),gif);
    }finally{fs.closeSync(fd);}
  }
});
function setup(connection, observe = false, animationIndex = -1, videos = [], reducedMotion = false, projectCover = false, clips = [], initImage) {
  const idle = [], events = {}, decoded = [], cleared = [];
  const requests = [], hosts = [], hints = [];
  function makeImage(index, attrs = {}) {
    const attributes = new Map(Object.entries(attrs));
    const dataset = {};
    for (const [name, value] of attributes) {
      if (name.startsWith('data-')) dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
    }
    return {
      index, dataset, loading: 'lazy', complete: false, naturalWidth: 0, listeners: {},
      get attributes() { return Array.from(attributes, ([name, value]) => ({name, value})); },
      get src() { return attributes.get('src') || ''; },
      set src(value) { attributes.set('src', value); requests.push({img: this, src: value}); },
      getAttribute(name) { return attributes.get(name) || null; },
      setAttribute(name, value) { attributes.set(name, value); },
      removeAttribute(name) { attributes.delete(name); },
      style: {
        removeProperty(name) {
          if (name === 'background-image') delete this.backgroundImage;
          cleared.push(index);
        }
      },
      closest(selector) {
        if (selector === '.project-list__preview') return projectCover ? this.parentElement : null;
        return this.parentElement?.closest(selector) || null;
      },
      replaceWith(other) {
        const host = this.parentElement;
        assert.equal(host.child, this);
        host.child = other;
        other.parentElement = host;
        this.parentElement = null;
      },
      decode() { decoded.push(index); return Promise.resolve(); },
      addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); },
      finish() {
        this.complete = true;
        this.naturalWidth = 100;
        this.onload?.();
        (this.listeners.load || []).forEach(fn => fn());
      }
    };
  }
  const images = Array.from({length: 6}, (_, index) => {
    const host = {
      closed: false, top: 900,
      getBoundingClientRect() { return {top: this.top}; },
      closest(selector) {
        return this.closed && selector === 'details.project-figures:not([open])' ? this : null;
      }
    };
    const img = [animationIndex].flat().includes(index) ? makeImage(index, {
      src: '/preview-poster.webp', 'data-animation-src': '/preview-cycle.webp',
      'data-animation-fallback': '/original.gif', alt: 'Workflow', width: '1280', height: '720',
      srcset: '/poster-640.webp 640w', sizes: '50vw', loading: 'lazy', fetchpriority: 'low'
    }) : makeImage(index, {src: '/image-' + index + '.webp'});
    if(clips.length && animationIndex===index){
      img.dataset.animationSrc=clips[0];
      img.dataset.animationNext=clips.slice(1).join(' ');
      delete img.dataset.animationFallback;
    }
    img.parentElement = host;
    host.child = img;
    initImage?.(img, host);
    hosts.push(host);
    return img;
  });
  const targets = [0, 3].map(index => ({
    index, closest() { return this; }, contains() { return false; },
    compareDocumentPosition(img) { return img.index >= index ? 4 : 2; }
  }));
  const timers = new Map();
  const window = {
    setTimeout(fn,ms) { timers.set(fn,ms); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
    addEventListener(name,fn) { events[name]=fn; },
    innerHeight: 800, requestIdleCallback: fn => idle.push(fn),
    matchMedia: () => ({ matches: reducedMotion })
  };
  const observers = [];
  if (observe) window.IntersectionObserver = class {
    constructor(fn) { observers.push(fn); }
    observe() {}
    unobserve() {}
  };
  const document = {
    visibilityState: 'visible',
    head: { appendChild(link) { hints.push(link); } },
    createElement(name) {
      if (name === 'link') return {remove() { this.removed = true; }};
      if (name === 'video') return Object.assign(makeImage('stream'), {
        paused: true,
        load() { this.released=!this.src; },
        remove() { this.removed=true; },
        pause() { this.paused = true; },
        play() { this.paused = false; return Promise.resolve(); }
      });
      assert.equal(name, 'img');
      return makeImage('motion');
    },
    querySelectorAll: selector => selector.includes('img') ? images : selector.startsWith('video') ? videos : targets,
    getElementById: id => id === 'second' ? targets[1] : images.find(img => img.id === id) || null,
    addEventListener: (name, fn) => { events[name] = fn; }
  };
  const pathname = projectCover ? '/projects/' : '/cv/';
  vm.runInNewContext(script, {
    URL, Promise, WeakMap, navigator: { connection }, window, document,
    location: { href: 'https://example.com' + pathname, origin: 'https://example.com', pathname }
  });
  return { window, images, hosts, requests, hints, idle, events, decoded, cleared, observers, timers,
    setVisibility(state) { document.visibilityState = state; events.visibilitychange(); },
    intersect: (indexes, observer = 0, isIntersecting = true) =>
      observers[observer](indexes.map(i => ({target: observer === 0 ? images[i] : hosts[i], isIntersecting}))) };
}
function playlist(project='fem-neural-operator',connection,combined) {
  const clips=['plate','cylinder','bracket','fiber100'].map(name=>'/images/research/'+name+'_transolver_workflow.seek.mp4');
  const app=setup(connection,true,3,[],false,true,clips,(_,host)=>{host.dataset={combined};});
  const poster=app.images[3],host=app.hosts[3];
  host.dataset={clipSeconds:'193 325.6 348.6 336'};
  poster.setAttribute('loading','eager');
  poster.closest=selector=>selector.includes('#project-'+project)?host:null;
  host.classList={add(){},remove(){}};
  host.appendChild=video=>{host.overlay=video;};
  app.intersect([3],1);
  return {...app,clips,poster,host,first:app.requests[0].img};
}

test('combined Projects previews use one native looping video at the project rate',()=>{
  for(const [project,rate] of [['convlstm-battery',2],['burgers-pinn',2]]){
    const url='/images/research/projects-'+project+'.mp4';
    const {first,requests}=playlist(project,undefined,url);
    first.onplaying();
    assert.equal(first.src,url);
    assert.equal(first.playbackRate,rate);
    assert.equal(first.loop,true);
    assert.ok(!first.onended);
    assert.equal(requests.length,1);
  }
});

test('Separate chapter mode holds the previous frame for a handoff, and wraps in order',()=>{
  const {clips,first,host,requests}=playlist();
  let video=first;
  for(let i=0;i<4;i++){
    assert.equal(requests.length,i+1);
    assert.equal(video.src,clips[i]);
    assert.equal(video.defaultPlaybackRate,2);
    assert.ok(video.muted && video.playsInline && !video.loop);
    video.onplaying();
    assert.equal(host.overlay,video);
    video.duration=100;
    video.currentTime=60;
    video.ontimeupdate();
    assert.equal(requests.length,i+1);
    video.currentTime=78;
    video.ontimeupdate();
    video.ontimeupdate();
    assert.equal(requests.length,i+2);
    assert.equal(requests[i+1].img.paused,true);
    video.onended();
    assert.equal(host.overlay,video);
    assert.equal(requests.length,i+2);
    video=requests[i+1].img;
  }
  video.onplaying();
  assert.equal(video.src,clips[0]);
  assert.ok(first.released && first.removed);
});

test('a battery playlist resumes in place and data saver defers the next file',()=>{
  const {intersect,first,requests,clips}=playlist('convlstm-battery',{saveData:true});
  first.onplaying();
  assert.equal(first.playbackRate,2);
  first.duration=100;
  first.currentTime=99;
  first.ontimeupdate();
  assert.equal(requests.length,1);
  intersect([3],1,false);
  assert.ok(first.paused);
  intersect([3],1);
  assert.equal(first.currentTime,99);
  assert.ok(!first.paused);
  first.onended();
  assert.equal(requests[1].src,clips[1]);
});
test('the first transient MP4 error leaves the poster without downloading other formats',()=>{
  const {requests,first,host,poster}=playlist();
  first.onplaying();
  first.onerror();
  assert.ok(first.paused && first.removed && first.released);
  assert.equal(host.child,poster);
  assert.equal(requests.length,1);
});
test('a failed card retries the same chapter once, only when visible, and keeps its timestamp',()=>{
  const {requests,first,host,poster,timers,intersect,events}=playlist();
  first.onplaying();
  first.currentTime=42;
  first.onerror();
  assert.equal(host.child,poster);
  assert.equal(timers.size,1);
  intersect([3],1,false);
  const retry=[...timers.keys()][0];
  timers.delete(retry);
  retry();
  assert.equal(requests.length,1);
  intersect([3],1);
  assert.equal(requests[1].src,requests[0].src);
  assert.equal(requests[1].img.currentTime,42);
  requests[1].img.onerror();
  assert.equal(timers.size,0);
  assert.equal(requests[2].src,'/images/research/plate_transolver_workflow.card.gif');
  assert.equal(poster.dataset.animationPoster,'/preview-poster.webp');
  poster.onerror();
  assert.equal(requests[3].src,'/preview-poster.webp');
  events.online();
  assert.equal(requests[4].src,requests[0].src);
  assert.equal(requests[4].img.playbackRate,2);
  events.online();
  assert.equal(requests.length,5);
});
test('blocked autoplay uses the matching timed GIF and defers the next chapter off screen',async()=>{
  const {requests,first,setVisibility,intersect,timers,poster,clips}=playlist();
  setVisibility('hidden');
  first.play=()=>Promise.reject({name:'NotAllowedError'});
  setVisibility('visible');
  await Promise.resolve();
  const run=ms=>{
    const pair=[...timers].find(([,duration])=>duration===ms);
    assert.ok(pair);
    timers.delete(pair[0]);pair[0]();
  };
  run(450);
  assert.equal(requests.length,2);
  assert.equal(poster.src,clips[0].replace('.seek.mp4','.card.gif'));
  assert.equal(poster.dataset.animationSrc,clips[0]);
  assert.ok(first.released);
  poster.finish();
  intersect([3],1,false);
  run(Math.round(193000/2));
  assert.equal(requests.length,2);
  intersect([3],1);
  assert.equal(requests[2].src,clips[1]);
  requests[2].img.onplaying();
  assert.equal(poster.src,'/preview-poster.webp');
});
test('a gesture retries blocked autoplay using the same MP4',async()=>{
  const {requests,first,setVisibility,events}=playlist();
  setVisibility('hidden');
  first.play=()=>Promise.reject({name:'NotAllowedError'});
  setVisibility('visible');
  await Promise.resolve();
  let retries=0;
  first.play=()=>{retries++;return Promise.resolve();};
  events.click();
  assert.equal(retries,1);
  assert.equal(requests.length,1);
});

function galleryStream(href = '/images/research/plate_transolver_workflow.gif', reduce = false) {
  const app = setup(undefined, true, 3, [], reduce);
  const host = app.hosts[3], poster = app.images[3], classes = new Set();
  const closest = poster.closest.bind(poster);
  poster.closest = selector => selector === '.research-card > a[href]' ? host : closest(selector);
  poster.dataset.animationSrc = '/images/research/plate_transolver_workflow.display-motion.avif';
  poster.clientWidth = 640;
  host.getAttribute = name => name === 'href' ? href : null;
  host.classList = { add: key => classes.add(key), remove: key => classes.delete(key) };
  host.appendChild = video => { host.overlay = video; };
  let start;
  app.window.setTimeout = (fn, ms) => { assert.equal(ms, 90); start = fn; return 1; };
  app.window.clearTimeout = () => { start = null; };
  function enter() {
    app.intersect([3], 1);
    if (start) { start(); start = null; }
    const video = app.requests[0].img;
    video.animate = (_, options) => { video.fade = options; };
    video.load = () => { video.released = !video.src; };
    video.remove = () => { delete host.overlay; };
    return video;
  }
  return {app, host, poster, classes, enter};
}

test('a paired workflow gives the sharp diagram priority and only streams after decode', async () => {
  const {app, poster, host, enter} = galleryStream('/images/research/llm_finetuning_workflow.gif');
  const diagram = app.images[4];
  poster.dataset.animationAfter = diagram.id = 'mechanics-llm-diagram';
  let release;
  const ready = new Promise(resolve => { release = resolve; });
  diagram.decode = () => ready;
  app.intersect([3], 2);
  assert.equal(app.hints.length, 0);
  assert.equal(diagram.loading, 'lazy');
  app.intersect([3], 1);
  assert.equal(diagram.fetchPriority, 'high');
  assert.equal(diagram.loading, 'eager');
  diagram.finish();
  app.intersect([3], 1);
  assert.equal(host.child, poster);
  assert.equal(app.requests.length, 0);
  host.closed = true;
  release();
  await ready;
  assert.equal(app.requests.length, 0);
  host.closed = false;
  const video = enter();
  assert.equal(video.src, '/images/research/llm_finetuning_workflow.seek.mp4');
  assert.equal(app.requests.length, 1);
});

test('paired previews handle a cached diagram or a failed download without preloading motion', async () => {
  for (const cached of [true, false]) {
    const app = setup(undefined, true, 3);
    const diagram = app.images[4];
    app.images[3].dataset.animationAfter = diagram.id = 'diagram';
    if (cached) diagram.finish();
    app.intersect([3], 2);
    assert.equal(app.hints.length, 0);
    app.intersect([3], 1);
    assert.equal(app.requests.length, 0);
    if (!cached) diagram.listeners.error.forEach(fn => fn());
    await Promise.resolve();
    assert.deepEqual(app.requests.map(r => r.src), ['/preview-cycle.webp']);
  }
});

test('visible long CV workflows stream once over their original reader image and resume in place', () => {
  for (const reduce of [false, true]) {
    const {app, host, poster, classes, enter} = galleryStream(undefined, reduce);
    const original = {...poster.dataset};
    poster.finish();
    app.intersect([3], 2);
    app.intersect([3], 1);
    app.intersect([3], 1, false);
    assert.equal(app.requests.length, 0);
    assert.equal(app.hints.length, 0);
    const video = enter();
    assert.equal(video.src, '/images/research/plate_transolver_workflow.seek.mp4');
    assert.ok(video.muted && video.playsInline && video.loop);
    assert.equal(video.getAttribute('aria-hidden'), 'true');
    assert.equal(host.overlay, undefined);
    video.onplaying();
    assert.ok(classes.has('research-card__stream'));
    assert.equal(host.overlay, video);
    assert.equal(host.child, poster);
    assert.equal(poster.src, '/preview-poster.webp');
    assert.deepEqual(poster.dataset, original);
    assert.equal(video.fade?.duration, reduce ? undefined : 240);
    video.currentTime = 41;
    app.intersect([3], 1, false);
    assert.ok(video.paused);
    app.intersect([3], 1);
    assert.ok(!video.paused);
    host.closed = true;
    app.events.toggle({ target: { matches: () => true, open: false } });
    assert.ok(video.paused);
    host.closed = false;
    app.events.toggle({ target: { matches: () => true, open: true, querySelectorAll: () => [poster] } });
    assert.ok(!video.paused);
    app.setVisibility('hidden');
    assert.ok(video.paused);
    app.setVisibility('visible');
    assert.ok(!video.paused);
    assert.equal(video.currentTime, 41);
    assert.equal(app.requests.length, 1);
  }
});

test('CV stream failure releases the video and requests its full-size fallback only when visible', async () => {
  for (const started of [false, true]) {
    const {app, host, poster, classes, enter} = galleryStream();
    const video = enter();
    if (started) video.onplaying();
    app.intersect([3], 1, false);
    video.onerror();
    assert.ok(video.paused && video.released);
    assert.equal(host.overlay, undefined);
    assert.equal(classes.size, 0);
    assert.equal(host.child, poster);
    assert.equal(app.requests.length, 1);
    app.intersect([3], 1);
    assert.equal(app.requests[1].src, poster.dataset.animationSrc);
    app.requests[1].img.finish();
    await Promise.resolve();
    assert.equal(host.child, app.requests[1].img);
    assert.equal(app.requests.length, 2);
  }
});

test('blocked autoplay keeps the original link and uses the full image even on a small phone', async () => {
  const {app, host, poster, enter} = galleryStream();
  poster.clientWidth = 290;
  const video = enter();
  assert.ok(video.playsInline && video.muted && video.defaultMuted);
  app.setVisibility('hidden');
  video.play = () => Promise.reject({name: 'NotAllowedError'});
  app.setVisibility('visible');
  await Promise.resolve();
  assert.equal(host.getAttribute('href'), '/images/research/plate_transolver_workflow.gif');
  assert.equal(app.requests[1].src, poster.dataset.animationSrc);
  app.requests[1].img.finish();
  await Promise.resolve();
  assert.equal(host.child, app.requests[1].img);
  assert.equal(app.requests.length, 2);
});

test('only the nine CV workflows speed up, including the PINN pair', () => {
  const cv = fs.readFileSync(path.join(__dirname,'../_pages/cv.md'),'utf8');
  const clips = [...cv.matchAll(/data-animation-src="([^"]+)"/g)].map(x=>x[1].replace('{{ workflow_animation }}','/images/research/llm_finetuning_workflow.seek.mp4'));
  assert.equal(clips.length,13);
  for (const src of clips) {
    const {poster,enter}=galleryStream(src.replace('.seek.mp4','.gif'));
    poster.dataset.animationSrc=src;
    const video=enter();
    const rate=/\/(battery_|burgers_shock_)/.test(src)?1:2;
    assert.equal(video.defaultPlaybackRate,rate,src);
    assert.equal(video.playbackRate,rate,src);
  }
});

test('slow links only preload the next clip after the current tail is buffered',()=>{
  const {first,requests}=playlist('fem-neural-operator',{downlink:1.5});
  first.onplaying();
  first.currentTime=80;
  first.duration=100;
  first.buffered={length:1,start:()=>0,end:()=>85};
  first.ontimeupdate();
  assert.equal(requests.length,1);
  first.buffered.end=()=>100;
  first.ontimeupdate();
  assert.equal(requests.length,2);
});

test('short CV animations outside a project use 1x while unrelated links keep their image', () => {
  for (const path of ['/images/research/a.pdf', 'https://example.org/a.gif', '/other/a.gif']) {
    const {enter, poster} = galleryStream(path);
    assert.equal(enter().src, poster.dataset.animationSrc);
  }
  const {enter, poster} = galleryStream('/images/research/battery_concentration.gif');
  poster.dataset.animationSrc = '/images/research/battery_concentration.display-motion.webp';
  const video = enter();
  assert.equal(video.src, '/images/research/battery_concentration.seek.mp4');
  assert.equal(video.defaultPlaybackRate, 1);
  assert.equal(video.playbackRate, 1);
});

test('a decoded preview fades the still once and survives cancellation and re-entry', async () => {
  for (const ending of ['onfinish', 'oncancel', 'reduced']) {
    const app = setup(undefined, true, 3, [], ending === 'reduced');
    const poster = app.images[3], host = app.hosts[3];
    const classes = new Set();
    host.classList = { add: key => classes.add(key), remove: key => classes.delete(key) };
    const closest = poster.closest.bind(poster);
    poster.closest = selector => selector === '.research-card > a' ? host : closest(selector);
    let fade, removed = false;
    poster.before = motion => { host.child = motion; motion.parentElement = host; };
    poster.remove = () => { poster.parentElement = null; removed = true; };
    poster.animate = (frames, options) => (fade = {frames, options});
    poster.finish();
    app.intersect([3], 1);
    const motion = app.requests[0].img;
    motion.finish();
    assert.equal(host.child, poster);
    await Promise.resolve();
    assert.equal(host.child, motion);
    if (ending === 'reduced') {
      assert.equal(fade, undefined);
    } else {
      assert.ok(classes.has('research-card__dissolve'));
      assert.equal(poster.getAttribute('aria-hidden'), 'true');
      assert.equal(fade.frames[1].opacity, 0);
      assert.equal(fade.options.duration, 240);
      fade[ending]();
      assert.ok(removed);
    }
    assert.equal(classes.size, 0);
    app.intersect([3], 1, false);
    app.intersect([3], 1, true);
    assert.equal(host.child, motion);
    assert.equal(app.requests.length, 1);
  }
});

test('no idle task fetches distant figures after the visible image decodes', async () => {
  const app = setup(undefined, true);
  assert.equal(app.idle.length, 0);
  app.intersect([0]);
  app.images[0].finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(app.decoded.includes(0) && app.cleared.includes(0));
  assert.ok(app.images.slice(1).every(img => img.loading === 'lazy'));
});

test('a folded CV picture retains its original link and restores the exact responsive source on approach or print', async () => {
  const thumb='data:image/webp;base64,QUJD', full='/original.webp 1280w, /large.webp 3200w';
  const sources=[];
  const app=setup({},true,-1,[],false,false,[],(img,host)=>{
    host.tagName='PICTURE';
    host.closed=true;
    const source={srcset:full};
    sources.push(source);
    host.querySelector=()=>source;
    img.style.backgroundImage='url("'+thumb+'")';
    if (img.index===5) img.id='mechanics-llm-diagram';
  });
  assert.equal(sources[5].srcset,full);
  assert.equal(app.images[0].src,'/image-0.webp');
  app.hosts.slice(0,3).forEach(host=>host.closed=false);
  app.events.toggle({target:{matches:()=>true,open:true,querySelectorAll:()=>app.images}});
  assert.equal(sources[0].srcset,thumb);
  app.images[0].finish();
  assert.equal(app.cleared.length,0);
  app.intersect([0]);
  assert.equal(sources[0].srcset,full);
  app.images[0].finish();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(app.cleared,[0]);
  assert.equal(sources[1].srcset,thumb);
  app.events.beforeprint();
  assert.equal(sources[1].srcset,full);
  assert.equal(sources[3].srcset,thumb);
});

test('idle pictures warm two at a time, skipping closed groups and preserving the full source',()=>{
  const sources=[];
  const app=setup({downlink:10},true,-1,[],false,false,[],(img,host)=>{
    host.closed=true;
    host.tagName='PICTURE';
    img.style.backgroundImage='url("data:image/webp;base64,QUJD")';
    const source={srcset:'/full-'+img.index+'.webp 1280w'};
    sources.push(source);
    host.querySelector=()=>source;
  });
  app.hosts.slice(1,4).forEach(h=>h.closed=false);
  app.observers[1](app.images.map(target=>({target,isIntersecting:true})));
  app.idle.shift()();
  assert.deepEqual(app.images.filter(i=>i.fetchPriority==='low').map(i=>i.index),[1,2]);
  assert.equal(sources[1].srcset,'/full-1.webp 1280w');
  assert.match(sources[0].srcset,/^data:/);
  app.images[1].finish();
  app.idle.shift()();
  assert.equal(app.images[3].fetchPriority,'low');
  app.intersect([3]);
  assert.equal(app.images[3].fetchPriority,'high');
});

test('section navigation prepares the next three images without warming earlier figures', () => {
  const app = setup();
  app.window.sitePrepareSection('#second', true);
  assert.deepEqual(app.images.filter(img => img.fetchPriority === 'high').map(img => img.index), [3, 4, 5]);
  assert.ok(app.images.slice(0, 3).every(img => img.loading === 'lazy'));
});

test('a deep link starts with the requested card even inside a long project', () => {
  const {followingImages}=require('../assets/js/section-images.js');
  const images=Array.from({length:16},(_,i)=>({i}));
  const project={contains:()=>true};
  const figure={contains:img=>img.i===10,compareDocumentPosition:img=>img.i>10?4:2};
  const target={closest:selector=>selector.includes('.research-card')?figure:project};
  assert.deepEqual(followingImages(target,images,3),images.slice(10,13));
});

test('data saver skips speculative section jumps; explicit navigation and visible animations still work', () => {
  for (const connection of [{saveData: true}, {effectiveType: '2g'}]) {
    const app = setup(connection, true, 3);
    app.window.sitePrepareSection('#second', false);
    assert.ok(app.images.every(img => img.loading === 'lazy'));
    app.window.sitePrepareSection('#second', true);
    assert.equal(app.images[3].loading, 'eager');
    assert.equal(app.requests.length, 0);
    app.intersect([3], 1);
    assert.equal(app.requests[0].src, '/preview-cycle.webp');
    assert.equal(app.hosts[3].child, app.images[3]);
  }
});

test('external, other-page and malformed anchors leave this gallery untouched', () => {
  const app = setup();
  for (const href of ['https://elsewhere.com/cv/#second', '/projects/#second', '#%invalid', '#missing']) {
    app.window.sitePrepareSection(href, true);
  }
  assert.ok(app.images.every(img => img.loading === 'lazy'));
});

test('a preview holds the actual poster until the animation is loaded and decoded', async () => {
  const app = setup(undefined, true, 3);
  const poster = app.images[3];
  poster.currentSrc = '/poster-640.webp';
  app.intersect([3]);
  assert.equal(app.requests.length, 0);
  assert.equal(poster.loading, 'eager');
  app.intersect([3], 1);
  const motion = app.requests[0].img;
  assert.notEqual(motion, poster);
  assert.equal(poster.complete, false, 'Animation starts while the poster is still loading');
  assert.deepEqual(app.requests, [{img: motion, src: '/preview-cycle.webp'}]);
  assert.equal(motion.dataset.animationPoster, '/preview-poster.webp');
  assert.equal(motion.fetchPriority, 'high');
  assert.equal(motion.getAttribute('alt'), 'Workflow');
  assert.equal(motion.getAttribute('width'), '1280');
  assert.equal(motion.getAttribute('height'), '720');
  assert.equal(motion.getAttribute('srcset'), null);
  assert.equal(motion.getAttribute('sizes'), null);
  assert.equal(app.hosts[3].child,poster);
  let unlock;
  motion.decode=()=>new Promise(resolve=>{unlock=resolve;});
  motion.finish();
  assert.equal(app.hosts[3].child,poster);
  unlock();
  await Promise.resolve();
  assert.equal(app.hosts[3].child,motion);
  assert.equal(motion.style.backgroundImage, undefined);
});

test('leaving the viewport preserves the CV image and lowers the pending request priority', async () => {
  const app = setup(undefined, true, 3);
  app.intersect([3], 1);
  const motion = app.requests[0].img;
  app.intersect([3], 1, false);
  assert.equal(app.hosts[3].child, app.images[3]);
  assert.equal(motion.src, '/preview-cycle.webp');
  assert.equal(motion.fetchPriority, 'low');
  motion.finish();
  await Promise.resolve();
  app.intersect([3], 1);
  assert.equal(app.hosts[3].child, motion);
  assert.equal(motion.fetchPriority, 'high');
  assert.deepEqual(app.requests, [{img: motion, src: '/preview-cycle.webp'}]);
});

test('CV and Projects skip AVIF on quick scroll and load it once after a visible pause', async () => {
  for (const projectCover of [false, true]) {
    const app = setup(undefined, true, 3, [], false, projectCover);
    const timers = new Set();
    app.window.setTimeout = (fn, delay) => {
      assert.equal(delay, 90);
      timers.add(fn);
      return fn;
    };
    app.window.clearTimeout = fn => timers.delete(fn);
    const poster = app.images[3];
    poster.dataset.animationSrc = projectCover ? '/Projects-PINN.avif' : '/workflow.avif';
    if (!projectCover) {
      poster.clientWidth = 500;
    }
    app.intersect([3], 2);
    assert.equal(app.hints.length, 0);
    app.intersect([3], 1);
    app.intersect([3], 1, false);
    assert.equal(timers.size, 0);
    assert.equal(app.requests.length, 0);
    app.intersect([3], 1);
    app.setVisibility('hidden');
    assert.equal(timers.size, 0);
    app.setVisibility('visible');
    app.intersect([3], 1);
    assert.equal(timers.size, 1);
    const [start] = timers;
    timers.delete(start);
    start();
    assert.equal(app.requests.length, 1);
    assert.equal(app.requests[0].src, poster.dataset.animationSrc);
    assert.equal(app.hosts[3].child, poster);
    const motion = app.requests[0].img;
    motion.finish();
    await Promise.resolve();
    app.intersect([3], 1, false);
    app.setVisibility('hidden');
    app.setVisibility('visible');
    app.intersect([3], 1);
    assert.equal(app.hosts[3].child, motion);
    assert.equal(app.requests.length, 1);
    assert.equal(timers.size, 0);
  }
});

test('nearby AVIF and visible-only cards still let a small WebP preload', () => {
  const app = setup(undefined, true, [2, 3, 4]);
  app.images[2].dataset.animationSrc = '/workflow.avif';
  app.images[3].dataset.animationPreload = 'visible';
  app.images[4].dataset.animationSrc = '/small.webp';
  app.hosts[4].top = 1050;
  app.intersect([2, 3, 4], 2);
  assert.deepEqual(app.hints.map(hint => hint.href), ['/small.webp']);
  assert.equal(app.hints[0].fetchPriority, 'low');
  assert.equal(app.requests.length, 0);
});

test('old cached compact attributes never change the source on high-DPI displays', () => {
  for (const limit of [540,800,864,960]) for(const extra of [0,1]) {
    const app=setup(undefined,true,3);
    const img=app.images[3];
    img.dataset.animationCompact='/smaller.avif';
    img.dataset.animationCompactWidth=String(limit);
    img.clientWidth=limit/2+extra;
    app.window.devicePixelRatio=2;
    app.intersect([3],1);
    assert.equal(app.requests[0].src,'/preview-cycle.webp');
  }
});

test('the closest upcoming animation preloads once at low priority and keeps its poster', async () => {
  const app = setup(undefined, true, [2, 3]);
  app.hosts[2].top = 1060;
  app.hosts[3].top = 920;
  app.intersect([2, 3], 2);
  assert.equal(app.hints.length, 1);
  const [hint] = app.hints;
  assert.equal(hint.rel, 'preload');
  assert.equal(hint.as, 'image');
  assert.equal(hint.fetchPriority, 'low');
  assert.equal(hint.href, '/preview-cycle.webp');
  assert.equal(app.hosts[3].child, app.images[3]);
  assert.equal(app.requests.length, 0);

  app.intersect([3], 1);
  assert.equal(app.requests[0].src, hint.href);
  hint.onload();
  app.intersect([2], 2);
  assert.equal(app.hints.length, 1, 'The visible animation gets the bandwidth first');
  assert.equal(hint.removed, true);
  app.requests[0].img.finish();
  await Promise.resolve();
  assert.equal(app.hints.length, 2);
});

test('preloading skips closed and hidden galleries as well as data saver', () => {
  for (const connection of [{saveData: true}, {effectiveType: '2g'}, {effectiveType:'3g'}, {downlink:2}, undefined]) {
    const app = setup(connection, true, 3);
    if (!connection) app.hosts[3].closed = true;
    app.intersect([3], 2);
    assert.equal(app.hints.length, 0);
  }
  const hidden = setup(undefined, true, 3);
  hidden.setVisibility('hidden');
  hidden.intersect([3], 2);
  assert.equal(hidden.hints.length, 0);
});

test('CV waits for its first visible, open disclosure and preserves playback on tab changes and folding', async () => {
  const app = setup(undefined, true, 3);
  const host = app.hosts[3];
  function toggle(open) {
    host.closed = !open;
    app.events.toggle({target: {open, matches: () => true, querySelectorAll: () => [host.child]}});
  }
  toggle(false);
  app.intersect([3]);
  app.intersect([3], 1);
  assert.equal(app.requests.length, 0);
  assert.equal(app.images[3].loading, 'lazy');
  app.setVisibility('hidden');
  toggle(true);
  assert.equal(host.child, app.images[3]);
  assert.equal(app.requests.length, 0);
  app.setVisibility('visible');
  app.requests[0].img.finish();
  await Promise.resolve();
  const motion = host.child;
  assert.equal(motion.src, '/preview-cycle.webp');
  assert.equal(motion.fetchPriority, 'high');
  app.setVisibility('hidden');
  assert.equal(host.child, motion);
  assert.equal(motion.fetchPriority, 'low');
  app.setVisibility('visible');
  assert.equal(host.child, motion);
  assert.equal(motion.fetchPriority, 'high');
  toggle(false);
  assert.equal(host.child, motion);
  assert.equal(motion.fetchPriority, 'low');
  app.intersect([3], 1, false);
  toggle(true);
  assert.equal(host.child, motion);
  assert.equal(motion.fetchPriority, 'low', 'An open disclosure may still be offscreen');
  app.intersect([3], 1);
  assert.equal(motion.fetchPriority, 'high');
  assert.deepEqual(app.requests, [{img: motion, src: '/preview-cycle.webp'}]);
});

test('Projects retains the same animation element through visibility and scroll changes', async () => {
  const app = setup(undefined, true, 3, [], false, true);
  app.intersect([3], 1);
  app.requests[0].img.finish();
  await Promise.resolve();
  const cover = app.hosts[3].child;
  app.setVisibility('hidden');
  assert.equal(app.hosts[3].child, cover);
  assert.equal(cover.fetchPriority, 'low');
  app.setVisibility('visible');
  assert.equal(cover.fetchPriority, 'high');
  app.intersect([3], 1, false);
  assert.equal(cover.fetchPriority, 'low');
  app.setVisibility('hidden');
  app.setVisibility('visible');
  app.intersect([3], 1);
  assert.equal(app.hosts[3].child, cover);
  assert.equal(cover.fetchPriority, 'high');
  assert.equal(app.requests.length, 1);
});

test('failed motion falls back once, keeping its poster without a retry loop', () => {
  const app = setup(undefined, true, 3);
  app.intersect([3], 1);
  const motion = app.requests[0].img;
  app.intersect([3], 1, false);
  motion.onerror();
  assert.equal(app.hosts[3].child, app.images[3]);
  assert.equal(motion.src, '/original.gif');
  motion.onerror();
  assert.equal(app.hosts[3].child, app.images[3]);
  assert.equal(motion.getAttribute('src'), null);
  assert.equal(motion.onload, null);
  assert.equal(motion.onerror, null);
  app.intersect([3], 1, false);
  app.intersect([3], 1);
  assert.equal(app.hosts[3].child, app.images[3]);
  assert.deepEqual(app.requests.map(x => x.src), ['/preview-cycle.webp', '/original.gif']);
});

test('contained films use the same source at every painted size', () => {
  for (const [height,dpr,fit] of [[424,1,'contain'],[485,1,'contain'],
    [494,1,'contain'],[424,2,'contain'],[424,1,'cover']]) {
    const app=setup(undefined,true,3);
    const img=app.images[3];
    Object.assign(img,{clientWidth:966,clientHeight:height});
    Object.assign(img.dataset,{animationCompact:'/small.avif',animationCompactWidth:'864'});
    app.window.getComputedStyle=()=>({objectFit:fit});
    app.window.devicePixelRatio=dpr;
    app.intersect([3],1);
    assert.equal(app.requests[0].src,'/preview-cycle.webp');
  }
});

test('slow connections defer preloading but request the same full preview',()=>{
  for(const connection of [{saveData:true},{effectiveType:'2g'},{effectiveType:'3g'},{downlink:2.5}]){
    const app=setup(connection,true,3);
    const img=app.images[3];
    img.clientWidth=1100;
    img.dataset.animationCompact='/small.avif';
    app.window.devicePixelRatio=2;
    app.intersect([3],2);
    assert.equal(app.hints.length,0);
    app.intersect([3],1);
    Object.assign(connection,{saveData:false,effectiveType:'4g',downlink:50});
    app.setVisibility('hidden');app.setVisibility('visible');
    assert.deepEqual(app.requests.map(req=>req.src),['/preview-cycle.webp']);
    assert.equal(img.dataset.animationSrc,'/preview-cycle.webp');
  }
});

test('the preload URL and first visible source agree after a resize', async () => {
  const expected='/preview-cycle.webp';
  for (const [w,dpr] of [[350,2],[740,1],[740,2],[0,1]]) {
    const app=setup(undefined,true,3);
    app.images[3].dataset.animationCompact='/compact.avif';
    app.images[3].clientWidth=w;
    app.window.devicePixelRatio=dpr;
    app.intersect([3],2);
    assert.equal(app.hints[0].href,expected);
    app.images[3].clientWidth=1200;
    app.intersect([3],1);
    assert.equal(app.requests[0].src,expected);
    app.requests[0].img.finish();
    await Promise.resolve();
    assert.equal(app.hosts[3].child.getAttribute('data-animation-src'),'/preview-cycle.webp');
    assert.equal(app.requests.length,1);
  }
});

test('only visible decoded motion reduces background work, including side-by-side figures', async () => {
  const app=setup(undefined,true,[2,3]);
  const signals=[];
  app.window.CustomEvent=class {constructor(name,opts){this.type=name;this.detail=opts.detail;}};
  app.window.dispatchEvent=e=>{assert.equal(e.type,'research-motion-visibility');signals.push(e.detail);};
  app.intersect([2,3],1);
  assert.deepEqual(signals,[]);
  app.requests.forEach(req=>req.img.finish());
  await Promise.resolve();
  app.intersect([2],1,false);
  assert.deepEqual(signals,[true]);
  app.intersect([3],1,false);
  app.intersect([2,3],1);
  app.setVisibility('hidden');
  assert.deepEqual(signals,[true,false,true,false]);
  assert.equal(app.requests.length,2);
});

test('a decode failure leaves the first-second poster visible until fallback decodes',async()=>{
  const app=setup(undefined,true,3);
  app.intersect([3],1);
  const motion=app.requests[0].img;
  motion.decode=()=>Promise.reject(new Error('unsupported'));
  motion.finish();
  await Promise.resolve();
  assert.equal(app.hosts[3].child,app.images[3]);
  assert.equal(motion.src,'/original.gif');
  motion.decode=()=>Promise.resolve();
  motion.finish();
  await Promise.resolve();
  assert.equal(app.hosts[3].child,motion);
});

test('video previews stream only when visible and play once before restoring the poster', () => {
  const handlers = {};
  const video = {
    dataset: { animationVideo: '/workflow.mp4' }, hiddenInDisclosure: true,
    plays: 0, pauses: 0, resets: 0,
    closest() { return this.hiddenInDisclosure ? {} : null; },
    hasAttribute(name) { return Boolean(this[name]); },
    removeAttribute(name) { delete this[name]; },
    addEventListener(name, handler) { handlers[name] = handler; },
    play() { this.plays++; return Promise.resolve(); },
    pause() { this.pauses++; },
    load() { this.resets++; }
  };
  const app = setup(undefined, true, -1, [video]);
  const intersect = isIntersecting => app.observers[1]([{ target: video, isIntersecting }]);
  intersect(true);
  assert.equal(video.src, undefined);
  video.hiddenInDisclosure = false;
  intersect(true);
  assert.equal(video.src, '/workflow.mp4');
  assert.equal(video.plays, 1);
  intersect(false);
  assert.equal(video.pauses, 2);
  intersect(true);
  assert.equal(video.plays, 2);
  handlers.ended();
  assert.equal(video.src, undefined);
  assert.equal(video.resets, 1);
  intersect(true);
  assert.equal(video.plays, 2, 'The preview stays on its poster after completion');
  assert.equal(setup(undefined, true, -1, [video], true).observers.length, 1);
  assert.equal(setup({ saveData: true }, true, -1, [video]).observers.length, 1);
});

test('collapsed figures stay lazy while the adjacent visible figure is made eager', () => {
  const app=setup(undefined,true);
  app.hosts.slice(0,3).forEach(host => { host.closed = true; });
  app.intersect([0,1,3]);
  assert.ok(app.images.slice(0,3).every(img => img.loading === 'lazy'));
  assert.equal(app.images[3].loading,'eager');
  assert.equal(app.images[4].loading,'lazy');
  app.hosts.slice(0,3).forEach(host => { host.closed = false; });
  app.events.toggle({target:{open:true,matches:()=>true,querySelectorAll:()=>app.images.slice(0,3)}});
  assert.ok(app.images.slice(0,3).every(img=>img.loading==='eager'&&img.fetchPriority==='high'));
});

test('explicit figure navigation reveals the fold before preparing images; hover does not', () => {
  const app=setup();let open=false,calls=0;
  app.images.slice(3).forEach(img=>{img.closest=()=>open?null:{};});
  app.window.siteRevealFigure=()=>{open=true;calls++;};
  app.window.sitePrepareSection('#second',false);assert.equal(calls,0);
  assert.ok(app.images.slice(3).every(img=>img.loading==='lazy'));
  app.window.sitePrepareSection('#second',true);assert.equal(calls,1);
  assert.ok(app.images.slice(3).every(img=>img.loading==='eager'));
});

test('idle MP4 preparation uses one paused player, then starts without hover or diagram decode',()=>{
  const app=setup({downlink:10},true,3,[],false,true,['/images/research/llm_finetuning_workflow.seek.mp4']);
  app.images[3].dataset.animationAfter=app.images[4].id='diagram';
  app.intersect([3],2);
  app.idle.forEach(f=>f());
  assert.equal(app.requests.length,1);
  const v=app.requests[0].img;
  assert.equal(v.preload,'metadata');
  assert.equal(v.paused,true);
  app.intersect([3],1);
  assert.equal(app.requests.length,1);
  assert.equal(v.paused,false);
  v.pause();v.oncanplay();
  assert.equal(v.paused,false);
  app.setVisibility('hidden');
  v.oncanplay();
  assert.equal(v.paused,true);
});

test('a first-frame stall retries once without manual refresh',()=>{
  const {first,timers,requests}=playlist();
  const fire=ms=>{
    const timer=[...timers].find(([,delay])=>delay===ms)[0];
    timers.delete(timer);timer();
  };
  first.readyState=0;
  first.onwaiting();
  first.onstalled();
  assert.equal(timers.size,1);
  fire(8000);
  fire(1500);
  assert.equal(requests.length,2);
  assert.equal(requests[0].src,requests[1].src);
  assert.equal(requests[1].img.paused,false);
});

test('FEM lead uses wall time and protects the active buffer',()=>{
 for (const [downlink,lead] of [[12,8],[6,15],[2,24]]) {
  const {first,requests}=playlist('fem-neural-operator',{downlink});
  first.onplaying();
  first.duration=100;
  first.buffered={length:1,start:()=>0,end:()=>100};
  first.currentTime=100-(lead+1)*2;
  first.ontimeupdate();
  assert.equal(requests.length,1);
  first.currentTime=100-(lead-1)*2;
  first.buffered.end=()=>first.currentTime+2;
  first.ontimeupdate();
  assert.equal(requests.length,1);
  first.buffered.end=()=>100;
  first.ontimeupdate();
  first.ontimeupdate();
  assert.equal(requests.length,2);
 }
});
