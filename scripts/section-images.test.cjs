const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const script = fs.readFileSync(path.join(__dirname, '../assets/js/section-images.js'), 'utf8');
function setup(connection, observe = false, animationIndex = -1, videos = [], reducedMotion = false, projectCover = false) {
  const idle = [], events = {}, windowEvents = {}, decoded = [], cleared = [];
  const requests = [], hosts = [], hints = [];
  function makeImage(index, attrs = {}) {
    const attributes = new Map(Object.entries(attrs));
    const dataset = {};
    for (const [name, value] of attributes) {
      if (name.startsWith('data-')) dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
    }
    return {
      index, dataset, loading: 'lazy', complete: false, naturalWidth: 0, listeners: {},
      get attributes() { return Array.from(attributes, ([name, value]) => ({name, value})); },
      get src() { return attributes.get('src') || ''; },
      set src(value) { attributes.set('src', value); requests.push({img: this, src: value}); },
      getAttribute(name) { return attributes.get(name) || null; },
      setAttribute(name, value) { attributes.set(name, value); },
      removeAttribute(name) { attributes.delete(name); },
      style: {
        removeProperty(name) {
          if (name === 'background-image') delete this.backgroundImage;
          cleared.push(index);
        }
      },
      closest(selector) {
        if (selector === '.project-list__preview') return projectCover ? this.parentElement : null;
        return this.parentElement?.closest(selector) || null;
      },
      replaceWith(other) {
        const host = this.parentElement;
        assert.equal(host.child, this);
        host.child = other;
        other.parentElement = host;
        this.parentElement = null;
      },
      decode() { decoded.push(index); return Promise.resolve(); },
      addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); },
      finish() {
        this.complete = true;
        this.naturalWidth = 100;
        this.onload?.();
        (this.listeners.load || []).forEach(fn => fn());
      }
    };
  }
  const images = Array.from({length: 6}, (_, index) => {
    const host = {
      closed: false, top: 900,
      getBoundingClientRect() { return {top: this.top, bottom: this.top + 200}; },
      closest(selector) {
        return this.closed && selector === 'details.project-figures:not([open])' ? this : null;
      }
    };
    const img = [animationIndex].flat().includes(index) ? makeImage(index, {
      src: '/preview-poster.webp', 'data-animation-src': '/preview-cycle.webp',
      'data-animation-fallback': '/original.gif', alt: 'Workflow', width: '1280', height: '720',
      srcset: '/poster-640.webp 640w', sizes: '50vw', loading: 'lazy', fetchpriority: 'low'
    }) : makeImage(index, {src: '/image-' + index + '.webp'});
    img.parentElement = host;
    host.child = img;
    hosts.push(host);
    return img;
  });
  const targets = [0, 3].map(index => ({
    index, closest() { return this; }, contains() { return false; },
    compareDocumentPosition(img) { return img.index >= index ? 4 : 2; }
  }));
  const window = {
    innerHeight: 800, requestIdleCallback: fn => idle.push(fn),
    addEventListener: (name, fn) => { windowEvents[name] = fn; },
    matchMedia: () => ({ matches: reducedMotion })
  };
  const observers = [], observerOptions = [];
  if (observe) window.IntersectionObserver = class {
    constructor(fn, options) { observers.push(fn); observerOptions.push(options); }
    observe() {}
    unobserve() {}
  };
  const document = {
    visibilityState: 'visible',
    head: { appendChild(link) { hints.push(link); } },
    createElement(name) {
      if (name === 'link') return {remove() { this.removed = true; }};
      assert.equal(name, 'img');
      return makeImage('motion');
    },
    querySelectorAll: selector => selector.includes('img') ? images : selector.startsWith('video') ? videos : targets,
    getElementById: id => id === 'second' ? targets[1] : null,
    addEventListener: (name, fn) => { events[name] = fn; }
  };
  const pathname = projectCover ? '/projects/' : '/cv/';
  vm.runInNewContext(script, {
    URL, Promise, WeakMap, navigator: { connection }, window, document,
    location: { href: 'https://example.com' + pathname, origin: 'https://example.com', pathname }
  });
  return { window, images, hosts, requests, hints, idle, events, decoded, cleared, observers, observerOptions,
    scroll() { windowEvents.scroll(); },
    setVisibility(state) { document.visibilityState = state; events.visibilitychange(); },
    intersect: (indexes, observer = 0, isIntersecting = true) =>
      observers[observer](indexes.map(i => ({target: observer === 0 ? images[i] : hosts[i], isIntersecting}))) };
}
test('no idle task fetches distant figures after the visible image decodes', async () => {
  const app = setup(undefined, true);
  assert.equal(app.idle.length, 0);
  app.intersect([0]);
  app.images[0].finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(app.decoded.includes(0) && app.cleared.includes(0));
  assert.ok(app.images.slice(1).every(img => img.loading === 'lazy'));
});

