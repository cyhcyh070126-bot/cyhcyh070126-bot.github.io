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
  var animatedPreviews = images.filter(function (img) { return img.dataset.animationSrc; });
  var previewStates = new Map();
  function reveal(img) {
    if (!img.naturalWidth) return;
    var source = img.src;
    var ready = img.decode ? img.decode() : Promise.resolve();
    ready.then(function () {
      if (img.src === source) img.style.removeProperty("background-image");
    }).catch(function () {});
  }
  images.forEach(function (img) {
    img.addEventListener("load", function () { reveal(img); }, { once: !img.dataset.animationSrc });
    if (img.complete) reveal(img);
  });
  var connection = navigator.connection;
  var jobs = new WeakMap();
  var urgentJobs = new Set();
  function limited() {
    return connection && (connection.saveData || /(^|-)2g$/.test(connection.effectiveType));
  }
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
  function updateAnimation(img) {
    var state = previewStates.get(img);
    // Projects covers keep the playback position once their animation has loaded.
    var startedCover = state.keepPlaying && img.src !== state.poster;
    var nearVisible = state.nearby && document.visibilityState !== "hidden";
    var active = !state.failed && !folded(img) && (startedCover || nearVisible);
    if (active === state.active) return;
    state.active = active;
    if (!active) {
      if (img.src !== state.poster) img.src = state.poster;
      return;
    }
    prepare(img, "high").then(function () {
      if (state.active && img.src === state.poster) {
        // Keep the decoded poster visible while the animated source is pending.
        img.style.backgroundImage = "url(" + JSON.stringify(state.poster) + ")";
        img.fetchPriority = "auto";
        img.src = state.source;
      }
    });
  }
  if (animatedPreviews.length) {
    animatedPreviews.forEach(function (img) {
      var state = { poster: img.src, source: img.dataset.animationSrc, fallback: img.dataset.animationFallback,
        keepPlaying: img.closest(".project-list__preview") !== null,
        nearby: false, active: false, failed: false };
      previewStates.set(img, state);
      img.addEventListener("error", function () {
        if (!state.active || img.src === state.poster) return;
        if (state.fallback) {
          state.source = state.fallback;
          state.fallback = null;
          img.src = state.source;
        } else {
          state.failed = true;
          updateAnimation(img);
        }
      });
    });
    if (window.IntersectionObserver) {
      var approachingPreview = new window.IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          previewStates.get(entry.target).nearby = entry.isIntersecting;
          updateAnimation(entry.target);
        });
      }, { rootMargin: "64px 0px" });
      animatedPreviews.forEach(function (img) { approachingPreview.observe(img); });
    } else {
      animatedPreviews.forEach(function (img) {
        previewStates.get(img).nearby = true;
        updateAnimation(img);
      });
    }
  }
  var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.IntersectionObserver && !limited() && !reducedMotion) {
    var videos = document.querySelectorAll("video[data-animation-video]");
    if (videos.length) {
      var visibleVideos = new window.IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var video = entry.target;
          if (!video.dataset.animationVideo) return;
          if (!entry.isIntersecting || folded(video)) {
            video.pause();
            return;
          }
          if (!video.hasAttribute("src")) video.src = video.dataset.animationVideo;
          if (!video.ended) video.play().catch(function () {});
        });
      }, { threshold: 0.1 });
      videos.forEach(function (video) {
        function restorePoster() {
          visibleVideos.unobserve(video);
          delete video.dataset.animationVideo;
          video.removeAttribute("src");
          video.load();
        }
        video.addEventListener("ended", restorePoster, { once: true });
        video.addEventListener("error", restorePoster, { once: true });
        visibleVideos.observe(video);
      });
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
  document.addEventListener("visibilitychange", function () {
    animatedPreviews.forEach(updateAnimation);
    pump();
  });
  document.addEventListener("toggle", function (event) {
    if (!event.target.matches || !event.target.matches("details.project-figures")) return;
    animatedPreviews.forEach(updateAnimation);
    if (!event.target.open) return;
    Array.from(event.target.querySelectorAll(selector)).slice(0, 3).forEach(function (img) { prepare(img, "high"); });
    pump();
  }, true);
  if (window.requestIdleCallback) window.requestIdleCallback(pump, { timeout: 1200 });
  else window.setTimeout(pump, 400);
})();
