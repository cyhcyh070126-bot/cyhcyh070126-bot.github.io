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
 let frame,drag,bufferTimer,previewTimer,lastPosition=-1,lastPaint=0,ready=false;
 let manualStart=false;
 const startTimer=setTimeout(()=>playbackStatus('Still loading…',true),10000);
 function clearBuffering(){
  clearTimeout(bufferTimer);
  playbackStatus();
 }
 function showBuffering(){
  clearTimeout(bufferTimer);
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
  if(ready&&!drag)paint(movie.currentTime);
 }
 function tick(now=performance.now()){
  if(movie.paused||signal.aborted)return;
  if(!movie.seeking&&now-lastPaint>=32){sync();lastPaint=now;}
  frame=requestAnimationFrame(tick);
 }
 function play(){
  movie.play().catch(()=>{if(!signal.aborted)transport(!movie.paused);});
 }
 function togglePlay(){
  if(!ready)manualStart=true;
  if(movie.paused)play();else movie.pause();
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
  clearTimeout(previewTimer);
  // Scrub buffered ranges immediately. For distant frames, wait for the
  // pointer to settle instead of opening a new HTTP range on every pixel.
  const buffered=movie.buffered;
  for(let i=0;i<buffered.length;i++){
   if(buffered.start(i)<=t&&t<buffered.end(i)&&!movie.seeking)return seek(t);
  }
  previewTimer=setTimeout(()=>seek(t),150);
 }
 function finishDrag(event){
  if(!drag||(event.pointerId!=null&&event.pointerId!==drag.id))return;
  clearTimeout(previewTimer);
  const {resume,target}=drag;
  drag=null;
  hint.hidden=true;
  if(target!=null)seek(target);
  if(resume)play();
  else if(movie.seeking)showBuffering();
 }

 enable(false);
 // Some mobile browsers only fetch metadata until the first explicit play.
 toggle.disabled=false;
 hint.hidden=true;
 transport(false);
 slider.value='0';
 slider.style.setProperty('--progress','0%');
 slider.removeAttribute('aria-valuetext');
 speed.value='1';
 total.textContent='Loading…';
 elapsed.textContent='0:00';
 for(const button of [back,forward])button.querySelector('text').textContent='';
 controls.hidden=false;

 movie.addEventListener('canplay',()=>{
  if(!(movie.duration>0&&Number.isFinite(movie.duration)))return fallback();
  clearTimeout(startTimer);
  ready=true;
  const jump=movie.duration<10?1:5;
  jumpButton(back,-jump);jumpButton(forward,jump);
  slider.max=String(movie.duration);
  total.textContent=clock(movie.duration);
  elapsed.textContent='';
  reveal(movie);
  enable(true);
  sync();
  if(!manualStart&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)play();
 },{once:true,signal});
 movie.addEventListener('error',fallback,{once:true,signal});
 movie.addEventListener('play',()=>transport(true),{signal});
 movie.addEventListener('playing',()=>{clearBuffering();cancelAnimationFrame(frame);tick();},{signal});
 movie.addEventListener('pause',()=>{cancelAnimationFrame(frame);transport(false);sync();},{signal});
 movie.addEventListener('waiting',()=>{cancelAnimationFrame(frame);showBuffering();},{signal});
 movie.addEventListener('seeking',showBuffering,{signal});
 movie.addEventListener('seeked',()=>{clearBuffering();sync();},{signal});
 movie.addEventListener('canplay',clearBuffering,{signal});
 movie.addEventListener('timeupdate',sync,{signal});
 toggle.addEventListener('click',togglePlay,{signal});
 speed.addEventListener('change',()=>{movie.playbackRate=Number(speed.value);},{signal});
 slider.addEventListener('pointerdown',event=>{
  if(event.button!==0||!event.isPrimary||!ready)return;
  drag={id:event.pointerId,resume:!movie.paused};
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

 // The metadata is at the front of every MP4. Let the browser request byte
 // ranges for a seek, while the poster stays in place until canplay.
 movie.src=entry.file.replace(/\.gif$/i,'.seek.mp4');
 return ()=>{
  controller.abort();
  clearTimeout(startTimer);
  clearTimeout(previewTimer);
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
