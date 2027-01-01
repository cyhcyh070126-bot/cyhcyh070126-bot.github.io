const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

function setup(reduce = false, random = Math.random, researchMotionVisible = false) {
  const events = {};
  const callbacks = new Map();
  let id = 0;
  let draws = 0;
  let intersect;
  let segments = [];
  let positions = [];
  let radii = [];
  let rings = [];
  let pendingArc;
  let start;
  const drawing = {
    clearRect: () => { draws++; segments = []; positions = []; radii = []; rings = []; pendingArc = null; },
    beginPath: () => { pendingArc = null; },
    moveTo: (x, y) => { start = [x, y]; },
    lineTo: (x, y) => segments.push([start, [x, y]]),
    arc: (x, y, radius) => { pendingArc = { x, y, radius }; },
    fill: () => { if (pendingArc) { positions.push([pendingArc.x, pendingArc.y]); radii.push(pendingArc.radius); pendingArc = null; } },
    stroke: () => { if (pendingArc) { rings.push({ ...pendingArc, style: context.strokeStyle, lineWidth: context.lineWidth }); pendingArc = null; } }
  };
  const context = new Proxy({}, { get: (target, name) => drawing[name] || target[name] || (() => {}) });
  const host = { getBoundingClientRect: () => ({ width: 1000, top: 100, left: 120 }) };
  const canvas = { parentElement: host, style: {}, getContext: () => context, getBoundingClientRect: () => ({ top: 100, bottom: 900 }) };
  const media = { matches: reduce, addEventListener: (_, cb) => events.motion = cb };
  const document = {
    hidden: false,
    documentElement: { clientWidth: 1280 },
    querySelector: selector => selector === '.home-network' ? canvas : selector === '.masthead' ? { getBoundingClientRect: () => ({ height: 64 }) } : null,
    addEventListener: (name, cb) => events[name] = cb
  };
  const window = { matchMedia: () => media, devicePixelRatio: 3, innerHeight: 720, scrollY: 0, researchMotionVisible, addEventListener: (name, cb) => events[name] = cb };
  runInNewContext(readFileSync(join(__dirname, '../assets/js/home-network.js'), 'utf8'), {
    Math: Object.assign(Object.create(Math), { random }),
    document,
    window,
    ResizeObserver: class { constructor(cb) { events.layout = cb; } observe() {} },
    IntersectionObserver: class { constructor(cb) { intersect = cb; } observe() {} },
    requestAnimationFrame: cb => { callbacks.set(++id, cb); return id; },
    cancelAnimationFrame: n => callbacks.delete(n)
  });
  return { events, canvas, document, window, media, callbacks,
    visible: value => intersect([{ isIntersecting: value }]),
    draws: () => draws,
    positions: () => positions.map(p => [...p]),
    radii: () => [...radii],
    rings: () => rings.map(r => ({ ...r })),
    segments: () => segments.map(([a, b]) => [[...a], [...b]]),
    topology: () => {
      const key = p => p.join(',');
      const neighbors = new Map(positions.map(p => [key(p), []]));
      for (const [a, b] of segments) {
        neighbors.get(key(a)).push(key(b));
        neighbors.get(key(b)).push(key(a));
      }
      const visited = new Set();
      const sizes = [];
      for (const node of neighbors.keys()) {
        if (visited.has(node)) continue;
        const stack = [node];
        let size = 0;
        while (stack.length) {
          const current = stack.pop();
          if (visited.has(current)) continue;
          visited.add(current); size++;
          stack.push(...neighbors.get(current));
        }
        sizes.push(size);
      }
      return { largest: Math.max(...sizes), particles: positions.length,
        maxDegree: Math.max(...[...neighbors.values()].map(n => n.length)),
        links: segments.map(([a, b]) => `${positions.findIndex(p => key(p) === key(a))}:${positions.findIndex(p => key(p) === key(b))}`).join('|') };
    },
    frame: time => { const [key, cb] = callbacks.entries().next().value; callbacks.delete(key); cb(time); }
  };
}

