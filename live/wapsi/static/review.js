import { $, esc, field, icon, stars, toast } from './common.js';
import { t } from './hi.js';
const WORD = ['', 'Bad', 'Not good', 'Okay', 'Good', 'Great'];
// One tap on a star already saves the rating. Everything after it is optional and goes into the same review.
// o: place, tags, dishes, old (their earlier rating), name, title, open (from the door QR: private, may leave a number), send(review)
export function review(box, o) {
  const v = { stars: 0, tags: [], text: '', shown: 'guest', contact: '', ...(o.old || {}) }; let stage = o.old ? 'done' : 'ask', wait, busy = Promise.resolve();
  // One request at a time, always with the newest answers, so a slow connection cannot bring back an older tap.
  const save = all => busy = busy.catch(() => { }).then(() => o.send({ stars: v.stars, tags: v.tags, text: v.text, shown: v.shown, ...(o.open && all ? { contact: v.contact } : {}) }));  // a half-typed number is sent only with the button
  const chip = (k, on, label, attr) => `<button type="button" class="pill" aria-pressed="${on}" ${attr}="${esc(k)}">${esc(label)}</button>`;
  function draw() {
    const five = `<div class="five ${v.stars ? 'set' : ''}" role="group" aria-label="${t('Your rating')}">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="${n <= v.stars ? 'on' : ''}" data-star="${n}" aria-pressed="${n === v.stars}" aria-label="${n} / 5, ${t(WORD[n])}">${icon('star')}</button>`).join('')}</div>`;
    box.innerHTML = stage === 'done' ? `<div class="rate"><p class="saved">${icon('check')}${t('Thank you!')} ${stars(v.stars)}</p>${o.place.google_url ? `<p class="hint">${t('It would help us if you say it on Google too.')}</p><div class="acts"><a class="btn go" href="${esc(o.place.google_url)}" target="_blank" rel="noopener">${t('Review us on Google too')}</a><button type="button" class="btn quiet" data-again>${t('Change my rating')}</button></div>` : `<button type="button" class="link" data-again>${t('Change my rating')}</button>`}</div>`
      : `<form class="rate" novalidate><h2>${t(o.title || 'How was it?')}</h2>${five}<p class="word" aria-live="polite">${v.stars ? t(WORD[v.stars]) : `<span class="hint">${t('Tap a star. That is all we need.')}</span>`}</p>
      ${v.stars ? `<h3>${t(v.stars > 3 ? 'What did you like?' : 'What should we fix?')}</h3><div class="pills">${[...o.tags, ...(o.dishes || [])].map(k => chip(k, v.tags.includes(k), t(k), 'data-tag')).join('')}</div>
      <label class="f"><span>${t('Tell us more (optional)')}</span><textarea name="text" rows="3" maxlength="600">${esc(v.text)}</textarea></label>
      ${o.open ? `<p class="hint">${t('Only the owner reads this.')}</p>${field(t('Mobile number, if you want a reply (optional)'), 'contact', v.contact, 'type="tel" autocomplete="tel" maxlength="80"')}` : `<h3>${t('On our website, show this')}</h3><div class="pills">${o.name ? chip('name', v.shown === 'name', `${t('With my name')}: ${o.name.split(' ')[0]}`, 'data-shown') : ''}${chip('guest', v.shown === 'guest', t('Without a name'), 'data-shown')}${chip('no', v.shown === 'no', t('Do not show it'), 'data-shown')}</div>`}
      <p class="err" role="alert"></p><button class="btn go wide">${t('Send')}</button>` : ''}</form>`;
  }
  const soon = () => { clearTimeout(wait); wait = setTimeout(() => save().catch(e => toast(e.message, true)), 500); };
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.star) { v.stars = +d.star; draw(); $(`[data-star="${d.star}"]`, box).focus({ preventScroll: true }); clearTimeout(wait); save().catch(x => { toast(x.message, true); }); }
    else if (d.tag) { v.tags = v.tags.includes(d.tag) ? v.tags.filter(k => k !== d.tag) : [...v.tags, d.tag].slice(0, 8); b.setAttribute('aria-pressed', v.tags.includes(d.tag)); soon(); }
    else if (d.shown) { v.shown = d.shown; box.querySelectorAll('[data-shown]').forEach(x => x.setAttribute('aria-pressed', x === b)); soon(); }
    else if ('again' in d) { stage = 'ask'; draw(); }
  };
  box.oninput = e => { if (e.target.name in v) v[e.target.name] = e.target.value; };
  box.onsubmit = async e => {
    e.preventDefault(); e.stopPropagation(); const b = $('.wide', box); clearTimeout(wait); b.disabled = true; $('.err', box).textContent = '';
    try { await save(true); stage = 'done'; draw(); } catch (x) { b.disabled = false; $('.err', box).textContent = x.message; }
  };
  draw();
}
