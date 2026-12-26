'use strict';
// Mini me on the page: where it stands, how it gets there, and what it does when somebody gives it a task.
const Me = (() => {
  const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
  const root = document.documentElement, calm = root.classList.contains('calm'), box = $('#mini'), cv = $('canvas', box), hit = $('button', box), bubble = $('.bubble', box), told = $('#told');
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ease = x => (x = clamp(x)) * x * (3 - 2 * x), PI = Math.PI;
  let vox = null; try { vox = Vox(cv); } catch (e) { console.error(e); }
  if (!vox) { root.classList.add('flat'); box.hidden = true; const no = () => { }; return { flat: true, wear: no, hop: no, pause: no, away: no, order: no }; }

  const SPAN = 66, FOOT = 54;             // the picture is 66 cubes square, and the feet stand 54 cubes from its top
  const me = Mini.make(vox), C = Mini.C, dpr = () => Math.min(1.75, devicePixelRatio || 1);
  const books = [C.violet, C.hot, C.sky, C.pink].map(c => vox.build(Mini.clay((put, box) => { box(-7, 0, -5, 6, 0, 4, c); box(-6, 1, -5, 6, 1, 3, C.paper); box(-7, 2, -5, 6, 2, 4, c); box(-7, 1, -5, -7, 1, 4, c); })));
  let spots = [], goal = null, x = 0, y = -999, s = 6, base = 0, side = 0, clock = 0, since = 0, last = 0, mode = 'stay', trip = null, act = null, held = null, vx = 0, vy = 0, roll = 0, squash = 1, sv = 0, grow = 1, holo = 0, boom = calm ? 0 : 1, away = false, paused = false, dirty = true, pokes = 0, beat = 0, hush = 0, mouse = null, first = true, back = 0, pace = Pace(.03, .75, .55);
  const api = { land: null, left: null, get spot() { return goal; }, get state() { return { mode, act: act?.name, x, y, s, side, boom, thin: pace.size, holo, grow }; } };

  // ---------- Places ----------
  const measure = () => {
    spots = $$('.spot').filter(e => e.offsetWidth).map(el => { const r = el.getBoundingClientRect(); return { el, x: r.left + r.width / 2 + scrollX, y: r.bottom + scrollY, s: r.height / 36, h: r.height, do: el.dataset.do, say: el.dataset.say, top: !!el.closest('.top') }; });
    const same = goal && spots.find(p => p.el === goal.el); if (same) { goal = same; if (mode === 'stay') put(same.x, same.y, same.s); else if (mode === 'trip' && !trip.quick) trip.to = same; } dirty = true;
  };
  const put = (a, b, c) => {
    x = a; y = b; if (c) s = c; if (Math.abs(s * grow - base) > (mode === 'trip' ? base * .5 : .02) || !base) { base = s * grow; side = Math.min(1500, Math.round(SPAN * base * dpr() * pace.size)); cv.style.width = cv.style.height = SPAN * base + 'px'; }
    const q = s * grow; box.style.transform = `translate(${x}px,${y}px)`; cv.style.transform = `translate(${-SPAN / 2 * q}px,${-FOOT * q}px) scale(${q / base})`; hit.style.cssText = `left:${-9 * q}px;top:${-34 * q}px;width:${18 * q}px;height:${35 * q}px`;
  };
  const nearest = () => { const mid = scrollY + innerHeight * .5; let best = null, d = 1e9; for (const p of spots) { const q = Math.abs(p.y - p.h / 2 - mid) - (p.el === goal?.el ? 90 : 0); if (p.y - p.h < scrollY + innerHeight - 40 && p.y > scrollY + 40 && q < d) { d = q; best = p; } } return best; };
  const go = (p, quick) => {
    const seen = y > scrollY - 60 && y - 34 * s < scrollY + innerHeight + 60; if (!quick) goal = p; act = null; quiet();
    if (calm || (first && !quick)) { first = false; mode = 'stay'; since = clock; put(p.x, p.y, p.s); arrive(p); return; }
    const from = seen ? { x, y, s } : { x: p.x + (p.x > innerWidth / 2 ? -300 : 300), y: y < scrollY ? scrollY - 10 : scrollY + innerHeight + 36 * p.s, s: p.s };
    trip = { from, to: p, t: 0, T: quick || clamp(Math.hypot(p.x - from.x, p.y - from.y) / 1500, .5, 1.05), dir: p.x < from.x ? -1 : 1, quick }; mode = 'trip'; root.classList.add('gone'); api.left?.();
  };
  const arrive = p => { root.classList.toggle('gone', !p.top); squash = .74; sv = 0; api.land?.(p); if (p.say && !p.el?.dataset.told) { p.el.dataset.told = 1; setTimeout(() => goal?.el === p.el && mode === 'stay' && !act && y > scrollY && y - 34 * s < scrollY + innerHeight && talk(p.say), calm ? 0 : p.top ? 1100 : 260); } };

  // ---------- Words ----------
  let typing = 0;
  const quiet = () => { bubble.classList.remove('go'); clearInterval(typing); };
  const talk = (text, aloud) => {
    clearInterval(typing); bubble.textContent = text; bubble.style.cssText = 'width:max-content'; const room = document.documentElement.clientWidth, slim = innerWidth < 900, home = !slim && goal?.top, feet = slim && goal?.top, beside = slim && !feet && !goal?.el?.closest('.about'), head = goal?.do === 'lift' ? 46 : 37, arm = (goal?.do === 'lift' ? 13 : 9.5) * s, up = !feet && !beside && y - head * s - bubble.offsetHeight - 14 > scrollY + 6;
    if (!up || slim) bubble.style.maxWidth = (up ? 134 : feet ? Math.min(230, room - 10 - x - 11 * s) : beside ? Math.min(250, x - arm - 18) : home ? Math.min(190, room - 10 - x - 12.5 * s) : 190) + 'px'; const w = Math.ceil(bubble.getBoundingClientRect().width), low = up ? head * s + 16 : feet ? 2 * s : beside ? 8 * s : home ? Math.min(22 * s, y - scrollY - bubble.offsetHeight - 74) : 22 * s;   // on a phone the words stand where the page is empty: to the right of it at the top, else to the left
    const edge = room - (y - low - bubble.offsetHeight - scrollY < 72 ? 88 : 10); let left = up ? -26 : feet ? 11 * s : beside ? -(w + arm) : 12.5 * s; if (!up && !feet && !home && x + left + w > edge) left = -(w + 12.5 * s); left = clamp(x + left, 10, Math.max(10, edge - w)) - x;
    bubble.style.cssText = `width:${w}px;left:${left}px;bottom:${low}px;--tail:${clamp(-left - 5, 8, w - 24)}px`; bubble.classList.toggle('side', !up); bubble.classList.add('go'); if (aloud) told.textContent = 'Mini me: ' + text;
    hush = clock + 2.6 + text.length * .045; if (calm) return; let n = 0; bubble.textContent = ''; typing = setInterval(() => { bubble.textContent = text.slice(0, ++n); if (n >= text.length) clearInterval(typing); }, 24);
  };

  // ---------- Tasks. k runs from 0 to 1, o is added to the pose. ----------
  const burst = k => k < .1 ? 0 : k < .42 ? ease((k - .1) / .3) : k < .56 ? 1 : 1 - ease((k - .56) / .4);
  const tasks = {
    dance: { T: 5.1, go: 'dance', say: ['Nobody is watching. Right?', 'This is my cardio.'] }, code: { T: 5, go: 'code', say: ['It works on my machine.', 'Just one more bug.'] },
    flip: { T: 1.1, go: 'tuck', say: ['Easy.', 'My knees are cubes.'], fx: (k, o) => { o.y = Math.sin(k * PI) * 15; o.pitch = -ease((k - .12) / .76) * PI * 2; } },
    study: { T: 6.4, go: 'study', say: ['74 chapters. One of me.'], pile: 8 }, explode: { T: 2.3, go: 'stand', say: ['Be right back.', 'Boom.'], fx: k => { boom = burst(k); } },
    moonwalk: { T: 4, go: 'back', say: ['Watch the feet.'], fx: (k, o) => { o.yaw = k < .5 ? 1.45 : -1.45; o.x = (k < .5 ? -1 : 1) * 0 - Math.sin(k * PI) * 13; } }, sleep: { T: 6, go: 'sleep', say: ['Five more minutes.'] }, selfie: { T: 4, go: 'selfie', say: ['Good side only.'] },
    hologram: { T: 7, go: 'show', say: ['I am made of light now.'], fx: k => { holo = k < .94 ? 1 : 0; } }, big: { T: 5, go: 'cheer', say: ['Who is mini now?'], fx: k => { grow = 1 + .6 * Math.min(1, k * 8, (1 - k) * 8); } }, tiny: { T: 5, go: 'wave', say: ['Rude, but cute.'], fx: k => { grow = 1 - .6 * Math.min(1, k * 8, (1 - k) * 8); } },
    wave: { T: 3, go: 'wave', say: ['Namaste!', 'Hello, human.'] }, read: { T: 5, go: 'read', say: ['Page one. Again.'] }, paint: { T: 4, go: 'paint', say: ['It is modern art.'] }, trophy: { T: 4, go: 'lift', say: ['For attendance.'] }, cheer: { T: 2, go: 'cheer', say: ['Yes!'] }, sit: { T: 5, go: 'sit', say: ['Ah. A break.'] }, think: { T: 3, go: 'think', say: ['Hmm.'] }
  };
  const run = (name, say, aloud) => {
    const t = tasks[name]; if (away) return; if (mode === 'trip') { mode = 'stay'; since = clock; put(goal.x, goal.y, goal.s); arrive(goal); } if (mode !== 'stay') return;
    grow = 1; holo = 0; boom = 0; act = { ...t, name, t: 0 }; since = clock; dirty = true; talk(say || t.say[Math.random() * t.say.length | 0], aloud);
  };
  const WORDS = [[/danc|na+ch|party|groove|bhangra/, 'dance'], [/flip|jump|kood|somersault/, 'flip'], [/explo|boom|blast|bomb|burst/, 'explode'], [/moon|walk/, 'moonwalk'], [/sleep|nap\b|so ja|sona|night/, 'sleep'], [/selfie|photo|pic/, 'selfie'], [/holo|ghost|rainbow|glow|shin/, 'hologram'], [/big|grow|giant|bada/, 'big'], [/small|tiny|shrink|chota|mini/, 'tiny'], [/stud|padh|jee\b|homework|revis|exam/, 'study'], [/cod|work|build|program|laptop|website/, 'code'], [/\bhi\b|hello|hey|wave|namaste/, 'wave'], [/read|book/, 'read'], [/paint|colou?r/, 'paint'], [/trophy|celebrat/, 'trophy'], [/sit|chill|relax/, 'sit'], [/think/, 'think']];
  const DOORS = [[/forge.*(2|two)|ember/, 'ember', 'FORGE OS 2.0'], [/wapsi/, 'wapsi', 'Wapsi'], [/forge/, 'forge', 'FORGE OS'], [/planner/, 'planner', 'Planner OS'], [/rank/, 'rank', 'Rank Compass'], [/mistake/, 'mistake', 'Mistake Log'], [/heat/, 'heat', 'Heat Risk India'], [/autosub|caption|subtitle/, 'autosub', 'autosub']];
  const ROOMS = [[/github/, 'github'], [/skill|keyboard/, 'skills'], [/about|who/, 'about'], [/achiev|\bwins?\b|certificate|intern|hackathon|goal/, 'wins'], [/game|play|\brun\b|\bbugs?\b|hunt|draw|shirt/, 'play'], [/mail|contact|hire|message/, 'contact'], [/\bapps?\b|project/, 'apps']];
  const ideas = ['moonwalk', 'hologram', 'open Wapsi', 'sleep', 'play the game', 'get big']; let idea = 0;
  const order = text => {
    const t = text.toLowerCase().trim(); if (!t) return; const door = DOORS.find(d => d[0].test(t) && $(`.dock [data-app=${d[1]}]`)), room = ROOMS.find(r => r[0].test(t)), word = WORDS.find(w => w[0].test(t));
    if (door) { run('cheer', `Opening ${door[2]}.`, true); setTimeout(() => $(`.dock [data-app=${door[1]}]`).click(), calm ? 0 : 700); } else if (word) run(word[1], '', true); else if (room) { run('point' in tasks ? 'point' : 'cheer', 'Follow me.', true); setTimeout(() => { location.hash = ''; location.hash = room[1]; }, calm ? 0 : 500); } else run('think', `I can't do that yet. Try "${ideas[idea++ % ideas.length]}".`, true);
  };

  // ---------- Hands ----------
  const point = e => ({ x: e.pageX, y: e.pageY });
  hit.addEventListener('pointerdown', e => { if (e.button || calm || paused) return; held = { id: e.pointerId, x: e.pageX, y: e.pageY, to: point(e), touch: e.pointerType !== 'mouse', on: false }; hit.setPointerCapture(e.pointerId); });
  hit.addEventListener('pointermove', e => { if (!held || e.pointerId !== held.id) return; held.to = point(e); if (!held.on && Math.hypot(e.pageX - held.x, e.pageY - held.y) > 7) { held.on = true; mode = 'held'; act = null; grow = 1; holo = 0; boom = 0; vx = vy = 0; quiet(); root.classList.add('gone', 'front'); api.left?.(); } });
  const drop = e => { if (!held || e.pointerId !== held.id) return; if (held.on) { hit.dataset.dragged = 1; mode = 'fly'; roll = 0; vx = clamp(vx, -2600, 2600); vy = clamp(vy, -2600, 2200); } held = null; };
  hit.addEventListener('pointerup', drop); hit.addEventListener('pointercancel', drop); hit.addEventListener('lostpointercapture', drop);
  hit.addEventListener('click', () => { if (hit.dataset.dragged) { delete hit.dataset.dragged; return; } if (mode !== 'stay' || act?.name === 'explode') return; [['wave', 'Hey.'], ['cheer', 'That tickles.'], ['think', 'Once more and I explode.'], ['explode', 'Told you.'], ['hologram', 'New. Improved. Shiny.'], ['flip', 'Now throw me.']][pokes++ % 6].forEach((v, i, a) => i || run(v, a[1], true)); });
  addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });

  // ---------- Every frame ----------
  const step = dt => {
    const o = {}, t = clock - since; let name = goal?.do || 'stand';
    if (mode === 'trip') {
      trip.t += dt; const k = clamp(trip.t / trip.T), e = ease(k), { from: a, to: b } = trip; put(mix(a.x, b.x, e), mix(a.y, b.y, e) - Math.sin(k * PI) * (trip.quick ? 70 : 34 + Math.abs(b.x - a.x) * .07), mix(a.s, b.s, e));
      name = trip.quick ? 'cheer' : 'ride'; if (!trip.quick) { o.yaw = trip.dir * 1.1 * Math.sin(Math.min(1, (1 - k) * 4) * PI / 2); o.roll = -trip.dir * .14 * Math.sin(k * PI); }
      if (k === 1) { mode = 'stay'; since = clock; back = trip.quick ? clock + 3 : 0; squash = .74; sv = 0; put(b.x, b.y, b.s); trip.quick ? trip.done?.() : arrive(b); }
    } else if (mode === 'held') {
      const tx = held.to.x, ty = held.to.y + 25 * s, f = 1 - Math.exp(-dt * 20), ox = x, oy = y; put(mix(x, tx, f), mix(y, ty, f)); vx = mix(vx, (x - ox) / dt, .3); vy = mix(vy, (y - oy) / dt, .3); name = 'dangle'; o.roll = clamp(vx * .00045, -.7, .7);
    } else if (mode === 'fly') {
      const L = 10 * s, R = document.documentElement.clientWidth - L, B = scrollY + innerHeight - 92, T = scrollY + 30 * s; vy += 2700 * dt; let nx = x + vx * dt, ny = y + vy * dt, hard = 0; name = 'tuck'; roll += vx * dt / (11 * s); o.roll = roll;
      if (nx < L || nx > R) { nx = clamp(nx, L, R); hard = Math.abs(vx); vx *= -.6; } if (ny < T && vy < 0) { ny = T; hard = Math.max(hard, -vy); vy *= -.5; } if (ny > B) { ny = B; hard = Math.max(hard, vy); vy *= -.5; vx *= .74; squash = clamp(1 - hard / 5000, .6, 1); sv = 0; }
      put(nx, ny); if (hard > 1250) { mode = 'stay'; root.classList.remove('front'); vx = vy = 0; act = { ...tasks.explode, name: 'explode', t: .16, then: 1 }; since = clock; talk('Rude. Do it again.', true); } else if (ny === B && Math.hypot(vx, vy) < 190) { mode = 'stay'; root.classList.remove('front'); since = clock; act = { T: 1.7, go: 'dizzy', name: 'dizzy', t: 0, then: 1 }; talk('Rude. Do it again.', true); }
    }
    if (mode === 'stay' && act) {
      act.t += dt; const k = clamp(act.t / act.T); name = act.go; act.fx?.(k, o); if (act.name === 'big' || act.name === 'tiny') put(x, y);
      if (k === 1) { const then = act.then; act = null; grow = 1; holo = 0; boom = 0; since = clock; put(x, y); if (then && goal) go(goal); }
    } else if (mode === 'stay' && back && clock > back) { back = 0; if (goal) go(goal); }
    if (first) return; if (boom > 0 && !act && mode === 'stay') boom = Math.max(0, boom - dt / .8);   // it builds itself when the page opens
    sv += ((1 - squash) * 420 - sv * 17) * dt; squash += sv * dt; o.sq = squash; const p = me.step(name, calm ? 1 : t, calm ? 9 : dt, o); if (o.pitch || mode === 'fly') { p.pitch = o.pitch || 0; p.roll = o.roll || 0; } else if (Math.abs(p.pitch) > 3) p.pitch = 0;
  };
  const paint = () => {
    if (y + 12 * s < scrollY || y - 52 * s * grow > scrollY + innerHeight) return; const p = me.pose; let hy = 0, hx = 0;
    if (p.look && mouse && !calm) { const q = s * 60; hy = clamp((mouse.x - (x - scrollX)) / q, -1, 1) * .62; hx = clamp((mouse.y - (y - scrollY - 24 * s)) / q, -1, 1) * .36; } p.hy += hy; p.hx += hx;
    vox.begin(side, side, 1); const u = side / SPAN, q = Math.max(1.5, 3.2 * side / (SPAN * s * grow)), all = () => { me.draw(); if (act?.pile) pile(); };
    vox.scene(M.screen(side / 2, FOOT * u, u, side, side), { boom: [boom, 34, 16], holo, time: clock }); if (boom < .02) vox.edge(all, q, side, side); all(); p.hy -= hy; p.hx -= hx;
  };
  // Books land on its head, one after the other, and slide off at the end
  const pile = () => { const t = act.t, end = clamp((t - act.T + .7) / .6); for (let i = 0; i < act.pile; i++) { const k = clamp((t - .5 - i * .5) / .34); if (!k) break; const h = 28.6 + i * 3.1 + (1 - k * k) * 26 - end * end * 40; vox.draw(books[i % 4], M.all(M.move(Math.sin(i * 2.3) * 1.6 + end * (i % 2 ? 22 : -22), h, 1.5 + Math.cos(i) * .8), M.ry(Math.sin(i * 1.7) * .3), M.rz(end * (i % 2 ? -1.4 : 1.4)))); } };
  const frame = now => {
    requestAnimationFrame(frame); const real = (now - last) / 1000, dt = clamp(real, .001, .05); last = now; if (document.hidden || away || vox.lost()) return;
    if (!(beat++ % 5) && mode !== 'held' && mode !== 'fly' && !act?.then) { const p = nearest(); if (p && p.el !== goal?.el) go(p); }
    if (bubble.classList.contains('go') && clock > hush) quiet(); if (calm || paused) { if (calm) clock += dt; if (dirty || act) { step(calm ? dt : 0); paint(); dirty = false; if (act) dirty = true; } return; }
    clock += dt; step(dt); paint(); if (clock > 5 && pace.took(real)) { base = 0; put(x, y); }
  };
  cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { vox.restore(); dirty = true; });
  measure(); new ResizeObserver(measure).observe(document.body); addEventListener('load', measure); document.fonts?.ready.then(measure); requestAnimationFrame(frame);

  return Object.assign(api, {
    flat: false, order, measure, tasks, wear: (cells, colors) => { me.wear(cells, colors); dirty = true; },
    // Jumps onto something, for example a key, and goes home a little later
    hop: (el, done) => { if (away || calm || paused || mode === 'held' || mode === 'fly') return done?.(); const r = el.getBoundingClientRect(); go({ x: r.left + r.width / 2 + scrollX, y: r.top + scrollY + Math.min(18, r.height * .3), s }, .3); trip.done = done; },
    away: v => { if (away === v) return; away = v; box.style.visibility = v ? 'hidden' : ''; quiet(); if (!v) { first = false; y = scrollY - 999; goal = null; mode = 'stay'; act = null; } }, pause: v => { paused = v; dirty = true; }
  });
})();
