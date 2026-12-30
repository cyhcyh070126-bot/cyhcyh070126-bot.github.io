const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const root = path.join(__dirname, '..');
const script = fs.readFileSync(path.join(root, 'assets/js/site-speed.js'), 'utf8');
const {imageDestination} = require('../assets/js/site-speed.js');
const origin = 'https://example.com';

function setup({connection, hidden = false, complete = false, previewVariant = false, foldedPreview = false} = {}) {
  const images = [], idle = [], events = {}, windowEvents = {};
  const src = i => '/images/research/' + i + '.png';
  const manifest = [{src:src(0)}, {src:src(0)}, ...[1,2,3,4].map(i=>({src:src(i)})),
    {src:'https://elsewhere.com/image.png'}];
  manifest[2] = {src:src(1), srcset:src(1) + ' 640w', sizes:'320px'};
  if (previewVariant) manifest.push({src:src(1),srcset:src(1)+' 640w',sizes:'600px'});
  const document = {
    readyState: complete ? 'complete' : 'loading',
    visibilityState: hidden ? 'hidden' : 'visible',
    getElementById: () => ({textContent:JSON.stringify(manifest)}),
    querySelectorAll: () => [{src:origin + src(0)}].concat(foldedPreview ? [{src:origin+src(1),
      closest(selector){return selector==='picture'?{querySelector:()=>({getAttribute:name=>name==='srcset'?src(1)+' 640w':'600px'})}:{open:false};}
    }] : []),
    head: {appendChild() {}},
    createElement: () => ({setAttribute() {}}),
    addEventListener: (name, handler) => {events[name] = handler;}
  };
  const window = {requestIdleCallback:fn=>idle.push(fn), addEventListener:(name,fn)=>{windowEvents[name]=fn;}};
  class Image {
    constructor() {images.push(this);}
    finish(event = 'load') {this['on' + event]?.call(this);}
  }
  vm.runInNewContext(script, {URL, Set, Image, navigator:{connection}, location:{href:origin+'/'}, document, window});
  return {images, idle, events, windowEvents, document};
}

test('responsive image warming accepts only local display assets', () => {
  const item = imageDestination({src:'/images/a.png',srcset:'/images/a.webp 640w',sizes:'320px'},origin+'/cv/');
  assert.equal(item.src,origin+'/images/a.png');
  assert.equal(item.srcset,'/images/a.webp 640w');
  assert.equal(item.sizes,'320px');
  for (const src of ['https://elsewhere.com/images/a.png','javascript:alert(1)','/logout','/files/CV.pdf']) {
    assert.equal(imageDestination({src},origin+'/'),null,src);
  }
});

test('cross-page images wait for page load, skip existing assets, and limit concurrency to two', () => {
  const app = setup();
  app.events.visibilitychange();
  assert.equal(app.images.length,0,'Do not compete with the first screen');
  app.windowEvents.load();
  app.idle.at(-1)();
  assert.equal(app.images.length,2);
  assert.equal(app.images[0].src,origin+'/images/research/1.png');
  assert.equal(app.images[0].sizes,'320px');
  assert.equal(app.images[0].srcset,'/images/research/1.png 640w');
  assert.equal(app.images[0].fetchPriority,'low');
  app.images[0].finish();
  assert.equal(app.images.length,3);
  app.images[1].finish('error');
  assert.equal(app.images.length,4,'Failed images must not block the queue');
  app.images[0].finish();
  assert.equal(app.images.length,4,'A completion cannot release the same job twice');
  assert.equal(app.events.click,undefined,'Original navigation is not intercepted');
});