test('background stops offscreen, in hidden tabs and for reduced motion', () => {
  const app = setup();
  assert.equal(app.callbacks.size, 0);
  app.visible(true);
  assert.equal(app.callbacks.size, 1);
  app.media.matches = true;
  app.events.motion();
  assert.equal(app.callbacks.size, 0);
  app.media.matches = false;
  app.events.motion();
  app.document.hidden = true;
  app.events.visibilitychange();
  assert.equal(app.callbacks.size, 0);
  app.document.hidden = false;
  app.events.visibilitychange();
  assert.equal(app.callbacks.size, 1);
  app.visible(false);
  assert.equal(app.callbacks.size, 0);
});

test('connections change freely without dense knots or additional animation loops', () => {
  const app = setup();
  app.visible(true);
  const arrangements = new Set();
  for (let frame = 1; frame <= 1800; frame++) {
    app.frame(frame * 40);
    if (frame % 150 === 0) {
      const topology = app.topology();
      arrangements.add(topology.links);
      assert.ok(topology.maxDegree <= 6);
      assert.equal(topology.particles, 75);
    }
    assert.equal(app.callbacks.size, 1);
  }
  assert.ok(arrangements.size > 6, 'Connections should keep changing');
});

test('independent page loads start with different particle positions', () => {
  assert.notDeepEqual(setup(true).positions(), setup(true).positions());
});

test('grazing edge contacts move visibly inward instead of lingering at the boundary', () => {
  // Start at the top edge with a horizontal heading and zero vertical speed.
  let randomCalls = 0;
  const app = setup(false, () => {
    if (randomCalls++ === 0) return 0.25;
    if (randomCalls === 2) return 0.5;
    return 0;
  });
  const initialY = app.positions()[0][1];
  app.visible(true);
  for (let frame = 1; frame <= 14; frame++) app.frame(frame * 40);
  const finalY = app.positions()[0][1];
  assert.ok(finalY - initialY > 8, `A grazing contact should rebound into the viewport within half a second (${initialY} to ${finalY})`);
  assert.ok(app.positions().every(([x, y]) => x >= 4 && x <= 1276 && y >= 4 && y <= 652));
});

test('small viewport height changes preserve particle arrangement', () => {
  const app = setup(true);
  const before = app.positions();
  app.window.innerHeight -= 1;
  app.events.resize();
  const after = app.positions();
  assert.equal(after.length, before.length);
  assert.ok(after.every(([x, y], i) => Math.hypot(x - before[i][0], y - before[i][1]) < 5),
    'Browser chrome resize must not restart the random arrangement');
  assert.equal(app.callbacks.size, 0);
});

test('perspective stays finite and provides near/far particle sizes', () => {
  const app = setup();
  app.visible(true);
  for (let frame = 1; frame <= 900; frame++) {
    app.frame(frame * 40);
    assert.ok(app.positions().every(p => p.every(Number.isFinite)));
    assert.ok(app.positions().every(([x, y]) => x >= 4 && x <= 1276 && y >= 4 && y <= 652),
      'Perspective-projected particles should bounce inside the visible edges');
    assert.ok(app.radii().every(r => r >= 0.9 && r <= 2));
  }
  assert.ok(Math.max(...app.radii()) - Math.min(...app.radii()) > 0.5);
});

test('phone, landscape and desktop resizing keep particles bounded with one loop', () => {
  const app = setup();
  app.visible(true);
  let time = 0;
  for (const [width, height] of [[305, 676], [375, 780], [829, 326], [1425, 836]]) {
    app.document.documentElement.clientWidth = width;
    app.window.innerHeight = height + 64;
    app.events.resize();
    for (let frame = 0; frame < 120; frame++) {
      app.frame(time += 40);
      assert.ok(app.positions().every(([x, y]) => x >= 4 && x <= width - 4 && y >= 4 && y <= height - 4));
      assert.equal(app.callbacks.size, 1);
    }
    assert.ok(app.topology().maxDegree <= 6);
  }
});

