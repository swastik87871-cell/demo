import { $, api, ask, clock, closeSheet, esc, icon, qr, rs, sheet, toast, waLink } from './common.js';
import { slip, upi } from './slip.js';
// Tables, bills and payments. The kitchen screen and the owner's app share this file, so staff learn it once.
const PAY = [['cash', 'Cash', 'rupee'], ['upi', 'UPI', 'phone'], ['card', 'Card', 'card']], HOW = { cash: 'in cash', upi: 'by UPI', card: 'by card' }, STEP = { new: 'New', cooking: 'Cooking', ready: 'Ready', served: 'Served' };
const NEED = { Water: 'water', Cutlery: 'cutlery', Tissues: 'tissue', 'Clean the table': 'wipe', 'Something is wrong': 'warn', 'Come to the table': 'hand' };
let T = null, B = null, me = null, changed = async () => { };
export const useFloor = (who, after) => { me = who; changed = after; };
export const need = n => n.kind === 'bill' ? `Wants the bill${n.note ? ', ' + n.note : ''}` : n.note || 'Needs someone', needIcon = n => icon(n.kind === 'bill' ? 'bill' : NEED[n.note] || 'hand');

export const tables = (list, now) => `<div class="floor">${list.map(t => {
  const due = t.due.reduce((n, b) => n + b.total, 0), bill = t.needs.find(n => n.kind === 'bill'), other = t.needs.filter(n => n.kind !== 'bill');
  const [kind, say] = bill ? ['pay', need(bill)] : due && !t.owed ? ['pay', 'Bill given, not paid'] : t.ready ? ['on', 'Food is ready to serve'] : t.cooking ? ['on', 'Order is in the kitchen'] : t.orders ? ['on', 'Eating'] : t.people.length ? ['on', 'Reading the menu'] : ['free', 'Free'];
  return `<button type="button" class="tbl ${kind}" data-do="table" data-id="${t.id}"><span class="top"><b>${esc(t.name)}</b>${t.since ? `<time>${Math.max(0, Math.floor((now - t.since) / 60))} min</time>` : ''}</span>${t.people.length || t.orders ? `<span class="who">${esc(t.people.join(', ')) || 'No name yet'}</span>` : ''}<span class="say">${esc(say)}</span>${other.length ? `<span class="tags">${other.map(n => `<span class="tag pink">${esc(need(n))}</span>`).join('')}</span>` : ''}${t.owed + due ? `<strong>${rs(t.owed + due)}</strong>` : ''}</button>`;
}).join('')}</div>`;

