// Collects the files for a claude.ai artifact in dist/artifact. Everything loads by relative path,
// and binary data is wrapped in JSON because public links do not serve .bin files.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const out = 'dist/artifact';
const packed = ['height.bin'];
const vehicles = readdirSync('dist/vehicles').filter(file => file.endsWith('.glb')).map(file => 'vehicles/' + file);
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/stage`, { recursive: true });
for (const folder of ['assets', 'engines', 'test', 'map']) 
  // The Zurich pictures already contain those of Schlieren.
  cpSync(`dist/${folder}`, `${out}/${folder}`, { recursive: true, filter: (from) => !/map.schlieren/.test(from) });
for (const name of ['ortho.jpg', 'road.json', 'zuerich.json', 'terrain.json'])
  cpSync(`dist/stage/${name}`, `${out}/stage/${name}`);
for (const name of packed)
  writeFileSync(`${out}/stage/${name}.json`, JSON.stringify({ base64: readFileSync(`dist/stage/${name}`, 'base64') }));
mkdirSync(`${out}/vehicles`, { recursive: true });
for (const path of vehicles)
  writeFileSync(`${out}/${path}.json`, JSON.stringify({ base64: readFileSync(`dist/${path}`, 'base64') }));
cpSync('licenses', `${out}/licenses`, { recursive: true });

const html = readFileSync('dist/index.html', 'utf8');
const marked = html.replace('</title>', `</title>\n  <script>window.PACKED_ASSETS = ${JSON.stringify([...packed, ...vehicles])}</script>`);
if (marked === html) throw Error('index.html has no title');
// The search description belongs right after the title.
writeFileSync(`${out}/index.html`, marked.replace(/(\n\s*<script>window\.PACKED[^\n]*)(\n\s*<meta name="claude:search"[^\n]*)/, '$2$1'));
