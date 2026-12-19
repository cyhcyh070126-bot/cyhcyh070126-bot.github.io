// Navigation, appearance and profile controls on Home, CV and Projects.
// This runs after parsing. Anchor offsets are supplied by main.scss.
(() => {
  'use strict';
  const root = document.documentElement;
  const masthead = document.querySelector('.masthead');
  const nav = document.getElementById('site-nav');
  const button = nav.querySelector('button');
  const visible = nav.querySelector('.visible-links');
  const overflow = nav.querySelector('.hidden-links');
  const tail = visible.querySelector('.persist.tail');
  const sidebar = document.querySelector('.sidebar');
  const footer = document.querySelector('.page__footer');
  const profile = document.querySelector('.author__urls-wrapper');
  const follow = profile?.querySelector('button');
  const links = profile?.querySelector('.author__urls');
  const theme = document.getElementById('theme-toggle');
  const icon = document.getElementById('theme-icon');
  function syncIcon() {
    const dark = root.dataset.theme === 'dark';
    icon.classList.toggle('fa-moon', dark);
    icon.classList.toggle('fa-sun', !dark);
  }
  function toggleTheme() {
    const dark = root.dataset.theme !== 'dark';
    if (dark) root.dataset.theme = 'dark';
    else root.removeAttribute('data-theme');
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (_) {}
    syncIcon();
  }
  // The initial preference and system/storage listeners live in the head.
  syncIcon();
  theme.addEventListener('click', toggleTheme);
  theme.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggleTheme();
    }
  });

  function setMenu(open) {
    button.classList.toggle('close', open);
    button.setAttribute('aria-expanded', String(open));
    overflow.classList.toggle('hidden', !open);
  }
  button.addEventListener('click', () => setMenu(overflow.classList.contains('hidden')));

  function setProfile(open) {
    follow.classList.toggle('open', open);
    follow.setAttribute('aria-expanded', String(open));
    // Remove the override on close so the desktop media query stays in control.
    links.style.display = open ? 'block' : '';
    if (open && links.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      links.animate([{opacity: 0}, {opacity: 1}], {duration: 180});
    }
  }
  if (follow && links) {
    follow.setAttribute('aria-expanded', 'false');
    follow.addEventListener('click', () => setProfile(!follow.classList.contains('open')));
    document.addEventListener('click', event => {
      if (follow.classList.contains('open') && !profile.contains(event.target)) setProfile(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return;
      if (follow.classList.contains('open')) {
        setProfile(false);
        follow.focus();
      }
    });
  }

  // Read natural inline line breaks for the homepage hover effect in one
  // layout pass, and only repeat on font changes or a new column width.
  const intro = document.querySelector('.home-page');
  const introLinks = Array.from(document.querySelectorAll('.home-page > p:nth-of-type(-n+5) a'),
    link => ({link, label: link.textContent}));
  let measuredWidth = -1;
  function wrapLinks(width) {
    if (!introLinks.length || width === measuredWidth) return;
    measuredWidth = width;
    for (const {link, label} of introLinks) {
      link.classList.add('inline-wrapped-link');
      link.textContent = label;
    }
    const range = document.createRange();
    const fragments = introLinks.map(({link, label}) => {
      const lines = [];
      for (const word of label.matchAll(/\S+/g)) {
        range.setStart(link.firstChild, word.index);
        range.setEnd(link.firstChild, word.index + word[0].length);
        const box = range.getBoundingClientRect();
        let line = lines[lines.length - 1];
        if (!line || Math.abs(line.top - box.top) > 1) {
          line = {top: box.top, left: box.left, words: []};
          lines.push(line);
        }
        line.right = box.right;
        line.words.push(word[0]);
      }
      const result = document.createDocumentFragment();
      lines.forEach((line, index) => {
        if (index) result.append(' ');
        const span = document.createElement('span');
        span.className = 'inline-link-line';
        span.textContent = line.words.join(' ');
        span.style.width = (line.right - line.left) + 'px';
        result.append(span);
      });
      return result;
    });
    introLinks.forEach(({link}, i) => link.replaceChildren(fragments[i]));
  }

  let frame = 0;
  let availableWidth = -1;
  function fitMenu(width) {
    if (width === availableWidth) return;
    availableWidth = width;
    while (overflow.firstElementChild) visible.insertBefore(overflow.firstElementChild, tail);
    button.classList.add('hidden');
    if (visible.getBoundingClientRect().width > width) {
      button.classList.remove('hidden');
      const space = width - button.getBoundingClientRect().width - 12;
      const items = Array.from(visible.querySelectorAll(':scope > :not(.persist)'));
      while (items.length && visible.getBoundingClientRect().width > space) overflow.prepend(items.pop());
    }
    const count = overflow.childElementCount;
    button.setAttribute('count', count);
    if (!count) {
      button.classList.add('hidden');
      setMenu(false);
    }
  }
  function layout() {
    frame = 0;
    fitMenu(nav.getBoundingClientRect().width);
    const height = masthead.getBoundingClientRect().height;
    const compact = follow?.getClientRects().length;
    const footerStyle = getComputedStyle(footer);
    const footerHeight = footer.getBoundingClientRect().height +
      parseFloat(footerStyle.marginTop) + parseFloat(footerStyle.marginBottom);
    const introWidth = intro?.clientWidth;
    if (!compact && follow?.classList.contains('open')) setProfile(false);
    root.style.setProperty('--site-scroll-offset', (height + 16) + 'px');
    document.body.style.paddingTop = height + 'px';
    document.body.style.paddingBottom = '0';
    document.body.style.marginBottom = footerHeight + 'px';
    if (sidebar) sidebar.style.paddingTop = compact ? '' : height + 'px';
    wrapLinks(introWidth);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(layout);
  }
  function refreshFonts() {
    measuredWidth = availableWidth = -1;
    schedule();
  }
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  document.fonts?.addEventListener('loadingdone', refreshFonts);
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(schedule);
    for (const element of [nav, masthead, footer, intro]) if (element) observer.observe(element);
  }
  layout();
})();
