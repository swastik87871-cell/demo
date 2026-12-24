import { $, $$, api, esc, store, toast } from './common.js';
// The practice round: a bar on top of the real pages of a sample place. It says who you are right now, puts a ring around the next button, and opens the next page in the same window.
// White is the guest, pink the kitchen, yellow the counter, like the copies of a bill. common.js loads this file only while a round is running.
const KEY = 'wapsi:practice', PARTS = { cafe: 4, salon: 3, gym: 3 }, page = () => WHERE.path, on = (path, hash) => page() === path && (!hash || location.hash === hash);
let R = store.get(KEY), p = null, bar, ring, key = '', step = null, busy = false, wait = false;
if (R && (page() === '/' || Date.now() - R.at > 12 * 36e5)) { store.set(KEY, null); R = null; }  // back on the first page, or from another day: the round is over

export async function begin(type) {
  await api('/demo', { type, fresh: true }); const n = await api('/practice'), t = n.table || {};
  for (const k of Object.keys(localStorage)) if (k.startsWith(`wapsi:${t.code}`) || [`wapsi:me:${n.slug}`, `wapsi:f:${n.slug}`].includes(k)) localStorage.removeItem(k);  // this phone has never been here
  store.set(KEY, { type: n.type, slug: n.slug, code: t.code, table: t.name, id: t.id, at: Date.now() });
  WHERE.href = { cafe: '/t/' + t.code, salon: '/b/' + n.slug, gym: '/c/' + n.slug }[n.type];
}

