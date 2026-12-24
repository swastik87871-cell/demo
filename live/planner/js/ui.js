// PLANNER OS shared UI toolkit: API client, escaping, modals, schema-driven forms & tables, charts.
export const S = { schema: null, settings: null, meta: null, refCache: {} };

// ------------------------------------------------------------------ API
export class ApiErr extends Error {
  constructor(msg, status, details) { super(msg); this.status = status; this.details = details; }
}
let pendingWrites = 0;
const SAVE_TEXT = { saving: 'Saving…', saved: 'Saved', error: 'Not saved', offline: 'Offline' };
const SAVE_TIP = {
  saving: 'Writing your change to the database…',
  saved: 'Every change is written to your database file as soon as you make it.',
  error: 'Your last change was refused (see the message) and was not saved. Everything else is saved.',
  offline: 'Cannot reach the PLANNER OS server. Start it with start-planner.bat; nothing is lost.',
};
function saveState(s) {
  const el = document.getElementById('save-state');
  if (!el) return;
  el.dataset.s = s; el.title = SAVE_TIP[s];
  el.querySelector('span').textContent = SAVE_TEXT[s];
}

export async function api(path, { method = 'GET', body, quiet = false } = {}) {
  const write = method !== 'GET';
  if (write) { pendingWrites++; saveState('saving'); }
  let res;
  try {
    res = await fetch('/api' + path, {
      method, headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    if (write) pendingWrites--;
    saveState('offline');
    const err = new ApiErr('Cannot reach the PLANNER OS server. Is it still running? Start it with start-planner.bat.', 0);
    if (!quiet) toast(err.message, 'error');
    throw err;
  }
  if (write) pendingWrites--;
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok) {
    if (write) saveState('error');
    const err = new ApiErr((data && data.error) || `Request failed (${res.status})`, res.status, data && data.details);
    if (!quiet) toast(err.message, 'error');
    throw err;
  }
  if (write && !pendingWrites) saveState('saved');
  else if (!write && document.getElementById('save-state')?.dataset.s === 'offline') saveState('saved');
  if (write) invalidateRefs();
  if (data && data._warnings) data._warnings.forEach(w => toast(w, 'warn', 7000));
  return data;
}
export const get = (p, o) => api(p, o);
export const post = (p, body, o = {}) => api(p, { ...o, method: 'POST', body: body || {} });
export const put = (p, body, o = {}) => api(p, { ...o, method: 'PUT', body });
export const del = (p, o = {}) => api(p, { ...o, method: 'DELETE' });
export const qs = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')
  .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');

// ------------------------------------------------------------------ basics
export const esc = v => v === null || v === undefined ? '' : String(v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
// Delegated event binding. Registering the same (event, selector) on the same root again REPLACES the
// handler, so pages that re-render themselves never stack duplicate handlers.
export function on(root, sel, ev, fn) {
  const reg = root._forgeHandlers || (root._forgeHandlers = {});
  const key = ev + '|' + sel;
  if (!reg[key]) {
    root.addEventListener(ev, e => {
      const t = e.target.closest(sel);
      if (t && root.contains(t)) reg[key](e, t);
    });
  }
  reg[key] = fn;
}
export const todayISO = () => isoDate(new Date());
export function isoDate(d) {
  const z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
export function addDays(iso, n) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDate(d); }
export function fmtDate(iso, opts = {}) {
  if (!iso) return '';
  const d = new Date(iso.length <= 10 ? iso + 'T12:00:00' : iso);
  if (isNaN(d)) return esc(iso);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(opts.year === false ? {} : { year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined }), ...(opts.weekday ? { weekday: 'short' } : {}) });
}
export function relDate(iso) {
  if (!iso) return '';
  const diff = Math.round((new Date(iso + 'T12:00:00') - new Date(todayISO() + 'T12:00:00')) / 864e5);
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff === -1) return 'yesterday';
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}
export function fmtMin(m) {
  if (m === null || m === undefined) return '<span class="nodata">no data</span>';
  m = Math.round(m);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}`;
}
export const fmtPct = p => p === null || p === undefined ? '<span class="nodata">no data</span>' : `${p}%`;
export const money = n => n === null || n === undefined ? '' : '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const badge = (t, cls = '') => t ? `<span class="badge ${esc(cls || t)}">${esc(t)}</span>` : '';
export const bar = (p, cls = '') => `<div class="bar ${cls}" title="${p ?? 0}%"><i style="width:${Math.max(0, Math.min(100, p || 0))}%"></i></div>`;
export const emptyBig = (title, text, btn = '') => `<div class="empty-big"><h3>${esc(title)}</h3><p>${text}</p>${btn}</div>`;
/** Only web links become clickable; anything else (e.g. a file path) is shown as text. */
export const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : null;
export const linkOrText = (url, text = url) => safeUrl(url)
  ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>` : `<span title="${esc(url)}">${esc(text)}</span>`;

