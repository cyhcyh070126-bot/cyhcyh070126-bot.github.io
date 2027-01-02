// One player per open GIF. The clock comes from the media element, even when
// the tab is backgrounded, a seek takes time to decode, or a loop wraps.
export function attachMotion({entry,controls,container,reveal,fallback,playbackStatus,startStream}){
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
 let duration=0,retryAt=null,retried=false,stalledOnce=false;
 let pending=null,frameCallback,frameFallback,sheet,stream,reconnectOnRelease=false;
 // The elapsed clock refers to the picture, not the last requested position.
 // While decoding, the slider and thumbnail alone indicate the destination.
 function forgetFrame(){
  if(frameCallback!=null)movie.cancelVideoFrameCallback?.(frameCallback);
  frameCallback=null;
  clearTimeout(frameFallback);
 }
 function confirm(position){
  if(!pending||movie.seeking||retryAt!==null||drag||movie.readyState<2)return;
  if(Math.abs(position-pending.at)>.15 && !(pending.at>duration-.15&&position<.15))return;
  forgetFrame();
  pending=null;
  hint.hidden=true;
  paint(position);
  if(movie.readyState>=3||!intendedPlay)clearBuffering();
  play();
 }
 function awaitPicture(request){
  if(!movie.requestVideoFrameCallback)return;
  frameCallback=movie.requestVideoFrameCallback((_,info)=>{
   if(signal.aborted||pending!==request)return;
   frameCallback=null;
   confirm(info.mediaTime);
   if(pending===request)awaitPicture(request);
  });
 }
 function checkPicture(){
  if(!pending||movie.seeking||drag||retryAt!==null||movie.readyState<2)return;
  if(!movie.requestVideoFrameCallback)return confirm(movie.currentTime);
  // A paused frame can arrive before seeked. Some browsers also suppress
  // compositor callbacks in a hidden tab. Never gate playback on that API.
  const request=pending;
  clearTimeout(frameFallback);
  frameFallback=setTimeout(()=>{
   if(pending!==request||movie.seeking||movie.readyState<2||drag||retryAt!==null)return;
   if(Math.abs(movie.currentTime-request.at)<.15)confirm(movie.currentTime);
   else if(!movie.paused&&(movie.currentTime>request.at||request.at>duration-.15)){
    confirm(request.at);sync();
   }
  },350);
 }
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
  bufferTimer=stallTimer=null;
  stalledOnce=false;
  delete controls.dataset.waiting;
  playbackStatus();
 }
 function reconnect(){
  if(signal.aborted)return;
  if(drag){reconnectOnRelease=true;return;}
  const at=pending?.at??retryAt??movie.currentTime;
  playbackStatus('Reconnecting…');
  clearTimeout(stallTimer);stallTimer=null;
  watchProgress();
  if(stream){
   if(!ready)stream.fallback();
   else stream.seek(at,true);
   return;
  }
  retryAt=at;
  movie.load();
 }
 function watchProgress(){
  // Progress elsewhere in a long movie must not keep postponing this timer.
  if(stallTimer!=null||drag)return;
  stallTimer=setTimeout(()=>{
   stallTimer=null;
   if(signal.aborted||drag)return;
   if(ready&&retryAt===null&&!movie.seeking&&movie.readyState>=3){
    checkPicture();play();return;
   }
   if(ready&&!stalledOnce){
    stalledOnce=true;reconnect();return;
   }
   playbackStatus('Still loading…',true,reconnect);
  },ready&&!stalledOnce?8000:15000);
 }
 function showBuffering(){
  if(drag)return;
  watchProgress();
  if(bufferTimer!=null)return;
  bufferTimer=setTimeout(()=>{
   bufferTimer=null;
   if(!ready||drag||signal.aborted)return;
   if(pending||movie.seeking||movie.readyState<3){
    controls.dataset.waiting='true';
    if(pending)showHint(pending.at/duration,true);
    if(retryAt===null)playbackStatus('Buffering…');
   }
  },180);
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
  button.addEventListener('click',()=>seek((pending?.at??retryAt??movie.currentTime)+amount),{signal});
 }
 function clock(t){
  const whole=Math.floor(t);
  const tenths=duration<10?'.'+(Math.floor(t*10)%10):'';
  return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0')+tenths;
 }
 function paint(t,preview=false){
  // Many displays refresh faster than the clip. Skip identical slider writes.
  const position=Math.round(t*100);
  if(position!==lastPosition){
   lastPosition=position;
   slider.value=String(t);
   slider.style.setProperty('--progress',(100*t/duration)+'%');
  }
  const stamp=clock(t);
  if(!preview&&elapsed.textContent!==stamp)elapsed.textContent=stamp;
  const label=stamp+' of '+total.textContent;
  if(slider.getAttribute?.('aria-valuetext')!==label)slider.setAttribute('aria-valuetext',label);
 }
 function sync(){
  if(ready&&!drag&&!movie.seeking&&!pending&&retryAt===null)paint(movie.currentTime);
 }
 function tick(now=performance.now()){
  if(movie.paused||signal.aborted)return;
  if(!movie.seeking&&now-lastPaint>=32){sync();lastPaint=now;}
  frame=requestAnimationFrame(tick);
 }
 function play(){
  if(!ready||!intendedPlay||drag||movie.seeking||!movie.paused||signal.aborted||retryAt!==null)return;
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
  return Math.min(duration-.001,Math.max(0,value));
 }
 function seek(value){
  if(!ready)return;
  const t=clamp(value);
  if(!drag){
   forgetFrame();
   clearBuffering();
   pending={at:t};
   paint(t,true);
   if(retryAt!==null){retryAt=t;showBuffering();return;}
   // A cached preview may have finished during the drag. Releasing on that
   // very frame will not trigger another presentation on a paused player.
   if(movie.currentTime===t&&!movie.seeking&&movie.readyState>=2){
    confirm(t);
    return;
   }
   awaitPicture(pending);
  }
  if(!drag)stream?.seek(t);
  if(movie.currentTime!==t)movie.currentTime=t;
  if(!drag){checkPicture();if(pending)showBuffering();}
 }
 function loadSheet(){
  if(typeof Image==='undefined'||window.navigator?.connection?.saveData)return;
  const name=entry.file.match(/\/([\w-]+)\.(?:gif|seek\.mp4)$/i)?.[1];
  if(!name)return;
  const image=new Image();
  image.fetchPriority='low';image.decoding='async';
  image.onload=()=>{
   if(signal.aborted)return;
   const step=duration>150?2:duration>=20?1:.25;
   const rows=Math.ceil(duration/step/10);
   sheet={step,rows};
   hint.style.setProperty('--sheet','url("'+image.src+'")');
   hint.style.setProperty('--rows',String(rows));
   hint.style.setProperty('--aspect',String(image.naturalWidth*rows/(10*image.naturalHeight)));
   hint.dataset.preview='true';
   if(!hint.hidden)showHint(Number(hint.dataset.fraction),!!pending&&!drag);
  };
  image.src='/assets/seek-previews/'+name+'.webp';
 }
 function showHint(fraction,loading=false){
  const x=Math.min(1,Math.max(0,fraction));
  hint.dataset.fraction=String(x);
  hint.textContent=(loading?'Loading ':'')+clock(x*duration)+(loading?'…':'');
  if(sheet){
   const i=Math.min(Math.ceil(duration/sheet.step)-1,Math.floor(x*duration/sheet.step));
   hint.style.setProperty('--tile-x',((i%10)*100/9)+'%');
   hint.style.setProperty('--tile-y',(Math.floor(i/10)*100/Math.max(1,sheet.rows-1))+'%');
  }
  const edge=sheet?'min(110px, 35%)':loading?'64px':'32px';
  hint.style.left='clamp('+edge+', '+(x*100)+'%, 100% - '+edge+')';
  hint.hidden=false;
 }
 function previewBuffered(){
  const t=drag?.target;
  if(t==null||movie.seeking||retryAt!==null||Math.abs(movie.currentTime-t)<.001)return;
  // Preview cached frames only. A drag across the timeline should result in
  // one remote seek on release, not a succession of abandoned range requests.
  const buffered=movie.buffered;
  for(let i=0;i<buffered.length;i++){
   if(buffered.start(i)<=t&&t<buffered.end(i))return seek(t);
  }
 }
 function scrub(){
  if(!ready)return;
  const t=clamp(slider.valueAsNumber);
  if(!drag)return seek(t);
  drag.target=t;
  paint(t,true);
  showHint(t/duration);
  previewBuffered();
 }
 function finishDrag(event){
  if(!drag||(event.pointerId!=null&&event.pointerId!==drag.id))return;
  const {target}=drag;
  drag=null;
  hint.hidden=true;
  if(target!=null)seek(target);
  else if(pending)seek(pending.at);
  if(reconnectOnRelease){reconnectOnRelease=false;reconnect();return;}
  if(movie.seeking||retryAt!==null)showBuffering();
  else play();
 }

 enable(false);
 controls.setAttribute('aria-busy','true');
 hint.hidden=true;
 delete hint.dataset.preview;
 delete controls.dataset.waiting;
 transport(false);
 slider.value='0';
 slider.style.setProperty('--progress','0%');
 slider.style.setProperty('--buffered','none');
 slider.removeAttribute('aria-valuetext');
 const workflow=/(?:_workflow(?:_web)?|_pinn_prediction)\.(?:gif|seek\.mp4)$/i.test(entry.file);
 speed.value=workflow?'1.5':'1';
 movie.defaultPlaybackRate=movie.playbackRate=Number(speed.value);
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
  if(!pending)clearBuffering();
  else checkPicture();
  if(ready){play();return;}
  if(!(movie.duration>0&&Number.isFinite(movie.duration)))return fallback();
  duration=movie.duration;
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
  loadSheet();
 }
 movie.addEventListener('canplay',prepared,{signal});
 movie.addEventListener('progress',()=>{
  updateBuffered();
  if(!ready||movie.seeking||(movie.readyState<3&&intendedPlay))watchProgress();
 },{signal});
 movie.addEventListener('loadedmetadata',()=>{
  movie.playbackRate=Number(speed.value);
  if(retryAt===null)return;
  const t=retryAt;
  retryAt=null;
  if(t>0)movie.currentTime=clamp(t);
 },{signal});
 movie.addEventListener('click',togglePlay,{signal});
 movie.addEventListener('error',()=>{
  if(stream)return stream.fallback();
  // Retry a dropped connection once at the requested timestamp. A missing
  // or unsupported MP4 can use the original animated image immediately.
  if(movie.error?.code!==2)return fallback();
  if(ready&&(pending||retryAt!==null)&&(retried||stalledOnce)){
   retryAt=pending?.at??retryAt??movie.currentTime;
   playbackStatus('Connection interrupted.',true,reconnect);
   return;
  }
  if(retried)return fallback();
  retried=true;
  reconnect();
 },{signal});
 movie.addEventListener('play',()=>transport(true),{signal});
 movie.addEventListener('playing',()=>{
  retried=false;
  if(!pending)clearBuffering();else checkPicture();
  cancelAnimationFrame(frame);tick();
 },{signal});
 movie.addEventListener('pause',()=>{
  cancelAnimationFrame(frame);
  if(!drag&&!movie.seeking&&movie.paused&&!intendedPlay)transport(false);
  sync();
 },{signal});
 movie.addEventListener('waiting',()=>{cancelAnimationFrame(frame);showBuffering();},{signal});
 movie.addEventListener('seeking',showBuffering,{signal});
 movie.addEventListener('seeked',()=>{
  if(movie.seeking)return;
  // While one picture was decoding the thumb may have moved many times.
  // Follow only the latest buffered destination, even if the finger stopped.
  if(drag)return previewBuffered();
  updateBuffered();
  checkPicture();
  if(!intendedPlay&&movie.readyState>=2)return;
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
  clearBuffering();
  movie.pause();
  showHint(slider.valueAsNumber/duration);
 },{signal});
 slider.addEventListener('input',scrub,{signal});
 slider.addEventListener('pointermove',event=>{
  if(!ready||drag||pending||event.pointerType==='touch')return;
  const rect=slider.getBoundingClientRect();
  showHint((event.clientX-rect.left-7)/Math.max(1,rect.width-14));
 },{signal});
 slider.addEventListener('pointerleave',()=>{if(!drag&&!pending)hint.hidden=true;},{signal});
 slider.addEventListener('lostpointercapture',finishDrag,{signal});
 for(const name of ['pointerup','pointercancel','blur']){
  window.addEventListener(name,finishDrag,{signal});
 }
 slider.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  hint.hidden=true;
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1}[event.key];
  if(delta){event.preventDefault();seek((pending?.at??retryAt??movie.currentTime)+delta);}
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

 watchProgress();
 const url=entry.file.replace(/\.gif$/i,'.seek.mp4');
 const name=entry.file.match(/\/([\w-]+)\.(?:gif|seek\.mp4)$/i)?.[1];
 function nativePlayback(){
  if(signal.aborted)return;
  stream=null;
  if(ready)retryAt=pending?.at??movie.currentTime;
  movie.src=url;
 }
 // Unsupported browsers retain the fast-start MP4 and its native byte ranges.
 if(startStream&&name){
  try{stream=startStream(movie,url,'/assets/seek-previews/'+name+'.json',nativePlayback,updateBuffered);}
  catch{nativePlayback();}
 }else nativePlayback();
 return ()=>{
  controller.abort();
  stream?.stop();
  forgetFrame();
  delete controls.dataset.waiting;
  delete hint.dataset.preview;
  hint.hidden=true;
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
