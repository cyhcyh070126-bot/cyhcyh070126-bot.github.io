// One player per open GIF. The clock comes from the media element, even when
// the tab is backgrounded, a seek takes time to decode, or a loop wraps.
export function attachMotion({entry,controls,container,reveal,fallback,playbackStatus}){
 const controller=new AbortController();
 const {signal}=controller;
 const movie=document.createElement('video');
 movie.dataset.motion='';
 movie.muted=true;
 movie.loop=true;
 movie.playsInline=true;
 movie.preload='auto';
 movie.setAttribute('aria-label',entry.title);

 const toggle=controls.querySelector('#motion-toggle');
 const back=controls.querySelector('#motion-back');
 const forward=controls.querySelector('#motion-forward');
 const slider=controls.querySelector('#motion-seek');
 const elapsed=controls.querySelector('#motion-time strong');
 const total=controls.querySelector('#motion-time span');
 const speed=controls.querySelector('#motion-speed');
 const hint=controls.querySelector('#motion-hint');
 const fullscreen=controls.querySelector('#motion-fullscreen');
 let frame,drag,bufferTimer,stallTimer,lastPosition=-1,lastPaint=0,ready=false;
 const stage=container.parentElement;
 let intendedPlay=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 let retryAt=null,retried=false;
 function sizeStage(){
  const width=movie.videoWidth||entry.originalWidth||1080;
  const height=movie.videoHeight||entry.originalHeight||width*9/16;
  // At 125% a 1440-wide movie gets 1152 CSS px, one source pixel per screen
  // pixel. Do not shrink small figures or phone viewports to chase device DPR.
  const density=Math.min(1.6,Math.max(1,window.devicePixelRatio||1));
  const fit=Math.min(1152,width,Math.max(960,width/density));
  stage.style.setProperty('--fit-width',fit+'px');
  stage.style.setProperty('--ratio',String(width/height));
 }
 sizeStage();
 window.addEventListener('resize',sizeStage,{signal});
 function clearBuffering(){
  clearTimeout(bufferTimer);
  clearTimeout(stallTimer);
  playbackStatus();
 }
 function watchProgress(){
  clearTimeout(stallTimer);
  stallTimer=setTimeout(()=>{
   if(!ready||movie.seeking||movie.readyState<3)playbackStatus('Still loading…',true);
  },15000);
 }
 function showBuffering(){
  clearTimeout(bufferTimer);
  watchProgress();
  bufferTimer=setTimeout(()=>{
   if(ready&&!drag&&(movie.seeking||movie.readyState<3))playbackStatus('Buffering…');
  },400);
 }
 function enable(value){
  for(const control of [toggle,back,forward,slider,speed])control.disabled=!value;
 }
 function transport(playing){
  const label=playing?'Pause':'Play';
  toggle.title=label+' (Space)';
  toggle.setAttribute('aria-label',label);
  toggle.dataset.playing=String(playing);
 }
 function jumpButton(button,amount){
  const seconds=Math.abs(amount);
  const label=(amount<0?'Back ':'Forward ')+seconds+(seconds===1?' second':' seconds');
  button.title=label;
  button.setAttribute('aria-label',label);
  button.querySelector('text').textContent=seconds;
  button.addEventListener('click',()=>seek(movie.currentTime+amount),{signal});
 }
 function clock(t){
  const whole=Math.floor(t);
  const tenths=movie.duration<10?'.'+(Math.floor(t*10)%10):'';
  return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0')+tenths;
 }
 function paint(t){
  // Many displays refresh faster than the clip. Skip identical slider writes.
  const position=Math.round(t*100);
  if(position===lastPosition)return;
  lastPosition=position;
  slider.value=String(t);
  slider.style.setProperty('--progress',(100*t/movie.duration)+'%');
  const stamp=clock(t);
  if(elapsed.textContent!==stamp){
   elapsed.textContent=stamp;
   slider.setAttribute('aria-valuetext',stamp+' of '+total.textContent);
  }
 }
 function sync(){
  if(ready&&!drag&&!movie.seeking)paint(movie.currentTime);
 }
 function tick(now=performance.now()){
  if(movie.paused||signal.aborted)return;
  if(!movie.seeking&&now-lastPaint>=32){sync();lastPaint=now;}
  frame=requestAnimationFrame(tick);
 }
 function play(){
  if(!ready||!intendedPlay||drag||movie.seeking||!movie.paused||signal.aborted)return;
  if(movie.readyState<3){showBuffering();return;}
  movie.play().catch(error=>{
   if(signal.aborted||drag||!movie.paused||error.name==='AbortError')return;
   intendedPlay=false;transport(false);
  });
 }
 function togglePlay(){
  if(!ready||drag)return;
  intendedPlay=!intendedPlay;
  transport(intendedPlay);
  if(intendedPlay)play();else movie.pause();
 }
 function clamp(value){
  // Seeking exactly to duration on a looping video can land on frame zero.
  return Math.min(movie.duration-.001,Math.max(0,value));
 }
 function seek(value){
  if(!ready)return;
  const t=clamp(value);
  if(movie.currentTime!==t)movie.currentTime=t;
  paint(t);
 }
 function showHint(fraction){
  const x=Math.min(1,Math.max(0,fraction));
  hint.textContent=clock(x*movie.duration);
  hint.style.left='clamp(32px, '+(x*100)+'%, 100% - 32px)';
  hint.hidden=false;
 }
 function scrub(){
  if(!ready)return;
  const t=clamp(slider.valueAsNumber);
  if(!drag)return seek(t);
  drag.target=t;
  paint(t);
  showHint(t/movie.duration);
  // Preview cached frames only. A drag across the timeline should result in
  // one remote seek on release, not a succession of abandoned range requests.
  const buffered=movie.buffered;
  for(let i=0;i<buffered.length;i++){
   if(buffered.start(i)<=t&&t<buffered.end(i)&&!movie.seeking)return seek(t);
  }
 }
 function finishDrag(event){
  if(!drag||(event.pointerId!=null&&event.pointerId!==drag.id))return;
  const {target}=drag;
  drag=null;
  hint.hidden=true;
  if(target!=null)seek(target);
  if(movie.seeking)showBuffering();
  else play();
 }

 enable(false);
 controls.setAttribute('aria-busy','true');
 hint.hidden=true;
 transport(false);
 slider.value='0';
 slider.style.setProperty('--progress','0%');
 slider.style.setProperty('--buffered','none');
 slider.removeAttribute('aria-valuetext');
 speed.value='1';
 total.textContent='Loading…';
 elapsed.textContent='0:00';
 for(const button of [back,forward])button.querySelector('text').textContent='';
 controls.hidden=false;

 function updateBuffered(){
  if(!(movie.duration>0&&Number.isFinite(movie.duration)))return;
  const ranges=movie.buffered,stops=[];
  for(let i=0;i<ranges.length;i++){
   const from=(ranges.start(i)/movie.duration*100).toFixed(2)+'%';
   const to=(ranges.end(i)/movie.duration*100).toFixed(2)+'%';
   stops.push('transparent '+from,'var(--loaded) '+from+' '+to,'transparent '+to);
  }
  slider.style.setProperty('--buffered',stops.length?'linear-gradient(to right,'+stops.join(',')+')':'none');
 }
 function prepared(){
  if(movie.seeking||movie.readyState<3||retryAt!==null)return;
  clearBuffering();
  if(ready){play();return;}
  if(!(movie.duration>0&&Number.isFinite(movie.duration)))return fallback();
  ready=true;
  sizeStage();
  controls.removeAttribute('aria-busy');
  const jump=movie.duration<10?1:5;
  jumpButton(back,-jump);jumpButton(forward,jump);
  slider.max=String(movie.duration);
  total.textContent=clock(movie.duration);
  elapsed.textContent='';
  reveal(movie);
  enable(true);
  updateBuffered();
  sync();
  play();
 }
 movie.addEventListener('canplay',prepared,{signal});
 movie.addEventListener('progress',()=>{
  updateBuffered();
  if(!ready||movie.seeking||movie.readyState<3)watchProgress();
 },{signal});
 movie.addEventListener('loadedmetadata',()=>{
  if(retryAt===null)return;
  const t=retryAt;
  retryAt=null;
  movie.playbackRate=Number(speed.value);
  if(t>0)movie.currentTime=clamp(t);
 },{signal});
 movie.addEventListener('click',togglePlay,{signal});
 movie.addEventListener('error',()=>{
  // Retry a dropped connection once at the requested timestamp. A missing
  // or unsupported MP4 can use the original animated image immediately.
  if(movie.error?.code!==2||retried)return fallback();
  retried=true;
  retryAt=movie.currentTime;
  playbackStatus('Reconnecting…');
  watchProgress();
  movie.load();
 },{signal});
 movie.addEventListener('play',()=>transport(true),{signal});
 movie.addEventListener('playing',()=>{clearBuffering();cancelAnimationFrame(frame);tick();},{signal});
 movie.addEventListener('pause',()=>{
  cancelAnimationFrame(frame);
  if(!drag&&!movie.seeking&&movie.paused&&!intendedPlay)transport(false);
  sync();
 },{signal});
 movie.addEventListener('waiting',()=>{cancelAnimationFrame(frame);showBuffering();},{signal});
 movie.addEventListener('seeking',showBuffering,{signal});
 movie.addEventListener('seeked',()=>{
  if(movie.seeking||drag)return;
  updateBuffered();
  if(movie.readyState<3){showBuffering();return;}
  prepared();sync();
  if(!movie.paused){cancelAnimationFrame(frame);tick();}
 },{signal});
 movie.addEventListener('timeupdate',sync,{signal});
 toggle.addEventListener('click',togglePlay,{signal});
 speed.addEventListener('change',()=>{movie.playbackRate=Number(speed.value);},{signal});
 slider.addEventListener('pointerdown',event=>{
  if(event.button!==0||!event.isPrimary||!ready)return;
  drag={id:event.pointerId};
  slider.setPointerCapture?.(event.pointerId);
  movie.pause();
  showHint(slider.valueAsNumber/movie.duration);
 },{signal});
 slider.addEventListener('input',scrub,{signal});
 slider.addEventListener('pointermove',event=>{
  if(!ready||drag||event.pointerType==='touch')return;
  const rect=slider.getBoundingClientRect();
  showHint((event.clientX-rect.left-7)/Math.max(1,rect.width-14));
 },{signal});
 slider.addEventListener('pointerleave',()=>{if(!drag)hint.hidden=true;},{signal});
 slider.addEventListener('lostpointercapture',finishDrag,{signal});
 for(const name of ['pointerup','pointercancel','blur']){
  window.addEventListener(name,finishDrag,{signal});
 }
 slider.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  hint.hidden=true;
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1}[event.key];
  if(delta){event.preventDefault();seek(movie.currentTime+delta);}
 },{signal});
 function syncFullscreen(){
  const label=document.fullscreenElement?'Exit fullscreen':'Enter fullscreen';
  fullscreen.title=label+' (F)';
  fullscreen.setAttribute('aria-label',label);
 }
 async function toggleFullscreen(){
  try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else await document.documentElement.requestFullscreen();
  }catch{
   // Embedded readers can disallow fullscreen despite API support.
   if(!signal.aborted&&!document.fullscreenElement)fullscreen.hidden=true;
  }
 }
 fullscreen.hidden=!document.fullscreenEnabled;
 if(!fullscreen.hidden){
  syncFullscreen();
  document.addEventListener('fullscreenchange',syncFullscreen,{signal});
  fullscreen.addEventListener('click',toggleFullscreen,{signal});
 }
 document.addEventListener('keydown',event=>{
  if(drag||event.ctrlKey||event.metaKey||event.altKey||
     event.target.closest('select,textarea,[contenteditable]'))return;
  if(!fullscreen.hidden&&event.key.toLowerCase()==='f'&&!event.repeat)return toggleFullscreen();
  if(event.key!==' '||event.target.closest('button,a'))return;
  event.preventDefault();
  if(!event.repeat)togglePlay();
 },{signal});

 // These fast-start MP4s have the index at the front. Let the media stack
 // fetch ranges and reuse its cache instead of waiting for a complete Blob.
 watchProgress();
 movie.src=entry.file.replace(/\.gif$/i,'.seek.mp4');
 return ()=>{
  controller.abort();
  clearTimeout(stallTimer);
  clearTimeout(bufferTimer);
  cancelAnimationFrame(frame);
  if(document.fullscreenElement&&document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{});
  controls.hidden=true;
  container.classList.remove('has-motion');
  movie.onclick=null;
  movie.pause();
  movie.removeAttribute('src');
  movie.load();
 };
}
