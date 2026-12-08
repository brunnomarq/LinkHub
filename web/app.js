const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const notice = document.querySelector('#notice');

const paths = {
  link: '<path d="M10 13.5a4 4 0 0 0 5.7.5l3.2-3.2a4 4 0 0 0-5.7-5.7l-1.8 1.8M14 10.5a4 4 0 0 0-5.7-.5l-3.2 3.2a4 4 0 0 0 5.7 5.7l1.8-1.8"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  layers: '<rect x="4" y="3" width="13" height="15" rx="2"/><path d="M8 21h10a2 2 0 0 0 2-2V9M8 8h5m-5 4h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m10 3-.6 2.3-2 .9-2.1-.9-2 3.4 1.7 1.6v2.4l-1.7 1.6 2 3.4 2.1-.9 2 .9.6 2.3h4l.6-2.3 2-.9 2.1.9 2-3.4-1.7-1.6v-2.4l1.7-1.6-2-3.4-2.1.9-2-.9L14 3z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18 13 13 0 0 1 0-18Z"/>',
  edit: '<path d="m15 5 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  spark: '<path d="M12 3c.9 5.2 3.8 8.1 9 9-5.2.9-8.1 3.8-9 9-.9-5.2-3.8-8.1-9-9 5.2-.9 8.1-3.8 9-9Z"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18h2"/>',
  desktop: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  up: '<path d="m6 14 6-6 6 6"/>',
  down: '<path d="m6 10 6 6 6-6"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>'
};

const icon = name => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
const brand = () => '<a class="brand" href="#painel"><span class="brand-mark">' + icon('link') + '</span>LinkHub</a>';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
const initials = name => (name || 'Link Hub').trim().split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase();
const slugify = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,60).replace(/^-|-$/g,'');
const pageUrl = slug => location.origin + '/p/' + slug;
const day = date => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(date));

const themes = {
  light: { label: 'Rosa', background: '#f8dbe6', text: '#2c1842', button: '#ffffff', buttonText: '#2c1842' },
  blue: { label: 'Índigo', background: '#dbe4ff', text: '#18235d', button: '#3745ab', buttonText: '#ffffff' },
  green: { label: 'Sálvia', background: '#dbedcd', text: '#1b3b26', button: '#ffffff', buttonText: '#1b3b26' }
};

const state = { workspace: null, draft: null, dirty: false, busy: false, desktopPreview: false, route: '' };
let alertTimer;

async function api(path, method = 'GET', data) {
  const response = await fetch('/api/' + path, { method, headers: data ? { 'Content-Type': 'application/json' } : {}, body: data ? JSON.stringify(data) : undefined });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status });
  return result;
}

function message(text) {
  notice.textContent = text;
  notice.hidden = false;
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => { notice.hidden = true; }, 4300);
}

function button(label, image, action, classes = '', data = '') {
  return '<button type="button" class="button ' + classes + '" data-action="' + action + '" ' + data + '>' + (image ? icon(image) : '') + esc(label) + '</button>';
}

function iconButton(label, image, action, data = '') {
  return '<button type="button" class="icon-button" title="' + esc(label) + '" aria-label="' + esc(label) + '" data-action="' + action + '" ' + data + '>' + icon(image) + '</button>';
}

function status(page) {
  return '<span class="status' + (page.publicSlug ? ' published' : '') + '">' + (page.publicSlug ? 'Publicada' : 'Rascunho') + '</span>';
}

function nav() {
  const { profile, identity } = state.workspace;
  const name = profile.name || identity.name || 'Minha conta';
  const active = state.route.startsWith('editar/') ? 'paginas' : state.route;
  return '<aside class="sidebar">' + brand() + '<nav aria-label="Menu principal">' +
    [['painel', 'grid', 'Dashboard'], ['paginas', 'layers', 'Minhas páginas'], ['configuracoes', 'settings', 'Configurações']]
      .map(([href, image, label]) => '<a class="nav-link" href="#' + href + '"' + (active === href ? ' aria-current="page"' : '') + '>' + icon(image) + label + '</a>').join('') +
    '</nav><a class="account" href="#configuracoes"><span class="account-avatar">' + esc(initials(name)) + '</span><span class="account-copy"><strong>' + esc(name) + '</strong><small>' + esc(profile.email || identity.email || 'Configurações da conta') + '</small></span>' + icon('chevron') + '</a></aside>';
}

