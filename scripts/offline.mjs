// Baut aus dist/ eine einzelne Racing-Rally.html, die ohne Server läuft, und packt sie mit den Startdateien.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const MIME = {
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};
const assets = {};
for (const folder of ['engines', 'stage', 'test', 'vehicles', 'map', 'map/zuerich', 'map/frutt'])
  for (const name of readdirSync(join('public', folder)).filter((each) => extname(each)))
    assets[`/${folder}/${name}`] =
      `data:${MIME[extname(name)]};base64,` + readFileSync(join('public', folder, name)).toString('base64');

const licenses = readdirSync('licenses').map((name) => readFileSync(join('licenses', name), 'utf8'));
const inlineScript = (code) => code.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');

let html = readFileSync('dist/index.html', 'utf8');
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/, (_, file) => {
  return `<style>${readFileSync(join('dist', file), 'utf8')}</style>`;
});
html = html.replace(/(<link rel="icon"[^>]*href=")\.\/([^"]+)"/, (_, head, file) => {
  return `${head}data:image/svg+xml;base64,${readFileSync(join('dist', file)).toString('base64')}"`;
});
let script = '';
html = html.replace(/\s*<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/, (_, file) => {
  script = readFileSync(join('dist', file), 'utf8');
  return '';
});
if (!script || /(?:src|href)="\.\//.test(html)) throw Error('Nicht alle Dateien wurden eingebettet.');
const tail = [
  `<script type="application/json" id="licenses">${inlineScript(JSON.stringify(licenses))}</script>`,
  `<script>window.OFFLINE_ASSETS=${JSON.stringify(assets)}</script>`,
  `<script type="module">${inlineScript(script)}</script>`,
].join('\n');
html = html.replace('</body>', () => `${tail}\n</body>`);

mkdirSync('dist/offline', { recursive: true });
writeFileSync('dist/offline/Racing-Rally.html', html);
for (const name of ['Mac-Start.command', 'Start.txt']) copyFileSync(join('packaging', name), join('dist/offline', name));
copyFileSync('ATTRIBUTION.md', 'dist/offline/ATTRIBUTION.md');
console.log(`dist/offline/Racing-Rally.html · ${(html.length / 1e6).toFixed(1)} MB`);