test('preparation pauses in hidden tabs and respects constrained connections', () => {
  const app = setup({hidden:true,complete:true});
  app.idle.at(-1)();
  assert.equal(app.images.length,0);
  app.document.visibilityState='visible';
  app.events.visibilitychange();
  assert.equal(app.images.length,2);
  app.document.visibilityState='hidden';
  app.images[0].finish();
  assert.equal(app.images.length,2);
  app.document.visibilityState='visible';
  app.events.visibilitychange();
  assert.equal(app.images.length,3);
  for (const connection of [{saveData:true},{effectiveType:'2g'},{effectiveType:'slow-2g'}]) {
    const limited = setup({connection,complete:true});
    limited.idle.at(-1)();
    assert.equal(limited.images.length,0);
  }
});

test('the same figure warms both CV and Projects display sizes without discarding one', () => {
  const app=setup({complete:true,previewVariant:true});
  app.idle.at(-1)();
  for (let i=0;i<app.images.length;i++) app.images[i].finish();
  const selected=app.images.filter(image=>image.src===origin+'/images/research/1.png');
  assert.deepEqual(selected.map(image=>image.sizes),['320px','600px']);
});

test('a closed ancestor blocks alternate cross-page sizes of its hidden figure', () => {
  const app=setup({complete:true,previewVariant:true,foldedPreview:true});
  app.idle.at(-1)();
  for(let i=0;i<app.images.length;i++)app.images[i].finish();
  assert.equal(app.images.filter(image=>image.src===origin+'/images/research/1.png').length,0);
  assert.ok(app.images.some(image=>image.src===origin+'/images/research/2.png'),'Unrelated page-image warming remains enabled');
});

