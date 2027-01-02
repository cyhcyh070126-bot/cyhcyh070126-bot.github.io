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
  var scriptQuery = window.siteAssets?.["segments.js"] ? "v=" + window.siteAssets["segments.js"] : document.currentScript?.src.split("?")[1] || "";
  var preloading = false;
  var warmCard = null, idlePending = false;
  // Opening a CV group can trigger several screens of native lazy loads.
  // Keep its inline thumbnails until the pictures approach the viewport.
  // The original img src stays available to the reader and older browsers.
  var deferredPictures = new Map();
  function deferPicture(img) {
    if (!window.IntersectionObserver || img.loading !== "lazy" || img.currentSrc ||
        img.dataset.animationSrc || img.id || !folded(img) || img.parentElement.tagName !== "PICTURE") return;
    var source = img.parentElement.querySelector('source[type="image/webp"]');
    var thumb = img.style.backgroundImage.match(/data:image\/webp;base64,[\w+/=]+/);
    if (!source || !source.srcset || !thumb) return;
    deferredPictures.set(img, { source: source, srcset: source.srcset });
    source.srcset = thumb[0];
  }
  function releasePicture(img) {
    var saved = deferredPictures.get(img);
    if (!saved) return;
    saved.source.srcset = saved.srcset;
    deferredPictures.delete(img);
  }
  window.addEventListener("beforeprint", function () {
    deferredPictures.forEach(function (_, img) { if (!folded(img)) releasePicture(img); });
  });
  function reveal(img) {
    if (!img.naturalWidth || deferredPictures.has(img) || /^data:/.test(img.currentSrc)) return;
    var source = img.src;
    var ready = img.decode ? img.decode() : Promise.resolve();
    ready.then(function () {
      if (img.src === source) img.style.removeProperty("background-image");
    }).catch(function () {});
  }
  images.forEach(function (img) {
    deferPicture(img);
    img.addEventListener("load", function () { reveal(img); }, { once: !img.dataset.animationSrc && !deferredPictures.has(img) });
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
  function visiblePreview(state) {
    return state.nearby && document.visibilityState !== "hidden" && !folded(state.host);
  }
  function deferMotion(state) {
    // Defer large animations until the card is actually visible.
    return /\.(?:avif|seek\.mp4)(?:[?#]|$)/i.test(state.poster.dataset.animationSrc);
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
    releasePicture(img);
    img.loading = "eager";
  }
  function galleryStreamURL(state) {
    if (state.clips) return state.combined || state.clips[state.clip];
    var link = state.poster.closest(".research-card > a[href]");
    var file = link && link.getAttribute("href");
    return /^\/images\/research\/[\w.-]+\.gif$/i.test(file) ? file.replace(/\.gif$/i, ".seek.mp4") : null;
  }
  // Keep just one upcoming native video. Its element becomes the actual
  // player on entry, without fetching a second URL or playing off screen.
  function warmNextCard() {
    idlePending = false;
    if (document.visibilityState === "hidden" || limited() || navigator.onLine === false ||
        !window.IntersectionObserver) return;
    var candidate, distance = Infinity;
    for (var state of previewStates.values()) {
      if (!state.clips || folded(state.host)) continue;
      if (visiblePreview(state) && !state.failed && (!state.playing ||
          state.motion?.readyState < 3)) return;
      if (visiblePreview(state) && state.stream && slowConnection()) {
        var movie = state.motion, safe = false;
        for (var k = 0; k < movie.buffered.length; k++) {
          if (movie.buffered.start(k) <= movie.currentTime &&
              movie.buffered.end(k) >= Math.min(movie.duration - 0.05,
                movie.currentTime + 8 * movie.playbackRate)) safe = true;
        }
        if (!safe) return;
      }
      if (!state.approaching || state.nearby || state.requested || state.failed || state.motion ||
          canShare(state)) continue;
      var top = state.host.getBoundingClientRect().top;
      if (top >= window.innerHeight && top < distance) {
        candidate = state;
        distance = top;
      }
    }
    if (!candidate || warmCard) return;
    var video = previewVideo(previewRate(candidate.poster));
    warmCard = {state: candidate, video: video};
    video.preload = "metadata";
    video.fetchPriority = "low";
    video.src = galleryStreamURL(candidate);
  }
  function preloadNearby() {
    if (warmCard && (!warmCard.state.approaching || folded(warmCard.state))) {
      releaseVideo(warmCard.video);
      warmCard = null;
    }
    if (preloading || limited() || document.visibilityState === "hidden") return;
    if (!warmCard && !idlePending && Array.from(previewStates.values()).some(function (s) {
      return s.clips && s.approaching && !s.nearby && !s.motion && !folded(s.host);
    })) {
      idlePending = true;
      if (window.requestIdleCallback) window.requestIdleCallback(warmNextCard, {timeout: 500});
      else window.setTimeout(warmNextCard, 80);
    }

    if (slowConnection()) return;
    var next = null;
    var nearest = Infinity;
    for (var state of previewStates.values()) {
      if (state.nearby && !folded(state.host) && !state.failed && !state.playing) return;
      if (!state.approaching || state.nearby || state.requested || folded(state.host)) continue;
      if (state.poster.dataset.animationAfter || state.poster.dataset.animationPreload === "visible" || deferMotion(state) || galleryStreamURL(state)) continue;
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
    hint.href = next.poster.dataset.animationSrc;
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
    }, { rootMargin: "400px 0px 600px" });
    images.forEach(function (img) { nearby.observe(img); });
  }
  // Reuse the real picture and its responsive srcset. Only look one more
  // screen ahead, behind visible media and without opening a closed group.
  var upcoming = new Map(), picturesPending = false;
  function warmPictures() {
    picturesPending = false;
    if (document.visibilityState === "hidden" || slowConnection() || navigator.onLine === false) return;
    for (var state of previewStates.values()) {
      if (visiblePreview(state) && !state.failed &&
          (!state.playing || state.motion?.readyState < 3)) return;
    }
    var budget = 2;
    for (var img of images) {
      if (!upcoming.has(img) || folded(img)) continue;
      var pending = deferredPictures.has(img);
      if (pending) prepare(img, "low");
      if (pending || !img.complete || /^data:/.test(img.currentSrc)) {
        if (--budget === 0) break;
      }
    }
  }
  function queuePictures() {
    if (picturesPending || !upcoming.size || slowConnection() || document.visibilityState === "hidden") return;
    picturesPending = true;
    if (window.requestIdleCallback) window.requestIdleCallback(warmPictures, {timeout: 700});
    else window.setTimeout(warmPictures, 120);
  }
  if (deferredPictures.size) {
    var pictureObserver = new window.IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) upcoming.set(entry.target, true);
        else upcoming.delete(entry.target);
      });
      queuePictures();
    }, {rootMargin: "0px 0px 1500px"});
    deferredPictures.forEach(function (_, img) {
      pictureObserver.observe(img);
      img.addEventListener("load", function () {
        if (!deferredPictures.has(img) && !/^data:/.test(img.currentSrc)) queuePictures();
      });
    });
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
    if (visible && state.gifPending && navigator.onLine !== false) {
      showCardGif(state);
      return;
    }
    // A failed connection may have returned while this card was folded.
    if (visible && state.retryPending && navigator.onLine !== false) {
      state.retryPending = state.failed = false;
      startStream(state, galleryStreamURL(state));
      return;
    }
    // Keep the same image and source once playback starts so the browser can
    // continue from its current frame if the figure comes back into view.
    if (state.motion) {
      state.motion.fetchPriority = visible ? "high" : "low";
      if (state.stream) {
        state.motion.preload = visible ? "auto" : "metadata";
        if (!visible) {
          state.motion.pause();
          if (state.next) state.next.preload = "metadata";
        }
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
      if (diagram && !state.clips) return prepareDiagram(state, diagram);
      if (diagram) prepare(diagram, "high");
    }
    // MP4 cards start immediately. Defer only legacy animated images.
    if (!state.clips && !state.requested && deferMotion(state)) {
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
    return /(?:_workflow(?:_web)?|_pinn_prediction)\.seek\.mp4$/i.test(poster.dataset.animationSrc) ? 2 : 1;
  }
  function previewVideo(rate) {
    var video = document.createElement("video");
    video.defaultMuted = video.muted = true;
    video.playsInline = video.disablePictureInPicture = true;
    video.defaultPlaybackRate = video.playbackRate = rate;
    return video;
  }
  function resumeStream(state, video) {
    var started = video.play();
    if (!started) return;
    started.catch(function (error) {
      // Leaving the viewport can interrupt play before the first frame.
      if (error.name === "AbortError" || state.motion !== video) return;
      if (state.clips && error.name === "NotAllowedError") {
        // A tap just after arrival may already be enough. Don't download
        // both formats while waiting for it.
        state.blocked = true;
        video.preload = "none";
        if (!reducedMotion && !state.blockTimer) {
          state.blockTimer = window.setTimeout(function () {
            state.blockTimer = null;
            if (state.motion === video && state.blocked && video.paused) video.onerror();
          }, 450);
        }
      } else if (video.onerror) video.onerror();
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
      if (state === current || !state.stream || state.parked || state.shared) return;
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
  function releaseVideo(video) {
    video.onwaiting = video.onstalled = video.onprogress = video.oncanplay = null;
    video.onplaying = video.onerror = video.ontimeupdate = video.onended = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.remove();
  }
  // Keep the poster and link usable while a retry waits for visibility.
  function retryPreview(state) {
    if (!state.failed || state.motion) return;
    state.retryPending = true;
    updateAnimation(state);
  }
  // Fallback only. The image itself contains the card-speed frame delays.
  // Keep the original link and poster metadata for the full-speed reader.
  function showCardGif(state) {
    state.gifPending = false;
    state.combined = null; // GIF fallback still uses the original chapters.
    var poster = state.poster;
    var url = state.clips[state.clip].replace(/\.seek\.mp4$/i, ".card.gif");
    if (!poster.dataset.animationPoster) poster.dataset.animationPoster = poster.getAttribute("src");
    state.failed = false;
    state.motion = poster;
    state.retryTime = 0;
    poster.onerror = function () {
      poster.onload = poster.onerror = null;
      state.motion = null;
      state.failed = true;
      state.playing = false;
      poster.src = poster.dataset.animationPoster;
      syncBackground();
    };
    poster.onload = function () {
      poster.onload = poster.onerror = null;
      state.playing = true;
      syncBackground();
      if (state.clips.length < 2) return;
      // GIF images have no ended event. Wait for a complete viewing interval
      // before starting the next chapter, and never fetch it off screen.
      var seconds = Number((state.host.dataset.clipSeconds || "").split(/\s+/)[state.clip]);
      if (!(seconds > 0)) return;
      window.setTimeout(function () {
        if (state.motion !== poster) return;
        state.clip = (state.clip + 1) % state.clips.length;
        state.retried = false;
        state.motion = null;
        state.failed = true;
        retryPreview(state);
      }, Math.round(seconds * 1000 / previewRate(poster)));
    };
    poster.src = url;
  }
  // Each Projects card plays the same files as its CV figures. Warm just the
  // next chapter near the boundary and leave the last frame up until it plays.
  function nextClip(state, video) {
    var index = (state.clip + 1) % state.clips.length;
    video.ontimeupdate = function () {
      if (limited() || !visiblePreview(state) || !Number.isFinite(video.duration)) return;
      var ranges = video.buffered, end = video.currentTime;
      for (var k = 0; ranges && k < ranges.length; k++) {
        if (ranges.start(k) <= video.currentTime && ranges.end(k) >= video.currentTime) {
          end = ranges.end(k);
          break;
        }
      }
      var remaining = (video.duration - video.currentTime) / video.playbackRate;
      var ahead = (end - video.currentTime) / video.playbackRate;
      var complete = end >= video.duration - 0.1;
      // Wall-clock seconds at the card's actual rate. A weak link gets a
      // longer runway only once this chapter is safe. Unknown links keep
      // the original lead unless buffering is falling behind.
      var slow = slowConnection();
      var lead = slow ? 24 : connection && connection.downlink >= 10 ? 8 : 15;
      if (ranges && !complete && (slow || ahead < Math.min(5, remaining))) return;
      if (remaining > lead) return;
      // Resume the same pending chapter after the card returns to the viewport.
      if (state.next) {
        if (state.next.preload !== "auto") state.next.preload = "auto";
        return;
      }
      var next = state.next = previewVideo(video.defaultPlaybackRate);
      next.preload = "auto";
      next.src = state.clips[index];
    };
    video.onended = function () {
      if (state.motion !== video) return;
      video.ontimeupdate = video.onended = null;
      state.clip = index;
      state.retried = false;
      startStream(state, state.clips[index], state.next);
    };
  }
  // Only keep a short-lived hint in the tab. The browser owns all video bytes.
  function rememberPlayback(state, video, source) {
    var last = -1;
    function remember() {
      var chapter = state.combined && video.currentTime >= parseFloat(state.host.dataset.clipSeconds) ? 1 : 0;
      if (chapter === last) return;
      last = chapter;
      var key = state.combined ? state.clips[chapter] : source;
      try {
        sessionStorage.setItem("played:" + key, JSON.stringify({at: Date.now(), combined: state.shared ? undefined : state.combined}));
      } catch (_) {}
    }
    remember();
    if (state.combined) video.ontimeupdate = remember;
  }
  function canShare(state) {
    if (!window.MediaSource || !state.clips || state.clips.length !== (state.combined ? 2 : 1)) return false;
    return state.clips.some(function (clip) {
      var recent;
      try { recent = JSON.parse(sessionStorage.getItem("played:" + clip)); } catch (_) {}
      return recent && recent.at <= Date.now() && Date.now() - recent.at < 600000 && !!recent.combined !== !!state.combined;
    });
  }
  function reuseChapter(state, video, source) {
    if (!canShare(state)) return false;
    var index = state.clips.map(function (clip) {
      return clip.replace("/images/research/", "/assets/seek-previews/").replace(/\.seek\.mp4$/, ".json");
    });
    function native() {
      if (state.motion !== video) return;
      state.shared = null;
      var at = video.currentTime;
      video.onloadedmetadata = function () {
        if (at > 0 && at < video.duration) video.currentTime = at;
        if (state.playing) rememberPlayback(state, video, source);
      };
      video.src = source;
      if (visiblePreview(state)) resumeStream(state, video);
    }
    state.shared = true;
    import("/research-viewer/segments.js?" + scriptQuery).then(function (module) {
      if (state.motion !== video) return;
      video.onloadedmetadata = function () {
        if (visiblePreview(state)) resumeStream(state, video);
      };
      state.shared = module.startStream(video, source, index[0], native, null, true,
        state.combined ? {urls: state.clips, second: index[1]} : null);
    }).catch(native);
    return true;
  }
  function startStream(state, source, next) {
    var poster = state.poster;
    if (warmCard && warmCard.state === state) {
      next = warmCard.video;
      warmCard = null;
      next.fetchPriority = "high";
    }
    reserveConnection(state);
    var video = next && !next.error ? next : previewVideo(previewRate(poster));
    if (next && next.error) releaseVideo(next);
    state.next = null;
    state.motion = video;
    state.stream = state.requested = true;
    video.loop = !!state.combined || !state.clips || state.clips.length === 1;
    if (!video.loop) nextClip(state, video);
    video.setAttribute("aria-hidden", "true");
    // A request can hang without an error. Watch only the first frame;
    // progressing transfers, offscreen cards and paused tabs are left alone.
    var startup;
    function watchStart() {
      if (startup) window.clearTimeout(startup);
      if (state.motion !== video || !visiblePreview(state) || video.paused) return;
      startup = window.setTimeout(function () {
        startup = null;
        if (state.motion !== video || !visiblePreview(state) || video.paused ||
            video.readyState >= 3 || video.currentTime > 0 || navigator.onLine === false) return;
        if (state.shared?.fallback) state.shared.fallback();
        else if (!state.shared && video.onerror) video.onerror();
      }, 8000);
    }
    if (state.clips) {
      video.oncanplay = function () {
        if (state.motion === video && video.paused && !video.ended &&
            !state.blocked && visiblePreview(state)) resumeStream(state, video);
      };
      video.onwaiting = video.onstalled = function () { if (!startup) watchStart(); };
      video.onprogress = function () { if (startup && !state.shared) watchStart(); };
    }
    video.onplaying = function () {
      if (state.motion !== video) return;
      if (startup) window.clearTimeout(startup);
      video.onwaiting = video.onstalled = null;
      video.onprogress = function () {
        if (!warmCard && !idlePending && visiblePreview(state) && slowConnection()) preloadNearby();
      };
      video.onplaying = null;
      if (!state.shared || state.combined) rememberPlayback(state, video, source);
      state.blocked = false;
      if (poster.dataset.animationPoster) poster.src = poster.dataset.animationPoster;
      if (state.shown) releaseVideo(state.shown);
      // Keep the still in the layout for sizing, accessible text and the reader.
      state.host.classList.add("research-card__stream");
      state.host.appendChild(video);
      state.shown = video;
      if (!state.playing && poster.naturalWidth && video.animate && !reducedMotion) {
        video.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-in-out" });
      }
      state.playing = true;
      syncBackground();
      preloadNearby();
      queuePictures();
    };
    video.onerror = function () {
      if (state.motion !== video) return;
      if (startup) window.clearTimeout(startup);
      startup = null;
      if (state.shared?.fallback) return state.shared.fallback();
      if (state.clips) {
        state.retryTime = video.currentTime || state.retryTime || 0;
        state.decodeError = state.blocked || video.error?.code === 3;
      }
      releaseVideo(video);
      if (state.next) releaseVideo(state.next);
      if (state.shown && state.shown !== video) releaseVideo(state.shown);
      state.host.classList.remove("research-card__stream");
      state.next = state.shown = state.motion = state.parked = null;
      state.stream = state.playing = state.blocked = false;
      syncBackground();
      if (state.clips) {
        state.failed = true;
        if (state.retried || state.decodeError) {
          state.gifPending = true;
          updateAnimation(state);
        } else if (navigator.onLine !== false) {
          state.retried = true;
          state.retryTimer = window.setTimeout(function () {
            state.retryTimer = null;
            retryPreview(state);
          }, 1500);
        }
        preloadNearby();
      } else updateAnimation(state);
    };
    if (!video.src && reuseChapter(state, video, source)) return;
    if (!video.src) {
      // play() starts the download. A blocked autoplay need not fetch metadata.
      video.preload = "none";
      video.src = source;
    }
    if (state.retryTime) {
      video.currentTime = state.retryTime;
      state.retryTime = 0;
    }
    if (visiblePreview(state)) resumeStream(state, video);
  }
  function loadMotion(state) {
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
    motion.src = poster.dataset.animationSrc;
  }
  if (animatedPreviews.length) {
    animatedPreviews.forEach(function (img) {
      var state = { host: img.parentElement, poster: img, motion: null,
        fallback: img.dataset.animationFallback,
        nearby: false, approaching: false, requested: false, failed: false, playing: false };
      if (/^\/images\/research\/[\w-]+\.seek\.mp4$/i.test(img.dataset.animationSrc)) {
        var rest = (img.dataset.animationNext || "").split(/\s+/).filter(function (url) {
          return /^\/images\/research\/[\w-]+\.seek\.mp4$/i.test(url);
        });
        state.combined = state.host.dataset && state.host.dataset.combined;
        state.clips = [img.dataset.animationSrc].concat(rest);
        state.clip = 0;
      }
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
      }, { rootMargin: "0px 0px 800px" });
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
  function retryBlocked() {
    previewStates.forEach(function (state) {
      if (state.blocked && state.motion && visiblePreview(state)) resumeStream(state, state.motion);
    });
  }
  document.addEventListener("click", retryBlocked, true);
  document.addEventListener("keydown", retryBlocked, true);
  window.addEventListener("online", function () {
    previewStates.forEach(function (state) {
      if (!state.clips || !state.failed) return;
      if (state.gifPending) return updateAnimation(state);
      window.clearTimeout(state.retryTimer);
      state.retryTimer = null;
      state.retried = true;
      retryPreview(state);
    });
  });
  document.addEventListener("visibilitychange", function () {
    previewStates.forEach(updateAnimation);
    syncBackground();
    preloadNearby();
    queuePictures();
  });
  window.addEventListener("pageshow", function (event) {
    if (!event.persisted) return;
    previewStates.forEach(updateAnimation);
    preloadNearby();
  });
  document.addEventListener("toggle", function (event) {
    if (!event.target.matches || !event.target.matches("details.project-figures")) return;
    previewStates.forEach(updateAnimation);
    syncBackground();
    if (!event.target.open) return;
    Array.from(event.target.querySelectorAll(selector)).slice(0, 3).forEach(function (img) {
      if (!deferredPictures.has(img)) prepare(img, "high");
    });
  }, true);
})();
