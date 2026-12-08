import { mkdir, readFile, writeFile } from 'node:fs/promises';

const assets = {};
for (const filename of ['index.html', 'style.css', 'app.js']) {
  assets[filename] = await readFile(new URL('../web/' + filename, import.meta.url), 'utf8');
}
await mkdir(new URL('../dist/server/', import.meta.url), { recursive: true });
const worker = await readFile(new URL('../worker.mjs', import.meta.url), 'utf8');
await writeFile(new URL('../dist/server/index.js', import.meta.url), 'const assets = ' + JSON.stringify(assets) + ';\n' + worker);