// ---------- one table ----------
const fetchTable = () => { const q = new URLSearchParams(); if (T.people) q.set('people', T.people.join(',')); if (T.code) q.set('code', T.code); return api(`/floor/${T.id}?${q}`); };
export async function openTable(id) { T = { id: +id, people: null, code: '', name: null, phone: null }; T.d = await fetchTable(); sheet('<div id="tb"></div>', 'table big'); paint(); }
async function again() { T.d = await fetchTable(); if ($('dialog.table')) paint(); await changed(); }
const who = () => ({ name: T.name ?? T.d.name, phone: T.phone ?? T.d.phone });
const nice = p => (p || '').replace(/^(?:\+?91)?\s*(\d{5})\s*(\d{5})$/, '$1 $2');
const preview = () => slip({ ...T.d, ...who(), phone: nice(who().phone), place: T.d.table, created_at: Date.now() / 1000, status: 'due', shop: me.business, gstin: me.business.gstin, note: '' }, 'yellow');
const pays = (go, total) => `<div class="pays">${PAY.map(([k, say, i]) => `<button type="button" class="btn" data-do="${go}" data-how="${k}">${icon(i)}<span>${say}</span></button>`).join('')}</div>`;
function paint() {
  const d = T.d, w = who(), from = me.role === 'owner' && WHERE.path === '/app' ? 'app' : 'kitchen';
  const left = `${d.asked !== null && d.asked !== undefined ? `<p class="asked">${icon('bill')}They asked for the bill${d.asked ? ` and want to pay by ${esc(d.asked)}` : ''}</p>` : ''}
    ${d.orders.length ? `<h3>Orders</h3><ul class="rows">${d.orders.map(o => `<li><div><b>#${o.number}${o.guest ? ' ' + esc(o.guest) : ''}</b><small>${o.items.map(i => `${i.qty} × ${esc(i.name)}`).join(', ')}</small></div>${o.status === 'ready' ? `<button type="button" class="btn sm" data-do="tserved" data-id="${o.id}">Served</button>` : `<span class="tag">${STEP[o.status]}</span>`}</li>`).join('')}</ul>` : ''}
    ${d.seated.length && !d.orders.length ? `<p>${d.seated.map(g => esc(g.name)).join(', ')} ${d.seated.length > 1 ? 'are' : 'is'} here and has not ordered yet.</p>` : ''}
    <div class="acts"><a class="btn" href="/t/${esc(d.code)}#staff=${from}">${icon('plus')}Add an order</a>${!d.orders.length && !d.due.length && d.seated.length ? '<button type="button" class="btn quiet" data-do="tclear">They left</button>' : ''}</div>`;
  const due = d.due.map(b => `<div class="dueline"><p><b>Bill ${b.number}, ${rs(b.total)}</b><small>${esc(b.name) || 'No name'}. Not paid yet</small></p><button type="button" class="btn go" data-do="bill" data-id="${b.id}">Open</button></div>`).join('');
  const bill = d.lines.length || T.people ? `${d.who.length > 1 ? `<h3>Who is paying?</h3><div class="pills"><button type="button" class="pill" data-do="split" data-id="" aria-pressed="${!T.people}">Everyone together</button>${d.who.map(p => `<button type="button" class="pill" data-do="split" data-id="${p.id}" aria-pressed="${!!T.people?.includes(p.id)}">${esc(p.name) || 'No name'} ${rs(p.total)}</button>`).join('')}</div>` : ''}
    <div id="preview">${preview()}</div>
    <form data-form="none" autocomplete="off"><div class="pair"><label class="f"><span>Name on the bill</span><input name="name" value="${esc(w.name)}" maxlength="60" placeholder="Ask their name"></label><label class="f"><span>Mobile number</span><input name="phone" value="${esc(w.phone)}" type="tel" maxlength="20" placeholder="Optional"></label></div>
    ${d.seated.length > 1 ? `<div class="pills">${d.seated.map((g, i) => `<button type="button" class="pill" data-do="payer" data-i="${i}" aria-pressed="${g.name === w.name && g.phone === w.phone}">${esc(g.name)}</button>`).join('')}</div>` : ''}
    <details ${T.code ? 'open' : ''}><summary>Offer code${d.pct ? `: ${d.pct}% off` : ''}</summary><div class="inline"><label class="f"><span class="off">Offer code</span><input name="code" value="${esc(T.code)}" maxlength="12" autocapitalize="characters" aria-label="Offer code"></label><button type="button" class="btn" data-do="tcode">Apply</button></div></details></form>
    <h3>They paid ${rs(d.total)} by</h3>${pays('settle')}<button type="button" class="btn quiet wide" data-do="later">Print the bill, they pay later</button>` : due ? '' : `<div class="empty">${icon('menu')}<p>Nothing to bill yet</p></div>`;
  $('#tb').innerHTML = `<h2>${esc(d.table)}</h2>${asks()}<div class="split"><div>${left}</div><div>${due}${bill}</div></div>`;
}
const asks = () => T.d.needs.map(n => `<div class="need"><span>${needIcon(n)}${esc(need(n))}</span><button type="button" class="btn sm" data-do="called" data-id="${n.id}">Done</button></div>`).join('');

// Makes the numbered bill. The total on this screen goes along, so a dish added a second ago can never be billed unseen.
async function make(method) {
  const w = who();
  try { return await api(`/floor/${T.id}/bill`, { people: T.people || undefined, name: w.name.trim(), phone: w.phone.trim(), code: T.code || undefined, total: T.d.total, method }); }
  catch (e) { if (e.data?.changed) await again(); throw e; }
}

