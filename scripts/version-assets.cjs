const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const manifest = path.join(root, '_data/asset_versions.json');
const staticFiles = [
  'assets/css/command-palette.css',
  'assets/js/command-palette.js',
  'assets/js/home-network.js',
  'assets/js/main.min.js',
  'assets/js/page-navigation.js',
  'assets/js/project-figures.js',
  'assets/js/section-images.js',
  'assets/js/site-speed.js'
];

function git(args, input) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', input });
}

function assetVersions() {
  const sassFiles = ['_config.yml', 'assets/css/main.scss'];
  const sparseHashes = new Map();
  const partials = git(['ls-files', '-t', '--stage', '--cached', '--others', '--exclude-standard', '-z', '--', '_sass']);
  for (const entry of partials.split('\0').filter(Boolean)) {
    const file = entry.includes('\t') ? entry.split('\t')[1] : entry.slice(2);
    if (!/\.s[ac]ss$/i.test(file)) continue;
    if (existsSync(path.join(root, file))) {
      sassFiles.push(file);
    } else if (entry.startsWith('S ')) {
      // A sparse checkout leaves these inputs in the index for GitHub Pages.
      sparseHashes.set(file, entry.split(' ')[2]);
      sassFiles.push(file);
    }
  }

  const workingFiles = [...staticFiles, ...new Set(sassFiles)].filter(file => !sparseHashes.has(file));
  const blobs = git(['hash-object', '--stdin-paths'], workingFiles.join('\n') + '\n').trim().split('\n');
  const hashes = new Map(workingFiles.map((file, index) => [file, blobs[index]]));
  const versions = Object.fromEntries(staticFiles.map(file => ['/' + file, hashes.get(file).slice(0, 16)]));
  const inputs = [...new Set(sassFiles)].sort().map(file => [file, sparseHashes.get(file) || hashes.get(file)]);
  versions['/assets/css/main.css'] = createHash('sha256').update(JSON.stringify(inputs)).digest('hex').slice(0, 16);
  return Object.fromEntries(Object.entries(versions).sort(([left], [right]) => left.localeCompare(right, 'en')));
}

if (require.main === module) {
  const contents = JSON.stringify(assetVersions(), null, 2) + '\n';
  if (process.argv.includes('--check')) {
    const current = existsSync(manifest) ? readFileSync(manifest, 'utf8').replace(/\r\n/g, '\n') : '';
    if (current !== contents) {
      console.error('Asset versions are out of date. Run npm run version:assets.');
      process.exitCode = 1;
    }
  } else {
    writeFileSync(manifest, contents);
  }
}

module.exports = { assetVersions };