test('reduced motion starts static and drawing follows refresh callbacks with bounded pixel ratio', () => {
  const app = setup(true);
  app.visible(true);
  assert.equal(app.callbacks.size, 0);
  assert.equal(app.canvas.width, 1920);
  assert.equal(app.canvas.style.height, '656px');
  assert.equal(app.canvas.style.width, '1280px');
  assert.equal(app.canvas.style.top, '64px');
  app.media.matches = false;
  app.events.motion();
  app.frame(100);
  const count = app.draws();
  app.frame(116);
  assert.equal(app.draws(), count + 1);
  app.frame(140);
  assert.equal(app.draws(), count + 2);
  app.events.pagehide();
  assert.equal(app.callbacks.size, 0);
});

test('60, 120 and 144 Hz displays receive a drawing on every refresh without extra loops', () => {
  for (const rate of [60, 120, 144]) {
    const app = setup();
    app.visible(true);
    const before = app.draws();
    for (let i = 0; i < rate; i++) {
      app.frame(100 + i * 1000 / rate);
      assert.equal(app.callbacks.size, 1);
    }
    assert.equal(app.draws() - before, rate);
  }
});

test('non-video research motion keeps native cadence on healthy displays without changing the main loop', () => {
  for (const rate of [60, 120, 144]) {
    const app = setup(false, seededRandom(), true);
    app.visible(true);
    const before = app.draws();
    for (let i = 0; i < 2 * rate; i++) app.frame(i * 1000 / rate);
    assert.equal(app.draws() - before, 2 * rate, 'No cadence drift at ' + rate + ' Hz');
    app.events['research-motion-visibility']({ detail: false });
    for (let i = 0; i < rate; i++) app.frame(2000 + i * 1000 / rate);
    assert.equal(app.draws() - before, 3 * rate);
    app.events['research-motion-visibility']({ detail: true });
    const reset = app.draws();
    for (let i = 0; i < rate; i++) app.frame(3000 + i * 1000 / rate);
    assert.equal(app.draws() - reset, rate);
    assert.equal(app.callbacks.size, 1);
  }
});

test('video startup shares fast refreshes briefly and leaves ordinary 60 Hz screens alone', () => {
  for (const rate of [60, 120, 144]) {
    const app = setup(false, seededRandom());
    app.visible(true);
    const query = app.document.querySelector;
    app.document.querySelector = selector => selector === '.research-card__stream video' ? {} : query(selector);
    app.events['research-motion-visibility']({ detail: true });
    const start = app.draws();
    for (let i = 0; i < rate / 4; i++) app.frame(i * 1000 / rate);
    assert.equal(app.draws() - start, rate === 60 ? 15 : rate / 8);
    const before = app.draws();
    app.events.pointermove({pointerType: 'mouse', clientX: 350, clientY: 310});
    app.frame(250);
    assert.equal(app.draws(), before + 1);
    for (let i = rate / 4 + 1; i < rate / 2; i++) app.frame(i * 1000 / rate);
    const ready = app.draws();
    for (let i = rate / 2; i < rate; i++) app.frame(i * 1000 / rate);
    assert.equal(app.draws() - ready, rate / 2);
    assert.equal(app.callbacks.size, 1);
  }
});

test('document changes below the viewport leave a click in progress', () => {
  const app = setup(false, seededRandom());
  app.visible(true);
  app.frame(0);
  app.events.click(clickNearPoint(app).event);
  app.frame(16);
  const before = app.draws();
  const radius = app.rings()[0].radius;
  app.events.layout();
  assert.equal(app.draws(), before);
  app.frame(32);
  assert.ok(app.rings()[0].radius > radius);
});

