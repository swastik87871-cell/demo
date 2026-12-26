import { $, $$, actions, api, art, clock, closeSheet, esc, field, icon, newKey, paint, phoneNice, rs, sheet, store, toast } from './common.js';
import { lang, t } from './hi.js';
import { review } from './review.js';
const code = decodeURIComponent(WHERE.path.split('/')[2]), app = $('#app'), HOUR = 36e5, staff = location.hash.match(/^#staff=?(\w*)/);  // staff open this page to take an order for someone without a phone
const K = `wapsi:${staff ? 'staff:' : ''}${code}`, NEED = { Water: 'water', Cutlery: 'cutlery', Tissues: 'tissue', 'Clean the table': 'wipe', 'Something is wrong': 'warn', 'Come to the table': 'hand' };
const STEP = { new: ['Sent to the kitchen', 1], cooking: ['Being cooked', 2], ready: ['Ready, coming to you', 3], served: ['Served. Enjoy!', 4], paid: ['Served. Enjoy!', 4], cancelled: ['Cancelled. Please ask the staff', 0] };
let D, offer = null, goes = [], chat = [], find = '', vegOnly = false, now = { orders: [], bills: [] }, tracked = '', rating = false;
let cart = store.get(K + ':cart', []), sent = store.get(K + ':orders', []).filter(o => Date.now() - o.at < 6 * HOUR), visit = store.get(K + ':visit');
if (visit && Date.now() - visit.at > 12 * HOUR) visit = null;

// ---------- who is sitting here ----------
const meKey = () => 'wapsi:me:' + D.place.slug, me = () => store.get(meKey(), {}), first = () => (visit?.g && visit.name || '').split(' ')[0];
const keep = v => { visit = v; store.set(K + ':visit', v); };
async function greet(m, offers) {
  const r = await api(`/t/${code}/hello`, { ...m, offers: !!offers, guest: visit?.g, orders: sent.slice(-10).map(o => o.token) });
  keep({ at: Date.now(), g: r.guest, name: m.name, phone: m.phone }); store.set(meKey(), m);
}
const months = () => Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(lang.hi ? 'hi-IN' : 'en-IN', { month: 'long' }).format(new Date(2024, i, 1)));
const pick = (label, name, list, on) => `<label class="f"><span>${label}</span><select name="${name}"><option value="">${label}</option>${list.map((x, i) => { const v = String(i + 1).padStart(2, '0'); return `<option value="${v}" ${v === on ? 'selected' : ''}>${x}</option>`; }).join('')}</select></label>`;
function welcome(edit) {
  const m = me(), b = (m.birthday || '--').split('-'), P = D.place;
  if (m.name && !edit) sheet(`<h2>${t('Welcome back')}, ${esc(m.name.split(' ')[0])}</h2><p>${esc(D.table)}. ${t('Shall we put this on your bill?')}</p><div class="paper"><div class="slip short"><dl><div class="who"><dt>${t('Name')}</dt><dd>${esc(m.name)}</dd></div>${m.phone ? `<div class="who"><dt>${t('Mobile')}</dt><dd>${esc(m.phone)}</dd></div>` : ''}</dl></div></div><button type="button" class="btn go wide" data-do="itsme">${t('Yes, that is me')}</button><div class="two"><button type="button" class="btn" data-do="other">${t('Not you?')}</button><button type="button" class="btn quiet" data-do="skip">${t('Skip')}</button></div>`, 'hello small');
  else sheet(`<form data-form="hello"><h2>${lang.hi ? `${esc(P.name)} में आपका स्वागत है` : `Welcome to ${esc(P.name)}`}</h2><p>${esc(D.table)}. ${t('Any name and number will do here. Nothing is sent.')}</p>
    <div class="lines"><label><span>${t('Your name')}</span><input name="name" value="${esc(m.name)}" required maxlength="60" autocomplete="name" autocapitalize="words" enterkeyhint="next"></label><label><span>${t('Mobile number')}<small>${t('for your bill')}</small></span><input name="phone" value="${esc(m.phone)}" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" enterkeyhint="done"></label></div>
    <details ${m.email || m.birthday ? 'open' : ''}><summary>${t('Add email or birthday (optional)')}</summary>${field(t('Email'), 'email', m.email, 'type="email" autocomplete="email" maxlength="120"')}<div class="pair">${pick(t('Day'), 'bday', Array.from({ length: 31 }, (_, i) => i + 1), b[2])}${pick(t('Month'), 'bmonth', months(), b[1])}</div></details>
    <label class="tick"><input type="checkbox" name="offers"><span>${esc(t(D.consent))}${lang.hi ? `<small>${esc(D.consent)}</small>` : ''}</span></label>
    <p class="notice">${t('In the real app,')} ${esc(P.name)} ${t('uses your name and number for your order and bill, and remembers your visits. The staff can see them. To correct or delete them, ask at the counter')}${P.phone ? ` ${t('or call')} ${phoneNice(P.phone)}` : ''}${lang.hi ? '।' : '.'}</p>
    <p class="err" role="alert"></p><button class="btn go wide">${t(visit?.g ? 'Save' : 'Show the menu')}</button>${visit?.g ? '' : `<button type="button" class="btn quiet wide" data-do="skip">${t('Skip')}</button>`}</form>`, 'hello');
  $('dialog.hello').addEventListener('close', () => { if (!visit) keep({ at: Date.now(), skip: 1 }); });  // closing the sheet is a "not now". It never asks again on this visit
}

