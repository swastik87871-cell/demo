'use strict';
// The page: LED boards, my ID card, the keyboard, the drawing pad, the crowd and the dock. Mini me has its own file, mini.js.
(() => {
  const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
  const root = document.documentElement, calm = root.classList.contains('calm'), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, soft = x => (x = clamp(x)) * x * (3 - 2 * x);
  const LOUD = ['#FF5000', '#C9FF2E', '#5B2BFF', '#FF8AD1', '#2FD9FF', '#FFC21C']; let paused = false, clock = 0;
  const seen = (e, f, margin = '0px') => { const s = { on: false }; new IntersectionObserver(l => { s.on = l.at(-1).isIntersecting; if (s.on) f?.(); }, { rootMargin: margin }).observe(e); return s; };

  // ---------- The dock knows where you are ----------
  const dock = $('#dock'), rooms = $$('.dock a[href^="#"]').map(a => ({ a, e: $(a.getAttribute('href')) })); let here = null;
  const where = () => { let now = null; for (const r of rooms) if (r.e.getBoundingClientRect().top < innerHeight * .5) now = r; if (now === here) return; here?.a.removeAttribute('aria-current'); here = now; now?.a.setAttribute('aria-current', 'true'); if (now && dock.scrollWidth > dock.clientWidth) dock.scrollTo({ left: now.a.offsetLeft - dock.clientWidth / 2 + 30, behavior: calm ? 'auto' : 'smooth' }); };
  addEventListener('scroll', where, { passive: true }); where();

  // ---------- Opening an app: squares in its colour cover the page first ----------
  const wipe = (x, y, color, then) => {
    const n = Math.ceil(innerWidth / 92), m = Math.ceil(innerHeight / 92), w = document.createElement('div'); w.className = 'wipe'; w.style.cssText = `--c:${color};grid-template:repeat(${m},1fr)/repeat(${n},1fr)`;
    for (let i = 0; i < n * m; i++) { const e = document.createElement('i'); e.style.setProperty('--d', Math.hypot(i % n + .5 - x / innerWidth * n, (i / n | 0) + .5 - y / innerHeight * m) * 16 + 'ms'); w.append(e); } document.body.append(w); setTimeout(then, 430);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-app][href]'); if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || calm || top !== self) return;
    e.preventDefault(); const r = a.getBoundingClientRect(); wipe(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2, getComputedStyle(a).getPropertyValue('--c') || '#C9FF2E', () => { location.href = a.href; });
  });
  addEventListener('pageshow', e => { if (e.persisted) $$('.wipe').forEach(w => w.remove()); });

  // ---------- Small squares jump off everything you press ----------
  if (!calm) addEventListener('pointerdown', e => { if (e.target.closest('#pad,.cabinet')) return; for (let i = 0; i < 9; i++) { const b = document.createElement('i'), s = 6 + Math.random() * 9 | 0, a = Math.random() * 6.3, d = 34 + Math.random() * 60; b.className = 'bit'; b.style.cssText = `left:${e.pageX - s / 2}px;top:${e.pageY - s / 2}px;width:${s}px;height:${s}px;background:${LOUD[i % 6]}`; document.body.append(b); b.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 34}px) scale(.2)`, opacity: 1 }], { duration: 460 + Math.random() * 240, easing: 'cubic-bezier(.1,.8,.4,1)' }).onfinish = () => b.remove(); } }, { passive: true });

  // ---------- Top: letters that hop, squares under the cursor, my ID card ----------
  const letters = $$('.name b'), hop = (b, wait = 0, high = 15) => calm || b.animate([{ transform: 'none' }, { transform: `translateY(-${high}%) scaleY(1.06)`, offset: .35 }, { transform: 'scaleY(.88)', offset: .68 }, { transform: 'none' }], { duration: 520, delay: wait, easing: 'ease-out' });
  letters.forEach(b => b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !paused) hop(b); }));
  if (!Me.flat) Me.land = p => { if (p.top) letters.forEach((b, i) => i === 5 || hop(b, 40 + Math.abs(i - 5) * 45, 9)); };

  const trail = $('#trail'), tg = trail.getContext('2d'), CELL = 34, hero = seen($('#top')); let cols = 1, lines = 1, life, tint, alive = 0;
  const layTrail = () => { const r = $('#top').getBoundingClientRect(); cols = Math.ceil(r.width / CELL); lines = Math.ceil(r.height / CELL); trail.width = cols; trail.height = lines; trail.style.width = cols * CELL + 'px'; trail.style.height = lines * CELL + 'px'; trail.style.imageRendering = 'pixelated'; life = new Float32Array(cols * lines); tint = new Uint8Array(cols * lines); };
  const RGB = LOUD.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))); let lastCell = null;
  $('#top').addEventListener('pointermove', e => { if (calm || paused || e.pointerType !== 'mouse') return; const r = trail.getBoundingClientRect(), a = { x: (e.clientX - r.left) / CELL, y: (e.clientY - r.top) / CELL }, b = lastCell || a, n = Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) * 2) || 1; for (let k = 0; k <= n; k++) { const i = (mix(b.y, a.y, k / n) | 0) * cols + (mix(b.x, a.x, k / n) | 0); if (i >= 0 && i < life.length) { if (life[i] < .3) tint[i] = Math.random() * 6; life[i] = 1; } } lastCell = a; alive = 1; });
  $('#top').addEventListener('pointerleave', () => { lastCell = null; });
  const drawTrail = dt => { if (!alive) return; alive = 0; const d = tg.createImageData(cols, lines); for (let i = 0; i < life.length; i++) if (life[i] > 0) { life[i] -= dt * 1.5; alive = 1; const c = RGB[tint[i]], j = i * 4; d.data[j] = c[0]; d.data[j + 1] = c[1]; d.data[j + 2] = c[2]; d.data[j + 3] = Math.ceil(clamp(life[i]) * 4) / 4 * 255; } tg.putImageData(d, 0, 0); };

  const tag = $('#tag'), card = $('#card'); let a = calm ? 0 : -.55, va = 0, grab = null, turn = 0, flip = 0, vf = 0, wind = 0, lastY = scrollY, lastA = null;
  tag.addEventListener('pointerdown', e => { if (e.button || calm) return; const r = tag.getBoundingClientRect(); grab = { id: e.pointerId, x: innerWidth < 900 ? r.right - tag.offsetWidth / 2 : r.left + r.width / 2, sx: e.clientX, sy: e.clientY, now: e, on: false }; });
  addEventListener('pointermove', e => { if (!grab || e.pointerId !== grab.id) return; grab.now = e; if (Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) > 6) grab.on = true; }, { passive: true });
  const letGo = e => { if (grab && e.pointerId === grab.id) { if (grab.on) { card.dataset.dragged = 1; setTimeout(() => delete card.dataset.dragged, 60); } grab = null; } }; addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
  const face = deg => { card.style.setProperty('--flip', deg.toFixed(2) + 'deg'); card.classList.toggle('turned', Math.cos(deg * Math.PI / 180) < 0); };   // Safari shows both sides of a 3D button at once, so only one side is ever there
  card.addEventListener('click', () => { if (card.dataset.dragged) return; turn += 180; if (calm) face(turn); else va += .9; });
  const swing = dt => {
    wind = (scrollY - lastY) * .012; lastY = scrollY;
    if (grab?.on) { const to = clamp(-Math.atan2(grab.now.clientX - grab.x, Math.max(60, grab.now.clientY + scrollY)), -1.15, 1.15), was = a; a += (to - a) * (1 - Math.exp(-dt * 18)); va = mix(va, (a - was) / dt, .4); } else { va += (-Math.sin(a) * 30 - va * 1.25 + wind * 9 + Math.sin(clock * 1.1) * .16) * dt; a += va * dt; }
    vf += ((turn - flip) * 90 - vf * 13) * dt; flip += vf * dt; const key = a.toFixed(4) + flip.toFixed(1); if (key === lastA) return; lastA = key;
    tag.style.setProperty('--a', a.toFixed(4) + 'rad'); face(flip); card.style.setProperty('--shine', (50 + a * 110 + (flip % 360) * .35).toFixed(1));
  };

  // ---------- Tasks for mini me ----------
  const tasks = $('#tasks'), order = $('#order');
  tasks.addEventListener('submit', e => { e.preventDefault(); if (!order.value.trim()) return order.focus(); Me.order(order.value); order.value = ''; });
  $$('.chips button').forEach(b => b.addEventListener('click', () => Me.order(b.dataset.task)));

  // ---------- LED boards ----------
  const LOOPS = {
    wapsi: [9.4, [[0, { step: 0 }], [1.6, { step: 1 }], [4.6, { step: 2 }], [7, { step: 3 }]]], forge: [9, [[0, { order: 'add task|optics today', icon: 'add' }], [4.6, { order: 'good night', icon: 'night' }]]], ember: [8, []],
    planner: [8.4, [[0, { exam: 'JEE' }], [2.8, { exam: 'NEET' }], [5.6, { exam: 'CA Foundation' }]]], mistake: [8, [[0, { from: 0, at: 0 }], [.9, { from: 0, at: 1 }], [2, { from: 1, at: 2 }], [3.1, { from: 2, at: 3 }], [4.2, { from: 3, at: 4 }], [5.3, { from: 4, at: 5 }]]],
    autosub: [7, [[0, { done: 0 }], [2.2, { done: 1 }]]], rank: [8, u => ({ rank: Math.round(mix(7000, 900, soft(u / 6)) / 50) * 50 })], heat: [8, u => ({ hour: Math.round(mix(5, 21, clamp(u / 7))) })]
  };
  const REST = { wapsi: { step: 3 }, forge: { order: 'good night', icon: 'night' }, ember: {}, planner: { exam: 'JEE' }, rank: { rank: 2400 }, heat: { hour: 14 }, mistake: { from: 4, at: 5 }, autosub: { done: 1 } };
  const boards = $$('[data-board]').map((cv, i) => {
    const name = cv.dataset.board, link = cv.closest('a'), b = new Boards.Board(cv, name, REST[name], getComputedStyle(link).getPropertyValue('--c').trim()), on = seen(link, null, '40px'); let u = -.2 - i * .5, step = 0, over = false; const [T, script] = LOOPS[name];
    for (const t of ['pointerenter', 'focus']) link.addEventListener(t, e => { if (e.pointerType !== 'touch') { over = true; b.open = 1; } }); for (const t of ['pointerleave', 'blur']) link.addEventListener(t, () => { over = false; b.open = 0; });
    return { b, name, size: () => b.size(link.clientWidth, Math.min(2, devicePixelRatio || 1)), frame(dt) {
      if (!on.on) return; if (!calm) { u += dt; if (typeof script === 'function') { if (u > 0 && u < T) b.move(script(u)); } else while (step < script.length && script[step][0] <= u) b.set(script[step++][1]); if (!over) b.open = u > T ? 1 : 0; if (u > T + 3.4) { u = 0; step = 0; } } b.draw(clock, dt, calm);
    } };
  });
  const grid = $('#grid'), sizeBoards = () => boards.forEach(b => b.size()); if (grid) { new ResizeObserver(sizeBoards).observe(grid); sizeBoards(); seen(grid, () => boards.forEach(o => { if (o.asked) return; o.asked = 1; const i = new Image(); i.onload = () => o.b.photo(i); i.src = `rooms/${o.name}.webp`; }), '900px'); }

  // ---------- The keyboard ----------
  const keys = $$('.keys button'), proof = $('#proof'), NAMES = Object.fromEntries($$('#grid [data-app]').map(a => [a.dataset.app, $('h3', a).textContent])), skills = seen($('#skills')); let lit = null;
  const tell = b => {
    lit?.classList.remove('on'); lit = b; b.classList.add('on'); const list = b.dataset.in?.split(' ').map(i => NAMES[i]), name = document.createElement('b'); name.textContent = b.textContent;
    proof.replaceChildren(name, !list ? ': ' + b.dataset.note : list.length === 7 ? ' is in all seven projects.' : ` is in ${list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' : ''}${list.at(-1)}.`);
    if (!calm) b.dataset.in?.split(' ').forEach((n, i) => $(`.dock [data-app=${n}] svg`)?.animate([{ transform: 'none' }, { transform: 'translateY(-12px)' }, { transform: 'none' }], { duration: 380, delay: i * 45, easing: 'ease-out' }));
  };
  const press = b => { tell(b); Me.hop(b, () => { b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 130); }); };
  keys.forEach(b => { b.addEventListener('click', () => press(b)); b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && tell(b)); });
  addEventListener('keydown', e => { if (!skills.on || e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1 || e.key === ' ' || e.target.closest('input,textarea,canvas')) return; const l = keys.filter(b => b.textContent.toLowerCase().startsWith(e.key.toLowerCase())); if (l.length) press(l[(l.indexOf(lit) + 1) % l.length]); });

  // ---------- The two mirror photos: the flash goes off when you get there, and when you press one ----------
  for (const photo of $$('.mirror, .real')) {
    const flash = $('.flash', photo), shoot = () => { if (calm) return; flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); }; let shot = false;
    photo.addEventListener('click', shoot); seen(photo, () => { if (!shot) { shot = true; setTimeout(shoot, 350); } }, '-35% 0px');
  }

  // ---------- Copying ----------
  const copy = async text => {
    try { await navigator.clipboard.writeText(text); return true; } catch { }
    const t = Object.assign(document.createElement('textarea'), { value: text, readOnly: true }); t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { } t.remove(); return ok;
  };
  $('#copy').addEventListener('click', async () => { $('#copied').textContent = await copy($('#address').textContent.trim()) ? 'Copied. Paste it in an email.' : 'Press and hold the address above, then choose Copy.'; $('#copy').focus({ preventScroll: true }); });

  // ---------- Drawing a shirt: 16 by 16 squares, 7 colours ----------
  const N = 16, INKS = [['Eraser', '#FFFFFF'], ['Black', '#0B0B0B'], ['Orange', '#FF5000'], ['Lime', '#C9FF2E'], ['Violet', '#5B2BFF'], ['Pink', '#FF8AD1'], ['Sky', '#2FD9FF'], ['Yellow', '#FFC21C']], NUM = INKS.map(c => parseInt(c[1].slice(1), 16));
  const pad = $('#pad'), pg = pad.getContext('2d'), drawn = $('#drawn'), twin = $('#twin'); let cells = new Uint8Array(N * N), past = [], at = null, ink = 1, cursor = { x: 7, y: 7 }, typing = false;
  const paintPad = () => { const c = 20; pg.fillStyle = '#fff'; pg.fillRect(0, 0, 320, 320); for (let i = 0; i < 256; i++) { const x = i % N * c, y = (i >> 4) * c; if (cells[i]) { pg.fillStyle = INKS[cells[i]][1]; pg.fillRect(x, y, c, c); } else { pg.fillStyle = '#c9c5bd'; pg.fillRect(x + 9, y + 9, 2, 2); } } if (typing && document.activeElement === pad) { pg.strokeStyle = '#0B0B0B'; pg.lineWidth = 3; pg.strokeRect(cursor.x * c + 1.5, cursor.y * c + 1.5, c - 3, c - 3); } };
  // 4 bits for each square, in a form that fits in a link
  const code = () => { let s = ''; for (let i = 0; i < 256; i += 2) s += String.fromCharCode(cells[i] << 4 | cells[i + 1]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''); };
  const read = t => { if (!/^[\w-]{171}$/.test(t || '')) return null; const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(256); for (let i = 0; i < 128; i++) { o[i * 2] = s.charCodeAt(i) >> 4; o[i * 2 + 1] = s.charCodeAt(i) & 15; } return o.every(v => v < 8) ? o : null; };
  const wear = () => Me.wear([...cells], NUM), changed = () => { paintPad(); wear(); try { localStorage.shirt = code(); } catch { } }, keep = () => { past.push(cells.slice()); if (past.length > 60) past.shift(); };
  const spot = e => { const r = pad.getBoundingClientRect(); return { x: clamp(Math.floor((e.clientX - r.left) / r.width * N), 0, N - 1), y: clamp(Math.floor((e.clientY - r.top) / r.height * N), 0, N - 1) }; };
  const stroke = (p, q) => { const n = Math.max(1, Math.abs(q.x - p.x), Math.abs(q.y - p.y)); for (let i = 0; i <= n; i++) { const x = Math.round(mix(p.x, q.x, i / n)), y = Math.round(mix(p.y, q.y, i / n)); cells[y * N + x] = ink; if (twin.getAttribute('aria-pressed') === 'true') cells[y * N + N - 1 - x] = ink; } changed(); };
  INKS.forEach(([name, c], i) => { const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', c); b.setAttribute('aria-label', name); b.setAttribute('aria-pressed', i === 1); b.addEventListener('click', () => { ink = i; $$('#inks button').forEach((o, j) => o.setAttribute('aria-pressed', i === j)); }); $('#inks').append(b); });
  pad.addEventListener('pointerdown', e => { if (e.button) return; typing = false; pad.setPointerCapture(e.pointerId); keep(); at = spot(e); stroke(at, at); }); pad.addEventListener('pointermove', e => { if (!at) return; const n = spot(e); if (n.x !== at.x || n.y !== at.y) { stroke(at, n); at = n; } }); for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => at = null);
  pad.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d && e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); typing = true; if (d) { cursor = { x: clamp(cursor.x + d[0], 0, N - 1), y: clamp(cursor.y + d[1], 0, N - 1) }; paintPad(); } else { keep(); stroke(cursor, cursor); drawn.textContent = 'Square filled.'; } });
  pad.addEventListener('focus', () => { typing = pad.matches(':focus-visible'); paintPad(); }); pad.addEventListener('blur', paintPad);
  twin.addEventListener('click', () => twin.setAttribute('aria-pressed', twin.getAttribute('aria-pressed') !== 'true')); $('#undo').addEventListener('click', () => { if (past.length) { cells = past.pop(); changed(); } }); $('#clear').addEventListener('click', () => { if (cells.some(Boolean)) { keep(); cells = new Uint8Array(256); changed(); } });
  $('#link').addEventListener('click', async () => { const link = (location.hostname.endsWith('.github.io') || location.hostname === '127.0.0.1' ? new URL('doodle.html', location.href).href : 'https://swastik87871-cell.github.io/demo/doodle.html') + '#' + code(); drawn.textContent = !cells.some(Boolean) ? 'Draw something first.' : await copy(link) ? 'Link copied. Send it to a friend, or to me.' : 'Your browser blocked copying.'; });
  try { cells = read(localStorage.shirt) || cells; } catch { } paintPad(); if (cells.some(Boolean)) wear();

  // ---------- The game loads when you get close ----------
  let game = null; const cabinet = $('#cabinet'), run = $('#run');
  const load = () => game ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'game.js'; s.onload = () => { try { ok(window.game = BugHunt({ box: cabinet, calm, shirt: () => cells.some(Boolean) && [[...cells], NUM] })); } catch (e) { no(e); } }; s.onerror = no; document.head.append(s); }).catch(e => { console.error(e); game = null; $('#tally').textContent = "The game didn't load. Press Play to try again."; });
  if (Me.flat) { $('#over').textContent = "The game can't start here."; $('#tally').textContent = 'It needs WebGL, and this browser has it turned off.'; run.hidden = true; } else { seen(cabinet, load, '700px'); run.addEventListener('click', () => load().then(g => g?.start())); }

  // ---------- The crowd at the end ----------
  const end = $('#end'), real = $('.real', end), last = seen(end); let people = 0;
  const walk = () => { if (!last.on || typeof Crowd === 'undefined') return; const W = end.clientWidth, H = end.clientHeight - 74, k = 1 / Math.max(2, Math.round(H / 260)), n = people++ & 1, c = Crowd(n, W, H, H + 74, clock, k); if (!c.isConnected) n ? real.after(c) : real.before(c); };
  if (calm) seen(end, () => { last.on = true; walk(); walk(); });   // this can run before the other watcher

  // ---------- Things that arrive ----------
  if (!calm) { const see = new IntersectionObserver(l => l.forEach(e => { if (!e.isIntersecting) return; see.unobserve(e.target); e.target.classList.add('in'); setTimeout(() => e.target.classList.remove('rise', 'in'), 1300); }), { rootMargin: '0px 0px -8% 0px' }); $$('section>header>div:not(.spot), #grid li, .glass, .news, .keys ul, .told>*, .slot, .sub, .quests li, .maker, .cabinet, .contact>div:not(.spot)').forEach(e => { e.classList.add('rise'); e.style.setProperty('--i', Math.min(5, [...e.parentNode.children].indexOf(e))); see.observe(e); }); }

  // ---------- One loop, and a button that stops everything ----------
  let then = 0, beat = 0; const frame = now => { requestAnimationFrame(frame); const dt = clamp((now - then) / 1000, .001, .05); then = now; if (document.hidden || cabinet.matches('.playing')) return; beat++; if (!paused && !calm) { clock += dt; if (hero.on) { swing(dt); drawTrail(dt); } if (beat % 3 === 0) walk(); } if (!paused) boards.forEach((b, i) => { if ((i + beat) % 2 === 0) b.frame(dt * 2); }); };
  requestAnimationFrame(frame); layTrail(); addEventListener('resize', layTrail);
  $$('img[loading]').forEach(i => i.loading = 'eager');   // the first screen is done: fetch the pictures further down now, so that a jump finds them
  const pause = $('#pause'), name = t => { pause.title = t; pause.setAttribute('aria-label', t); };
  if (calm) { pause.setAttribute('aria-pressed', true); name('Play the motion'); }
  pause.addEventListener('click', () => { if (calm) { try { localStorage.motion = 'on'; } catch { } location.reload(); return; } paused = !paused; pause.setAttribute('aria-pressed', paused); name(paused ? 'Play the motion' : 'Pause the motion'); root.classList.toggle('paused', paused); Me.pause(paused); game?.then(g => g?.pause(paused)); });
})();
