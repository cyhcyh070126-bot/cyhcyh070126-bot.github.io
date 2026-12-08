const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const script = fs.readFileSync(path.join(__dirname, '../assets/js/section-images.js'), 'utf8');
function setup(connection, observe = false, animationIndex = -1, videos = [], reducedMotion = false, projectCover = false) {
  const idle = [], events = {}, decoded = [], cleared = [];
  const images = Array.from({ length: 6 }, (_, index) => ({
    index, loading: 'lazy', complete: false, naturalWidth: 0, listeners: {},
    src: index === animationIndex ? '/preview-poster.webp' : undefined,
    dataset: index === animationIndex ? { animationSrc: '/preview-cycle.webp', animationFallback: '/original.gif' } : {},
    style: {
      removeProperty(name) {
        if (name === 'background-image') delete this.backgroundImage;
        cleared.push(index);
      }
    },
    decode: () => { decoded.push(index); return Promise.resolve(); },
    closest(selector) { return projectCover && selector === '.project-list__preview' ? this : null; },
    addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); },
    finish() { this.complete = true; this.naturalWidth = 100; (this.listeners.load || []).forEach(fn => fn()); }
  }));
  const targets = [0, 3].map(index => ({
    index, closest() { return this; }, contains() { return false; },
    compareDocumentPosition(img) { return img.index >= index ? 4 : 2; }
  }));
  const window = { requestIdleCallback: fn => idle.push(fn), matchMedia: () => ({ matches: reducedMotion }) };
  const observers = [];
  if (observe) window.IntersectionObserver = class {
    constructor(fn) { observers.push(fn); }
    observe() {}
    unobserve() {}
  };
  const document = {
    visibilityState: 'visible',
    querySelectorAll: selector => selector.includes('img') ? images : selector.startsWith('video') ? videos : targets,
    getElementById: id => id === 'second' ? targets[1] : null,
    addEventListener: (name, fn) => { events[name] = fn; }
  };
  const pathname = projectCover ? '/projects/' : '/cv/';
  vm.runInNewContext(script, {
    URL, Promise, WeakMap, navigator: { connection }, window, document,
    location: { href: 'https://example.com' + pathname, origin: 'https://example.com', pathname }
  });
  return { window, images, idle, events, decoded, cleared, observers,
    setVisibility(state) { document.visibilityState = state; events.visibilitychange(); },
    intersect: (indexes, observer = 0, isIntersecting = true) => observers[observer](indexes.map(i => ({target: images[i], isIntersecting}))) };
}
test('background image preparation is bounded to two requests, seeded across projects', async () => {
  const app = setup();
  assert.ok(app.images.every(img => img.loading === 'lazy'));
  app.idle[0]();
  assert.deepEqual(app.images.filter(img => img.loading === 'eager').map(img => img.index), [0, 3]);
  app.images[0].finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(app.images.filter(img => img.loading === 'eager' && !img.complete).map(img => img.index), [1, 3]);
  assert.ok(app.decoded.includes(0));
  assert.ok(app.cleared.includes(0), 'Preview is removed once the real image is decoded');
});
test('target section overtakes the background queue without warming earlier images', () => {
  const app = setup();
  app.window.sitePrepareSection('#second', true);
  assert.deepEqual(app.images.filter(img => img.fetchPriority === 'high').map(img => img.index), [3, 4, 5]);
  assert.ok(app.images.slice(0, 3).every(img => img.loading === 'lazy'));
  app.idle[0]();
  assert.equal(app.images[3].fetchPriority, 'high', 'Background work cannot downgrade a requested image');
});
test('data saver skips speculative image loading but explicit navigation still prepares the target', () => {
  const app = setup({ saveData: true });
  app.idle[0]();
  app.window.sitePrepareSection('#second', false);
  assert.ok(app.images.every(img => img.loading === 'lazy'));
  app.window.sitePrepareSection('#second', true);
  assert.equal(app.images[3].loading, 'eager');
});
test('external, other-page and malformed anchors leave this gallery untouched', () => {
  const app = setup();
  for (const href of ['https://elsewhere.com/cv/#second', '/projects/#second', '#%invalid', '#missing']) {
    app.window.sitePrepareSection(href, true);
  }
  assert.ok(app.images.every(img => img.loading === 'lazy'));
});

test('nearby images load before distant background images and clear the preview', async () => {
  const app = setup(undefined, true);
  app.intersect([4, 5]);
  app.idle[0]();
  assert.deepEqual(app.images.filter(img => img.loading === 'eager').map(img => img.index), [4, 5]);
  assert.ok(app.images[4].fetchPriority === 'high');
  app.images[4].finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(app.images.slice(0, 4).every(img => img.loading === 'lazy'));
  app.images[5].finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(app.cleared.includes(4) && app.cleared.includes(5));
  assert.equal(app.images[0].loading, 'eager');
});