// ---------- the menu ----------
const save = () => store.set(K + ':cart', cart), count = () => cart.reduce((n, x) => n + x.qty, 0), item = id => D.menu.find(m => m.id === id), qty = id => cart.find(x => x.id === id)?.qty || 0;
const total = () => cart.reduce((n, x) => n + (item(x.id)?.price || 0) * x.qty, 0), off = () => offer ? Math.floor(total() * offer.pct / 100) : 0;
const pic = m => `<div class="pic">${m.photo ? `<img src="/photo/${m.photo}" alt="" loading="lazy">` : art(m.art)}</div>`, veg = m => `<span class="veg v${m.veg}" role="img" aria-label="${m.veg ? 'Veg' : 'Non-veg'}"></span>`;
const more = m => `<span class="qty"><button type="button" data-do="less" data-id="${m.id}" aria-label="Remove one ${esc(m.name)}">${icon('minus')}</button><b>${qty(m.id)}</b><button type="button" data-do="more" data-id="${m.id}" aria-label="Add one ${esc(m.name)}">${icon('plus')}</button></span>`;
const stepper = m => !m.available ? `<span class="out">${t('Sold out')}</span>` : qty(m.id) ? more(m) : `<button type="button" class="btn add" data-do="more" data-id="${m.id}" aria-label="${t('Add')} ${esc(m.name)}">${t('Add')}</button>`;
const step = m => `<span data-step="${m.id}">${stepper(m)}</span>`;
const dish = m => `<li class="dish ${m.available ? '' : 'off'}"><div><h3>${veg(m)}${esc(m.name)}</h3><strong>${rs(m.price)}</strong>${m.popular ? `<span class="tag yel">${t('Popular')}</span>` : ''}<p>${esc(m.descr)}</p></div><div class="side">${pic(m)}${step(m)}</div></li>`;
const small = m => `<li>${pic(m)}<div><b>${veg(m)}${esc(m.name)}</b><small>${rs(m.price)}</small></div>${step(m)}</li>`;
function list() {
  const q = find.trim().toLowerCase(), show = D.menu.filter(m => (!vegOnly || m.veg) && (!q || (m.name + ' ' + m.descr + ' ' + m.category).toLowerCase().includes(q))), cats = [...new Set(show.map(m => m.category))], top = q || vegOnly ? [] : D.menu.filter(m => m.popular && m.available);
  const wide = $('#cats').scrollLeft; $('#cats').innerHTML = cats.map((c, i) => `<a href="#c${i}" data-do="tab" data-i="${i}">${esc(c)}</a>`).join(''); $('#cats').scrollLeft = wide;
  $('#list').innerHTML = (top.length > 2 ? `<section class="pop"><h2>${t('Popular here')}</h2><ul>${top.slice(0, 8).map(m => `<li>${pic(m)}<b>${esc(m.name)}</b><span>${rs(m.price)}</span>${step(m)}</li>`).join('')}</ul></section>` : '') + cats.map((c, i) => `<section class="cat" id="c${i}"><h2>${esc(c)}</h2><ul>${show.filter(m => m.category === c).map(dish).join('')}</ul></section>`).join('')
    + (cats.length ? '' : `<div class="empty">${icon('search')}${t('Nothing matches. Try another word.')}</div>`) + (q && D.place.waiter_on && !staff ? `<button type="button" class="btn askit" data-do="say" data-q="${esc(find.trim())}">${icon('chat')}<span>${t('Ask the waiter')}: ${esc(find.trim())}</span></button>` : '');
  spy();
}
let eye; function spy() {  // the tab of the section you are reading stays marked
  eye?.disconnect(); eye = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { $$('#cats a').forEach(a => a.toggleAttribute('aria-current', '#' + e.target.id === a.getAttribute('href'))); const a = $('#cats a[aria-current]'); if (a) $('#cats').scrollTo({ left: a.offsetLeft - 24 }); } }, { rootMargin: '-130px 0px -72% 0px' }); $$('.cat').forEach(s => eye.observe(s));
}
function bar() { const n = count(); $('#bar').innerHTML = n ? `<button type="button" class="btn go" data-do="cart"><span class="n">${n}</span><span>${t(n === 1 ? 'item' : 'items')}, ${rs(total())}</span><span class="end">${t('View order')}${icon('right')}</span></button>` : ''; document.body.classList.toggle('hasbar', !!n); }
const paidUp = () => now.bills.length > 0 && now.bills.every(b => b.status === 'paid') && !now.orders.some(o => !o.bill && !o.paid && o.status !== 'cancelled');
function head() {
  const P = D.place, n = first(), had = now.orders.some(o => o.status !== 'cancelled'), bye = !staff && paidUp(), who = (visit?.name || '').split(' ')[0];
  $('#top').innerHTML = `<div class="w"><div class="who">${staff ? `<a class="btn ic" href="${staff[1] === 'app' ? '/app#tables' : '/kitchen#tables'}" aria-label="Back to the tables">${icon('back')}</a>` : `<b class="mark" aria-hidden="true">${esc(P.name[0].toUpperCase())}</b>`}<p><b>${esc(P.name)}</b><span>${esc(D.table)}</span></p>${staff ? '' : `<button type="button" class="btn" data-do="lang">${lang.hi ? 'English' : 'हिंदी'}</button><button type="button" class="btn ic" data-do="help" aria-label="${t('Call staff')}">${icon('bell')}</button>`}</div>
  <h1>${staff ? `New order for ${esc(D.table)}` : bye ? t('See you soon') + (who ? ', ' + esc(who) : '') : had ? (n ? `${t('Anything else')}, ${esc(n)}?` : `${t('Anything else')}?`) : n ? `${t('Hi')} ${esc(n)}, ${t('what would you like?')}` : t('What would you like?')}</h1>${!staff && P.ask_guest && (n || !bye) ? `<p class="for">${icon('bill')}${n ? `<span>${t('Bill for')} <b>${esc(visit.name)}</b></span><button type="button" class="link" data-do="mine">${t('Change')}</button>` : `<button type="button" class="link" data-do="welcome">${t('Add your name for the bill')}</button>`}</p>` : ''}</div>`;
}
function draw() {
  document.documentElement.lang = lang.hi ? 'hi' : 'en'; document.title = `${D.table}, ${D.place.name}`; paint(D.place.theme); const hint = t(D.place.waiter_on && !staff ? 'Search, or ask the waiter' : 'Search the menu');
  app.innerHTML = `${D.place.is_demo ? `<p class="sample">${t('Sample place. Orders here are only for practice.')}</p>` : ''}<header id="top"></header><div class="w up"><form class="find" data-form="find" role="search">${icon('search')}<input type="search" id="find" placeholder="${hint}" aria-label="${hint}" value="${esc(find)}" autocomplete="off" enterkeyhint="search">${D.place.waiter_on && !staff ? `<button class="btn go">${icon('chat')}${t('Ask')}</button>` : ''}</form><div id="track" aria-live="polite"></div><div id="rate"></div></div>
  <div class="tools"><div class="w"><nav id="cats" aria-label="Menu"></nav><label class="pill"><input type="checkbox" id="veg" ${vegOnly ? 'checked' : ''}><span class="veg"></span><span>${t('Veg only')}</span></label></div></div><main class="w" id="list"></main><div id="bar"></div>`;
  head(); list(); bar(); tracked = ''; rating = false; track();
}
const refresh = id => { save(); $$(`[data-step="${id}"]`).forEach(e => e.innerHTML = stepper(item(id))); bar(); if ($('dialog.cart')) cartSheet(); };

