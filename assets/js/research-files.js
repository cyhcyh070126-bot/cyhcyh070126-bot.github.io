/* Read the existing CV figure order. Keep original hrefs for native link actions. */
export function collectResearchFiles(root) {
  const groups = {};
  let project;
  root.querySelectorAll('.cv-project, .research-card').forEach(node => {
    if (node.classList.contains('cv-project')) {
      project = node.querySelector('.cv-project__title[id]')?.id;
      if (project) groups[project] = [];
      return;
    }
    const link = node.querySelector(':scope > a[href]');
    const image = link?.querySelector('img, video');
    if (!project || !link || !image) return;
    const file = link.getAttribute('href');
    if (!/^\/(files|images)\/research\/[^?#]+\.(pdf|png|webp|gif|jpe?g|svg|mp4)$/i.test(file)) return;
    const source = image.getAttribute('data-animation-src');
    const animation = /\.gif$/i.test(file) && /^\/images\/research\/[^/?#%\\]+\.(?:webp|avif)$/i.test(source || '') ? source : undefined;
    const width = Number(image.getAttribute('data-animation-width'));
    const originalWidth = Number(image.getAttribute('width'));
    const originalHeight = Number(image.getAttribute('height'));
    // Carry the card's alternate encoding, never its compact rendition or a duplicate GIF.
    const fallback = image.getAttribute('data-animation-fallback');
    groups[project].push({file, image:link.dataset?.readerImage || image.getAttribute('data-animation-poster') || image.getAttribute('poster') || image.getAttribute('src'),
      animation, animationFallback:animation && fallback!==animation && /^\/images\/research\/[^/?#%\\]+\.webp$/i.test(fallback || '') ? fallback : undefined,
      animationWidth:animation && Number.isInteger(width) && width>0 && width<=16384 ? width : undefined,
      originalWidth:/\.(?:gif|seek\.mp4)$/i.test(file) && Number.isInteger(originalWidth) && originalWidth>0 && originalWidth<=16384 ? originalWidth : undefined,
      originalHeight:/\.(?:gif|seek\.mp4)$/i.test(file) && Number.isInteger(originalHeight) && originalHeight>0 && originalHeight<=16384 ? originalHeight : undefined,
      title:node.querySelector('strong')?.textContent || image.alt, anchor:node.id || project, link});
  });
  return groups;
}

const groups = collectResearchFiles(document);
if (Object.keys(groups).length) {
  const entries = new Map();
  Object.entries(groups).forEach(([project, figures]) => figures.forEach(entry => entries.set(entry.link, {...entry, project})));
  const script = Array.from(document.scripts).find(s => s.src.includes('/assets/js/research-files.js'));
  const version = window.siteRevision || (script && new URL(script.src).searchParams.get('v'));
  function readerUrl(entry) {
    const url = new URL('/research-viewer/', location.origin);
    url.searchParams.set('project', entry.project);
    url.searchParams.set('file', entry.file);
    url.searchParams.set('from', 'cv');
    if (version) url.searchParams.set('v', version);
    return url.href;
  }
  // Only a visible link under the pointer or keyboard focus prepares its
  // reader. Opening the group and scrolling past it do not fetch a PDF.
  function prepareReader(event) {
    if (document.hidden || event.pointerType === 'touch' ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.type === 'pointerdown' && event.button !== 0) return;
    const link = event.target.closest?.('.research-card > a[href]');
    const entry = entries.get(link);
    if (!entry || link.isConnected === false || link.closest('details.project-figures:not([open])')) return;
    if (event.type === 'focusin' && !link.matches(':focus-visible')) return;
    if (/\.pdf$/i.test(entry.file) && link.hasAttribute?.('data-no-prefetch')) return;
    window.siteWarmLink?.(readerUrl(entry));
  }
  ['pointerover', 'pointerdown', 'focusin'].forEach(name =>
    document.addEventListener(name, prepareReader, {passive:true}));
  document.addEventListener('click', event => {
    const link = event.target.closest?.('.research-card > a[href]');
    const entry = entries.get(link);
    if (!entry || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    // Reuse this tab's ordered metadata; no image/PDF bytes are duplicated.
    try {
      sessionStorage.setItem('research-reader-context', JSON.stringify({project:entry.project,
        version:version || '', items:groups[entry.project].map(({file,image,animation,animationFallback,animationWidth,originalWidth,originalHeight,title,anchor}) => ({file,image,animation,animationFallback,animationWidth,originalWidth,originalHeight,title,anchor})),
        returnPosition:{url:location.href,x:window.scrollX || 0,y:window.scrollY || 0}}));
    } catch (_) {} // Storage restrictions must never block the original link.
    // Avoid the host browser's new-tab start screen on ordinary figure clicks.
    // Modified clicks and native context-menu actions still use the original href.
    event.preventDefault();
    location.assign(readerUrl(entry));
  });
}
