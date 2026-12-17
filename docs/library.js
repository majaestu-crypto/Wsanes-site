// Both values are safe to publish. Never put member emails or file names in this repository.
const CLIENT_ID = '461758982177-embsq0u85fisup2i7oftbp2eiumpgf3q.apps.googleusercontent.com';
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwbJaEzksj8g8QY66LTmnEegHOHToarA9smgIxsawZhdLx9JkwOs_91cqWD-vZylTcH7w/exec';

const state = { categories: [], active: 'All' };
const $ = (id) => document.getElementById(id);
const narrow = window.matchMedia('(max-width: 959px)');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const dateFormat = new Intl.DateTimeFormat('en-CA', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Vancouver'
});

const TYPES = [
  [(m) => m === 'link', 'link', 'Link'],
  [(m) => m === 'application/vnd.google-apps.folder', 'folder', 'Folder'],
  [(m) => m.includes('spreadsheet') || m.includes('excel') || m === 'text/csv', 'sheet', 'Sheet'],
  [(m) => m.includes('presentation') || m.includes('powerpoint'), 'slides', 'Slides'],
  [(m) => m === 'application/pdf', 'pdf', 'PDF'],
  [(m) => m === 'application/vnd.google-apps.form', 'form', 'Form'],
  [(m) => m.includes('document') || m.includes('msword') || m.startsWith('text/'), 'doc', 'Doc'],
  [(m) => m.startsWith('image/'), 'image', 'Image'],
  [(m) => m.startsWith('video/'), 'video', 'Video']
];

/* ---------- Sign-in ---------- */

// The script's sign-in pass is kept in this browser so a refresh doesn't ask for Google again.
const PASS_KEY = 'wsa-library-pass';

function savedPass() {
  try {
    return JSON.parse(localStorage.getItem(PASS_KEY)) || null;
  } catch (e) {
    return null;
  }
}

function savePass(pass) {
  try {
    localStorage.setItem(PASS_KEY, JSON.stringify(pass));
  } catch (e) { /* private browsing: stays signed in for this visit only */ }
}

function forgetPass() {
  try {
    localStorage.removeItem(PASS_KEY);
  } catch (e) { /* nothing stored */ }
}

function startSignIn() {
  google.accounts.id.initialize({ client_id: CLIENT_ID, callback: load, auto_select: true });
  google.accounts.id.renderButton($('gbutton'), {
    theme: 'outline', size: 'large', shape: 'rectangular', text: 'signin_with', width: 280
  });
  if (!savedPass()) google.accounts.id.prompt();
}

function show(view) {
  ['signin', 'loading', 'library'].forEach((id) => { $(id).hidden = id !== view; });
}

function fail(message, email) {
  show('signin');
  const box = $('signin-msg');
  box.replaceChildren(message);
  if (email) {
    const link = el('a', email);
    link.href = 'mailto:' + email;
    box.append(' ', link, '.');
  }
}

// Called by Google's button after a fresh sign-in.
function load(response) {
  return request({ idToken: response.credential });
}

// Uses the saved pass, if any, so returning members go straight to the library.
function resume() {
  const pass = savedPass();
  if (pass && pass.token) request({ session: pass.token });
}

async function request(body) {
  const fresh = Boolean(body.idToken);
  $('signin-msg').textContent = '';
  show('loading');
  try {
    // A plain-text body avoids a CORS preflight, which Apps Script cannot answer.
    const res = await fetch(SCRIPT_URL, { method: 'POST', body: JSON.stringify(body) });
    const data = await res.json();
    if (data.error === 'not_member') {
      forgetPass();
      if (window.google && google.accounts) google.accounts.id.disableAutoSelect();
      fail('This Google account isn’t on the WSA members list. Sign in with the email address the WSA has on file, or email', 'admin@wsanes.ca');
      return;
    }
    if (data.error === 'signin') {
      forgetPass();
      if (fresh) {
        fail('Google sign-in didn’t go through. Sign in again.');
      } else {
        show('signin'); // the saved pass ran out: just show the button
        if (window.google && google.accounts) google.accounts.id.prompt();
      }
      return;
    }
    if (data.error) throw new Error(data.error);

    if (data.session) savePass({ token: data.session, email: data.email });
    state.categories = withSitePages(data.categories.map((c) => ({
      name: c.name,
      files: c.files.map((f) => Object.assign({}, f, { category: c.name }))
    })));
    $('account-email').textContent = data.email || '';
    $('account').hidden = false;
    show('library');
    renderNav();
    renderResults();
  } catch (e) {
    fail('The documents didn’t load. Check your connection, then try again.');
  }
}

