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
const backgroundLoads = new WeakMap();
let current = 1, playing = true, direction = 1, navigation = 0;
let visibleSlide = slides.find(slide => !slide.hidden) || slides[0];
const minSlideZoom = .4, maxSlideZoom = 3;
// Size of the whole sheet, relative to the largest uncropped 16:9 slide.
let initialScale = 1, frameScale = null;
let zoomScale = 1, zoomX = 0, zoomY = 0;
let pan = null, skipSlideClick = false;

function endSlidePan() {
 if (!pan) return;
 const { slide, pointerId } = pan;
 pan = null;
 slide.classList.remove('is-panning');
 if (slide.hasPointerCapture(pointerId)) slide.releasePointerCapture(pointerId);
}

function setFrameScale(scale) {
 if (frameScale === scale) return;
 frameScale = scale;
 if (scale === null) stage.style.removeProperty('--slide-scale');
 else stage.style.setProperty('--slide-scale', scale);
}

function resetArtwork() {
 if (zoomScale === 1) return;
 endSlidePan();
 zoomScale = 1;
 zoomX = zoomY = 0;
 visibleSlide.classList.remove('is-zoomed', 'is-max-zoom');
 for (const property of ['--slide-zoom-x', '--slide-zoom-y', '--slide-zoom-size']) {
  visibleSlide.style.removeProperty(property);
 }
}

function positionArtwork(x, y) {
 const minimum = 1 - zoomScale;
 const left = Math.max(minimum, Math.min(0, x));
 const top = Math.max(minimum, Math.min(0, y));
 if (left !== zoomX) {
  zoomX = left;
  visibleSlide.style.setProperty('--slide-zoom-x', `${zoomX * 100}%`);
 }
 if (top !== zoomY) {
  zoomY = top;
  visibleSlide.style.setProperty('--slide-zoom-y', `${zoomY * 100}%`);
 }
}

function zoomSlide(factor, anchor) {
 if (pan || !Number.isFinite(factor)) return;
 const currentScale = (frameScale ?? initialScale) * zoomScale;
 const scale = Math.max(minSlideZoom, Math.min(maxSlideZoom, currentScale * factor));
 if (Math.abs(scale - currentScale) < .00001) return;
 // Resize the entire page before magnifying anything inside it.
 if (scale <= 1.0001) {
  resetArtwork();
  setFrameScale(Math.min(1, scale));
  return;
 }

 setFrameScale(1);
 const frame = visibleSlide.getBoundingClientRect();
 const overPage = anchor && anchor.clientX >= frame.left && anchor.clientX <= frame.right &&
                  anchor.clientY >= frame.top && anchor.clientY <= frame.bottom;
 const x = overPage ? (anchor.clientX - frame.left) / frame.width : 0.5;
 const y = overPage ? (anchor.clientY - frame.top) / frame.height : 0.5;
 const ratio = scale / zoomScale;
 zoomScale = scale;
 visibleSlide.classList.add('is-zoomed');
 visibleSlide.classList.toggle('is-max-zoom', scale === maxSlideZoom);
 // Resize the original SVG and its GIF overlays together inside the fixed slide frame.
 visibleSlide.style.setProperty('--slide-zoom-size', `${zoomScale * 100}%`);
 positionArtwork(x - (x - zoomX) * ratio, y - (y - zoomY) * ratio);
}

