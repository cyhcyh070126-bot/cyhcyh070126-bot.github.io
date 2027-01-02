const buildVersion=window.siteRevision||new URL(import.meta.url).searchParams.get('v');

const container = document.getElementById('document-container');
const imageContainer = document.getElementById('image-container');
const motionControls = document.getElementById('motion-controls');
const motionNotice = document.getElementById('motion-notice');
const retryPlayer = document.getElementById('motion-retry');
let retryMotion;
retryPlayer?.addEventListener('click',()=>retryMotion?retryMotion():location.reload());
function playbackStatus(text='',retry=false,action=null){
 retryMotion=action;
 if(!motionNotice)return;
 motionNotice.hidden=!text;
 motionNotice.querySelector('span').textContent=text;
 retryPlayer.hidden=!retry;
}
const message = document.getElementById('loading');
const params = new URLSearchParams(location.search);
const galleryVersion=buildVersion||params.get('v')||'';
const galleryVersionQuery=galleryVersion?'?v='+encodeURIComponent(galleryVersion):'';
function moduleQuery(name){
 const hash=window.siteAssets?.[name];
 return hash?'?v='+hash:galleryVersionQuery;
}
async function loadMotion(){
 const [controls,stream]=await Promise.all([
  import('./motion.js'+moduleQuery('motion.js')),
  window.MediaSource?import('./segments.js'+moduleQuery('segments.js')).catch(()=>null):null
 ]);
 return {attachMotion:controls.attachMotion,startStream:stream?.startStream};
}
const documentFiles = {cv:'/files/Yanghao_Chen_CV.pdf',rs:'/files/Yanghao_Chen_Research_Statement.pdf',ps:'/files/Yanghao_Chen_Personal_Statement.pdf'};
const documentFile = documentFiles[params.get('document')];
let documentEntry=null;
if(documentFile){
 const file=params.get('file')||documentFile;
 const url=new URL(file,location.href);
 if(file.startsWith('/')&&!file.startsWith('//')&&url.origin===location.origin&&url.pathname===documentFile){
  documentEntry={file,title:params.get('document').toUpperCase(),anchor:''};
 }
}
function documentReturnUrl(){
 try{
  const url=new URL(params.get('return')||'/cv/',location.href);
  if(url.origin===location.origin&&url.pathname!=='/research-viewer/')return url.pathname+url.search+url.hash;
 }catch(_){}
 return '/cv/';
}
let pdfApiPromise, pdfWorkerPromise, viewerPromise, viewer, linkService;
let task=null,pdfFetch=null,video=null,revision=0,index=0,items=[];
let pdfFitScale=null,pdfPan=null,pdfOpeningScale=null;
// Clipboard support is optional. A delayed or unavailable menu must never
// prevent a visitor from opening a video, image or PDF.
let figureCopy;
import('./figure-copy.js'+moduleQuery('figure-copy.js')).then(({createFigureCopyMenu})=>{
 figureCopy=createFigureCopyMenu({container,imageContainer,getState:()=>({
  entry:items[index],revision,pdfDocument:viewer?.pdfDocument,image:readyImage(),
  ready:document.body.dataset.ready==='true',documentMode:!!documentEntry
 })});
 if(revision)figureCopy.reset();
}).catch(()=>{}); // The browser's native context menu remains available.

