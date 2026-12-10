/* Prepare real gallery images ahead of section jumps, without changing links. */
(function () {
  "use strict";
  var selector = ".research-card img, .project-list__preview img";
  function followingImages(target, images, limit) {
    var root = target.closest(".cv-project, .project-list__item") || target;
    return images.filter(function (img) {
      return img.isConnected !== false && (root.contains(img) || (root.compareDocumentPosition(img) & 4));
    }).slice(0, limit);
  }
  if (typeof module !== "undefined" && module.exports) module.exports = { followingImages: followingImages };
  if (typeof document === "undefined") return;
  var images = Array.from(document.querySelectorAll(selector));
  if (!images.length) return;
  var animatedPreviews = images.filter(function (img) { return img.dataset.animationSrc; });
  var previewStates = new Map();
  var preloading = false;
  var hasScrolled = false;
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
  function limited() {
    return connection && (connection.saveData || /(^|-)2g$/.test(connection.effectiveType));
  }
  function folded(img) {
    return img.closest && img.closest("details.project-figures:not([open])");
  }
  function prepare(img, priority) {
    if (folded(img)) return;
    img.fetchPriority = priority;
    img.loading = "eager";
  }
  function preloadNearby() {
    if (!hasScrolled || preloading || limited() || document.visibilityState === "hidden") return;

    var next = null;
    var nearest = Infinity;
    for (var state of previewStates.values()) {
      if (state.failed || folded(state.host)) continue;
      var bounds = state.host.getBoundingClientRect();
      // Proximity and visibility callbacks can arrive in either order. Give the
      // animation already on screen the connection before warming the next one.
      if (bounds.bottom > 0 && bounds.top < window.innerHeight && (!state.motion || !state.motion.complete)) return;
      if (!state.approaching || state.nearby || state.requested) continue;
      if (bounds.top >= window.innerHeight && bounds.top < nearest) {
        next = state;
        nearest = bounds.top;
      }
    }
    if (!next) return;

    // Start receiving the next image without starting its animation off screen.
    var hint = document.createElement("link");
    hint.rel = "preload";
    hint.as = "image";
    hint.fetchPriority = "low";
    hint.href = next.source;
    hint.onload = hint.onerror = function () {
      preloading = false;
      hint.remove();
    };
    next.requested = true;
    preloading = true;
    document.head.appendChild(hint);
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
  function updateAnimation(state) {
    var visible = state.nearby && document.visibilityState !== "hidden";
    var active = !state.failed && !folded(state.host) && (visible || (state.keepPlaying && state.motion));
    if (!active) {
      if (state.motion) {
        var old = state.motion;
        state.motion = null;
        old.onload = old.onerror = null;
        old.replaceWith(state.poster);
        old.removeAttribute("src");
      }
      return;
    }
    if (state.motion) {
      state.motion.fetchPriority = visible ? "high" : "low";
      return;
    }
    // An img with an already-painted poster can hold its replacement until the
    // entire animation downloads. A fresh img paints incoming frames immediately.
    var poster = state.poster;
    var motion = document.createElement("img");
    Array.from(poster.attributes).forEach(function (attr) {
      if (!["src", "srcset", "sizes", "loading", "fetchpriority"].includes(attr.name)) {
        motion.setAttribute(attr.name, attr.value);
      }
    });
    motion.dataset.animationPoster = poster.getAttribute("src");
    motion.style.backgroundImage = "url(" + JSON.stringify(poster.currentSrc || poster.src) + ")";
    motion.fetchPriority = "high";
    state.requested = true;
    state.motion = motion;
    motion.onload = function () {
      motion.style.removeProperty("background-image");
      preloadNearby();
    };
    motion.onerror = function () {
      if (state.fallback && motion.getAttribute("src") !== state.fallback) {
        state.source = state.fallback;
        motion.src = state.fallback;
      } else {
        state.failed = true;
        updateAnimation(state);
      }
    };
    motion.src = state.source;
    poster.replaceWith(motion);
  }
  if (animatedPreviews.length) {
    animatedPreviews.forEach(function (img) {
      var state = { host: img.parentElement, poster: img, motion: null,
        source: img.dataset.animationSrc, fallback: img.dataset.animationFallback,
        keepPlaying: img.closest(".project-list__preview") !== null,
        nearby: false, approaching: false, requested: false, failed: false };
      previewStates.set(state.host, state);
    });
    if (window.IntersectionObserver) {
      window.addEventListener("scroll", function () {
        hasScrolled = true;
        preloadNearby();
      }, { once: true, passive: true });
      var approachingPreview = new window.IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var state = previewStates.get(entry.target);
          state.nearby = entry.isIntersecting;
          updateAnimation(state);
        });
        preloadNearby();
      });
      var preloadObserver = new window.IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          previewStates.get(entry.target).approaching = entry.isIntersecting;
        });
        preloadNearby();
      }, { rootMargin: "0px 0px 320px" });
      previewStates.forEach(function (state) { approachingPreview.observe(state.host); });
      previewStates.forEach(function (state) { preloadObserver.observe(state.host); });
    } else {
      previewStates.forEach(function (state) {
        state.nearby = true;
        updateAnimation(state);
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
  document.addEventListener("visibilitychange", function () {
    previewStates.forEach(updateAnimation);
  });
  document.addEventListener("toggle", function (event) {
    if (!event.target.matches || !event.target.matches("details.project-figures")) return;
    previewStates.forEach(updateAnimation);
    if (!event.target.open) return;
    Array.from(event.target.querySelectorAll(selector)).slice(0, 3).forEach(function (img) { prepare(img, "high"); });
  }, true);
})();