// ---------- the steps ----------
// Each one: n (part), who (whose paper), t (title), say, and either hit (what to press) or go (which page is next). act is what "Do it for me" does, if a click is not enough.
const clear = e => { const r = e.getBoundingClientRect(), at = y => e.contains(document.elementFromPoint(r.left + r.width / 2, y)); return at(r.top + 6) && at(r.bottom - 6); };  // on the screen, and nothing lies over it
const see = s => $$(s).find(e => e.checkVisibility() && !e.closest('dialog:not([open])')), send = f => $('button:not([type=button])', f);
const digits = i => i.value.replace(/\D/g, '').length, lines = f => ({ hit: !f.name.value.trim() ? f.name : digits(f.phone) < 10 ? f.phone : send(f), act: () => { f.name.value ||= 'Asha'; if (digits(f.phone) < 10) f.phone.value = '98765 43210'; setTimeout(() => send(f).click(), 600); } });
const star = () => ({ hit: see('#rate .five'), act: () => $('#rate [data-star="5"]').click() });
const STEPS = {
  cafe() {
    const o = p.order, phone = '/t/' + R.code, guest = { n: 1, who: 'guest', t: 'You are a guest' }, cook = { n: 2, who: 'kitchen', t: 'You are the cook' }, till = { n: 3, who: 'counter', t: 'You are at the counter' };
    if (o?.paid) return on(phone) ? { n: 4, who: 'guest', t: 'You are the guest again', say: 'The bill is here, marked as paid. Tap a star.', ...star() } : { ...till, n: 4, t: 'Paid', say: `The bill has its number${p.customer ? ' and the visit is saved' : ''}. Now look at the phone of your guest.`, go: [phone, 'Open the phone'] };
    if (o?.status === 'served') {
      if (!on('/app', '#tables')) return { ...cook, n: 3, t: 'Served', say: 'Your guest has eaten and wants to pay. Now you are at the counter.', go: ['/app#tables', 'Go to the counter'] };
      const pay = see('[data-do=settle][data-how=cash], [data-do=bpaid][data-how=cash], dialog.table [data-do=bill]');
      return pay ? { ...till, say: !pay.dataset.how ? 'This bill is not paid yet. Press Open.' : `${o.guest ? 'The name is already on the bill.' : 'You can type a name for the bill here.'} Take the money, then press Cash.`, hit: pay } : { ...till, say: `Press ${esc(R.table)}.`, hit: see(`.tbl[data-id="${R.id}"]`) };
    }
    if (o) {
      if (!on('/kitchen')) return { ...guest, n: 2, t: 'Sent', say: 'The kitchen already has your order. Now you are the cook.', go: ['/kitchen', 'Go to the kitchen'] };
      const hit = $$('.kot').find(k => $('.for', k).textContent.split(' ')[0] === '#' + o.number)?.querySelector('[data-do=move]');
      return !hit ? { ...cook, say: 'Your order is under Orders.', hit: see('#tabs a') } : { ...cook, hit, say: { cooking: `The order came in by itself${o.guest ? ', with the name on it' : ''}. Press Start cooking.`, ready: 'The phone of your guest now says “Being cooked”. When the food is done, press Food is ready.', served: 'The phone now says “Ready, coming to you”. Bring it to the table and press Served.' }[hit.dataset.to] };
    }
    if (!on(phone)) return { ...guest, say: 'This round starts at the table.', go: [phone, `Sit down at ${esc(R.table)}`] };
    const hello = $('dialog.hello[open] form'), cart = $('dialog.cart[open] form'), view = $('#bar .btn');
    if (hello) return { ...guest, say: `You just scanned the code on ${esc(R.table)}. Type your name and number, then press Show the menu.`, ...lines(hello) };
    if (cart) return { ...guest, say: 'You pay after eating. Press Send to kitchen.', hit: send(cart) };
    if (view) return { ...guest, say: 'Press View order at the bottom.', hit: view };
    return store.get(`wapsi:${R.code}:visit`) && { ...guest, say: 'Press Add on something you like.', hit: see('.btn.add') };
  },
  salon() {
    const a = p.booking, b = p.bill, phone = '/b/' + R.slug, bill = b ? '/bill/' + b.token : '/f/' + R.slug, guest = { n: 1, who: 'guest', t: 'You are a customer' }, till = { n: 2, who: 'counter', t: 'You are at the counter' };
    if (b) return on(bill) ? { n: 3, who: 'guest', t: 'You are the customer again', say: 'This is the bill on your phone, with your name on it. Tap a star.', ...star() } : { ...till, n: 3, t: 'Paid', say: 'The bill has its number and the visit is saved. Now look at the phone of your customer.', go: [bill, 'Open the phone'] };
    if (a?.status === 'done') return on(bill) ? { n: 3, who: 'guest', t: 'You are the customer again', say: 'This page opens from the Rate us code near the door. Tap a star.', ...star() } : { ...till, n: 3, t: 'Saved', say: 'There is no bill to show, but the visit is saved. Now you are the customer again, on the way out.', go: [bill, 'Open the Rate us page'] };
    if (a) {
      if (!on('/app', '#bookings')) return { ...guest, n: 2, t: 'Booked', say: 'The salon can see it already. Now you are at the counter.', go: ['/app#bookings', 'Go to the counter'] };
      const f = $('dialog[open] [data-form=f_finish]');
      return f ? { ...till, say: 'The price is filled in. Choose how they paid, then press Paid, make the bill.', hit: send(f) } : { ...till, say: 'The booking came in by itself. When the work is done, press Finish and bill.', hit: see(`[data-do=finish][data-id="${a.id}"]`) };
    }
    if (!on(phone)) return { ...guest, say: 'This round starts on the booking page.', go: [phone, 'Open the booking page'] };
    const f = see('#details'), day = $('[data-do=day][aria-pressed=true]');
    if (f) return { ...guest, say: 'Type your name and number, then press Book this time.', ...lines(f) };
    if (see('[data-do=time]')) return { ...guest, say: 'Choose a time.', hit: see('[data-do=time]') };
    return day ? { ...guest, say: 'No time is free on this day. Choose the next one.', hit: day.nextElementSibling } : { ...guest, say: 'You opened the booking page. Choose what you would like.', hit: see('[data-do=service]') };
  },
  gym() {
    const v = p.visit, door = '/c/' + R.slug, rate = '/f/' + R.slug, guest = { n: 1, who: 'guest', t: 'You are a member' }, till = { n: 2, who: 'counter', t: 'You are at the counter' };
    if (v && on(rate)) return { n: 3, who: 'guest', t: 'You are the member again', say: 'This page opens from the Rate us code near the door. Tap a star.', ...star() };
    if (v) {
      if (!on('/app', '#customers')) return { ...guest, n: 2, t: 'Checked in', say: 'Now you are at the counter. See what was saved.', go: ['/app#customers', 'Go to the counter'] };
      if ($('dialog[open]')) return { ...till, say: 'The number and the visit saved themselves. Now you are the member again, on the way out.', go: [rate, 'Open the Rate us page'] };
      return { ...till, ...person() };
    }
    if (!on(door)) return { ...guest, say: 'This round starts at the entrance.', go: [door, 'Walk in'] };
    const f = $('[data-form=checkin]'); return f && { ...guest, say: 'You scanned the code at the entrance. Type your name and number, then press Check in.', ...lines(f) };
  },
};
// The last part leads to the name that was saved
function person() {
  const row = see(`[data-do=person][data-id="${p.customer.id}"]`);
  return row ? { say: `The newest name is on top. Press ${esc(p.customer.name)}.`, hit: row } : { say: 'Press Coming regularly. The new name is in that list.', hit: see('[data-do=show][data-k=active]') };
}
function end() {
  const s = { who: 'guest', t: 'That was a full round' }, list = on('/app', '#customers'), stars = on('/app', '#reviews');
  if (!p.customer) return { ...s, say: 'The order went to the kitchen and onto the bill by itself. Do it once more with a name: Wapsi saves that too.' };
  if (R.type === 'gym') return stars ? { ...s, who: 'counter', say: 'Every rating lands here by itself. If someone is unhappy you see it first, with a reply already written.' } : { ...s, say: 'The name you typed once was saved with the visit, and your stars are in your list of reviews.', go: ['/app#reviews', 'See the reviews'] };
  if (!list) return { ...s, say: `The name you typed once went to the ${R.type === 'cafe' ? 'kitchen, onto the bill' : p.bill ? 'bookings, onto the bill' : 'bookings'} and into your customer list by itself.`, go: ['/app#customers', 'See your customer list'] };
  return $('dialog[open]') ? { ...s, who: 'counter', say: `Scroll down here to see what Wapsi saved by itself: ${p.order || p.bill ? 'the bill, the stars and the visit' : 'the visit, with the date'}.` } : { ...s, who: 'counter', t: 'Your customer list', ...person() };
}
const done = () => p.rated && (p.order ? p.order.paid : p.booking ? p.booking.status === 'done' : p.visit), now = () => done() ? end() : STEPS[R.type]();

