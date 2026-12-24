// PLANNER OS shell: navigation, routing, global search, shortcuts, theme.
import { S, get, esc, $, toast, openForm, todayISO, modal } from './ui.js';
import { initTimer, startFocus } from './timer.js';

// 24×24 stroke icons (drawn for PLANNER OS).
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  planner: '<path d="M4 6h9M4 12h9M4 18h6"/><path d="m15 16 2.5 2.5L22 14"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  academic: '<path d="M2 5.5h6a4 4 0 0 1 4 4V21a3 3 0 0 0-3-3H2z"/><path d="M22 5.5h-6a4 4 0 0 0-4 4V21a3 3 0 0 1 3-3h7z"/>',
  skills: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  projects: '<path d="m21 8-9-5-9 5 9 5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
  business: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  finance: '<path d="M7 4h11M7 9h11M10 4c5.5 0 5.5 9 0 9H7l8 8"/>',
  career: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  life: '<path d="M12 20s-7.5-4.6-9.2-9.4A4.6 4.6 0 0 1 12 7.3a4.6 4.6 0 0 1 9.2 3.3C19.5 15.4 12 20 12 20z"/>',
  knowledge: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  analytics: '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>',
  mentor: '<path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7-5.6-1.9L10.1 9z"/><path d="M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  settings: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

const NAV = [
  ['label', 'Today'],
  ['#/', 'dashboard', 'Command Centre', 'dashboard'],
  ['#/planner', 'planner', 'Daily Planner', 'planner'],
  ['#/calendar', 'calendar', 'Calendar', 'calendar'],
  ['label', 'Study & growth'],
  ['#/academic', 'academic', 'Academic HQ', 'academic'],
  ['#/skills', 'skills', 'Skill Academy', 'skills'],
  ['#/projects', 'projects', 'Project Lab', 'projects'],
  ['label', 'More'],
  ['#/business', 'business', 'Business HQ', 'business'],
  ['#/finance', 'finance', 'Financial HQ', 'finance'],
  ['#/career', 'career', 'Career HQ', 'career'],
  ['#/life', 'life', 'Goals & Habits', 'life'],
  ['#/knowledge', 'knowledge', 'Knowledge Centre', 'knowledge'],
  ['label', 'Insights & system'],
  ['#/analytics', 'analytics', 'Analytics & Reviews', 'analytics'],
  ['#/settings', 'settings', 'Settings & Backup', 'settings'],
];
const PAGES = NAV.filter(n => n[0] !== 'label');
const modules = {};
async function loadView(name) {
  if (!modules[name]) modules[name] = await import(`./views/${name}.js`);
  return modules[name];
}

// Pages switched off in Settings leave the menu (their data stays); a section label with nothing under it goes too.
const visibleNav = () => {
  const hidden = new Set(S.settings?.hidden_modules || []);
  return NAV.filter(n => n[0] === 'label' || !hidden.has(n[3]))
    .filter((n, i, a) => n[0] !== 'label' || (a[i + 1] && a[i + 1][0] !== 'label'));
};

function renderNav(path) {
  const top = '#/' + (path.split('/')[1] || '');
  $('#nav').innerHTML = visibleNav().map(n => n[0] === 'label' ? `<div class="nav-label">${esc(n[1])}</div>`
    : `<a href="${n[0]}" class="${n[0] === top ? 'active' : ''}" ${n[0] === top ? 'aria-current="page"' : ''}><span class="ico">${icon(n[1])}</span>${esc(n[2])}</a>`).join('');
}

let renderSeq = 0;
let lastPath = null;
async function route() {
  const hash = location.hash || '#/';
  const [path, query] = hash.split('?');
  const parts = path.replace(/^#\/?/, '').split('/').filter(Boolean);
  const params = Object.fromEntries(new URLSearchParams(query || ''));
  renderNav(path);
  $('#sidebar').classList.remove('open');
  if (path !== lastPath) { scrollTo(0, 0); lastPath = path; }   // a new page opens at the top; a data refresh keeps your place
  const entry = PAGES.find(n => n[0] === '#/' + (parts[0] || '')) || (parts[0] === 'search' ? [0, 0, 'Search', 'search'] : null);
  // Fresh element each render so listeners from the previous page never accumulate.
  const old = $('#view');
  const view = old.cloneNode(false);
  old.replaceWith(view);
  if (!entry) { view.innerHTML = `<div class="empty-big"><h3>Page not found</h3><p><a href="#/">Go to Command Centre</a></p></div>`; return; }
  const seq = ++renderSeq;
  view.innerHTML = '<div class="loading">Loading…</div>';
  try {
    const mod = await loadView(entry[3]);
    if (seq !== renderSeq) return;
    await mod.render(view, parts.slice(1), params);
    document.title = `${entry[2]} · PLANNER OS`;
  } catch (e) {
    console.error(e);
    if (seq === renderSeq) view.innerHTML = `<div class="callout bad"><b>Something went wrong loading this page.</b><br>${esc(e.message)}<br><button class="btn sm" onclick="location.reload()" style="margin-top:8px">Reload</button></div>`;
  }
}

// Re-render the current page when data changes elsewhere (timer stop, quick add).
window.addEventListener('forge:refresh', () => route());
export const refresh = () => window.dispatchEvent(new Event('forge:refresh'));

export function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem('planner.theme', t);
}
export function applyAccent(a) {
  document.documentElement.dataset.accent = a;
  localStorage.setItem('planner.accent', a);
}

