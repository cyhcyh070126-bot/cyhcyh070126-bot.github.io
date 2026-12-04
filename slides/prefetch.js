'use strict';

const prefetchedCovers = new Set();

function prefetchCover(event) {
  const cover = event.currentTarget.dataset.slidesCover;
  if (!cover || prefetchedCovers.has(cover) || navigator.connection?.saveData) return;

  const hint = document.createElement('link');
  if (!hint.relList.supports('prefetch')) return;

  prefetchedCovers.add(cover);
  hint.rel = 'prefetch';
  hint.as = 'image';
  hint.href = cover;
  document.head.append(hint);
}

for (const link of document.querySelectorAll('a[data-slides-cover]')) {
  link.addEventListener('pointerenter', prefetchCover, { once: true });
  link.addEventListener('focus', prefetchCover, { once: true });
  link.addEventListener('pointerdown', prefetchCover, { once: true });
}
