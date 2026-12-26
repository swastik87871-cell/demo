'use strict';
// The app boards: 50 by 50 squares each. A scene only says how full every square should be.
// The board then lets each square get there at its own speed, like a flip-dot sign.
const Boards = (() => {
  const N = 50, PAPER = '#EFEDEA', HOT = '#FF5000', INK = '#0B0B0B';
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => (x = clamp(x)) * x * (3 - 2 * x), out = x => 1 - (1 - clamp(x)) ** 3;
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  // Letters are 3 by 5 squares. Each digit is one row; N needs a fourth square.
  const FONT = { A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '9db99', O: '25552', P: '65644', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '71747', 3: '71317', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717', '.': '00002', ':': '02020', '-': '00700', '°': '25200', '>': '42124', '?': '71202' };
  const V = new Float32Array(N * N), H = new Uint8Array(N * N); // how full (0 to 1), and 1 for orange
  const dot = (x, y, v, h = 0) => { if (x < 0 || y < 0 || x >= N || y >= N || v <= 0) return; const i = (y | 0) * N + (x | 0); if (v >= V[i]) { V[i] = v; H[i] = h; } };
  const rect = (x, y, w, h, v = 1, hot = 0) => { x = Math.round(x); y = Math.round(y); for (let j = 0; j < Math.round(h); j++) for (let i = 0; i < Math.round(w); i++) dot(x + i, y + j, v, hot); };
  const wipe = (x, y, w, h) => { for (let j = Math.round(y); j < Math.round(y + h); j++) for (let i = Math.round(x); i < Math.round(x + w); i++) if (i >= 0 && j >= 0 && i < N && j < N) V[j * N + i] = 0; };
  const shape = (x0, y0, x1, y1, f, v = 1, hot = 0) => { for (let y = Math.max(0, Math.floor(y0)); y < Math.min(N, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(N, x1); x++) dot(x, y, v * clamp(f(x + .5, y + .5) + .5), hot); };
  const disc = (x, y, r, v, hot) => shape(x - r - 1, y - r - 1, x + r + 1, y + r + 1, (a, b) => r - Math.hypot(a - x, b - y), v, hot);
  const line = (x0, y0, x1, y1, w, v, hot) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1; shape(Math.min(x0, x1) - w, Math.min(y0, y1) - w, Math.max(x0, x1) + w, Math.max(y0, y1) + w, (a, b) => { const k = clamp(((a - x0) * dx + (b - y0) * dy) / l); return w / 2 - Math.hypot(a - x0 - dx * k, b - y0 - dy * k); }, v, hot); };
  const span = c => c === 'N' ? 4 : 3, wide = (s, k = 1) => ([...String(s).toUpperCase()].reduce((a, c) => a + span(c) + 1, 0) - 1) * k;
  const text = (s, x, y, k = 1, v = 1, hot = 0) => { for (const c of String(s).toUpperCase()) { const g = FONT[c], n = span(c); if (g) for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) if (parseInt(g[j], 16) >> (n - 1 - i) & 1) { const X = x + i * k, Y = y + j * k; v ? rect(X, Y, k, k, v, hot) : wipe(X, Y, k, k); } x += (n + 1) * k; } };
  const mid = (s, y, k, v, hot) => text(s, Math.round((N - wide(s, k)) / 2), y, k, v, hot);

  // A code the table could carry: 17 by 17 modules with the three corner marks.
  const QR = Array.from({ length: 17 }, (_, y) => Array.from({ length: 17 }, (_, x) => { for (const [a, b] of [[0, 0], [10, 0], [0, 10]]) { const i = x - a, j = y - b; if (i >= -1 && j >= -1 && i <= 7 && j <= 7) { const r = Math.max(Math.abs(i - 3), Math.abs(j - 3)); return r < 4 && r !== 2 ? 1 : 0; } } return hash(x + 3, y + 5) > .47 ? 1 : 0; }));
  // Closing ranks for Computer Science at 23 IITs, 2022 to 2025: open seats, gender neutral, JoSAA's last round.
  const IIT = [['Bombay', 61, 67, 68, 66], ['Madras', 175, 148, 159, 171], ['Delhi', 197, 185, 204, 186], ['Kanpur', 237, 238, 252, 271], ['Kharagpur', 526, 632, 415, 466], ['Roorkee', 413, 412, 481, 592], ['Hyderabad', 608, 674, 656, 673], ['Guwahati', 589, 654, 623, 792], ['BHU Varanasi', 1318, 1366, 1510, 1489], ['Indore', 1204, 1385, 1389, 1775], ['Gandhinagar', 2008, 2110, 2234, 2020], ['Ropar', 1883, 1859, 2379, 2512], ['Jodhpur', 2430, 2408, 3061, 2918], ['Mandi', 3017, 2909, 3118, 3123], ['Patna', 2685, 2811, 3144, 3377], ['ISM Dhanbad', 3009, 3258, 3846, 3585], ['Bhubaneswar', 3240, 3468, 3685, 4162], ['Tirupati', 4011, 3701, 5024, 5034], ['Goa', 3839, 4232, 5371, 6242], ['Palakkad', 4718, 5162, 6199, 6454], ['Jammu', 4602, 4856, 6310, 6651], ['Dharwad', 4777, 5978, 6375, 7208], ['Bhilai', 5172, 5791, 6516, 7382]];
  // Rank Compass's own rule.
  const chance = (rank, [, ...c]) => { const last = c[3], ok = c.filter(x => rank <= x).length; return rank <= .85 * last && ok === 4 ? 'Safe' : rank <= last ? 'Likely' : rank <= 1.15 * last || ok ? 'Reach' : ''; };
  // Delhi, 28 May 2024, 5 AM to 9 PM: how hot it felt, from Heat Risk's own test data. Its line for hard outdoor work is 39.4.
  const HEAT = [32.1, 34.3, 37.3, 42.8, 45.4, 46.7, 47.7, 48.3, 48.5, 48.3, 47.6, 46.5, 44.9, 40.2, 39.7, 40.1, 39.3], tooHot = h => HEAT[h - 5] >= 39.4;
  // How many chapters Planner OS really loads.
  const EXAMS = { JEE: [['PHY', 29], ['CHE', 21], ['MAT', 24]], NEET: [['PHY', 29], ['CHE', 21], ['BIO', 32]], 'CA Foundation': [['ACC', 11], ['LAW', 7], ['APT', 18], ['ECO', 10]] };
  const DAYS = [1, 3, 7, 21, 60];

  // Every scene gets u, the seconds since its state changed, and the state. It returns true while it still has something to play.
  const scenes = {
    wapsi(u, { step }) {
      if (step === 0) {
        const y = 2 + 46 * ease(u / 1.3);
        QR.forEach((r, j) => r.forEach((m, i) => m && rect(8 + i * 2, 8 + j * 2, 2, 2, 1, 8 + j * 2 < y && u < 1.5 ? 1 : 0)));
        for (const [x, a] of [[3, 1], [46, -1]]) for (const [Y, b] of [[3, 1], [46, -1]]) { rect(Math.min(x, x + a * 7), Y, 8, 1, 1, 1); rect(x, Math.min(Y, Y + b * 7), 1, 8, 1, 1); }
        if (u < 1.3) rect(4, y, 42, 1, 1, 1); return u < 2;
      }
      if (step === 1) {
        const go = -16 + 84 * ease(u / 1.1), f = ease((u - .8) / 1);
        if (go < N) { rect(go, 3, 14, 9); wipe(go + 2, 5, 10, 1); wipe(go + 2, 7, 7, 1); wipe(go + 2, 9, 9, 1); }
        for (let y = 17; y < 46; y++) { const w = 15 - (y - 17) * .16, l = Math.round(25 - w), r = Math.round(24 + w); if (y > 42) rect(l, y, r - l + 1, 1); else { rect(l, y, 2, 1); rect(r - 1, y, 2, 1); if (y > 42 - 20 * f) rect(l + 3, y, r - l - 5, 1, 1, 1); } }
        if (f > .6) for (let i = 0; i < 3; i++) for (let k = 0; k < 9; k++) dot(Math.round(16 + i * 8.5 + Math.sin(k * .7 + Math.min(u, 6) * 3 + i) * 1.3), 13 - k, (f - .6) * 2.3 * (1 - k / 11));
        return u < 6.2;
      }
      if (step === 2) {
        const h = Math.round(41 * out(u / 1.5)); rect(7, 7, 36, h); rect(3, 4, 44, 3, 1, 1);
        ['ASHA', '2 CHAI', '1 SAMOSA', 'RS 55'].forEach((s, i) => { const y = 11 + i * 8; if (h > y + 1) text(s, 10, y, 1, 0); }); if (h > 40) for (let x = 10; x < 41; x += 2) wipe(x, 42, 1, 1);
        return u < 1.8;
      }
      const k = out(u / .55), l = 25 - 23 * k, w = 46 * k; rect(l, 5, w, 32 * k, 1, 1); for (const [x, y] of [[l, 5], [l + w - 1, 5], [l, 4 + 32 * k], [l + w - 1, 4 + 32 * k]]) wipe(x, y, 1, 1);
      for (let i = 0; i < 8 * k; i++) rect(8, 37 + i, 8 - i, 1, 1, 1); if (k > .9) { mid('COME', 9, 2, 0); mid('BACK', 22, 2, 0); } return u < .8;
    },
    forge(u, { order, icon }) {
      const rows = ('> ' + order).split('|'), a = rows[0].length, all = rows.join('').length, n = Math.floor(u * 24);
      text(rows[0].slice(0, n), 1, 2); text((rows[1] || '').slice(0, Math.max(0, n - a)), 1, 9);
      if (n < all || u % 1 < .5 && u < 4) { const r = n > a && rows[1] ? 1 : 0; rect(3 + wide(rows[r].slice(0, n - r * a)), 2 + r * 7, 2, 5, 1, 1); }
      const q = u - all / 24 - .15; if (q > 0) {
        const k = out(q / .4);
        if (icon === 'add') { const w = 32 * k; rect(25 - w / 2, 19, w, 29); wipe(25 - w / 2 + 2, 27, w - 4, 19); if (k > .9) { rect(14, 17, 3, 4); rect(33, 17, 3, 4); const a = ease((q - .3) / .25), b = ease((q - .5) / .3); if (a) line(16, 36, 16 + 6 * a, 36 + 6 * a, 4, 1, 1); if (b) line(22, 42, 22 + 12 * b, 42 - 12 * b, 4, 1, 1); } }
        if (icon === 'open') { const w = 42 * k; rect(25 - w / 2, 19, w, 29, 1, 1); for (const x of [25 - w / 2, 24 + w / 2]) for (const y of [19, 47]) wipe(x, y, 1, 1); if (k > .9) for (let i = 0; i < 13; i++) wipe(20 + i, 33.5 - (13 - i) * .72, 1, (13 - i) * 1.44); }
        if (icon === 'night') { const r = 14 * k; shape(5, 18, 46, 50, (x, y) => Math.min(r - Math.hypot(x - 23, y - 33), Math.hypot(x - 30, y - 28.5) - r * .86), 1, 1); [[37, 22], [43, 30], [38, 40]].forEach(([x, y], i) => { const s = ease((q - .3 - i * .15) / .2); if (s) { dot(x, y, s); dot(x - 1, y, s * .5); dot(x + 1, y, s * .5); dot(x, y - 1, s * .5); dot(x, y + 1, s * .5); } }); }
      }
      return u < 4.2;
    },
    planner(u, { exam }) {
      const list = EXAMS[exam], four = list.length === 4, per = four ? 2 : 3, step = four ? 12 : 16;
      list.forEach(([name, count], c) => { const x0 = (four ? 2 : 3) + c * step; text(name, x0, 44, 1, c === 2 && four ? .4 : 1, c ? 0 : 1); for (let i = 0; i < count; i++) { const at = u - .02 * i - c * .12, y = 40 - Math.floor(i / per) * 3, k = clamp(at / .5); if (at > 0) rect(x0 + (four ? 2 : 0) + i % per * 4, -4 + (y + 4) * k * k - (k === 1 ? Math.abs(Math.sin(clamp((at - .5) / .2) * Math.PI)) : 0), 3, 2, c === 2 ? .4 : 1, c ? 0 : 1); } });
      return u < 2;
    },
    rank(u, { rank }) {
      const top = 7400, h = r => Math.max(1, Math.round(r / top * 44)), y = 48 - h(rank), grow = out(u / .9);
      IIT.forEach((s, i) => { const c = chance(rank, s), H1 = Math.round(h(s[4]) * grow), x = 2 + i * 2; rect(x, 49 - H1, 1, H1, { Safe: 1, Likely: 1, Reach: .34 }[c] || .07, c === 'Safe' ? 1 : 0); });
      for (let x = 1; x < 49; x += 2) if (V[y * N + x] < .5) dot(x, y, .4, 1); text('RANK', 2, 2); text(rank, 2, 9, 2, 1, 1); return u < 1.1;
    },
    heat(u, { hour }) {
      const k = (hour - 5) / 16, f = HEAT[Math.round(hour) - 5], hot = tooHot(Math.round(hour)), x = 5 + 40 * k, y = 25 - Math.sin(k * Math.PI) * 15.5, r = 3.2 + (f - 32) / 16 * 1.6, grow = out(u / .8);
      disc(x, y, r, 1, 1); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + k * 3; line(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2), x + Math.cos(a) * (r + 2.6 + r * .22), y + Math.sin(a) * (r + 2.6 + r * .22), 1.2, 1, 1); }
      const s = Math.round(f) + '°'; text(s, Math.round(27.5 + (.5 - k) * 12 - wide(s, 2) / 2), 22, 2, 1, hot ? 1 : 0);
      HEAT.forEach((v, i) => { const h = Math.round((3 + (v - 32) / 16.5 * 11) * grow), now = i === Math.round(hour) - 5; rect(i * 3, 49 - h, 2, h, now ? 1 : .3, tooHot(i + 5) ? 1 : 0); }); return u < 1;
    },
    ember(u) {
      const F = scenes.heat_ ||= new Float32Array(N * (N + 2)), old = scenes.was ?? 0, n = Math.min(3, Math.floor(u * 30) - Math.floor(old * 30)); scenes.was = u;
      for (let k = 0; k < (n < 0 || u > 90 ? 40 : n); k++) { for (let x = 0; x < N; x++) F[(N + 1) * N + x] = Math.random() < .62 ? 1 : .2; for (let y = 0; y <= N; y++) for (let x = 0; x < N; x++) F[y * N + x] = Math.max(0, (F[(y + 1) * N + clamp(x - 1, 0, N - 1)] + F[(y + 1) * N + x] * 1.4 + F[(y + 1) * N + clamp(x + 1, 0, N - 1)] + F[Math.min(N + 1, y + 2) * N + x]) / 4.4 - Math.random() * .042); }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = F[y * N + x]; dot(x, y, clamp(v * 1.7), v < .52 ? 1 : 0); }
      for (const [s, y, k] of [['FORGE', 6, 2], ['2.0', 20, 4]]) { const w = wide(s, k), l = Math.round((N - w) / 2); wipe(l - 2, y - 2, w + 4, 5 * k + 4); text(s, l, y, k, 1, k > 2 ? 1 : 0); }
      return true;
    },
    mistake(u, { from, at, wrong }) {
      const X = i => 1 + i * 10, Y = i => 41 - i * 6, k = clamp(u / (wrong ? .95 : .7)), done = at > 4;
      DAYS.forEach((d, i) => { const on = i === at || done; rect(X(i), Y(i), 8, N - Y(i), on ? 1 : .16); const s = String(d); text(s, X(i) + Math.round((8 - wide(s)) / 2), 44, 1, on ? 0 : 1); });
      const a = Math.min(from, 4), b = Math.min(at, 4), x = X(a) + 4 + (X(b) - X(a)) * ease(k), lift = wrong ? 10 : 13, y = Y(a) - 3.5 + (Y(b) - Y(a)) * k - Math.sin(k * Math.PI) * lift - (k === 1 ? Math.abs(Math.sin(clamp((u - (wrong ? .95 : .7)) / .3) * Math.PI)) * 2.5 : 0);
      if (!done || k < 1) disc(x, done ? y - k * 6 : y, 3.6, 1, 1); if (done) { const p = ease((u - .5) / .25), q = ease((u - .7) / .3); if (p) line(5, 15, 5 + 7 * p, 15 + 7 * p, 4.4, 1, 1); if (q) line(12, 22, 12 + 16 * q, 22 - 16 * q, 4.4, 1, 1); } return u < 1.4;
    },
    autosub(u, { done }) {
      const p = done ? ease(u / 1.7) * 54 - 2 : -1; for (let i = 0; i < 25; i++) { const x = 1 + i * 2, e = .3 + .7 * Math.abs(Math.sin(i * .52 + .6)) * (.55 + .45 * hash(i, 2)), a = 11 * e * (done ? 1 : .8 + .2 * Math.sin(Math.min(u, 4.2) * 7.5 + i * .9)), past = x < p, h = Math.max(1, Math.round(past ? a * .55 : a)); rect(x, 14 - h, 1, h * 2, past ? .3 : 1); }
      if (done && p < 50) rect(p, 0, 1, 29, 1, 1); [['NO MORE', 1], ['TYPING', 18], ['CAPTIONS', 34]].forEach(([s, at], i) => { const n = Math.floor((p - at) / 2.2); if (n > 0) text(s.slice(0, n), Math.round((N - wide(s)) / 2), 29 + i * 7, 1, 1, i ? 0 : 1); }); return u < (done ? 2 : 4.2);
    }
  };

  // Turns a canvas into a board. "rest" is the picture it shows when nobody touches it.
  class Board {
    constructor(cv, name, rest, hot = HOT) { this.cv = cv; this.hot = hot; this.open = this.r = 0; this.g = cv.getContext('2d', { alpha: false }); this.v = new Float32Array(N * N); this.h = new Float32Array(N * N); this.speed = Float32Array.from({ length: N * N }, (_, i) => 9 + 17 * hash(i % N, i / N | 0)); this.show(name, rest); this.near = null; this.busy = true; }
    show(name, state) { this.scene = scenes[name]; this.state = state; this.at = null; this.busy = true; }
    set(state) { this.state = { ...this.state, ...state }; this.at = null; this.busy = true; }
    move(state) { this.state = { ...this.state, ...state }; this.busy = true; } // a slider moves without starting over
    size(css, dpr) {
      const was = this.c; this.c = Math.max(1, Math.floor(css / N * dpr + .02)); const s = this.c * N / dpr; if (this.c === was && this.wide === s) return s; this.wide = s; this.cv.width = this.cv.height = this.c * N; this.cv.style.width = this.cv.style.height = s + 'px'; this.busy = true;
      const b = this.back = document.createElement('canvas'), g = b.getContext('2d'), c = this.c, d = Math.max(1, Math.round(c * .12)); b.width = b.height = c * N; g.fillStyle = INK; g.fillRect(0, 0, c * N, c * N); g.fillStyle = '#4b4946';
      for (let i = 0; i < N * N; i++) g.fillRect(i % N * c + (c - d >> 1), (i / N | 0) * c + (c - d >> 1), d, d); // the unlit dots
      if (this.img) this.photo(this.img); return s; }
    // A picture of the real app, cut to the size of the board
    photo(img) { this.img = img; const n = this.c * N, a = this.shot = document.createElement('canvas'), k = Math.max(n / img.naturalWidth, n / img.naturalHeight), g = a.getContext('2d'); a.width = a.height = n; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, img.naturalWidth * k, img.naturalHeight * k); this.busy = true; }
    draw(t, dt, still) {
      const to = this.shot ? this.open : 0, r = this.r; this.r = still ? to : r + clamp(to - r, -dt / .5, dt / .5); this.at ??= t; if (!this.busy && !this.near && this.r === r) return;
      if (this.r === 1) { this.g.drawImage(this.shot, 0, 0); this.busy = false; return; } V.fill(0); H.fill(0);
      const more = this.scene(still ? 99 : t - this.at, this.state), m = this.near; let moving = false;
      if (m) for (let y = Math.max(0, m.y - 6 | 0); y < Math.min(N, m.y + 7); y++) for (let x = Math.max(0, m.x - 6 | 0); x < Math.min(N, m.x + 7); x++) { const i = y * N + x, w = Math.exp(-((x - m.x) ** 2 + (y - m.y) ** 2) / 9); if (V[i] < .2) V[i] = Math.max(V[i], .3 * w); }
      const { g, c, v, h, speed } = this, gap = c < 4 ? 0 : Math.max(1, Math.round(c * .1)); g.drawImage(this.back, 0, 0);
      for (let i = 0; i < v.length; i++) {
        const d = V[i] - v[i]; if (Math.abs(d) > .004) { v[i] += still ? d : d * (1 - Math.exp(-dt * speed[i])); moving = true; } else v[i] = V[i];
        if (V[i] > .03 && H[i] !== h[i] && (v[i] < .55 || Math.abs(d) < .3)) h[i] = H[i];
      }
      for (const hot of [0, 1]) { g.fillStyle = hot ? this.hot : PAPER; for (let i = 0; i < v.length; i++) if (v[i] >= .012 && h[i] === hot) { const s = Math.max(1, Math.round(Math.sqrt(v[i]) * (c - gap))); g.fillRect(i % N * c + (c - s >> 1), (i / N | 0) * c + (c - s >> 1), s, s); } }
      // Square by square, the board turns into the picture
      if (this.r) for (let i = 0; i < N * N; i++) { const x = i % N, y = i / N | 0, q = clamp(this.r * 1.6 - hash(x + 5, y + 9) * .6); if (q > 0) { const s = Math.ceil(q * c), o = c - s >> 1; g.drawImage(this.shot, x * c + o, y * c + o, s, s, x * c + o, y * c + o, s, s); } }
      this.busy = more || moving;
    }
  }
  return { Board, IIT, chance, HEAT, tooHot, EXAMS, DAYS, N };
})();
