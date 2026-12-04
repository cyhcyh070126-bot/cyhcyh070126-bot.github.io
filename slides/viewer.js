'use strict';
const $=id=>document.getElementById(id);
const projectDecks = new Map([
 ['convlstm-battery', { title: 'ConvLSTM Modeling of Chemo-Mechanical Fields in Battery Materials', numbers: ['4', '5', '6'] }],
 ['burgers-pinn', { title: 'Physics-Informed Neural Networks for Shock Capturing', numbers: ['7', '8', '9', '10'] }],
 ['mechanics-llm', { title: 'Instruction Fine-Tuning for Mechanics of Materials', numbers: ['2', '3'] }],
]);
const projectId = new URLSearchParams(location.search).get('project');
const projectDeck = document.body.hasAttribute('data-project-decks') && projectDecks.get(projectId);
if (projectDeck) {
 document.title = projectDeck.title;
 document.querySelector('h1').textContent = projectDeck.title;
 $('back-to-projects').hash = `project-${projectId}`;
 for (const slide of document.querySelectorAll('.slide')) {
  if (!projectDeck.numbers.includes(slide.id.slice(6))) slide.remove();
 }
 for (const option of [...$('slide-select').options]) {
  if (projectDeck.numbers.includes(option.value)) {
   option.textContent = option.textContent.replace(/^\d+\. /, '');
  } else {
   option.remove();
  }
 }
 for (const button of document.querySelectorAll('[data-slide]')) {
  if (!projectDeck.numbers.includes(button.dataset.slide)) {
   button.remove();
  } else {
   const label = button.querySelector('span');
   label.textContent = label.textContent.replace(/^\d+\. /, '');
   button.setAttribute('aria-label', `Go to ${label.textContent}`);
  }
 }
}
const slides = [...document.querySelectorAll('.slide')];
const indexForSlide = id => Math.max(1, 1 + slides.findIndex(slide => slide.id === id));
let current=1,playing=true;
const loadBackground=(slide,priority='auto')=>{
 const img=slide.querySelector('.background');img.fetchPriority=priority;
 if(!img.getAttribute('src'))img.src=img.dataset.src;
 const reveal=()=>{img.classList.add('loaded');slide.classList.add('loaded');};
 return img.decode().then(reveal).catch(async()=>{
  if(!img.dataset.fallback||img.dataset.usedFallback)return;
  img.dataset.usedFallback='true';img.src=img.dataset.fallback;
  try{await img.decode();reveal();}catch{}
 });
};
function useFallback(video){
 const wrap=video.parentElement;if(wrap.querySelector('img'))return;
 video.pause();const img=new Image();img.alt=video.getAttribute('aria-label');img.style.cssText=video.style.cssText;
 img.onload=()=>{video.hidden=true;wrap.classList.add('ready');};
 img.src=video.dataset.fallback;wrap.append(img);
}
function loadVideo(video,play=false){
 if(!video.getAttribute('src')){video.src=video.dataset.src;video.load();}
 if(play&&playing)video.play().catch(()=>{if(video.closest('.slide').hidden||!playing)return;useFallback(video);});
}
document.querySelectorAll('.animation video').forEach(video=>{
 video.muted=true;
 video.addEventListener('loadeddata',()=>video.parentElement.classList.add('ready'));
 video.addEventListener('error',()=>useFallback(video));
});
function show(n,update=true){
 n=Math.max(1,Math.min(slides.length,Number(n)||1));current=n;
 slides.forEach((s,i)=>{s.hidden=i!==n-1;s.querySelectorAll('video').forEach(v=>{if(i===n-1&&playing)loadVideo(v,true);else v.pause();});});
 const active=slides[n-1];
  const deckNumber = active.id.slice(6);
  $('slide-select').value=deckNumber;$('slide-number').textContent=String(n);$('prev').disabled=n===1;$('next').disabled=n===slides.length;$('status').textContent=n+' / '+slides.length;
  document.querySelectorAll('[data-slide]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.slide===deckNumber)));
  if(update)history.replaceState(null,'','#'+active.id);
 // Show the requested page first. Keep visited assets cached and warm the next page.
 loadBackground(active,'high').then(async()=>{
  if(current!==n||document.hidden)return;
  for(const offset of [1,2]){
   const next=slides[n-1+offset];if(!next||current!==n)break;
   await loadBackground(next,'low');
   if(offset===1&&current===n)next.querySelectorAll('video').forEach(v=>loadVideo(v));
  }
 });
}
$('stage').addEventListener('click',e=>{
 if(e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.defaultPrevented)return;
 if(!e.target.closest('.slide')||e.target.closest('a,button,input,select,textarea'))return;
 if(window.getSelection()?.toString())return;
 show(current+1);
});
$('prev').onclick=()=>show(current-1);$('next').onclick=()=>show(current+1);$('slide-select').onchange=e=>show(indexForSlide('slide-'+e.target.value));
document.querySelectorAll('[data-slide]').forEach(b=>b.onclick=()=>{show(indexForSlide('slide-'+b.dataset.slide));$('viewer').scrollIntoView({block:'start'});});
const motionButton = $('motion');
if (motionButton) {
 motionButton.hidden = !document.querySelector('.animation video');
 motionButton.onclick = () => {
  playing = !playing;
  $('viewer').classList.toggle('playing', playing);
  motionButton.textContent = playing ? 'Pause GIFs' : 'Play GIFs';
  motionButton.setAttribute('aria-pressed', String(!playing));
  show(current, false);
 };
}
function fullLabel(){$('fullscreen').textContent=document.fullscreenElement||$('viewer').classList.contains('expanded')?'Exit full screen':'Full screen';}
$('fullscreen').onclick=async()=>{const v=$('viewer');if(document.fullscreenElement)await document.exitFullscreen();else if(v.classList.contains('expanded')){v.classList.remove('expanded');document.body.style.overflow='';}else{try{if(!v.requestFullscreen)throw Error();await v.requestFullscreen();}catch{v.classList.add('expanded');document.body.style.overflow='hidden';}}fullLabel();};
let wasFullscreen=!!document.fullscreenElement,fullscreenExitedAt=-Infinity;
document.addEventListener('fullscreenchange',()=>{
 const isFullscreen=!!document.fullscreenElement;
 if(wasFullscreen&&!isFullscreen)fullscreenExitedAt=performance.now();
 wasFullscreen=isFullscreen;fullLabel();
});
document.addEventListener('keyup',e=>{if(e.key==='Escape')fullscreenExitedAt=-Infinity;});
function escapeViewer(e){
 e.preventDefault();if(e.repeat)return;
 if(document.fullscreenElement){document.exitFullscreen().catch(()=>{});return;}
 if($('viewer').classList.contains('expanded')){
  $('viewer').classList.remove('expanded');document.body.style.overflow='';fullLabel();return;
 }
 // Some browsers dispatch Escape just after their native full-screen exit.
 if(performance.now()-fullscreenExitedAt<250)return;
 window.location.assign($('back-to-projects').href);
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){escapeViewer(e);return;}if(e.target.matches('select,input,textarea'))return;if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();show(current+1);}if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();show(current-1);}if(e.key==='Home'){e.preventDefault();show(1);}if(e.key==='End'){e.preventDefault();show(slides.length);}});
window.addEventListener('hashchange',()=>show(indexForSlide(location.hash.slice(1)),false));
show(indexForSlide(location.hash.slice(1)),false);
