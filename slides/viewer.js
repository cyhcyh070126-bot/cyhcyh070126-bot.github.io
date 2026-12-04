'use strict';
const $=id=>document.getElementById(id);
const projectId = new URLSearchParams(location.search).get('project');
const projectDeck = typeof projectDecks !== 'undefined' && projectDecks.get(projectId);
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
 return img.decode().then(() => {
  img.classList.add('loaded');
  slide.classList.add('loaded');
  slide.classList.remove('slide-load-error');
  return true;
 }, () => {
  slide.classList.add('slide-load-error');
  return false;
 });
};
function setAnimations(slide, enabled) {
 for (const image of slide.querySelectorAll('.animation img')) {
  if (enabled && !image.hasAttribute('src')) {
   image.src = image.dataset.src;
  } else if (!enabled) {
   image.removeAttribute('src');
   image.parentElement.classList.remove('ready');
  }
 }
}
for (const image of document.querySelectorAll('.animation img')) {
 image.addEventListener('load', () => image.parentElement.classList.add('ready'));
}
function show(n, update = true) {
 n = Math.max(1, Math.min(slides.length, Number(n) || 1));
 current = n;
 const active = slides[n - 1];
 const ready = loadBackground(active, 'high');
 for (const slide of slides) {
  slide.hidden = slide !== active;
  if (slide.hidden || !playing) setAnimations(slide, false);
 }

 const deckNumber = active.id.slice(6);
 $('slide-select').value = deckNumber;
 $('slide-number').textContent = String(n);
 $('prev').disabled = n === 1;
 $('next').disabled = n === slides.length;
 $('status').textContent = n + ' / ' + slides.length;
 document.querySelectorAll('[data-slide]').forEach(button => {
  button.setAttribute('aria-current', String(button.dataset.slide === deckNumber));
 });
 if (update) history.replaceState(null, '', '#' + active.id);

 ready.then(async loaded => {
  if (!loaded || current !== n) return;
  if (playing) setAnimations(active, true);
  if (document.hidden || navigator.connection?.saveData) return;
  for (const offset of [1, 2]) {
   const next = slides[n - 1 + offset];
   if (!next || current !== n) break;
   await loadBackground(next, 'low');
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
 motionButton.hidden = !document.querySelector('.animation img');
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
