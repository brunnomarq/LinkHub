import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const build = spawnSync(process.execPath, [fileURLToPath(new URL('./build.mjs', import.meta.url))], { stdio: 'inherit' });
if (build.status !== 0) process.exit(1);
const worker = (await import('../dist/server/index.js')).default;
const dir = new URL('../.linkhub/', import.meta.url);
await mkdir(dir, { recursive: true });
const db = new DatabaseSync(new URL('data.sqlite', dir));
const migration = await readFile(new URL('../drizzle/0000_pages.sql', import.meta.url), 'utf8');
db.exec('PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE');
try {
  if (!db.prepare('PRAGMA user_version').get().user_version) {
    db.exec(migration);
    db.exec('PRAGMA user_version = 1');
  }
  db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}

const DB = {
  prepare(sql) {
    return { bind: (...args) => ({
      first: async () => db.prepare(sql).get(...args),
      all: async () => ({ results: db.prepare(sql).all(...args) }),
      run: async () => db.prepare(sql).run(...args),
      execute: () => db.prepare(sql).run(...args)
    }) };
  },
  async batch(operations) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const results = operations.map(operation => operation.execute());
      db.exec('COMMIT');
      return results;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
};

const host = process.env.LINKHUB_HOST || '127.0.0.1';
const port = Number(process.env.PORT || 4173);
const password = process.env.LINKHUB_PASSWORD;
const origin = process.env.LINKHUB_ORIGIN || 'http://localhost:' + port;
if (!['localhost', '127.0.0.1', '::1'].includes(host) && (!password || !process.env.LINKHUB_ORIGIN)) {
  throw new Error('Defina LINKHUB_PASSWORD e LINKHUB_ORIGIN para escutar fora de loopback.');
}
const expected = password ? Buffer.from('Basic ' + Buffer.from('admin:' + password).toString('base64')) : null;

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    const headers = new Headers(req.headers);
    for (const key of [...headers.keys()]) if (key.startsWith('oai-authenticated-')) headers.delete(key);
    const provided = Buffer.from(req.headers.authorization || '');
    const signedIn = !expected || (provided.length === expected.length && timingSafeEqual(provided, expected));
    if (signedIn) headers.set('oai-authenticated-user-id', 'local');
    if (!signedIn && (url.pathname === '/' || url.pathname.startsWith('/api/'))) {
      res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="LinkHub", charset="UTF-8"' });
      res.end('Entre para acessar o LinkHub.');
      return;
    }
    const body = ['GET', 'HEAD'].includes(req.method) ? undefined : req;
    const response = await worker.fetch(new Request(url, { headers, method: req.method, body, duplex: body ? 'half' : undefined }), { DB, LOCAL: true });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500);
    res.end('Não foi possível concluir a operação.');
  }
});
server.listen(port, host, () => console.log('LinkHub disponível em ' + origin));

