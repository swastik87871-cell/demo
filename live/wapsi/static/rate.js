import { $, actions, api, esc, icon, paint, store } from './common.js';
import { lang, t } from './hi.js';
import { review } from './review.js';
// /r/ is the link in a thank-you message. /f/ is the "Rate us" QR at the door: anyone can use it, so it goes to the owner and not on the website.
const [, kind, id] = WHERE.path.split('/'), app = $('#app'), K = `wapsi:f:${id}`; let D, key = store.get(K);
function draw() {
  document.documentElement.lang = lang.hi ? 'hi' : 'en'; document.title = D.place.name; paint(D.place.theme);
  app.innerHTML = `${D.place.is_demo ? '<p class="sample">Sample place with made-up details</p>' : ''}<header class="top"><div class="w"><div class="who"><b class="mark" aria-hidden="true">${esc(D.place.name[0].toUpperCase())}</b><p><b>${esc(D.place.name)}</b><span>${esc(D.place.tagline || '')}</span></p><button type="button" class="btn" data-do="lang">${lang.hi ? 'English' : 'हिंदी'}</button></div></div></header><main class="w up"><div id="rate" class="ratebox"></div></main>`;
  review($('#rate'), { place: D.place, tags: D.tags, old: D.review, open: D.open, title: 'How was your visit?', send: async v => { const r = await api(`/${kind}/${id}`, { ...v, key }, 30000); if (r?.key) store.set(K, key = r.key); D.review = v; } });
}
actions({ lang: () => { lang.flip(); draw(); } }, t);
try { D = await api(`/${kind}/${id}`); if (D.open) key = null; draw(); } catch (e) { app.innerHTML = `<main class="gone">${icon('star')}<h1>${esc(t(e.message))}</h1></main>`; }
