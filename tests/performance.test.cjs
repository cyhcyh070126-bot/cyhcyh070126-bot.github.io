const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const root = path.join(__dirname, '..');

test('initial icon preloads only fetch the small site fonts with full icon fallbacks', () => {
  const hints = fs.readFileSync(path.join(root, '_includes/priority-assets.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'assets/css/main.scss'), 'utf8');
  const names = [...hints.matchAll(/\/assets\/webfonts\/([\w.-]+\.woff2)/g)].map(m => m[1]);
  assert.equal(names.length, 2);
  let size = 0;
  for (const name of names) {
    assert.match(name, /^site-(solid|brands)-v\d+\.woff2$/);
    const face = css.match(/@font-face\s*\{[^}]+\}/g).find(rule => rule.includes(name));
    assert.ok(face && face.includes('unicode-range:'), name);
    const file = fs.readFileSync(path.join(root,'assets/webfonts',name));
    assert.equal(file.toString('ascii',0,4),'wOF2');
    size += file.length;
  }
  assert.ok(size < 8192, 'Combined initial icon font size: ' + size);
});

test('the two battery fields can display a distinct preview before either image request completes',()=>{
  const cv=fs.readFileSync(path.join(root,'_pages/cv.md'),'utf8');
  const previews=JSON.parse(fs.readFileSync(path.join(root,'_data/image_previews.json'),'utf8'));
  const fields=new Set();
  for(const name of ['battery_concentration','battery_von_mises']){
    const base='/images/research/'+name;
    const poster=base+'.opening.webp';
    const tag=cv.split('\n').find(line=>line.includes(' src="'+poster+'"'));
    const preview=previews[poster];
    assert.match(preview,/^data:image\/webp;base64,/);
    assert.ok(tag.includes("background-image:url('"+preview+"')"));
    assert.ok(tag.includes('data-animation-src="'+base+'.seek.mp4"'));
    assert.ok(!tag.includes('data-animation-fallback'));
    fields.add(preview);
  }
  assert.equal(fields.size,2);
});

test('all devices share one resolution per animated card and retain full reader links',()=>{
  const cv=fs.readFileSync(path.join(root,'_pages/cv.md'),'utf8');
  const projects=fs.readFileSync(path.join(root,'_data/projects.yml'),'utf8');
  const page=fs.readFileSync(path.join(root,'_pages/projects.html'),'utf8');
  assert.doesNotMatch(cv+page+projects,/data-animation-compact|compact_(motion|width)|\.inline-\d+\.avif/);
  assert.equal((cv.match(/data-animation-src=/g)||[]).length,13);
  assert.doesNotMatch(cv+page+projects,/data-animation-fallback|\.gif"|\.avif"|preview_(?:fallback|opening|stream):/);
  const previewFiles=[...projects.matchAll(/\/images\/research\/[\w-]+\.seek\.mp4/g)].map(m=>m[0]);
  assert.equal(previewFiles.length,9);
  const source=cv.replaceAll('{{ workflow_animation }}',previewFiles.at(-1));
  const cards=[...source.matchAll(/<a [^>]*href="(\/images\/research\/[^"]+\.seek\.mp4)"[^>]*>\s*<img [^>]*data-animation-src="([^"]+)"/g)];
  assert.equal(cards.length,13);
  assert.equal(new Set(cards.map(m=>m[1])).size,13);
  for(const [,link,preview] of cards) assert.equal(link,preview);
  for(const url of previewFiles) assert.ok(cards.some(m=>m[1]===url),url);
  assert.match(page,/data-animation-src="{{ project.preview \| relative_url }}"/);
  assert.match(page,/data-animation-next="{{ project.preview_next \| escape }}"/);
});

test('shared page JavaScript stays within the lightweight bundle budget', () => {
  const bundle = fs.readFileSync(path.join(root, 'assets/js/main.min.js'));
  assert.ok(bundle.length < 150_000, `Shared bundle is ${bundle.length} bytes`);
  assert.ok(gzipSync(bundle).length < 50_000, 'Compressed shared bundle exceeds 50 KB');
});

test('primary routes use one deferred UI bundle with no jQuery, duplicate slide helper or extra search stylesheet', () => {
  const read = name => fs.readFileSync(path.join(root, name), 'utf8');
  const html = read('_includes/head/custom.html');
  assert.match(html, /<script defer src="[^"]*\/assets\/js\/site-ui\.js\W/);
  assert.match(read('_includes/scripts.html'), /unless page\.home_page or page\.cv_page or page\.projects_page/);
  assert.doesNotMatch(read('_pages/projects.html'), /slides\/prefetch\.js/);
  assert.doesNotMatch(html, /command-palette\.css/);
  assert.match(read('assets/css/main.scss'), /include_relative command-palette\.css/);
  const template = read('site-ui.js');
  assert.match(template, /permalink: \/assets\/js\/site-ui\.js/);
  const scripts = [...template.matchAll(/\{% include_relative (\S+) %\}/g)].map(m => m[1]);
  assert.equal(scripts.length, new Set(scripts).size);
  for (const file of ['site-controls', 'site-speed', 'command-palette', 'page-navigation', 'home-network']) {
    assert.ok(scripts.includes('assets/js/' + file + '.js'));
  }
  const js = template.split('---')[2].replace(/\{% comment %\}.*?\{% endcomment %\}/g,'')
    .replace(/\{% include_relative (\S+) %\}/g, (_, name) => read(name));
  assert.doesNotMatch(js, /\{[{%]|\bjQuery\b/);
  assert.doesNotThrow(() => new (require('node:vm').Script)(js));
  assert.ok(gzipSync(js).length < 24000, 'Shared UI exceeds 24 kB compressed');
});

test('search omits inline placeholders and keeps all CV links, responsive attributes and text', () => {
  const read = name => fs.readFileSync(path.join(root, name), 'utf8');
  const cv = read('_pages/cv.md');
  const template = read('_pages/search-index.json');
  const marker = template.match(/markdownify \| split: '([^']+)'/)[1];
  const parts = cv.split(marker);
  assert.ok(parts.length > 30);
  const metadata = parts[0] + parts.slice(1).map(s => s.slice(s.indexOf('"') + 1)).join('');
  assert.equal(metadata, cv.replace(/ style="background-image:url\('data:image\/webp;base64,[^"]+"/g, ''));
  assert.doesNotMatch(metadata, /data:image\/webp;base64,/);
  assert.match(template, /"html": \{\{ cv_metadata \| jsonify \}\}/);
  assert.ok(gzipSync(metadata).length < gzipSync(cv).length / 2);
});

test('CV research images defer loading and reserve their intrinsic dimensions', () => {
  const cv = fs.readFileSync(path.join(root, '_pages/cv.md'), 'utf8');
  const images = [...cv.matchAll(/<img\b[^>]*src="(\/images\/research\/[^\"]+)"[^>]*>/g)];
  assert.ok(images.length >= 20);
  for (const [tag, src] of images) {
    assert.match(tag, /loading="lazy"/, src);
    assert.match(tag, /decoding="async"/, src);
    assert.match(tag, /width="[1-9]\d*"/, src);
    assert.match(tag, /height="[1-9]\d*"/, src);
    assert.ok(fs.existsSync(path.join(root, src)), src);
  }
});
