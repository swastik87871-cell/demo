export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const icon = (n, c = '') => `<svg class="i ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`, art = n => `<svg class="art" aria-hidden="true"><use href="#a-${n}"/></svg>`;
export const stars = (n, c = '') => `<span class="st ${c}" role="img" aria-label="${n} out of 5 stars">${[1, 2, 3, 4, 5].map(k => icon('star', k <= n + .25 ? 'on' : '')).join('')}</span>`;
export const store = { get: (k, d = null) => { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage[k] = JSON.stringify(v); } catch { } } };
if (store.get('wapsi:practice')) import('./practice.js');  // the bar of a practice round. Guests never load it
export const paint = theme => { document.body.style.cssText = theme; };  // the place's own colours, worked out by the server
export const rs = p => '₹' + (p / 100).toLocaleString('en-IN', { maximumFractionDigits: p % 100 ? 2 : 0, minimumFractionDigits: p % 100 ? 2 : 0 });
const T = o => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...o });
export const day = t => T({ day: 'numeric', month: 'short', year: 'numeric' }).format(t * 1000);
export const shortDay = t => T({ day: 'numeric', month: 'short' }).format(t * 1000);
export const clock = t => T({ hour: 'numeric', minute: '2-digit' }).format(t * 1000);
export const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
export const phoneNice = p => p ? p.replace(/^(9190000\d{2})\d{3}$/, '$1•••').replace(/^91(\d{5})(.{5})$/, '$1 $2') : '';
export const waLink = (to, text) => `https://wa.me/${to || ''}?text=${encodeURIComponent(text)}`;

// One place for every request. e.offline is true when the server could not be reached.
export async function api(path, body, wait = 12000) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), wait);
  let r, d;
  try {
    r = await fetch('/api' + path, body === undefined ? { signal: stop.signal } : { method: 'POST', signal: stop.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    d = await r.json();
  } catch { throw Object.assign(new Error('No connection. Check the internet and try again'), { offline: true }); }
  finally { clearTimeout(t); }
  if (!r.ok) throw Object.assign(new Error(d.error || 'Something went wrong'), { code: r.status, data: d });
  return d;
}
// Clicks: <button type="button" data-do="name">. The button is locked while its work runs, so a double tap does nothing twice.
export function actions(map, tr = s => s) {
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-do]'); if (!b || b.disabled || !map[b.dataset.do]) return;
    if (b.tagName !== 'INPUT') e.preventDefault();
    const lock = b.tagName === 'BUTTON'; if (lock) b.disabled = true;
    try { await map[b.dataset.do](b.dataset, b); } catch (x) { toast(tr(x.message), true); if (!x.code && !x.offline) console.error(x); }
    finally { if (lock) b.disabled = false; }
  });
  document.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, fn = map[f.dataset.form]; if (!fn) return;
    const b = $('button:not([type=button])', f), err = $('.err', f); if (b?.disabled) return; if (b) b.disabled = true; if (err) err.textContent = '';
    try { await fn(values(f), f); } catch (x) { err ? err.textContent = tr(x.message) : toast(tr(x.message), true); if (!x.code && !x.offline) console.error(x); }
    finally { if (b) b.disabled = false; }
  });
}
export function values(f) {
  const o = {};
  for (const el of f.elements) if (el.name) {
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else o[el.name] = el.value;
  }
  return o;
}
export function toast(text, bad) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); }
  ($('dialog[open]') || document.body).append(t);
  t.textContent = text; t.className = bad ? 'bad on' : 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', bad ? 5000 : 2600);
}
export function sheet(html, name = '') {
  closeSheet(); const d = document.createElement('dialog'); d.className = 'sheet ' + name; d.innerHTML = `<button class="x" type="button" data-close aria-label="Close">${icon('x')}</button>${html}`;
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
  // Start in the first box so Enter saves. On a phone that would pop up the keyboard, so focus the sheet instead.
  const first = $('form :is(input:not([type=hidden]):not([type=checkbox]),select,textarea)', d); d.tabIndex = -1; (first && matchMedia('(hover:hover)').matches ? first : d).focus(); return d;
}
export const span = m => { const h = Math.floor(m / 60), n = m % 60; return [h ? h + (h === 1 ? ' hour' : ' hours') : '', n ? n + (h ? ' min' : ' minutes') : ''].filter(Boolean).join(' '); };
export const closeSheet = () => $$('dialog').forEach(d => d.close());
export const ask = (title, text, yes) => new Promise(done => {
  const d = sheet(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="acts"><button type="button" class="btn go" id="yes">${esc(yes)}</button><button type="button" class="btn" data-close>Keep it as it is</button></div>`, 'small');
  let said = false; $('#yes', d).onclick = () => { said = true; d.close(); }; d.addEventListener('close', () => done(said));
});
export const field = (label, name, value = '', attrs = '', help = '') => `<label class="f"><span>${label}</span><input name="${name}" value="${esc(value)}" ${attrs}>${help ? `<small>${help}</small>` : ''}</label>`;
export function qr(url) { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); }  // needs qrcode.js on the page
export const tick = (label, name, on, help = '') => `<label class="tick"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><span>${label}${help ? `<small>${help}</small>` : ''}</span></label>`;