/** Circular progress. p = 0..100, or null for "no data" (never drawn as 0). */
export function ring(p, { size = 84, stroke = 8, label, sub = '' } = {}) {
  const r = (size - stroke) / 2, c = +(2 * Math.PI * r).toFixed(1), h = size / 2;
  const v = p === null || p === undefined ? null : Math.max(0, Math.min(100, Math.round(p)));
  return `<div class="ring" style="--size:${size}px" role="img" aria-label="${esc(sub)}: ${v === null ? 'no data' : v + '%'}">
    <svg viewBox="0 0 ${size} ${size}"><circle cx="${h}" cy="${h}" r="${r}" class="ring-bg" stroke-width="${stroke}"/>
    ${v === null ? '' : `<circle cx="${h}" cy="${h}" r="${r}" class="ring-fg${v >= 100 ? ' full' : ''}" stroke-width="${stroke}" stroke-dasharray="${c}" style="--c:${c};stroke-dashoffset:${(c * (1 - v / 100)).toFixed(1)}"/>`}</svg>
    <div class="ring-v">${label ?? (v === null ? '<span class="nodata">—</span>' : v + '<small>%</small>')}</div></div>`;
}

/** A short burst of confetti for a real achievement (never for nothing). Skipped when reduced motion is on. */
export function celebrate(msg, from) {
  if (msg) toast(msg, 'ok', 5000);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = from?.getBoundingClientRect?.();
  const x = box ? box.left + box.width / 2 : innerWidth / 2, y = box ? box.top + box.height / 2 : innerHeight * .55;
  const colors = ['var(--accent)', 'var(--accent-end)', '#2fbf71', '#f0b429', '#f2555a', '#2bb3c0'];
  const el = document.createElement('div');
  el.className = 'confetti'; el.setAttribute('aria-hidden', 'true');
  el.style.left = x + 'px'; el.style.top = y + 'px';
  el.innerHTML = Array.from({ length: 64 }, (_, i) => {
    const a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 190;
    return `<i style="--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d - 120).toFixed(0)}px;--r:${(Math.random() * 900 - 450).toFixed(0)}deg;--t:${(800 + Math.random() * 700).toFixed(0)}ms;background:${colors[i % colors.length]}${i % 3 ? '' : ';border-radius:50%'}"></i>`;
  }).join('');
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1700);
}

export function toast(msg, kind = 'info', ms = 4500) {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  el.textContent = msg;
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 200); };
  el.addEventListener('click', close);
  $('#toasts').appendChild(el);
  setTimeout(close, ms);
}