test('display copies exist, materially reduce downloads, and preserve original link destinations', () => {
  const variants = JSON.parse(fs.readFileSync(path.join(root,'_data/image_variants.json')));
  let originalBytes=0, displayBytes=0;
  assert.equal(Object.keys(variants).length,32);
  for (const [src, item] of Object.entries(variants)) {
    assert.ok(fs.existsSync(path.join(root,src)));
    const sourceWidth=fs.readFileSync(path.join(root,src)).readUInt32BE(16);
    assert.ok(item.candidates.some(candidate=>candidate.width===sourceWidth),'Full resolution missing: '+src);
    originalBytes+=fs.statSync(path.join(root,src.replace(/\.png$/,'.webp'))).size;
    displayBytes+=(item.candidates.find(c=>c.width>=1280)||item.candidates.at(-1)).bytes;
    for (const candidate of item.candidates) {
      assert.equal(fs.statSync(path.join(root,candidate.src)).size,candidate.bytes);
      assert.ok(item.srcset.includes(candidate.src+' '+candidate.width+'w'));
    }
  }
  assert.ok(displayBytes < originalBytes*0.5);
  const sealBytes=fs.statSync(path.join(root,'images/schools/tongji-university-seal-128.png')).size;
  assert.ok(sealBytes<25000);
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'_data/navigation_images.json')));
  assert.equal(manifest.length,47);
  assert.equal(new Set(manifest.map(item=>item.src)).size,47);
  assert.ok(manifest.some(item=>item.src==='/images/research/fiber100_transolver_workflow.poster.webp'));
  assert.ok(manifest.some(item=>item.src==='/images/research/bracket_transolver_workflow.poster.webp'));
  assert.ok(manifest.some(item=>item.src==='/images/research/plate_transolver_workflow.poster.webp'));
  assert.ok(manifest.some(item=>item.src==='/images/research/llm_finetuning_cover_poster.webp' && !item.srcset));
  assert.ok(manifest.some(item=>item.src==='/images/research/cylinder_transolver_workflow.poster.webp'));
  const hybrid = fs.readFileSync(path.join(root,'_data/projects.yml'),'utf8').split('\n- id:')[0];
  assert.match(hybrid,/preview: \/images\/research\/plate_transolver_workflow\.seek\.mp4/);
  const clips = [...hybrid.matchAll(/\/images\/research\/(\w+)_transolver_workflow\.seek\.mp4/g)];
  assert.deepEqual(clips.map(m=>m[1]),['plate','cylinder','bracket','fiber100']);
  for(const [url] of clips) assert.ok(fs.statSync(path.join(root,url)).size > 0);
  assert.match(hybrid,/preview_poster: \/images\/research\/plate_transolver_workflow\.poster\.webp/);
  assert.ok(manifest.some(item=>item.src==='/images/research/fiber100_workflow_overview_v3.png'));
  assert.ok(manifest.every(item=>!/\.(avif|gif)$/.test(item.src)));
  manifest.forEach(item=>assert.ok(fs.existsSync(path.join(root,item.src)),item.src));
  const links = text=>[...text.replace(/\.gif"/g,'.seek.mp4"').replace('{{ workflow_original }}','{{ workflow_animation }}').matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(m=>m[1]);
  for (const file of ['_pages/cv.md','_pages/projects.html','_includes/author-profile.html']) {
    const before=execFileSync('git',['show','HEAD:'+file],{cwd:root,encoding:'utf8'});
    const expected = links(before);
    if (file === '_pages/cv.md') {
      for(let i=0;i<expected.length;i++)if(expected[i]==='/files/research/fiber100_workflow_overview_v2.pdf')expected[i]='/files/research/fiber100_workflow_overview_v3.pdf';
      for(let i=expected.length-1;i>=0;i--)if(expected[i]==='/files/research/domain_decomposition_preview.pdf')expected.splice(i,1);
      for(let i=0;i<expected.length;i++)if(expected[i]==='/files/research/subdomain_point_cloud_preview.pdf')expected[i]='/files/research/cylinder_pointcloud_inputs.pdf';
      const cylinderMesh='/files/research/cylinder_quad4_current_mesh.pdf';
      for(let i=expected.length-1;i>=0;i--)if(expected[i]===cylinderMesh)expected.splice(i,1);
      expected.splice(expected.indexOf('/files/research/cylinder_subdomain_supports_1234.pdf')+1,0,cylinderMesh);
      const overview = '/files/research/cylinder_workflow_overview_v2.pdf';
      for (let i=expected.length-1;i>=0;i--) {
        if (expected[i] === overview || expected[i] === '/files/research/cylinder_workflow_overview.pdf') expected.splice(i,1);
      }
      const firstDetail = expected.indexOf('/files/research/cylinder_subdomain_supports_1234.pdf');
      assert.ok(firstDetail >= 0);
      expected.splice(firstDetail,0,overview);
      const plate = ['plate_workflow_overview', 'grf_hole_extraction_preview', 'plate_domain_split',
        'plate_mesh_orders', 'plate_boundary_displacements', 'plate_pointcloud_inputs', 'prediction']
        .map(name => '/files/research/'+name+'.pdf');
      plate.splice(0,0,'/images/research/plate_transolver_workflow.seek.mp4');
      for (const url of plate) if (expected.includes(url)) expected.splice(expected.indexOf(url),1);
      const cylinderAnimation = '/images/research/cylinder_transolver_workflow.seek.mp4';
      if (expected.includes(cylinderAnimation)) expected.splice(expected.indexOf(cylinderAnimation),1);
      expected.splice(expected.indexOf(overview),0,...plate,cylinderAnimation);
      const bracketLinks = ['full', 'inner'].map(part=>`/files/research/bracket_hex8_${part}_mesh.pdf`)
        .concat('/files/research/bracket_pointcloud_inputs.pdf','/files/research/bracket_grf_stress_comparison_v1.pdf');
      for (let i=expected.length-1;i>=0;i--) {
        if (bracketLinks.includes(expected[i]) || expected[i] === '/files/research/bracket_hex8_outer_mesh.pdf') expected.splice(i,1);
      }
      const afterCoupling = expected.indexOf('/files/research/cylinder_coupled_stress_comparison.pdf') + 1;
      assert.ok(afterCoupling > 0);
      expected.splice(afterCoupling, 0, ...bracketLinks);
      const bracketResults = ['/files/research/bracket_coupled_displacement_comparison.pdf', '/files/research/bracket_coupled_stress_comparison.pdf'];
      for (let i=expected.length-1;i>=0;i--) {
        if (bracketResults.includes(expected[i])) expected.splice(i,1);
      }
      expected.splice(expected.indexOf(bracketLinks.at(-1))+1,0,...bracketResults);
      for (let i=0;i<expected.length;i++) {
        if (expected[i] === '/files/research/fiber100_cube.pdf') expected[i] = '/files/research/fiber100_unit_cell.pdf';
      }
      for (let i=0;i<expected.length;i++) {
        if (expected[i] === '/files/research/fiber100_unit_cell.pdf') expected[i] = '/files/research/fiber100_unit_cell_v2.pdf';
      }
      for (let i=0;i<expected.length;i++) {
        if (['/files/research/fiber100_unit_cell_v2.pdf', '/files/research/fiber100_unit_cell_v3.pdf'].includes(expected[i])) expected[i] = '/files/research/fiber100_unit_cell_v4.pdf';
      }
      const fiberLinks = ['/files/research/fiber100_unit_cell_v4.pdf', '/files/research/composite_n100_mesh_overview.pdf', '/files/research/fiber100_xy_boundary_conditions.pdf'];
      const fiberIndex = expected.findIndex(link=>fiberLinks.includes(link));
      assert.ok(fiberIndex >= 0);
      const withoutFiber = expected.filter(link=>!fiberLinks.includes(link));
      expected.splice(0, expected.length, ...withoutFiber.slice(0, fiberIndex), ...fiberLinks, ...withoutFiber.slice(fiberIndex));
      const fiberPointcloud='/files/research/fiber100_pointcloud_inputs.pdf';
      for(let i=expected.length-1;i>=0;i--)if(expected[i]===fiberPointcloud)expected.splice(i,1);
      expected.splice(expected.indexOf(fiberLinks.at(-1))+1,0,fiberPointcloud);
      for(const [name,firstDetail] of [['bracket',bracketLinks[0]],['fiber100',fiberLinks[0]]]){
        const legacy='/files/research/'+name+'_workflow_overview.pdf';
        const overview='/files/research/'+name+'_workflow_overview'+(name==='fiber100'?'_v3':'')+'.pdf';
        for(let i=expected.length-1;i>=0;i--)if(expected[i]===overview||expected[i]===legacy)expected.splice(i,1);
        expected.splice(expected.indexOf(firstDetail),0,overview);
      }
      const bracketAnimation='/images/research/bracket_transolver_workflow.seek.mp4';
      if (expected.includes(bracketAnimation)) expected.splice(expected.indexOf(bracketAnimation),1);
      expected.splice(expected.indexOf('/files/research/bracket_workflow_overview.pdf'),0,bracketAnimation);
      const fiberAnimation='/images/research/fiber100_transolver_workflow.seek.mp4';
      if (expected.includes(fiberAnimation)) expected.splice(expected.indexOf(fiberAnimation),1);
      expected.splice(expected.indexOf('/files/research/fiber100_workflow_overview_v3.pdf'),0,fiberAnimation);
      const workflows = [['01-Quarter-Cylinder', 'cylinder_workflow_overview_v2'],
        ['02-Bracket', 'bracket_workflow_overview'],['03-Fiber-Composite', 'fiber100_workflow_overview_v3']];
      for(const [stem, diagram] of workflows){
        const animation='/images/research/'+stem+'.gif';
        if(expected.includes(animation))expected.splice(expected.indexOf(animation),1);
        const at=expected.indexOf('/files/research/'+diagram+'.pdf');
        assert.ok(at>=0);
        assert.ok(!expected.includes(animation));
      }
    }
    assert.deepEqual(links(fs.readFileSync(path.join(root,file),'utf8')),expected,file);
  }
});
