const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

function setup(visit) {
  const location = new URL('https://example.com/cv/?view=full');
  const pushes = [], replacements = [], scrolls = [];
  const history = {
    state: { from: 'search' },
    pushState(_, title, hash) { pushes.push(hash); location.hash = hash; },
    replaceState(state, title, url) { replacements.push({ state, url }); }
  };
  function element(parent) {
    const events = {}, attrs = {}, classes = new Set();
    return {
      parent, classes,
      addEventListener(type, fn) { (events[type] ||= []).push(fn); },
      emit(type, event) { for (const fn of events[type] || []) fn(event); },
      getAttribute(name) { return attrs[name]; },
      setAttribute(name, value) { attrs[name] = value; },
      classList: { add: c => classes.add(c), remove: c => classes.delete(c) },
      contains(target) { return !!target && (target === this || this.contains(target.parent)); },
      focus() { this.focused = true; },
      closest() { return this.href ? this : null; }
    };
  }
  const nav = element(), toggle = element(nav), menu = element(nav);
  const contents = element(), panel = element(contents), contentsToggle = element(contents);
  const main = element(), section = element(), top = element(), document = element();
  const window = Object.assign(element(), {
    history, innerHeight: 700, scrollY: 600, scrollTo({ top }) { scrolls.push(top); },
    cancelAnimationFrame() {}, clearTimeout() {}
  });
  nav.querySelector = () => toggle;
  contents.querySelector = selector => selector === '.page-contents__toggle' ? contentsToggle : panel;
  panel.hidden = true;
  section.getBoundingClientRect = () => ({ top: 280 });
  document.getElementById = id => ({ 'site-nav': nav, 'site-nav-links': menu, main, contact: section })[id];
  document.querySelector = selector => ({
    '.page-contents': contents, '.back-to-top': top, '.masthead': { getBoundingClientRect: () => ({ height: 100 }) },
    'dialog[open]': document.dialog
  })[selector];
  const initialFrames = [];
  if (visit) {
    location.hash = 'contact';
    section.matches = selector => selector.includes('.cv-project__title');
    window.performance = { getEntriesByType: () => [{ type: visit }] };
    window.requestAnimationFrame = fn => initialFrames.push(fn);
  }
  vm.runInNewContext(read('assets/js/page-navigation.js'), { window, document, location, URL });
  // The existing Greedy Navigation button has just opened the overflow list.
  toggle.setAttribute('aria-expanded', 'true');
  toggle.classes.add('close');
  return { document, window, location, initialFrames, nav, menu, toggle, contentsToggle, panel, section, top, main, pushes, replacements, scrolls };
}

test('only a fresh project URL starts a cue, not reloads or restored hashes', () => {
  assert.equal(setup('navigate').initialFrames.length, 1);
  for (const type of ['reload', 'back_forward']) {
    const app = setup(type);
    app.window.emit('popstate');
    app.window.emit('hashchange');
    assert.equal(app.initialFrames.length, 0);
    assert.equal(app.location.hash, '#contact');
    assert.deepEqual(app.scrolls, []);
  }
});

test('jumps mark the section, project title, figure or group label without changing navigation', () => {
  const { window, document, location, section, main, scrolls, pushes } = setup();
  window.requestAnimationFrame = fn => fn();
  window.setTimeout = () => {};
  main.matches = () => false;
  const jump = () => {
    const link = { href: location.href + '#contact', hasAttribute: () => false };
    document.emit('click', { button: 0, target: { closest: () => link } });
  };
  for (const [selector, label] of [
    ['.home-page > h1'], ['.cv-page > h1'], ['.project-section__heading > :is(h1, h2)'],
    ['.research-card'], ['.project-list__item', '.project-list__title'],
    ['.main--home', '.home-page__title'], ['details.project-figures', ':scope > summary']
  ]) {
    section.matches = query => (', ' + query + ', ').includes(', ' + selector + ', ');
    section.querySelector = query => query === label ? main : null;
    jump();
    assert.equal(section.classes.has('project-arrival'), !label, selector);
    assert.equal(main.classes.has('project-arrival'), !!label, selector);
  }
  section.matches = () => false;
  jump();
  assert.equal(main.classes.has('project-arrival'), false);
  assert.equal(section.classes.has('project-arrival'), false);
  assert.deepEqual(scrolls, []);
  assert.deepEqual(pushes, []);
});

test('CV arrival waits for the visible project, ignores stale callbacks and clears on exit', () => {
  const { window, document, location, section, main, scrolls } = setup();
  const observers = [], timers = [];
  section.matches = main.matches = selector => selector.includes('.cv-project__title');
  window.requestAnimationFrame = fn => fn();
  window.setTimeout = fn => timers.push(fn);
  window.IntersectionObserver = class {
    constructor(fn) { this.notify = visible => fn([{ isIntersecting: visible }]); }
    observe(node) { this.node = node; observers.push(this); }
    disconnect() { this.closed = true; }
  };
  function jump(id) {
    location.hash = id;
    const link = { href: location.href, hasAttribute: () => false };
    document.emit('click', { button: 0, target: { closest: () => link } });
    return observers.at(-1);
  }
  const first = jump('contact');
  first.notify(false);
  assert.equal(timers.length, 0);
  const second = jump('main');
  assert.equal(first.closed, true);
  first.notify(true);
  assert.equal(section.classes.has('project-arrival'), false);
  second.notify(true);
  assert.equal(second.node, document.getElementById('main'));
  assert.equal(main.classes.has('project-arrival'), true);
  assert.equal(second.closed, true);
  timers[0]();
  assert.equal(main.classes.has('project-arrival'), false);
  jump('main').notify(true);
  assert.equal(main.classes.has('project-arrival'), true);
  window.emit('pagehide');
  assert.equal(main.classes.has('project-arrival'), false);
  assert.deepEqual(scrolls, []);
});

test('the nav icon and keyboard traversal leave overflow links available until Escape', () => {
  const { document, nav, menu, toggle } = setup();
  document.emit('click', { target: { parent: toggle }, button: 0 });
  document.emit('focusin', { target: { parent: nav } });
  document.emit('focusin', { target: { parent: menu } });
  document.dialog = true;
  document.emit('keydown', { key: 'Escape' });
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  document.dialog = false;
  document.emit('keydown', { key: 'Escape' });
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(toggle.classes.has('close'), false);
  assert.ok(menu.classes.has('hidden'));
  assert.ok(toggle.focused);
});

test('tapping outside or tabbing to another control dismisses overflow without stealing focus', () => {
  for (const type of ['click', 'focusin']) {
    const { document, menu, toggle, contentsToggle } = setup();
    document.emit(type, { target: contentsToggle, button: 0 });
    assert.ok(menu.classes.has('hidden'));
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.ok(!toggle.focused);
  }
});

test('repeat Contents jumps still scroll and focus, then Back to top clears only the fragment', () => {
  const app = setup();
  const link = { hash: '#contact', href: 'https://example.com/cv/?view=full#contact' };
  for (let i = 0; i < 2; i++) {
    app.contentsToggle.emit('click');
    app.panel.emit('click', { target: { closest: () => link }, preventDefault() {}, stopPropagation() {} });
    assert.equal(app.panel.hidden, true);
  }
  assert.ok(app.section.focused);
  assert.deepEqual(app.pushes, ['#contact']);
  assert.deepEqual(app.scrolls, [764, 764]);
  app.top.emit('click');
  assert.ok(app.main.focused);
  assert.equal(app.scrolls.at(-1), 0);
  assert.deepEqual(app.replacements, [{ state: { from: 'search' }, url: '/cv/?view=full' }]);
});