function readyImage(){
 if(imageContainer.hidden)return null;
 const image=imageContainer.querySelector('img,video[data-motion]');
 return document.body.dataset.ready==='true'||(imageContainer.classList.contains('streaming')&&image?.naturalWidth)?image:null;
}
// A poster can have more pixels than its motion. Size it for the incoming
// rendition in fit mode, and use that rendition's scale for explicit zoom.
function imageWidth(image){
 return Number(image.dataset?.animationWidth)||image.videoWidth||image.naturalWidth;
}
function fitPoster(image){
 if(image.dataset?.animationWidth)image.style.maxWidth='min(100%, '+imageWidth(image)+'px)';
}
function fitStaticImage(){
 const bounds=researchFigureBounds();
 imageContainer.style.setProperty('--figure-width',bounds.width+'px');
 imageContainer.style.setProperty('--figure-height',bounds.height+'px');
}
function resetImageZoom(){
 const image=readyImage();if(!image)return;
 image.style.width='';image.style.height='';imageContainer.classList.remove('enlarged');imageContainer.scrollTo(0,0);
 fitPoster(image);
}
function setImageZoom(scale,origin){
 const image=readyImage();if(!image||!(image.videoWidth||image.naturalWidth)||!Number.isFinite(scale))return;
 const bounds=imageContainer.getBoundingClientRect(),before=image.getBoundingClientRect();
 const width=imageWidth(image),height=width*(image.videoHeight||image.naturalHeight)/(image.videoWidth||image.naturalWidth);
 const fit=Math.min(1,imageContainer.clientWidth/width,imageContainer.clientHeight/height);
 scale=Math.max(fit*.1,Math.min(8,scale));
 const point=origin||[bounds.left+imageContainer.clientWidth/2,bounds.top+imageContainer.clientHeight/2];
 const x=Math.max(0,Math.min(1,(point[0]-before.left)/before.width));
 const y=Math.max(0,Math.min(1,(point[1]-before.top)/before.height));
 imageContainer.classList.add('enlarged');
 if(image.dataset?.animationWidth)image.style.maxWidth='';
 image.style.width=width*scale+'px';image.style.height=height*scale+'px';
 const after=image.getBoundingClientRect();
 imageContainer.scrollLeft+=after.left+x*after.width-point[0];
 imageContainer.scrollTop+=after.top+y*after.height-point[1];
}
function zoomImage(factor,origin){
 const image=readyImage();if(image)setImageZoom(image.getBoundingClientRect().width/imageWidth(image)*factor,origin);
}

function endPdfPan(){
 if(!pdfPan)return;
 const {pointerId}=pdfPan;
 pdfPan=null;
 container.classList.remove('is-panning');
 if(container.hasPointerCapture(pointerId))container.releasePointerCapture(pointerId);
}

function updatePdfScale({scale,presetValue}){
 if(presetValue==='page-fit')pdfFitScale=scale;
 const enlarged=pdfFitScale!==null&&scale>pdfFitScale+.001;
 container.classList.toggle('is-zoomed',enlarged);
 if(!enlarged)endPdfPan();
}

function fitPdfPage(){
 const page=viewer.getPageView(0);
 pdfOpeningScale=null;
 if(documentEntry||!page?.width||!page.height||!page.scale){
  viewer.currentScaleValue='page-fit';
  return;
 }
 // Research PDFs are single figures. Render at the target scale so the
 // selectable text, canvas and links keep the same geometry at every zoom.
 const bounds=researchFigureBounds();
 // Ignore scrollbars left by a previous zoom and include the PDF page border.
 const width=Math.max(1,(container.offsetWidth||container.clientWidth)-24);
 const height=Math.max(1,(container.offsetHeight||container.clientHeight)-24);
 pdfFitScale=page.scale*Math.min(width/page.width,height/page.height);
 pdfOpeningScale=page.scale*Math.min(Math.min(bounds.width,width)/page.width,Math.min(bounds.height,height)/page.height);
 viewer.currentScale=pdfOpeningScale;
 container.scrollTo(0,0);
}

function updatePdfCursor(event){
 container.classList.toggle('zoom-key-held',Boolean(event.ctrlKey||event.metaKey));
 container.classList.toggle('select-key-held',Boolean(event.shiftKey));
}

function wheelZoomFactor(event,view){
 const unit=event.deltaMode===1?16:event.deltaMode===2?view.clientHeight:1;
 const pixels=Math.max(-500,Math.min(500,event.deltaY*unit));
 return Math.exp(-pixels*.002);
}

