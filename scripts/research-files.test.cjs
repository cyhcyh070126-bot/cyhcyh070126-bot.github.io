const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/js/research-files.js'),'utf8').replace('export function','function');
function setup({blockedStorage=false,nested=false,motion=false,animationAttrs={}}={}){
  const files=nested?Array.from({length:13},(_,i)=>'/files/research/figure-'+i+'.pdf'):[motion?'/images/research/first.mp4':'/images/research/first.gif','/files/research/second.pdf'];
  const outer={open:false,matches:()=>true},groups=[{open:false,matches:()=>true},{open:false,matches:()=>true},{open:false,matches:()=>true}];
  const links=files.map((file,i)=>({getAttribute:()=>file,querySelector:()=>({alt:'Original image',currentSrc:'/images/research/thumbnail.webp',getAttribute:name=>animationAttrs[name]??(name==='poster'&&motion&&i===0?'/images/research/poster.webp':name==='src'?file.replace('/files/','/images/').replace(/\.pdf$/,'.png'):null)}),closest(){
    if(!nested)return null;
    const group=groups[i<7?0:i<10?1:2];return !group.open?group:!outer.open?outer:null;
  }}));
  outer.querySelectorAll=()=>links;
  groups.forEach((group,i)=>group.querySelectorAll=()=>links.slice([0,7,10][i],[7,10,13][i]));
  const nodes=[{classList:{contains:()=>true},querySelector:()=>({id:'project'})},...links.map((link,i)=>({
    id:'figure-'+i,classList:{contains:()=>false},querySelector:s=>s==='strong'?{textContent:'Figure '+i}:link
  }))];
  const events={},writes=[],navigations=[],warm=[];
  vm.runInNewContext(source,{URL,Map,document:{querySelectorAll:()=>nodes,
    scripts:[{src:'https://example.com/assets/js/research-files.js?v=abc'}],addEventListener:(name,fn)=>events[name]=fn},
    location:{origin:'https://example.com',assign(url){navigations.push({url,writesBeforeNavigation:writes.length});}},
    sessionStorage:{setItem(k,v){if(blockedStorage)throw new Error('blocked');writes.push([k,JSON.parse(v)]);}},
    window:{siteWarmLink:url=>warm.push(url),open(){throw new Error('Normal figure clicks must never create a tab');}}});
  const click=extra=>{const event={target:{closest:()=>links[0]},button:0,preventDefault(){this.prevented=true;},...extra};events.click(event);return event;};
  return {click,writes,navigations,files,events,links,warm,outer,groups};
}
test('normal figure clicks reuse the current tab and preserve ordered metadata',()=>{
  const app=setup(),event=app.click();
  assert.equal(event.prevented,true);assert.equal(app.navigations.length,1);
  assert.equal(app.navigations[0].writesBeforeNavigation,1);
  const [key,context]=app.writes[0];assert.equal(key,'research-reader-context');
  assert.equal(context.project,'project');assert.equal(context.version,'abc');
  assert.deepEqual(context.items.map(x=>x.file),app.files);
  assert.deepEqual(context.items.map(x=>x.image),app.files.map(file=>file.replace('/files/','/images/').replace(/\.pdf$/,'.png')),'Copy uses each original image, never a responsive thumbnail or the first figure');
  assert(context.items.every(x=>!('link' in x)));
  assert.equal(new URL(app.navigations[0].url).searchParams.get('file'),app.files[0]);
  assert.equal(new URL(app.navigations[0].url).searchParams.get('from'),'cv');
});
test('an animation is the first research item and carries its static poster to the reader',()=>{
  const app=setup({motion:true});
  assert.equal(app.click().prevented,true);
  assert.deepEqual(app.writes[0][1].items.map(item=>item.file),app.files);
  assert.equal(app.writes[0][1].items[0].image,'/images/research/poster.webp');
  assert.equal(new URL(app.navigations[0].url).searchParams.get('file'),app.files[0]);
});
test('GIF metadata passes only full-size motion and a distinct local animated WebP fallback',()=>{
  const primary='/images/research/first.display-motion-50fps.avif';
  const webp='/images/research/first.display-motion.webp';
  for(const [source,alternate,expected] of [[primary,webp,webp],[webp,webp],[primary,'/images/research/first.gif'],
    [primary,'https://example.org/file.webp'],[primary,'/images/research/sub/file.webp'],[primary,'/images/research/%2e%2e.webp']]){
    const app=setup({animationAttrs:{'data-animation-src':source,'data-animation-fallback':alternate,
      'data-animation-compact':'/images/research/small.avif','data-animation-poster':'/images/research/first.poster.webp',
      'data-animation-width':'1152'}});
    app.click();
    const [item,other]=app.writes[0][1].items;
    assert.equal(item.file,app.files[0]);
    assert.equal(item.animation,source);
    assert.equal(item.animationFallback,expected);
    assert.equal(item.animationWidth,1152);
    assert.equal(item.image,'/images/research/first.poster.webp');
    assert.equal(other.animationFallback,undefined);
    assert.equal(other.animationWidth,undefined);
    assert.equal(JSON.stringify(item).includes('small.avif'),false);
  }
});
test('the seekable player retains the full GIF width independently of its compact preview',()=>{
  const app=setup({animationAttrs:{width:'1600','data-animation-width':'1152',
    'data-animation-src':'/images/research/first.display-motion.avif'}});
  app.click();
  const [gif,pdf]=app.writes[0][1].items;
  assert.equal(gif.originalWidth,1600);
  assert.equal(gif.animationWidth,1152);
  assert.equal(pdf.originalWidth,undefined);
});
test('invalid rendition widths never reach the viewer',()=>{
  for(const width of ['','0','-1','200.2','1152px','20000']){
    const app=setup({animationAttrs:{'data-animation-src':'/images/research/large.avif','data-animation-width':width}});
    app.click();
    assert.equal(app.writes[0][1].items[0].animationWidth,undefined);
  }
});
test('intent prepares the exact reader URL without navigation or extra context writes',()=>{
  const app=setup();for(const name of ['pointerover','pointerdown','focusin'])app.events[name]({target:{closest:()=>app.links[0]}});
  assert.equal(app.warm.length,3);assert.equal(app.writes.length,0);assert.equal(app.navigations.length,0);
  app.click();assert(app.warm.every(url=>url===app.navigations[0].url));
});
test('expanding a project prepares only its first original and reader, never the entire gallery',()=>{
  const app=setup();const panel={open:false,matches:()=>true,querySelectorAll:()=>app.links};
  app.events.toggle({target:panel});assert.equal(app.warm.length,0);
  panel.open=true;app.events.toggle({target:panel});
  assert.equal(app.warm.length,2);assert.equal(app.warm[0],app.files[0]);
  assert.equal(new URL(app.warm[1]).searchParams.get('file'),app.files[0]);
  assert.equal(app.navigations.length,0);assert.equal(app.writes.length,0);
});
test('nested toggles warm only a visible group and parent visibility is required',()=>{
  const app=setup({nested:true});app.outer.open=true;app.events.toggle({target:app.outer});
  assert.equal(app.warm.length,0,'Opening only the outer disclosure must not fetch hidden children');
  app.groups[2].open=true;app.events.toggle({target:app.groups[2]});
  assert.equal(app.warm[0],app.files[10]);assert.equal(new URL(app.warm[1]).searchParams.get('file'),app.files[10]);
  app.outer.open=false;app.events.toggle({target:app.groups[2]});
  app.events.pointerover({target:{closest:()=>app.links[10]}});assert.equal(app.warm.length,2,'An open child under a closed parent remains cold');
  app.outer.open=true;app.groups[1].open=true;app.events.toggle({target:app.outer});
  assert.equal(app.warm[2],app.files[7],'The first visible group can be Bracket while Cylinder stays closed');
});
test('nested wrappers preserve all thirteen ordered reader items across group boundaries',()=>{
  const app=setup({nested:true});app.outer.open=true;app.groups[1].open=true;
  app.click({target:{closest:()=>app.links[9]}});
  const context=app.writes[0][1];assert.equal(context.items.length,13);assert.deepEqual(context.items.map(x=>x.file),app.files);
  assert.equal(new URL(app.navigations[0].url).searchParams.get('file'),app.files[9]);
  assert.equal(context.items[10].file,app.files[10],'The next reader item remains the first Fiber figure, even with its group closed');
});
test('native modified clicks remain untouched and restrictions never lose the original link',()=>{
  for(const extra of [{ctrlKey:true},{metaKey:true},{altKey:true},{shiftKey:true},{button:1},{defaultPrevented:true}]){
    const app=setup();assert.equal(app.click(extra).prevented,undefined);assert.equal(app.navigations.length,0);assert.equal(app.writes.length,0);
  }
  const storage=setup({blockedStorage:true});assert.equal(storage.click().prevented,true);assert.equal(storage.navigations.length,1);
});
