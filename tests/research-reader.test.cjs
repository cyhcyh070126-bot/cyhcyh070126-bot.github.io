const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const zoomGuard=fs.readFileSync(path.join(root,'_includes/viewer-zoom-guard.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const source=fs.readFileSync(path.join(root,'research-viewer/reader.js'),'utf8')
  .replace(/^import \{(?:collectResearchFiles|createFigureCopyMenu)\} from [^;]+;/gm,'')
  .replace(/\bimport\.meta\.url/g,JSON.stringify('https://example.com/research-viewer/reader.js?v=build-456'))
  .replace(/\bimport\(/g,'loadModule(');
const gif='/images/research/first.gif',pdf='/files/research/second.pdf',png='/images/research/third.png';
const mp4='/images/research/workflow.mp4',poster='/images/research/workflow.webp';
function deferred(){let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j;});return {promise,resolve,reject};}
const flush=()=>new Promise(r=>setImmediate(r));
function setup({file=gif,documentName='',holdIndex=false,holdPdf=false,holdRender=false,holdApi=false,holdBytes=false,holdWorker=false,failWorkers=0,bytesOk=true,indexOk=true,stored=null,blockedStorage=false,reducedMotion=false,version='build-456',readerMovie='',copyBlocked=false}={}){
  const imports=[],styles=[],images=[],tasks=[],viewers=[],events={},downloads=[],workers=[],copyMenus=[];
  const indexGate=deferred(),pdfGate=deferred(),apiGate=deferred(),bytesGate=deferred(),workerGate=deferred(),byteRequests=[];
  function element(){const classes=new Set();return {hidden:false,children:[],textContent:'',events:{},eventOptions:{},dataset:{},style:{setProperty(k,v){this[k]=v;}},clientWidth:800,clientHeight:600,scrollWidth:1400,scrollHeight:1800,scrollLeft:0,scrollTop:0,
    classList:{remove:(...names)=>names.forEach(name=>classes.delete(name)),add:s=>classes.add(s),contains:s=>classes.has(s),toggle(s,enabled){if(enabled)classes.add(s);else classes.delete(s);}},
    setPointerCapture(id){this.capturedPointer=id;},hasPointerCapture(id){return this.capturedPointer===id;},releasePointerCapture(){this.capturedPointer=null;},
    scrollTo(x,y){this.scrollLeft=x;this.scrollTop=y;},querySelector(){return this.children[0];},getBoundingClientRect(){return {left:0,top:44,width:800,height:600};},
    addEventListener(name,fn,options){this.events[name]=fn;this.eventOptions[name]=options;},
    append(child){this.children.push(child);},replaceChildren(...children){this.children=children;},
    click(){downloads.push(this);}};}
  const nodes=Object.fromEntries(['document-container','image-container','loading','pdf-pages','reader-back'].map(id=>[id,element()]));
  const document={body:{dataset:{}},title:'',head:{append(link){styles.push(link);queueMicrotask(()=>link.onload());}},
    getElementById:id=>nodes[id],createElement(tag){
      const node=element();
      if(tag==='video')Object.assign(node,{
        setAttribute(name,value){this[name]=value;},
        removeAttribute(name){delete this[name];},
        pause(){this.paused=true;},
        load(){this.reloaded=true;},
        closest(selector){return selector==='video'?this:null;}
      });
      return node;
    },createTextNode:text=>({textContent:text}),
    addEventListener(name,fn){events[name]=fn;}};
  const window={readerMovie,innerWidth:800,innerHeight:644,addEventListener(name,fn){events[name]=fn;},matchMedia:()=>({matches:reducedMotion}),
    requestAnimationFrame:fn=>queueMicrotask(fn)};
  const location={href:'https://example.com/research-viewer/?project=p&file='+encodeURIComponent(file)+'&v='+encodeURIComponent(version)+(documentName?'&document='+documentName+'&return=%2Fcv%2F%23research-projects':'')};
  location.origin=new URL(location.href).origin;
  location.search=new URL(location.href).search;
  const history={replaceState(_a,_b,url){location.href=String(url);}};
  const files=[gif,pdf,png].map((file,i)=>({file,title:'Figure '+i,anchor:'anchor-'+i}));
  const requests=[];
  class EventBus {constructor(){this.handlers={};}on(name,fn){this.handlers[name]=fn;}}
  class PDFLinkService {setViewer(v){this.viewer=v;}setDocument(doc){this.document=doc;}}
  class PDFViewer {
    constructor({eventBus}){this.bus=eventBus;this.page={};viewers.push(this);}
    get currentScaleValue(){return this.scaleValue;}
    set currentScaleValue(value){this.scaleValue=value;this.bus.handlers.scalechanging({scale:.65,presetValue:value});}
    setDocument(doc){this.pdfDocument=doc;if(doc){this.bus.handlers.pagesinit();if(!holdRender)this.render();}}
    render(){this.bus.handlers.pagerendered({pageNumber:1,source:this.page});}
    getPageView(){return this.pdfDocument?this.page:undefined;}
    updateScale(value){this.lastScale=value;}
  }
  class PDFWorker {
    constructor(){this.destroyed=false;workers.push(this);const fail=failWorkers>0;if(fail)failWorkers--;
      this.promise=fail?Promise.reject(new Error('Worker startup failed')):holdWorker?workerGate.promise:Promise.resolve();}
    destroy(){this.destroyed=true;}
  }
  const api={GlobalWorkerOptions:{},PDFWorker,getDocument(options){
    assert.equal(options.worker.destroyed,false,'Do not pass a terminated worker to a new document');
    const task={options,destroyed:false,destroy(){this.destroyed=true;return Promise.resolve();},promise:holdPdf?pdfGate.promise:Promise.resolve({url:options.docBaseUrl})};
    tasks.push(task);return task;
  }};
  class MockImage {
    constructor(){this.style={};this.dataset={};this.naturalWidth=1000;this.naturalHeight=500;this.sources=[];images.push(this);}
    get src(){return this.source;}
    set src(url){this.source=url;this.sources.push(url);}
    removeAttribute(name){if(name==='src')this.source=undefined;}
    getBoundingClientRect(){const c=nodes['image-container'];const width=parseFloat(this.style.width)||Math.min(1000,c.clientWidth,c.clientHeight*2),height=width/2;
      return {width,height,left:Math.max(0,(c.clientWidth-width)/2)-c.scrollLeft,top:44+Math.max(0,(c.clientHeight-height)/2)-c.scrollTop};}
  }
  const context={URL,URLSearchParams,Promise,AbortController,Uint8Array,Image:MockImage,document,window,location,history,
    createFigureCopyMenu(options){const menu={...options,resets:0,reset(){this.resets++;}};copyMenus.push(menu);return menu;},
    sessionStorage:{getItem(){if(blockedStorage)throw new Error('Storage blocked');return stored;}},
    console:{error(){}},collectResearchFiles:()=>({p:files}),
    loadModule(url){imports.push(url);if(url.startsWith('./figure-copy.js'))return copyBlocked?Promise.reject(new Error('Copy menu blocked')):Promise.resolve({createFigureCopyMenu:context.createFigureCopyMenu});if(holdApi&&url.endsWith('/pdf.min.mjs'))return apiGate.promise.then(()=>api);return Promise.resolve(url.includes('/research-files.js')?{collectResearchFiles:()=>({p:files})}:url.endsWith('/pdf.min.mjs')?api:{EventBus,PDFViewer,PDFLinkService});},
    fetch(url,options){requests.push(url);if(/\.pdf(?:[?#]|$)/i.test(url)){byteRequests.push({url,options});return Promise.resolve({ok:bytesOk,status:bytesOk?200:404,arrayBuffer:()=>holdBytes?bytesGate.promise:Promise.resolve(new Uint8Array([37,80,68,70]).buffer)});}
      return holdIndex?indexGate.promise:Promise.resolve({ok:indexOk,json:async()=>({cv:{html:'fixture'}})});}};
  vm.runInNewContext(zoomGuard,context);
  const ready=vm.runInNewContext('(async()=>{'+source+'})()',context);
  const key=(key,extra={})=>{const event={key,ctrlKey:false,metaKey:false,altKey:false,shiftKey:false,preventDefault(){this.prevented=true;},...extra};events.keydown(event);return event;};
  return {ready,imports,styles,images,tasks,viewers,events,nodes,document,window,requests,key,indexGate,pdfGate,apiGate,bytesGate,workerGate,byteRequests,downloads,workers,copyMenus};
}

test('static PNGs and single-page PDF figures open within the same bounds and restore them on reset',async()=>{
  const app=setup({file:png});await app.ready;
  app.images[0].onload();
  Object.assign(app.window,{innerWidth:1400,innerHeight:900});
  app.events.resize();
  const style=app.nodes['image-container'].style;
  assert.equal(style['--figure-width'],'980px');
  assert.equal(style['--figure-height'],'630px');
  app.key('ArrowLeft');await flush();
  const v=app.viewers[0],c=app.nodes['document-container'];
  Object.assign(c,{clientWidth:1400,clientHeight:856});
  Object.assign(v.page,{width:1600,height:900,scale:1});
  app.key('0',{ctrlKey:true});
  assert.ok(Math.abs(v.currentScale-980/1600)<1e-6);
  Object.assign(v.page,{width:900,height:1600,scale:1});
  app.key('0',{ctrlKey:true});
  assert.equal(v.currentScale,630/1600);
  v.scaleValue=String(v.currentScale);
  Object.assign(app.window,{innerWidth:1920,innerHeight:1200});
  Object.assign(c,{clientWidth:1920,clientHeight:1156});
  app.events.resize();await Promise.resolve();
  assert.equal(v.currentScale,800/1600);
  v.currentScale=2;
  app.events.resize();await Promise.resolve();
  assert.equal(v.currentScale,2);
  c.events.wheel({ctrlKey:true,deltaY:-100,clientX:12,clientY:88,preventDefault(){},target:{closest:()=>null}});
  assert.ok(v.lastScale.scaleFactor>1);
});

test('resizing a PDF keeps manual zoom, updates panning and only refits in fit mode',async()=>{
  const app=setup({file:pdf});await app.ready;
  const [viewer]=app.viewers,container=app.nodes['document-container'];
  let updates=0;
  const onScale=viewer.bus.handlers.scalechanging;
  viewer.bus.handlers.scalechanging=event=>{updates++;onScale(event);};
  app.events.resize();app.events.resize();
  await Promise.resolve();
  assert.equal(updates,1);
  Object.assign(viewer,{currentPageNumber:1,currentScale:1.5,scaleValue:'1.5'});
  Object.assign(viewer.page,{width:1100,height:650});
  app.events.resize();await Promise.resolve();
  assert.equal(viewer.currentScaleValue,'1.5');
  assert.ok(container.classList.contains('is-zoomed'));
  Object.assign(container,{clientWidth:1300,clientHeight:800});
  app.events.resize();await Promise.resolve();
  assert.equal(container.classList.contains('is-zoomed'),false);
  assert.equal(updates,1);
  app.key('0',{ctrlKey:true});
  assert.equal(viewer.currentScaleValue,'page-fit');
});

test('opening an original GIF/image does not request PDF scripts or styles',async()=>{
  for(const file of [gif,png]){
    const app=setup({file});await app.ready;
    assert.equal(app.images[0].src,file);
    assert.equal(app.imports.filter(url=>url.includes('/pdfjs-')).length,0);assert.equal(app.styles.length,0);
    assert.equal(app.workers.length,0);
    assert.equal(app.document.body.dataset.ready,'false');
    app.images[0].onload();assert.equal(app.document.body.dataset.ready,'true');
    assert.equal(app.nodes['document-container'].hidden,true);
    assert.equal(typeof app.images[0].onclick,'function','Original-image zoom remains available');
  }
});

const cachedItems=[gif,pdf,png].map((file,i)=>({file,title:'Figure '+i,anchor:'anchor-'+i}));
test('the optimized animation is displayed and the original GIF remains available', async()=>{
  for (const extension of ['webp','avif']) {
    const motion='/images/research/first.display-motion.'+extension;
    const items=[{...cachedItems[0],animation:motion},...cachedItems.slice(1)];
    const app=setup({file:gif,stored:storedContext({items}),holdIndex:true});await app.ready;
    const image=app.images[0];
    assert.equal(image.src,motion);
    assert.equal(app.document.body.dataset.file,gif);
    assert.equal(app.document.body.dataset.ready,'false');
    image.onclick();
    assert.ok(app.nodes['image-container'].classList.contains('enlarged'), 'A partially received image can be enlarged');
    app.key('s',{ctrlKey:true});
    assert.equal(app.downloads[0].href,gif);
    image.onerror();
    assert.equal(image.src,gif);
    image.onload();
    assert.equal(app.document.body.dataset.ready,'true');
  }
});
test('full-size motion keeps its opening still through partial loads, zoom and decode',async()=>{
  for(const kind of ['opening','poster']){
    const motion='/images/research/first.display-motion.avif';
    const items=[{...cachedItems[0],animation:motion,image:'/images/research/first.'+kind+'.webp'},...cachedItems.slice(1)];
    const app=setup({file:gif,stored:storedContext({items}),holdIndex:true});await app.ready;
    const [image,still]=app.images,box=app.nodes['image-container'];
    assert.equal(box.children[0],still);
    assert.equal(still.src,items[0].image);
    still.onload();still.onclick();
    const gate=deferred();image.decode=()=>gate.promise;
    image.onload();assert.equal(box.children[0],still);
    gate.resolve();await flush();
    assert.equal(box.children[0],image);
    assert.equal(image.style.width,still.style.width);
    assert.equal(image.src,motion);
    assert.equal(app.document.body.dataset.ready,'true');
    app.key('s',{ctrlKey:true});assert.equal(app.downloads[0].href,gif);
  }
});
test('late motion decode cannot replace a different figure',async()=>{
  const items=[{...cachedItems[0],animation:'/images/research/figure.avif',image:'/images/research/first.poster.webp'},cachedItems[2]];
  const app=setup({file:gif,stored:storedContext({items})});await app.ready;
  const first=app.images[0],gate=deferred();first.decode=()=>gate.promise;
  first.onload();app.key('ArrowRight');await flush();gate.resolve();await flush();
  assert.equal(app.nodes['image-container'].children[0].src,png);
});
const pinnEntry={...cachedItems[0],animation:'/images/research/first.display-motion-50fps.avif',
  animationFallback:'/images/research/first.display-motion.webp',image:'/images/research/first.poster.webp',animationWidth:1152};
test('the opening still fits the full-size rendition and never constrains a user zoom',async()=>{
  const app=setup({stored:storedContext({items:[pinnEntry]})});await app.ready;
  const [image,still]=app.images;
  still.naturalWidth=1600;still.naturalHeight=900;
  image.naturalWidth=1152;image.naturalHeight=648;
  still.onload();
  assert.equal(still.style.maxWidth,'min(100%, 1152px)');
  still.onclick();
  assert.equal(still.style.width,'1152px');assert.equal(still.style.height,'648px');
  assert.equal(still.style.maxWidth,'');
  app.key('0',{ctrlKey:true});
  assert.equal(still.style.maxWidth,'min(100%, 1152px)');
  still.onclick();
  app.key('+',{ctrlKey:true});
  const zoom=still.style.width;
  assert.ok(parseFloat(zoom)>1152);
  image.onload();
  assert.equal(image.style.width,zoom);assert.equal(image.style.maxWidth,undefined);
  app.key('0',{ctrlKey:true});
  assert.equal(image.style.width,'');assert.equal(image.style.maxWidth,undefined);
});
test('PINN retains its opening through AVIF decode failure and uses WebP before the original GIF',async()=>{
  for(const webpFails of [false,true]){
    const app=setup({stored:storedContext({items:[pinnEntry]})});await app.ready;
    const [image,still]=app.images,box=app.nodes['image-container'];
    const gate=deferred();image.decode=()=>gate.promise;
    const staleError=image.onerror;
    image.onload();gate.reject(new Error('AVIF decode failed'));await flush();
    assert.deepEqual(image.sources,[pinnEntry.animation,pinnEntry.animationFallback]);
    staleError();assert.equal(image.src,pinnEntry.animationFallback);
    assert.equal(box.children[0],still);
    if(webpFails){
      image.onerror();
      assert.deepEqual(image.sources,[pinnEntry.animation,pinnEntry.animationFallback,gif]);
    }
    image.decode=()=>Promise.resolve();image.onload();await flush();
    assert.equal(box.children[0],image);
    assert.equal(image.src,webpFails?gif:pinnEntry.animationFallback);
    assert.equal(app.document.body.dataset.ready,'true');
    app.key('s',{ctrlKey:true});assert.equal(app.downloads[0].href,gif);
  }
});
test('switching away drops pending motion and poster requests, ignoring their late failures',async()=>{
  const app=setup({stored:storedContext({items:[pinnEntry,cachedItems[2]]})});await app.ready;
  const [image,still]=app.images,gate=deferred(),coverGate=deferred();
  image.decode=()=>gate.promise;still.decode=()=>coverGate.promise;
  image.onload();still.onload();
  const lateError=image.onerror;
  app.key('ArrowRight');
  for(const old of [image,still]){
    assert.equal(old.src,undefined);assert.equal(old.onerror,null);assert.equal(old.onload,null);
  }
  const next=app.images.at(-1);assert.equal(next.src,png);
  next.onload();lateError();
  gate.reject(new Error('superseded'));coverGate.reject(new Error('obsolete poster'));await flush();
  assert.deepEqual(image.sources,[pinnEntry.animation]);
  assert.equal(app.nodes['image-container'].children[0],next);
  assert.equal(app.document.body.dataset.ready,'true');
  assert.equal(app.nodes.loading.hidden,true);
});
test('a failed poster cannot hide a working motion or trigger a new motion request',async()=>{
  for(const late of [false,true]){
    const app=setup({stored:storedContext({items:[pinnEntry]})});await app.ready;
    const [image,still]=app.images,gate=deferred();
    still.decode=()=>gate.promise;still.onload();
    if(late)image.onload();
    gate.reject(new Error('bad still'));await flush();
    if(!late){
      assert.equal(app.nodes.loading.hidden,false);
      assert.equal(app.nodes['image-container'].children.length,0);
      image.onload();
    }
    assert.equal(app.nodes['image-container'].children[0],image);
    assert.equal(app.nodes.loading.hidden,true);
    assert.deepEqual(image.sources,[pinnEntry.animation]);
  }
});
test('application PDFs keep the versioned original, skip the figure index and save the original filename',async()=>{
  for(const [documentName,name] of [['cv','CV'],['rs','Research_Statement'],['ps','Personal_Statement']]){
    const file='/files/Yanghao_Chen_'+name+'.pdf?v=current';
    const app=setup({file,documentName,holdIndex:true});await app.ready;
    assert.deepEqual(app.requests,[file]);assert.equal(app.workers.length,1);
    assert.equal(app.document.body.dataset.returnUrl,'/cv/#research-projects');
    assert.equal(app.document.body.dataset.ready,'true');
    app.key('Control');app.key('s',{ctrlKey:true});
    assert.equal(app.downloads[0].href,file);assert.equal(app.downloads[0].download,'Yanghao_Chen_'+name+'.pdf');
    app.key('ArrowRight');await flush();assert.equal(app.tasks.length,1);
  }
});
const storedContext=overrides=>JSON.stringify({project:'p',version:'build-456',items:cachedItems,...overrides});
test('workflow video plays once with native controls and remains part of the ordered gallery',async()=>{
  const items=[{file:mp4,image:poster,title:'Workflow animation',anchor:'animation'},cachedItems[2]];
  const settings={file:mp4,stored:storedContext({items}),holdIndex:true};
  const app=setup(settings);await app.ready;
  const video=app.nodes['image-container'].children[0];
  assert.equal(video.src,mp4);
  assert.equal(video.poster,poster);
  assert.equal(video.controls,true);
  assert.equal(video.muted,true);
  assert.equal(video.autoplay,true);
  assert.equal(video.loop,undefined);
  assert.deepEqual(app.requests,[]);
  video.onloadedmetadata();
  assert.equal(app.document.body.dataset.ready,'true');
  assert.equal(app.key('ArrowRight',{target:video}).prevented,undefined);
  app.key('ArrowRight');await flush();
  assert.equal(app.images[0].src,png);
  assert.equal(video.paused,true);
  assert.equal(video.src,undefined);
  video.onloadedmetadata();
  assert.equal(app.document.body.dataset.ready,'false');
  const reduced=setup({...settings,reducedMotion:true});await reduced.ready;
  assert.equal(reduced.nodes['image-container'].children[0].autoplay,false);
});

test('CV clicks show the original file without waiting for or requesting the index',async()=>{
  for(const file of [gif,pdf,png]){
    const app=setup({file,stored:storedContext(),holdIndex:true});await app.ready;
    assert.deepEqual(app.requests,file===pdf?[pdf]:[]);
    assert.equal(app.document.body.dataset.file,file);
    assert.equal(file===pdf?new URL(app.tasks[0].options.docBaseUrl).pathname:app.images[0].src,file);
    if(file!==pdf)assert.deepEqual(app.imports,['./figure-copy.js?v=build-456']);
    app.key('ArrowRight');await flush();
    assert.equal(app.document.body.dataset.file,cachedItems[Math.min(2,cachedItems.findIndex(x=>x.file===file)+1)].file);
  }
});
test('copy metadata uses validated original images and resets whenever the figure changes',async()=>{
  const items=cachedItems.map(entry=>({...entry,image:entry.file===pdf?'/images/research/second.png':entry.file}));
  const app=setup({file:pdf,stored:storedContext({items})});await app.ready;
  const menu=app.copyMenus[0],state=menu.getState();
  assert.equal(state.entry.image,'/images/research/second.png');assert.equal(state.pdfDocument,app.viewers[0].pdfDocument);
  assert.equal(state.ready,true);assert.equal(state.documentMode,false);assert.equal(menu.resets,1);
  app.key('ArrowRight');await flush();assert.equal(menu.resets,2);assert.equal(menu.getState().entry.file,png);
  assert(menu.getState().revision>state.revision);
  assert.equal(menu.imageContainer,app.nodes['image-container']);assert.equal(state.image,null);
  app.images.at(-1).onload();assert.equal(menu.getState().image,app.images.at(-1));
  assert(app.imports.includes('./figure-copy.js?v=build-456'),'Copy module follows the deployed reader version, not a stale navigation URL');
  const document=setup({file:'/files/Yanghao_Chen_CV.pdf',documentName:'cv'});await document.ready;
  assert.equal(document.copyMenus[0].getState().documentMode,true);
});
test('direct links and stale, blocked or invalid context safely use the normal index',async()=>{
  for(const settings of [
    {},{blockedStorage:true},{stored:'not json'},{stored:'null'},
    {stored:storedContext({project:'elsewhere'})},{stored:storedContext({version:'old'})},
    {stored:storedContext({items:[]})},{stored:storedContext({items:[cachedItems[1]]})},
    ...['https://example.org/file.gif','//example.org/file.gif','/private/file.gif','/images/research/%2e%2e%2fsecret.gif'].map(file=>({stored:storedContext({items:[cachedItems[0],{...cachedItems[1],file}]})})),
    ...['https://example.org/image.png','//example.org/image.png','/private/image.png','/images/research/%2e%2e%2fimage.png','/files/research/second.pdf'].map(image=>({stored:storedContext({items:[cachedItems[0],{...cachedItems[1],image}]})})),
    ...['https://example.org/a.webp','/images/research/sub/a.webp','/images/research/first.gif',pinnEntry.animation].map(animationFallback=>({stored:storedContext({items:[{...pinnEntry,animationFallback}]})})),
    ...[0,-1,1152.5,17000,'1152px'].map(animationWidth=>({stored:storedContext({items:[{...pinnEntry,animationWidth}]})})),
    {stored:storedContext({items:[{...cachedItems[0],anchor:'bad#anchor'}]})}
  ]){
    const app=setup(settings);await app.ready;
    assert.deepEqual(app.requests,['/search-index.json?v=build-456']);
    assert.equal(app.images[0].src,gif);
  }
});

test('an old video link and matching old session use the current GIF gallery',async()=>{
  const items=[{file:mp4,image:poster,title:'Old workflow',anchor:'anchor-0'}];
  const app=setup({file:mp4,version:'old',stored:storedContext({version:'old',items})});
  await app.ready;
  assert.deepEqual(app.requests,['/search-index.json?v=build-456']);
  assert.equal(app.images[0].src,gif);
});

test('PDF engine starts alongside the existing index instead of waiting for it',async()=>{
  const app=setup({file:pdf,holdIndex:true});await flush();
  assert.deepEqual(app.requests,['/search-index.json?v=build-456']);
  assert.equal(app.imports.filter(url=>url.includes('/pdfjs-')).length,2);assert.equal(app.styles.length,1);assert.equal(app.tasks.length,0);
  app.indexGate.resolve({ok:true,json:async()=>({cv:{html:'fixture'}})});await app.ready;
  assert.equal(new URL(app.tasks[0].options.docBaseUrl).pathname,pdf);
  assert.deepEqual(Array.from(app.tasks[0].options.data),[37,80,68,70]);
  assert.equal(app.tasks[0].options.isEvalSupported,false);
  assert.equal(app.document.body.dataset.ready,'true');
  assert.equal(app.viewers[0].currentScaleValue,'page-fit');
});

test('left/right cross-format navigation, original saving and PDF zoom remain intact',async()=>{
  const app=setup();await app.ready;app.images[0].onload();
  app.key('ArrowRight');await flush();
  assert.equal(app.document.body.dataset.file,pdf);
  assert.equal(app.document.body.dataset.returnUrl,'/cv/#anchor-1');
  assert.equal(app.nodes['reader-back'].href,'/cv/#anchor-1');
  assert.equal(app.document.body.dataset.ready,'true');
  app.key('+',{ctrlKey:true});assert.equal(app.viewers[0].lastScale.steps,1);
  app.key('0',{ctrlKey:true});assert.equal(app.viewers[0].currentScaleValue,'page-fit');
  app.key('s',{ctrlKey:true});assert.equal(app.downloads[0].href,pdf);assert.equal(app.downloads[0].download,'second.pdf');
  app.key('ArrowRight');await flush();app.images.at(-1).onload();
  assert.equal(app.document.body.dataset.file,png);assert.equal(app.viewers[0].pdfDocument,null);
  app.key('ArrowLeft');await flush();
  assert.equal(app.document.body.dataset.file,pdf);assert.equal(app.imports.filter(url=>url.includes('/pdfjs-')).length,2,'PDF engine is reused');
  assert.equal(app.key('Escape').prevented,undefined,'Existing inline Escape handler owns closing');
});

test('a slow previous PDF cannot replace a newly selected image',async()=>{
  const app=setup({file:pdf,holdPdf:true});await flush();assert.equal(app.tasks.length,1);
  app.key('ArrowRight');await flush();app.images.at(-1).onload();
  app.pdfGate.resolve({url:pdf});await app.ready;await flush();
  assert.equal(app.document.body.dataset.file,png);assert.equal(app.document.body.dataset.ready,'true');
  assert.equal(app.nodes['document-container'].hidden,true);assert.equal(app.viewers[0].pdfDocument,null);
  assert.equal(app.tasks[0].destroyed,true);
});

test('selected PDF bytes start before a delayed engine resolves and are supplied without refetching',async()=>{
  const app=setup({file:pdf,stored:storedContext(),holdApi:true});await flush();
  assert.deepEqual(app.requests,[pdf]);assert.equal(app.tasks.length,0);
  assert.equal(app.byteRequests[0].options.priority,'high');
  app.apiGate.resolve();await app.ready;
  assert.deepEqual(Array.from(app.tasks[0].options.data),[37,80,68,70]);
  assert.equal(app.tasks[0].options.url,undefined,'The PDF engine must use the bytes, not fetch the URL again');
});

test('switching away aborts pending PDF bytes; stale bytes and HTTP failures cannot overwrite an image',async()=>{
  const app=setup({file:pdf,stored:storedContext(),holdBytes:true});await flush();
  app.key('ArrowRight');await flush();app.images.at(-1).onload();
  assert.equal(app.byteRequests[0].options.signal.aborted,true);
  app.bytesGate.resolve(new Uint8Array([37,80,68,70]).buffer);await app.ready;
  assert.equal(app.tasks.length,0);assert.equal(app.document.body.dataset.file,png);assert.equal(app.document.body.dataset.ready,'true');
  const failed=setup({file:pdf,bytesOk:false});await failed.ready;
  assert.equal(failed.nodes.loading.dataset.state,'error');assert.equal(failed.nodes.loading.children.at(-1).href,pdf);
});

test('switching from an image to a PDF prepares the viewer while the file is still in flight',async()=>{
  const app=setup({file:png,holdBytes:true});await app.ready;
  assert.equal(app.styles.length,0);
  app.key('ArrowLeft');await flush();
  assert.equal(app.byteRequests.length,1);
  assert.equal(app.styles.length,1);
  assert.equal(app.imports.filter(url=>url.endsWith('/pdf_viewer.mjs')).length,1);
  assert.equal(app.tasks.length,0);
  app.bytesGate.resolve(new Uint8Array([37,80,68,70]).buffer);await flush();
  assert.equal(app.document.body.dataset.ready,'true');
});

test('successive PDFs reuse one worker while old document tasks are released',async()=>{
  const app=setup({file:pdf});await app.ready;const worker=app.workers[0],old=app.tasks[0];
  app.key('ArrowRight');await flush();app.images.at(-1).onload();
  app.key('ArrowLeft');await flush();
  assert.equal(app.workers.length,1);assert.equal(worker.destroyed,false);assert.equal(old.destroyed,true);
  assert.equal(app.tasks.at(-1).options.worker,worker);assert.equal(app.document.body.dataset.ready,'true');
});

test('worker initialization overlaps file transfer, and a stale startup never replaces the selected image',async()=>{
  const app=setup({file:pdf,holdBytes:true,holdWorker:true});await flush();
  assert.equal(app.workers.length,1);assert.equal(app.byteRequests.length,1);assert.equal(app.tasks.length,0);
  app.key('ArrowRight');await flush();app.images.at(-1).onload();
  app.workerGate.resolve();app.bytesGate.resolve(new Uint8Array([37,80,68,70]).buffer);await app.ready;
  assert.equal(app.tasks.length,0);assert.equal(app.document.body.dataset.file,png);assert.equal(app.document.body.dataset.ready,'true');
});

test('failed worker initialization is cleaned up and a later PDF can retry',async()=>{
  const app=setup({file:pdf,failWorkers:1});await app.ready;
  assert.equal(app.workers[0].destroyed,true);assert.equal(app.nodes.loading.dataset.state,'error');
  app.key('ArrowRight');await flush();app.key('ArrowLeft');await flush();
  assert.equal(app.workers.length,2);assert.equal(app.workers[1].destroyed,false);assert.equal(app.document.body.dataset.ready,'true');
});

test('only the loaded image or completed PDF page reveals content, never stale callbacks',async()=>{
  const app=setup();await app.ready;
  assert.equal(app.document.body.dataset.ready,'false');assert.equal(app.nodes.loading.dataset.state,'loading');
  const previous=app.images[0],lateLoad=previous.onload,lateError=previous.onerror;
  app.key('ArrowRight');await flush();
  assert.equal(previous.src,undefined);
  assert.equal(previous.onload,null);assert.equal(previous.onerror,null);
  app.key('ArrowRight');await flush();
  lateLoad();assert.equal(app.document.body.dataset.ready,'false');
  lateError();assert.equal(app.nodes.loading.dataset.state,'loading');
  app.images.at(-1).onload();assert.equal(app.document.body.dataset.ready,'true');
  const pdfApp=setup({file:pdf,holdRender:true});await pdfApp.ready;
  assert.equal(pdfApp.document.body.dataset.ready,'false');
  pdfApp.viewers[0].render();assert.equal(pdfApp.document.body.dataset.ready,'true');
});

test('image/GIF Ctrl shortcuts zoom the same original image and reset to fit',async()=>{
  const app=setup({stored:storedContext()});await app.ready;const image=app.images[0];image.onload();
  const initial=image.getBoundingClientRect().width;
  assert.equal(app.key('+',{ctrlKey:true}).prevented,true);assert(image.getBoundingClientRect().width>initial);
  assert.equal(app.key('-',{ctrlKey:true}).prevented,true);assert(Math.abs(image.getBoundingClientRect().width-initial)<.01);
  for(let i=0;i<50;i++)app.key('+',{ctrlKey:true});assert.equal(parseFloat(image.style.width),8000);
  app.key('0',{ctrlKey:true});assert.equal(image.style.width,'');assert.equal(app.nodes['image-container'].classList.contains('enlarged'),false);
  image.onclick();assert.equal(parseFloat(image.style.width),image.naturalWidth);image.onclick();assert.equal(image.style.width,'');
  assert.equal(image.src,gif);assert.deepEqual(app.requests,[]);assert.deepEqual(app.imports,['./figure-copy.js?v=build-456']);
  app.key('ArrowRight');await flush();app.key('ArrowRight');await flush();app.images.at(-1).onload();
  assert.equal(app.images.at(-1).style.width,undefined);assert.equal(app.nodes['image-container'].scrollLeft,0);
});

test('Ctrl-wheel keeps the pointer anchor, normal scrolling stays native, and PDF wheel still works',async()=>{
  const app=setup({stored:storedContext()});await app.ready;const image=app.images[0];image.onload();const c=app.nodes['image-container'];
  const event={ctrlKey:true,deltaY:-120,deltaMode:0,clientX:400,clientY:344,preventDefault(){this.prevented=true;}};
  c.events.wheel(event);assert.equal(event.prevented,true);assert.equal(c.eventOptions.wheel.passive,false);
  let rect=image.getBoundingClientRect();assert(Math.abs(rect.left+rect.width/2-400)<.01);assert(Math.abs(rect.top+rect.height/2-344)<.01);
  const width=image.style.width;c.events.wheel({...event,ctrlKey:false,preventDefault(){throw new Error('Normal scroll must remain native');}});assert.equal(image.style.width,width);
  c.events.wheel({...event,deltaY:-3,deltaMode:1});assert(parseFloat(image.style.width)>parseFloat(width));
  app.key('ArrowRight');await flush();app.nodes['document-container'].events.wheel({...event,target:{closest:()=>({})}});
  assert(app.viewers[0].lastScale.scaleFactor>1);assert.deepEqual(Array.from(app.viewers[0].lastScale.origin),[400,344]);
});

test('zoomed PDF pan uses the document scroll and leaves links and Shift selection native',async()=>{
  const app=setup({file:pdf,stored:storedContext()});await app.ready;
  const container=app.nodes['document-container'];
  const page={closest:selector=>selector==='.page'?page:null};
  function pointer(extra={}){
    return {pointerId:1,pointerType:'mouse',button:0,clientX:300,clientY:300,target:page,
      preventDefault(){this.prevented=true;},...extra};
  }
  const fit=pointer();container.events.pointerdown(fit);assert.equal(fit.prevented,undefined);
  app.viewers[0].bus.handlers.scalechanging({scale:1.2});
  assert.ok(container.classList.contains('is-zoomed'));
  for(const event of [pointer({shiftKey:true}),pointer({target:{closest:()=>page}})]){
    container.events.pointerdown(event);assert.equal(event.prevented,undefined);
  }
  container.scrollTo(180,250);
  const drag=pointer();container.events.pointerdown(drag);
  assert.equal(drag.prevented,true);
  assert.equal(container.capturedPointer,1);
  container.events.pointermove(pointer({clientX:302,clientY:301}));
  assert.deepEqual([container.scrollLeft,container.scrollTop],[180,250]);
  container.events.pointermove(pointer({clientX:350,clientY:340}));
  assert.deepEqual([container.scrollLeft,container.scrollTop],[130,210]);
  assert.ok(container.classList.contains('is-panning'));
  container.events.pointermove(pointer({clientX:340,clientY:335}));
  assert.deepEqual([container.scrollLeft,container.scrollTop],[140,215]);
  app.key('0',{ctrlKey:true});
  assert.equal(container.capturedPointer,null);
  assert.equal(container.classList.contains('is-zoomed'),false);
  assert.equal(container.classList.contains('is-panning'),false);
});

test('the reader shell cancels browser zoom before PDF.js loads, even outside the content area',()=>{
  for(const file of ['research-viewer/index.html','slides/current-research/index.html','slides/previous-research/index.html']){
    const html=fs.readFileSync(path.join(root,file),'utf8');
    const include=html.indexOf('{% include viewer-zoom-guard.html %}');
    assert.ok(include>=0&&include<html.indexOf('<body'),file);
  }
  const guard=fs.readFileSync(path.join(root,'_includes/viewer-zoom-guard.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/);
  const listeners={};
  vm.runInNewContext(guard[1],{document:{addEventListener(type,handle,options){listeners[type]={handle,options};}}});
  assert.equal(listeners.wheel.options.capture,true);
  assert.equal(listeners.wheel.options.passive,false);
  assert.equal(listeners.keydown.options.capture,true);
  function prevented(type, fields){
    let canceled=false;
    listeners[type].handle({type,...fields,preventDefault(){canceled=true;}});
    return canceled;
  }
  assert.equal(prevented('wheel',{ctrlKey:true}),true);
  assert.equal(prevented('wheel',{metaKey:true}),true);
  assert.equal(prevented('wheel',{}),false);
  for(const key of ['+','=','-','0'])assert.equal(prevented('keydown',{ctrlKey:true,key}),true);
  assert.equal(prevented('keydown',{ctrlKey:true,key:'s'}),false);
  assert.equal(prevented('keydown',{key:'+'}),false);
});

test('a known movie still plays when the copy menu and index fail, or the index is stale',async()=>{
  const readerMovie='/images/research/plate_transolver_workflow.seek.mp4';
  for(const indexOk of [false,true]){
    const app=setup({readerMovie,file:readerMovie,indexOk,blockedStorage:true,copyBlocked:true});
    await app.ready;
    const video=app.nodes['image-container'].children[0];
    assert.equal(video.src,readerMovie);
    assert.ok(video.controls&&video.loop);
    assert.equal(app.copyMenus.length,0);
  }
});
test('index/asset errors retain an original-file link rather than a forced download',async()=>{
  const app=setup({indexOk:false});await app.ready;
  assert.equal(app.nodes.loading.children.at(-1).href,gif);
  assert.equal(app.nodes.loading.children.at(-1).download,undefined);
  assert.equal(app.nodes.loading.dataset.state,'error');
  const image=setup();await image.ready;image.images[0].onerror();
  assert.equal(image.nodes.loading.children.at(-1).href,gif);
  assert.equal(image.nodes.loading.hidden,false);
  assert.equal(image.nodes.loading.dataset.state,'error');assert.equal(image.document.body.dataset.ready,'false');
  const invalid=setup({file:'/private/file.pdf',indexOk:false});await invalid.ready;
  assert.equal(invalid.nodes.loading.dataset.state,'error');
});

test('all active animations use fast-start videos, including the LLM template',()=>{
  const cv=fs.readFileSync(path.join(root,'_pages/cv.md'),'utf8');
  const projects=fs.readFileSync(path.join(root,'_data/projects.yml'),'utf8');
  const llm=projects.split('- id: mechanics-llm')[1].match(/preview:\s+(\S+\.seek\.mp4)/)[1];
  const links=[...cv.replace('{{ workflow_animation }}',llm).matchAll(/href="(\/images\/research\/[^"]+\.seek\.mp4)"/g)];
  const config=fs.readFileSync(path.join(root,'_config.yml'),'utf8');
  assert.equal(links.length,13);
  assert.ok(links.some(([,src])=>src==='/images/research/fiber100_transolver_workflow.seek.mp4'));
  assert.ok(links.some(([,src])=>src==='/images/research/bracket_transolver_workflow.seek.mp4'));
  for(const [,source] of links){
    const movie=source;
    assert.ok(!config.includes('- '+movie.slice(1)),movie+' is excluded from Pages');
    const stem=path.basename(movie,'.seek.mp4');
    const timeline=path.join(root,'assets/seek-previews',stem);
    assert.equal(JSON.parse(fs.readFileSync(timeline+'.json','utf8')).size,fs.statSync(path.join(root,movie)).size);
    assert.ok(fs.statSync(timeline+'.webp').size>0);
    const fd=fs.openSync(path.join(root,movie),'r');
    try{
      const header=Buffer.alloc(256);
      fs.readSync(fd,header,0,header.length,0);
      assert.equal(header.toString('ascii',4,8),'ftyp',movie);
      assert.ok(header.indexOf('moov')>0,movie+' should have its index at the start');
    }finally{fs.closeSync(fd);}
  }
});

test('the reader shell keeps its Escape fallback and no render-blocking PDF stylesheet',()=>{
  const html=fs.readFileSync(path.join(root,'research-viewer/index.html'),'utf8');
  assert.doesNotMatch(html,/<link[^>]+pdf_viewer\.css/);
  assert.match(html,/window\.close\(\)/);assert.match(html,/dataset\.returnUrl\|\|'\/cv\/'/);
  assert.match(html,/image-container\.enlarged img\{max-width:none;max-height:none/);
  assert.match(html,/<body data-ready="false">/);
  assert.match(html,/body:not\(\[data-ready="true"\]\) #pdf-pages,body:not\(\[data-ready="true"\]\) #image-container:not\(\.streaming\) img\{visibility:hidden;opacity:0\}/);
  assert.match(html,/#loading\[data-state="loading"\]\{color:transparent\}/);
  assert.match(html,/@media\(prefers-reduced-motion:reduce\)/);
});
