import { $, actions, api, esc, icon, paint, qr, rs, toast } from './common.js';
import { lang, t } from './hi.js';
import { review } from './review.js';
import { slip, upi } from './slip.js';
const token = WHERE.path.split('/')[2], app = $('#app'); let D;
function draw() {
  document.documentElement.lang = lang.hi ? 'hi' : 'en'; document.title = `${t('Bill')} ${D.number}, ${D.shop.name}`; paint(D.place.theme); const P = D.place, phone = matchMedia('(pointer:coarse)').matches;
  app.innerHTML = `<main class="w billpage"><div class="acts noprint"><button type="button" class="btn sm quiet" data-do="lang">${lang.hi ? 'English' : 'हिंदी'}</button></div>${slip({ ...D, place: D.at })}
  <div class="acts noprint">${D.status === 'due' && D.upi && phone && !P.is_demo ? `<a class="btn go" href="${esc(upi(D))}">${icon('phone')}${t('Pay with a UPI app')} ${rs(D.total)}</a>` : ''}<button type="button" class="btn" data-do="print">${icon('print')}${t('Save or print')}</button>${navigator.share ? `<button type="button" class="btn" data-do="share">${icon('share')}${t('Share')}</button>` : ''}</div>
  ${D.status === 'due' && D.upi && !phone && !P.is_demo ? `<div class="upi noprint">${qr(upi(D))}<b>${t('Scan with any UPI app')}</b><p class="hint">${t('Then show the payment at the counter.')}</p></div>` : ''}<div id="rate" class="ratebox noprint"></div></main>`;
  if (D.rated) $('#rate').remove(); else review($('#rate'), { place: P, tags: D.tags, dishes: [...new Set(D.lines.map(l => l.name))].slice(0, 5), old: D.review, name: D.name, title: 'How was your visit?', send: v => api(`/bill/${token}/review`, v, 30000) });
}
actions({ lang: () => { lang.flip(); draw(); }, print: () => print(), share: () => navigator.share({ title: document.title, url: location.href }).catch(() => { }) }, t);
try {
  D = await api('/bill/' + token); draw();
  if (D.status === 'due') { const wait = setInterval(async () => { if (document.hidden) return; try { const n = await api('/bill/' + token); if (n.status !== D.status) { D = n; clearInterval(wait); draw(); toast(t('Paid. Thank you')); } } catch { } }, 5000); }
} catch (e) { app.innerHTML = `<main class="gone">${icon('bill')}<h1>${esc(t(e.message))}</h1></main>`; }