// Image and animation readers never need to fetch the PDF renderer.
function loadPdfApi() {
 if (!pdfApiPromise) pdfApiPromise=import('/assets/vendor/pdfjs-5.6.205/pdf.min.mjs').then(pdfjs=>{
  globalThis.pdfjsLib=pdfjs;
  pdfjs.GlobalWorkerOptions.workerSrc='/assets/vendor/pdfjs-5.6.205/pdf.worker.min.mjs';
  return pdfjs;
 });
 return pdfApiPromise;
}
function loadPdfWorker() {
 if(!pdfWorkerPromise)pdfWorkerPromise=loadPdfApi().then(async pdfjs=>{
  // Explicit ownership keeps document cleanup from destroying the shared worker.
  const worker=new pdfjs.PDFWorker();
  try{await worker.promise;return worker;}
  catch(error){worker.destroy();throw error;}
 }).catch(error=>{pdfWorkerPromise=null;throw error;});
 return pdfWorkerPromise;
}
function loadPdfViewer() {
 if (!viewerPromise) viewerPromise=(async()=>{
  // Start the stylesheet and API together; the viewer module needs pdfjsLib first.
  const styles=new Promise((resolve,reject)=>{
   const link=document.createElement('link');link.rel='stylesheet';
   link.href='/assets/vendor/pdfjs-5.6.205/pdf_viewer.css';
   link.onload=resolve;link.onerror=()=>reject(new Error('Unable to load PDF styles'));
   document.head.append(link);
  });
  const module=loadPdfApi().then(()=>import('/assets/vendor/pdfjs-5.6.205/pdf_viewer.mjs'));
  const [{EventBus,PDFViewer,PDFLinkService}]=await Promise.all([module,styles]);
  const eventBus=new EventBus();
  linkService=new PDFLinkService({eventBus});
  viewer=new PDFViewer({container,viewer:document.getElementById('pdf-pages'),eventBus,linkService,removePageBorders:false});
  linkService.setViewer(viewer);
  eventBus.on('pagesinit',()=>{fitPdfPage();if(documentEntry)container.scrollTo(0,0);});
  eventBus.on('scalechanging',updatePdfScale);
  eventBus.on('pagerendered',event=>{
   if (event.source!==viewer.getPageView(event.pageNumber-1)) return;
   message.hidden=true;document.body.dataset.ready='true';
  });
  return viewer;
 })();
 return viewerPromise;
}