function initSearch() {
  const input = $('#global-search'), box = $('#search-results');
  let t, results = [], hl = -1;
  const show = () => {
    box.innerHTML = results.length ? results.slice(0, 30).map((r, i) => `<a href="${esc(r.route)}" class="${i === hl ? 'hl' : ''}"><div class="k">${esc(r.label)}</div><div>${esc(r.title)}</div>${r.snippet ? `<div class="muted small ellipsis">${esc(r.snippet)}</div>` : ''}</a>`).join('')
      + (results.length > 30 ? `<a href="#/search?q=${encodeURIComponent(input.value)}">All ${results.length} results →</a>` : '')
      : `<div class="empty">No results for “${esc(input.value)}”</div>`;
    box.classList.remove('hidden');
  };
  input.addEventListener('input', () => {
    clearTimeout(t);
    if (input.value.trim().length < 2) { box.classList.add('hidden'); return; }
    t = setTimeout(async () => { results = await get('/search?q=' + encodeURIComponent(input.value.trim())); hl = -1; show(); }, 200);
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { hl = Math.min(hl + 1, results.length - 1); show(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { hl = Math.max(hl - 1, 0); show(); e.preventDefault(); }
    else if (e.key === 'Enter') { location.hash = hl >= 0 && results[hl] ? results[hl].route : `#/search?q=${encodeURIComponent(input.value)}`; box.classList.add('hidden'); input.blur(); }
    else if (e.key === 'Escape') { box.classList.add('hidden'); input.blur(); }
  });
  box.addEventListener('click', () => { box.classList.add('hidden'); input.value = ''; });
  document.addEventListener('click', e => { if (!e.target.closest('.search-wrap')) box.classList.add('hidden'); });
}

export function quickTask(defaults = {}) {
  return openForm('tasks', {
    defaults: { scheduled_date: todayISO(), ...defaults }, lockDefaults: false,
    only: ['title', 'category', 'priority', 'status', 'scheduled_date', 'start_time', 'est_min', 'actual_min', 'deadline', 'is_top', 'description',
      'subject_id', 'chapter_id', 'skill_id', 'lesson_id', 'project_id', 'milestone_id', 'goal_id', 'parent_id', 'depends_on_id'],
    onSaved: () => refresh(),
  });
}

function showShortcuts() {
  const keys = [['N', 'Add a task'], ['F', 'Start a focus session'], ['/', 'Search everything'], ['G', 'Go to Command Centre'],
    ['P', 'Go to Daily Planner'], ['T', 'Go to the syllabus tracker'], ['?', 'Show this list'], ['Esc', 'Close a window or search']];
  modal({ title: 'Keyboard shortcuts', size: 'narrow', body: `<div class="keys">${keys.map(([k, l]) => `<span class="kbd">${esc(k)}</span><span>${esc(l)}</span>`).join('')}</div>`,
    footer: '<button class="btn primary" data-close>Got it</button>' });
}
window.FORGE = { startFocus, quickTask, refresh, applyTheme, applyAccent };

async function boot() {
  try {
    [S.schema, S.settings, S.meta] = await Promise.all([get('/schema'), get('/settings'), get('/meta')]);
  } catch (e) {
    $('#view').innerHTML = `<div class="callout bad"><b>Cannot connect to the PLANNER OS server.</b><br>Start it with <code>start-planner.bat</code> and reload this page.</div>`;
    return;
  }
  // This browser's own choice wins; a fresh browser starts from the theme saved in Settings.
  if (!localStorage.getItem('planner.theme') && S.settings.theme) applyTheme(S.settings.theme);
  if (!localStorage.getItem('planner.accent') && S.settings.accent) applyAccent(S.settings.accent);
  initSearch();
  await initTimer();
  $('#qa-task').addEventListener('click', () => quickTask());
  $('#qa-focus').addEventListener('click', () => startFocus());
  $('#keys-btn').addEventListener('click', showShortcuts);
  $('#theme-btn').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  $('#menu-btn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  document.addEventListener('click', e => {   // phone layout: tapping outside the open menu closes it
    if ($('#sidebar').classList.contains('open') && !e.target.closest('#sidebar,#menu-btn')) $('#sidebar').classList.remove('open');
  });
  document.addEventListener('keydown', e => {
    if (e.target.closest?.('input,textarea,select,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey || $('#modal-root').children.length) return;
    const go = { g: '#/', p: '#/planner', t: '#/academic/syllabus' }[e.key];
    if (e.key === '/') { e.preventDefault(); $('#global-search').focus(); }
    else if (e.key === 'n') { e.preventDefault(); quickTask(); }
    else if (e.key === 'f') { e.preventDefault(); startFocus(); }
    else if (e.key === '?') { e.preventDefault(); showShortcuts(); }
    else if (go) { e.preventDefault(); location.hash = go; }
  });
  window.addEventListener('hashchange', route);
  await route();
  if (!S.settings.onboarded && !S.settings.name) (await import('./welcome.js')).openWelcome();
  // Optional local notification of what needs attention (only while this page is open).
  if (S.settings.notifications && 'Notification' in window && Notification.permission === 'granted' && sessionStorage.getItem('planner.notified') !== todayISO()) {
    const d = await get('/dashboard', { quiet: true }).catch(() => null);
    if (d && d.needs_attention.length) new Notification('PLANNER OS: needs attention', { body: d.needs_attention.map(a => a.text).join('\n') });
    sessionStorage.setItem('planner.notified', todayISO());
  }
}
boot();
