import { $, actions, api, closeSheet, esc, icon, toast } from './common.js';
import { billing, useFloor } from './floor.js';
import { S } from './owner-parts.js';
import * as today from './owner-day.js';
import * as people from './owner-people.js';
import * as setup from './owner-setup.js';
// The frame around the owner's pages: the menu on the side, the page in the middle, and a quiet refresh. The pages are in the three owner- files.
const app = $('#app'), VIEWS = { ...today.views, ...people.views, ...setup.views }, LIVE = { home: 10, tables: 4, bookings: 10, bills: 15 };  // pages that refresh themselves, and after how many seconds
let view, turn = 0, shown = {}, last = 0;
const groups = () => { const { B, me } = S; return [['Today', [['home', 'Home', 'home'], B.ordering && ['tables', 'Tables', 'floor'], B.booking && ['bookings', 'Bookings', 'calendar'], ['bills', 'Bills', 'bill']]], ['Customers', [['customers', 'Customers', 'people'], ['reviews', 'Reviews', 'star'], ['marketing', 'Marketing', 'mega'], ['messages', 'Messages', 'chat']]], ['Setup', [['start', 'Start here', 'flag'], (B.ordering || B.booking) && ['menu', B.ordering && B.booking ? 'Menu and services' : B.ordering ? 'Menu' : 'Services', B.ordering ? 'menu' : 'scissors'], ['qr', 'QR codes', 'qr'], ['website', 'Website', 'globe'], ['agents', 'Agents', 'robot'], ['settings', 'Settings', 'tune'], me.admin && ['places', 'All places', 'shop']]]].map(([g, l]) => [g, l.filter(Boolean)]); };
const link = ([k, say, i]) => `<a href="#${k}" ${k === view ? 'aria-current="page"' : ''}>${icon(i)}<span>${say}</span></a>`;
const put = (id, html) => { if (shown[id] !== html || !$(id).innerHTML) { $(id).innerHTML = html; shown[id] = html; } };  // a refresh with no news must not disturb a click
async function draw() {
  const mine = ++turn; last = Date.now(); const me = S.me = await api('/me'); if (me.role !== 'owner') return WHERE.go('/kitchen'); const B = S.B = me.business; useFloor(me, S.draw);
  const all = groups().flatMap(g => g[1]), want = location.hash.slice(1); const now = all.some(n => n[0] === want) ? want : 'home', body = await VIEWS[now](); if (mine !== turn) return;
  if (now !== view || !shown['#page']) delete shown['#page']; view = now; document.title = `${all.find(n => n[0] === view)[1]}, ${B.name}`;
  if (!$('#side')) app.innerHTML = `<div class="shell"><aside id="side"></aside><div id="main"><header id="mob"></header><div id="note"></div><main id="page" tabindex="-1"></main></div><nav id="dock" aria-label="Main pages"></nav></div>`;
  put('#side', `<a class="brand" href="#home"><img src="static/icon.svg" alt="" width="30" height="30">Wapsi</a><button type="button" class="btn ic quiet shut" data-do="more" aria-label="Close the menu">${icon('x')}</button>${me.places.length > 1 ? `<select id="place" aria-label="Choose a business">${me.places.some(p => p.id === B.id) ? '' : `<option selected>${esc(B.name)}</option>`}${me.places.map(p => `<option value="${p.id}" ${p.id === B.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : `<p class="biz">${esc(B.name)}</p>`}<nav aria-label="All pages">${groups().map(([g, l]) => `<h2>${g}</h2>${l.map(link).join('')}`).join('')}</nav><button type="button" class="btn quiet" data-do="out">${icon('out')}Sign out</button>`);
  put('#mob', `<b>${esc(B.name)}</b><a href="/s/${esc(B.slug)}" target="_blank" class="btn sm">${icon('globe')}Website</a>`); put('#note', B.is_demo ? `<div class="sample">Sample place, fresh every few hours. Nothing here is real, and nothing gets sent. <button type="button" data-do="practice">Start a practice round</button> ${me.admin ? '<button type="button" data-do="own">Back to your own place</button>' : '<a href="/">Back to the first page</a>'}</div>` : '');
  put('#dock', [['home', 'Home', 'home'], B.ordering ? ['tables', 'Tables', 'floor'] : B.booking ? ['bookings', 'Bookings', 'calendar'] : null, ['bills', 'Bills', 'bill'], ['customers', 'Customers', 'people']].filter(Boolean).map(link).join('') + `<button type="button" data-do="more">${icon('more')}<span>More</span></button>`);
  put('#page', body); $('#page').className = 'v-' + view;
}
S.draw = draw;
const safe = () => draw().catch(e => { if (e.code === 401) WHERE.href = '/#signin'; else if (e.code === 403) WHERE.href = '/kitchen'; else if ($('#page')) toast(e.message, true); else app.innerHTML = `<main class="gone">${icon('offline')}<h1>${esc(e.message)}</h1></main>`; });
actions({ ...billing, ...today.acts, ...people.acts, ...setup.acts, more: () => $('#side').classList.toggle('open'), practice: async () => (await import('./practice.js')).begin(S.B.type), own: async () => { await api('/switch', {}); location.hash = 'home'; location.reload(); }, out: async () => { await api('/logout', {}); WHERE.href = '/'; } });
document.addEventListener('click', e => { if (e.target.closest('#side a') || $('#side.open') && !e.target.closest('#side, [data-do=more]')) $('#side')?.classList.remove('open'); });
document.addEventListener('change', async e => { if (e.target.id === 'place') { await api('/switch', { id: +e.target.value }); location.hash = 'home'; location.reload(); } });
addEventListener('hashchange', () => { closeSheet(); S.find = ''; scrollTo(0, 0); safe(); });
setInterval(() => { if (!document.hidden && LIVE[view] && Date.now() - last > LIVE[view] * 1000 && !$('dialog[open]') && !$('#side.open') && !document.activeElement?.matches('#page input')) safe(); }, 1000);
safe();