let firstFrameObserver,cancelImageLoad;
function releaseImage(image){
 image.onload=image.onerror=image.onclick=null;
 image.removeAttribute('src');
}
async function show(nextIndex) {
 if(nextIndex<0||nextIndex>=items.length)return;
 index=nextIndex;const entry=items[index],generation=++revision;
 // Removing the visible poster alone leaves its detached, high-priority motion
 // request running. Release both before starting the next item.
 if(cancelImageLoad){cancelImageLoad();cancelImageLoad=null;}
 playbackStatus();
 firstFrameObserver?.disconnect();
 const seekable=/\.seek\.mp4$/i.test(entry.file);
 const direct=document.getElementById('reader-direct');
 if(direct){
  direct.hidden=true;
  direct.textContent='Open MP4';
  if(seekable)direct.href=entry.file;
 }
 const animated=seekable||/\.gif$/i.test(entry.file);
 // Older embedded browsers can play MP4 but cannot lay out the custom timeline.
 const useMotion=!!motionControls&&animated&&(!seekable||
  (window.CSS?.supports?.('selector(:has(*))')&&window.CSS.supports('height','100dvh')));
 imageContainer.classList.toggle('streaming',animated);
 imageContainer.classList.toggle('has-motion',useMotion);
 figureCopy?.reset();
 endPdfPan();
 pdfFitScale=pdfOpeningScale=null;
 container.classList.remove('is-zoomed');
 container.classList.toggle('figure',!documentEntry&&/\.pdf(?:[?#]|$)/i.test(entry.file));
 document.body.dataset.ready='false';document.body.dataset.file=entry.file;
 document.body.dataset.returnUrl=documentEntry?documentReturnUrl():'/cv/#'+(entry.anchor||params.get('project'));
 const backLink=document.getElementById('reader-back');
 if(backLink){backLink.href=document.body.dataset.returnUrl;if(documentEntry){backLink.textContent='← Back';backLink.title='Back (Esc)';}}
 document.title=entry.file.split('/').pop().split(/[?#]/)[0];message.hidden=false;message.dataset.state='loading';message.textContent='Loading document…';
 const url=new URL(location.href);url.searchParams.set('file',entry.file);url.searchParams.delete('figure');history.replaceState(null,'',url);
 const previousTask=task;task=null;viewer?.setDocument(null);linkService?.setDocument(null);
 if(pdfFetch){pdfFetch.abort();pdfFetch=null;}
 if(previousTask)previousTask.destroy().catch(()=>{});
 if(video){video.pause();video.removeAttribute('src');video.load();video=null;}
 imageContainer.replaceChildren();imageContainer.classList.remove('enlarged');imageContainer.scrollTo(0,0);
 function nativeVideo(autoplay){
  playbackStatus();
  if(motionControls)motionControls.hidden=true;
  container.hidden=true;imageContainer.hidden=false;
  video=document.createElement('video');
  video.controls=true;video.playsInline=true;video.muted=true;video.preload='metadata';
  if(seekable)video.loop=true;
  video.autoplay=autoplay&&!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  video.setAttribute('aria-label', entry.title);
  if(entry.image)video.poster=entry.image;
  video.onloadedmetadata=()=>{if(generation===revision){message.hidden=true;document.body.dataset.ready='true';}};
  video.onerror=()=>{
   if(generation!==revision)return;
   fail(entry,generation);
   if(direct&&window.readerMovies?.includes(entry.file)){
    direct.href=entry.file.replace(/\.seek\.mp4$/i,'.card.gif');
    direct.textContent='View card GIF';
    direct.hidden=false;
   }
   if(seekable&&entry.image){
    const still=new Image();
    still.alt=entry.title;
    still.src=entry.image;
    imageContainer.classList.add('streaming');
    imageContainer.replaceChildren(still);
   }
  };
  video.src=entry.file;imageContainer.replaceChildren(video);
 }
 if(/\.mp4$/i.test(entry.file)&&!useMotion){nativeVideo(true);return;}
 if(!/\.pdf(?:[?#]|$)/i.test(entry.file)){
  container.hidden=true;imageContainer.hidden=false;
  if(!animated)fitStaticImage();
  const image=new Image();image.alt=entry.title;image.fetchPriority='high';
  // The reader always requests the full rendition, even after a compact card.
  // Never fetch a second animated file just to fill the loading area.
  const preview=((entry.animation||seekable)&&/[._](?:poster|opening)\.webp$/i.test(entry.image||''))?new Image():null;
  const sources=[entry.animation,entry.animationFallback,entry.file].filter(Boolean);
  let attempt=0,releaseMotion;
  cancelImageLoad=()=>{
   releaseMotion?.();
   releaseImage(image);
   if(preview)releaseImage(preview);
  };
  function revealImage(){
   cancelImageLoad=null;
   image.onload=image.onerror=null;
   if(preview){
    if(imageContainer.classList.contains('enlarged')){
     image.style.width=preview.style.width;image.style.height=preview.style.height;
    }
    imageContainer.replaceChildren(image);
    releaseImage(preview);
   }
   firstFrameObserver?.disconnect();message.hidden=true;document.body.dataset.ready='true';
  }
  function requestNext(){
   const token=++attempt;
   const src=sources.shift();
   if(!src){
    image.onload=image.onerror=null;
    fail(entry,generation);
    if(preview&&preview.naturalWidth)imageContainer.classList.add('streaming');
    return;
   }
   // The previous decoder can reject after a source change or a quick arrow key.
   const current=()=>generation===revision&&token===attempt;
   const ready=()=>{if(current()){attempt++;revealImage();}};
   const failed=()=>{if(current())requestNext();};
   image.onerror=failed;
   image.onload=()=>{
    if(!current())return;
    if(!preview||!image.decode){ready();return;}
    image.decode().then(ready,failed);
   };
   image.src=src;
  }
  image.onclick=()=>{if(imageContainer.classList.contains('enlarged'))resetImageZoom();else setImageZoom(1);};
  if(preview){
   const showing=()=>generation===revision&&imageContainer.querySelector('img')===preview;
   const posterReady=()=>{
    if(!showing())return;
    if(message.dataset.state==='loading')message.hidden=true;
   };
   const posterFailed=()=>{
    if(!showing())return;
    imageContainer.replaceChildren();releaseImage(preview);
    message.hidden=false;
   };
   preview.alt=entry.title;
   if(!useMotion)preview.onclick=image.onclick;
   // Gallery dimensions describe the MP4. A fallback GIF can be smaller.
   const width=useMotion?entry.originalWidth:entry.animationWidth;
   if(width){preview.dataset.animationWidth=String(width);if(!useMotion)fitPoster(preview);}
   preview.onerror=posterFailed;
   preview.onload=()=>preview.decode?preview.decode().then(posterReady,posterFailed):posterReady();
   preview.src=entry.image;
  }
  imageContainer.append(preview||image);
  // Keep the same MP4 and timeline as the card. Reader controls start at 1x.
  if(useMotion){
   const fallback=()=>{
    if(generation!==revision)return;
    releaseMotion?.();releaseMotion=null;
    imageContainer.classList.remove('has-motion');
    if(preview)preview.onclick=image.onclick;
    if(seekable){
     // The same file can still play with native controls if the custom player fails.
     nativeVideo(true);
     return;
    }
    playbackStatus('Playback controls unavailable.',true);
    document.body.dataset.ready='false';
    imageContainer.replaceChildren(preview||image);
    message.hidden=!!preview?.naturalWidth;
    requestNext();
   };
   loadMotion().then(({attachMotion,startStream})=>{
    if(generation!==revision)return;
    releaseMotion=attachMotion({
     entry,controls:motionControls,container:imageContainer,fallback,playbackStatus,startStream,
     reveal(movie){
      if(generation!==revision)return;
      if(preview&&imageContainer.classList.contains('enlarged')){
       movie.style.width=preview.style.width;movie.style.height=preview.style.height;
      }
      imageContainer.replaceChildren(movie);
      message.hidden=true;document.body.dataset.ready='true';
     }
    });
   }).catch(fallback);
   return;
  }
  requestNext();
  if(preview)return;
  if(imageContainer.classList.contains('streaming') && window.ResizeObserver){
   // The first frames can paint long before the load event of a looping image.
   firstFrameObserver=new window.ResizeObserver(()=>{
    if(generation===revision && image.naturalWidth){message.hidden=true;firstFrameObserver.disconnect();}
   });
   firstFrameObserver.observe(image);
  }
  return;
 }
 container.hidden=false;imageContainer.hidden=true;
 const controller=new AbortController();pdfFetch=controller;
 try{
  // These research-figure PDFs are small: fetch their original bytes while the engine starts.
  const bytesRequest=fetch(entry.file,{signal:controller.signal,priority:'high'}).then(response=>{
   if(!response.ok)throw new Error('Unable to load PDF ('+response.status+')');
   return response.arrayBuffer();
  });
  // A gallery may start on an image or a video. Only on the first PDF,
  // overlap the viewer styles and module with the file and worker startup.
  const viewerReady=loadPdfViewer();
  viewerReady.catch(()=>{}); // Also handle a rejection if this selection is abandoned.
  const [pdfjs,bytes,worker]=await Promise.all([loadPdfApi(),bytesRequest,loadPdfWorker()]);
  if(generation!==revision)return;
  const loadingTask=pdfjs.getDocument({data:new Uint8Array(bytes),worker,docBaseUrl:new URL(entry.file,location.href).href,
   standardFontDataUrl:'/assets/vendor/pdfjs-5.6.205/standard_fonts/',isEvalSupported:false});task=loadingTask;
  const [pdf]=await Promise.all([loadingTask.promise,viewerReady]);
  if(generation!==revision){await loadingTask.destroy();return;}
  viewer.setDocument(pdf);linkService.setDocument(pdf);
 }catch(error){controller.abort();if(generation===revision){console.error(error);fail(entry,generation);}}
 finally{if(pdfFetch===controller)pdfFetch=null;}
}
function fail(entry,generation){
 if(generation!==revision)return;
 firstFrameObserver?.disconnect();imageContainer.classList.remove('streaming');
 document.body.dataset.ready='false';message.hidden=false;message.dataset.state='error';message.replaceChildren(document.createTextNode('Unable to load. '));
 const link=document.createElement('a');link.href=entry.file;link.textContent='Open original file';message.append(link);
}
document.addEventListener('keydown',event=>{
 updatePdfCursor(event);
 if(event.key==='Escape'||!items.length)return;
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){
  event.preventDefault();const link=document.createElement('a');link.href=items[index].file;link.download=items[index].file.split('/').pop().split(/[?#]/)[0];link.click();return;
 }
 if((event.ctrlKey||event.metaKey)&&['+','=','-','0'].includes(event.key)&&viewer?.pdfDocument){
  event.preventDefault();
  if(event.key==='0')fitPdfPage();
  else if(!pdfPan)viewer.updateScale({steps:event.key==='-'?-1:1,drawingDelay:150});
  return;
 }
 if((event.ctrlKey||event.metaKey)&&['+','=','-','0'].includes(event.key)&&readyImage()){
  event.preventDefault();
  if(event.key==='0')resetImageZoom();else zoomImage(event.key==='-'?1/1.2:1.2);
  return;
 }
 if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
 if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
  if(event.target?.closest?.('video')||event.target?.closest?.('input[type=range],select'))return;
  event.preventDefault();show(index+(event.key==='ArrowRight'?1:-1));
 }
});
document.addEventListener('keyup',updatePdfCursor);
container.addEventListener('pointerenter',updatePdfCursor);
container.addEventListener('pointerdown',event=>{
 if(pdfPan||event.pointerType!=='mouse'||event.button!==0||
    event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||
    !container.classList.contains('is-zoomed')||document.body.dataset.ready!=='true'||
    !event.target.closest('.page')||event.target.closest('a,button,input,select,textarea,[contenteditable],.annotationLayer'))return;
 pdfPan={pointerId:event.pointerId,x:event.clientX,y:event.clientY,
  left:container.scrollLeft,top:container.scrollTop,moving:false};
 container.setPointerCapture(event.pointerId);
 event.preventDefault();
});
container.addEventListener('pointermove',event=>{
 if(pdfPan?.pointerId!==event.pointerId)return;
 const dx=event.clientX-pdfPan.x;
 const dy=event.clientY-pdfPan.y;
 if(!pdfPan.moving){
  if(Math.hypot(dx,dy)<4)return;
  pdfPan.moving=true;
  container.classList.add('is-panning');
 }
 // Preserve fractional movement between events and discard overshoot at the edges.
 pdfPan.x=event.clientX;
 pdfPan.y=event.clientY;
 pdfPan.left=Math.max(0,Math.min(container.scrollWidth-container.clientWidth,pdfPan.left-dx));
 pdfPan.top=Math.max(0,Math.min(container.scrollHeight-container.clientHeight,pdfPan.top-dy));
 container.scrollTo(pdfPan.left,pdfPan.top);
});
for(const name of ['pointerup','pointercancel','lostpointercapture']){
 container.addEventListener(name,event=>{
  if(pdfPan?.pointerId===event.pointerId)endPdfPan();
 });
}
window.addEventListener('blur',()=>{
 endPdfPan();
 container.classList.remove('zoom-key-held','select-key-held');
});
container.addEventListener('wheel',event=>{
 if((!event.ctrlKey&&!event.metaKey)||!viewer?.pdfDocument||pdfPan||
    document.body.dataset.ready!=='true'||(documentEntry&&!event.target.closest('.page'))||!event.deltaY)return;
 event.preventDefault();
 viewer.updateScale({scaleFactor:wheelZoomFactor(event,container),origin:[event.clientX,event.clientY],drawingDelay:150});
},{passive:false});
imageContainer.addEventListener('wheel',event=>{
 if((!event.ctrlKey&&!event.metaKey)||!readyImage())return;
 event.preventDefault();
 zoomImage(wheelZoomFactor(event,imageContainer),[event.clientX,event.clientY]);
},{passive:false});
// Resize a fitted page at most once per frame. A manual zoom stays put even
// when a mobile browser hides its address bar or a desktop pane is resized.
let resizeQueued=false;
window.addEventListener('resize',()=>{
 if(!imageContainer.hidden&&!imageContainer.classList.contains('streaming')&&!video)fitStaticImage();
 if(resizeQueued||!viewer?.pdfDocument)return;
 resizeQueued=true;
 window.requestAnimationFrame(()=>{
  resizeQueued=false;
  if(!viewer?.pdfDocument)return;
  if(viewer.currentScaleValue==='page-fit'||(pdfOpeningScale!==null&&viewer.currentScale===pdfOpeningScale)){
   fitPdfPage();
   return;
  }
  // Keep the threshold for drag-to-pan in sync with the new viewport.
  const page=viewer.getPageView(viewer.currentPageNumber-1);
  if(page?.width&&page.height&&container.clientWidth&&container.clientHeight){
   pdfFitScale=viewer.currentScale*Math.min(container.clientWidth/page.width,container.clientHeight/page.height);
   updatePdfScale({scale:viewer.currentScale});
  }
 });
});

// A CV click already knows the ordered figures. Direct links retain the index fallback.
function readContext(){
 try{
  const context=JSON.parse(sessionStorage.getItem('research-reader-context'));
  if(!context||context.project!==params.get('project')||context.version!==galleryVersion)return null;
  if(!Array.isArray(context.items)||!context.items.length||context.items.length>250)return null;
  if(!context.items.every(entry=>entry&&typeof entry.file==='string'&&
    /^\/(files|images)\/research\/[^/?#%\\]+\.(pdf|png|webp|gif|jpe?g|svg|mp4)$/i.test(entry.file)&&
    (entry.image===undefined||(typeof entry.image==='string'&&/^\/images\/research\/[^/?#%\\]+\.(png|webp|gif|jpe?g|svg)$/i.test(entry.image)))&&
    (entry.animation===undefined||(typeof entry.animation==='string'&&/^\/images\/research\/[^/?#%\\]+\.(?:webp|avif)$/i.test(entry.animation)))&&
    (entry.animationFallback===undefined||(/\.gif$/i.test(entry.file)&&entry.animation&&entry.animationFallback!==entry.animation&&
     typeof entry.animationFallback==='string'&&/^\/images\/research\/[^/?#%\\]+\.webp$/i.test(entry.animationFallback)))&&
    (entry.animationWidth===undefined||(entry.animation&&Number.isInteger(entry.animationWidth)&&entry.animationWidth>0&&entry.animationWidth<=16384))&&
    (entry.originalWidth===undefined||(/\.(?:gif|seek\.mp4)$/i.test(entry.file)&&Number.isInteger(entry.originalWidth)&&entry.originalWidth>0&&entry.originalWidth<=16384))&&
    (entry.originalHeight===undefined||(/\.(?:gif|seek\.mp4)$/i.test(entry.file)&&Number.isInteger(entry.originalHeight)&&entry.originalHeight>0&&entry.originalHeight<=16384))&&
    typeof entry.title==='string'&&typeof entry.anchor==='string'&&/^[\w-]+$/.test(entry.anchor)))return null;
  if(!context.items.some(entry=>entry.file===params.get('file')))return null;
  return context.items;
 }catch(_){return null;}
}
const contextItems=documentEntry?[documentEntry]:readContext();
const indexRequest=contextItems?null:fetch('/search-index.json'+galleryVersionQuery);
const collectorRequest=contextItems?null:import('/assets/js/research-files.js'+moduleQuery('research-files.js'));
// Direct animation links can fetch the small controls module alongside the gallery
// index. Leave the video request to show() after the file has been matched.
if(!contextItems&&motionControls&&/\.(?:gif|seek\.mp4)$/i.test(params.get('file')||''))loadMotion().catch(()=>{});
if(documentEntry||/^\/files\/research\/[^/?#]+\.pdf$/i.test(params.get('file')||'')) {
 loadPdfViewer().catch(()=>{}); // Actual display reports errors with the original-file fallback.
}
async function readGallery(){
 if(contextItems)return contextItems;
 try{
  const [response,{collectResearchFiles}]=await Promise.all([indexRequest,collectorRequest]);
  if(!response.ok)throw new Error('Unable to load research index');
  const data=await response.json();
  const template=document.createElement('template');template.innerHTML=data.cv.html;
  const groups=collectResearchFiles(template.content);
  const group=groups[params.get('project')];
  if(Array.isArray(group)&&group.length&&(!window.readerMovie||group.some(item=>item.file===window.readerMovie)))return group;
 }catch(error){
  if(!window.readerMovie)throw error;
 }
 // Keep a direct animation link playable when the index is unavailable or stale.
 return window.readerMovie?[{file:window.readerMovie,title:'Research video',anchor:''}]:[];
}
try{
 items=await readGallery();
 const requestedFile=params.get('file')||'';
 let requested=items.findIndex(entry=>entry.file===requestedFile);
 if(requested<0&&/\.gif$/i.test(requestedFile)){
  requested=items.findIndex(entry=>entry.file===requestedFile.replace(/\.gif$/i,'.seek.mp4'));
 }
 index=requested>=0?requested:Math.max(0,Math.min(items.length-1,Number(params.get('figure')||1)-1));
 if(!items.length){message.dataset.state='error';message.textContent='Document not found.';}
 else await show(index);
}catch(error){
 console.error(error);
 const file=params.get('file')||'';
 if(/^\/(files|images)\/research\/[^/?#]+\.(pdf|png|webp|gif|jpe?g|svg|mp4)$/i.test(file))fail({file},revision);
 else{message.dataset.state='error';message.textContent='Unable to load research index.';}
}