test('section navigation gives only the first target poster immediate priority', () => {
  const app = setup(undefined, true);
  app.window.sitePrepareSection('#second', false);
  assert.equal(app.images[3].fetchPriority, 'low');
  app.window.sitePrepareSection('#second', true);
  assert.equal(app.images[3].fetchPriority, 'high');
  app.window.sitePrepareSection('#second', false);
  assert.equal(app.images[3].fetchPriority, 'high');
  assert.ok(app.images.filter(img => img.index !== 3).every(img => img.loading === 'lazy'));
});

test('data saver skips speculative section jumps; explicit navigation and visible animations still work', () => {
  for (const connection of [{saveData: true}, {effectiveType: '2g'}]) {
    const app = setup(connection, true, 3);
    app.window.sitePrepareSection('#second', false);
    assert.ok(app.images.every(img => img.loading === 'lazy'));
    app.window.sitePrepareSection('#second', true);
    assert.equal(app.images[3].loading, 'eager');
    assert.equal(app.requests.length, 0);
    app.intersect([3], 1);
    assert.equal(app.hosts[3].child.src, '/preview-cycle.webp');
  }
});

test('external, other-page and malformed anchors leave this gallery untouched', () => {
  const app = setup();
  for (const href of ['https://elsewhere.com/cv/#second', '/projects/#second', '#%invalid', '#missing']) {
    app.window.sitePrepareSection(href, true);
  }
  assert.ok(app.images.every(img => img.loading === 'lazy'));
});

test('a visible preview streams on a fresh image with the correct first source and poster background', () => {
  const app = setup(undefined, true, 3);
  const poster = app.images[3];
  poster.currentSrc = '/poster-640.webp';
  app.intersect([3]);
  assert.equal(app.requests.length, 0);
  assert.equal(poster.loading, 'eager');
  app.intersect([3], 1);
  const motion = app.hosts[3].child;
  assert.notEqual(motion, poster);
  assert.equal(poster.complete, false, 'Animation starts while the poster is still loading');
  assert.deepEqual(app.requests, [{img: motion, src: '/preview-cycle.webp'}]);
  assert.equal(motion.dataset.animationPoster, '/preview-poster.webp');
  assert.equal(motion.fetchPriority, 'high');
  assert.equal(motion.getAttribute('alt'), 'Workflow');
  assert.equal(motion.getAttribute('width'), '1280');
  assert.equal(motion.getAttribute('height'), '720');
  assert.equal(motion.getAttribute('srcset'), null);
  assert.equal(motion.getAttribute('sizes'), null);
  assert.equal(motion.style.backgroundImage, 'url("/poster-640.webp")');
  motion.finish();
  assert.equal(motion.style.backgroundImage, undefined);
});

test('leaving the viewport restores the CV poster and detaches the pending request', () => {
  const app = setup(undefined, true, 3);
  app.intersect([3], 1);
  const pending = app.hosts[3].child;
  app.intersect([3], 1, false);
  assert.equal(app.hosts[3].child, app.images[3]);
  assert.equal(pending.getAttribute('src'), null);
  assert.equal(pending.onload, null);
  assert.equal(pending.onerror, null);
  app.intersect([3], 1);
  assert.notEqual(app.hosts[3].child, pending);
  assert.equal(app.hosts[3].child.src, '/preview-cycle.webp');
});

test('scrolling lets the closest upcoming animation preload once at low priority', () => {
  const app = setup(undefined, true, [2, 3]);
  app.hosts[2].top = 1060;
  app.hosts[3].top = 920;
  app.intersect([2, 3], 2);
  assert.equal(app.hints.length, 0, 'No speculative animation competes with the initial page');
  app.scroll();
  assert.equal(app.hints.length, 1);
  const [hint] = app.hints;
  assert.equal(hint.rel, 'preload');
  assert.equal(hint.as, 'image');
  assert.equal(hint.fetchPriority, 'low');
  assert.equal(hint.href, '/preview-cycle.webp');
  assert.equal(app.hosts[3].child, app.images[3]);
  assert.equal(app.requests.length, 0);

  app.intersect([3], 1);
  app.hosts[3].top = 700;
  assert.equal(app.hosts[3].child.src, hint.href);
  hint.onload();
  app.intersect([2], 2);
  assert.equal(app.hints.length, 1, 'The visible animation gets the bandwidth first');
  assert.equal(hint.removed, true);
  app.hosts[3].child.finish();
  assert.equal(app.hints.length, 2);
});