test('media refreshes preserve elapsed motion and hidden tabs restart without catching up', () => {
  const limited = setup(false, seededRandom(), true);
  const native = setup(false, seededRandom());
  for (const app of [limited, native]) app.visible(true);
  for (let i = 0; i <= 120; i++) {
    const t = i * 1000 / 120;
    limited.frame(t);
    native.frame(t);
  }
  assert.deepEqual(limited.positions(), native.positions());
  limited.document.hidden = true;
  limited.events.visibilitychange();
  limited.events['research-motion-visibility']({ detail: false });
  assert.equal(limited.callbacks.size, 0);
  limited.document.hidden = false;
  limited.events.visibilitychange();
  limited.frame(60000);
  assert.deepEqual(limited.positions(), native.positions());
});

function loadMedia(app) {
  // Three missed refreshes in every ten callbacks, for half a second.
  for (let i = 0; i <= 40; i++) app.frame(i * 10 + Math.floor(i / 4) * 10);
}

test('late frames reduce decorative work temporarily, then full refresh resumes', () => {
  const app = setup(false, seededRandom(), true);
  app.visible(true);
  loadMedia(app);
  const before = app.draws();
  for (let i = 1; i <= 100; i++) app.frame(500 + i * 10);
  assert.equal(app.draws() - before, 50);
  for (let i = 101; i <= 200; i++) app.frame(500 + i * 10);
  const recovered = app.draws();
  for (let i = 201; i <= 300; i++) app.frame(500 + i * 10);
  assert.equal(app.draws() - recovered, 100);
});

function pointNearCenter(app) {
  return app.positions().reduce((a, b) => Math.hypot(a[0] - 640, a[1] - 328) < Math.hypot(b[0] - 640, b[1] - 328) ? a : b);
}

function linksTo(app, [x, y]) {
  return app.segments().filter(([, end]) => Math.abs(end[0] - x) < 1e-9 && Math.abs(end[1] - y) < 1e-9);
}

test('media mode responds to new cursor coordinates and clicks on the next refresh, then resumes saving draws', () => {
  const app = setup(false, seededRandom(), true);
  app.visible(true);
  loadMedia(app);
  app.frame(510);
  const before = app.draws();
  const [x, y] = pointNearCenter(app);
  const event = { pointerType: 'mouse', clientX: x, clientY: y + 64 };
  app.events.pointermove(event);
  app.frame(518);
  const distance = ([px, py]) => Math.hypot(px - x, py - y);
  const expected = app.positions().filter(point => distance(point) < 225)
    .sort((a, b) => distance(a) - distance(b)).slice(0, 6);
  assert.equal(app.draws(), before + 1);
  assert.deepEqual(linksTo(app, [x, y]).map(([pt]) => pt), expected);
  app.events.pointermove(event);
  app.frame(526);
  assert.equal(app.draws(), before + 1, 'Stationary cursor must not disable the budget');
  app.events.click({ ...event, button: 0 });
  app.frame(534);
  assert.equal(app.rings().length, 1);
  const {radius} = app.rings()[0];
  app.frame(542);
  assert.ok(app.rings()[0].radius > radius);
  for (let t = 550; t <= 950; t += 8) app.frame(t);
  assert.equal(app.rings().length, 0);
  const after = app.draws();
  for (let i = 1; i <= 120; i++) app.frame(950 + i * 1000 / 120);
  assert.equal(app.draws() - after, 60);
  assert.equal(app.callbacks.size, 1);
});

test('mouse links follow the current cursor below the masthead with one animation loop', () => {
  const app = setup();
  app.visible(true);
  const first = pointNearCenter(app).map(n => n + 10);
  app.events.pointermove({ pointerType: 'mouse', clientX: first[0], clientY: first[1] + 64 });
  app.frame(40);
  assert.ok(linksTo(app, first).length > 0);
  assert.ok(linksTo(app, first).length <= 6);
  const second = [first[0] + 45, first[1] + 25];
  app.events.pointermove({ pointerType: 'mouse', clientX: second[0], clientY: second[1] + 64 });
  app.frame(80);
  assert.ok(linksTo(app, second).length > 0);
  assert.equal(linksTo(app, first).length, 0);
  assert.equal(app.callbacks.size, 1);
  app.events.pointermove({ pointerType: 'mouse', clientX: second[0], clientY: 30 });
  app.frame(120);
  assert.equal(linksTo(app, second).length, 0);
});

