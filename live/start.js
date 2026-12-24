// Shared by every live project: starts its Python, sends the page's own requests to it, and shows a small bar with the way back.
(() => {
  const me = document.currentScript, o = JSON.parse(me.dataset.app), base = new URL('.', me.src), waiting = new Map(), real = window.fetch.bind(window); let n = 0, up = false, ready, fail; const alive = new Promise((a, b) => { ready = a; fail = b; }); alive.catch(() => { });
  const DB = 'live-' + o.id, store = (mode, f) => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('files', mode), q = f(t.objectStore('files')); t.oncomplete = () => { ok(q.result); r.result.close(); }; t.onerror = () => no(t.error); }; });
  const read = () => o.keep ? store('readonly', s => s.get('data')).catch(() => null) : Promise.resolve(null), write = b => store('readwrite', s => s.put(b, 'data')).catch(() => { }), wipe = () => store('readwrite', s => s.clear()).catch(() => { });

  // ---- The small card while it starts, then the bar ----
  const css = document.createElement('style'); css.textContent = `
.lv,.lv *{box-sizing:border-box;margin:0;padding:0;font:500 14px/1.4 system-ui,"Segoe UI",sans-serif;letter-spacing:0;text-transform:none}
.lv-boot{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:#0B0B0B;color:#EFEDEA;transition:opacity .45s}
.lv-boot.off{opacity:0;pointer-events:none}.lv-in{width:min(380px,84vw);display:grid;gap:14px}
.lv-in b{font-weight:700;font-size:26px;line-height:1.15}.lv-in p{color:#A9A59D;font-size:15px}
.lv-line{height:12px;background:repeating-linear-gradient(90deg,#3a3732 0 9px,transparent 9px 12px)}
.lv-line i{display:block;height:100%;width:0;background:repeating-linear-gradient(90deg,#FF5000 0 9px,transparent 9px 12px);transition:width .6s cubic-bezier(.2,.8,.2,1)}
.lv-in a,.lv-in button{justify-self:start;color:#EFEDEA;background:none;border:0;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:6px 0}
.lv-bar{position:fixed;left:50%;bottom:12px;z-index:2147482000;transform:translateX(-50%);display:flex;align-items:center;gap:2px;max-width:calc(100vw - 20px);background:#0B0B0B;color:#EFEDEA;box-shadow:0 0 0 1px #45413b,0 8px 30px #0006}
.lv-bar span{padding:0 6px 0 12px;color:#A9A59D;font-size:13px}.lv-bar a,.lv-bar button{display:flex;align-items:center;min-height:40px;padding:0 13px;color:#EFEDEA;background:none;border:0;text-decoration:none;font-size:13.5px;font-weight:600;cursor:pointer;white-space:nowrap}
.lv-bar a:hover,.lv-bar button:hover{background:#FF5000;color:#0B0B0B}.lv :focus-visible{outline:3px solid #FF5000;outline-offset:2px}
@media(max-width:720px){.lv-bar span{display:none}}@media print{.lv{display:none!important}}@media(prefers-reduced-motion:reduce){.lv-boot,.lv-line i{transition:none}}`;
  const card = document.createElement('div'); card.className = 'lv lv-boot'; card.setAttribute('role', 'status');
  card.innerHTML = `<div class="lv-in"><b></b><p>${o.wait || 'This is the real app, running on its own Python inside your browser. The first start takes a few seconds.'}</p><div class="lv-line"><i></i></div><p class="lv-step">Starting</p></div>`; card.querySelector('b').textContent = o.name;
  document.documentElement.append(css, card); const line = card.querySelector('i'), step = card.querySelector('.lv-step'); let creep;
  const at = (text, x) => { step.textContent = text; line.style.width = x * 100 + '%'; clearInterval(creep); if (x < 1) { let v = x; creep = setInterval(() => { v += (Math.min(.96, x + .5) - v) * .035; line.style.width = v * 100 + '%'; }, 250); } };
  const bar = () => {
    const b = document.createElement('div'); b.className = 'lv lv-bar'; b.innerHTML = `<a href="${o.home || '../../'}#${o.anchor || o.id}">&larr; Swastik's portfolio</a><span></span>`; b.querySelector('span').textContent = o.note; if (o.keep || o.reset) { const r = document.createElement('button'); r.type = 'button'; r.textContent = 'Start again'; r.onclick = async () => { if (!confirm(o.ask || 'Clear everything in this copy and start again?')) return; await wipe(); for (const k of Object.keys(localStorage)) if (k.startsWith(o.id + '.')) localStorage.removeItem(k); location.hash = ''; location.reload(); }; b.append(r); }
    document.body.append(b);
  };
  const broken = why => { console.error(why); card.classList.remove('off'); step.textContent = 'It could not start. It needs an internet connection the first time, and a recent browser.'; const r = document.createElement('button'); r.type = 'button'; r.textContent = 'Try again'; r.onclick = () => location.reload(); const a = document.createElement('a'); a.href = o.code; a.textContent = 'See the code instead'; step.after(r, ...(o.code ? [a] : [])); clearInterval(creep); fail(new Error(why)); };

  // ---- Python ----
  let worker; try { worker = new Worker(new URL('py.js', base), { type: 'module' }); } catch (e) { addEventListener('DOMContentLoaded', () => broken(e)); return; }
  worker.onerror = e => { if (!up) broken(e.message || 'The worker did not start'); };
  worker.onmessage = ({ data: d }) => {
    if (d.step) { at(d.step, d.at); if (d.at === 1) { up = true; ready(); setTimeout(() => card.classList.add('off'), o.linger ?? 350); setTimeout(() => card.remove(), 1200); document.body ? bar() : addEventListener('DOMContentLoaded', bar); dispatchEvent(new Event('live-ready')); } }
    else if (d.keep) write(d.keep); else if (d.failed) broken(d.failed); else if (waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); }
  };
  at('Getting Python ready', .04); read().then(saved => worker.postMessage({ boot: { bundle: new URL(o.bundle, location.href).href, packages: o.packages, saved, fresh: o.keep && !saved } }));
  const call = async (method, path, headers = {}, body = null) => { await alive; const id = ++n; if (typeof body === 'string') body = new TextEncoder().encode(body); return new Promise(done => { waiting.set(id, done); worker.postMessage({ id, method, path, headers, body, save: o.keep && method !== 'GET' }); }); };
  const reply = d => new Response([204, 304].includes(d.status) ? null : d.body, { status: d.status, headers: d.head });
  window.fetch = async (url, opt = {}) => { const u = typeof url === 'string' ? url : url.url; if (!u.startsWith('/api')) return real(url, opt); return reply(await call((opt.method || 'GET').toUpperCase(), u, Object.fromEntries(new Headers(opt.headers || {})), opt.body)); };
  window.live = { call, reply, ready: alive };
  addEventListener('click', async e => { const a = e.target.closest?.('a[href^="/api/"]'); if (!a) return; e.preventDefault(); const r = reply(await call('GET', a.getAttribute('href'))), name = /filename="([^"]+)"/.exec(r.headers.get('Content-Disposition') || '')?.[1] || 'download'; const t = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await r.blob()), download: name }); t.click(); setTimeout(() => URL.revokeObjectURL(t.href), 5000); }, true);
})();