test('a visible animation gets priority even if the preload observer runs first', () => {
  const app = setup(undefined, true, [2, 3]);
  app.hosts[2].top = 760;
  app.scroll();
  app.intersect([2, 3], 2);
  assert.equal(app.hints.length, 0);
  app.intersect([2], 1);
  assert.equal(app.hints.length, 0);
  app.hosts[2].child.finish();
  assert.equal(app.hints.length, 1);
});

test('preloading skips closed and hidden galleries as well as data saver', () => {
  for (const connection of [{saveData: true}, {effectiveType: '2g'}, undefined]) {
    const app = setup(connection, true, 3);
    if (!connection) app.hosts[3].closed = true;
    app.scroll();
    app.intersect([3], 2);
    assert.equal(app.hints.length, 0);
  }
  const hidden = setup(undefined, true, 3);
  hidden.setVisibility('hidden');
  hidden.scroll();
  hidden.intersect([3], 2);
  assert.equal(hidden.hints.length, 0);
});

test('the CV tab and disclosure must both be visible for the animation to run', () => {
  const app = setup(undefined, true, 3);
  const host = app.hosts[3];
  function toggle(open) {
    host.closed = !open;
    app.events.toggle({target: {open, matches: () => true, querySelectorAll: () => [host.child]}});
  }
  toggle(false);
  app.intersect([3]);
  app.intersect([3], 1);
  assert.equal(app.requests.length, 0);
  assert.equal(app.images[3].loading, 'lazy');
  toggle(true);
  assert.equal(host.child.src, '/preview-cycle.webp');
  app.setVisibility('hidden');
  assert.equal(host.child, app.images[3]);
  app.setVisibility('visible');
  assert.equal(host.child.src, '/preview-cycle.webp');
  toggle(false);
  assert.equal(host.child, app.images[3]);
});

test('Projects retains the same animation element through visibility and scroll changes', () => {
  const app = setup(undefined, true, 3, [], false, true);
  app.intersect([3], 1);
  const cover = app.hosts[3].child;
  app.intersect([3], 1, false);
  assert.equal(cover.fetchPriority, 'low');
  app.setVisibility('hidden');
  app.setVisibility('visible');
  app.intersect([3], 1);
  assert.equal(app.hosts[3].child, cover);
  assert.equal(cover.fetchPriority, 'high');
  assert.equal(app.requests.length, 1);
});

test('failed motion falls back once, then restores its poster without a retry loop', () => {
  const app = setup(undefined, true, 3);
  app.intersect([3], 1);
  const motion = app.hosts[3].child;
  motion.onerror();
  assert.equal(motion.src, '/original.gif');
  assert.equal(motion.style.backgroundImage, 'url("/preview-poster.webp")');
  motion.onerror();
  assert.equal(app.hosts[3].child, app.images[3]);
  app.intersect([3], 1, false);
  app.intersect([3], 1);
  assert.equal(app.hosts[3].child, app.images[3]);
  assert.deepEqual(app.requests.map(x => x.src), ['/preview-cycle.webp', '/original.gif']);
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

test('opening a figure gallery only prioritizes posters actually in the viewport', () => {
  const app=setup(undefined,true);
  assert.equal(app.observerOptions[0]?.rootMargin, undefined);
  app.hosts.slice(0,3).forEach(host => { host.closed = true; });
  app.intersect([0,1,3]);
  assert.ok(app.images.slice(0,3).every(img => img.loading === 'lazy'));
  assert.equal(app.images[3].loading,'eager');
  assert.equal(app.images[4].loading,'lazy');
  app.hosts.slice(0,3).forEach(host => { host.closed = false; });
  app.events.toggle({target:{open:true,matches:()=>true,querySelectorAll:()=>app.images.slice(0,3)}});
  assert.ok(app.images.slice(0,3).every(img => img.loading === 'lazy'));
  app.intersect([0,1]);
  assert.ok(app.images.slice(0,2).every(img => img.loading === 'eager' && img.fetchPriority === 'high'));
  assert.equal(app.images[2].loading, 'lazy');
});

test('explicit figure navigation reveals the fold before preparing images; hover does not', () => {
  const app=setup();let open=false,calls=0;
  app.images.slice(3).forEach(img=>{img.closest=()=>open?null:{};});
  app.window.siteRevealFigure=()=>{open=true;calls++;};
  app.window.sitePrepareSection('#second',false);assert.equal(calls,0);
  assert.ok(app.images.slice(3).every(img=>img.loading==='lazy'));
  app.window.sitePrepareSection('#second',true);assert.equal(calls,1);
  assert.equal(app.images[3].loading, 'eager');
  assert.ok(app.images.slice(4).every(img=>img.loading==='lazy'));
});
