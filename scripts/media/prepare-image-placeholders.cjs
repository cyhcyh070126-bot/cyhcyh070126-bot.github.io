// Embed tiny previews so a cold image request never starts as an empty white frame.
// Usage: node scripts/media/prepare-image-placeholders.cjs [path-to-sharp]
const fs = require('node:fs');
const path = require('node:path');
const sharp = require(process.argv[2] || 'sharp');
const root = path.join(__dirname, '../..');
const only = process.argv.find(arg => arg.startsWith('--only='))?.slice(7).split(',');
(async () => {
  const cvPath = path.join(root, '_pages/cv.md');
  let cv = fs.readFileSync(cvPath, 'utf8');
  const previews = only ? JSON.parse(fs.readFileSync(path.join(root, '_data/image_previews.json'), 'utf8')) : {};
  // Match the actual still image, never the later data-animation-src attribute.
  const imageTag = /<img\b[^>]*\ssrc="(\/images\/research\/[^"]+)"[^>]*>/g;
  const images = [...new Set([...cv.matchAll(imageTag)].map(m => m[1]))].filter(src => !only || only.includes(path.basename(src)));
  let bytes = 0;
  for (const src of images) {
    const field = /\/battery_(?:concentration|von_mises)\.opening\.webp$/.test(src);
    const width = field ? 240 : 120;
    const preview = await sharp(path.join(root, src), { animated: false })
      .resize({ width, height: width * 3 / 4, fit: 'inside', withoutEnlargement: true })
      .webp(field ? { quality: 75, effort: 6, smartSubsample: true } : { quality: 45, effort: 4 }).toBuffer();
    bytes += preview.length;
    previews[src] = 'data:image/webp;base64,' + preview.toString('base64');
  }
  cv = cv.replace(imageTag, (tag, src) => {
    if (only && !only.includes(path.basename(src))) return tag;
    tag = tag.replace(/ style="[^"]*"/g, '');
    return tag.replace(/\s*\/?\s*>$/, ` style="background-image:url('${previews[src]}');background-size:contain;background-position:center;background-repeat:no-repeat" />`);
  });
  fs.writeFileSync(cvPath, cv);
  fs.writeFileSync(path.join(root, '_data/image_previews.json'), JSON.stringify(previews));
  console.log(JSON.stringify({ images: images.length, previewBytes: bytes, htmlBase64Bytes: Math.ceil(bytes * 4 / 3) }));
})();