function shell(label, content) {
  return '<div class="shell">' + nav() + '<header class="header">' + brand() +
    '<div class="breadcrumb"><span>Meu espaço</span>' + icon('chevron') + '<strong>' + label + '</strong></div>' +
    button('Nova página', 'plus', 'new') + '</header><main class="main" id="main">' + content + '</main></div>';
}

function safeAvatar(value) {
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(value)) return value;
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {}
  return '';
}

function avatar(page, avatarClass) {
  const source = safeAvatar(page.avatar);
  return source
    ? '<img class="' + avatarClass + '" src="' + esc(source) + '" alt="" referrerpolicy="no-referrer">'
    : '<span class="' + avatarClass + ' monogram">' + esc(initials(page.name)) + '</span>';
}

function card(page) {
  const id = esc(page.id);
  const url = page.publicSlug ? pageUrl(page.publicSlug) : '';
  const count = page.links.length;
  const address = page.publicSlug ? '/p/' + page.publicSlug : '/p/' + page.slug;
  return '<article class="page-card"><div class="cover" style="--cover:' + page.theme.background + ';--cover-ink:' + page.theme.text + '" aria-hidden="true"><div class="mini-page">' +
    (page.avatar ? avatar(page, 'mini-avatar') : '<span class="mini-avatar">' + esc(initials(page.name)) + '</span>') +
    '<span class="mini-name"></span><span class="mini-link"></span><span class="mini-link"></span></div></div>' +
    '<div class="card-content"><div class="card-title"><h3 title="' + esc(page.name) + '">' + esc(page.name) + '</h3>' + status(page) + '</div>' +
    '<p class="page-address" title="' + esc(address) + '">' + esc(address) + '</p><div class="card-footer"><span class="link-count">' + icon('link') + count + (count === 1 ? ' link' : ' links') + '</span><span class="spacer"></span>' +
    '<a class="button secondary" href="#editar/' + id + '">' + icon('edit') + 'Editar</a><details class="card-menu"><summary class="icon-button" aria-label="Ações de ' + esc(page.name) + '" title="Mais ações">' + icon('more') + '</summary><menu>' +
    (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">Abrir página</a><button type="button" data-action="copy" data-slug="' + esc(page.publicSlug) + '">Copiar endereço</button>' : '') +
    '<button type="button" data-action="remove-page" data-id="' + id + '">Excluir página</button></menu></details></div></div></article>';
}

function cards(pages) {
  return pages.length ? '<div class="page-grid">' + pages.map(card).join('') + '</div>'
    : '<div class="empty"><h3>Você ainda não tem páginas</h3><p>Crie sua primeira página e adicione os links que deseja compartilhar.</p>' + button('Criar página', 'plus', 'new') + '</div>';
}

function dashboard() {
  const { pages, profile, identity } = state.workspace;
  const name = (profile.name || identity.name || '').trim().split(/\s+/)[0];
  const facts = [
    ['layers', 'Páginas criadas', pages.length],
    ['link', 'Links cadastrados', pages.reduce((count, page) => count + page.links.length, 0)],
    ['globe', 'Páginas publicadas', pages.filter(page => page.publicSlug).length]
  ];
  return '<div class="page-heading"><div><h1>' + (name ? 'Olá, ' + esc(name) + '!' : 'Seu dashboard') + '</h1><p>Gerencie suas páginas de links em um só lugar.</p></div></div>' +
    '<section class="hero"><div class="hero-grid" aria-hidden="true"></div><div class="hero-art" aria-hidden="true"><span class="orbit third"></span><span class="hero-planet">' + icon('link') + '</span><span class="orbit"></span><span class="orbit second"></span><span class="spark a">✦</span><span class="spark b">✦</span><span class="spark c">✧</span><span class="hero-tile a">' + icon('spark') + '</span><span class="hero-tile b">' + icon('globe') + '</span></div>' +
    '<div class="hero-content"><h2>Todos os seus links. Um só endereço.</h2><p>Crie uma página com a sua identidade e compartilhe tudo o que importa.</p>' + button('Criar uma página', 'plus', 'new') + '</div></section>' +
    '<section class="stats" aria-label="Resumo da conta">' + facts.map(([image, label, value]) => '<div class="stat"><span class="stat-icon">' + icon(image) + '</span><div><div class="stat-label">' + label + '</div><strong class="stat-value">' + value + '</strong></div></div>').join('') +
    '</section><section><div class="section-heading"><h2>Páginas recentes</h2><a class="button plain" href="#paginas">Ver todas</a></div>' + cards(pages.slice(0, 3)) + '</section>';
}

function pagesView() {
  const count = state.workspace.pages.length;
  return '<div class="page-heading"><div><h1>Minhas páginas</h1><p>' + count + (count === 1 ? ' página no seu espaço' : ' páginas no seu espaço') + '</p></div></div>' + cards(state.workspace.pages);
}

function settings() {
  const { profile, identity } = state.workspace;
  return '<div class="page-heading"><div><h1>Configurações</h1><p>Atualize seus dados e as preferências do seu espaço.</p></div></div><div class="settings"><form id="settings-form"><section class="panel fields"><h2>Dados da conta</h2>' +
    '<label>Nome de exibição<input name="name" maxlength="80" autocomplete="name" value="' + esc(profile.name || identity.name) + '"></label>' +
    '<label>E-mail de contato<input type="email" name="email" maxlength="180" autocomplete="email" value="' + esc(profile.email || identity.email) + '"></label></section>' +
    '<section class="panel fields"><h2>Preferências</h2><label>Paleta padrão para novas páginas<select name="defaultTheme">' +
    Object.entries(themes).map(([key, theme]) => '<option value="' + key + '"' + (profile.defaultTheme === key ? ' selected' : '') + '>' + theme.label + '</option>').join('') +
    '</select></label></section><button class="button" type="submit">Salvar configurações</button></form>' +
    (identity.local ? '' : '<section class="panel"><h2>Sessão</h2><a class="button plain" href="/signout-with-chatgpt?return_to=/" target="_top">Sair da conta</a></section>') + '</div>';
}

function linkRows() {
  return state.draft.links.map((link, index, links) => '<div class="link-row" data-index="' + index + '">' +
    '<label>Título do link<input data-link="title" maxlength="100" value="' + esc(link.title) + '" placeholder="Ex.: Meu portfólio"></label>' +
    '<label>Endereço do link<input data-link="url" inputmode="url" maxlength="2048" value="' + esc(link.url) + '" placeholder="https://"></label>' +
    '<div class="link-tools"><label><input type="checkbox" data-link="enabled"' + (link.enabled ? ' checked' : '') + '> Visível</label>' +
    iconButton('Mover link para cima', 'up', 'up', index === 0 ? 'disabled' : '') +
    iconButton('Mover link para baixo', 'down', 'down', index === links.length - 1 ? 'disabled' : '') +
    iconButton('Excluir link', 'trash', 'remove-link') + '</div></div>').join('') ||
    '<p class="hint">Adicione os links que você quer divulgar.</p>';
}

function selectField(key, label, entries) {
  return '<label>' + label + '<select data-field="' + key + '">' + entries.map(([value, text]) => '<option value="' + value + '"' + (state.draft[key] === value ? ' selected' : '') + '>' + text + '</option>').join('') + '</select></label>';
}

function editor() {
  const p = state.draft;
  return '<div class="page-heading editor-heading"><div><h1>Editar página</h1><p id="edit-status">' + status(p) + ' <span id="save-state">' + (p.hasChanges ? 'Alterações aguardando publicação' : 'Atualizada em ' + day(p.updatedAt)) + '</span></p></div><div class="actions">' +
    (p.publicSlug ? button('Copiar URL', 'link', 'copy', 'secondary', 'data-slug="' + esc(p.publicSlug) + '"') : '') +
    button('Salvar rascunho', '', 'save', 'secondary') + button('Publicar', 'globe', 'publish') + '</div></div>' +
    '<div class="editor-grid"><div class="editor-form"><section class="panel fields"><h2>Perfil da página</h2>' +
    '<label>Nome<input data-field="name" maxlength="90" value="' + esc(p.name) + '"></label>' +
    '<label>Descrição<textarea data-field="description" maxlength="260">' + esc(p.description) + '</textarea></label>' +
    '<label>Endereço da página<input data-field="slug" maxlength="60" pattern="[a-z0-9]+(-[a-z0-9]+)*" value="' + esc(p.slug) + '" aria-describedby="slug-help"></label><p class="hint" id="slug-help">Use letras minúsculas, números e hífens.</p>' +
    '<label>URL da imagem<input data-field="avatar" inputmode="url" placeholder="https://" value="' + esc(p.avatar.startsWith('data:') ? '' : p.avatar) + '"></label>' +
    '<label>Enviar imagem<input id="avatar-file" type="file" accept="image/jpeg,image/png,image/webp"></label><div class="actions">' + button('Remover imagem', '', 'remove-avatar', 'plain') + '</div></section>' +
    '<section class="panel"><div class="panel-head"><h2>Links</h2>' + button('Adicionar link', 'plus', 'add-link', 'secondary') + '</div><div id="link-rows">' + linkRows() + '</div></section>' +
    '<section class="panel fields"><h2>Aparência</h2><div class="palette" aria-label="Paletas">' +
    Object.entries(themes).map(([key, theme]) => '<button class="swatch" type="button" data-action="theme" data-theme="' + key + '" style="--swatch:' + theme.background + '">' + theme.label + '</button>').join('') +
    '</div><div class="color-grid">' + [['background','Fundo'],['text','Texto'],['button','Botões'],['buttonText','Texto dos botões']].map(([key, label]) => '<label class="color-field"><input type="color" data-color="' + key + '" value="' + p.theme[key] + '">' + label + '</label>').join('') + '</div>' +
    selectField('shape','Formato dos botões',[['rounded','Arredondado'],['pill','Pílula'],['square','Reto']]) +
    selectField('style','Estilo dos botões',[['filled','Preenchido'],['outline','Contorno']]) +
    '</section></div><section class="panel preview-panel"><div class="panel-head"><h2>Prévia</h2><div class="preview-modes">' +
    iconButton('Prévia para celular','phone','phone','aria-pressed="' + !state.desktopPreview + '"') +
    iconButton('Prévia para computador','desktop','desktop','aria-pressed="' + state.desktopPreview + '"') +
    '</div></div><div class="preview-frame' + (state.desktopPreview ? ' desktop' : '') + '" id="preview"></div></section></div>';
}

function preview() {
  const p = state.draft;
  const frame = document.querySelector('#preview');
  if (!frame) return;
  frame.classList.toggle('desktop', state.desktopPreview);
  const shape = { rounded:'14px', pill:'50px', square:'3px' }[p.shape];
  const style = Object.entries(p.theme).map(([key, value]) => '--' + key + ':' + value).join(';') + ';--radius:' + shape;
  frame.innerHTML = '<div class="public-page" style="' + esc(style) + '">' + avatar(p, 'public-avatar') +
    '<h1>' + esc(p.name || 'Nome da página') + '</h1><p>' + esc(p.description) + '</p><div class="public-links">' +
    p.links.filter(link => link.enabled && link.title.trim()).map(link => '<span class="public-link ' + p.style + '">' + esc(link.title) + '</span>').join('') +
    '</div><footer>LinkHub</footer></div>';
}

function render(focusMain = false) {
  let label, content;
  if (state.route === 'configuracoes') {
    label = 'Configurações';
    content = settings();
  } else if (state.route === 'paginas') {
    label = 'Minhas páginas';
    content = pagesView();
  } else if (state.draft) {
    label = 'Editor de páginas';
    content = editor();
  } else {
    label = 'Dashboard';
    content = dashboard();
  }
  document.title = label + ' · LinkHub';
  app.innerHTML = shell(label, content);
  preview();
  if (focusMain) {
    const main = document.querySelector('#main');
    main.tabIndex = -1;
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function route(initial = false) {
  const next = location.hash.slice(1) || 'painel';
  if (state.route === next) return;
  if (state.dirty && !window.confirm('Sair do editor e descartar as alterações não salvas?')) {
    history.replaceState(null, '', '#' + state.route);
    return;
  }
  const existing = next.startsWith('editar/') && state.workspace.pages.find(page => page.id === next.slice(7));
  state.route = existing || ['paginas', 'configuracoes'].includes(next) ? next : 'painel';
  if (state.route !== next) history.replaceState(null, '', '#painel');
  state.draft = existing ? structuredClone(existing) : null;
  state.dirty = false;
  render(!initial);
}

function dirty() {
  state.dirty = true;
  const label = document.querySelector('#save-state');
  if (label) label.textContent = 'Alterações não salvas';
  preview();
}

function showDialog(title, description, form) {
  dialog.innerHTML = '<h2 id="dialog-title">' + esc(title) + '</h2>' + (description ? '<p>' + esc(description) + '</p>' : '') + form;
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.showModal();
}

function newPage() {
  showDialog('Criar página', 'Escolha o nome e o endereço da sua página de links.',
    '<form id="new-form"><label>Nome da página<input name="name" required maxlength="90" autofocus placeholder="Ex.: Estúdio Aurora"></label>' +
    '<label>Endereço da página<input name="slug" required maxlength="60" pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="estudio-aurora"></label>' +
    '<p class="form-error" role="alert" hidden></p><div class="actions">' + button('Cancelar', '', 'close', 'secondary') + '<button class="button" type="submit">Criar página</button></div></form>');
}

function upsert(page) {
  state.workspace.pages = [page, ...state.workspace.pages.filter(item => item.id !== page.id)];
}

async function save(publish) {
  if (state.busy || !state.draft) return;
  const draft = state.draft;
  const nameField = document.querySelector('[data-field="name"]');
  const slugField = document.querySelector('[data-field="slug"]');
  if (!draft.name.trim()) {
    nameField.focus();
    message('Informe o nome da página.');
    return;
  }
  if (!draft.slug || !slugField.checkValidity()) {
    slugField.focus();
    message('Informe um endereço com letras minúsculas, números e hífens.');
    return;
  }
  state.busy = true;
  const controls = [...app.querySelectorAll('button, input, select, textarea')].filter(element => !element.disabled);
  for (const element of controls) element.disabled = true;
  try {
    const saved = await api('pages/' + draft.id + (publish ? '/publish' : ''), 'PUT', draft);
    upsert(saved);
    if (state.draft !== draft) return;
    state.draft = structuredClone(saved);
    state.dirty = false;
    render();
    message(publish ? 'Página publicada.' : 'Rascunho salvo.');
  } catch (error) {
    message(error.message);
  } finally {
    state.busy = false;
    for (const element of controls) element.disabled = false;
  }
}

async function copy(slug) {
  const url = pageUrl(slug);
  try {
    await navigator.clipboard.writeText(url);
    message('Endereço copiado.');
  } catch {
    showDialog('Endereço da página', '', '<form method="dialog"><label>Link para compartilhar<input readonly value="' + esc(url) + '"></label><button class="button">Fechar</button></form>');
    dialog.querySelector('input').select();
  }
}

async function upload(file) {
  if (!file || !state.draft) return;
  const draft = state.draft;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
    message('Escolha uma imagem PNG, JPEG ou WebP de até 12 MB.');
    return;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(480 / Math.max(bitmap.width, bitmap.height), 1);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    let data = canvas.toDataURL('image/webp', .82);
    if (data.length >= 280000) data = canvas.toDataURL('image/jpeg', .65);
    if (data.length >= 280000 || !/^data:image\/(png|jpeg|webp);base64,/.test(data)) throw new Error();
    if (state.draft !== draft) return;
    draft.avatar = data;
    document.querySelector('[data-field="avatar"]').value = '';
    dirty();
    message('Imagem adicionada à prévia.');
  } catch {
    message('Não foi possível ler essa imagem.');
  }
}

document.addEventListener('click', event => {
  const target = event.target.closest('[data-action]');
  for (const menu of document.querySelectorAll('.card-menu[open]')) {
    if (!menu.contains(event.target) || target) menu.open = false;
  }
  if (!target || state.busy) return;
  const action = target.dataset.action;
  if (action === 'new') return newPage();
  if (action === 'close') return dialog.close();
  if (action === 'copy') return copy(target.dataset.slug);
  if (action === 'save' || action === 'publish') return save(action === 'publish');
  if (action === 'remove-page') {
    const page = state.workspace.pages.find(item => item.id === target.dataset.id);
    return showDialog('Excluir ' + page.name + '?', 'A página e seus links serão excluídos, e o endereço publicado deixará de funcionar.',
      '<form id="delete-form" data-id="' + esc(page.id) + '"><p class="form-error" role="alert" hidden></p><div class="actions">' +
      button('Cancelar', '', 'close', 'secondary') + '<button class="button danger" type="submit">Excluir página</button></div></form>');
  }
  if (!state.draft) return;
  if (action === 'phone' || action === 'desktop') {
    state.desktopPreview = action === 'desktop';
    document.querySelector('[data-action="phone"]').setAttribute('aria-pressed', String(!state.desktopPreview));
    document.querySelector('[data-action="desktop"]').setAttribute('aria-pressed', String(state.desktopPreview));
    return preview();
  }
  if (action === 'theme') {
    const { label, ...theme } = themes[target.dataset.theme];
    state.draft.theme = theme;
    for (const input of document.querySelectorAll('[data-color]')) input.value = theme[input.dataset.color];
    return dirty();
  }
  if (action === 'remove-avatar') {
    state.draft.avatar = '';
    document.querySelector('[data-field="avatar"]').value = '';
    document.querySelector('#avatar-file').value = '';
    return dirty();
  }
  const links = state.draft.links;
  const index = Number(target.closest('[data-index]')?.dataset.index);
  let moveTo = index;
  if (action === 'add-link') {
    links.push({ id: crypto.randomUUID(), title: '', url: '', enabled: true });
    moveTo = links.length - 1;
  } else if (action === 'remove-link') {
    links.splice(index, 1);
    moveTo = Math.min(index, links.length - 1);
  } else if (action === 'up' || action === 'down') {
    moveTo = index + (action === 'up' ? -1 : 1);
    [links[index], links[moveTo]] = [links[moveTo], links[index]];
  } else return;
  document.querySelector('#link-rows').innerHTML = linkRows();
  const row = document.querySelector('[data-index="' + moveTo + '"]');
  const movedControl = row?.querySelector('[data-action="' + action + '"]:not(:disabled)');
  (movedControl || row?.querySelector('input') || document.querySelector('[data-action="add-link"]')).focus();
  dirty();
});

document.addEventListener('input', event => {
  const field = event.target;
  if (field.form?.id === 'new-form' && field.name === 'name') {
    const slug = field.form.elements.slug;
    if (!slug.dataset.edited) slug.value = slugify(field.value);
  }
  if (field.form?.id === 'new-form' && field.name === 'slug') field.dataset.edited = 'true';
  if (!state.draft) return;
  if (field.dataset.field) state.draft[field.dataset.field] = field.value;
  else if (field.dataset.color) state.draft.theme[field.dataset.color] = field.value;
  else if (field.dataset.link) {
    const link = state.draft.links[Number(field.closest('[data-index]').dataset.index)];
    link[field.dataset.link] = field.type === 'checkbox' ? field.checked : field.value;
  } else return;
  dirty();
});

document.addEventListener('change', event => {
  if (event.target.id === 'avatar-file') upload(event.target.files[0]);
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (!['settings-form','new-form','delete-form'].includes(form.id)) return;
  event.preventDefault();
  const submit = form.querySelector('[type="submit"]');
  const data = Object.fromEntries(new FormData(form));
  const errorField = form.querySelector('.form-error');
  submit.disabled = true;
  if (errorField) errorField.hidden = true;
  try {
    if (form.id === 'settings-form') {
      state.workspace.profile = await api('profile', 'PUT', data);
      if (state.route === 'configuracoes') render();
      message('Configurações salvas.');
    } else if (form.id === 'new-form') {
      const page = await api('pages', 'POST', { ...data, theme: themes[state.workspace.profile.defaultTheme] });
      upsert(page);
      dialog.close();
      if (state.dirty && !window.confirm('Abrir a nova página e descartar as alterações não salvas no editor atual?')) {
        message('Página criada. Ela está em Minhas páginas.');
        return;
      }
      state.dirty = false;
      location.hash = 'editar/' + page.id;
      message('Página criada.');
    } else {
      await api('pages/' + form.dataset.id, 'DELETE');
      state.workspace.pages = state.workspace.pages.filter(page => page.id !== form.dataset.id);
      dialog.close();
      render();
      message('Página excluída.');
    }
  } catch (error) {
    if (errorField) {
      errorField.textContent = error.message;
      errorField.hidden = false;
    } else message(error.message);
  } finally {
    submit.disabled = false;
  }
});

window.addEventListener('hashchange', () => { if (state.workspace) route(); });
window.addEventListener('beforeunload', event => {
  if (state.dirty) {
    event.preventDefault();
    event.returnValue = '';
  }
});

try {
  state.workspace = await api('workspace');
  route(true);
} catch (error) {
  app.innerHTML = '<main class="login">' + brand() + '<h1>Seu espaço LinkHub</h1><p>' + esc(error.message) + '</p>' +
    (error.status === 401 ? '<a class="button" href="/signin-with-chatgpt?return_to=/" target="_top">Entrar com ChatGPT</a>' : '<a class="button" href="/">Tentar novamente</a>') + '</main>';
} finally {
  app.removeAttribute('aria-busy');
}

