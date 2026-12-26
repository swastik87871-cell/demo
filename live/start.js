// Shared by every live project: starts its Python, sends the page's own requests to it, and shows a small bar with the way back.
(() => {
  const me = document.currentScript, o = JSON.parse(me.dataset.app), base = new URL('.', me.src), waiting = new Map(), real = window.fetch.bind(window); let n = 0, up = false, ready, fail; const alive = new Promise((a, b) => { ready = a; fail = b; }); alive.catch(() => { });
  const DB = 'live-' + o.id, store = (mode, f) => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('files', mode), q = f(t.objectStore('files')); t.oncomplete = () => { ok(q.result); r.result.close(); }; t.onerror = () => no(t.error); }; });
  const read = () => o.keep ? store('readonly', s => s.get('data')).catch(() => null) : Promise.resolve(null), write = b => store('readwrite', s => s.put(b, 'data')).catch(() => { }), wipe = () => store('readwrite', s => s.clear()).catch(() => { });

  // ---- The small card while it starts, then the bar ----
  const css = document.createElement('style'); css.textContent = `
@font-face{font-family:FiraLive;src:url(${new URL('../fira.woff2', base).href}) format("woff2");font-weight:900;font-display:swap}
@font-face{font-family:AnekLive;src:url(${new URL('../anek.woff2', base).href}) format("woff2");font-weight:100 800;font-display:swap}
.lv,.lv *{box-sizing:border-box;margin:0;padding:0;font:500 17px/1.4 AnekLive,system-ui,sans-serif;letter-spacing:0;text-transform:none}
.lv-boot{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow:hidden;background:#0B0B0B;color:#EFEDEA;transition:opacity .45s}
.lv-boot.off{opacity:0;pointer-events:none}.lv-boot>img{position:absolute;left:-4%;top:-4%;width:108%;height:108%;max-width:none;object-fit:cover;object-position:0 0;filter:blur(14px) brightness(.3);animation:lv-dim .7s}@keyframes lv-dim{from{filter:none}}
.lv-in{position:relative;width:min(480px,86vw);display:grid;gap:18px}
.lv-in b{font:900 clamp(60px,11vw,110px)/.84 FiraLive,'Arial Narrow',Impact,sans-serif;text-transform:uppercase}.lv-in p{color:#D8D4CC;font-size:19px}
.lv-line{height:40px}.lv-line,.lv-line i{background:linear-gradient(90deg,#3A3732 0 80%,#0000 80%) 0 0/calc(100%/12) 100% round no-repeat}
.lv-line i{display:block;height:100%;background-image:linear-gradient(90deg,#C9FF2E 0 80%,#0000 80%);clip-path:inset(0 100% 0 0)}
.lv-in a,.lv-in button{justify-self:start;color:#EFEDEA;background:none;border:0;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:8px 0}
.lv-bar{position:fixed;left:50%;bottom:12px;z-index:2147482000;transform:translateX(-50%);display:flex;align-items:center;gap:2px;max-width:calc(100vw - 20px);overflow:hidden;background:#0B0B0B;color:#EFEDEA;box-shadow:0 0 0 3px #EFEDEA,0 0 0 6px #0B0B0B}
.lv-bar span{padding:2px 8px 0 12px;color:#B8B3A9;font-size:15.5px}.lv-bar a,.lv-bar button{display:flex;align-items:center;min-height:44px;padding:2px 15px 0;color:#EFEDEA;background:none;border:0;text-decoration:none;font-size:16px;font-weight:650;cursor:pointer;white-space:nowrap}
.lv-bar a:hover,.lv-bar button:hover{background:#C9FF2E;color:#0B0B0B}.lv :focus-visible{outline:3px solid #C9FF2E;outline-offset:-3px}
body:has(.modal-bg) .lv-bar{display:none} /* a dialog needs the bottom edge for its own buttons */
@media(max-width:720px){.lv-bar span{display:none}}@media print{.lv{display:none!important}}@media(prefers-reduced-motion:reduce){.lv-boot{transition:none}.lv-boot>img{animation:none}}`;
  const card = document.createElement('div'); card.className = 'lv lv-boot'; card.setAttribute('role', 'status');
  card.innerHTML = `<img src="${new URL('../rooms/' + o.id + '.webp', base).href}" alt=""><div class="lv-in"><b></b><p>${o.wait || 'This is the real app, running on its own Python inside your browser. The first start takes a few seconds.'}</p><p>${o.note}${o.keep && /Instagram/.test(navigator.userAgent) ? ' You are inside Instagram now. To keep your plan, tap the dots at the top and open this page in your normal browser.' : ''}</p><div class="lv-line"><i></i></div><p class="lv-step">Starting</p></div>`; card.querySelector('b').textContent = o.name; card.querySelector('img').onerror = e => e.target.remove();
  document.documentElement.append(css, card); const line = card.querySelector('i'), step = card.querySelector('.lv-step'); let creep;
  const light = x => { line.style.clipPath = `inset(0 ${100 - Math.ceil(x * 12) / 12 * 100}% 0 0)`; };   // one square at a time
  const at = (text, x) => { step.textContent = text; light(x); clearInterval(creep); if (x < 1) { let v = x; creep = setInterval(() => { v += (Math.min(.96, x + .5) - v) * .035; light(v); }, 250); } };
  const bar = () => {
    const b = document.createElement('div'); b.className = 'lv lv-bar'; b.innerHTML = `<a href="${o.home || '../../'}#apps">&larr; Swastik's portfolio</a><span></span>`; b.querySelector('span').textContent = o.note; if (o.keep || o.reset) { const r = document.createElement('button'); r.type = 'button'; r.textContent = 'Start again'; r.onclick = async () => { if (!confirm(o.ask || 'Clear everything in this copy and start again?')) return; await wipe(); for (const k of Object.keys(localStorage)) if (k.startsWith(o.id + '.')) localStorage.removeItem(k); location.hash = ''; location.reload(); }; b.append(r); }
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
