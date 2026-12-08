const colors = {
  light: { background: '#f8dbe6', text: '#2c1842', button: '#ffffff', buttonText: '#2c1842' },
  blue: { background: '#dbe4ff', text: '#18235d', button: '#3745ab', buttonText: '#ffffff' },
  green: { background: '#dbedcd', text: '#1b3b26', button: '#ffffff', buttonText: '#1b3b26' }
};

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validSlug = slug => typeof slug === 'string' && slug.length <= 60 && slugPattern.test(slug);
const clean = (value, length) => typeof value === 'string' ? value.trim().slice(0, length) : '';
const hex = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function address(value) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try {
    const parsed = new URL(value);
    if (['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password) return parsed.href;
  } catch {}
  return '';
}

function draftFrom(data) {
  const avatar = typeof data.avatar === 'string' && data.avatar.length < 280000
    ? (/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(data.avatar) ? data.avatar : address(data.avatar))
    : '';
  return {
    name: clean(data.name, 90),
    description: clean(data.description, 260),
    slug: clean(data.slug, 60),
    avatar,
    theme: Object.fromEntries(Object.entries(colors.light).map(([key, fallback]) => [key, hex(data.theme?.[key], fallback)])),
    shape: ['rounded', 'pill', 'square'].includes(data.shape) ? data.shape : 'rounded',
    style: data.style === 'outline' ? 'outline' : 'filled',
    links: Array.isArray(data.links) ? data.links.filter(link => link && typeof link === 'object').map(link => ({
      id: clean(link.id, 60) || crypto.randomUUID(),
      title: clean(link.title, 100),
      url: clean(link.url, 2048),
      enabled: link.enabled !== false
    })) : []
  };
}

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (message, status = 400) => json({ error: message }, status);
const html = (body, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
const record = row => ({ ...JSON.parse(row.draft), id: row.id, publicSlug: row.public_slug, updatedAt: row.updated_at, hasChanges: !!row.public_slug && row.draft !== row.snapshot });
const statement = (env, sql, ...args) => env.DB.prepare(sql).bind(...args);

function publicDocument(page) {
  const title = escapeHtml(page?.name || 'Página indisponível');
  const shape = { rounded: '14px', pill: '50px', square: '3px' };
  const style = page ? Object.entries(page.theme).map(([key, value]) => '--' + key + ':' + value).join(';') + ';--radius:' + shape[page.shape] : '';
  const initials = (page?.name || 'LH').split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const avatar = page?.avatar ? '<img class="public-avatar" src="' + escapeHtml(page.avatar) + '" alt="">' : '<div class="public-avatar monogram">' + escapeHtml(initials) + '</div>';
  const links = (page?.links || []).filter(link => link.enabled && link.title && address(link.url)).map(link =>
    '<a class="public-link ' + page.style + '" href="' + escapeHtml(address(link.url)) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(link.title) + '</a>'
  ).join('');
  const main = page ? avatar + '<h1>' + title + '</h1><p>' + escapeHtml(page.description) + '</p><div class="public-links">' + links + '</div>'
    : '<h1>Página indisponível</h1><p>Este endereço não corresponde a uma página publicada.</p>';
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>' + title + ' · LinkHub</title><link rel="stylesheet" href="/style.css"></head><body class="public-body" style="' + style + '"><main class="public-page">' + main + '<footer>LinkHub</footer></main></body></html>';
}

async function seedDemo(env, owner) {
  const demos = [
    { name: 'Estúdio Aurora', slug: 'estudio-aurora', description: 'Design, ideias e boas conversas.', theme: colors.light, titles: ['Portfólio', 'Instagram', 'Behance', 'Vamos conversar'], urls: ['https://www.behance.net/', 'https://www.instagram.com/', 'https://www.behance.net/', 'https://www.linkedin.com/'] },
    { name: 'Bruno Criativo', slug: 'bruno-criativo', description: 'Projetos, referências e experimentos.', theme: colors.blue, titles: ['Meus projetos', 'GitHub', 'LinkedIn'], urls: ['https://github.com/', 'https://github.com/', 'https://www.linkedin.com/'] },
    { name: 'Clube do Café', slug: 'clube-do-cafe', description: 'Um espaço para quem gosta de café.', theme: colors.green, titles: ['Instagram', 'Newsletter'], urls: ['https://www.instagram.com/', 'https://substack.com/'] }
  ];
  const suffix = owner === 'local' ? '' : '-' + crypto.randomUUID().slice(0, 8);
  const profile = { name: '', email: '', defaultTheme: 'light' };
  const now = Date.now();
  const operations = demos.map((demo, index) => {
    const slug = demo.slug + suffix;
    const draft = JSON.stringify(draftFrom({ ...demo, slug, links: demo.titles.map((title, i) => ({ title, url: demo.urls[i] })) }));
    const published = index < 2;
    return statement(env, 'INSERT OR IGNORE INTO pages (id, owner, draft, public_slug, snapshot, updated_at) SELECT ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM profiles WHERE owner = ?)', 'demo-' + index + '-' + owner, owner, draft, published ? slug : null, published ? draft : null, new Date(now - index * 1000).toISOString(), owner);
  });
  operations.push(statement(env, 'INSERT OR IGNORE INTO profiles (owner, data) VALUES (?, ?)', owner, JSON.stringify(profile)));
  await env.DB.batch(operations);
  return profile;
}

async function api(request, env, url) {
  const owner = request.headers.get('oai-authenticated-user-id');
  if (!owner) return fail('Entre para acessar seu espaço.', 401);
  if (request.method !== 'GET' && request.headers.get('origin') && request.headers.get('origin') !== url.origin) {
    return fail('Origem inválida.', 403);
  }
  if (url.pathname === '/api/workspace' && request.method === 'GET') {
    const existing = await statement(env, 'SELECT data FROM profiles WHERE owner = ?', owner).first();
    const profile = existing ? JSON.parse(existing.data) : await seedDemo(env, owner);
    const rows = await statement(env, 'SELECT * FROM pages WHERE owner = ? ORDER BY updated_at DESC', owner).all();
    return json({ profile, identity: {
      name: request.headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8'
        ? decodeURIComponent(request.headers.get('oai-authenticated-user-full-name') || '')
        : request.headers.get('oai-authenticated-user-full-name') || '',
      email: request.headers.get('oai-authenticated-user-email') || '',
      local: env.LOCAL === true
    }, pages: rows.results.map(record) });
  }
  if (url.pathname === '/api/profile' && request.method === 'PUT') {
    const body = await request.json();
    const profile = { name: clean(body.name, 80), email: clean(body.email, 180), defaultTheme: Object.hasOwn(colors, body.defaultTheme) ? body.defaultTheme : 'light' };
    await statement(env, 'INSERT INTO profiles (owner, data) VALUES (?, ?) ON CONFLICT(owner) DO UPDATE SET data = excluded.data', owner, JSON.stringify(profile)).run();
    return json(profile);
  }
  if (url.pathname === '/api/pages' && request.method === 'POST') {
    const draft = draftFrom(await request.json());
    if (!draft.name || !validSlug(draft.slug)) return fail('Informe um nome e um endereço válido.');
    const id = crypto.randomUUID();
    const updatedAt = new Date().toISOString();
    await statement(env, 'INSERT INTO pages (id, owner, draft, updated_at) VALUES (?, ?, ?, ?)', id, owner, JSON.stringify(draft), updatedAt).run();
    return json({ ...draft, id, updatedAt, publicSlug: null, hasChanges: false }, 201);
  }
  const match = url.pathname.match(/^\/api\/pages\/([\w-]+)(\/publish)?$/);
  if (!match) return fail('Recurso indisponível.', 404);
  const [, id, publish] = match;
  if (request.method === 'DELETE' && !publish) {
    await statement(env, 'DELETE FROM pages WHERE id = ? AND owner = ?', id, owner).run();
    return json({ deleted: true });
  }
  if (request.method === 'PUT') {
    const draft = draftFrom(await request.json());
    if (!draft.name || !validSlug(draft.slug)) return fail('Informe um nome e um endereço válido.');
    const invalid = draft.links.some(link => link.enabled && (!link.title || !address(link.url)));
    if (publish && invalid) return fail('Preencha o título e um endereço HTTP ou HTTPS em cada link visível.');
    const content = JSON.stringify(draft);
    const updatedAt = new Date().toISOString();
    let saved;
    try {
      saved = publish
        ? await statement(env, 'UPDATE pages SET draft = ?, snapshot = ?, public_slug = ?, updated_at = ? WHERE id = ? AND owner = ? RETURNING *', content, content, draft.slug, updatedAt, id, owner).first()
        : await statement(env, 'UPDATE pages SET draft = ?, updated_at = ? WHERE id = ? AND owner = ? RETURNING *', content, updatedAt, id, owner).first();
    } catch (error) {
      if (publish && /unique constraint/i.test(String(error))) return fail('Este endereço já está em uso.', 409);
      throw error;
    }
    return saved ? json(record(saved)) : fail('Página indisponível.', 404);
  }
  return fail('Método indisponível.', 405);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) return await api(request, env, url);
      if (url.pathname.startsWith('/p/')) {
        const slug = url.pathname.slice(3).replace(/\/$/, '');
        const row = validSlug(slug) ? await statement(env, 'SELECT snapshot FROM pages WHERE public_slug = ?', slug).first() : null;
        return html(publicDocument(row ? JSON.parse(row.snapshot) : null), row ? 200 : 404);
      }
      if (url.pathname === '/style.css' || url.pathname === '/app.js') {
        const type = url.pathname.endsWith('.css') ? 'text/css' : 'text/javascript';
        return new Response(assets[url.pathname.slice(1)], { headers: { 'Content-Type': type + '; charset=utf-8' } });
      }
      if (url.pathname === '/') return html(assets['index.html']);
      return html(publicDocument(null), 404);
    } catch (error) {
      if (error instanceof SyntaxError) return fail('Os dados enviados são inválidos.');
      console.error(error);
      return fail('Não foi possível concluir a operação. Tente novamente.', 500);
    }
  }
};