test('cursor links clear on exit, blur, cancellation, resize, hidden tabs and reduced motion', () => {
  for (const clear of [
    app => app.events.pointerout({ relatedTarget: null }),
    app => app.events.blur(),
    app => app.events.pointercancel(),
    app => app.events.resize(),
    app => { app.document.hidden = true; app.events.visibilitychange(); },
    app => { app.media.matches = true; app.events.motion(); },
    app => app.events.pagehide()
  ]) {
    const app = setup();
    app.visible(true);
    const target = pointNearCenter(app).map(n => n + 10);
    app.events.pointermove({ pointerType: 'mouse', clientX: target[0], clientY: target[1] + 64 });
    app.frame(40);
    assert.ok(linksTo(app, target).length > 0);
    app.events.pointerout({ relatedTarget: {} });
    app.frame(80);
    assert.ok(linksTo(app, target).length > 0, 'Crossing page elements must keep the mouse connections');
    clear(app);
    assert.equal(linksTo(app, target).length, 0);
    if (app.callbacks.size) assert.equal(app.callbacks.size, 1);
    app.events.pageshow();
    if (app.callbacks.size) app.frame(120);
    assert.equal(linksTo(app, target).length, 0, 'Returning to a page must not restore a stale cursor');
  }
});

test('touch and pen input do not create or retain mouse connections', () => {
  const app = setup();
  app.visible(true);
  const target = pointNearCenter(app).map(n => n + 10);
  let time = 0;
  for (const pointerType of ['touch', 'pen']) {
    app.events.pointermove({ pointerType: 'mouse', clientX: target[0], clientY: target[1] + 64 });
    app.frame(time += 40);
    assert.ok(linksTo(app, target).length > 0);
    app.events.pointermove({ pointerType, clientX: target[0], clientY: target[1] + 64 });
    app.frame(time += 40);
    assert.equal(linksTo(app, target).length, 0);
  }
});

function seededRandom() {
  let value = 12345;
  return () => { value = (Math.imul(value, 1664525) + 1013904223) >>> 0; return value / 4294967296; };
}

function clickNearPoint(app) {
  const chosen = pointNearCenter(app);
  return { pointIndex: app.positions().findIndex(p => p[0] === chosen[0] && p[1] === chosen[1]),
    event: { pointerType: 'mouse', button: 0, clientX: chosen[0] - 30, clientY: chosen[1] + 64 } };
}

test('a fuller opening scales from 40 to 135 particles without changing dot radii', () => {
  const app = setup(true, seededRandom());
  for (const [width, height, expected] of [[1280, 656, 75], [390, 700, 40], [1920, 1000, 135]]) {
    app.document.documentElement.clientWidth = width;
    app.window.innerHeight = height + 64;
    app.events.resize();
    assert.equal(app.positions().length, expected);
    assert(app.radii().every(r => r >= 0.9 && r <= 2));
  }
});

test('near dots visibly travel faster than middle and distant dots', () => {
  const app = setup(false, seededRandom());
  app.visible(true);
  app.frame(0);
  const distance = app.positions().map(() => 0);
  for (let i = 1; i <= 120; i++) {
    const before = app.positions();
    app.frame(i * 1000 / 60);
    app.positions().forEach(([x, y], j) => {
      distance[j] += Math.hypot(x - before[j][0], y - before[j][1]);
    });
  }
  const sizes = app.radii();
  function median(lo, hi) {
    const group = distance.filter((_, i) => sizes[i] >= lo && sizes[i] < hi).sort((a,b) => a-b);
    return group[Math.floor(group.length / 2)];
  }
  const middle = median(1.2, 1.7);
  assert.ok(middle > 1.25 * median(0, 1.2));
  assert.ok(median(1.7, 3) > 1.25 * middle);
});

