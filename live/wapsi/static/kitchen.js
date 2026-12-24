import { $, $$, actions, api, esc, icon, store, toast } from './common.js';
import { billing, need, needIcon, tables, useFloor } from './floor.js';
const app = $('#app'); let D, F, me, stock = [], seen = null, lastOk = Date.now(), skew = 0, sound = false, ctx, busy = false, down = false, drawn = '';
const cols = [['new', 'New', 'cooking', 'Start cooking'], ['cooking', 'Cooking', 'ready', 'Food is ready'], ['ready', 'Ready to serve', 'served', 'Served']], view = () => ({ '#tables': 'tables', '#stock': 'stock' })[location.hash] || 'orders';
function ring() {
  if (!sound || !ctx) return;
  [0, .22, .44].forEach((d, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = [660, 880, 1100][i]; g.gain.setValueAtTime(.25, ctx.currentTime + d); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + d + .4); o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + .42); });
}
const mins = at => Math.max(0, Math.floor((Date.now() / 1000 + skew - at) / 60)), wait = at => `<time data-at="${at}" class="${mins(at) >= 15 ? 'late' : ''}">${mins(at)} min</time>`;
const ticket = (o, to, say) => `<article class="kot"><header><b>${esc(o.table_name)}</b>${wait(o.created_at)}</header><p class="for">#${o.number}${o.guest ? ` for ${esc(o.guest)}` : ''}${o.paid ? ' <span class="tag good">Paid</span>' : ''}</p><ul>${o.items.map(i => `<li><b>${i.qty}</b><span>${esc(i.name)}${i.note ? `<em>${esc(i.note)}</em>` : ''}</span></li>`).join('')}</ul>${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}<div class="acts"><button type="button" class="btn go" data-do="move" data-id="${o.id}" data-to="${to}">${say}</button>${o.status === 'ready' || o.paid ? '' : `<button type="button" class="btn quiet" data-do="cancel" data-id="${o.id}">Cancel</button>`}</div></article>`;
const PAGE = {
  orders: () => `<div class="board">${cols.map(([s, name, to, say]) => { const l = D.orders.filter(o => o.status === s); return `<section><h2>${name}<span>${l.length}</span></h2>${l.map(o => ticket(o, to, say)).join('') || `<p class="nil">${s === 'new' ? 'New orders appear here by themselves' : 'Nothing here'}</p>`}</section>`; }).join('')}</div>`,
  tables: () => F ? tables(F.tables, F.now) : '',
  stock: () => `<div class="stock"><h2>What is sold out?</h2><p>Untick a dish and it leaves the customers' menu within half a minute. Orders for it stop at once.</p><div>${stock.map(i => `<label class="tick"><input type="checkbox" data-stock="${i.id}" ${i.available ? 'checked' : ''}><span>${esc(i.name)}</span></label>`).join('')}</div></div>`,
};
function draw() {
  const v = view(), sig = JSON.stringify([v, D.orders, D.calls, v === 'tables' && F && [F.tables, Math.floor(F.now / 60)], v === 'stock' && stock]); if (sig === drawn) return; drawn = sig;
  const fresh = D.orders.filter(o => o.status === 'new').length; document.title = `${fresh ? `(${fresh}) ` : ''}Kitchen, ${me.business.name}`;
  $('#tabs').innerHTML = [['orders', '', 'Orders', 'flag', fresh], ['tables', 'tables', 'Tables', 'floor', D.calls.length], ['stock', 'stock', 'Sold out', 'hide', 0]].map(([k, h, say, i, n]) => `<a href="#${h}" ${k === v ? 'aria-current="page"' : ''}>${icon(i)}${say}${n ? `<b>${n}</b>` : ''}</a>`).join('');
  $('#calls').innerHTML = D.calls.map(c => `<button type="button" data-do="${c.kind === 'bill' ? 'table' : 'called'}" data-id="${c.kind === 'bill' ? c.table_id : c.id}">${needIcon(c)}<span><b>${esc(c.table_name)}</b>${esc(need(c))}</span><i>${c.kind === 'bill' ? 'Open' : 'Done'}</i></button>`).join('');
  $('#page').innerHTML = PAGE[v]();
}
async function look() {
  if (busy) return; busy = true;
  try {
    const v = view(), n = await api('/kitchen' + (v === 'stock' && !stock.length ? '?items=1' : ''), undefined, 5000); if (v === 'tables') F = await api('/floor', undefined, 5000);
    if (n.soldout) stock = n.soldout; skew = n.now - Date.now() / 1000; lastOk = Date.now(); down = false;
    const ids = new Set([...n.orders.filter(o => o.status === 'new').map(o => 'o' + o.id), ...n.calls.map(c => 'c' + c.id)]);
    if (seen && [...ids].some(i => !seen.has(i))) ring(); seen = new Set([...(seen || []), ...ids]); D = n; draw();
  } catch (e) { if (e.code === 401) WHERE.href = '/#signin'; else if (e.offline) down = true; else toast(e.message, true); }
  finally { busy = false; $('#down').hidden = !down || Date.now() - lastOk < 4000; $('#down b').textContent = `No connection for ${Math.round((Date.now() - lastOk) / 1000)} seconds.`; }
}
actions({
  ...billing, move: async d => { await api(`/orders/${d.id}/status`, { to: d.to }); await look(); },
  cancel: async (d, b) => { if (b.dataset.sure) { await api(`/orders/${d.id}/status`, { to: 'cancelled' }); await look(); } else { b.dataset.sure = 1; b.textContent = 'Tap again to cancel'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Cancel'; } }, 4000); } },
  start: async d => { if (d.sound) { ctx = new AudioContext(); await ctx.resume(); sound = true; ring(); } $('#start').remove(); mark(); try { await navigator.wakeLock?.request('screen'); } catch { } },
  snd: async () => { ctx ??= new AudioContext(); await ctx.resume(); sound = !sound; mark(); ring(); }, out: async () => { await api('/logout', {}); WHERE.href = '/'; },
});
const mark = () => { $('#snd').innerHTML = `${icon(sound ? 'sound' : 'mute')}<span>Sound ${sound ? 'on' : 'off'}</span>`; };
document.addEventListener('change', async e => { const i = e.target.dataset?.stock; if (!i) return; try { await api(`/menu/${i}/available`, { on: e.target.checked }); const s = stock.find(x => x.id === +i); if (s) s.available = e.target.checked ? 1 : 0; } catch (x) { e.target.checked = !e.target.checked; toast(x.message, true); } });
addEventListener('hashchange', () => { stock = []; F = null; look(); });
try {
  me = await api('/me'); useFloor(me, look);
  app.innerHTML = `<header class="kbar"><h1>${esc(me.business.name)}</h1><nav id="tabs" aria-label="Kitchen pages"></nav><div class="acts"><button type="button" class="btn" data-do="snd" id="snd"></button>${me.role === 'owner' ? `<a class="btn" href="/app">${icon('home')}<span>Owner's app</span></a>` : '<button type="button" class="btn" data-do="out">Sign out</button>'}</div></header>${me.business.is_demo ? '<p class="sample">Sample place with made-up orders</p>' : ''}<div id="down" role="alert" hidden>${icon('offline')}<p><b></b> New orders are not showing. Check the Wi-Fi. Missed orders will appear by themselves.</p></div><div id="calls" aria-live="assertive"></div><main id="page"></main>
  ${me.business.is_demo && store.get('wapsi:practice') ? '' : `<div id="start"><div>${icon('sound')}<h2>Kitchen screen</h2><p>New orders appear here by themselves, with a sound. Keep this page open and the tablet charging.</p><button type="button" class="btn go wide" data-do="start" data-sound="1">Start with sound</button><button type="button" class="btn quiet wide" data-do="start">Start without sound</button></div></div>`}`;
  mark(); await look(); setInterval(look, 1500);
  setInterval(() => $$('time[data-at]').forEach(t => { const m = mins(+t.dataset.at); t.textContent = m + ' min'; t.classList.toggle('late', m >= 15); }), 10000);
  addEventListener('online', look); document.addEventListener('visibilitychange', () => document.hidden || look());
} catch (e) { if (e.code === 401) WHERE.href = '/#signin'; app.innerHTML = `<main class="gone">${icon('offline')}<h1>${esc(e.message)}</h1></main>`; }
