'use strict';
// The people my projects are for, drawn with a few outlined shapes and then shown as squares like everything else.
const Crowd = (() => {
  const INK = '#0B0B0B', TAU = Math.PI * 2;
  // One person, 100 units tall, feet at 0,0. d is the way they walk, f how far through a step they are.
  function person(g, p, d, f, o) {
    const line = (pts, w, c) => { for (const [k, s] of [[w + o * 2, INK], [w, c]]) { g.strokeStyle = s; g.lineWidth = k; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); } };
    const part = (c, draw) => { g.beginPath(); draw(); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = o; g.stroke(); };
    const oval = (x, y, a, b, c) => part(c, () => g.ellipse(x, y, a, b, 0, 0, TAU)), box = (x, y, w, h, r, c) => part(c, () => g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h));
    const step = Math.sin(f), bob = Math.abs(Math.cos(f)) * 1.2, long = p.wear === 'kurta' || p.wear === 'saree';
    g.lineCap = g.lineJoin = 'round'; g.save(); g.translate(0, -bob);
    const leg = (x, s) => { const k = Math.max(0, Math.sin(f * 1 + (s > 0 ? 1.1 : 1.1 + Math.PI))) * 5, a = s * step * 11 * d; line([[x, -46], [x + a * .45 + k * .5 * d, -24], [x + a - k * .9 * d, -1 - k * .5 + bob]], 6.4, p.legs || '#23262e'); line([[x + a - k * .9 * d, -.6 - k * .5 + bob], [x + a - k * .9 * d + 4 * d, -.6 - k * .5 + bob]], 3.4, p.shoes || '#3a2a20'); };
    const arm = (x, s, to) => { const a = s * step * 8 * d, h = to || [x * 1.06 + a, -46], e = to ? [(x + h[0]) / 2 + x * .32, (h[1] - 72) / 2 + 5] : [x * 1.12 + a * .4, -59]; line([[x, -72], e], 5.4, p.top); line([e, h], 4.6, p.sleeve ? p.top : p.skin); return h; };
    if (p.back) p.back({ g, box, oval, line, part, d });
    if (p.hair === 'long') part(p.hairc, () => { g.moveTo(-10, -92); g.quadraticCurveTo(-14, -74, -11, -66); g.lineTo(11, -66); g.quadraticCurveTo(14, -74, 10, -92); });
    if (p.hair === 'braids') for (const s of [-1, 1]) line([[s * 9, -84], [s * 12, -74], [s * 11, -62 + step]], 3.6, p.hairc);
    leg(-4.4, 1); leg(4.4, -1); const far = -d * 11, near = d * 11; arm(far, 1, p.farHand);
    part(p.top, () => { const hem = long ? -20 : -43; g.moveTo(-12.5, -73); g.quadraticCurveTo(-11, -77.5, -4, -78); g.lineTo(4, -78); g.quadraticCurveTo(11, -77.5, 12.5, -73); g.lineTo(long ? 11 : 10.4, -54); g.lineTo(long ? 13 : 10.8, hem); g.lineTo(long ? -13 : -10.8, hem); g.lineTo(long ? -11 : -10.4, -54); g.closePath(); });
    if (p.front) p.front({ g, box, oval, line, part, d, step });
    line([[0, -80], [0, -76]], 5, p.skin);
    oval(-d * .4 - 8.6, -88, 2, 2.6, p.skin); oval(-d * .4 + 8.6, -88, 2, 2.6, p.skin); oval(0, -89, 8.8, 10.2, p.skin);
    const x = d * 1.8, dot = (a, b, r) => { g.fillStyle = INK; g.beginPath(); g.arc(a, b, r, 0, TAU); g.fill(); };
    dot(x - 3.3, -89, 1.15); dot(x + 3.3, -89, 1.15); g.strokeStyle = INK; g.lineWidth = o * .7; g.beginPath(); g.moveTo(x - 5, -92.4); g.lineTo(x - 2, -92.8); g.moveTo(x + 2, -92.8); g.lineTo(x + 5, -92.4); g.moveTo(x + d * .6, -88); g.lineTo(x + d * 1.6, -86); g.stroke();
    g.beginPath(); g.arc(x, -85.4, 2.9, .25, Math.PI - .25); g.stroke();
    if (p.beard) part(p.hairc, () => { g.moveTo(-8.4, -87); g.quadraticCurveTo(-8, -77, 0, -77.4); g.quadraticCurveTo(8, -77, 8.4, -87); g.quadraticCurveTo(4, -83.4, x, -84.4); g.quadraticCurveTo(-4, -83.4, -8.4, -87); });
    if (p.tache) part(p.hairc, () => { g.moveTo(x - 4.4, -84.2); g.quadraticCurveTo(x, -87.6, x + 4.4, -84.2); g.quadraticCurveTo(x, -84.6, x - 4.4, -84.2); });
    if (p.hair !== 'none') part(p.hairc, () => { g.moveTo(-9.3, -89); g.quadraticCurveTo(-11, -101.5, 0, -101); g.quadraticCurveTo(11, -101.5, 9.3, -89); g.quadraticCurveTo(7.6, -95.6, d * 3.4, -95.4); g.quadraticCurveTo(-6.6, -95.6, -9.3, -89); });
    if (p.hair === 'bun') oval(-d * 6, -101, 4.4, 3.8, p.hairc);
    if (p.hair === 'curly') for (let i = 0; i < 6; i++) oval(-8 + i * 3.2, -98 - Math.sin(i / 5 * Math.PI) * 4, 3, 3, p.hairc);
    if (p.glasses) { g.strokeStyle = INK; g.lineWidth = o * .8; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * 3.5, -89, 2.9, 0, TAU); g.stroke(); } }
    if (p.hat) p.hat({ g, box, oval, line, part, d }); const h = arm(near, -1, p.nearHand); if (p.held) p.held({ g, box, oval, line, part, d, h, step });
    g.restore();
  }
  const HOT = '#FF5000', at = (d, x) => d * x, brown = '#a9714a', dark = '#7a4a2e', fair = '#c98f66', black = '#17130f';
  const front = d => [
    { skin: brown, hair: 'curly', hairc: black, top: '#8f949c', sleeve: 1, glasses: 1, nearHand: [at(d, 5), -57], back: q => q.box(-15, -76, 30, 34, 6, '#3d4c7a'), front: q => { q.line([[-7, -76], [-7, -50]], 1.6, '#3d4c7a'); q.line([[7, -76], [7, -50]], 1.6, '#3d4c7a'); }, hat: q => { q.g.strokeStyle = HOT; q.g.lineWidth = 2.4; q.g.beginPath(); q.g.arc(0, -90, 11, Math.PI, 0); q.g.stroke(); q.box(-12.6, -92, 4.4, 8, 2, HOT); q.box(8.2, -92, 4.4, 8, 2, HOT); }, held: q => { q.box(q.h[0] - 7, q.h[1] - 9, 15, 11, 1, '#efedea'); q.box(q.h[0] - 7, q.h[1] - 6, 15, 3, 0, HOT); } },
    { skin: fair, hair: 'braids', hairc: black, top: '#f7f5f0', legs: '#2d3a5e', front: q => { q.part(HOT, () => { q.g.moveTo(-2, -77); q.g.lineTo(2, -77); q.g.lineTo(2.6, -58); q.g.lineTo(0, -54); q.g.lineTo(-2.6, -58); q.g.closePath(); }); }, nearHand: [at(d, 3), -60], held: q => q.box(q.h[0] - 8, q.h[1] - 8, 16, 14, 1, '#4d6a57') },
    { skin: dark, hair: 'short', hairc: black, tache: 1, top: '#fbfaf6', nearHand: [at(d, 17), -80], front: q => { q.box(-8.6, -68, 17.2, 30, 2, '#23262e'); }, held: q => { q.line([[q.h[0] - 12, q.h[1] - 2], [q.h[0] + 12, q.h[1] - 2]], 1.8, '#c9c5bb'); for (const x of [-7, 0, 7]) q.part(HOT, () => { q.g.moveTo(q.h[0] + x - 2.7, q.h[1] - 11); q.g.lineTo(q.h[0] + x + 2.7, q.h[1] - 11); q.g.lineTo(q.h[0] + x + 2, q.h[1] - 3.6); q.g.lineTo(q.h[0] + x - 2, q.h[1] - 3.6); q.g.closePath(); }); } },
    { skin: dark, hair: 'short', hairc: black, top: '#b9c0c4', beard: 1, front: q => { q.part(HOT, () => { q.g.moveTo(-12, -74); q.g.lineTo(-5, -77); q.g.lineTo(-3, -50); q.g.lineTo(-10.6, -43); q.g.closePath(); }); q.part(HOT, () => { q.g.moveTo(12, -74); q.g.lineTo(5, -77); q.g.lineTo(3, -50); q.g.lineTo(10.6, -43); q.g.closePath(); }); }, hat: q => { q.part('#f2c230', () => { q.g.moveTo(-11, -93); q.g.quadraticCurveTo(-11, -106, 0, -106); q.g.quadraticCurveTo(11, -106, 11, -93); q.g.closePath(); }); q.line([[-12.5, -93], [12.5, -93]], 1.4, '#f2c230'); }, nearHand: [at(d, 15), -62], held: q => { q.line([[q.h[0], -100], [q.h[0], -30]], 2, '#a07b4f'); q.part('#9aa2a6', () => { q.g.moveTo(q.h[0] - 5, -112); q.g.lineTo(q.h[0] + 5, -112); q.g.lineTo(q.h[0] + 5, -101); q.g.quadraticCurveTo(q.h[0], -96, q.h[0] - 5, -101); q.g.closePath(); }); } },
    { skin: brown, hair: 'bun', hairc: '#b9b5ae', glasses: 1, wear: 'saree', top: '#7b3f61', front: q => q.part('#d9b45b', () => { q.g.moveTo(q.d * 11, -76); q.g.lineTo(q.d * 4, -78); q.g.lineTo(-q.d * 12, -40); q.g.lineTo(-q.d * 12, -30); q.g.closePath(); }), nearHand: [at(d, 6), -56] }
  ];
  const back = d => [
    { skin: dark, hair: 'none', hairc: black, tache: 1, wear: 'kurta', top: '#f1ede2', legs: '#efe9dc', hat: q => { q.part(HOT, () => { q.g.moveTo(-10.6, -91); q.g.quadraticCurveTo(-14, -107, 0, -107); q.g.quadraticCurveTo(14, -107, 10.6, -91); q.g.quadraticCurveTo(0, -98, -10.6, -91); }); q.line([[-9, -97], [8, -103]], .8, HOT); }, nearHand: [at(d, 10), -70], held: q => { q.line([[q.h[0] + 9 * q.d, -58], [q.h[0] - 26 * q.d, -88]], 1.8, '#8a6a42'); q.line([[q.h[0] - 26 * q.d, -88], [q.h[0] - 30 * q.d, -78]], 2.6, '#9aa2a6'); } },
    { skin: brown, hair: 'short', hairc: black, top: '#d8422a', back: q => q.box(-q.d * 11 - 11, -80, 22, 26, 2, HOT), hat: q => { q.part('#23262e', () => { q.g.moveTo(-9.4, -94); q.g.quadraticCurveTo(-9, -104, 0, -104); q.g.quadraticCurveTo(9, -104, 9.4, -94); q.g.closePath(); }); q.line([[q.d * 6, -94], [q.d * 14, -93]], 1.8, '#23262e'); } },
    { skin: fair, hair: 'short', hairc: '#3a2a1f', beard: 1, top: '#39435c', sleeve: 1, nearHand: [at(d, 9), -66], held: q => q.box(q.h[0] - 1.8 + q.d * 2, q.h[1] - 8, 4.6, 8, 1, '#0b0b0b') },
    { skin: brown, hair: 'short', hairc: black, top: '#e8c34a', legs: '#4f6f8f', small: .66, nearHand: [at(d, 12), -78], held: q => { q.g.strokeStyle = INK; q.g.lineWidth = 1; q.g.beginPath(); q.g.moveTo(...q.h); q.g.quadraticCurveTo(q.h[0] - 4, -100, q.h[0], -118); q.g.stroke(); q.oval(q.h[0], -130, 10, 12, HOT); } },
    { skin: brown, hair: 'long', hairc: black, wear: 'saree', top: '#2f6b62', front: q => q.part('#e9d9b0', () => { q.g.moveTo(q.d * 11, -76); q.g.lineTo(q.d * 5, -78); q.g.lineTo(-q.d * 12, -44); q.g.lineTo(-q.d * 12, -34); q.g.closePath(); }), held: q => { q.line([[q.h[0], q.h[1]], [q.h[0], q.h[1] + 6]], .8, '#8a6a42'); q.box(q.h[0] - 6, q.h[1] + 6, 12, 14, 1, '#d8cdb8'); } },
    { skin: fair, hair: 'curly', hairc: '#2a1c14', top: '#23262e', sleeve: 1, nearHand: [at(d, 11), -84], farHand: [at(d, 9), -82], held: q => { q.box(q.h[0] - 7, q.h[1] - 9, 14, 10, 1.5, '#4a4f58'); q.oval(q.h[0] + q.d * 8.5, q.h[1] - 4, 3.6, 3.6, '#9aa2a6'); } },
    { skin: dark, hair: 'long', hairc: black, top: '#efedea', legs: '#5c6f9a', nearHand: [at(d, 9), -66], held: q => { q.box(q.h[0] - 2.6, q.h[1] - 8, 5.2, 9, .6, '#efedea'); q.box(q.h[0] - 2.6, q.h[1] - 5, 5.2, 3.4, 0, HOT); } }
  ];
  const rows = [{ list: back(-1), d: -1, v: 24, tall: .60, foot: .985, seed: .17 }, { list: front(1), d: 1, v: 34, tall: .8, foot: 1.47, seed: .55 }];
  rows.forEach(r => { r.c = document.createElement('canvas'); r.g = r.c.getContext('2d'); });
  // Draws one row: 0 walks behind me, 1 walks in front.
  // H is the height of the scene, which goes on a little below that, to T.
  return (n, W, H, T, t, k) => {
    const r = rows[n], { c, g } = r, w = Math.round(W * k), h = Math.round(T * k);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else g.clearRect(0, 0, w, h);
    g.save(); g.scale(k, k);
    const size = H * r.tall / 100, gap = Math.max(W / r.list.length, size * 38), L = gap * r.list.length;
    r.list.forEach((p, i) => {
      const v = r.v * (1 + .16 * Math.sin(i * 2.4 + n)), x = ((((i + r.seed) * gap + r.d * v * t) % L) + L) % L - (L - W) / 2, s = size * (p.small || 1);
      if (x < -size * 34 || x > W + size * 34) return;
      g.save(); g.translate(x, H * r.foot); g.scale(s, s); person(g, p, r.d, x / s * .16, 7 / s / 3 + .55); g.restore();
    });
    g.restore(); return c;
  };
})();