test('natural drift keeps the viewport covered beyond the initial scatter', () => {
  const app = setup(false, seededRandom());
  app.visible(true);
  let covered = 0, samples = 0;
  // Sample a regular grid each second, including the edges of the viewport.
  for (let frame = 0; frame <= 600; frame++) {
    app.frame(frame * 1000 / 30);
    if (frame % 30) continue;
    const points = app.positions();
    for (let x = 0; x <= 1280; x += 64) {
      for (let y = 0; y <= 656; y += 41) {
        samples++;
        if (points.some(([u,v]) => (x-u)**2 + (y-v)**2 <= 125**2)) covered++;
      }
    }
  }
  assert.ok(covered / samples > 0.95);
});

test('opening dots use screen-space gaps and repeated clicks do not crowd the centre or edges', () => {
  const app = setup(false, seededRandom());
  const gaps = () => app.positions().map(([x,y],i,points) => {
    const distances = points.map(([u,v],j) => i === j ? Infinity : Math.hypot(u-x,v-y));
    return {nearest:Math.min(...distances), close:distances.filter(d=>d<25).length};
  });
  assert.ok(gaps().every(p=>p.nearest>50));
  app.visible(true);
  for (let frame=0;frame<240;frame++) {
    if (frame%20===0) app.events.click({button:0,pointerType:'mouse',
      clientX:frame<120?640:35,clientY:frame<120?392:98});
    app.frame(frame*1000/30);
    if (frame%5===0) assert.ok(gaps().every(p=>p.close<2));
  }
});

test('releasing a text selection does not send a ripple through the background', () => {
  const app = setup(false, seededRandom());
  app.visible(true);
  app.frame(0);
  app.window.getSelection = () => ({isCollapsed:false});
  app.events.click(clickNearPoint(app).event);
  app.frame(50);
  assert.equal(app.rings().length,0);
});

test('pointer parallax separates near and far dots gently without pulling the whole field to the mouse', () => {
  const a = setup(false, seededRandom()), b = setup(false, seededRandom());
  for (const app of [a,b]) { app.visible(true); app.frame(0); }
  a.events.pointermove({pointerType:'mouse', clientX:1240, clientY:392});
  assert.deepEqual(a.positions(), b.positions());
  for (let frame=1;frame<=12;frame++) {
    a.frame(frame*1000/60);
    b.frame(frame*1000/60);
  }
  const baseline = b.positions(), radius = b.radii();
  const shifts = a.positions().map(([x],i)=>x-baseline[i][0]);
  assert.ok(shifts.every(x=>Math.abs(x)<12));
  const mean = accepts => {
    const central = shifts.filter((_,i)=>Math.abs(baseline[i][0]-640)<280 && accepts(radius[i]));
    return central.reduce((sum,x)=>sum+x,0)/central.length;
  };
  assert.ok(mean(r=>r>1.7)>1);
  assert.ok(mean(r=>r<1.2)<-1);
});

