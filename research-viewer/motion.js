// One player per open GIF. The clock comes from the media element, even when
// the tab is backgrounded, a seek takes time to decode, or a loop wraps.
export function attachMotion({entry,controls,container,reveal,fallback}){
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
 let url,frame,drag,ready=false;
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
 function tick(){
  sync();
  if(!movie.paused&&!signal.aborted)frame=requestAnimationFrame(tick);
 }
 function play(){
  if(ready)movie.play().catch(()=>{if(!signal.aborted)transport(!movie.paused);});
 }
 function togglePlay(){
  if(movie.paused)play();else movie.pause();
 }
 function seek(value){
  if(!ready)return;
  // Seeking exactly to duration on a looping video can land on frame zero.
  const t=Math.min(movie.duration-.001,Math.max(0,value));
  movie.currentTime=t;
  paint(t);
 }
 function finishDrag(event){
  if(!drag||(event.pointerId!=null&&event.pointerId!==drag.id))return;
  const {resume}=drag;
  drag=null;
  if(resume)play();
 }

 enable(false);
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
  ready=true;
  const jump=movie.duration<10?1:5;
  jumpButton(back,-jump);jumpButton(forward,jump);
  slider.max=String(movie.duration);
  total.textContent=clock(movie.duration);
  elapsed.textContent='';
  reveal(movie);
  enable(true);
  sync();
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)play();
 },{once:true,signal});
 movie.addEventListener('error',fallback,{once:true,signal});
 movie.addEventListener('play',()=>transport(true),{signal});
 movie.addEventListener('playing',()=>{cancelAnimationFrame(frame);tick();},{signal});
 movie.addEventListener('pause',()=>{cancelAnimationFrame(frame);transport(false);sync();},{signal});
 movie.addEventListener('waiting',()=>cancelAnimationFrame(frame),{signal});
 movie.addEventListener('seeked',sync,{signal});
 movie.addEventListener('timeupdate',sync,{signal});
 toggle.addEventListener('click',togglePlay,{signal});
 speed.addEventListener('change',()=>{movie.playbackRate=Number(speed.value);},{signal});
 slider.addEventListener('pointerdown',event=>{
  if(event.button!==0||!event.isPrimary||!ready)return;
  drag={id:event.pointerId,resume:!movie.paused};
  movie.pause();
 },{signal});
 slider.addEventListener('input',()=>seek(slider.valueAsNumber),{signal});
 for(const name of ['pointerup','pointercancel','blur']){
  window.addEventListener(name,finishDrag,{signal});
 }
 slider.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1}[event.key];
  if(delta){event.preventDefault();seek(movie.currentTime+delta);}
 },{signal});
 document.addEventListener('keydown',event=>{
  if(!ready||event.key!==' '||event.ctrlKey||event.metaKey||event.altKey||
     event.target.closest('button,select,a,textarea,[contenteditable]'))return;
  event.preventDefault();
  if(!event.repeat)togglePlay();
 },{signal});

 // Keep the opening still and a disabled, stationary bar until *all* bytes
 // are available for random access and the decoder can present the image.
 async function load(){
  if(!movie.canPlayType('video/mp4'))throw new Error('MP4 playback unavailable');
  const response=await fetch(entry.file.replace(/\.gif$/i,'.seek.mp4'),{signal,priority:'high'});
  if(!response.ok)throw new Error('Animation unavailable');
  const bytes=await response.blob();
  if(signal.aborted)return;
  url=URL.createObjectURL(bytes);
  movie.src=url;
 }
 load().catch(()=>{if(!signal.aborted)fallback();});
 return ()=>{
  controller.abort();
  cancelAnimationFrame(frame);
  controls.hidden=true;
  container.classList.remove('has-motion');
  movie.onclick=null;
  movie.pause();
  movie.removeAttribute('src');
  movie.load();
  if(url)URL.revokeObjectURL(url);
 };
}
