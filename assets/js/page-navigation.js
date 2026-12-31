(function () {
  "use strict";
  // Highlight only the destination of an explicit jump. Keep the original
  // anchor for scrolling, even when its label lives inside the target.
  function arrivalTarget(anchor) {
    if (!anchor) return null;
    if (anchor.matches(".project-list__item")) return anchor.querySelector(".project-list__title");
    if (anchor.matches(".main--home")) return anchor.querySelector(".home-page__title");
    if (anchor.matches("details.project-figures")) return anchor.querySelector(":scope > summary");
    if (anchor.matches(".cv-page > h1 > span[id]")) return anchor.parentElement;
    return anchor.matches(".cv-project__title, .project-list__title, .research-card, " +
      ".home-page > h1, .cv-page > h1, .project-section__heading > :is(h1, h2)") ? anchor : null;
  }
  var arrivalNode;
  var arrivalTimer;
  var arrivalFrame;
  var arrivalObserver;
  function clearArrival() {
    window.clearTimeout(arrivalTimer);
    if (arrivalObserver) arrivalObserver.disconnect();
    arrivalObserver = null;
    if (arrivalNode) arrivalNode.classList.remove("project-arrival");
    arrivalNode = null;
  }
  function markArrival(href) {
    var target;
    try {
      var url = new URL(href, location.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search) return;
      window.cancelAnimationFrame(arrivalFrame);
      clearArrival();
      if (!url.hash) return;
      target = arrivalTarget(document.getElementById(decodeURIComponent(url.hash.slice(1))));
      if (!target) return;
    } catch (_) { return; }
    var isCV = target.matches(".cv-project__title");
    function highlight() {
      arrivalNode = target;
      target.classList.add("project-arrival");
      arrivalTimer = window.setTimeout(clearArrival, isCV ? 4100 : 2600);
    }
    arrivalFrame = window.requestAnimationFrame(function () {
      // Wait for scrolling and nested figure disclosures to reveal the target.
      if (!window.IntersectionObserver) return highlight();
      var observer = new window.IntersectionObserver(function (entries) {
        if (observer !== arrivalObserver || !entries[entries.length - 1].isIntersecting) return;
        observer.disconnect();
        arrivalObserver = null;
        highlight();
      });
      arrivalObserver = observer;
      observer.observe(target);
    });
  }
  document.addEventListener("click", function (event) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    var link = event.target.closest && event.target.closest("a[href]");
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
    markArrival(link.href);
  }, true);
  // Same-page links are handled by the click listener (including keyboard
  // activation). A hash restored by Back/Forward is not a new selection.
  window.addEventListener("popstate", clearArrival);
  window.addEventListener("pagehide", function () {
    window.cancelAnimationFrame(arrivalFrame);
    clearArrival();
  });
  var visit = window.performance?.getEntriesByType?.("navigation")[0];
  if (!visit || visit.type === "navigate") markArrival(location.href);

  // Greedy Navigation owns the toggle and moves links between the two lists.
  // Dismiss the overflow menu without synthesizing a second button click.
  var nav = document.getElementById("site-nav");
  var navToggle = nav && nav.querySelector('button[aria-controls="site-nav-links"]');
  var navLinks = document.getElementById("site-nav-links");
  function closeNav() {
    if (navToggle.getAttribute("aria-expanded") !== "true") return;
    navLinks.classList.add("hidden");
    navToggle.classList.remove("close");
    navToggle.setAttribute("aria-expanded", "false");
  }
  if (navToggle && navLinks) {
    document.addEventListener("click", function (event) {
      if (navToggle.contains(event.target)) return;
      if (!navLinks.contains(event.target) || event.target.closest("a[href]")) closeNav();
    }, true);
    document.addEventListener("focusin", function (event) {
      // Visible links precede the overflow links in the keyboard tab order.
      if (!nav.contains(event.target)) closeNav();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || event.defaultPrevented || navToggle.getAttribute("aria-expanded") !== "true") return;
      if (document.querySelector("dialog[open]")) return;
      closeNav();
      navToggle.focus({ preventScroll: true });
    });
  }

  var button = document.querySelector(".back-to-top");
  if (!button) return;
  var contents = document.querySelector(".page-contents");
  var toggle = contents && contents.querySelector(".page-contents__toggle");
  var panel = contents && contents.querySelector(".page-contents__panel");
  function closeContents() {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }
  if (contents) {
    toggle.addEventListener("click", function () {
      panel.hidden = !panel.hidden;
      toggle.setAttribute("aria-expanded", String(!panel.hidden));
    });
    document.addEventListener("click", function (event) {
      if (!contents.contains(event.target)) closeContents();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !panel.hidden) {
        closeContents();
        toggle.focus();
      }
    });
    contents.addEventListener("focusout", function (event) {
      if (!contents.contains(event.relatedTarget)) closeContents();
    });
    // Handle these anchors before the site's generic smooth-scroll listener.
    panel.addEventListener("click", function (event) {
      var link = event.target.closest("a[href^='#']");
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      var target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      if (window.sitePrepareSection) window.sitePrepareSection(link.href, true);
      event.preventDefault();
      event.stopPropagation();
      closeContents();
      var masthead = document.querySelector(".masthead");
      var offset = masthead ? masthead.getBoundingClientRect().height + 16 : 16;
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
      if (location.hash !== link.hash) window.history.pushState(null, "", link.hash);
      window.scrollTo({
        top: target.getBoundingClientRect().top + window.scrollY - offset,
        behavior: "instant"
      });
    }, true);
  }
  var pending = false;
  function update() {
    var hidden = window.scrollY < Math.max(400, window.innerHeight * 0.65);
    if (button.hidden !== hidden) button.hidden = hidden;
    pending = false;
  }
  function scheduleUpdate() {
    if (!pending) {
      pending = true;
      window.requestAnimationFrame(update);
    }
  }
  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate);
  button.addEventListener("click", function () {
    closeContents();
    if (location.hash) window.history.replaceState(window.history.state, "", location.pathname + location.search);
    var main = document.getElementById("main");
    if (main) {
      main.setAttribute("tabindex", "-1");
      main.focus({ preventScroll: true });
    }
    window.scrollTo({
      top: 0,
      behavior: "instant"
    });
  });
  update();
}());