test('primary mouse click pushes nearby points outward without teleporting, resizing or starting another loop', () => {
  const baseline = setup(false, seededRandom()), burst = setup(false, seededRandom());
  baseline.visible(true); burst.visible(true);
  baseline.frame(100); burst.frame(100);
  const before = burst.positions(), { pointIndex, event } = clickNearPoint(burst);
  baseline.frame(200);
  const dx = baseline.positions()[pointIndex][0] - before[pointIndex][0];
  const dy = baseline.positions()[pointIndex][1] - before[pointIndex][1];
  const length = Math.hypot(dx, dy);
  event.clientX = before[pointIndex][0] + 30 * dx / length;
  event.clientY = before[pointIndex][1] + 64 + 30 * dy / length;
  burst.events.click(event);
  assert.deepEqual(burst.positions(), before, 'An impulse must not teleport positions in the input handler');
  assert.equal(burst.callbacks.size, 1);
  burst.frame(200);
  const shift = burst.positions()[pointIndex].map((n, i) => n - baseline.positions()[pointIndex][i]);
  assert((-shift[0] * dx - shift[1] * dy) / length > 12, 'The first 100 ms of the impulse should exceed the cruising cap');
  assert.equal(burst.positions().length, baseline.positions().length);
  const far = before.findIndex(p => Math.hypot(p[0] - event.clientX, p[1] + 64 - event.clientY) > 240);
  assert.deepEqual(burst.positions()[far], baseline.positions()[far], 'Distant points should be unaffected by the initial impulse');
});

test('a click coasts before easing back to drift at 30, 60, 120 and 144 Hz', () => {
  const paths = [];
  for (const hz of [30, 60, 120, 144]) {
    const baseline = setup(false, seededRandom()), burst = setup(false, seededRandom());
    for (const app of [baseline, burst]) { app.visible(true); app.frame(0); }
    const { pointIndex, event } = clickNearPoint(burst);
    burst.events.click(event);
    const shifts = [];
    for (let frame = 1; frame <= hz; frame++) {
      const time = frame * 1000 / hz;
      baseline.frame(time);
      burst.frame(time);
      if (frame % (hz / 6) === 0) {
        shifts.push(burst.positions()[pointIndex][0] - baseline.positions()[pointIndex][0]);
      }
    }
    // Compare equal time windows against the same dot's undisturbed path.
    const steps = shifts.map((x, i) => x - (shifts[i - 1] || 0));
    assert.ok(steps[1] > 0.65 * steps[0], 'Avoid braking as soon as the dot takes off');
    assert.ok(steps[1] > steps[2] && steps[2] > steps[3] && steps[3] > steps[4]);
    assert.ok(Math.abs(steps[5]) < 0.15 * steps[0]);
    paths.push(shifts);
  }
  for (const path of paths) assert.ok(path.every((x, i) => Math.abs(x - paths[0][i]) < 1));
});

test('rapid repeated clicks remain bounded and near-edge points rebound inside the canvas', () => {
  const baseline = setup(false, seededRandom()), burst = setup(false, seededRandom());
  baseline.visible(true); burst.visible(true); baseline.frame(100); burst.frame(100);
  const { event } = clickNearPoint(burst);
  for (let i = 0; i < 100; i++) burst.events.click(event);
  baseline.frame(200); burst.frame(200);
  const maxExtra = Math.max(...burst.positions().map((p, i) => Math.hypot(p[0] - baseline.positions()[i][0], p[1] - baseline.positions()[i][1])));
  assert(maxExtra < 35, `Repeated impulses must be capped (${maxExtra})`);
  for (let i = 0; i < 240; i++) {
    if (i % 20 === 0) burst.events.click({ ...event, clientX: 10, clientY: 74 });
    burst.frame(220 + i * 1000 / 120);
    assert(burst.positions().every(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && x >= 4 && x <= 1276 && y >= 4 && y <= 652));
    assert.equal(burst.callbacks.size, 1);
  }
});

test('interactive controls, prevented/right clicks, touch, pen and positions outside the canvas do not create a burst', () => {
  for (const change of [
    { target: { closest: () => ({}) } }, { button: 2 }, { pointerType: 'touch' },
    { pointerType: 'pen' }, { sourceCapabilities: { firesTouchEvents: true } },
    { defaultPrevented: true }, { clientY: 30 }, { clientX: 2000 }
  ]) {
    const baseline = setup(false, seededRandom()), other = setup(false, seededRandom());
    baseline.visible(true); other.visible(true); baseline.frame(100); other.frame(100);
    other.events.click({ ...clickNearPoint(other).event, ...change });
    baseline.frame(200); other.frame(200);
    assert.deepEqual(other.positions(), baseline.positions());
    assert.equal(other.rings().length, 0);
  }
});

