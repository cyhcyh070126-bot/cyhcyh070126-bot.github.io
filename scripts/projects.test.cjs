const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('Projects lists the same four titles and stable anchors as the CV', () => {
  const projects = read('_data/projects.yml');
  const cv = [...read('_pages/cv.md').matchAll(/class="cv-project__title" id="([^"]+)">\d+\. ([^<]+)</g)];
  assert.equal(cv.length, 4);
  assert.deepEqual([...projects.matchAll(/^- id: (.+)$/gm)].map(m => m[1]), cv.map(m => m[1]));
  const titles=[...projects.matchAll(/^  title: (.+)$/gm)].map(m=>m[1]);
  const blocks=projects.split(/(?=^- id: )/m).filter(Boolean);
  assert.deepEqual(titles.map((title,i)=>title+(blocks[i].match(/^  status: (.+)$/m)?' ('+blocks[i].match(/^  status: (.+)$/m)[1]+')':'')),cv.map(m=>m[2]));
  assert.deepEqual([...projects.matchAll(/^  research_url: (.+)$/gm)].map(m => m[1]), cv.map(m => '/cv/#' + m[1]));
  const cvMarkup = read('_pages/cv.md');
  const previews = [...projects.matchAll(/^  preview_url: \/cv\/#([^\s]+)$/gm)].map(m => m[1]);
  assert.deepEqual(previews, ['battery-concentration-workflow', 'pinn-prediction-comparison', 'mechanics-llm-workflow']);
  for (const anchor of previews) assert.ok(cvMarkup.includes(`id="${anchor}"`), anchor);
  const homePreview = read('_pages/about.md');
  assert.match(homePreview, /class="project-list__preview home-research-preview"[\s\S]*?<source media="\(prefers-reduced-motion: no-preference\)"[\s\S]*?burgers_shock_motion\.display-motion\.webp/);
  assert.ok(homePreview.includes('/cv/#' + previews[1]));
});

test('Projects without a public repository link to research details', () => {
  const page = read('_pages/projects.html');
  assert.match(page, /if project\.repository and project\.repository != ''/);
  const repositoryBlock = page.split("{% if project.repository and project.repository != '' %}")[1];
  const fallback = repositoryBlock.split('{% else %}')[1].split('{% endif %}')[0];
  assert.match(fallback, /href="\{\{ project\.research_url \| relative_url \}\}"/);
  assert.match(fallback, />Research details<\/a>/);
  assert.doesNotMatch(fallback, /aria-disabled|Repository link will be added/);
  assert.doesNotMatch(page, /href=["'](?:#|javascript:)/);
  assert.match(page, /rel="noopener noreferrer"/);
  assert.match(page, /author_profile: false/);
});

test('Published projects retain supplied links; the ongoing NO has a research destination', () => {
  const blocks = read('_data/projects.yml').split(/(?=^- id: )/m).filter(Boolean);
  assert.equal(blocks.length, 4);
  assert.match(blocks[0], /status: Ongoing/);
  assert.match(blocks[0], /repository:\s*$/);
  assert.match(blocks[0], /research_url: \/cv\/#fem-neural-operator/);
  assert.match(blocks[1], /repository: https:\/\/github\.com\/cyhcyh070126-bot\/convlstm-battery-field-prediction#readme/);
  assert.match(blocks[2], /repository: https:\/\/github\.com\/cyhcyh070126-bot\/burgers-pinn#readme/);
  assert.match(blocks[3], /^  repository: https:\/\/huggingface\.co\/CYHcyh66\r?$/m);
  assert.match(blocks[3], /repository_label: Hugging Face/);
  assert.match(read('_pages/projects.html'), /project\.repository_label \| default: 'Repository'/);
});

test('Projects has a page route, navigation entry and optional search entry', () => {
  assert.match(read('_pages/projects.html'), /permalink: \/projects\//);
  assert.match(read('_data/navigation.yml'), /title: "Projects"\s+url: \/projects\//);
  assert.match(read('_pages/search-index.json'), /"projects":\s*\{\s*"url":/);
  assert.match(read('assets/js/command-palette.js'), /if \(data\.projects\) add\("Navigation", "Projects", data\.projects\.url/);
  assert.match(read('assets/js/command-palette.js'), /add\("Projects", heading\.textContent/);
  assert.doesNotMatch(read('assets/js/command-palette.js'), /add\("Research"|add\("Navigation", "Research Experience"/);
  assert.match(read('_layouts/archive.html'), /if page\.projects_page.*projects-page/);
});

test('Static scripts and styles use source versions; generated search data keeps the deployment version', () => {
  const { assetVersions } = require('./version-assets.cjs');
  const manifest = JSON.parse(read('_data/asset_versions.json'));
  assert.deepEqual(manifest, assetVersions(), 'Regenerate stale static asset versions with npm run version:assets');

  const includes = ['head.html', 'head/custom.html', 'scripts.html', 'priority-assets.html'].map(file => read('_includes/' + file));
  const assetPaths = [...new Set(includes.flatMap(source => Array.from(source.matchAll(/include asset-url\.html path='([^']+)'/g), match => match[1])))].sort();
  assert.deepEqual(assetPaths, Object.keys(manifest).sort());
  assert.match(read('_includes/asset-url.html'), /site\.data\.asset_versions\[include\.path\].*default: site_release_version/);
  for (const script of ['project-figures.js', 'section-images.js']) {
    const versionedPath = `include asset-url.html path='/assets/js/${script}'`;
    assert.ok(includes[2].includes(versionedPath) && includes[3].includes(versionedPath));
  }
  assert.match(read('_includes/command-palette.html'), /search-index\.json[^\n]+\?v=\{\{ site_release_version \| strip \}\}/);
  assert.match(read('_includes/scripts.html'), /research-files\.js[^\n]+\?v=\{\{ site_release_version \| strip \}\}/);
});
