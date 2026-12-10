const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { destination, imageDestination } = require('../assets/js/site-speed.js');
const origin = 'https://example.com';

test('prefetch keeps document routes and file URLs while excluding external and current-page links', () => {
  assert.equal(destination('/cv/#academic-background', origin + '/').url, origin + '/cv/');
  assert.equal(destination('/files/CV.pdf?v=2', origin + '/').url, origin + '/files/CV.pdf?v=2');
  for (const url of ['#news', '/', 'https://elsewhere.com/cv/', 'mailto:a@example.com', '/logout', 'javascript:alert(1)']) {
    assert.equal(destination(url, origin + '/'), null, url);
  }
});

test('navigation image warming uses posters and skips animations', () => {
  const poster = '/images/research/workflow.poster.webp';
  assert.equal(imageDestination({src:poster}, origin + '/').src, origin + poster);
  for (const file of ['workflow.gif', 'workflow.display-motion.webp', 'workflow.display-motion.avif']) {
    assert.equal(imageDestination({src:'/images/research/' + file}, origin + '/'), null);
  }
});

function setup(connection) {
  const links = [], events = {}, idle = [], timers = new Map();
  let elapsed = 0, nextTimer = 0;
  const window = {
    requestIdleCallback: fn => idle.push(fn),
    setTimeout(fn, delay) {
      timers.set(++nextTimer, { fn, at: elapsed + delay });
      return nextTimer;
    },
    clearTimeout: id => timers.delete(id)
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/site-speed.js'), 'utf8'), {
    URL, Set, Map, location: { href: origin + '/' }, navigator: { connection }, window,
    document: {
      visibilityState: 'visible',
      head: { appendChild: link => links.push(link) },
      createElement: () => ({ setAttribute() {} }),
      addEventListener: (name, handler) => { events[name] = handler; }
    }
  });
  const advance = delay => {
    elapsed += delay;
    for (const [id, pending] of timers) {
      if (pending.at > elapsed) continue;
      timers.delete(id);
      pending.fn();
    }
  };
  return { links, events, idle, window, advance };
}

test('idle warming only downloads the two other documents and deduplicates section links', () => {
  const app = setup();
  app.idle[0]();
  assert.deepEqual(app.links.map(l => l.href), [origin + '/cv/', origin + '/projects/']);
  app.window.siteWarmLink('/cv/#academic-background');
  app.window.siteWarmLink('/cv/#burgers-pinn');
  assert.equal(app.links.length, 2);
  assert.ok(app.links.every(l => l.rel === 'prefetch'));
  assert.equal(app.events.click, undefined, 'Warming must never intercept navigation');
});

test('asset warming is bounded and respects data saver and slow connections', () => {
  const app = setup();
  for (let i = 0; i < 30; i++) app.window.siteWarmLink('/images/research/' + i + '.png');
  assert.equal(app.links.length, 8);
  for (const connection of [{ saveData: true }, { effectiveType: '2g' }, { effectiveType: 'slow-2g' }]) {
    const limited = setup(connection);
    limited.idle[0]();
    limited.window.siteWarmLink('/files/CV.pdf');
    assert.equal(limited.links.length, 0);
  }
});

test('external connections prepare only HTTPS origins, deduplicated and bounded', () => {
  const app=setup();
  for (const href of ['/', '#news', 'mailto:a@example.com', 'http://elsewhere.com/',
    'https://github.com/a','https://github.com/b','https://huggingface.co/a',
    'https://engineering.jhu.edu/','https://tongji.edu.cn/','https://fifth.example/']) app.window.siteWarmLink(href);
  assert.deepEqual(app.links.map(l=>l.href),['https://github.com','https://huggingface.co','https://engineering.jhu.edu','https://tongji.edu.cn']);
  assert.ok(app.links.every(l=>l.rel==='preconnect'));
});

test('reader intent warms at most four shells and a single matching module, without executing it',()=>{
  const app=setup();
  for(let i=0;i<12;i++)app.window.siteWarmLink('/research-viewer/?project=p&file='+i+'&from=cv&v=abc');
  const scripts=app.links.filter(l=>l.rel==='modulepreload'),pages=app.links.filter(l=>l.rel==='prefetch');
  assert.equal(scripts.length,1);assert.equal(scripts[0].href,origin+'/research-viewer/reader.js?v=abc');assert.equal(pages.length,4);
  assert.equal(app.events.click,undefined);
  for(const connection of [{saveData:true},{effectiveType:'2g'}]){
    const limited=setup(connection);limited.window.siteWarmLink('/research-viewer/?project=p&file=a&v=abc');assert.equal(limited.links.length,0);
  }
});

