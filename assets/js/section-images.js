/* Prepare real gallery images ahead of section jumps, without changing links. */
(function () {
  "use strict";
  var selector = ".research-card img, .project-list__preview img";
  function followingImages(target, images, limit) {
    // A figure link can land dozens of images below the project heading.
    var root = target.closest(".research-card, details.project-figures, .cv-project, .project-list__item") || target;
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
  function slowConnection() {
    return limited() || (connection && (connection.effectiveType === "3g" || connection.downlink < 4));
  }
  function folded(img) {
    return img.closest && img.closest("details.project-figures:not([open])");
  }
  // Pick once, at the first actual request. A resize or scroll must not swap
  // the resource under a playing image. Full size stays available in the reader.
  function sourceFor(state) {
    if (!state.source) {
      var img = state.poster;
      state.source = img.dataset.animationSrc;
      if (img.dataset.animationCompact) {
        var width = img.clientWidth;
        // A contained 16:9 film can be narrower than its workflow frame.
        // Use the declared aspect ratio even before the poster has decoded.
        var ratio = Number(img.getAttribute("width")) / Number(img.getAttribute("height"));
        if (img.clientHeight && ratio > 0 && img.clientHeight * ratio < width &&
            window.getComputedStyle(img).objectFit === "contain") {
          width = img.clientHeight * ratio;
        }
        var pixels = Math.round(width * (window.devicePixelRatio || 1));
        var limit = Number(img.dataset.animationCompactWidth || 960);
        // The battery cover saves little bandwidth at 540px. Avoid upscaling
        // its small labels on dense screens unless data saving is requested.
        var compactNetwork = img.closest("#project-convlstm-battery") ? limited() : slowConnection();
        if (compactNetwork || (pixels > 0 && pixels <= limit)) state.source = img.dataset.animationCompact;
      }
    }
    return state.source;
  }
  function visiblePreview(state) {
    return state.nearby && document.visibilityState !== "hidden" && !folded(state.host);
  }
  function isAvifWorkflow(state) {
    // Even compact workflow animations cost several MB. Check the primary URL
    // without choosing a responsive size until the card is actually visible.
    return /\.avif(?:[?#]|$)/i.test(state.poster.dataset.animationSrc);
  }
  function syncBackground() {
    var active = false;
    for (var state of previewStates.values()) {
      if (state.playing && visiblePreview(state)) { active = true; break; }
    }
    if (active === !!window.researchMotionVisible) return;
    window.researchMotionVisible = active;
    if (window.CustomEvent) window.dispatchEvent(new window.CustomEvent("research-motion-visibility", {detail: active}));
  }
  function prepare(img, priority) {
    if (folded(img)) return;
    var state = previewStates.get(img.parentElement);
    // Only viewport and disclosure state change an animation's priority.
    if (state && (state.motion === img || state.failed)) return;
    img.fetchPriority = priority;
    img.loading = "eager";
  }
  function galleryStreamURL(state) {
    var link = state.poster.closest(".research-card > a[href]");
    var file = link && link.getAttribute("href");
    return /^\/images\/research\/[\w.-]+\.gif$/i.test(file) ? file.replace(/\.gif$/i, ".seek.mp4") : null;
  }
  function preloadNearby() {
    if (preloading || slowConnection() || document.visibilityState === "hidden") return;

    var next = null;
    var nearest = Infinity;
    for (var state of previewStates.values()) {
      if (state.nearby && !folded(state.host) && !state.failed && !state.playing) return;
      if (!state.approaching || state.nearby || state.requested || folded(state.host)) continue;
      if (state.poster.dataset.animationAfter || state.poster.dataset.animationPreload === "visible" || isAvifWorkflow(state) || galleryStreamURL(state)) continue;
      var top = state.host.getBoundingClientRect().top;
      if (top >= window.innerHeight && top < nearest) {
        next = state;
        nearest = top;
      }
    }
    if (!next) return;

    // Start receiving the next image without starting its animation off screen.
    var hint = document.createElement("link");
    hint.rel = "preload";
    hint.as = "image";
    hint.fetchPriority = "low";
    hint.href = sourceFor(next);
    if (/\.avif$/i.test(hint.href)) hint.type = "image/avif";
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
  // A paired diagram gets the first transfer. Keep the small poster visible
  // and recheck visibility when the diagram decodes or fails to load.
  function prepareDiagram(state, diagram) {
    state.waitingForDiagram = true;
    prepare(diagram, "high");
    function resume() {
      state.waitingForDiagram = false;
      state.diagramReady = true;
      updateAnimation(state);
    }
    function loaded() {
      if (diagram.naturalWidth && diagram.decode) diagram.decode().then(resume, resume);
      else resume();
    }
    if (diagram.complete) loaded();
    else {
      diagram.addEventListener("load", loaded, { once: true });
      diagram.addEventListener("error", resume, { once: true });
    }
  }
  function updateAnimation(state) {
    var visible = visiblePreview(state);
    // Keep the same image and source once playback starts so the browser can
    // continue from its current frame if the figure comes back into view.
    if (state.motion) {
      state.motion.fetchPriority = visible ? "high" : "low";
      if (state.stream) {
        state.motion.preload = visible ? "auto" : "metadata";
        if (!visible) state.motion.pause();
        else if (state.motion.paused) {
          if (state.parked) {
            reserveConnection(state);
            state.motion.src = state.parked.src;
            state.motion.currentTime = state.parked.time;
            state.parked = null;
          }
          resumeStream(state, state.motion);
        }
      }
      return;
    }
    if (!visible || state.failed) {
      if (state.timer != null) window.clearTimeout(state.timer);
      state.timer = null;
      return;
    }
    if (state.waitingForDiagram) return;
    if (!state.diagramReady && state.poster.dataset.animationAfter) {
      var diagram = document.getElementById(state.poster.dataset.animationAfter);
      if (diagram) return prepareDiagram(state, diagram);
    }
    // Start the lead project immediately. Ignore cards crossed in a fast scroll.
    var leadStream = state.poster.dataset.animationStream && state.poster.getAttribute("loading") === "eager";
    if (!state.requested && !leadStream && isAvifWorkflow(state)) {
      if (state.timer == null) state.timer = window.setTimeout(function () {
        state.timer = null;
        if (visiblePreview(state) && !state.motion && !state.failed) loadMotion(state);
      }, 90);
      return;
    }
    loadMotion(state);
  }
  function showMotion(state, motion) {
    var poster = state.poster;
    if (!poster.naturalWidth || !poster.animate || !visiblePreview(state) ||
        !poster.closest(".research-card > a") ||
        (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      poster.replaceWith(motion);
      return;
    }
    // The preview still often shows a later chapter. Dissolve it over the
    // decoded opening. Keep the live image first for the figure reader.
    state.host.classList.add("research-card__dissolve");
    poster.setAttribute("aria-hidden", "true");
    poster.before(motion);
    var fade = poster.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 240, easing: "ease-in-out", fill: "forwards"
    });
    fade.onfinish = fade.oncancel = function () {
      poster.remove();
      state.host.classList.remove("research-card__dissolve");
    };
  }
  // Only cards use this rate. The independent reader starts at normal speed.
  function previewRate(poster) {
    if (poster.closest("#project-fem-neural-operator, #fem-neural-operator-figures")) return 1.8;
    if (poster.closest("#convlstm-battery-figures")) return 1.6;
    return 1.5;
  }
  function previewVideo(rate) {
    var video = document.createElement("video");
    video.defaultPlaybackRate = video.playbackRate = rate;
    return video;
  }
  function resumeStream(state, video) {
    video.play().catch(function (error) {
      // Leaving the viewport can interrupt play before the first frame.
      if (error.name !== "AbortError" && state.motion === video) video.onerror();
    });
  }
  // An HTTP/1 connection can remain occupied by a paused range request.
  // Keep the video element and its position. Release a single idle transfer
  // only when several would otherwise block a newly visible card.
  function reserveConnection(current) {
    var navigation = window.performance?.getEntriesByType?.("navigation")[0];
    if (navigation && /^(h2|h3)/.test(navigation.nextHopProtocol)) return;
    var transfers = 0, idle;
    previewStates.forEach(function (state) {
      if (state === current || !state.stream || state.parked) return;
      var ranges=state.motion.buffered;
      // NETWORK_IDLE can still hold a suspended HTTP/1 response open.
      if (ranges?.length === 1 && ranges.start(0) === 0 &&
          ranges.end(0) >= state.motion.duration - 0.01) return;
      transfers++;
      if (!idle && state.motion.paused && !visiblePreview(state)) idle = state;
    });
    if (!idle || transfers < 4) return;
    var movie = idle.motion;
    idle.parked = {src: movie.src, time: movie.currentTime};
    movie.hidden = true;
    movie.addEventListener("playing", function () { movie.hidden = false; }, {once: true});
    movie.removeAttribute("src");
    movie.load();
  }
  // The first 16 seconds are copied from the full film at a keyframe boundary.
  // Let a visitor see those frames while the CDN prepares the 20-minute file.
  function openCover(state, film) {
    var intro = previewVideo(film.defaultPlaybackRate);
    var poster = state.poster;
    state.motion = intro;
    intro.muted = intro.playsInline = intro.disablePictureInPicture = true;
    intro.setAttribute("aria-label", poster.alt);
    intro.onplaying = function () {
      if (state.motion !== intro) return;
      intro.onplaying = null;
      poster.replaceWith(intro);
      state.playing = true;
      syncBackground();
      film.src = poster.dataset.animationStream;
      film.currentTime = intro.duration;
    };
    intro.onerror = intro.onended = function () {
      if (state.motion !== intro) return;
      intro.onerror = intro.onended = intro.onplaying = null;
      if (!film.src) film.src = poster.dataset.animationStream;
      else if (intro.error) film.currentTime = intro.currentTime;
      state.motion = film;
      if (film.error) film.onerror();
      else if (visiblePreview(state)) resumeStream(state, film);
    };
    intro.src = poster.dataset.animationOpening;
    resumeStream(state, intro);
    return intro;
  }
  function startStream(state, gallerySource) {
    var poster = state.poster;
    if (gallerySource) reserveConnection(state);
    var video = previewVideo(previewRate(poster));
    var opening;
    state.motion = video;
    state.stream = state.requested = true;
    video.loop = video.muted = video.playsInline = true;
    video.disablePictureInPicture = true;
    if (gallerySource) video.setAttribute("aria-hidden", "true");
    else video.setAttribute("aria-label", poster.alt);
    video.onplaying = function () {
      if (state.motion !== video) return;
      video.onplaying = null;
      if (gallerySource) {
        // Leave the original image first so the reader always finds its
        // dimensions, alt text, poster and fallback sources, even mid-play.
        state.host.classList.add("research-card__stream");
        state.host.appendChild(video);
        if (poster.naturalWidth && video.animate && !reducedMotion) {
          video.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-in-out" });
        }
      } else if (opening?.parentElement) opening.replaceWith(video);
      else showMotion(state, video);
      state.playing = true;
      syncBackground();
      preloadNearby();
    };
    video.onerror = function () {
      if (state.motion !== video) return;
      video.onplaying = video.onerror = null;
      video.pause();
      if (gallerySource) {
        // A rejected autoplay can leave a media request running. Release it
        // before requesting the existing responsive animated image instead.
        video.removeAttribute("src");
        video.load();
        video.remove();
        state.host.classList.remove("research-card__stream");
      } else if (state.playing) {
        (opening?.parentElement ? opening : video).replaceWith(poster);
      }
      state.motion = null;
      state.stream = false;
      state.playing = false;
      syncBackground();
      updateAnimation(state);
    };
    if (!gallerySource && poster.dataset.animationOpening) {
      video.preload = "auto";
      opening = openCover(state, video);
      return;
    }
    video.src = gallerySource || poster.dataset.animationStream;
    resumeStream(state, video);
  }
  function loadMotion(state) {
    // The four-case cover is over twenty minutes long. Start at the first
    // decoded frame and use its complete animated image if autoplay fails.
    if (state.poster.dataset.animationStream && !state.requested) {
      startStream(state);
      return;
    }
    // Reuse the reader's fast-start file in a separate, faster card player.
    var gallerySource = !state.requested && galleryStreamURL(state);
    if (gallerySource) {
      startStream(state, gallerySource);
      return;
    }
    // Keep the still visible through the download and first decode. Streaming
    // directly into the card can leave a partially drawn frame on screen.
    var poster = state.poster;
    var motion = document.createElement("img");
    Array.from(poster.attributes).forEach(function (attr) {
      if (!["src", "srcset", "sizes", "loading", "fetchpriority"].includes(attr.name)) {
        motion.setAttribute(attr.name, attr.value);
      }
    });
    motion.dataset.animationPoster = poster.getAttribute("src");
    motion.fetchPriority = "high";
    state.requested = true;
    state.motion = motion;
    function failed() {
      if (state.motion !== motion) return;
      if (state.fallback && motion.getAttribute("src") !== state.fallback) {
        motion.src = state.fallback;
      } else {
        state.failed = true;
        state.motion = null;
        motion.onload = motion.onerror = null;
        motion.removeAttribute("src");
        preloadNearby();
      }
    }
    motion.onerror = failed;
    motion.onload = function () {
      var url = motion.src;
      function ready() {
        if (state.motion !== motion || motion.src !== url || poster.parentElement !== state.host) return;
        motion.onload = motion.onerror = null;
        motion.style.removeProperty("background-image");
        showMotion(state, motion);
        state.playing = true;
        syncBackground();
        preloadNearby();
      }
      if (!motion.decode) { ready(); return; }
      motion.decode().then(ready, function () { if (motion.src === url) failed(); });
    };
    motion.src = sourceFor(state);
  }
  if (animatedPreviews.length) {
    animatedPreviews.forEach(function (img) {
      var state = { host: img.parentElement, poster: img, motion: null,
        source: null, fallback: img.dataset.animationFallback,
        nearby: false, approaching: false, requested: false, failed: false, playing: false };
      previewStates.set(state.host, state);
    });
    if (window.IntersectionObserver) {
      var approachingPreview = new window.IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var state = previewStates.get(entry.target);
          state.nearby = entry.isIntersecting;
          updateAnimation(state);
        });
        syncBackground();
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
    syncBackground();
    preloadNearby();
  });
  document.addEventListener("toggle", function (event) {
    if (!event.target.matches || !event.target.matches("details.project-figures")) return;
    previewStates.forEach(updateAnimation);
    syncBackground();
    if (!event.target.open) return;
    Array.from(event.target.querySelectorAll(selector)).slice(0, 3).forEach(function (img) { prepare(img, "high"); });
  }, true);
})();
