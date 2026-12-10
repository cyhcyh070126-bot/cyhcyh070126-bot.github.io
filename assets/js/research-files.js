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
    const originalPoster = image.getAttribute('data-animation-poster');
    const opening = originalPoster || image.getAttribute('src');
    const poster = animation && /^\/images\/research\/[^/?#%\\]+\.(?:png|webp|jpe?g)$/i.test(opening || '') ? opening : undefined;
    groups[project].push({file, image:link.dataset?.readerImage || originalPoster || image.getAttribute('poster') || image.getAttribute('src'),
      animation, poster,
      title:node.querySelector('strong')?.textContent || image.alt, anchor:node.id || project, link});
  });
  return groups;
}

const groups = collectResearchFiles(document);
if (Object.keys(groups).length) {
  const entries = new Map();
  Object.entries(groups).forEach(([project, figures]) => figures.forEach(entry => entries.set(entry.link, {...entry, project})));
  const script = Array.from(document.scripts).find(s => s.src.includes('/assets/js/research-files.js'));
  const version = script && new URL(script.src).searchParams.get('v');
  function readerUrl(entry) {
    const url = new URL('/research-viewer/', location.origin);
    url.searchParams.set('project', entry.project);
    url.searchParams.set('file', entry.file);
    url.searchParams.set('from', 'cv');
    if (version) url.searchParams.set('v', version);
    return url.href;
  }
  function prepareReader(event) {
    const link=event.target.closest?.('.research-card > a[href]');
    if(link?.closest('details.project-figures:not([open])'))return;
    const entry=entries.get(link);
    if(entry&&window.siteWarmLink)window.siteWarmLink(readerUrl(entry),event);
  }
  ['pointerover','pointerdown','focusin'].forEach(name=>document.addEventListener(name,prepareReader,{passive:true}));
  document.addEventListener('toggle',event=>{
    const panel=event.target;
    if(!panel.open||!panel.matches?.('details.project-figures')||!window.siteWarmLink)return;
    const link=Array.from(panel.querySelectorAll('.research-card > a[href]'))
      .find(candidate=>!candidate.closest('details.project-figures:not([open])'));
    const entry=entries.get(link);
    if(entry){
      const pdf=/\.pdf$/i.test(entry.file);
      if(!pdf&&!link.hasAttribute?.('data-no-prefetch'))window.siteWarmLink(entry.file);
      window.siteWarmLink(readerUrl(entry),{shellOnly:pdf});
    }
  },true);
  document.addEventListener('click', event => {
    const link = event.target.closest?.('.research-card > a[href]');
    const entry = entries.get(link);
    if (!entry || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    // Reuse this tab's ordered metadata; no image/PDF bytes are duplicated.
    try {
      sessionStorage.setItem('research-reader-context', JSON.stringify({project:entry.project,
        version:version || '', items:groups[entry.project].map(({file,image,animation,poster,title,anchor}) => ({file,image,animation,poster,title,anchor})),
        returnPosition:{url:location.href,x:window.scrollX || 0,y:window.scrollY || 0}}));
    } catch (_) {} // Storage restrictions must never block the original link.
    // Avoid the host browser's new-tab start screen on ordinary figure clicks.
    // Modified clicks and native context-menu actions still use the original href.
    event.preventDefault();
    const reader=readerUrl(entry);
    if(/\.pdf$/i.test(entry.file))window.siteWarmLink?.(reader,event);
    location.assign(reader);
  });
}
