/* Warm native navigation caches without intercepting clicks or changing URLs. */
(function () {
  "use strict";
  function destination(href, current) {
    try {
      var here = new URL(current);
      var url = new URL(href, here);
      if (url.origin !== here.origin || !/^https?:$/.test(url.protocol)) return null;
      url.hash = "";
      if (url.pathname === here.pathname && url.search === here.search) return null;
      if (["/", "/cv/", "/projects/"].includes(url.pathname)) return { url: url.href, type: "document" };
      if (url.pathname === "/research-viewer/") return { url: url.href, type: "reader" };
      // The cards have responsive previews. Leave their full-resolution
      // originals to the reader, including links reached through search.
      if (/^\/(?:files|images)\/research\//i.test(url.pathname)) return null;
      // Only the reader warm-up should request these documents, so keyboard
      // search selection and touch scrolling don't prefetch raw files.
      if (/^\/files\/Yanghao_Chen_(?:CV|Personal_Statement|Research_Statement)\.pdf$/i.test(url.pathname)) return null;
      if (/^\/(images|files)\//.test(url.pathname) && /\.(png|jpe?g|gif|webp|svg|pdf)$/i.test(url.pathname)) {
        return { url: url.href, type: "asset" };
      }
    } catch (_) { /* Invalid or non-navigation link. */ }
    return null;
  }
  function imageDestination(item, current) {
    try {
      var here = new URL(current);
      var url = new URL(item.src, here);
      if (url.origin !== here.origin || !/^https?:$/.test(url.protocol) ||
          !/^\/(?:images|assets\/icons)\//.test(url.pathname)) return null;
      if (/\.(?:gif|avif|mp4)$|\.display-motion(?:-[-\w]+)?\.webp$/i.test(url.pathname)) return null;
      return { src: url.href, srcset: item.srcset || "", sizes: item.sizes || "" };
    } catch (_) { return null; }
  }
  if (typeof module !== "undefined" && module.exports) module.exports = { destination: destination, imageDestination: imageDestination };
  if (typeof document === "undefined") return;
  var connection = navigator.connection;
  function constrained() {
    return connection && (connection.saveData || /(^|-)2g$/.test(connection.effectiveType));
  }
  var warmed = new Set();
  var connected = new Set();
  var assetCount = 0;
  var readerCount = 0;
  function connect(href) {
    if (constrained()) return;
    try {
      var url = new URL(href, location.href);
      if (url.origin === new URL(location.href).origin || url.protocol !== "https:" || connected.has(url.origin) || connected.size >= 4) return;
      connected.add(url.origin);
      var hint = document.createElement("link");
      hint.rel = "preconnect";
      hint.href = url.origin;
      document.head.appendChild(hint);
    } catch (_) { /* Native navigation still handles invalid links. */ }
  }
  function warm(href) {
    if (window.sitePrepareSection) window.sitePrepareSection(href, false);
    if (constrained()) return;
    var item = destination(href, location.href);
    if (!item) { connect(href); return; }
    var readerFile = item.type === "reader" && new URL(new URL(item.url).searchParams.get("file") || "", location.href);
    if (readerFile && readerFile.origin === location.origin && /^\/images\/research\/[^/]+\.gif$/i.test(readerFile.pathname)) {
      // Warm only the small player module. A hover must never fetch the movie.
      var player = new URL("/research-viewer/motion.js", item.url);
      var revision = new URL(item.url).searchParams.get("v");
      if (revision) player.searchParams.set("v", revision);
      if (!warmed.has(player.href)) {
        warmed.add(player.href);
        var playerHint = document.createElement("link");
        playerHint.rel = "modulepreload"; playerHint.href = player.href;
        playerHint.setAttribute("fetchpriority", "low");
        document.head.appendChild(playerHint);
      }
    }
    if (readerFile && readerFile.origin === new URL(location.href).origin && /^\/files\/(?:research\/[^/]+|Yanghao_Chen_(?:CV|Research_Statement|Personal_Statement))\.pdf$/i.test(readerFile.pathname)) {
      // Match the exact URL used by fetch() in the reader, including the CV
      // revision. This shares the asset budget and never prefetches a gallery.
      readerFile.hash = "";
      if (assetCount < 8 && !warmed.has(readerFile.href)) {
        warmed.add(readerFile.href);
        assetCount++;
        var documentHint = document.createElement("link");
        documentHint.rel = "prefetch";
        documentHint.href = readerFile.href;
        documentHint.setAttribute("fetchpriority", "low");
        document.head.appendChild(documentHint);
      }
      // Only a PDF intent warms the PDF engine; GIF/PNG readers never pay this cost.
      ["pdf.min.mjs", "pdf.worker.min.mjs", "pdf_viewer.mjs", "pdf_viewer.css"].forEach(function (file) {
        var asset = new URL("/assets/vendor/pdfjs-5.6.205/" + file, location.href).href;
        if (warmed.has(asset)) return;
        warmed.add(asset);
        var pdfHint = document.createElement("link");
        pdfHint.rel = "prefetch"; pdfHint.href = asset;
        pdfHint.setAttribute("fetchpriority", "low");
        document.head.appendChild(pdfHint);
      });
    }
    if (warmed.has(item.url) || (item.type === "asset" && assetCount >= 8) || (item.type === "reader" && readerCount >= 4)) return;
    warmed.add(item.url);
    if (item.type === "asset") assetCount++;
    if (item.type === "reader") {
      readerCount++;
      var reader = new URL(item.url), script = new URL("/research-viewer/reader.js", reader);
      if (reader.searchParams.get("v")) script.searchParams.set("v", reader.searchParams.get("v"));
      if (!warmed.has(script.href)) {
        warmed.add(script.href);
        var moduleHint = document.createElement("link");
        moduleHint.rel = "modulepreload"; moduleHint.href = script.href;
        moduleHint.setAttribute("fetchpriority", "low");
        document.head.appendChild(moduleHint);
      }
    }
    var hint = document.createElement("link");
    hint.rel = "prefetch";
    hint.href = item.url;
    hint.setAttribute("fetchpriority", "low");
    document.head.appendChild(hint);
  }
  window.siteWarmLink = warm;
  function intent(event) {
    var link = event.target.closest && event.target.closest("a[href]");
    // research-files.js owns figure intent and targets the reader URL only.
    if (link && link.matches && link.matches(".research-card > a[href]")) return;
    if (link && !(link.closest && link.closest("details.project-figures:not([open])")) &&
        !link.hasAttribute("download") && !link.hasAttribute("data-no-prefetch")) warm(link.href);
  }
  document.addEventListener("pointerover", intent, { passive: true });
  document.addEventListener("pointerdown", intent, { passive: true });
  document.addEventListener("focusin", intent);
  function warmPages() {
    if (document.visibilityState === "hidden") return;
    ["/", "/cv/", "/projects/"].forEach(warm);
  }
  // Warm route documents independently of the lower-priority image queue below.
  if (window.requestIdleCallback) window.requestIdleCallback(warmPages, { timeout: 1500 });
  else window.setTimeout(warmPages, 600);

  // Warm the actual responsive display files, not just the other pages' HTML.
  // Current-page images are already prepared by section-images.js; avoid duplicates.
  var manifest = document.getElementById && document.getElementById("site-navigation-images");
  if (!manifest || typeof Image === "undefined") return;
  var queue;
  try { queue = JSON.parse(manifest.textContent).map(function (item) { return imageDestination(item, location.href); }).filter(Boolean); }
  catch (_) { return; }
  function imageKey(item) { return item.src + "|" + item.srcset + "|" + item.sizes; }
  var currentImages = Array.from(document.querySelectorAll("img[src]"));
  var foldedSources = new Set(currentImages.filter(function (img) {
    return img.closest && img.closest("details.project-figures:not([open])");
  }).map(function (img) { return img.src; }));
  var current = new Set(currentImages.map(function (img) {
    var picture = img.closest && img.closest("picture");
    var source = picture && picture.querySelector('source[type="image/webp"]');
    var responsive = source || img;
    return imageKey({ src: img.src, srcset: responsive.getAttribute ? responsive.getAttribute("srcset") || "" : "", sizes: responsive.getAttribute ? responsive.getAttribute("sizes") || "" : "" });
  }));
  var seen = new Set();
  queue = queue.filter(function (item) {
    var key = imageKey(item);
    // Visible images are handled by section-images; alternate sizes must not
    // bypass a closed ancestor just because they came from another page.
    if (current.has(key) || foldedSources.has(item.src) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  var active = 0;
  var pageLoaded = document.readyState === "complete";
  function pumpImages() {
    if (!pageLoaded || constrained() || (connection && connection.effectiveType === "3g") || document.visibilityState === "hidden") return;
    while (active < 2 && queue.length) {
      var item = queue.shift();
      var img = new Image();
      active++;
      img.fetchPriority = "low";
      img.decoding = "async";
      img.onload = img.onerror = function () {
        this.onload = this.onerror = null;
        active--;
        pumpImages();
      };
      if (item.srcset) { img.sizes = item.sizes; img.srcset = item.srcset; }
      img.src = item.src;
    }
  }
  function scheduleImages() {
    pageLoaded = true;
    if (window.requestIdleCallback) window.requestIdleCallback(pumpImages, { timeout: 1500 });
    else window.setTimeout(pumpImages, 100);
  }
  document.addEventListener("visibilitychange", pumpImages);
  if (document.readyState === "complete") scheduleImages();
  else window.addEventListener("load", scheduleImages, { once: true });
})();