/* ---------- Building blocks ---------- */

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function button(label, onClick) {
  const b = el('button', label, 'btn');
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

function kind(mime) {
  const hit = TYPES.find(([test]) => test(mime || ''));
  return hit ? { key: hit[1], label: hit[2] } : { key: 'file', label: 'File' };
}

function highlight(text, q) {
  const frag = document.createDocumentFragment();
  const i = q ? text.toLowerCase().indexOf(q) : -1;
  if (i < 0) {
    frag.append(text);
    return frag;
  }
  const m = el('mark', text.slice(i, i + q.length));
  frag.append(text.slice(0, i), m, text.slice(i + q.length));
  return frag;
}

// "https://www.wsanes.ca/budget/" and "/budget/" both show as "wsanes.ca/budget".
function address(url) {
  try {
    const u = new URL(url, window.location.href);
    return (u.host.replace(/^www\./, '') + u.pathname + u.search).replace(/\/$/, '');
  } catch (e) {
    return url;
  }
}

// Only secure links and pages on this site are clickable.
function safeHref(url) {
  try {
    const u = new URL(url, window.location.href);
    return u.protocol === 'https:' || u.origin === window.location.origin ? u.href : '';
  } catch (e) {
    return '';
  }
}

// Adds this site's short-link pages (front matter "toc: true", e.g. /budget) to the list,
// filed under their "group". Jekyll writes the list into the page when GitHub publishes it.
//
// Each destination is listed once. Priority: a file in the Drive folder, then a Links sheet row,
// then a short-link page. A short address that opens the same destination is shown on the row kept.
const SITE_HOSTS = ['wsanes.ca', window.location.host.replace(/^www\./, '')];

// The same destination gives the same key: a Drive file by its ID, anything else by its address.
function destinationKey(url) {
  if (!url) return '';
  let u;
  try {
    u = new URL(url, window.location.href);
  } catch (e) {
    return '';
  }
  const host = u.host.replace(/^www\./, '').toLowerCase();
  if (/(^|\.)google\.com$/.test(host)) {
    const m = u.pathname.match(/\/(?:d|folders)\/([\w-]{10,})/);
    const id = m ? m[1] : u.searchParams.get('id');
    if (id) return 'drive:' + id;
  }
  return host + u.pathname.replace(/\/+$/, '') + u.search;
}

function sitePath(url) {
  try {
    const u = new URL(url, window.location.href);
    return SITE_HOSTS.includes(u.host.replace(/^www\./, '')) ? u.pathname.replace(/\/+$/, '') : null;
  } catch (e) {
    return null;
  }
}

function withSitePages(categories) {
  let pages = [];
  try {
    pages = JSON.parse($('site-pages').textContent) || [];
  } catch (e) {
    pages = [];
  }
  pages = pages.filter((p) => p && p.name && p.url);
  const byPath = {};
  pages.forEach((p) => { byPath[sitePath(p.url)] = p; });

  const seen = {};
  const drop = new Set();
  const all = categories.flatMap((c) => c.files);

  // Drive files first. Two Drive entries for one file (a shortcut placed in a second folder) both stay.
  all.filter((f) => f.type !== 'link').forEach((f) => {
    const key = f.id ? 'drive:' + f.id : destinationKey(f.url);
    if (key && !seen[key]) seen[key] = f;
  });

  // Links sheet rows: a row that opens a file already listed, or repeats another row, is dropped.
  all.filter((f) => f.type === 'link').forEach((f) => {
    let key = destinationKey(f.url);
    const page = byPath[sitePath(f.url)];
    if (page) {
      page.used = true;
      f.short = page.url;
      key = destinationKey(page.target || page.url);
    }
    if (key && seen[key]) {
      drop.add(f);
      if (f.short && !seen[key].short) seen[key].short = f.short;
      return;
    }
    if (key) seen[key] = f;
  });

  // Short-link pages: shown on the matching row if there is one, otherwise as a link of their own.
  pages.forEach((p) => {
    if (p.used) return;
    const match = seen[destinationKey(p.target || p.url)] || seen[destinationKey(p.url)];
    if (match) {
      if (!match.short) match.short = p.url;
      return;
    }
    const name = p.group || 'Other';
    let cat = categories.find((c) => c.name === name);
    if (!cat) {
      cat = { name: name, files: [] };
      categories.push(cat);
    }
    const item = { name: p.name, url: p.url, short: p.url, type: 'link', updated: '', path: '', note: p.description || '', category: name };
    cat.files.push(item);
    seen[destinationKey(p.target || p.url)] = item;
  });

  return categories
    .map((c) => ({ name: c.name, files: c.files.filter((f) => !drop.has(f)).sort((a, b) => a.name.localeCompare(b.name)) }))
    .filter((c) => c.files.length)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function row(f, q, showCategory) {
  const a = el('a', null, 'doc');
  const href = safeHref(f.url);
  if (href) a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';

  const t = kind(f.type);
  const main = el('span', null, 'doc-main');
  const name = el('span', null, 'doc-name');
  name.append(highlight(f.name, q));
  main.append(name);
  const where = t.key === 'link' ? address(f.short || f.url)
    : showCategory ? [f.category, f.path].filter(Boolean).join(' / ') : f.path;
  if (where) main.append(el('span', where, 'doc-path'));
  if (t.key !== 'link' && f.short) main.append(el('span', address(f.short), 'doc-path'));

  a.append(el('span', t.label, 'tag tag-' + t.key), main);
  if (f.updated) {
    const date = el('time', 'Updated ' + dateFormat.format(new Date(f.updated)), 'doc-date');
    date.dateTime = f.updated;
    a.append(date);
  }
  return a;
}

function countLabel(files) {
  const links = files.filter((f) => f.type === 'link').length;
  const noun = links === 0 ? 'document' : links === files.length ? 'link' : 'item';
  return files.length + ' ' + noun + (files.length === 1 ? '' : 's');
}

function group(title, files, opts) {
  const section = el('section', null, 'group');
  const head = el('div', null, 'group-head');
  head.append(el('h2', title));
  if (opts.count) head.append(el('span', countLabel(files), 'count'));
  const list = el('div', null, 'doc-list');
  files.forEach((f) => list.append(row(f, opts.q, opts.showCategory)));
  section.append(head, list);
  return section;
}

/* ---------- Rendering ---------- */

function renderNav() {
  const total = state.categories.reduce((n, c) => n + c.files.length, 0);
  const tabs = [{ name: 'All', n: total }].concat(state.categories.map((c) => ({ name: c.name, n: c.files.length })));
  $('cats').replaceChildren(...tabs.map(({ name, n }) => {
    const b = el('button', null, 'cat');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(name === state.active));
    b.append(el('span', name, 'cat-name'), el('span', String(n), 'cat-n'));
    b.addEventListener('click', () => choose(name));
    return b;
  }));
}

function renderResults() {
  const raw = $('search').value.trim();
  const q = raw.toLowerCase();
  const out = [];
  let total = 0;

  if (!q && state.active === 'All') {
    const recent = state.categories.flatMap((c) => c.files)
      .filter((f, i, list) => f.updated && list.findIndex((g) => (g.id || g.url) === (f.id || f.url)) === i)
      .sort((a, b) => b.updated.localeCompare(a.updated))
      .slice(0, 5);
    if (recent.length) out.push(group('Recently updated', recent, { q: '', showCategory: true, count: false }));
  }

  state.categories.forEach((c) => {
    if (state.active !== 'All' && c.name !== state.active) return;
    const files = c.files.filter((f) => !q || [f.name, f.path, f.category, f.note, f.short ? address(f.short) : '', f.type === 'link' ? address(f.url) : ''].join(' ').toLowerCase().includes(q));
    total += files.length;
    if (files.length) out.push(group(c.name, files, { q, showCategory: false, count: true }));
  });

  if (!total) out.splice(0, out.length, emptyState(raw));
  $('results').replaceChildren(...out);
  $('live').textContent = q ? total + (total === 1 ? ' document matches' : ' documents match') + ' your search' : '';
}

function emptyState(raw) {
  const box = el('div', null, 'empty');
  if (!raw) {
    box.append(el('p', 'No documents have been added yet.'));
    return box;
  }
  const scope = state.active === 'All' ? '' : ' in ' + state.active;
  box.append(el('p', 'No documents match “' + raw + '”' + scope + '.'));
  const actions = el('div', null, 'empty-actions');
  if (state.active !== 'All') actions.append(button('Search all categories', () => choose('All')));
  actions.append(button('Clear search', () => {
    $('search').value = '';
    renderResults();
    $('search').focus();
  }));
  box.append(actions);
  return box;
}

function choose(name) {
  state.active = name;
  renderNav();
  renderResults();
  const current = $('cats').querySelector('[aria-pressed="true"]');
  current.focus({ preventScroll: true });
  if (narrow.matches) {
    current.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  }
  // If the person had scrolled down, bring the top of the new list into view.
  const offset = narrow.matches ? $('controls').offsetHeight + 12 : 24;
  const top = $('results').getBoundingClientRect().top;
  if (top < offset) window.scrollTo({ top: window.scrollY + top - offset });
}

/* ---------- Keyboard and buttons ---------- */

$('search').addEventListener('input', renderResults);
$('search').addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && e.target.value) {
    e.target.value = '';
    renderResults();
  }
  if (e.key === 'Enter') e.target.blur(); // closes the phone keyboard
});

document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || $('library').hidden) return;
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;
  e.preventDefault();
  $('search').focus();
});

$('signout').addEventListener('click', () => {
  forgetPass();
  if (window.google && google.accounts) google.accounts.id.disableAutoSelect();
  window.location.reload();
});

resume();