test('CV gallery animations follow their first frame and only run near the viewport', async () => {
  const app = setup(undefined, true, 3);
  const animation = app.images[3];
  app.idle[0]();
  app.intersect([3]);
  assert.equal(animation.src, '/preview-poster.webp');
  app.intersect([3], 1);
  assert.equal(animation.src, '/preview-poster.webp');
  animation.finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(animation.src, '/preview-cycle.webp');
  assert.equal(animation.fetchPriority, 'auto');
  app.intersect([3], 1, false);
  assert.equal(animation.src, '/preview-poster.webp');
  app.intersect([3], 1);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(animation.src, '/preview-cycle.webp');
  animation.listeners.error.forEach(fn => fn());
  assert.equal(animation.src, '/original.gif');
});

test('Projects covers keep their animation source across scroll and tab visibility changes', async () => {
  const app = setup(undefined, true, 3, [], false, true);
  const cover = app.images[3];
  assert.equal(cover.src, '/preview-poster.webp');
  app.intersect([3], 1);
  cover.finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(cover.src, '/preview-cycle.webp');

  app.intersect([3], 1, false);
  app.setVisibility('hidden');
  app.setVisibility('visible');
  app.intersect([3], 1);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(cover.src, '/preview-cycle.webp');

  cover.listeners.error.forEach(fn => fn());
  assert.equal(cover.src, '/original.gif');
  app.intersect([3], 1, false);
  assert.equal(cover.src, '/original.gif');
  cover.listeners.error.forEach(fn => fn());
  assert.equal(cover.src, '/preview-poster.webp');
});

test('leaving the viewport while the poster loads cancels the animation start', async () => {
  const app = setup(undefined, true, 3);
  app.intersect([3], 1);
  app.intersect([3], 1, false);
  app.images[3].finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(app.images[3].src, '/preview-poster.webp');
});

test('the decoded poster stays visible until the animation has decoded', async () => {
  const app = setup(undefined, true, 3);
  const animation = app.images[3];
  app.intersect([3], 1);
  animation.finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(animation.src, '/preview-cycle.webp');
  const posterBackground = 'url("/preview-poster.webp")';
  assert.equal(animation.style.backgroundImage, posterBackground);

  let finishDecode;
  animation.decode = () => new Promise(resolve => { finishDecode = resolve; });
  animation.finish();
  assert.equal(animation.style.backgroundImage, posterBackground);
  finishDecode();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(animation.style.backgroundImage, undefined);
});

test('video previews stream only when visible and play once before restoring the poster', () => {
  const handlers = {};
  const video = {
    dataset: { animationVideo: '/workflow.mp4' }, hiddenInDisclosure: true,
    plays: 0, pauses: 0, resets: 0,
    closest() { return this.hiddenInDisclosure ? {} : null; },
    hasAttribute(name) { return Boolean(this[name]); },
    removeAttribute(name) { delete this[name]; },
    addEventListener(name, handler) { handlers[name] = handler; },
    play() { this.plays++; return Promise.resolve(); },
    pause() { this.pauses++; },
    load() { this.resets++; }
  };
  const app = setup(undefined, true, -1, [video]);
  const intersect = isIntersecting => app.observers[1]([{ target: video, isIntersecting }]);
  intersect(true);
  assert.equal(video.src, undefined);
  video.hiddenInDisclosure = false;
  intersect(true);
  assert.equal(video.src, '/workflow.mp4');
  assert.equal(video.plays, 1);
  intersect(false);
  assert.equal(video.pauses, 2);
  intersect(true);
  assert.equal(video.plays, 2);
  handlers.ended();
  assert.equal(video.src, undefined);
  assert.equal(video.resets, 1);
  intersect(true);
  assert.equal(video.plays, 2, 'The preview stays on its poster after completion');
  assert.equal(setup(undefined, true, -1, [video], true).observers.length, 1);
  assert.equal(setup({ saveData: true }, true, -1, [video]).observers.length, 1);
});

test('collapsed images stay lazy and open panels can advance past them in the queue', () => {
  const app=setup(undefined,true);let open=false;
  app.images.slice(0,3).forEach(img=>{img.closest=()=>open?null:{};});
  app.intersect([0,1]);app.idle[0]();
  assert.ok(app.images.slice(0,3).every(img=>img.loading==='lazy'));
  assert.equal(app.images[3].loading,'eager');
  open=true;app.events.toggle({target:{open:true,matches:()=>true,querySelectorAll:()=>app.images.slice(0,3)}});
  assert.ok(app.images.slice(0,3).every(img=>img.loading==='eager'&&img.fetchPriority==='high'));
});

test('explicit figure navigation reveals the fold before preparing images; hover does not', () => {
  const app=setup();let open=false,calls=0;
  app.images.slice(3).forEach(img=>{img.closest=()=>open?null:{};});
  app.window.siteRevealFigure=()=>{open=true;calls++;};
  app.window.sitePrepareSection('#second',false);assert.equal(calls,0);
  assert.ok(app.images.slice(3).every(img=>img.loading==='lazy'));
  app.window.sitePrepareSection('#second',true);assert.equal(calls,1);
  assert.ok(app.images.slice(3).every(img=>img.loading==='eager'));
});
