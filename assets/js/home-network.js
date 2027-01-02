/* A quiet, site-wide background with nearby mouse connections. No dependencies. */
(() => {
  const canvas = document.querySelector('.home-network');
  const masthead = document.querySelector('.masthead');
  if (!canvas || !masthead) return;
  const context = canvas.getContext('2d');
  if (!context) return;
  const host = canvas.parentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reducedMotion.matches;
  let visible = false;
  let frame = 0;
  let previous = null;
  let lastTick = null, windowStart = 0, ticks = 0, late = 0;
  let cadence = Infinity, saveUntil = 0, previewStart = null, skip = false;
  function resetBudget() {
    lastTick = null;
    cadence = Infinity;
    ticks = late = 0;
    saveUntil = 0;
    previewStart = null;
    skip = false;
  }
  let motionVisible = Boolean(window.researchMotionVisible);
  let width = 0;
  let height = 0;
  let canvasTop = 0;
  let elapsed = 0;
  let points = [];
  const ripples = [];
  const pointer = { x: 0, y: 0, active: false, changed: false };
  let tiltX = 0, tiltY = 0;
  const nearest = new Uint8Array(6);
  const nearestSquared = new Float64Array(nearest.length);
  // No fixed seed or repeating choreography: every load is a fresh arrangement.
  const random = Math.random;
  const cameraPhase = random() * Math.PI * 2;
  const maxPoints = 135;
  // One distant, two middle and one foreground point per quartet.
  // Speeds are in CSS px/s before perspective and collision response.
  const bands = [
    { z: -0.74, span: 0.26, speed: 25, spread: 7 },
    { z: -0.23, span: 0.25, speed: 52.5, spread: 12.5 },
    { z: 0.23, span: 0.25, speed: 52.5, spread: 12.5 },
    { z: 0.74, span: 0.26, speed: 85, spread: 15 }
  ];
  const kickLimit = 300;
  const kickDecay = 4.2;
  // One byte per pair holds a connection's fade level (0 = disconnected).
  const edges = new Uint8Array(maxPoints * maxPoints);
  // Reuse the per-frame working data so high refresh rates create less garbage.
  const forces = Array.from({ length: maxPoints }, () => ({ x: 0, y: 0 }));
  const degree = new Uint8Array(maxPoints);
  const candidates = [];
  const candidatePool = [];
  // Both neighbour searches can stop once the horizontal gap exceeds their
  // radius. The order changes little between frames, even on a fast display.
  const byX = new Uint8Array(maxPoints);
  function orderByX() {
    for (let k = 1; k < points.length; k++) {
      const index = byX[k];
      const x = points[index].px;
      let j = k;
      while (j > 0 && points[byX[j - 1]].px > x) {
        byX[j] = byX[j - 1];
        j--;
      }
      byX[j] = index;
    }
  }
  function populate() {
    const count = Math.min(maxPoints, Math.max(40, Math.round(width * height / 11200)));
    // Retain existing particles on resize (including mobile browser chrome).
    // Only add or remove the number needed for the new visible area.
    points.length = Math.min(points.length, count);
    // Seed in screen space so perspective cannot stack the opening dots.
    // Prefer empty patches without arranging the points on a regular grid.
    for (let i = points.length; i < count; i++) {
      let px, py, best = -1;
      for (let attempt = 0; attempt < 32; attempt++) {
        const x = random() * width, y = random() * height;
        const edge = Math.min(x, width - x, y, height - y);
        let gap = 4 * edge * edge;
        for (let j = 0; j < i && gap > best; j++) {
          const dx = points[j].px - x, dy = points[j].py - y;
          gap = Math.min(gap, dx * dx + dy * dy);
        }
        if (gap > best) { best = gap; px = x; py = y; }
      }
      const angle = random() * Math.PI * 2;
      const band = bands[i % bands.length];
      const bias = (random() * 2 - 1) * 0.65;
      const speed = band.speed + band.spread * bias;
      points.push({ px, py, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        kickX: 0, kickY: 0, kickAge: 0,
        angle, band, bias, turnAt: elapsed + 2 + random() * 5,
        depthPhase: random() * Math.PI * 2, depthRate: 0.22 + random() * 0.2 });
    }
    for (let i = 0; i < count; i++) byX[i] = i;
    orderByX();
  }
  function drawPointerLinks(reach, intensity) {
    // Keep only the six nearest points. No per-frame map, sort or object pool growth.
    let count = 0;
    const limit = reach * reach;
    for (let i = 0; i < points.length; i++) {
      const dx = points[i].px - pointer.x;
      const dy = points[i].py - pointer.y;
      const squared = dx * dx + dy * dy;
      if (squared >= limit || (count === nearest.length && squared >= nearestSquared[count - 1])) continue;
      let j = Math.min(count, nearest.length - 1);
      while (j > 0 && squared < nearestSquared[j - 1]) {
        nearest[j] = nearest[j - 1];
        nearestSquared[j] = nearestSquared[j - 1];
        j--;
      }
      nearest[j] = i;
      nearestSquared[j] = squared;
      if (count < nearest.length) count++;
    }
    for (let i = 0; i < count; i++) {
      const point = points[nearest[i]];
      const proximity = 1 - Math.sqrt(nearestSquared[i]) / reach;
      context.lineWidth = 0.7 + point.depth * 0.6;
      context.globalAlpha = (0.29 + point.depth * 0.27) * proximity * intensity;
      context.beginPath();
      context.moveTo(point.px, point.py);
      context.lineTo(pointer.x, pointer.y);
      context.stroke();
    }
  }
  function paint(seconds = 0, resized = false) {
    pointer.changed = false;
    context.clearRect(0, 0, width, height);
    elapsed += seconds;
    const lightTheme = document.documentElement.dataset?.theme !== 'dark';
    // Keep the gold network faint beneath text, especially where links overlap.
    // Dark mode also applies the canvas opacity from the site stylesheet.
    const intensity = lightTheme ? 1.20 : 1.06;
    const spacing = Math.sqrt(width * height / points.length);
    const reach = Math.min(225, Math.max(125, spacing * 1.65));
    const clearance = Math.min(115, spacing * 0.7);
    const spreadRadius = Math.min(245, spacing * 1.5);
    const depthRange = Math.min(210, height * 0.3);
    const focalLength = Math.max(700, width * 0.7);
    // Ease the camera by at most 1.4 degrees. Near and far points move
    // in opposite directions without attracting particles to the pointer.
    const follow = 1 - Math.exp(-6 * seconds);
    tiltX += ((pointer.active ? 2 * pointer.x / width - 1 : 0) - tiltX) * follow;
    tiltY += ((pointer.active ? 2 * pointer.y / height - 1 : 0) - tiltY) * follow;
    const yaw = Math.sin(elapsed * 0.18 + cameraPhase) * 0.10 + tiltX * 0.024;
    const pitch = Math.cos(elapsed * 0.15 + cameraPhase) * 0.065 - tiltY * 0.018;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    // Use the same inverse projection for initial placement, resize and rebounds.
    function unproject(point, z) {
      const u = (point.px - width / 2) / focalLength;
      const v = (point.py - height / 2) / focalLength;
      const a = cy - u * sy * cp, b = u * sp;
      const c = sy * sp - v * sy * cp, d = cp + v * sp;
      const e = u * (focalLength - z * cy * cp) - z * sy;
      const f = v * (focalLength - z * cy * cp) + z * cy * sp;
      const determinant = a * d - b * c;
      const x = (e * d - b * f) / determinant;
      const y = (a * f - e * c) / determinant;
      point.x = width / 2 + x;
      point.y = height / 2 + y;
      point.z = y * sp + (z * cy - x * sy) * cp;
    }
    for (let i = 0; i < points.length; i++) {
      forces[i].x = 0;
      forces[i].y = 0;
    }
    // Light pressure from nearby points encourages drift into empty regions.
    // Strong braking only acts on close pairs, including during a click.
    for (let left = 0; left < points.length; left++) {
      const i = byX[left];
      const a = points[i];
      for (let right = left + 1; right < points.length; right++) {
        const j = byX[right];
        const b = points[j];
        const dx = a.px - b.px;
        if (-dx >= spreadRadius) break;
        const dy = a.py - b.py;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared >= spreadRadius * spreadRadius || distanceSquared === 0) continue;
        const distance = Math.sqrt(Math.max(0.01, distanceSquared));
        let force = 0.28 * (spreadRadius - distance);
        if (distance < clearance) {
          const dvx = b.vx + b.kickX - a.vx - a.kickX;
          const dvy = b.vy + b.kickY - a.vy - a.kickY;
          const closing = Math.max(0, (dvx * dx + dvy * dy) / distance);
          force += (clearance - distance) * (2.6 + 3 * closing / clearance);
        }
        const push = force / distance;
        forces[i].x += dx * push; forces[i].y += dy * push;
        forces[j].x -= dx * push; forces[j].y -= dy * push;
      }
    }
    const blend = 1 - Math.exp(-seconds * 0.95);
    // v(t) = v0 (1 + kt) exp(-kt) starts with zero deceleration.
    // Integrate the velocity over each frame, even at the reduced media rate.
    const step = seconds * kickDecay;
    const decay = Math.exp(-step);
    const baseTime = (1 - decay) / kickDecay;
    const coastTime = baseTime - seconds * decay;
    const insetX = Math.min(4, width / 2), insetY = Math.min(4, height / 2);
    points.forEach((point, i) => {
      const wave = Math.sin(elapsed * point.depthRate + point.depthPhase);
      const { band } = point;
      const z = (band.z + band.span * wave) * depthRange;
      const drift = band.speed + band.spread * (point.bias + 0.35 * wave);
      if (resized) unproject(point, z);
      if (elapsed > point.turnAt) {
        point.angle += (random() - 0.5) * 1.6;
        point.turnAt = elapsed + 3 + random() * 5;
      }
      point.vx += (Math.cos(point.angle) * drift - point.vx) * blend + forces[i].x * seconds;
      point.vy += (Math.sin(point.angle) * drift - point.vy) * blend + forces[i].y * seconds;
      const speed = Math.hypot(point.vx, point.vy);
      const limit = Math.max(50, band.speed + band.spread);
      if (speed > limit) { point.vx *= limit / speed; point.vy *= limit / speed; }
      point.x += point.vx * seconds;
      point.y += point.vy * seconds;
      point.pulse = 0;
      if (point.kickX || point.kickY) {
        const phase = 1 + kickDecay * point.kickAge;
        const travel = baseTime + coastTime / phase;
        const remaining = decay * (1 + step / phase);
        point.x += point.kickX * travel;
        point.y += point.kickY * travel;
        point.kickX *= remaining;
        point.kickY *= remaining;
        point.kickAge += seconds;
        point.pulse = Math.hypot(point.kickX, point.kickY) / kickLimit;
        if (point.pulse < 0.0001) point.kickX = point.kickY = 0;
      }
      // Perspective projection and slow camera rotation provide actual depth.
      const x = point.x - width / 2;
      const y = point.y - height / 2;
      const rotatedX = x * cy + z * sy;
      const yawZ = z * cy - x * sy;
      const rotatedY = y * cp - yawZ * sp;
      point.z = y * sp + yawZ * cp;
      const perspective = focalLength / (focalLength - point.z);
      point.px = width / 2 + rotatedX * perspective;
      point.py = height / 2 + rotatedY * perspective;
      // Bounce at the visible canvas edges, after perspective, so near points
      // cannot drift beyond the screen before their underlying position turns.
      const hitX = point.px < insetX || point.px > width - insetX;
      const hitY = point.py < insetY || point.py > height - insetY;
      if (hitX || hitY) {
        // Give grazing contacts a clear inward impulse instead of reflecting
        // a nearly zero normal velocity and leaving the particle on the edge.
        const reboundSpeed = 48;
        if (hitX) point.kickX = 0;
        if (hitY) point.kickY = 0;
        if (hitX) point.vx = (point.px < insetX ? 1 : -1) * Math.max(reboundSpeed, Math.abs(point.vx));
        if (hitY) point.vy = (point.py < insetY ? 1 : -1) * Math.max(reboundSpeed, Math.abs(point.vy));
        point.angle = Math.atan2(point.vy, point.vx);
        point.px = Math.max(insetX, Math.min(width - insetX, point.px));
        point.py = Math.max(insetY, Math.min(height - insetY, point.py));
        unproject(point, z);
      }
      point.depth = Math.max(0, Math.min(1, (point.z / Math.max(depthRange, 1) + 1) / 2));
      // Edge points have fewer possible neighbours outside the visible area.
      // Compensate locally without increasing density in the screen centre.
      const edgeDistance = Math.min(point.px, width - point.px, point.py, height - point.py);
      point.reach = reach * (1 + 0.35 * Math.max(0, 1 - edgeDistance / reach));
    });
    orderByX();
    candidates.length = 0;
    for (let left = 0; left < points.length; left++) {
      const a = points[byX[left]];
      for (let right = left + 1; right < points.length; right++) {
        const b = points[byX[right]];
        const dx = b.px - a.px;
        if (dx >= reach * 1.35) break;
        const dy = a.py - b.py;
        const dz = (a.z - b.z) * 0.35;
        const distanceSquared = dx * dx + dy * dy + dz * dz;
        const pairReach = Math.max(a.reach, b.reach);
        if (distanceSquared < pairReach * pairReach) {
          const slot = candidates.length;
          const candidate = candidatePool[slot] || (candidatePool[slot] = {});
          // Keep the same fade history when two particles pass each other.
          const i = Math.min(byX[left], byX[right]);
          const j = Math.max(byX[left], byX[right]);
          const key = i * maxPoints + j;
          const distance = Math.sqrt(distanceSquared);
          candidate.i = i;
          candidate.j = j;
          candidate.distance = distance;
          candidate.reach = pairReach;
          candidate.key = key;
          candidate.fade = edges[key];
          candidate.sortDistance = distance * (edges[key] ? 0.8 : 1);
          candidates.push(candidate);
        }
      }
    }
    // Prefer existing edges to avoid flicker. Six connections per point at most.
    candidates.sort((a, b) => a.sortDistance - b.sortDistance);
    edges.fill(0);
    degree.fill(0);
    // Show the opening network immediately, then ease in new neighbours.
    const fadeStep = resized ? 255 : Math.round(255 * seconds / 0.18);
    // Give sparsely connected points a turn before filling denser clusters.
    for (const minimum of [2, 6]) {
      for (const { i, j, key, fade } of candidates) {
        if (edges[key] || degree[i] >= 6 || degree[j] >= 6) continue;
        if (degree[i] >= minimum && degree[j] >= minimum) continue;
        degree[i]++; degree[j]++;
        edges[key] = Math.max(1, Math.min(255, fade + fadeStep));
      }
    }
    // All links share one RGB value. Vary alpha without parsing a CSS string per edge.
    context.strokeStyle = 'rgb(215, 184, 108)';
    for (const { i, j, distance, reach: pairReach, key } of candidates) {
      if (!edges[key]) continue;
      const a = points[i], b = points[j];
      const depth = (a.depth + b.depth) / 2;
      const separation = Math.abs(a.depth - b.depth);
      const proximity = 1 - distance / pairReach;
      // Lift longer edges gently while still fading to zero at the cutoff.
      const visibility = proximity * (1 + 0.55 * (1 - proximity)) * edges[key] / 255;
      // Emphasize links within a depth plane and briefly lift those in motion.
      const contrast = 0.18 + depth * 0.20 + 0.12 * Math.max(a.pulse, b.pulse);
      context.lineWidth = 0.48 + depth * 0.72;
      const crowding = Math.max(0, degree[i] + degree[j] - 6);
      context.globalAlpha = contrast * (1 - 0.4 * separation) * visibility * intensity * (1 - 0.035 * crowding);
      context.beginPath();
      context.moveTo(points[i].px, points[i].py);
      context.lineTo(points[j].px, points[j].py);
      context.stroke();
    }
    if (pointer.active) drawPointerLinks(reach, intensity);
    context.fillStyle = 'rgb(220, 193, 127)';
    for (const point of points) {
      context.globalAlpha = (0.13 + point.depth * 0.2 + point.pulse * 0.15) * intensity;
      context.beginPath();
      context.arc(point.px, point.py, 0.9 + point.depth * 1.1, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // The short click ring is the only extra mark drawn over the network.
    // 0.045 per 60 Hz frame becomes 2.7 per second; rAF stays uncapped.
    for (let i = ripples.length - 1; i >= 0; i--) {
      const ripple = ripples[i];
      ripple.progress += seconds * 2.7;
      if (ripple.progress >= 1) { ripples.splice(i, 1); continue; }
      if (ripple.progress <= 0) continue;
      context.lineWidth = 1.5;
      context.strokeStyle = `rgba(215, 184, 108, ${0.35 * (1 - ripple.progress)})`;
      context.beginPath();
      context.arc(ripple.x, ripple.y, 130 * ripple.progress, 0, Math.PI * 2);
      context.stroke();
    }
  }
  function tick(time) {
    frame = requestAnimationFrame(tick);
    // Estimate refresh from all callbacks, including those without a paint.
    // Isolated stalls during video startup should not penalize a fast display.
    if (motionVisible) {
      if (lastTick === null) {
        windowStart = time;
        if (document.querySelector('.research-card__stream video')) previewStart = time;
      } else {
        const dt = time - lastTick;
        if (dt >= 2) {
          cadence = Math.min(cadence, dt);
          ticks++;
          if (dt > cadence * 1.55 || dt > 25) late++;
        }
      }
      lastTick = time;
      if (time - windowStart >= 500) {
        if (late >= 3 && late > ticks * 0.12) saveUntil = time + 2000;
        windowStart = time;
        cadence = Infinity;
        ticks = late = 0;
      }
      // On high-refresh displays share the first few frames with the 240 ms
      // preview crossfade. Never throttle pointer input or click feedback.
      const starting = previewStart !== null && time - previewStart < 300 && cadence < 10;
      if ((starting || time < saveUntil) && !pointer.changed && !ripples.length && time - previous < 32) {
        skip = !skip;
        if (skip) return;
      } else skip = false;
    }
    paint(previous === null ? 0 : Math.min((time - previous) / 1000, 0.1));
    previous = time;
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = null;
    resetBudget();
    if (paused || !visible || document.hidden) clearInteraction();
    if (!paused && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function clearPointer() {
    if (!pointer.active) return;
    pointer.active = false;
    paint();
  }
  function clearInteraction() {
    const redraw = pointer.active || ripples.length > 0;
    pointer.active = false;
    tiltX = tiltY = 0;
    ripples.length = 0;
    for (const point of points) point.kickX = point.kickY = 0;
    if (redraw) paint();
  }
  function trackPointer(event) {
    if (paused || !visible || document.hidden || event.pointerType !== 'mouse') {
      clearPointer();
      return;
    }
    const x = event.clientX, y = event.clientY - canvasTop;
    const active = x >= 0 && x <= width && y >= 0 && y <= height;
    if (active !== pointer.active || (active && (x !== pointer.x || y !== pointer.y))) pointer.changed = true;
    pointer.x = x;
    pointer.y = y;
    pointer.active = active;
  }
  function repelFromClick(event) {
    if (paused || !visible || document.hidden || event.button !== 0 || event.defaultPrevented ||
      (event.pointerType && event.pointerType !== 'mouse') || event.sourceCapabilities?.firesTouchEvents) return;
    // Leave links, images, controls and text editing to their existing handlers.
    if (window.getSelection?.()?.isCollapsed === false) return;
    if (event.target?.closest?.('a, img, picture, button, input, textarea, select, summary, [role="button"], [contenteditable="true"]')) return;
    const x = event.clientX, y = event.clientY - canvasTop;
    if (x < 0 || x > width || y < 0 || y > height) return;
    ripples.push({ x, y, progress: 0 });
    const radius = 205;
    for (const point of points) {
      const dx = point.px - x, dy = point.py - y;
      const distance = Math.hypot(dx, dy);
      if (distance >= radius || distance <= 0.001) continue;
      const strength = kickLimit * (1 - distance / radius);
      // A second click can redirect a moving point without stacking speeds.
      const maxSpeed = Math.max(strength, Math.hypot(point.kickX, point.kickY));
      point.kickAge = 0;
      point.kickX += dx / distance * strength;
      point.kickY += dy / distance * strength;
      const speed = Math.hypot(point.kickX, point.kickY);
      if (speed > maxSpeed) {
        point.kickX *= maxSpeed / speed;
        point.kickY *= maxSpeed / speed;
      }
    }
  }
  function resize(layoutOnly = false) {
    // One viewport-sized canvas follows the whole page without allocating
    // a canvas as tall as the document. The fixed masthead remains clear.
    const top = masthead.getBoundingClientRect().height;
    const nextWidth = document.documentElement.clientWidth;
    const nextHeight = Math.max(0, Math.round(window.innerHeight - top));
    // Loading a card can change the document height without moving the
    // viewport. Do not cancel a click or redraw the canvas in that case.
    if (layoutOnly && top === canvasTop && nextWidth === width && nextHeight === height) return;
    canvasTop = top;
    clearInteraction();
    canvas.style.top = `${top}px`;
    canvas.style.width = `${nextWidth}px`;
    if (!nextWidth || !nextHeight || (nextWidth === width && nextHeight === height)) return;
    if (width > 0 && height > 0) {
      for (const point of points) {
        point.px *= nextWidth / width;
        point.py *= nextHeight / height;
      }
    }
    width = nextWidth;
    height = nextHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.height = `${height}px`;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    populate();
    paint(0, true);
  }
  reducedMotion.addEventListener('change', () => { paused = reducedMotion.matches; sync(); });
  window.addEventListener('research-motion-visibility', event => {
    motionVisible = Boolean(event.detail);
    resetBudget();
  });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('resize', () => resize(), { passive: true });
  // Listen on the window: the decorative canvas must never intercept links or images.
  window.addEventListener('pointermove', trackPointer, { passive: true });
  window.addEventListener('click', repelFromClick, { passive: true });
  window.addEventListener('pointerout', event => { if (!event.relatedTarget) clearPointer(); }, { passive: true });
  window.addEventListener('pointercancel', clearPointer, { passive: true });
  window.addEventListener('blur', clearPointer);
  window.addEventListener('pagehide', () => { visible = false; sync(); });
  window.addEventListener('pageshow', () => {
    const rect = canvas.getBoundingClientRect();
    visible = rect.bottom > 0 && rect.top < window.innerHeight;
    sync();
  });
  const sizeObserver = new ResizeObserver(() => resize(true));
  sizeObserver.observe(host);
  sizeObserver.observe(masthead);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
  resize();
  sync();
})();