test('only PDF intent warms its four engine resources once, even after the shell budget is used',()=>{
  const app=setup();
  for(let i=0;i<4;i++)app.window.siteWarmLink('/research-viewer/?project=p&file=%2Fimages%2Fresearch%2F'+i+'.gif');
  assert.equal(app.links.filter(l=>l.href.includes('/pdfjs-')).length,0);
  app.window.siteWarmLink('/research-viewer/?project=p&file=%2Ffiles%2Fresearch%2Ffirst.pdf');
  app.window.siteWarmLink('/research-viewer/?project=p&file=%2Ffiles%2Fresearch%2Fsecond.pdf');
  const engine=app.links.filter(l=>l.href.includes('/pdfjs-'));
  assert.equal(engine.length,4);assert(engine.every(l=>l.rel==='prefetch'));
  assert.equal(new Set(engine.map(l=>l.href)).size,4);
  const constrained=setup({saveData:true});constrained.window.siteWarmLink('/research-viewer/?file=%2Ffiles%2Fresearch%2Fa.pdf');assert.equal(constrained.links.length,0);
});

test('versioned application PDF readers warm the same engine and the versioned reader module',()=>{
  const app=setup();
  for(const name of ['CV','Research_Statement','Personal_Statement']){
    app.window.siteWarmLink('/research-viewer/?document=cv&file='+encodeURIComponent('/files/Yanghao_Chen_'+name+'.pdf?v=release')+'&from=site&v=release');
  }
  assert.equal(app.links.filter(l=>l.href.includes('/pdfjs-')).length,4);
  assert.equal(app.links.find(l=>l.rel==='modulepreload').href,origin+'/research-viewer/reader.js?v=release');
  const external=setup();external.window.siteWarmLink('/research-viewer/?file='+encodeURIComponent('https://other.test/files/Yanghao_Chen_CV.pdf'));
  assert.equal(external.links.filter(l=>l.href.includes('/pdfjs-')).length,0);
});

test('link intent inside an open inner group stays cold while an outer group is closed',()=>{
  const app=setup();const outer={open:false},inner={open:true};
  const link={href:origin+'/files/research/nested.pdf',hasAttribute:()=>false,
    closest:()=>!inner.open?inner:!outer.open?outer:null};
  for(const name of ['pointerover','pointerdown','focusin'])app.events[name]({target:{closest:()=>link}});
  assert.equal(app.links.length,0);
  outer.open=true;app.events.pointerover({target:{closest:()=>link}});
  assert.deepEqual(app.links.map(l=>l.href),[link.href]);
});

function pdfIntent() {
  const href = origin + '/files/research/figure.pdf';
  const reader = origin + '/research-viewer/?file=' + encodeURIComponent(new URL(href).pathname);
  const child = { closest: () => link };
  const link = { href, closest: () => null, contains: other => other === child, hasAttribute: () => false };
  const event = (type, relatedTarget) => ({ type, target: child, relatedTarget });
  return { href, reader, event, child };
}

test('passing over a PDF cancels both the original and reader prefetch',()=>{
  for (const leave of ['pointerout', 'pointercancel']) {
    const app = setup();
    const { reader, event } = pdfIntent();
    app.events.pointerover(event('pointerover'));
    app.window.siteWarmLink(reader,event('pointerover'));
    app.advance(100);
    app.events[leave](event(leave));
    app.advance(300);
    assert.equal(app.links.length,0);
  }
});

test('deliberate PDF hover warms once after the delay and movement within the link does not interrupt it',()=>{
  const app = setup();
  const { href, reader, event, child } = pdfIntent();
  app.events.pointerover(event('pointerover'));
  app.window.siteWarmLink(reader,event('pointerover'));
  app.advance(100);
  app.events.pointerout(event('pointerout',child));
  app.events.pointerover(event('pointerover',child));
  app.window.siteWarmLink(reader,event('pointerover',child));
  app.advance(79);
  assert.equal(app.links.length,0);
  app.advance(1);
  assert.deepEqual(app.links.filter(link=>[href,reader].includes(link.href)).map(link=>link.href),[href,reader]);
  assert.equal(app.links.filter(link=>link.href.includes('/pdfjs-')).length,4);
});

test('PDF pointer press and keyboard focus do not wait for the hover timer',()=>{
  for (const activation of ['pointerdown','focusin']) {
    const app = setup();
    const { href, reader, event } = pdfIntent();
    app.events.pointerover(event('pointerover'));
    app.window.siteWarmLink(reader,event('pointerover'));
    app.advance(20);
    app.events[activation](event(activation));
    app.window.siteWarmLink(reader,event(activation));
    assert.deepEqual(app.links.filter(link=>[href,reader].includes(link.href)).map(link=>link.href),[href,reader]);
    assert.equal(app.links.filter(link=>link.href.includes('/pdfjs-')).length,4);
    const count = app.links.length;
    app.advance(500);
    assert.equal(app.links.length,count);
  }
});

test('warming a PDF shell only skips its file and engine until later explicit intent',()=>{
  const app = setup();
  const { href, reader, event } = pdfIntent();
  app.window.siteWarmLink(href,{shellOnly:true});
  app.window.siteWarmLink(reader,{shellOnly:true});
  assert.deepEqual(app.links.map(link=>link.href),[origin+'/research-viewer/reader.js',reader]);
  app.window.siteWarmLink(reader,event('focusin'));
  assert.equal(app.links.filter(link=>link.href.includes('/pdfjs-')).length,4);
  assert.equal(app.links.filter(link=>link.href===reader).length,1);
});
