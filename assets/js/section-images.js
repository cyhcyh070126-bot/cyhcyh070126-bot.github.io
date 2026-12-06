/* Prepare real gallery images ahead of section jumps, without changing links. */
(function () {
  "use strict";
  var selector = ".research-card img, .project-list__preview img";
  function followingImages(target, images, limit) {
    var root = target.closest(".cv-project, .project-list__item") || target;
    return images.filter(function (img) {
      return root.contains(img) || (root.compareDocumentPosition(img) & 4);
    }).slice(0, limit);
  }
  if (typeof module !== "undefined" && module.exports) module.exports = { followingImages: followingImages };
  if (typeof document === "undefined") return;

  var images = Array.from(document.querySelectorAll(selector));
  if (!images.length) return;
  var connection = navigator.connection;
  function limited() {
    return connection && (connection.saveData || /(^|-)2g$/.test(connection.effectiveType));
  }

  var reducedMotion = typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var allowAutoplay = "IntersectionObserver" in window && !reducedMotion && !limited();
  images.forEach(function (poster) {
    var media = poster.closest && poster.closest(".research-animation[data-play-src]");
    if (!media) return;
    var figure = media.closest("figure");
    var button = figure.querySelector(".research-animation__button");
    var status = figure.querySelector(".research-animation__status");
    var still = poster.getAttribute("src");
    var playing = false;
    var observer;

    function stop() {
      if (!playing) return;
      playing = false;
      poster.src = still;
      button.textContent = "Play animation";
      status.textContent = "";
    }

    function play() {
      if (observer) observer.disconnect();
      playing = true;
      poster.loading = "eager";
      button.textContent = "Cancel loading";
      status.textContent = "Loading 4K GIF…";
      poster.src = media.dataset.playSrc;
    }

    poster.addEventListener("load", function () {
      if (!playing || poster.naturalWidth !== 3840) return;
      button.textContent = "Stop animation";
      status.textContent = "";
    });
    poster.addEventListener("error", function () {
      if (!playing) return;
      stop();
      status.textContent = "Could not load the animation. Try again.";
    });
    button.hidden = false;
    button.addEventListener("click", function () {
      if (playing) {
        stop();
        return;
      }
      play();
    });
    if (allowAutoplay) {
      observer = new IntersectionObserver(function (entries) {
        if (entries.some(function (entry) { return entry.isIntersecting; })) play();
      }, { threshold: 0.15 });
      observer.observe(media);
    }
    var panel = figure.closest("details.project-figures");
    if (panel) panel.addEventListener("toggle", function () { if (!panel.open) stop(); });
  });

  var animatedPreviews = images.filter(function (img) { return img.dataset.animationSrc; });
  function reveal(img) {
    if (!img.naturalWidth) return;
    var ready = img.decode ? img.decode() : Promise.resolve();
    ready.then(function () { img.style.removeProperty("background-image"); }).catch(function () {});
  }
  images.forEach(function (img) {
    img.addEventListener("load", function () { reveal(img); }, { once: true });
    if (img.complete) reveal(img);
  });
  var jobs = new WeakMap();
  var urgentJobs = new Set();
  function folded(img) {
    return img.closest && img.closest("details.project-figures:not([open])");
  }
  function prepare(img, priority) {
    if (folded(img)) return Promise.resolve();
    if (priority === "high" || !jobs.has(img)) img.fetchPriority = priority;
    img.loading = "eager";
    if (!jobs.has(img)) {
      var job = new Promise(function (resolve) {
        if (img.complete) { resolve(); return; }
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      }).then(function () {
        if (img.naturalWidth && img.decode) return img.decode().catch(function () {});
      });
      jobs.set(img, job);
    }
    var result = jobs.get(img);
    if (priority === "high" && !img.complete && !urgentJobs.has(img)) {
      urgentJobs.add(img);
      result.finally(function () { urgentJobs.delete(img); pump(); });
    }
    return result;
  }
  // Scrolling deserves the same priority as an explicit section jump.
  // Keep the existing responsive source and full-resolution PDF/image link.
  if (window.IntersectionObserver) {
    var nearby = new window.IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) prepare(entry.target, "high");
      });
    }, { rootMargin: "400px 0px" });
    images.forEach(function (img) { nearby.observe(img); });
  }
  if (animatedPreviews.length) {
    function startAnimation(img) {
      var src = img.dataset.animationSrc;
      delete img.dataset.animationSrc;
      prepare(img, "high").then(function () {
        img.fetchPriority = "low";
        img.src = src;
      });
    }
    // Show the full-resolution first frame while the complete sequence loads.
    if (window.IntersectionObserver) {
      var approachingPreview = new window.IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          approachingPreview.unobserve(entry.target);
          startAnimation(entry.target);
        });
      }, { rootMargin: "125px 0px" });
      animatedPreviews.forEach(function (img) { approachingPreview.observe(img); });
    } else {
      animatedPreviews.forEach(startAnimation);
    }
  }
  window.sitePrepareSection = function (href, urgent) {
    if (urgent && window.siteRevealFigure) window.siteRevealFigure(href);
    if (!urgent && limited()) return;
    try {
      var url = new URL(href, location.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
      var target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (target) followingImages(target, images, 3).forEach(function (img) { prepare(img, "high"); });
    } catch (_) { /* Invalid or external anchors are handled by native navigation. */ }
  };
  // Prepare the current deep link immediately, before any background work.
  window.sitePrepareSection(location.href, true);
  // Seed one image per project before the rest, so all directory destinations warm up.
  var first = [];
  document.querySelectorAll(".cv-project__title[id], .project-list__item[id]").forEach(function (target) {
    followingImages(target, images, 1).forEach(function (img) { if (!first.includes(img)) first.push(img); });
  });
  var queue = first.concat(images.filter(function (img) { return !first.includes(img); }));
  var active = 0;
  function pump() {
    if (limited() || document.visibilityState === "hidden" || urgentJobs.size || !queue) return;
    while (active < 2 && queue.length) {
      var next = queue.findIndex(function (img) { return !folded(img); });
      if (next < 0) break;
      var img = queue.splice(next, 1)[0];
      if (img.complete && img.naturalWidth) continue;
      active++;
      prepare(img, "low").finally(function () { active--; pump(); });
    }
  }
  document.addEventListener("visibilitychange", pump);
  document.addEventListener("toggle", function (event) {
    if (!event.target.matches || !event.target.matches("details.project-figures") || !event.target.open) return;
    Array.from(event.target.querySelectorAll(selector)).slice(0, 3).forEach(function (img) { prepare(img, "high"); });
    pump();
  }, true);
  if (window.requestIdleCallback) window.requestIdleCallback(pump, { timeout: 1200 });
  else window.setTimeout(pump, 400);
})();
