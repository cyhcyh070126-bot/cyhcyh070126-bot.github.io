const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { normalize, searchEntries, indexEntries, repositoryEntry, buildEntries, applicationPdfReader } = require('../assets/js/command-palette.js');
const root = path.join(__dirname, '..');

test('academic background naming and anchors agree across page, navigation, search and styling', () => {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const cv = read('_pages/cv.md');
  const contents = read('_includes/page-contents.html');
  const search = read('assets/js/command-palette.js');
  const css = read('assets/css/main.scss');
  assert.match(cv, /Academic Background\r?\n=+\r?\n\{: #academic-background\}/);
  assert.match(contents, /href="#academic-background">Academic Background<\/a>/);
  assert.match(search, /"Academic Background", data\.cv\.url \+ "#academic-background"/);
  assert.match(css, /\.cv-page > #academic-background/);
  for (const source of [cv, contents, search, css]) assert.ok(!source.includes('#education'));
  assert.match(read('_includes/cv-template.html'), /<h2>Academic Background<\/h2>/);
});

function entry(title, keywords, body, order) {
  return { title, order, titleIndex: normalize(title), keywordIndex: normalize(keywords), bodyIndex: normalize(body) };
}
const records = [
  entry('Hybrid Finite Element–Neural Operator Solver for Solid Mechanics (Ongoing)', 'FEM NO 纤维 三维 应力', 'one operator per stress component reused across all 100 fibers', 0),
  entry('ConvLSTM Modeling of Chemo-Mechanical Fields in Battery Materials', 'battery 电池 浓度 应力', 'stress images COMSOL', 1),
  entry('Physics-Informed Neural Networks for Shock Capturing', 'PINN 人工粘性 激波', 'constant artificial viscosity', 2),
  entry('Instruction Fine-Tuning for Mechanics of Materials', 'LLM Qwen 大模型', 'LoRA instruction dataset', 3),
  entry('LinkedIn', '领英 联系', '', 4)
];
test('normalizes case, Unicode dashes, accents and Chinese without regex search', () => {
  assert.equal(normalize(' FEM–NO / ＦＥＭ '), 'fem no fem');
  assert.equal(normalize('应力 Café'), '应力 cafe');
  assert.equal(normalize('sim\u00adulation'), 'simulation');
  assert.doesNotThrow(() => searchEntries(records, '[.*'));
});

test('all application PDF links share the reader route while unrelated and external files stay native', () => {
  const current='https://example.com/cv/?v=current#academic-background';
  for (const [name,key] of [['CV','cv'],['Research_Statement','rs'],['Personal_Statement','ps']]) {
    const path='/files/Yanghao_Chen_'+name+'.pdf?v=release';
    for (const href of [path,'https://example.com'+path]) {
      const reader=new URL(applicationPdfReader(href,current));
      assert.equal(reader.pathname,'/research-viewer/');
      assert.equal(reader.searchParams.get('file'),path);
      assert.equal(reader.searchParams.get('document'),key);
      assert.equal(reader.searchParams.get('from'),'site');
      assert.equal(reader.searchParams.get('v'),'release');
      assert.equal(reader.searchParams.get('return'),'/cv/?v=current#academic-background');
    }
  }
  for (const href of ['https://other.com/files/Yanghao_Chen_CV.pdf','/files/research/a.pdf','/cv/','mailto:a@example.com','javascript:void(0)']) {
    assert.equal(applicationPdfReader(href,current),null);
  }
});
test('PDF link intent and normal clicks use an identical reader URL and preserve native modified clicks', () => {
  const handlers = {}, warmed = [], navigated = [];
  const location = Object.assign(new URL('https://example.com/cv/#research-projects'), {assign: url => navigated.push(url)});
  const document = {
    addEventListener(name, handler) { handlers[name]=handler; },
    getElementById() { return null; },
    querySelector() { return null; }
  };
  const js=fs.readFileSync(path.join(root,'assets/js/command-palette.js'),'utf8');
  require('node:vm').runInNewContext(js,{document, location, URL, window:{siteWarmLink: url => warmed.push(url)}});
  const link={href:'/files/Yanghao_Chen_Personal_Statement.pdf?v=abc123',hasAttribute:()=>false};
  const event={target:{closest:()=>link},button:0,preventDefault(){}};
  handlers.pointerover(event);
  handlers.click(event);
  handlers.click({...event,ctrlKey:true});
  assert.equal(warmed.length,1);
  assert.deepEqual(warmed,navigated);
  assert.equal(new URL(warmed[0]).searchParams.get('return'),'/cv/#research-projects');
  location.search='?extra=other';
  handlers.focusin(event);
  assert.equal(warmed.length,1);
});
test('blank query preserves order and never changes project titles', () => {
  assert.deepEqual(searchEntries(records, '').map(e => e.title), records.map(e => e.title));
  assert.notEqual(searchEntries(records, ''), records);
});
test('matches title, bilingual aliases and body; all terms are required', () => {
  for (const [query, title] of [['convLSTM', records[1].title], ['纤维', records[0].title], ['fiber', records[0].title], ['人工粘性', records[2].title], ['领英', 'LinkedIn'], ['FEM NO', records[0].title], ['100 fibers', records[0].title]]) {
    assert.equal(searchEntries(records, query)[0]?.title, title, query);
  }
  assert.equal(searchEntries(records, 'stress battery').length, 1);
  assert.equal(searchEntries(records, 'unfindable-token').length, 0);
});
test('literal title match outranks a body mention', () => {
  const duplicate = entry('A longer story', '', 'LinkedIn', -1);
  assert.equal(searchEntries([duplicate, ...records], 'LinkedIn')[0].title, 'LinkedIn');
});
test('every CV project has one stable anchor and there are exactly four', () => {
  const cv = fs.readFileSync(path.join(root, '_pages/cv.md'), 'utf8');
  const projects = [...cv.matchAll(/class="cv-project__title" id="([^"]+)">([^<]+)</g)];
  assert.equal(projects.length, 4);
  assert.deepEqual(projects.map(match => match[1]), ['fem-neural-operator', 'convlstm-battery', 'burgers-pinn', 'mechanics-llm']);
  assert.deepEqual(projects.map(match => match[2].replace(/^\d+\.\s*/, '')), records.slice(0, 4).map(e => e.title));
});
test('no clipboard action; no remote search provider; inert index parsing', () => {
  const js = fs.readFileSync(path.join(root, 'assets/js/command-palette.js'), 'utf8');
  assert.doesNotMatch(js, /navigator\.clipboard|execCommand|copy email/i);
  assert.match(js, /createElement\("template"\)/);
  assert.match(js, /fetch\(dialog\.dataset\.indexUrl/);
});

test('both CV search entries retain the versioned original and use the reader on normal clicks', () => {
  const project = { textContent: 'PINN project', nextElementSibling: null, matches: () => false, querySelectorAll: () => [] };
  const heading = { id: 'burgers-pinn', textContent: '1. PINN project', closest: () => project };
  const pdfLink = { textContent: 'View CV (PDF)', getAttribute: () => '/files/Yanghao_Chen_CV.pdf?v=old' };
  const home = { querySelector: () => null, querySelectorAll: () => [] };
  const cv = { querySelectorAll: selector => selector === '.cv-project__title[id]' ? [heading] : [pdfLink] };
  const doc = { createElement: () => {
    let markup;
    return { set innerHTML(value) { markup = value; }, get content() { return markup === 'cv' ? cv : home; } };
  } };
  const canonical = '/files/Yanghao_Chen_CV.pdf?v=current';
  const entries = buildEntries({ home: { url: '/', html: 'home' }, cv: { url: '/cv/', html: 'cv', pdf_url: canonical } }, doc);
  for (const title of ['CV', 'CV PDF']) {
    const entry = entries.find(item => item.title === title);
    assert.equal(entry.url, canonical);
    assert.equal(entry.openInNewTab, true);
    const reader = new URL(entry.readerUrl, 'https://example.com');
    assert.equal(reader.searchParams.get('file'), canonical);
    assert.equal(reader.searchParams.get('document'), 'cv');
  }
});

test('resource search keeps project collections at the root and searches children within their scope', () => {
  const tree = indexEntries([
    { group: 'Projects', title: records[3].title, url: '/projects/#mechanics-llm' },
    { group: 'Resources', title: records[3].title, url: '/projects/#mechanics-llm', children: [
      { group: 'Datasets', title: 'Material-mechanics', url: 'https://huggingface.co/datasets/CYHcyh66/Material-mechanics', keywords: 'dataset 数据集' },
      { group: 'Models', title: 'AI_Material_mechanics_assistant_merged', url: 'https://huggingface.co/CYHcyh66/AI_Material_mechanics_assistant_merged', keywords: 'model 模型 权重' }
    ] },
    { group: 'Contact & Links', title: 'LinkedIn', url: 'https://www.linkedin.com/' }
  ]);
  const collection = tree[1];
  assert.equal(tree.length, 3);
  assert.equal(tree.filter(e => e.group === 'Resources').length, 1);
  assert.equal(searchEntries(tree, 'AI_Material_mechanics_assistant_merged')[0], collection);
  assert.equal(searchEntries(tree, '数据集')[0], collection);
  assert.deepEqual(searchEntries(collection.children, '').map(e => e.group), ['Datasets', 'Models']);
  assert.equal(searchEntries(collection.children, 'merged')[0].title, 'AI_Material_mechanics_assistant_merged');
  assert.equal(searchEntries(collection.children, 'LinkedIn').length, 0);
});

test('repository resources follow the Projects data, including the Hugging Face profile', () => {
  for (const slug of ['convlstm-battery-field-prediction', 'burgers-pinn']) {
    const url = 'https://github.com/cyhcyh070126-bot/' + slug + '#readme';
    const item = repositoryEntry({ repository: url });
    assert.equal(item.group, 'Code');
    assert.equal(item.title, 'Repository');
    assert.equal(item.url, url);
    assert.equal(item.disabled, undefined);
  }
  const profile = repositoryEntry({ repository: 'https://huggingface.co/CYHcyh66', repository_label: 'Hugging Face' });
  assert.equal(profile.group, 'Hub');
  assert.equal(profile.title, 'Hugging Face');
  assert.equal(profile.url, 'https://huggingface.co/CYHcyh66');
  assert.match(fs.readFileSync(path.join(root, '_pages/search-index.json'), 'utf8'), /"items":\s*\{\{ site\.data\.projects \| jsonify \}\}/);
});

test('ongoing repositories are non-navigating placeholders until a URL is supplied', () => {
  const pending = repositoryEntry({ status: 'Ongoing', repository: null });
  assert.equal(pending.title, 'Repository (Ongoing)');
  assert.equal(pending.disabled, true);
  assert.equal(pending.url, undefined);
  const published = repositoryEntry({ status: 'Ongoing', repository: 'https://github.com/example/research' });
  assert.equal(published.title, 'Repository');
  assert.equal(published.disabled, undefined);
  assert.equal(repositoryEntry({}), null);
  assert.equal(repositoryEntry(), null);
  assert.equal(repositoryEntry({ repository: 'javascript:alert(1)' }), null);
  assert.equal(repositoryEntry({ repository: '//example.com' }), null);
});