// ---------- after ordering ----------
function track() {
  if (staff) return; const sig = JSON.stringify([now, lang.hi, visit]), live = now.orders.filter(o => !o.bill && !(o.paid && ['served', 'paid'].includes(o.status))), owe = now.orders.filter(o => !o.bill && !o.paid && o.status !== 'cancelled');
  if (sig === tracked) return; tracked = sig;
  const row = o => { const [say, n] = STEP[o.status]; return `<li class="${o.status}"><p><b>${t(say)}</b><small>${t('Order')} ${o.number}, ${clock(o.created_at)}</small></p><div class="prog" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i class="${i < n ? 'on' : i === n ? 'on now' : ''}"></i>`).join('')}</div><p class="what"><span>${o.items.map(i => `${i.qty} × ${esc(i.name)}`).join(', ')}</span><span class="num">${rs(o.total)}</span></p></li>`; };
  $('#track').innerHTML = (live.length ? `<section class="mine"><ul>${live.map(row).join('')}</ul>${owe.length ? `<div class="sofar"><p><small>${t('Your bill so far')}</small><b class="num">${rs(owe.reduce((n, o) => n + o.total, 0))}</b></p><button type="button" class="btn" data-do="askbill">${icon('bill')}${t('Ask for the bill')}</button></div>` : ''}</section>` : '')
    + now.bills.slice(0, 2).map(b => `<section class="mine billed ${b.status}"><p>${icon(b.status === 'paid' ? 'check' : 'bill')}<span><b>${b.status === 'paid' ? `${t('Paid. Thank you')}${first() ? ', ' + esc(first()) : ''}` : t('Your bill is ready')}</b><small>${t('Bill')} ${b.number}, ${rs(b.total)}${b.status === 'due' ? `. ${t('Pay at the counter')}` : ''}</small></span></p><a class="btn" href="/bill/${b.token}">${t('See the bill')}</a></section>`).join('');
  const ate = now.orders.find(o => ['served', 'paid'].includes(o.status) || o.paid && o.status !== 'cancelled');
  if (ate && !rating) { rating = true; review($('#rate'), { place: D.place, tags: D.tags, dishes: [...new Set(now.orders.flatMap(o => o.items.map(i => i.name)))].slice(0, 5), old: now.review, name: visit?.name, send: v => api(`/t/${code}/review`, { ...v, token: ate.token }, 30000) }); }
}
async function look() {
  if (staff || !sent.length && !visit?.g) return;
  try {
    const state = () => now.orders.length + ' ' + paidUp(), was = state(); now = await api(`/t/${code}/status?o=${sent.slice(-10).map(o => o.token).join(',')}&g=${encodeURIComponent(visit?.g || '')}`);
    if (visit?.g && !now.guest) { keep({ at: Date.now(), name: visit.name, over: 1 }); head(); }  // paid and done. The next order says hello again by itself
    if (was !== state()) head(); track();
  } catch { }
}

// ---------- the order ----------
const known = ids => ids.map(item).filter(m => m?.available), sum = () => offer ? `<s>${rs(total())}</s> ${rs(total() - off())}` : rs(total());
const lines = () => cart.map(x => { const m = item(x.id); return `<li><div><b>${esc(m.name)}</b><small class="num">${rs(m.price * x.qty)}</small></div>${more(m)}</li>`; }).join('');
const also = () => { const l = known(goes).filter(m => !qty(m.id)); return l.length ? `<h3>${t('Goes well with this')}</h3><ul class="quick">${l.map(small).join('')}</ul>` : ''; };
function cartSheet() {
  if (!cart.length) return closeSheet();
  const open = $('dialog.cart'); if (open) { $('.lines2', open).innerHTML = lines(); $$('.sum', open).forEach(e => e.innerHTML = sum()); $('.goes', open).innerHTML = also(); return; }
  sheet(`<form data-form="order"><h2>${t('Your order')}</h2><p>${esc(D.table)}${first() ? `, ${esc(visit.name)}` : ''}</p><ul class="lines2">${lines()}</ul><div class="goes">${also()}</div>${field(t('Note for the kitchen'), 'note', '', `maxlength="200" placeholder="${t('Less spicy, no onion')}"`)}
  ${staff ? '' : `<details ${offer ? 'open' : ''}><summary>${t('I have an offer code')}</summary><div class="inline">${field(t('Offer code'), 'code', offer?.code, 'maxlength="12" autocapitalize="characters" autocomplete="off"')}<button type="button" class="btn" data-do="code">${t('Apply')}</button></div><p class="hint" id="codesay" role="status">${offer ? `${t('Your discount')}: ${offer.pct}%` : ''}</p></details>`}
  <p class="err" role="alert"></p><button class="btn go wide"><span>${t('Send to kitchen')}</span><span class="sum num">${sum()}</span></button><p class="hint foot">${staff ? '' : t('You pay after eating.')}</p></form>`, 'cart');
}

// ---------- the waiter agent ----------
function talk() {
  const box = $('#talk'); if (!box) return;
  box.innerHTML = chat.map(c => { const l = known([...(c.add || []).map(a => a.id), ...(c.suggest || [])]); return `<div class="say ${c.who}"><p>${c.wait ? '<i></i><i></i><i></i>' : esc(c.text)}</p>${c.add?.length ? `<small class="saved">${icon('check')}${t('Added to your order')}</small>` : ''}${l.length ? `<ul class="quick">${l.map(small).join('')}</ul>` : ''}${c.do ? `<button type="button" class="btn go" data-do="${c.do === 'bill' ? 'askbill' : 'help'}">${t(c.do === 'bill' ? 'Ask for the bill' : 'Call staff')}</button>` : ''}</div>`; }).join('') || `<div class="pills">${['What is popular?', 'Something spicy under 200', 'Something sweet'].map(q => `<button type="button" class="pill" data-do="say" data-q="${esc(t(q))}">${esc(t(q))}</button>`).join('')}</div>`;
  const last = box.lastElementChild; box.scrollTop = chat.length ? last.offsetTop - box.offsetTop - 70 : 0;  // the start of the newest answer, with the question above it
}
function openChat() { sheet(`<h2>${t('Ask the waiter')}</h2><p class="hint">${t('Answers are automatic. For allergies, ask the staff.')}</p><div id="talk" aria-live="polite"></div><form data-form="ask" class="inline">${field(t('What would you like?'), 'q', '', 'maxlength="300" required autocomplete="off" enterkeyhint="send"')}<button class="btn go">${t('Ask')}</button></form>`, 'chat'); talk(); }
const wipe = () => { find = ''; if ($('#find')) $('#find').value = ''; list(); };  // a question is not a filter: the full menu comes back
async function say(q) {
  if (find) wipe();
  if (!$('#talk')) openChat(); const history = chat.slice(-8).map(c => ({ who: c.who, text: c.text })); chat.push({ who: 'me', text: q }, { who: 'agent', text: '…', wait: 1 }); talk();
  try {
    const r = await api(`/t/${code}/ask`, { text: q, history }, 45000); chat[chat.length - 1] = { who: 'agent', text: r.say, add: r.add, suggest: r.suggest, do: r.do };
    for (const a of r.add) { const x = cart.find(c => c.id === a.id); if (x) x.qty = Math.min(20, x.qty + a.qty); else cart.push({ id: a.id, qty: a.qty }); refresh(a.id); }
  } catch (e) { chat.splice(-2); talk(); throw e; }
  talk();
}

actions({
  hello: async v => { await greet({ name: v.name.trim(), phone: v.phone.trim(), email: v.email.trim(), birthday: v.bday && v.bmonth ? `2000-${v.bmonth}-${v.bday}` : '' }, v.offers); closeSheet(); head(); look(); toast(`${t('Hi')} ${first()}`); },
  itsme: async () => { await greet(me()); closeSheet(); head(); look(); }, other: () => { store.set(meKey(), null); keep(null); welcome(); }, skip: () => { if (!visit) keep({ at: Date.now(), skip: 1 }); closeSheet(); },
  welcome: () => welcome(), mine: () => { sheet(`<h2>${t('Your details')}</h2><p>${esc(visit.name)}${visit.phone ? ', ' + esc(visit.phone) : ''}</p><div class="acts"><button type="button" class="btn go" data-do="edit">${t('Change')}</button><button type="button" class="btn" data-do="other">${t('I am someone else')}</button></div>`, 'small'); }, edit: () => welcome(true),
  more: d => { const id = +d.id, x = cart.find(c => c.id === id); if (x) x.qty = Math.min(20, x.qty + 1); else cart.push({ id, qty: 1 }); refresh(id); },
  less: d => { const id = +d.id, x = cart.find(c => c.id === id); if (!x) return; if (--x.qty < 1) cart = cart.filter(c => c !== x); refresh(id); },
  cart: async () => { cartSheet(); try { goes = await api(`/t/${code}/pairs?ids=${cart.map(x => x.id).join(',')}`); if ($('dialog.cart')) $('dialog.cart .goes').innerHTML = also(); } catch { } },
  tab: d => { $('#c' + d.i).scrollIntoView(); }, find: async v => { if (find.trim() && D.place.waiter_on && !staff) await say(find.trim()); else if (D.place.waiter_on && !staff) openChat(); }, say: d => say(d.q), ask: async (v, f) => { f.reset(); await say(v.q); },
  code: async () => { const i = $('dialog.cart [name=code]'), s = $('#codesay'); offer = null; s.textContent = ''; try { if (i.value.trim()) { const r = await api(`/t/${code}/code`, { code: i.value }); offer = { code: i.value.trim(), pct: r.pct }; s.textContent = `${t('Your discount')}: ${r.pct}%`; } } catch (e) { s.textContent = t(e.message); } $$('dialog.cart .sum').forEach(e => e.innerHTML = sum()); },
  lang: () => { lang.flip(); draw(); },
  help: () => { sheet(`<h2>${t('What do you need?')}</h2><p>${esc(D.table)}</p><div class="needs">${D.needs.map(n => `<button type="button" data-do="call" data-note="${esc(n)}">${icon(NEED[n] || 'hand')}<span>${t(n)}</span></button>`).join('')}</div>`); },
  call: async d => { await api(`/t/${code}/call`, { kind: 'staff', note: d.note }); closeSheet(); toast(t('Staff is on the way')); },
  askbill: () => { const m = me(), P = D.place; sheet(`<form data-form="bill"><h2>${t('Ask for the bill')}</h2>${!first() && P.ask_guest ? `<div class="lines"><label><span>${t('Your name')}</span><input name="name" value="${esc(m.name)}" maxlength="60" autocomplete="name"></label><label><span>${t('Mobile number')}<small>${t('for your bill')}</small></span><input name="phone" value="${esc(m.phone)}" type="tel" autocomplete="tel" maxlength="20"></label></div>` : ''}<h3>${t('How would you like to pay?')}</h3><p class="err" role="alert"></p><div class="needs three">${[['UPI', 'phone'], ['Cash', 'rupee'], ['Card', 'card']].map(([k, i]) => `<button type="button" data-do="bill" data-how="${k}">${icon(i)}<span>${t(k)}</span></button>`).join('')}</div></form>`, 'small'); },
  bill: async d => {
    const f = $('dialog form'), e = $('.err', f); e.textContent = '';
    if (f.name?.value?.trim()) { try { await greet({ ...me(), name: f.name.value.trim(), phone: f.phone.value.trim() }); } catch (x) { e.textContent = t(x.message); return; } }  // orders already sent get this name too
    await api(`/t/${code}/call`, { kind: 'bill', note: d.how }); closeSheet(); head(); look(); toast(t('Your bill is coming'));
  },
  order: async v => {
    if (!staff && !visit?.g && !visit?.skip && D.place.ask_guest && me().name) await greet(me()).catch(() => { });  // someone who came back after paying. Never blocks the order
    // The same key is kept until the server answers, so tapping again after a bad connection never orders twice.
    const use = v.code?.trim() || ''; if (use && !offer) await api(`/t/${code}/code`, { code: use }).then(r => { offer = { code: use, pct: r.pct }; });
    const sig = JSON.stringify([cart, use]); let key = store.get(K + ':key'); if (!key || key.sig !== sig) store.set(K + ':key', key = { id: newKey(), sig });
    try {
      const o = await api(`/t/${code}/order`, { key: key.id, items: cart.map(x => ({ id: x.id, qty: x.qty })), total: total(), code: use || undefined, note: v.note, guest: visit?.g });
      cart = []; offer = null; goes = []; save(); store.set(K + ':key', null); closeSheet(); wipe(); bar(); head(); toast(t('Sent to the kitchen')); if (staff) return;
      sent.push({ token: o.token, at: Date.now() }); store.set(K + ':orders', sent); scrollTo(0, 0); await look();
    } catch (e) {
      if (e.data?.offer_code) { offer = null; $$('dialog.cart .sum').forEach(x => x.innerHTML = sum()); } else if (e.code === 409) { D = await api('/t/' + code); cart = cart.filter(x => item(x.id)?.available); save(); list(); bar(); cartSheet(); if (!cart.length) toast(e.message, true); }
      throw e;
    }
  },
}, t);
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.name === 'code') { e.preventDefault(); $('dialog.cart [data-do=code]').click(); } });  // Enter applies the code, it never sends the order
document.addEventListener('input', e => { if (e.target.id === 'find') { find = e.target.value; list(); } if (e.target.id === 'veg') { vegOnly = e.target.checked; list(); } });
try {
  D = await api('/t/' + code); cart = cart.filter(x => item(x.id)?.available); draw(); look();
  if (!staff && D.place.ask_guest && !visit && !sent.length) setTimeout(() => $('dialog') || welcome(), 450);  // the first question of a visit comes by itself
  setInterval(() => document.hidden || look(), 4000); document.addEventListener('visibilitychange', () => document.hidden || look());
  setInterval(async () => { if (document.hidden) return; try { const n = await api('/t/' + code); if (JSON.stringify(n) !== JSON.stringify(D)) { D = n; cart = cart.filter(x => item(x.id)); save(); list(); bar(); head(); } } catch { } }, 30000);
} catch (e) { app.innerHTML = `<main class="gone">${icon('qr')}<h1>${esc(t(e.message))}</h1></main>`; }