// ---------- one bill ----------
export function showBill(b, say = '') {
  B = b; const due = b.status === 'due', demo = b.shop.is_demo;
  sheet(`<h2>${say || `Bill ${b.number}`}</h2><p>${b.name ? esc(b.name) + (b.status === 'cancelled' ? '. This bill was cancelled.' : '') : 'No name on this bill'}</p>${slip(b, 'yellow')}
    ${due && b.upi && !demo ? `<div class="scanpay">${qr(upi(b))}<p><b>Scan to pay ${rs(b.total)}</b><small>Works with any UPI app. Check that the money has come before you mark it as paid.</small></p></div>` : ''}
    ${due ? `<h3>They paid ${rs(b.total)} by</h3>${pays('bpaid')}` : ''}
    <div class="acts"><button type="button" class="btn ${due ? '' : 'go'}" data-do="bprint">${icon('print')}Print</button>${b.to ? `<button type="button" class="btn" data-do="bsend">${icon('chat')}Send on WhatsApp</button>` : ''}${due ? '<button type="button" class="btn quiet" data-do="bcancel">Cancel this bill</button>' : ''}${b.status === 'paid' && me.role === 'owner' && b.paid_at > Date.now() / 1000 - 86400 ? '<button type="button" class="btn quiet" data-do="bunpaid">Not paid after all</button>' : ''}</div>`, 'billbox');
}
export function printBill() { document.body.classList.add('bill-open'); addEventListener('afterprint', () => document.body.classList.remove('bill-open'), { once: true }); print(); }
const paidBill = b => showBill(b, `Paid ${rs(b.total)} ${HOW[b.method]}`);

export const billing = {
  table: d => openTable(d.id), called: async d => { await api(`/calls/${d.id}/done`, {}); await ($('dialog.table') ? again() : changed()); },
  tserved: async d => { await api(`/orders/${d.id}/status`, { to: 'served' }); await again(); },
  split: async d => { const all = T.d.who.map(p => p.id); let p = d.id === '' ? null : T.people?.includes(+d.id) ? T.people.filter(x => x !== +d.id) : [...(T.people || []), +d.id]; if (p && (!p.length || p.length === all.length)) p = null; T.people = p; T.name = T.phone = null; await again(); },
  payer: d => { const g = T.d.seated[+d.i]; T.name = g.name; T.phone = g.phone; paint(); },
  tcode: async () => { const old = T.code; T.code = $('dialog.table [name=code]').value.trim(); try { await again(); } catch (e) { T.code = old; throw e; } },
  settle: async d => { const b = await make(d.how); paidBill(b); await changed(); }, later: async () => { const b = await make(); showBill(b, `Bill ${b.number} is ready`); await changed(); printBill(); },
  tclear: async () => { if (!await ask('Did they leave?', 'The table becomes free for the next guests.', 'Yes, free the table')) return; await api(`/floor/${T.id}/clear`, {}); await changed(); toast('The table is free'); },
  bill: async d => showBill(await api('/bills/' + d.id)), bprint: () => printBill(),
  bpaid: async d => { paidBill(await api(`/bills/${B.id}/paid`, { method: d.how })); await changed(); },
  bcancel: async () => { const b = B; if (!await ask(`Cancel bill ${b.number}?`, 'Its orders go back to the table, so you can make a new bill. The number stays in your list as cancelled.', 'Cancel the bill')) return showBill(b); await api(`/bills/${b.id}/cancel`, {}); await changed(); toast(`Bill ${b.number} is cancelled`); },
  bunpaid: async () => { const b = B; if (!await ask(`Bill ${b.number} was not paid?`, 'It goes back to unpaid, and comes off today\'s sales.', 'Yes, not paid')) return showBill(b); showBill(await api(`/bills/${b.id}/unpaid`, {})); await changed(); },
  bsend: () => {
    if (B.shop.is_demo) return toast('Sample place: nothing is sent'); const first = B.name.split(' ')[0], items = B.lines.map(l => `${l.qty} × ${l.name}: ${rs(l.price * l.qty)}`).join('\n');
    open(waLink(B.to, `Hi${first ? ' ' + first : ''}, your bill from ${B.shop.name}\n\n${items}\nTotal: ${rs(B.total)}${B.status === 'paid' ? ` (paid ${HOW[B.method]})` : ''}${B.online ? `\n\nSee it here: ${B.link}` : ''}\n\nThank you.`), '_blank', 'noopener');
  },
};
document.addEventListener('input', e => { if (!e.target.closest('dialog.table') || !T) return; const n = e.target.name; if (n === 'name' || n === 'phone') { T.name = who().name; T.phone = who().phone; T[n] = e.target.value; $('#preview').innerHTML = preview(); } });
// While a table is open, a new dish on it shows up by itself, unless someone is typing.
setInterval(async () => { if (!$('dialog.table') || document.hidden || document.activeElement?.matches('dialog.table input')) return; const mine = T; try { const d = await fetchTable(); if (mine === T && $('dialog.table') && JSON.stringify(d) !== JSON.stringify(T.d)) { T.d = d; paint(); } } catch { } }, 4000);