// ------------------------------------------------------------------ modal
export function modal({ title, body, footer = '', size = '', onClose } = {}) {
  const root = $('#modal-root');
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="modal-h"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Close">✕</button></div>
    <div class="modal-b">${body}</div>${footer ? `<div class="modal-f">${footer}</div>` : ''}</div>`;
  root.appendChild(bg);
  const close = () => { bg.remove(); document.removeEventListener('keydown', key); onClose && onClose(); };
  const key = e => { if (e.key === 'Escape' && root.lastElementChild === bg) close(); };
  document.addEventListener('keydown', key);
  bg.addEventListener('mousedown', e => { if (e.target === bg) bg._down = true; });
  bg.addEventListener('mouseup', e => { if (e.target === bg && bg._down) close(); bg._down = false; });
  $$('[data-close]', bg).forEach(b => b.addEventListener('click', close));
  setTimeout(() => { const f = $('input:not([type=hidden]):not([type=radio]):not([type=checkbox]),select,textarea', $('.modal-b', bg)); f && f.focus(); }, 30);
  return { el: bg, close, body: $('.modal-b', bg) };
}
export function confirmDialog(title, html, { okText = 'Confirm', danger = false } = {}) {
  return new Promise(resolve => {
    let done = false;
    const m = modal({
      title, body: `<div>${html}</div>`, size: 'narrow',
      footer: `<button class="btn" data-close>Cancel</button><button class="btn ${danger ? 'danger solid' : 'primary'}" data-ok>${esc(okText)}</button>`,
      onClose: () => { if (!done) resolve(false); },
    });
    $('[data-ok]', m.el).addEventListener('click', () => { done = true; m.close(); resolve(true); });
  });
}
export function promptDialog(title, fields, { okText = 'Save' } = {}) {
  // fields: [{name,label,type,value,options}]
  return new Promise(resolve => {
    let done = false;
    const body = `<div class="form">${fields.map(f => `<label class="f ${f.full ? 'full' : ''}"><span>${esc(f.label)}</span>${
      f.type === 'select' ? `<select name="${f.name}">${f.options.map(o => `<option value="${esc(o.value ?? o)}" ${String(o.value ?? o) === String(f.value) ? 'selected' : ''}>${esc(o.label ?? o)}</option>`).join('')}</select>`
        : f.type === 'textarea' ? `<textarea name="${f.name}">${esc(f.value)}</textarea>`
          : `<input name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value ?? '')}">`}${f.help ? `<small>${esc(f.help)}</small>` : ''}</label>`).join('')}</div>`;
    const m = modal({ title, body: `<form>${body}<button hidden></button></form>`, footer: `<button class="btn" data-close>Cancel</button><button class="btn primary" data-ok>${esc(okText)}</button>`, onClose: () => { if (!done) resolve(null); } });
    const submit = e => { e && e.preventDefault(); done = true; const out = {}; fields.forEach(f => out[f.name] = $(`[name="${f.name}"]`, m.el).value); m.close(); resolve(out); };
    $('[data-ok]', m.el).addEventListener('click', submit);
    $('form', m.el).addEventListener('submit', submit);
  });
}

// ------------------------------------------------------------------ refs
export function invalidateRefs() { S.refCache = {}; }
export async function refRows(entity) {
  if (!S.refCache[entity]) {
    S.refCache[entity] = (async () => {
      const rows = await get(`/data/${entity}?limit=10000`);
      let label;
      if (entity === 'chapters') {
        const subj = Object.fromEntries((await refRows('subjects')).map(s => [s.id, s.label]));
        label = r => `${subj[r.subject_id] || ''} · ${r.name}`;
      } else {
        const tf = S.schema.entities[entity].title;
        label = r => r[tf] ?? `#${r.id}`;
      }
      return rows.map(r => ({ ...r, label: String(label(r)) }));
    })();
  }
  return S.refCache[entity];
}
export async function refMap(entity) {
  return Object.fromEntries((await refRows(entity)).map(r => [r.id, r.label]));
}

// ------------------------------------------------------------------ schema-driven form
export const fieldsOf = entity => S.schema.entities[entity].fields;