// ---------- the bar ----------
const size = () => document.documentElement.style.setProperty('--round', bar.offsetHeight + 'px');  // the page below makes room for the bar
const home = () => { const to = $('dialog[open]') || document.body; if (bar.parentNode !== to) { to.append(bar); bar.showPopover(); } };  // an open window blocks everything outside it, so the bar moves in
function draw() {
  if (!p || wait) return; const s = now();
  if (s !== undefined && s) {
    const sig = JSON.stringify([s.n, s.who, s.t, s.say, s.go, !!s.hit]);
    if (sig !== key) {
      key = sig; bar.dataset.who = s.who;
      bar.innerHTML = `<p class="n">Sample ${R.type}, ${s.n ? `part ${s.n} of ${PARTS[R.type]}` : 'all done'}</p><p class="tell" role="status"><b>${s.t}.</b> ${s.say}</p>${s.go ? `<a class="btn go" href="${s.go[0]}">${s.go[1]}</a>` : ''}
        <div class="opt">${s.hit && s.n ? '<button type="button" class="btn sm" data-round="act">Do it for me</button>' : ''}${s.n ? '' : '<button type="button" class="btn sm" data-round="again">Once more</button>'}<button type="button" class="btn quiet sm" data-round="stop">${s.n ? 'Stop' : 'Finish'}</button></div>`; size();
    }
  }
  step = s || null; const hit = step?.hit || null;
  if (ring !== hit) {
    ring?.classList.remove('press'); ring = hit; if (hit && !clear(hit)) hit.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  ring?.classList.add('press');
}
async function news() {
  if (busy || document.hidden && p) return; busy = true;
  try { p = await api('/practice'); wait = false; p.type === R.type ? draw() : stop(); } catch (e) { wait = false; if ([401, 403, 404].includes(e.code)) stop(); }  // signed out, another sample, or a real place: the round is over
  finally { busy = false; }
}
function stop() { store.set(KEY, null); clearInterval(stop.a); clearInterval(stop.b); stop.o?.disconnect(); ring?.classList.remove('press'); bar.remove(); document.body.classList.remove('practising'); }

if (R) {
  bar = document.createElement('aside'); bar.id = 'round'; bar.popover = 'manual'; bar.setAttribute('aria-label', 'Practice round'); document.body.classList.add('practising'); home();
  new ResizeObserver(size).observe(bar);
  stop.o = new MutationObserver(home); stop.o.observe(document.body, { childList: true });
  bar.addEventListener('click', async e => {
    const b = e.target.closest('[data-round]'); if (!b) return; const what = b.dataset.round;
    if (what === 'act') { b.disabled = true; (step.act || (() => step.hit.click()))(); setTimeout(() => b.disabled = false, 900); }
    if (what === 'stop') { stop(); WHERE.href = '/'; }
    if (what === 'again') { b.disabled = true; try { await begin(R.type); } catch (x) { b.disabled = false; toast(x.message, true); } }
  });
  // After a press nothing changes in the bar until the server has answered
  addEventListener('click', () => { wait = true; setTimeout(news, 350); }); news(); stop.a = setInterval(draw, 250); stop.b = setInterval(news, 1200);
}