function loadBackground(slide, priority) {
 const img = slide.querySelector('.background');
 const cached = backgroundLoads.get(slide);
 if (cached) {
  if (priority === 'high') img.fetchPriority = 'high';
  return cached;
 }

 img.fetchPriority = priority;
 const failed = slide.classList.contains('slide-load-error');
 if (!img.hasAttribute('src') || failed) img.src = img.dataset.src || img.getAttribute('src');
 slide.classList.remove('slide-load-error');
 const ready = img.decode().then(() => {
  img.classList.add('loaded');
  slide.classList.add('loaded');
  return true;
 }, () => {
  backgroundLoads.delete(slide);
  slide.classList.add('slide-load-error');
  return false;
 });
 backgroundLoads.set(slide, ready);
 return ready;
}
function setAnimations(slide, enabled) {
 for (const image of slide.querySelectorAll('.animation img')) {
  if (!enabled || document.hidden) {
   image.hidden = true;
   image.removeAttribute('src');
  } else if (!image.hasAttribute('src')) {
   image.hidden = false;
   image.src = image.dataset.src;
  }
 }
}
for (const image of document.querySelectorAll('.animation img')) {
 image.addEventListener('error', () => {
  if (image.hasAttribute('src') && image.complete && !image.naturalWidth) image.hidden = true;
 });
}
document.addEventListener('visibilitychange', () => {
 setAnimations(visibleSlide, playing && visibleSlide.classList.contains('loaded'));
});
function show(n, update = true) {
 n = Math.max(1, Math.min(slides.length, Number(n) || 1));
 if (n !== current) direction = Math.sign(n - current);
 current = n;
 const ticket = ++navigation;
 const active = slides[n - 1];
 const ready = loadBackground(active, 'high');
 const display = () => {
  visibleSlide.classList.remove('slide-pending');
  if (visibleSlide !== active) {
   // Keep the reader's page size across slides, without carrying over a crop.
   resetArtwork();
   visibleSlide.hidden = true;
   setAnimations(visibleSlide, false);
  }
  active.hidden = false;
  visibleSlide = active;
  $('status').textContent = n + ' / ' + slides.length;
  $('stage').removeAttribute('aria-busy');
 };
 if (visibleSlide !== active && visibleSlide.classList.contains('loaded') && !active.classList.contains('loaded')) {
  visibleSlide.classList.add('slide-pending');
  $('stage').setAttribute('aria-busy', 'true');
 } else {
  display();
 }
 if (!playing) setAnimations(visibleSlide, false);

 const deckNumber = active.id.slice(6);
 $('slide-select').value = deckNumber;
 $('slide-number').textContent = String(n);
 $('prev').disabled = n === 1;
 $('next').disabled = n === slides.length;
 document.querySelectorAll('[data-slide]').forEach(button => {
  button.setAttribute('aria-current', String(button.dataset.slide === deckNumber));
 });
 if (update) history.replaceState(null, '', '#' + active.id);

 ready.then(loaded => {
  if (ticket !== navigation) return;
  display();
  if (!loaded) return;
  if (playing) setAnimations(active, true);
  const adjacent = slides[n - 1 + direction] || slides[n - 1 - direction];
  if (!adjacent || backgroundLoads.has(adjacent) || navigator.connection?.saveData) return;
  const warm = () => {
   if (ticket === navigation && !document.hidden) loadBackground(adjacent, 'low');
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 500 });
  else window.setTimeout(warm, 0);
 });
}
$('stage').addEventListener('click',e=>{
 if (skipSlideClick) { skipSlideClick = false; return; }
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
const viewer = $('viewer');
const stage = $('stage');
const toolbar = viewer.querySelector('.toolbar');

function updateZoomCursor(event) {
 viewer.classList.toggle('zoom-key-held', event.ctrlKey || event.metaKey);
}

stage.addEventListener('pointerenter', updateZoomCursor);
stage.addEventListener('pointerdown', event => {
 if (event.button !== 0 || pan) return;
 skipSlideClick = false;
 if (event.pointerType !== 'mouse' || zoomScale === 1 || event.target.closest('.slide') !== visibleSlide ||
     event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
 const { width, height } = visibleSlide.getBoundingClientRect();
 pan = {
  slide: visibleSlide, pointerId: event.pointerId, width, height,
  lastX: event.clientX, lastY: event.clientY,
 };
 visibleSlide.setPointerCapture(event.pointerId);
 event.preventDefault();
});
stage.addEventListener('pointermove', event => {
 if (pan?.pointerId !== event.pointerId) return;
 const dx = event.clientX - pan.lastX;
 const dy = event.clientY - pan.lastY;
 if (!skipSlideClick) {
  if (Math.hypot(dx, dy) < 4) return;
  skipSlideClick = true;
  pan.slide.classList.add('is-panning');
 }
 // Remember movement at the edge so the first reverse step moves the artwork.
 pan.lastX = event.clientX;
 pan.lastY = event.clientY;
 positionArtwork(zoomX + dx / pan.width, zoomY + dy / pan.height);
});
stage.addEventListener('dragstart', event => {
 if (pan) event.preventDefault();
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
 stage.addEventListener(name, event => {
  if (pan?.pointerId === event.pointerId) endSlidePan();
 });
}
window.addEventListener('blur', () => {
 endSlidePan();
 viewer.classList.remove('zoom-key-held');
});

// Keep the gesture active even when the page shrinks away from the cursor.
document.addEventListener('wheel', event => {
 if ((!event.ctrlKey && !event.metaKey) || !event.deltaY) return;
 const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? visibleSlide.clientHeight : 1;
 const pixels = Math.max(-500, Math.min(500, event.deltaY * unit));
 zoomSlide(Math.exp(-pixels * .001), event);
}, {passive: true});

function fitSlide() {
 const expanded = document.fullscreenElement === viewer || viewer.classList.contains('expanded');
 const top = expanded ? 0 : viewer.getBoundingClientRect().top + window.scrollY;
 const stageStyle = getComputedStyle(stage);
 const viewerStyle = getComputedStyle(viewer);
 const padding = parseFloat(stageStyle.paddingTop) + parseFloat(stageStyle.paddingBottom);
 const border = parseFloat(viewerStyle.borderTopWidth) + parseFloat(viewerStyle.borderBottomWidth);
 const reserved = Math.ceil(top + toolbar.getBoundingClientRect().height + padding + border + (expanded ? 0 : 8));
 viewer.style.setProperty('--slide-reserved-height', reserved + 'px');
 const available = Math.min(stage.clientWidth - parseFloat(stageStyle.paddingLeft) - parseFloat(stageStyle.paddingRight),
                            (window.innerHeight - reserved) * 16 / 9);
 const bounds = researchFigureBounds();
 initialScale = expanded || available <= 0 ? 1 : Math.min(1, bounds.width / available, bounds.height * 16 / 9 / available);
 stage.style.setProperty('--slide-default', initialScale);
}

const fitObserver = new ResizeObserver(fitSlide);
fitObserver.observe(document.querySelector('header'));
fitObserver.observe(toolbar);
window.addEventListener('resize', fitSlide);
fitSlide();

let windowedScale = null, expandedView = false;
function fullLabel() {
 const expanded = !!document.fullscreenElement || viewer.classList.contains('expanded');
 if (expanded !== expandedView) {
  if (expanded) windowedScale = frameScale;
  expandedView = expanded;
  resetArtwork();
  setFrameScale(expanded ? null : windowedScale);
 }
 $('fullscreen').textContent = document.fullscreenElement || viewer.classList.contains('expanded') ? 'Exit full screen' : 'Full screen';
 fitSlide();
}
$('fullscreen').onclick=async()=>{const v=$('viewer');if(document.fullscreenElement)await document.exitFullscreen();else if(v.classList.contains('expanded')){v.classList.remove('expanded');document.body.style.overflow='';}else{try{if(!v.requestFullscreen)throw Error();await v.requestFullscreen();}catch{v.classList.add('expanded');document.body.style.overflow='hidden';}}fullLabel();};
let wasFullscreen=!!document.fullscreenElement,fullscreenExitedAt=-Infinity;
document.addEventListener('fullscreenchange',()=>{
 const isFullscreen=!!document.fullscreenElement;
 if(wasFullscreen&&!isFullscreen)fullscreenExitedAt=performance.now();
 wasFullscreen=isFullscreen;fullLabel();
});
document.addEventListener('keyup', e => {
 updateZoomCursor(e);
 if (e.key === 'Escape') fullscreenExitedAt = -Infinity;
});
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
document.addEventListener('keydown', e => {
 updateZoomCursor(e);
 if (e.key === 'Escape') { escapeViewer(e); return; }
 if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '0'].includes(e.key)) {
  if (e.key === '0') {
   resetArtwork();
   setFrameScale(null);
  } else zoomSlide(e.key === '-' ? 1 / 1.1 : 1.1);
  return;
 }
 if (e.target.matches('select,input,textarea')) return;
 if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); show(current + 1); }
 if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); show(current - 1); }
 if (e.key === 'Home') { e.preventDefault(); show(1); }
 if (e.key === 'End') { e.preventDefault(); show(slides.length); }
});
window.addEventListener('hashchange',()=>show(indexForSlide(location.hash.slice(1)),false));
show(indexForSlide(location.hash.slice(1)),false);
