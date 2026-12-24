import { $, $$, actions, api, art, closeSheet, esc, field, icon, rs, sheet } from './common.js';
import { part } from './guide.js';
import { slip } from './slip.js';
import './site.js';
// The first page. The bill and the messages here are the real ones, filled in the browser with a made-up visit.
const KINDS = {
  cafe: { say: 'Cafe', name: 'Mango Street Cafe', spot: 'Table 4', theme: '--accent:#5b2a86;--on:#ffffff;--deep:#5b2a86;--t1:#f0ecf4;--t2:#c4b2d3;--t3:#754c99', first: 'At the table', ask: 'Welcome. What is your name?', pick: 'What will you have?', items: [['Masala chai', 60, 'cup', 2], ['Paneer tikka wrap', 240, 'wrap', 1], ['Basque cheesecake', 260, 'cake', 0]], second: 'In the kitchen', big: 'Table 4', who: m => `#27 for ${m}`, times: ['8:02 pm', '8:02 pm', '8:41 pm'], paid: 74460, days: 30, offer: 'a free coffee with your next order' },
  salon: { say: 'Salon', name: 'Studio Neem', spot: 'Today, 4:30 pm', theme: '--accent:#0b6e5f;--on:#ffffff;--deep:#0b6e5f;--t1:#e9f2f1;--t2:#a7cbc5;--t3:#328579', first: 'On their phone', ask: 'What is your name?', pick: 'What would you like?', items: [['Haircut and wash', 450, 'scissors', 1], ['Beard trim', 200, 'razor', 0], ['Head massage', 500, 'hand', 1]], second: 'On the day list', big: '4:30 pm', who: m => `${m} with Farah`, times: ['11:40 am', '11:40 am', '5:35 pm'], paid: 63300, days: 45, offer: '20% off your next visit' },
  gym: { say: 'Gym', name: 'Iron Den', spot: 'Check in', theme: '--accent:#b3261e;--on:#ffffff;--deep:#b3261e;--t1:#f8ebeb;--t2:#e4b1ae;--t3:#bf4942', first: 'At the entrance', ask: 'Welcome. What is your name?', pick: 'What are you here for?', items: [['One-hour session', 500, 'dumbbell', 1], ['Trial visit', 200, 'person', 0]], second: 'On your screen', big: 'Checked in', who: m => `${m}, first visit`, times: ['6:30 pm', '6:30 pm', '7:35 pm'], paid: 70500, days: 14, offer: 'a free guest pass' },
};
let kind = 'cafe', hello = null; const P = () => KINDS[kind];
const pic = (k, n) => k === 'cafe' ? art(n) : icon(n), step = (title, when, body, c) => `<article class="${c}"><p class="when"><b>${title}</b><span>${when}</span></p>${body}</article>`;
function desk() {
  const p = P(), old = $('#desk form'), name = old?.name.value || '', phone = old?.phone.value || '';
  $('#kinds').innerHTML = Object.entries(KINDS).map(([k, v]) => `<button type="button" class="pill" data-do="kind" data-k="${k}" aria-pressed="${k === kind}">${v.say}</button>`).join('');
  $('#desk').innerHTML = step(p.first, p.times[0], `<form class="phone" data-form="none" autocomplete="off" style="${p.theme}"><header><b aria-hidden="true">${p.name[0]}</b><p><b>${p.name}</b><span>${p.spot}</span></p></header><div class="in"><h3>${p.ask}</h3><div class="lines"><label><span>Name</span><input name="name" maxlength="24" placeholder="Asha" value="${esc(name)}"></label><label><span>Mobile</span><input name="phone" type="tel" inputmode="numeric" maxlength="11" placeholder="98765 43210" value="${esc(phone)}"></label></div><h3>${p.pick}</h3><div class="picks">${p.items.map(([n, price, d, on], i) => `<label><input type="checkbox" name="i${i}" ${on ? 'checked' : ''}><span class="pic">${pic(kind, d)}</span><span><b>${n}</b>${rs(price * 100)}</span></label>`).join('')}</div></div></form>`, 'one')
    + '<div class="strip" id="strip" tabindex="0" aria-label="Where the name goes"></div>'; papers();
}
function papers() {
  const p = P(), f = $('#desk form'), name = f.name.value.trim() || 'Asha', digits = f.phone.value.replace(/\D/g, '').slice(0, 10), phone = digits ? digits.replace(/^(\d{5})(\d+)$/, '$1 $2') : '98765 43210', first = name.split(/\s+/)[0], m = `<mark>${esc(first)}</mark>`;
  const got = p.items.filter((_, i) => f['i' + i].checked).map(([n, price, , q]) => ({ name: n, price: price * 100, qty: Math.max(1, q) })), total = got.reduce((n, l) => n + l.price * l.qty, 0);
  $('#strip').innerHTML = step(p.second, p.times[1], `<div class="copy"><header><b>${p.big}</b></header><p>${p.who(m)}</p><ul>${got.map(l => `<li><b>${l.qty}</b>${l.name}</li>`).join('')}</ul></div>`, 'two')
    + step('At the counter', p.times[2], slip({ number: 27, name, phone, place: p.spot, created_at: Math.floor((Date.now() / 1000 + 19800) / 86400) * 86400 - 19800 + p.paid, lines: got, subtotal: total, discount: 0, tax: 0, round_off: 0, total, status: 'paid', method: 'upi', note: 'Thank you. Visit again.', shop: { name: p.name, address: '', phone: '' } }, 'yellow'), 'three')
    + step(`${p.days} days later`, 'If they stay away', `<p class="bubble">Hi ${m}, it has been ${p.days} days since we saw you at ${p.name}. Come back for ${p.offer}!</p><p class="won">${icon('trend')}<span><b>${rs(total)} won back</b>When ${esc(first)} returns, you see what the message earned.</span></p>`, 'four');
}
document.addEventListener('input', e => { const f = e.target.closest('#desk form'); if (!f) return; if (e.target.type === 'checkbox' && !$$('.picks input:checked', f).length) e.target.checked = true; papers(); });

