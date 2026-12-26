'use strict';
// Bug hunt, the game. Bugs come from all sides: you do the running, my seven apps do the shooting.
// It is built from the same cubes as mini me. x runs to the right of the picture, z runs towards you.
const BugHunt = ({ box, calm, shirt }) => {
  const $ = id => document.getElementById(id), cv = $('game'), vox = Vox(cv), pace = Pace(.0195, .85, .44); if (!vox) throw new Error('This browser has no WebGL.');
  const { clay, C, rnd } = Mini, { all, move, rx, size } = M, { PI, sin, cos, hypot, min, max, random, atan2, floor } = Math, me = Mini.make(vox);
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k, pick = list => list[random() * list.length | 0], rgb = c => [c >> 16 & 255, c >> 8 & 255, c & 255].map(v => v / 255);

  // ---------- Models ----------
  // Letters of 3 by 5 squares, one digit for each row
  const FONT = { A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', S: '34216', T: '72222', U: '55557', W: '55775', Y: '55222', 0: '75557', 2: '71747', 4: '55711', 8: '75757' };
  const write = (put, text, x, y, z, c, flat) => [...text].forEach((l, i) => [...FONT[l]].forEach((r, j) => { for (let k = 0; k < 3; k++) if (r >> 2 - k & 1) flat ? put(x + i * 4 + k, y, z + j, c) : put(x + i * 4 + k, y + 4 - j, z, c); }));
  const model = f => vox.build(clay(f)), steps = f => [1, -1].map(s => model((put, box) => f(put, box, s)));   // two pictures, one for each step of the legs
  const dome = (put, w, l, h, color) => { for (let a = -w; a <= w; a++) for (let c = -l; c <= l; c++) for (let b = 1; b <= h; b++) if ((a / (w + .5)) ** 2 + (c / (l + .5)) ** 2 + ((b - 1) / (h + .1)) ** 2 < 1) put(a, b, c, color(a, b, c)); };
  const legs = (put, w, step, rows, c) => { for (const s of [-1, 1]) for (const i of rows) { const z = i * 3 + step * s * (i & 1 ? 1 : -1); put((w + 1) * s, 1, z, c); put((w + 2) * s, 0, z, c); } };
  const bug = (w, l, h, shell, horns) => steps((put, box, step) => {
    dome(put, w, l, h, (a, b, c) => c > l - 3 || !a || rnd(Math.abs(a) >> 1, c + l >> 1, w) > .76 ? C.ink : shell); legs(put, w, step, [-1, 0, 1], C.ink);
    for (const s of [-1, 1]) { put(s * (w >> 1), h - 1, l - 2, C.paper); put(s * (w >> 1), h - 2, l - 1, C.paper); put(s, h - 1, l, C.ink); put(s * 2, h, l + 1, C.ink); if (horns) for (const [a, c] of [[2, 1], [3, 2], [4, 3], [4, 4], [3, 5]]) box(min(s * a, s * (a - 1)), 1, l + c, max(s * a, s * (a - 1)), 2, l + c, C.ink); }
  });
  const KINDS = { beetle: { mesh: bug(4, 5, 4, C.hot), hp: 3, v: 27, r: 9, s: 1.6 }, ant: { mesh: bug(2, 5, 3, 0xe0358f), hp: 2, v: 50, r: 6, s: 1.4 }, stag: { mesh: bug(5, 7, 6, C.violet, true), hp: 15, v: 20, r: 14, s: 2 } };
  // The boss carries the exam on its back
  KINDS.jee = { v: 30, r: 36, s: 2.5, mesh: steps((put, box, step) => {
    dome(put, 13, 13, 9, (a, b, c) => b < 3 ? C.gold : c > 9 ? C.ink : C.hot); legs(put, 13, step, [-3, -1, 1, 3], C.ink); legs(put, 14, step, [-3, -1, 1, 3], C.ink);
    box(-10, 10, -9, 10, 10, 6, C.paper); box(-10, 9, -9, 10, 9, 6, C.ink); write(put, 'JEE', -5, 10, -8, C.ink, true); write(put, '2028', -7, 10, 0, 0xd93a00, true);
    for (const s of [-1, 1]) { box(s * 5 - 1, 5, 11, s * 5 + 1, 8, 13, C.paper); box(s * 5 - (s > 0), 5, 14, s * 5 + (s < 0), 6, 14, C.ink); for (const [a, c] of [[4, 14], [6, 15], [7, 16], [7, 17], [5, 18]]) box(s * a - 1, 1, c, s * a + 1, 3, c, C.ink); }
  }) };
  const words = ['WOW', 'OK', 'LOL', 'YES', 'HELLO', 'BYE', 'NO'].map(t => model((put, box) => { const w = t.length * 4 - 1, a = -(w >> 1); box(a - 1, 0, 0, a + w, 6, 0, C.ink); write(put, t, a, 1, 1, C.lime); }));
  const days = [...'MTWTFSS'].map(l => model((put, box) => { box(-3, 0, 0, 3, 9, 1, 0x8e6bff); box(-3, 8, 0, 3, 9, 1, C.ink); write(put, l, -1, 2, 2, C.paper); }));
  const balls = [...'ABCD'].map(l => model((put, box) => { for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const q = hypot(a, b); if (q < 5.4) put(a, b + 6, 0, q > 4 ? C.ink : C.paper); } write(put, l, -1, 4, 1, C.ink); }));
  const cup = model((put, box) => { for (let y = 0; y < 11; y++) { const r = y < 5 ? 3 : 4; box(-r, y, -r, r - 1, y, r - 1, y > 2 && y < 8 ? C.hot : C.paper); for (const a of [-r, r - 1]) for (const b of [-r, r - 1]) put(a, y, b, null); } box(-3, 10, -3, 2, 10, 2, 0x8a4a1c); });
  const needle = model((put, box) => { for (let c = -9; c <= 9; c++) { const w = (9 - Math.abs(c)) / 3 | 0; box(-w, 0, c, w, 1, c, c > 0 ? C.hot : C.sky); } box(0, 2, 0, 0, 2, 0, C.ink); });
  const glass = model((put, box) => { box(-5, 0, -5, 5, 1, 5, C.ink); box(-5, 16, -5, 5, 17, 5, C.ink); for (let y = 2; y < 16; y++) { const r = max(1, Math.abs(y - 8.5) * .62 + .6 | 0); box(-r, y, -r, r, y, r, y < 6 || (y > 8 && y < 13) ? C.gold : C.sky); } for (const a of [-5, 5]) for (const b of [-5, 5]) box(a, 2, b, a, 15, b, C.ink); });
  const square = model((put, box) => { box(-2, 0, 0, 2, 4, 1, 0x1d9a3c); box(-1, 1, 0, 1, 3, 1, 0x4fe76a); });   // one day of code on GitHub
  const disc = c => model(put => { for (let a = -12; a < 12; a++) for (let b = -12; b < 12; b++) if (hypot(a + .5, b + .5) < 12) put(a, 0, b, c); }), dark = disc(C.ink), ice = disc(C.sky), ready = disc(C.lime);
  const dots = [C.hot, C.gold, C.lime, C.sky, C.pink, C.violet, C.paper].map(c => model(put => put(0, 0, 0, c)));
  const [page, night] = [[0xc7c4bd, 0xa3bccb], [0x3f1bc0, 0x2f10a0]].map(([a, b]) => model((put, box) => box(-4, -1, -4, 3, -1, 3, (x, y, z) => x === 3 || z === 3 ? b : a)));
  const marks = [0xa9c3d1, 0x5230dc].map(c => ['TODO', '404', 'NULL', 'BUILD', 'DATA', 'CODE'].map(t => model(put => write(put, t, -t.length * 2, 0, -2, c, true))));

  // ---------- State ----------
  const T = .34, sign = $('sign'), picks = $('picks'), run = $('run'), foe = $('foe'), stick = $('stick'), mute = $('mute'), used = $('used');
  let W = 1, H = 1, state = 'demo', inView = false, stopped = false, raf = 0, last = 0, tick = 0, clock = 0, slow = 1;
  let x = 0, z = 0, cx = 0, cz = 0, face = 0, moving = 0, D = 260, tilt = .82, aspect = 1, wide = 100, up = 100, down = 100;
  let bugs = [], shots = [], rings = [], glasses = [], friends = [], coins = [], shells = [], bits = [], trail = [];
  let time = 0, next = 0, event = 0, hearts = 5, safe = 0, roll = 0, rest = 0, way = [0, 1], own = {}, wait = {}, legsUp = 1, haste = 1, xp = 0, level = 1, count = 0, back = 0, undo = true, mark = 0, boss = null, flood = 0, jolt = 0, ended = 0, auto = false, top = 0;
  try { top = +localStorage.hunt || 0; } catch { }

  // ---------- Sound ----------
  let sound = null, amp = null, quiet = false, beat = 0, bar = 0, hush = 0; try { quiet = localStorage.quiet === '1'; } catch { }
  // While the sound wakes up its clock stands still: beeps from that moment would all start together, as one loud click
  const beep = (from, to = from, t = .1, type = 'square', loud = .03) => { if (quiet || sound?.state !== 'running' || state === 'demo') return; const o = sound.createOscillator(), g = sound.createGain(), n = sound.currentTime; o.type = type; o.frequency.setValueAtTime(from, n); o.frequency.exponentialRampToValueAtTime(to, n + t); g.gain.setValueAtTime(loud, n); g.gain.exponentialRampToValueAtTime(.0001, n + t); o.connect(g).connect(amp); o.start(n); o.stop(n + t); };
  // Eight steps of bass and drum. It gets quicker when the boss is there. A square wave, because its overtones reach the small speaker of a phone.
  const BASS = [55, 0, 55, 65.4, 0, 82.4, 73.4, 49], music = dt => { if ((beat -= dt) > 0) return; beat += boss ? .17 : .21; const i = bar++ % 8, key = bar & 32 ? 1.335 : 1; if (BASS[i]) beep(BASS[i] * 2 * key, BASS[i] * 2 * key, .17, 'square', .035); if (i % 4 === 0) beep(140, 44, .12, 'sine', .13); if (i % 2) beep(6000, 4000, .025, 'square', .005); };
  const label = () => { mute.setAttribute('aria-pressed', quiet); mute.setAttribute('aria-label', quiet ? "Turn the game's sound on" : "Turn the game's sound off"); }; label(); mute.hidden = false;
  mute.addEventListener('click', () => { quiet = !quiet; label(); try { localStorage.quiet = quiet ? 1 : 0; } catch { } });

  // ---------- My seven apps are the weapons ----------
  // Each one does here what it does for real. every = seconds between two goes, l = its level, 1 to 3.
  const near = (n, reach) => bugs.filter(b => !b.boom && (b.d = hypot(b.x - x, b.z - z) - b.r) < reach).sort((a, b) => a.d - b.d).slice(0, n);
  const strongest = s => { let best = null; for (const b of bugs) if (!b.boom && !s.seen.has(b) && hypot(b.x - s.x, b.z - s.z) < 200 && (!best || b.hp > best.hp)) best = b; return best; };
  const fling = (kind, a, v, more) => shots.push({ kind, x, z, vx: sin(a) * v, vz: cos(a) * v, age: 0, seen: new Set(), ...more });
  const APPS = {
    autosub: { every: .5, lines: ['Captions fly at the nearest bug.', 'Two captions at once.', 'Three at once, and they go through bugs.'], real: 'puts captions on your videos.', go: l => { const list = near(l, 185); if (l > 1 && boss && !list.includes(boss)) list[0] = boss; for (const b of list) fling('word', atan2(b.x - x, b.z - z), 250, { life: .85, hurt: 2 + l * .5, r: 7, through: l > 2, mesh: pick(words) }); } },
    wapsi: { every: 1.5, lines: ['A cup flies out and comes back.', 'Two cups.', 'Three cups, and they fly further.'], real: 'brings customers back to cafes.', go: l => { const b = boss || near(1, 200)[0], a = b ? atan2(b.x - x, b.z - z) : face; for (let i = 0; i < l; i++) fling('cup', a + (i - (l - 1) / 2) * .7, 300, { life: 4, out: .46 + l * .07, hurt: 3 + l, r: 10, through: true }); beep(300, 500, .09, 'triangle', .05); } },
    rank: { every: 1.7, lines: ['A needle hunts the strongest bug.', 'Two needles.', 'Three needles.'], real: 'shows the seats your JEE rank could get.', go: l => { for (let i = 0; i < l; i++) fling('needle', random() * 2 * PI, 130, { life: 2.3, hurt: 4 + l, r: 8, through: true }); } },
    planner: { lines: ['Three days circle you and hit bugs.', 'Five days.', 'The whole week.'], real: 'plans your days until the exam.' },
    heat: { every: 2.2, lines: ['Heat burns every bug close to you.', 'Hotter, and wider.', 'A real heat wave.'], real: 'finds the safer hours to work outside.', go: l => { rings.push({ x, z, r: 8, R: 48 + l * 17, hurt: 2.5 + l * 1.6, seen: new Set(), c: [0, 1] }); beep(90, 240, .22, 'sawtooth', .025); } },
    forge: { every: 5, lines: ['An hourglass stops the bugs around it.', 'It stops them for longer.', 'It stops a whole crowd.'], real: "runs a student's whole day.", go: l => { glasses.push({ x, z, R: 44 + l * 11, life: 2.4 + l * .8, age: 0 }); beep(900, 300, .3, 'triangle', .05); } },
    mistake: { lines: ['Every 7th squashed bug comes back as a friend.', 'Every 3rd one comes back.', 'Every single one comes back.'], real: 'brings back a question you got wrong.' }
  };
  const need = () => 3 + level * 5;   // squares to the next level
  const EXTRAS = { chai: { name: 'Chai', color: '#EFEDEA', lines: ['Two hearts back, and quicker legs.'], go: () => { hearts = min(5, hearts + 2); legsUp += .08; } }, beat: { name: 'Louder music', color: '#EFEDEA', lines: ['All your apps work faster.'], go: () => { haste += .2; } } };

  // ---------- Bugs ----------
  const add = (kind, [a, b], more) => { const k = KINDS[kind]; bugs.push({ kind, ...k, hp: k.hp * (1 + time / 55), x: a, z: b, kx: 0, kz: 0, hit: 0, cold: 0, boom: 0, turn: 0, day: 0, off: random() * 9, ...more }); return bugs.at(-1); };
  // Somewhere just outside the picture
  const edge = () => { const a = up + down, b = wide * 2, t = random() * (a + b) * 2; return t < b ? [x + t - wide, z - up] : t < b * 2 ? [x + t - b - wide, z + down] : t < b * 2 + a ? [x - wide, z + down - t + b * 2] : [x + wide, z + down - t + b * 2 + a]; };
  const tell = text => { if (state === 'demo') return; sign.textContent = text; sign.classList.remove('go'); void sign.offsetWidth; sign.classList.add('go'); };
  const EVENTS = [
    [15, 'Merge conflict', () => { for (let i = 0; i < 9; i++) for (const s of [-1, 1]) add('ant', [x + s * (wide + i % 2 * 14), z + (i - 4) * 17], { v: 58 }); }],
    [34, 'Stack overflow', () => { for (let i = 0; i < 22; i++) add('beetle', [x + sin(i / 11 * PI) * 165, z + cos(i / 11 * PI) * 165]); }],
    [58, 'JEE 2028', () => { boss = add('jee', [x, z - up - 20], { boss: true, mood: 3, turns: 0, rush: 0, aim: [0, 1] }); boss.hp = boss.full = 280 + level * 45; foe.hidden = false; flood = 1; beep(60, 30, 1.2, 'sawtooth', .08); }]
  ];
  const harm = (b, n, kx = 0, kz = 0) => { if (b.boom) return; if (b.boss) n *= 1 + (time - 58) / 12; b.hp -= b.cold > 0 ? n * 2 : n; b.hit = .08; const k = b.boss ? .03 : 13 / b.r; b.kx += kx * k; b.kz += kz * k; if (b.hp <= 0) squash(b); };
  const squash = b => {
    b.boom = .02; if (state === 'demo') { coins.push({ x: b.x, z: b.z, age: 0, n: 1 }); return; } count++; if (clock > hush) { hush = clock + .05; beep(210 + random() * 120, 60, .08, 'square', .022); }
    if (b.boss) return win(); coins.push({ x: b.x, z: b.z, age: 0, n: b.kind === 'stag' ? 4 : 1 });
    if (own.mistake && ++back % [7, 3, 1][own.mistake - 1] === 0 && friends.length < 12) friends.push({ x: b.x, z: b.z, life: 6, turn: 0, wait: 0, kind: b.kind === 'stag' ? 'beetle' : b.kind });
  };
  const sparks = (n, a, b, far, list) => { for (let i = 0; i < n && bits.length < 260; i++) { const t = random() * 2 * PI, v = far * (.4 + random()); bits.push({ x: a, y: 10 + random() * 14, z: b, vx: sin(t) * v, vy: 50 + random() * 90, vz: cos(t) * v, life: .5 + random() * .5, c: pick(list) }); } };

  // ---------- What happens to you ----------
  const hurt = () => {
    hearts--; safe = 1.3; jolt = calm ? 0 : 1; beep(300, 50, .3, 'sawtooth', .06); for (const b of bugs) { const d = hypot(b.x - x, b.z - z) || 1; if (d < 70 && !b.boss) { b.kx += (b.x - x) / d * 190; b.kz += (b.z - z) / d * 190; } }
    if (hearts > 0) return; if (undo) { undo = false; state = 'undo'; mark = 0; tell('Ctrl + Z'); beep(200, 1400, .9, 'triangle', .07); } else { state = 'dead'; ended = 0; }
  };
  const win = () => { state = 'won'; ended = 0; boss = null; foe.hidden = true; slow = calm ? 1 : .25; jolt = calm ? 0 : 1; shells = []; tell('Cleared'); [392, 523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, f, .3, 'square', .05), i * 110)); for (const b of bugs) if (!b.boom) { b.boom = .02; count++; } };
  const dash = () => { if (state !== 'run' || rest > 0) return; const [a, b] = steer(), d = hypot(a, b); way = d > .1 ? [a / d, b / d] : [sin(face), cos(face)]; roll = .3; rest = 1.4; safe = max(safe, .45); face = atan2(...way); sparks(8, x, z, 40, [2, 6]); beep(180, 420, .14, 'triangle', .07); };

  // ---------- Hands: keys, a mouse, a finger, or the robot ----------
  let keys = new Set(), aim = null, thumb = null, typed = false;
  const ground = (u, w) => { const a = sin(tilt) - w * T * cos(tilt), k = D * sin(tilt) / max(.1, a); return [cx + u * T * aspect * k, cz + D * cos(tilt) - (cos(tilt) + w * T * sin(tilt)) * k]; };   // a point of the picture, -1 to 1, on the floor
  // Walks away from bugs and towards the squares. It plays behind the start button, and it tests the game for me.
  const robot = () => { let a = 0, b = 0; const away = (o, far, k) => { const dx = x - o.x, dz = z - o.z, d = max(3, hypot(dx, dz) - (o.r || 6)); if (d < far) { a += dx / d / d * k; b += dz / d / d * k; } }; for (const o of bugs) if (!o.boom) away(o, 62, 1); for (const o of shells) away(o, 40, 1.4); let best = null, q = 130; for (const o of coins) { const d = hypot(o.x - x, o.z - z); if (d < q) { q = d; best = o; } } if (best) { a += (best.x - x) / q * .035; b += (best.z - z) / q * .035; } else { a += cos(clock * .7) * .012; b += sin(clock * .7) * .012; } const n = hypot(a, b); return n > .008 ? [a / n, b / n] : [0, 0]; };
  const steer = () => {
    if (state === 'demo' || auto) return auto.call ? auto(robot) : robot(); const a = keys.has('right') - keys.has('left'), b = keys.has('down') - keys.has('up'); if (a || b) { const n = hypot(a, b); return [a / n, b / n]; }
    if (thumb) { const dx = thumb.x - thumb.ox, dy = thumb.y - thumb.oy, d = hypot(dx, dy); return d < 7 ? [0, 0] : [dx / d * min(1, d / 34), dy / d * min(1, d / 34)]; }
    if (aim) { const [gx, gz] = ground(aim.u, aim.w), dx = gx - x, dz = gz - z, d = hypot(dx, dz); return d < 9 ? [0, 0] : [dx / d * min(1, d / 30), dz / d * min(1, d / 30)]; } return [0, 0];
  };

  // ---------- The rules ----------
  const think = (b, dx, dz, dt) => {   // the boss takes turns: answers fly out, it runs at you, ants come out
    if ((b.mood -= dt) < 0) { b.mood = 2.7; const turn = b.turns++ % 3; if (turn === 0) { const a = random(); for (let i = 0; i < 14; i++) shells.push({ x: b.x, z: b.z, vx: sin((i + a) / 7 * PI) * 66, vz: cos((i + a) / 7 * PI) * 66, life: 4.4, l: i % 4 }); beep(500, 200, .25, 'square', .05); } else if (turn === 1) { b.rush = 1.5; b.aim = [dx, dz]; beep(80, 160, .7, 'sawtooth', .06); } else for (let i = 0; i < 7; i++) add('ant', [b.x + sin(i) * 40, b.z + cos(i) * 40]); }
    if (b.rush > 0) { b.rush -= dt; if (b.rush > .75) { b.hit = clock * 14 % 1 > .5 ? .05 : 0; return [0, 0]; } return [b.aim[0] * 215, b.aim[1] * 215]; } const v = b.v + max(0, b.far - 130); return [dx * v, dz * v];
  };
  const update = dt => {
    clock += dt; jolt = max(0, jolt - dt * 2.6); const demo = state === 'demo', live = state === 'run' || demo; if (flood) flood += dt * 330;
    for (const b of bugs) if (b.boom) b.boom += dt * 1.9; bugs = bugs.filter(b => b.boom < 1); for (const o of bits) { o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.vy -= 260 * dt; o.life -= dt; if (o.y < 1) { o.y = 1; o.vy *= -.4; } } bits = bits.filter(o => o.life > 0);
    if (state === 'undo') { for (mark -= dt; mark < 0 && trail.length; mark += .014) [x, z] = trail.pop(); if (!trail.length) { state = 'run'; hearts = 3; safe = 2; shells = []; rings.push({ x, z, r: 8, R: 125, hurt: 9, seen: new Set(), c: [2, 3] }); } }
    if (state === 'won' || state === 'dead') { ended += dt / slow; if (ended > 1.4) slow = 1; if (state === 'won' && !calm && tick % 6 === 0) sparks(6, x, z, 80, [0, 1, 2, 3, 4]); if (ended > (state === 'won' ? 3 : 1.5) && box.classList.contains('playing')) finish(state === 'won'); }
    if (live) {
      if (!demo) { time += dt; music(dt); } safe -= dt; rest -= dt; const [a, b] = steer(); moving = hypot(a, b);
      if (roll > 0) { roll -= dt; x += way[0] * 270 * dt; z += way[1] * 270 * dt; for (const o of bugs) if (!o.boom && !(o.rolled > clock) && hypot(o.x - x, o.z - z) < o.r + 12) { o.rolled = clock + .4; harm(o, 4, way[0] * 170, way[1] * 170); } } else if (moving > .05) { x += a * 76 * legsUp * dt; z += b * 76 * legsUp * dt; face = atan2(a, b); }
      if ((mark -= dt) < 0) { mark = .05; trail.push([x, z]); if (trail.length > 60) trail.shift(); }
      // New bugs
      if ((next -= dt) < 0 && bugs.length < (demo ? 40 : boss ? 60 : 150)) { next = demo ? .3 : boss ? .8 : mix(.62, .17, clamp(time / 55)); const q = random(), t = demo ? 40 : time; add(t > 24 && q < .11 ? 'stag' : t > 11 && q < .42 ? 'ant' : 'beetle', edge()); }
      if (!demo && EVENTS[event] && time > EVENTS[event][0]) { tell(EVENTS[event][1]); beep(220, 660, .35, 'sawtooth', .04); EVENTS[event++][2](); }
      for (const n in own) { const w = APPS[n]; if (w.go && (wait[n] = (wait[n] || 0) - dt * haste) < 0) { wait[n] = w.every; w.go(own[n]); } }
      if (own.planner) { const n = [3, 5, 7][own.planner - 1]; for (let i = 0; i < n; i++) { const t = clock * 2.3 + i / n * 2 * PI, u = x + sin(t) * 38, w = z + cos(t) * 38; for (const o of bugs) if (!o.boom && o.day < clock && hypot(o.x - u, o.z - w) < o.r + 7) { o.day = clock + .4; harm(o, 2 + own.planner * .7, (o.x - x) * 3.2, (o.z - z) * 3.2); } } }
    }
    // Things in the air
    for (const s of shots) {
      s.age += dt; if (s.kind === 'needle') { if (!s.to || s.to.boom || s.seen.has(s.to)) { s.to = strongest(s); if (!s.to) s.seen.clear(); } const o = s.to || { x, z }, t = atan2(o.x - s.x, o.z - s.z), f = 1 - Math.exp(-dt * 8); s.vx += (sin(t) * 235 - s.vx) * f; s.vz += (cos(t) * 235 - s.vz) * f; }
      if (s.kind === 'cup') { if (s.age < s.out) { const f = Math.exp(-dt * 2); s.vx *= f; s.vz *= f; } else { if (!s.home) { s.home = true; s.seen.clear(); } const dx = x - s.x, dz = z - s.z, d = hypot(dx, dz) || 1; if (d < 12) s.life = 0; s.vx = dx / d * 270; s.vz = dz / d * 270; } }
      s.x += s.vx * dt; s.z += s.vz * dt; for (const b of bugs) if (!b.boom && !s.seen.has(b) && hypot(b.x - s.x, b.z - s.z) < b.r + s.r) { s.seen.add(b); harm(b, s.hurt, s.vx * .3, s.vz * .3); if (!s.through) { s.life = 0; break; } }
    } shots = shots.filter(s => s.age < s.life);
    for (const r of rings) { r.r += dt * 190; for (const b of bugs) if (!b.boom && !r.seen.has(b)) { const dx = b.x - r.x, dz = b.z - r.z, d = hypot(dx, dz) || 1; if (d < r.r + b.r) { r.seen.add(b); harm(b, r.hurt, dx / d * 120, dz / d * 120); } } } rings = rings.filter(r => r.r < r.R);
    for (const g of glasses) { g.age += dt; for (const b of bugs) if (hypot(b.x - g.x, b.z - g.z) < g.R + b.r * .5) b.cold = .12; } glasses = glasses.filter(g => g.age < g.life);
    for (const f of friends) { f.life -= dt; f.wait -= dt; let to = null, q = 1e9; for (const b of bugs) if (!b.boom) { const d = hypot(b.x - f.x, b.z - f.z) - b.r; if (d < q) { q = d; to = b; } } if (!to) continue; f.turn = atan2(to.x - f.x, to.z - f.z); if (q > 5) { f.x += sin(f.turn) * 105 * dt; f.z += cos(f.turn) * 105 * dt; } else if (f.wait < 0) { f.wait = .3; harm(to, to.boss ? 1 : 4, sin(f.turn) * 60, cos(f.turn) * 60); } } friends = friends.filter(f => f.life > 0);
    if (state === 'undo') return;
    // Bugs walk, and push each other aside
    const far = max(wide, up) * 1.45;
    for (const b of bugs) {
      if (b.boom) continue; b.hit -= dt; b.cold -= dt; const dx = x - b.x, dz = z - b.z, d = hypot(dx, dz) || 1; let vx = dx / d * b.v, vz = dz / d * b.v; if (b.boss && live) { b.far = d; [vx, vz] = think(b, dx / d, dz / d, dt); } if (b.cold > 0) { vx *= b.boss ? .4 : 0; vz *= b.boss ? .4 : 0; } if (!live) vx = vz = 0;
      b.x += (vx + b.kx) * dt; b.z += (vz + b.kz) * dt; const f = Math.exp(-dt * 6); b.kx *= f; b.kz *= f; b.turn = b.boss ? clamp(dx / 160, -.5, .5) : atan2(dx, dz); if (d > far && !b.boss) [b.x, b.z] = edge();
      if (state === 'run' && d < b.r + 6 && safe <= 0 && !(b.cold > 0)) hurt();
    }
    for (let i = 0; i < bugs.length; i++) { const a = bugs[i]; if (a.boom) continue; for (let j = i + 1; j < bugs.length; j++) { const b = bugs[j], dx = b.x - a.x, dz = b.z - a.z, r = (a.r + b.r) * .9, q = dx * dx + dz * dz; if (b.boom || q > r * r || q < .01) continue; const d = Math.sqrt(q), f = (r - d) / d, k = a.boss ? 0 : b.boss ? 1 : b.r / (a.r + b.r); a.x -= dx * f * k; a.z -= dz * f * k; b.x += dx * f * (1 - k); b.z += dz * f * (1 - k); } }
    for (const s of shells) { s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt; if (state === 'run' && hypot(s.x - x, s.z - z) < 11 && safe <= 0) { s.life = 0; hurt(); } } shells = shells.filter(s => s.life > 0);
    for (const c of coins) { c.age += dt; const dx = x - c.x, dz = z - c.z, d = hypot(dx, dz) || 1; if (d < 36 || c.pull || state === 'won') { c.pull = (c.pull || 60) + dt * 420; c.x += dx / d * c.pull * dt; c.z += dz / d * c.pull * dt; if (d < 9) { c.gone = true; xp += c.n; beep(700 + (xp % 8) * 60, 1200, .05, 'square', .018); } } } coins = coins.filter(c => !c.gone && c.age < 26);
    if (state === 'run' && xp >= need()) { xp -= need(); level++; offer(); }
    const k = 1 - Math.exp(-dt * 7); cx += (x - cx) * k; cz += (z - cz) * k; if (!demo) hud();
  };

  // ---------- Words and cards on top of the picture ----------
  const total = () => count + (count === 1 ? ' bug' : ' bugs'), said = {}, put = (id, text) => { if (said[id] !== text) $(id).textContent = said[id] = text; }, style = (id, name, v) => { if (said[id + name] !== v) $(id).style.setProperty(name, said[id + name] = v); };
  const hud = () => { put('score', boss || time > 58 ? '' : 'Boss in ' + Math.ceil(58 - time)); put('best', total()); style('hearts', '--n', hearts); style('xp', '--n', floor(clamp(xp / need()) * 24)); if (boss) style('foe', '--n', floor(clamp(boss.hp / boss.full) * 40)); };
  const NAMES = Object.fromEntries(Object.keys(APPS).map(n => [n, document.querySelector(`#grid [data-app=${n}] h3`).textContent])), door = n => document.querySelector(`.dock [data-app=${n}]`), colour = n => EXTRAS[n]?.color || getComputedStyle(door(n)).getPropertyValue('--c').trim();
  const icon = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`; let choice = [], shownAt = 0;
  const offer = () => {
    const list = Object.keys(APPS).filter(n => (own[n] || 0) < 3).sort(() => random() - .5).slice(0, 3); if (hearts < 3 || list.length < 3 || random() < .28) list[min(2, list.length)] = hearts < 5 && (hearts < 3 || random() < .5) ? 'chai' : 'beat';
    choice = list; state = 'pick'; shownAt = performance.now(); keys.clear(); thumb = null; stick.hidden = true; sign.classList.remove('go'); beep(523, 1047, .25, 'square', .05); if (auto) return take(pick(list));
    const title = document.createElement('h3'); title.textContent = `Level ${level}. Pick one.`;
    picks.replaceChildren(title, ...list.map((n, i) => { const b = document.createElement('button'), has = own[n] || 0, a = APPS[n]; b.type = 'button'; b.style.setProperty('--c', colour(n)); b.innerHTML = `${icon(n)}<b>${NAMES[n] || EXTRAS[n].name}</b>${a ? `<i>${has ? 'Level ' + (has + 1) : 'New'}</i><span>${a.lines[has]}</span><small>For real: ${a.real}</small>` : `<span>${EXTRAS[n].lines[0]}</span>`}`; b.addEventListener('click', () => take(n)); return b; }));
    picks.hidden = false; (typed ? picks.querySelector('button') : picks).focus({ preventScroll: true });
  };
  const take = n => { if (state !== 'pick' || (!auto && performance.now() - shownAt < 450)) return; EXTRAS[n] ? EXTRAS[n].go() : own[n] = (own[n] || 0) + 1; wait[n] = 0; picks.hidden = true; state = 'run'; safe = max(safe, .8); if (!auto) box.focus({ preventScroll: true }); Me.away(true); rings.push({ x, z, r: 8, R: 70, hurt: 1.5, seen: new Set(), c: [2, 6] }); beep(660, 1320, .18, 'square', .05); wake(); };
  const show = (title, text, button) => { const had = box.contains(document.activeElement); box.classList.remove('playing'); sign.classList.remove('go'); picks.hidden = true; box.scrollIntoView({ block: 'center', behavior: 'instant' }); stick.hidden = true; $('over').textContent = title; $('tally').textContent = text; run.textContent = button; if (had) run.focus({ preventScroll: true }); };
  const finish = won => {
    const was = top; if (count > top) { top = count; try { localStorage.hunt = top; } catch { } } state = 'over';
    show(won ? 'JEE 2028: cleared.' : 'The bugs win.', `${total()} squashed in ${Math.round(time)} seconds. ${won ? 'Now I only have to do it for real.' : count > was ? 'That is your best so far.' : `Your best is ${top}.`}`, 'Again');
    used.innerHTML = '<b>Your helpers are real apps:</b>' + Object.keys(own).map(n => `<a class="btn small" data-app="${n}" href="${door(n).href}" style="--c:${colour(n)}">${icon(n)}${NAMES[n]}</a>`).join(''); used.hidden = false;
  };

  // ---------- The picture ----------
  const list = new Float32Array(8 * 700); let n = 0;
  const one = (a, b, c, s = 1, turn = 0, boom = 0, white = 0) => { if (n > 698) return; const i = n++ * 8; list[i] = a; list[i + 1] = b; list[i + 2] = c; list[i + 3] = s; list[i + 4] = cos(turn); list[i + 5] = sin(turn); list[i + 6] = boom; list[i + 7] = white; }, out = mesh => { vox.many(mesh, list, n); n = 0; };
  const look = () => { aspect = W / H; const half = max(88, 82 / aspect) * (boss ? 1.12 : 1); D = mix(D, half / T, state === 'demo' ? 1 : .04); tilt = aspect < 1 ? .95 : .82; wide = half * aspect + 24; up = min(215, cz - ground(0, 1)[1]) + 12; down = ground(0, -1)[1] - cz + 20; };
  const draw = () => {
    look(); const small = !box.classList.contains('playing'), tight = small && W <= 640, ends = state === 'over', shift = !small ? 0 : !tight ? wide * .36 : ends ? wide * .3 : 0, rise = !tight ? 0 : down * (ends ? -.64 : -.45), haze = rgb(flood > 200 ? 0x2a0c9c : C.sky), scene = { time: clock, fog: [D * 1.2, D * 1.75, 1], haze }, s = jolt * jolt * 4;
    vox.begin(W, H, min(devicePixelRatio || 1, Math.sqrt(1e6 / W / H)) * pace.size, [...haze, 1]); const vp = all(M.lens(2 * Math.atan(T), aspect, 20, 1200), rx(tilt), move(shift - cx + sin(clock * 71) * s, -D * sin(tilt), -cz - rise - D * cos(tilt) + cos(clock * 57) * s)); vox.scene(vp, scene);
    // The floor: a page of squares, which turns violet in a wave when the boss comes
    const a0 = floor((cx - shift - wide * 1.9) / 64), a1 = floor((cx - shift + wide * 1.9) / 64) + 1, b0 = floor((cz - 420) / 64), b1 = floor((cz + rise + down) / 64) + 1;
    for (const v of [0, 1]) { for (let i = a0; i <= a1; i++) for (let j = b0; j <= b1; j++) if ((flood > hypot(i * 64 - cx, j * 64 - cz)) === !!v) one(i * 64 + 32, 0, j * 64 + 32, 8); out([page, night][v]); for (let m = 0; m < 6; m++) { for (let i = a0; i <= a1; i++) for (let j = b0; j <= b1; j++) { const q = rnd(i, j, 3); if (q < .3 && floor(q * 20) === m && (flood > hypot(i * 64 - cx, j * 64 - cz)) === !!v) one(i * 64 + 32, -2.6, j * 64 + 32, 3, (rnd(j, i, 5) - .5) * .7); } out(marks[v][m]); } }
    // Shadows, and the lime spot under mini me that says you can roll
    vox.scene(vp, { ...scene, alpha: .2 }); for (const b of bugs) if (!b.boom) one(b.x, .3, b.z, b.r / 11); for (const c of shots) one(c.x, .3, c.z, .6); for (const c of shells) one(c.x, .3, c.z, .5); one(x, .3, z, rest > 0 || state !== 'run' ? .95 : .01); out(dark);
    if (state === 'run' && rest <= 0) { vox.scene(vp, { ...scene, alpha: .75 }); one(x, .4, z, 1.05); out(ready); } if (glasses.length) { vox.scene(vp, { ...scene, alpha: .45 }); for (const g of glasses) one(g.x, .5, g.z, g.R / 12 * min(1, g.age * 6, (g.life - g.age) * 6)); out(ice); } vox.scene(vp, scene);
    // Mini me first, so that bugs in front of it can hide its white edge
    const flat = state === 'dead' ? clamp(ended / 1.1) : 0, base = move(x, 0, z), body = () => me.draw(base); if (!flat) { vox.scene(vp, { ...scene, holo: state === 'undo' ? 1 : 0 }); if (!(safe > 0 && state === 'run' && roll <= 0 && clock * 12 % 1 < .4)) { vox.edge(body, 2.4, W, H, undefined, 90000); body(); } else { vox.tint([1, 1, 1, .75]); body(); vox.tint([0, 0, 0, 0]); } } else { vox.scene(vp, { ...scene, boom: [flat, 90, 40] }); body(); } vox.scene(vp, { ...scene, boom: [0, 70, 34] });
    for (const k in KINDS) for (const f of [0, 1]) { for (const b of bugs) if (b.kind === k && (floor(clock * (b.v > 40 ? 9 : 6) + b.off) & 1) === f) one(b.x, 0, b.z, b.s, b.turn, b.boom, (b.hit > 0 ? .85 : b.cold > 0 ? .5 : 0) * (b.boss ? .3 : 1)); out(KINDS[k].mesh[f]); }
    for (const w of words) { for (const s of shots) if (s.mesh === w) one(s.x, 12, s.z, 1.5); out(w); } for (const s of shots) if (s.kind === 'cup') one(s.x, 8, s.z, 1.3, s.age * 14); out(cup); for (const s of shots) if (s.kind === 'needle') one(s.x, 10, s.z, 1.5, atan2(s.vx, s.vz)); out(needle);
    if (own.planner && state !== 'dead') { const c = [3, 5, 7][own.planner - 1]; for (let i = 0; i < c; i++) { const t = clock * 2.3 + i / c * 2 * PI; one(x + sin(t) * 38, 6, z + cos(t) * 38, 1.35); out(days[c < 7 ? (i * 2) % 7 : i]); } }
    for (const g of glasses) one(g.x, 0, g.z, 1.2 * min(1, g.age * 6), g.age * 1.4); out(glass); for (const c of coins) if (c.age < 22 || c.age * 8 % 1 < .6) one(c.x, 2 + sin(clock * 5 + c.x) * 1.2, c.z, c.n > 1 ? 2.1 : 1.35, clock * 3 + c.x); out(square); for (let l = 0; l < 4; l++) { for (const s of shells) if (s.l === l) one(s.x, 2, s.z, 1.5); out(balls[l]); }
    dots.forEach((mesh, c) => { for (const o of bits) if (o.c === c) one(o.x, o.y, o.z, 3 * min(1, o.life * 4)); for (const r of rings) for (let i = 0; i < 40; i++) if (r.c[i & 1] === c) { const t = i / 20 * PI; one(r.x + sin(t) * r.r, 1 + sin(r.r * .1 + i) * 2, r.z + cos(t) * r.r, 5 * (1 - r.r / r.R * .5), t); } out(mesh); });
    if (friends.length) { vox.scene(vp, { ...scene, holo: 1 }); for (const k of ['beetle', 'ant']) { for (const f of friends) if (f.kind === k) one(f.x, 0, f.z, KINDS[k].s * min(1, f.life * 3), f.turn); out(KINDS[k].mesh[floor(clock * 9) & 1]); } }
  };
  const animate = dt => {
    let to = face; while (to - me.pose.yaw > PI) to -= 2 * PI; while (to - me.pose.yaw < -PI) to += 2 * PI; const spin = roll > 0 ? (1 - roll / .3) * 2 * PI : 0;
    const p = me.step(state === 'won' ? 'lift' : state === 'undo' ? 'back' : roll > 0 ? 'tuck' : moving > .05 ? 'run' : 'stand', clock, dt, { yaw: state === 'won' ? 0 : to }); p.pitch = spin;
  };
  const busy = () => inView && !document.hidden && !vox.lost() && (state === 'run' || state === 'undo' || state === 'won' || state === 'dead' || (state === 'demo' && !calm && !stopped));
  const frame = now => {
    raf = 0; if (!busy()) return; raf = requestAnimationFrame(frame); if (state === 'demo' && tick++ % 2) return; const real = (now - last) / 1000, dt = clamp(real, .001, .04) * slow; last = now; tick++; update(dt); animate(dt); draw();
    if (state !== 'demo') pace.took(real);
  };
  const wake = () => { if (!raf && busy()) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  // ---------- Hands ----------
  // Pausing on the cards takes the level back, so new cards come when you go on
  const hold = () => { keys.clear(); thumb = null; stick.hidden = true; if (state === 'pick') { level--; xp += need(); } else if (state === 'undo') { hearts = 3; safe = 2; } else if (state !== 'run') return; state = 'hold'; show('Paused.', 'The bugs wait for you.', 'Go on'); };
  const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (state === 'pick') { if (e.key === 'Escape') return hold(); const i = +e.key - 1; if (choice[i]) { e.preventDefault(); take(choice[i]); } else if (k) { e.preventDefault(); const b = [...picks.querySelectorAll('button')], at = b.indexOf(document.activeElement), to = k === 'left' || k === 'up' ? at - 1 : at + 1; b[(to + b.length) % b.length].focus(); } return; }
    if (state !== 'run') return; if (e.key === 'Escape') return hold(); if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); if (!e.repeat) dash(); } else if (k) { e.preventDefault(); keys.add(k); aim = null; typed = true; }
  });
  addEventListener('keyup', e => keys.delete(KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]));
  const point = e => { const r = cv.getBoundingClientRect(); return { u: (e.clientX - r.left) / r.width * 2 - 1, w: 1 - (e.clientY - r.top) / r.height * 2 }; };
  const place = () => { stick.style.transform = `translate(${thumb.ox - thumb.bx}px,${thumb.oy - thumb.by}px)`; stick.style.setProperty('--x', thumb.x - thumb.ox + 'px'); stick.style.setProperty('--y', thumb.y - thumb.oy + 'px'); };
  box.addEventListener('pointerdown', e => {
    typed = false; if (state !== 'run' || e.button || e.target.closest('button')) return; e.preventDefault(); if (e.pointerType === 'mouse') { aim = point(e); return dash(); }
    if (thumb) return dash(); const r = box.getBoundingClientRect(); thumb = { id: e.pointerId, bx: r.left, by: r.top, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, at: performance.now() }; stick.hidden = false; place();
  });
  box.addEventListener('focusout', e => { if (e.relatedTarget && !box.contains(e.relatedTarget)) hold(); });
  // The ring under your thumb comes along when you pull it far
  addEventListener('pointermove', e => { if (state !== 'run') return; if (e.pointerType === 'mouse') { aim = point(e); return; } if (!thumb || e.pointerId !== thumb.id) return; thumb.x = e.clientX; thumb.y = e.clientY; const dx = thumb.x - thumb.ox, dy = thumb.y - thumb.oy, d = hypot(dx, dy); if (d > 46) { thumb.ox += dx / d * (d - 46); thumb.oy += dy / d * (d - 46); } place(); }, { passive: true });
  const lift = e => { if (!thumb || e.pointerId !== thumb.id) return; if (performance.now() - thumb.at < 220 && hypot(thumb.x - thumb.ox, thumb.y - thumb.oy) < 12) dash(); thumb = null; stick.hidden = true; }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  $('rest').addEventListener('click', hold);

  new ResizeObserver(() => { W = box.clientWidth; H = box.clientHeight; if (W && !busy()) draw(); }).observe(box);
  new IntersectionObserver(l => { inView = l.at(-1).isIntersecting; if (inView) return wake(); hold(); Me.away(false); }).observe(box);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hold(); else wake(); }); addEventListener('blur', hold);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); hold(); }); cv.addEventListener('webglcontextrestored', () => { vox.restore(); draw(); wake(); });

  const reset = () => { bugs = []; shots = []; rings = []; glasses = []; friends = []; coins = []; shells = []; bits = []; trail = []; x = z = cx = cz = face = moving = 0; time = next = event = safe = roll = rest = xp = count = back = flood = jolt = ended = beat = bar = 0; hearts = 5; own = { autosub: 1 }; wait = {}; legsUp = haste = level = slow = 1; undo = true; boss = null; foe.hidden = true; picks.hidden = true; used.hidden = true; aim = null; };
  W = box.clientWidth; H = box.clientHeight; reset(); own = { autosub: 2, wapsi: 2, planner: 2, heat: 1 }; look(); for (let i = 0; i < 180; i++) update(1 / 30); animate(1); draw();

  return {
    start() {
      try { if (!sound) { sound = new (window.AudioContext || window.webkitAudioContext)(); amp = sound.createGain(); amp.gain.value = 5; amp.connect(sound.createDynamicsCompressor()).connect(sound.destination); } sound.resume().catch(() => { }); } catch { }
      if (state !== 'hold') { reset(); me.wear(...(shirt() || [null])); for (const s of [-1, 0, 1]) add('beetle', [s * 60, -95 + Math.abs(s) * 14]); } state = 'run'; const r = box.getBoundingClientRect(); box.style.setProperty('--from', `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px)`);
      box.classList.add('playing'); W = box.clientWidth; H = box.clientHeight; box.focus({ preventScroll: true }); Me.away(true); wake();
    },
    pause(v) { stopped = v; if (v) hold(); wake(); },
    // For the test robot
    get state() { return { state, time, hearts, level, xp, count, own: { ...own }, bugs: bugs.length, shots: shots.length, x, z, boss: boss && boss.hp, undo, sharp: pace.size, choice, rest, D, tilt, wide, up, down }; }, set auto(v) { auto = v; }, dash, hold, give(o, n = 0) { own = o || own; xp += n; }, skip(t) { for (let i = 0; i < t * 30 && state !== 'over'; i++) update(1 / 30); }, jump(t) { time = t; safe = 60; }
  };
};