test('clicks remain disabled offscreen, in hidden tabs and during reduced motion', () => {
  for (const stop of [app => { app.document.hidden = true; app.events.visibilitychange(); },
    app => { app.media.matches = true; app.events.motion(); }, app => app.visible(false)]) {
    const a = setup(false, seededRandom()), b = setup(false, seededRandom());
    a.visible(true); b.visible(true); a.frame(100); b.frame(100);
    stop(a); stop(b);
    a.events.click(clickNearPoint(a).event);
    assert.equal(a.callbacks.size, 0);
    for (const app of [a, b]) { app.document.hidden = false; app.media.matches = false; app.events.motion(); app.visible(true); app.frame(200); app.frame(220); }
    assert.deepEqual(a.positions(), b.positions(), 'Returning must not replay an ignored click');
  }
});

test('clicking exactly on a point avoids division by zero', () => {
  const baseline = setup(false, seededRandom()), other = setup(false, seededRandom());
  baseline.visible(true); other.visible(true); baseline.frame(100); other.frame(100);
  const index = clickNearPoint(other).pointIndex, [x, y] = other.positions()[index];
  other.events.click({ pointerType: 'mouse', button: 0, clientX: x, clientY: y + 64 });
  baseline.frame(200); other.frame(200);
  assert.deepEqual(other.positions()[index], baseline.positions()[index]);
  assert(other.positions().every(p => p.every(Number.isFinite)));
});

test('a click draws an expanding fading circle at the correct canvas position without changing point count', () => {
  const app = setup(false, seededRandom()); app.visible(true); app.frame(100);
  const count = app.positions().length, { event } = clickNearPoint(app);
  app.events.click(event); app.frame(200);
  const first = app.rings()[0];
  assert.equal(app.rings().length, 1);
  assert.equal(first.x, event.clientX);
  assert(Math.abs(first.y - (event.clientY - 64)) < 1e-9);
  assert(Math.abs(first.radius - 35.1) < 1e-9);
  assert.equal(first.lineWidth, 1.5);
  assert.equal(app.positions().length, count, 'A stroked circle must not count as another particle');
  app.frame(300);
  const second = app.rings()[0];
  assert(second.radius > first.radius);
  const alpha = ring => parseFloat(ring.style.split(',').at(-1));
  assert(alpha(second) < alpha(first));
  app.frame(400); app.frame(500);
  assert.equal(app.rings().length, 0);
  assert(app.radii().every(radius => radius >= 0.9 && radius <= 2));
});

test('circle expansion and lifetime use elapsed seconds at 60, 120 and 144 Hz', () => {
  for (const rate of [60, 120, 144]) {
    const app = setup(false, seededRandom()); app.visible(true); app.frame(100);
    app.events.click(clickNearPoint(app).event);
    for (let i = 1; i <= rate / 2; i++) {
      app.frame(100 + i * 1000 / rate);
      if (i === rate / 4) {
        assert.equal(app.rings().length, 1);
        assert(Math.abs(app.rings()[0].radius - 87.75) < 1e-7);
      }
      assert.equal(app.callbacks.size, 1);
    }
    assert.equal(app.rings().length, 0);
  }
});

test('circles clear on pause, page exit and resize instead of lingering or replaying', () => {
  for (const stop of [app => { app.document.hidden = true; app.events.visibilitychange(); },
    app => { app.media.matches = true; app.events.motion(); }, app => app.visible(false),
    app => app.events.pagehide(), app => app.events.resize()]) {
    const app = setup(false, seededRandom()); app.visible(true); app.frame(100);
    app.events.click(clickNearPoint(app).event); app.frame(200);
    assert.equal(app.rings().length, 1);
    stop(app);
    assert.equal(app.rings().length, 0);
    assert(app.callbacks.size <= 1);
  }
});