const kindsOf = () => `<label class="f"><span>What kind of place is it?</span><select name="type">${Object.entries(hello.types).map(([k, v]) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
const login = () => sheet(`<form data-form="login"><h2>Sign in</h2>${field('Login name', 'login', '', 'required autocomplete="username" autocapitalize="none"')}${field('Password', 'password', '', 'type="password" required autocomplete="current-password"')}<p class="err" role="alert"></p><button class="btn go wide">Sign in</button></form>`, 'small');
const setup = () => sheet(`<form data-form="setup"><h2>Set up your place</h2><p>It takes a minute. Everything stays on this computer.</p>${field('Name of the place', 'business', '', 'required maxlength="60"')}${kindsOf()}${field('Your name', 'name', '', 'required maxlength="60" autocomplete="name"')}${field('Choose a login name', 'login', '', 'required autocomplete="username" autocapitalize="none"')}${field('Choose a password', 'password', '', 'type="password" required minlength="8" autocomplete="new-password"', 'At least 8 letters or numbers')}<p class="err" role="alert"></p><button class="btn go wide">Create my place</button></form>`);
const open = async () => { if (hello.sample) await api('/switch', {}); WHERE.href = hello.here === 'kitchen' ? '/kitchen' : '/app'; };
const enter = () => hello.here ? open() : hello.first_run ? hello.local ? setup() : sheet('<h2>Not set up yet</h2><p>Do the first setup on the computer that runs Wapsi.</p>', 'small') : login();
function doors() {
  const main = hello.here ? 'Open your place' : hello.first_run ? 'Set up your place' : 'Sign in', first = hello.local && hello.first_run, learn = `<button type="button" class="btn ${first ? 'go' : ''}" data-do="practice" data-type="${kind}">Start a practice round</button>`, big = `<button type="button" class="btn go" data-do="enter">${main}</button>`, sample = k => `<button type="button" class="btn" data-do="demo" data-type="${k}">${icon('eye')}Open the sample ${k}</button>`;
  const calm = '';  // one blue button: until there is a place, that is the practice round
  $('#enter').innerHTML = calm; $('#go').innerHTML = (first ? learn + calm : big) + (hello.local ? (first ? '' : learn) + sample(kind) : '<a class="btn" href="#how">Try it with your name</a>');
  $('#last').innerHTML = hello.local ? `<div><h2>Walk through a finished place</h2><p>Made-up customers and money, fresh every few hours. Press everything, nothing is sent.</p></div><div class="acts">${['cafe', 'salon', 'gym'].map(sample).join('')}</div>` : `<div><h2>Ready when you are</h2><p>Your place, your customers, one simple screen.</p></div><div class="acts">${big}</div>`;
}
actions({
  enter, kind: d => { kind = d.k; desk(); if (hello) doors(); }, practice: async d => (await import('./practice.js')).begin(d.type), demo: async d => { await api('/demo', { type: d.type }); WHERE.href = '/app'; },
  login: async v => { const r = await api('/login', v); WHERE.href = r.role === 'kitchen' ? '/kitchen' : '/app'; }, setup: async v => { await api('/setup', v); WHERE.href = '/app#start'; },
});
const hash = () => { if (location.hash === '#signin') { history.replaceState(null, '', location.pathname + location.search); closeSheet(); hello.here = null; } };
desk(); $('#go').innerHTML = '<p>The samples are getting ready. On a slow device this can take a minute. Meanwhile, try the example below.</p>';
try {
  hello = await api('/hello'); doors(); addEventListener('hashchange', hash); hash();
  if (hello.local) { const g = await api('/guide'); $('#guide .w').innerHTML = `<div class="head"><div><h2>Where to start</h2><p>What to do first, and how a normal day runs.</p></div></div><div class="book">${[...g.sections].sort((a, b) => (b.id === 'sell') - (a.id === 'sell')).map(p => part(p, true)).join('')}</div>`; $('#guide').hidden = $('#toguide').hidden = false; if (location.hash === '#guide') $('#guide').scrollIntoView(); }
} catch (e) { $('#go').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