/** Short option lists are shown as one-tap chips (radio buttons), long ones as a dropdown. */
const isChips = f => f.type === 'enum' && f.options.length <= 5 && f.options.join('').length <= 52;
// "NEET 2027" -> "NEET": used in page text so it matches the student's own goal.
export const examName = () => String(S.settings?.exam_goal || '').trim().split(' ')[0] || 'your exam';

export function chips(name, options, value, { label = '' } = {}) {
  return `<div class="seg" role="radiogroup" aria-label="${esc(label)}">${options.map(([v, l]) =>
    `<label><input type="radio" name="${esc(name)}" value="${esc(v)}" ${String(v) === String(value ?? '') ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`;
}

function inputFor(f, v) {
  const name = `name="${f.name}" id="f_${f.name}"`;
  const val = v ?? '';
  switch (f.type) {
    case 'long': return `<textarea ${name} rows="3">${esc(val)}</textarea>`;
    case 'bool': return `<label class="chk"><input type="checkbox" ${name} ${v ? 'checked' : ''}> Yes</label>`;
    case 'int': return `<input type="number" step="1" ${name} value="${esc(val)}" ${f.min !== null ? `min="${f.min}"` : ''} ${f.max !== null ? `max="${f.max}"` : ''}>`;
    case 'real': return `<input type="number" step="any" ${name} value="${esc(val)}" ${f.min !== null ? `min="${f.min}"` : ''}>`;
    case 'date': return `<input type="date" ${name} value="${esc(val)}">`;
    case 'time': return `<input type="time" ${name} value="${esc(val)}">`;
    case 'datetime': return `<input type="datetime-local" ${name} value="${esc(String(val).slice(0, 16))}">`;
    case 'url': return `<input type="text" ${name} value="${esc(val)}" placeholder="https://… or file path">`;
    case 'enum': {
      const blank = !f.required && f.default === null;   // with a default, an empty choice would just become the default
      if (isChips(f)) return chips(f.name, [...(blank ? [['', '—']] : []), ...f.options.map(o => [o, o])], val, { label: f.label });
      return `<select ${name}>${blank ? '<option value="">—</option>' : ''}${f.options.map(o => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    }
    case 'ref': return `<select ${name} data-ref="${f.ref}" data-val="${esc(val)}"><option value="">${f.required ? 'Choose…' : '— none —'}</option></select>`;
    default: return `<input type="text" ${name} value="${esc(val)}">`;
  }
}

/**
 * Open a create/edit form for any entity.
 * opts: row (edit), defaults, only [field names], hide [names], title, onSaved(row), wide
 */
export function openForm(entity, opts = {}) {
  const spec = S.schema.entities[entity];
  const row = opts.row || null;
  const defaults = opts.defaults || {};
  let fields = spec.fields.filter(f => !f.hidden);
  if (opts.only) fields = opts.only.map(n => spec.fields.find(f => f.name === n)).filter(Boolean);
  if (opts.hide) fields = fields.filter(f => !opts.hide.includes(f.name));
  // Pre-set links that the caller fixed (e.g. chapter_id when adding from a chapter page) are hidden.
  const fixed = Object.keys(defaults).filter(k => opts.lockDefaults !== false && spec.fields.find(f => f.name === k && f.type === 'ref'));
  fields = fields.filter(f => !fixed.includes(f.name));
  const main = fields.filter(f => !(f.type === 'ref' && !f.required) || (row && row[f.name]) || defaults[f.name]);
  const extra = fields.filter(f => !main.includes(f));
  const val = f => row ? row[f.name] : (defaults[f.name] !== undefined ? defaults[f.name] : f.default);
  // Chip groups sit in a <div>: a wrapping <label> would tick the first chip when the field title is clicked.
  // Chip groups and yes/no fields hold their own <label>s, so their wrapper must not be a <label>.
  const fieldHtml = f => { const tag = isChips(f) || f.type === 'bool' ? 'div' : 'label'; return `<${tag} class="f ${f.type === 'long' || opts.full?.includes(f.name) ? 'full' : ''}">
      <span>${esc(f.label)}${f.required ? ' <i class="req">*</i>' : ''}</span>${inputFor(f, val(f))}${f.help ? `<small>${esc(f.help)}</small>` : ''}</${tag}>`; };
  const body = `<form novalidate><div class="form-err hidden"></div><div class="form">${main.map(fieldHtml).join('')}</div>
    ${extra.length ? `<details style="margin-top:14px"><summary class="muted" style="cursor:pointer">Links to other records (${extra.length})</summary><div class="form" style="margin-top:10px">${extra.map(fieldHtml).join('')}</div></details>` : ''}
    <button hidden></button></form>`;
  return new Promise(resolve => {
    const m = modal({
      title: opts.title || `${row ? 'Edit' : 'New'} ${spec.label.toLowerCase()}`, body, size: opts.wide || fields.length > 12 ? 'wide' : '',
      footer: `${row && opts.allowDelete !== false ? `<button class="btn danger" data-del style="margin-right:auto">Delete</button>` : ''}<button class="btn" data-close>Cancel</button><button class="btn primary" data-save>${row ? 'Save changes' : 'Create'}</button>`,
      onClose: () => resolve(null),
    });
    // fill ref selects
    $$('select[data-ref]', m.el).forEach(async sel => {
      const rows = await refRows(sel.dataset.ref);
      const cur = sel.dataset.val;
      sel.insertAdjacentHTML('beforeend', rows.filter(r => !(row && sel.dataset.ref === entity && r.id === row.id))
        .map(r => `<option value="${r.id}" ${String(r.id) === cur ? 'selected' : ''}>${esc(r.label)}</option>`).join(''));
    });
    const err = $('.form-err', m.el);
    const valueOf = f => {
      const el = $(`[name="${f.name}"]`, m.el);
      if (!el) return undefined;
      if (el.type === 'radio') return $(`[name="${f.name}"]:checked`, m.el)?.value ?? '';
      if (f.type === 'bool') return el.checked;
      if (f.type === 'datetime') return el.value ? el.value + (el.value.length === 16 ? ':00' : '') : '';
      return el.value;
    };
    const collect = () => {
      const out = { ...(row ? {} : defaults) };
      fields.forEach(f => { const v = valueOf(f); if (v !== undefined) out[f.name] = v; });
      return out;
    };
    const save = async (e, extraFlags = {}) => {
      e && e.preventDefault();
      err.classList.add('hidden');
      const missing = fields.filter(f => f.required && f.type !== 'bool' && !valueOf(f));
      if (missing.length) { err.textContent = `Please fill in: ${missing.map(f => f.label).join(', ')}`; err.classList.remove('hidden'); return; }
      const payload = { ...collect(), ...extraFlags };
      try {
        const saved = row ? await put(`/data/${entity}/${row.id}`, payload, { quiet: true }) : await post(`/data/${entity}`, payload, { quiet: true });
        m.close();
        toast(`${spec.label} ${row ? 'saved' : 'created'}`, 'ok', 2500);
        opts.onSaved && opts.onSaved(saved);
        resolve(saved);
      } catch (ex) {
        if (ex.status === 409 && ex.details && ex.details.overlap) {
          if (await confirmDialog('Time overlap', esc(ex.message), { okText: 'Save anyway' })) return save(null, { ...extraFlags, _allow_overlap: true });
          return;
        }
        err.textContent = ex.message; err.classList.remove('hidden');
        m.body.scrollTop = 0;
      }
    };
    $('[data-save]', m.el).addEventListener('click', save);
    $('form', m.el).addEventListener('submit', save);
    const delBtn = $('[data-del]', m.el);
    if (delBtn) delBtn.addEventListener('click', async () => {
      if (await confirmDelete(entity, row)) { m.close(); opts.onSaved && opts.onSaved(null); resolve(null); }
    });
  });
}

export async function confirmDelete(entity, row) {
  const spec = S.schema.entities[entity];
  const deps = await get(`/data/${entity}/${row.id}/dependents`);
  const title = row[spec.title] ?? `#${row.id}`;
  const depHtml = deps.length ? `<p>This will also affect:</p><ul>${deps.map(d => `<li>${d.count} ${esc(d.label.toLowerCase())}(s) will be <b>${d.effect}</b></li>`).join('')}</ul>` : '';
  const ok = await confirmDialog(`Delete ${spec.label.toLowerCase()}?`,
    `<p>Delete <b>${esc(title)}</b>? This cannot be undone (except by restoring a backup).</p>${depHtml}`, { okText: 'Delete', danger: true });
  if (!ok) return false;
  await del(`/data/${entity}/${row.id}`);
  toast(`${spec.label} deleted`, 'ok', 2500);
  return true;
}

// ------------------------------------------------------------------ schema-driven table
export async function renderCell(entity, f, v, row, maps) {
  if (v === null || v === undefined || v === '') return '<span class="muted">—</span>';
  switch (f.type) {
    case 'bool': return v ? '✓' : '<span class="muted">–</span>';
    case 'enum': return badge(v);
    case 'ref': return esc(maps[f.ref]?.[v] ?? `#${v}`);
    case 'date': return `<span class="nowrap">${fmtDate(v)}</span>`;
    case 'datetime': return `<span class="nowrap">${esc(String(v).replace('T', ' ').slice(0, 16))}</span>`;
    case 'url': return linkOrText(v, v.replace(/^https?:\/\//i, '').slice(0, 40));
    case 'real': return f.name.includes('amount') || f.label.includes('₹') ? money(v) : esc(v);
    case 'long': return `<div class="clip" title="${esc(v)}">${esc(v)}</div>`;
    default: return esc(v);
  }
}

/**
 * Generic table with add / edit / delete / search / CSV export.
 * opts: filter {}, columns [names | {key,label,render(row)}], defaults, title, addLabel, empty, order,
 *       rowActions(row)->html, onAction(action,row,reload), onChange, formOpts
 */
const LIST_LIMIT = 2000;   // the server's default page size for /data lists
export async function crudTable(el, entity, opts = {}) {
  const spec = S.schema.entities[entity];
  let search = '';
  el.innerHTML = `<div class="toolbar">
      ${opts.title ? `<h2 class="grow">${esc(opts.title)}</h2>` : '<div class="grow"></div>'}
      ${opts.search === false ? '' : `<input type="search" placeholder="Filter…" data-search style="width:180px">`}
      ${opts.noExport ? '' : `<a class="btn ghost sm" href="/api/export/csv/${entity}" title="Download all ${spec.label.toLowerCase()} records as CSV">CSV</a>`}
      ${opts.noAdd ? '' : `<button class="btn primary sm" data-add>+ ${esc(opts.addLabel || spec.label)}</button>`}
    </div><div data-body><div class="empty">Loading…</div></div>`;
  const cols = (opts.columns || spec.fields.filter(f => !f.hidden && f.type !== 'long').slice(0, 6).map(f => f.name))
    .map(c => typeof c === 'string' ? { key: c, f: spec.fields.find(f => f.name === c) || { name: c, type: 'text', label: c } } : c);
  const reload = async () => {
    const rows = await get(`/data/${entity}?${qs({ ...(opts.filter || {}), q: search, order: opts.order })}`);
    const maps = {};
    for (const c of cols) if (c.f && c.f.type === 'ref' && !maps[c.f.ref]) maps[c.f.ref] = await refMap(c.f.ref);
    const body = $('[data-body]', el);
    if (!rows.length) {
      body.innerHTML = `<div class="empty">${search ? 'No matches.' : (opts.empty || `No ${spec.label.toLowerCase()} records yet.`)}</div>`;
      return;
    }
    const trs = [];
    for (const r of rows) {
      const tds = [];
      for (const c of cols) tds.push(`<td>${c.render ? c.render(r, maps) : await renderCell(entity, c.f, r[c.key], r, maps)}</td>`);
      trs.push(`<tr data-id="${r.id}">${tds.join('')}<td class="actions">${opts.rowActions ? opts.rowActions(r) : ''}<button class="btn ghost sm" data-edit>Edit</button><button class="btn ghost sm danger" data-delete aria-label="Delete">✕</button></td></tr>`);
    }
    body.innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr>${cols.map(c => `<th>${esc(c.label || c.f.label)}</th>`).join('')}<th></th></tr></thead><tbody>${trs.join('')}</tbody></table></div>
      <div class="muted small" style="margin-top:6px">${rows.length >= LIST_LIMIT ? `Showing the first ${LIST_LIMIT} records. Use the filter box to find others.` : `${rows.length} record${rows.length === 1 ? '' : 's'}`}</div>`;
    el._rows = rows;
  };
  const changed = async () => { await reload(); opts.onChange && opts.onChange(); };
  const rowOf = t => el._rows.find(r => r.id === Number(t.closest('tr').dataset.id));
  on(el, '[data-add]', 'click', () => openForm(entity, { defaults: opts.defaults, ...(opts.formOpts || {}), onSaved: changed }));
  on(el, '[data-edit]', 'click', (e, t) => openForm(entity, { row: rowOf(t), ...(opts.formOpts || {}), onSaved: changed }));
  on(el, '[data-delete]', 'click', async (e, t) => { if (await confirmDelete(entity, rowOf(t))) changed(); });
  on(el, '[data-act]', 'click', (e, t) => opts.onAction && opts.onAction(t.dataset.act, rowOf(t), changed));
  let timer;
  on(el, '[data-search]', 'input', (e, t) => { clearTimeout(timer); timer = setTimeout(() => { search = t.value; reload(); }, 250); });
  await reload();
  return { reload };
}

// ------------------------------------------------------------------ charts (dependency-free SVG)
const PALETTE = ['#6d72ff', '#2fbf71', '#f0b429', '#f2555a', '#9b5cff', '#2bb3c0', '#f08a3c', '#9aa3b5'];
export const color = i => PALETTE[i % PALETTE.length];

/** Grouped bar chart. series: [{name,color,values:[number|null]}]. null = no data (drawn as a small gap marker). */
export function barChart({ labels, series, height = 180, yFmt = v => v, max }) {
  const n = labels.length;
  if (!n || series.every(s => s.values.every(v => v === null || v === undefined))) return `<div class="empty">No data in this range.</div>`;
  const W = Math.max(320, n * (series.length * 14 + 14)), H = height, pl = 36, pb = 22, pt = 8;
  const top = max ?? Math.max(1, ...series.flatMap(s => s.values.map(v => v || 0)));
  const nice = niceMax(top);
  const gw = (W - pl) / n, bw = Math.min(26, (gw - 8) / series.length);
  const y = v => pt + (H - pt - pb) * (1 - v / nice);
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = nice * i / 4; g += `<line class="grid-line" x1="${pl}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${pl - 6}" y="${y(v) + 3}" text-anchor="end">${esc(yFmt(Math.round(v * 10) / 10))}</text>`; }
  labels.forEach((l, i) => {
    const x0 = pl + i * gw + (gw - bw * series.length) / 2;
    series.forEach((s, j) => {
      const v = s.values[i];
      if (v === null || v === undefined) { g += `<text x="${x0 + j * bw + bw / 2}" y="${H - pb - 3}" text-anchor="middle" opacity=".6">·</text>`; return; }
      g += `<rect x="${x0 + j * bw}" y="${y(v)}" width="${bw - 2}" height="${Math.max(0, H - pb - y(v))}" rx="2" fill="${s.color || color(j)}"><title>${esc(s.name)} · ${esc(l)}: ${esc(yFmt(v))}</title></rect>`;
    });
    if (n <= 16 || i % Math.ceil(n / 16) === 0) g += `<text x="${pl + i * gw + gw / 2}" y="${H - 6}" text-anchor="middle">${esc(l)}</text>`;
  });
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMin meet">${g}</svg>${legend(series)}</div>`;
}
/** Line chart; null values break the line (missing data is never drawn as zero). */
export function lineChart({ labels, series, height = 180, yFmt = v => v, max }) {
  const n = labels.length;
  const pts = series.flatMap(s => s.values.filter(v => v !== null && v !== undefined));
  if (!n || !pts.length) return `<div class="empty">No data in this range.</div>`;
  const W = Math.max(320, n * 40), H = height, pl = 36, pb = 22, pt = 8;
  const nice = niceMax(max ?? Math.max(1, ...pts));
  const x = i => pl + (n === 1 ? (W - pl) / 2 : i * (W - pl - 10) / (n - 1));
  const y = v => pt + (H - pt - pb) * (1 - v / nice);
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = nice * i / 4; g += `<line class="grid-line" x1="${pl}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${pl - 6}" y="${y(v) + 3}" text-anchor="end">${esc(yFmt(Math.round(v)))}</text>`; }
  labels.forEach((l, i) => { if (n <= 14 || i % Math.ceil(n / 14) === 0) g += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(l)}</text>`; });
  series.forEach((s, j) => {
    const c = s.color || color(j);
    let d = '', pen = false;
    s.values.forEach((v, i) => {
      if (v === null || v === undefined) { pen = false; return; }
      d += `${pen ? 'L' : 'M'}${x(i)},${y(v)} `; pen = true;
      g += `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="${c}"><title>${esc(s.name)} · ${esc(labels[i])}: ${esc(yFmt(v))}</title></circle>`;
    });
    g += `<path d="${d}" fill="none" stroke="${c}" stroke-width="2"/>`;
  });
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMin meet">${g}</svg>${legend(series)}</div>`;
}
/** Horizontal bars for category shares. items: [{label,value,color}] */
export function hBars(items, fmt = v => v) {
  if (!items.length) return `<div class="empty">No data in this range.</div>`;
  const mx = Math.max(...items.map(i => i.value), 1);
  return `<div class="stack">${items.map((it, i) => `<div><div class="row between small"><span><span class="dot" style="background:${it.color || color(i)}"></span>${esc(it.label)}</span><span>${fmt(it.value)}</span></div>
    <div class="bar"><i style="width:${100 * it.value / mx}%;background:${it.color || color(i)}"></i></div></div>`).join('')}</div>`;
}
function legend(series) {
  return series.length > 1 ? `<div class="chart-legend">${series.map((s, j) => `<span><i style="background:${s.color || color(j)}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
}
function niceMax(v) {
  const p = Math.pow(10, Math.floor(Math.log10(v || 1)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

// ------------------------------------------------------------------ misc
export function tabs(items, active) {
  return `<nav class="tabs">${items.map(([href, label]) => `<a href="${href}" class="${href === active ? 'active' : ''}">${esc(label)}</a>`).join('')}</nav>`;
}
export function collapsible(id, title, inner, { open = true, actions = '' } = {}) {
  const st = JSON.parse(localStorage.getItem('planner.collapsed') || '{}');
  const isOpen = st[id] === undefined ? open : !st[id];
  return `<details class="panel" data-collapse="${id}" ${isOpen ? 'open' : ''}><summary><h2>${esc(title)}</h2><div class="row" onclick="event.preventDefault()">${actions}</div></summary>${inner}</details>`;
}
document.addEventListener('toggle', e => {
  const d = e.target;
  if (d.matches && d.matches('details[data-collapse]')) {
    const st = JSON.parse(localStorage.getItem('planner.collapsed') || '{}');
    st[d.dataset.collapse] = !d.open;
    localStorage.setItem('planner.collapsed', JSON.stringify(st));
  }
}, true);
export function download(name, text, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
