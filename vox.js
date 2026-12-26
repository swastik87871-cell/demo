'use strict';
// A tiny voxel engine. Everything it draws is made of cubes, so a figure can fall apart into squares and build itself again.
const Vox = canvas => {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const SOLID_V = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 c;layout(location=3) in vec3 v;
layout(location=4) in vec4 at;layout(location=5) in vec4 fx;uniform mat4 vp,m;uniform vec3 boom;uniform vec2 push;out vec4 col;out vec3 nor,loc,ax;out float hot;
float h(vec3 a){return fract(sin(dot(a,vec3(12.9898,78.233,37.719)))*43758.5453);}
vec3 turn(vec3 a){return vec3(a.x*fx.x+a.z*fx.y,a.y,a.z*fx.x-a.x*fx.y);}
void main(){vec3 k=v+.5;float b=clamp((boom.x+fx.z)*1.5-h(v)*.5,0.,1.);vec4 w=m*vec4(turn(k+(p-k)*(1.-b*.22))*at.w+at.xyz,1.);
w.xyz+=vec3(h(v+1.7)-.5,h(v+3.1)*.8-.15,h(v+5.3)-.5)*boom.y*b-vec3(0.,boom.z*b*b,0.);
nor=mat3(m)*turn(n);loc=p;ax=abs(n);col=c;hot=fx.w;gl_Position=vp*w;gl_Position.xy+=push*gl_Position.w;}`;
  const SOLID_F = `#version 300 es
precision highp float;in vec4 col;in vec3 nor,loc,ax;in float hot;uniform vec4 tint;uniform vec3 fog,haze;uniform float holo,time,alpha;out vec4 o;
void main(){vec3 n=normalize(nor),g=abs(fract(loc+.5)-.5)+ax;float e=min(min(g.x,g.y),g.z),d=max(dot(n,normalize(vec3(-.5,.8,.62))),0.);
vec3 c=col.rgb*(.8+.44*d+.1*n.y)*mix(.62,1.,col.a);
c*=mix(.89,1.,smoothstep(0.,fwidth(e)*1.4+.02,e));c=mix(mix(c,tint.rgb,tint.a),vec3(1.),hot);
if(holo>0.){vec3 f=.56+.44*cos(6.2832*(dot(gl_FragCoord.xy,vec2(1.1,.7))/330.+n.x*.3+time*.16+vec3(0.,.36,.62)));float l=dot(c,vec3(.35,.5,.15));c=mix(c,f*(.5+l*.9),holo);c*=1.-.22*holo*step(.5,fract(gl_FragCoord.y/5.-time*3.));}
if(fog.z>0.)c=mix(c,haze,smoothstep(fog.x,fog.y,gl_FragCoord.z/gl_FragCoord.w)*fog.z);
o=vec4(c*alpha,alpha);}`;
  const FLAT_V = `#version 300 es
layout(location=0) in vec2 p;layout(location=1) in vec4 c;uniform vec2 view;out vec4 col;void main(){col=c;gl_Position=vec4(p/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
  const FLAT_F = `#version 300 es
precision mediump float;in vec4 col;out vec4 o;void main(){o=vec4(col.rgb*col.a,col.a);}`;
  let solid, flat, quads, copies; const made = new Map(), crowds = new Map(), ONE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const program = (v, f) => {
    const p = gl.createProgram(), u = {};
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.linkProgram(p); return { p, u: k => u[k] ??= gl.getUniformLocation(p, k) };
  };
  const setup = () => { solid = program(SOLID_V, SOLID_F); flat = program(FLAT_V, FLAT_F); quads = copies = null; made.clear(); crowds.clear(); gl.vertexAttrib4f(5, 1, 0, 0, 0); };   // a model that is drawn once: not turned, not exploded, no flash
  setup();

  // One corner of a cube takes 16 bytes: where it is, which way it faces, its colour with the shade of its neighbours, and its cube.
  const SIDES = [[1, 0, 0, 0, 1, 0, 0, 0, 1], [-1, 0, 0, 0, 0, 1, 0, 1, 0], [0, 1, 0, 0, 0, 1, 1, 0, 0], [0, -1, 0, 1, 0, 0, 0, 0, 1], [0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, -1, 0, 1, 0, 1, 0, 0]];
  // A grid of numbers says where a cube is. Asking the model itself, by text key, took three times as long on a phone.
  const grid = new Uint8Array(1 << 24), at = (x, y, z) => (x + 128) << 16 | (y + 128) << 8 | z + 128;
  const build = model => {
    const cubes = Array.from(model, ([key, color]) => [...key.split(',').map(Number), color]), bytes = new Int8Array(cubes.length * 384), index = new Uint32Array(cubes.length * 36); let n = 0, o = 0, k = 0;
    for (const [x, y, z] of cubes) grid[at(x, y, z)] = 1;
    for (const [x, y, z, color] of cubes) for (const [a, b, c, ux, uy, uz, vx, vy, vz] of SIDES) {
      const X = x + a, Y = y + b, Z = z + c; if (grid[at(X, Y, Z)]) continue; const shade = [0, 0, 0, 0];
      for (let e = 0; e < 4; e++) {
        const i = e === 1 || e === 2 ? 1 : 0, j = e > 1 ? 1 : 0, s = i ? 1 : -1, t = j ? 1 : -1, p = grid[at(X + ux * s, Y + uy * s, Z + uz * s)], q = grid[at(X + vx * t, Y + vy * t, Z + vz * t)], r = grid[at(X + ux * s + vx * t, Y + uy * s + vy * t, Z + uz * s + vz * t)], light = p && q ? 0 : 3 - p - q - r;
        shade[e] = light; bytes[o] = x + Math.max(a, 0) + ux * i + vx * j; bytes[o + 1] = y + Math.max(b, 0) + uy * i + vy * j; bytes[o + 2] = z + Math.max(c, 0) + uz * i + vz * j; bytes[o + 4] = a; bytes[o + 5] = b; bytes[o + 6] = c; bytes[o + 8] = color >> 16; bytes[o + 9] = color >> 8; bytes[o + 10] = color; bytes[o + 11] = light * 85; bytes[o + 12] = x; bytes[o + 13] = y; bytes[o + 14] = z; o += 16;
      }
      const f = shade[0] + shade[2] >= shade[1] + shade[3] ? 0 : 1; index[k] = index[k + 3] = n + f; index[k + 1] = n + 1 + f; index[k + 2] = index[k + 4] = n + 2 + f; index[k + 5] = n + (3 + f) % 4; k += 6; n += 4;
    }
    for (const [x, y, z] of cubes) grid[at(x, y, z)] = 0;
    return { bytes: bytes.slice(0, o), index: index.slice(0, k) };
  };
  const upload = (mesh, crowd) => {
    const a = gl.createVertexArray(); gl.bindVertexArray(a);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, mesh.bytes, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
    [[3, gl.BYTE, false, 0], [3, gl.BYTE, false, 4], [4, gl.UNSIGNED_BYTE, true, 8], [3, gl.BYTE, false, 12]].forEach(([n, t, unit, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, unit, 16, at); });
    if (crowd) { gl.bindBuffer(gl.ARRAY_BUFFER, copies ??= gl.createBuffer()); for (const i of [4, 5]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 4) * 16); gl.vertexAttribDivisor(i, 1); } }
    gl.bindVertexArray(null); (crowd ? crowds : made).set(mesh, a); return a;
  };
  return {
    gl, canvas, build, restore: setup, lost: () => gl.isContextLost(),
    begin(w, h, dpr, bg) {
      const W = Math.round(w * dpr), H = Math.round(h * dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H); gl.clearColor(...(bg || [0, 0, 0, 0])); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    },
    // Flat squares in screen pixels: [x, y, size, r, g, b, a, turn]
    squares(list, w, h) {
      if (!list.length) return; const d = new Float32Array(list.length * 36); let k = 0;
      for (const [x, y, s, r, g, b, a, t = 0] of list) { const c = Math.cos(t) * s / 2, q = Math.sin(t) * s / 2; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { d.set([x + i * c - j * q, y + i * q + j * c, r, g, b, a], k); k += 6; } }
      if (!quads) { quads = { a: gl.createVertexArray(), b: gl.createBuffer() }; gl.bindVertexArray(quads.a); gl.bindBuffer(gl.ARRAY_BUFFER, quads.b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8); }
      gl.disable(gl.DEPTH_TEST); gl.useProgram(flat.p); gl.uniform2f(flat.u('view'), w, h); gl.bindVertexArray(quads.a); gl.bindBuffer(gl.ARRAY_BUFFER, quads.b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, list.length * 6);
    },
    scene(vp, { boom = [0, 0, 0], holo = 0, time = 0, alpha = 1, tint = [0, 0, 0, 0], fog = [0, 1, 0], haze = [0, 0, 0] } = {}) { gl.useProgram(solid.p); gl.enable(gl.DEPTH_TEST); gl.uniformMatrix4fv(solid.u('vp'), false, vp); gl.uniform3fv(solid.u('boom'), boom); gl.uniform1f(solid.u('holo'), holo); gl.uniform1f(solid.u('time'), time); gl.uniform1f(solid.u('alpha'), alpha); gl.uniform4fv(solid.u('tint'), tint); gl.uniform3fv(solid.u('fog'), fog); gl.uniform3fv(solid.u('haze'), haze); gl.uniform2f(solid.u('push'), 0, 0); },
    tint(t) { gl.uniform4fv(solid.u('tint'), t); },
    // A flat copy of a figure, drawn all around it, makes the white edge of a sticker
    edge(draw, px, w, h, color = [.98, .97, .95, 1], behind = 0) { if (behind) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(0, behind); } else gl.disable(gl.DEPTH_TEST); gl.uniform4fv(solid.u('tint'), color); for (let i = 0; i < 8; i++) { gl.uniform2f(solid.u('push'), Math.cos(i * Math.PI / 4) * px * 2 / w, Math.sin(i * Math.PI / 4) * px * 2 / h); draw(); } gl.uniform2f(solid.u('push'), 0, 0); gl.uniform4f(solid.u('tint'), 0, 0, 0, 0); gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.DEPTH_TEST); },
    draw(mesh, m) { gl.bindVertexArray(made.get(mesh) || upload(mesh)); gl.uniformMatrix4fv(solid.u('m'), false, m); gl.drawElements(gl.TRIANGLES, mesh.index.length, gl.UNSIGNED_INT, 0); },
    // The same model n times in one go. Each copy takes 8 numbers: x, y, z, size, cosine and sine of its turn, how far it has exploded, how white it flashes.
    many(mesh, list, n) { if (!n) return; gl.bindVertexArray(crowds.get(mesh) || upload(mesh, true)); gl.bindBuffer(gl.ARRAY_BUFFER, copies); gl.bufferData(gl.ARRAY_BUFFER, list, gl.DYNAMIC_DRAW, 0, n * 8); gl.uniformMatrix4fv(solid.u('m'), false, ONE); gl.drawElementsInstanced(gl.TRIANGLES, mesh.index.length, gl.UNSIGNED_INT, 0, n); },
    drop(mesh) { const a = made.get(mesh); if (a) { gl.deleteVertexArray(a); made.delete(mesh); } }
  };
};

// Just enough matrix maths. Column first, like WebGL wants it.
const M = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  move: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]), size: (x, y = x, z = x) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]),
  rx: a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
  ry: a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
  rz: a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  all: (...list) => list.reduce(M.mul),
  // Puts a figure with its feet at one point of the screen (pixels), seen a little from above.
  screen(x, y, s, w, h, down = .16, far = 150) { const a = x * 2 / w - 1, b = 1 - y * 2 / h; return M.mul(new Float32Array([2 * s / w, 0, 0, 0, 0, 2 * s / h, 0, 0, -a / far, -b / far, -1 / 260, -1 / far, a, b, 0, 1]), M.rx(down)); },
  lens(fov, aspect, near, far) { const f = 1 / Math.tan(fov / 2); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]); }
};

// Mini me. One unit is one cube; it is about 34 cubes tall.
// Decides how sharp to draw. A slow computer gets a coarser picture, step by step. If all steps together change nothing, it isn't the drawing: a phone that saves battery shows 30 pictures a second whatever we do. Then back to sharp.
const Pace = (limit, step, least) => {
  let size = 1, sum = 0, n = 0, first = 0, rest = 0, wait = 30;
  return {
    get size() { return size; },
    // Takes the seconds one picture needed. True means: the size has changed.
    took(t) {
      sum += Math.min(t, .06); if (++n < 40) return false; const mean = sum / n; sum = n = 0;
      if (rest-- > 0) return false; if (mean < limit) { first = 0; return false; }
      if (size === 1) first = mean; if (size * step >= least) { size *= step; return true; }
      const same = mean < .05 && Math.abs(mean / first - 1) < .05; first = 0; if (same) { size = 1; rest = wait *= 2; } return same;
    }
  };
};
const Mini = (() => {
  const C = { skin: 0xd09c77, shade: 0xb3805b, blush: 0xe09176, hair: [0x26232d, 0x35303d, 0x474152, 0x201d25], navy: 0x314b9c, navy2: 0x273d7d, lapel: 0x5673d0, tee: 0x0d0d11, hot: 0xff5000, lime: 0xc9ff2e, paper: 0xf4f1ea, ink: 0x0b0b0b, violet: 0x5b2bff, pink: 0xff8ad1, sky: 0x2fd9ff, gold: 0xffc21c, wood: 0xb9793f, steel: 0x9aa3b5 };
  const rnd = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  const clay = f => { const m = new Map(), put = (x, y, z, c) => { c = typeof c === 'function' ? c(x, y, z) : c; c === null || c === undefined ? m.delete(x + ',' + y + ',' + z) : m.set(x + ',' + y + ',' + z, c); }; f(put, (x0, y0, z0, x1, y1, z1, c) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, c); }); return m; };
  const art = (rows, colors, z = 0) => clay(put => rows.forEach((r, j) => [...r].forEach((c, i) => c !== '.' && put(i - (r.length >> 1), rows.length - 1 - j, z, colors[c]))));

  const head = clay((put, box) => {
    box(-6, 1, -5, 5, 10, 4, C.skin); box(-5, 0, -4, 4, 0, 4, C.shade); box(-2, -2, -3, 1, -1, 2, C.shade);
    for (const x of [-6, 5]) for (let y = 1; y < 11; y++) { put(x, y, -5, null); put(x, y, 4, null); if (y < 3) for (let z = -5; z < 5; z++) put(x, y, z, null); }
    put(-1, 4, 5, C.blush); put(0, 4, 5, C.blush); put(-1, 5, 5, C.skin); put(0, 5, 5, C.skin); // nose
    for (const x of [-5, -4, 3, 4]) put(x, 3, 4, C.blush);
    for (const x of [-7, 6]) box(x, 3, -1, x, 6, 1, C.skin); // ears
  });
  const curls = clay(put => {
    for (let x = -10; x < 10; x++) for (let y = 1; y < 20; y++) for (let z = -9; z < 9; z++) {
      const k = .87 + .3 * rnd(Math.floor(x / 2), Math.floor(y / 2) + 40, Math.floor(z / 2)), a = (x + .5) / (8.3 * k), b = (y - 9.2) / (7.2 * k), c = (z + .9) / (7.7 * k);
      if (a * a + b * b + c * c > 1) continue; const front = z > 1, side = x < -6 || x > 5;
      if (y < 9 && front && !side) { const lock = x > -5 && x < 1 ? 8 : x < 4 ? 9 : 8; if (y < lock) continue; } // the fringe falls to one side
      if (side && y < (z > 2 ? 8 : 6)) continue; if (y < 2 || (y < 3 && z > -4)) continue; if (!side && z > -5 && z < 5 && y < 11 && !front && y > 1 && x > -6 && x < 5) continue;
      put(x, y, z, C.hair[Math.floor(rnd(x, y, z) * 2.2 + rnd(Math.floor(x / 2), Math.floor(y / 2), Math.floor(z / 2)) * 1.8)] || C.hair[0]);
    }
  });
  const phones = clay((put, box) => {
    for (const s of [-1, 1]) { const x = s < 0 ? -9 : 7; box(x, 2, -3, x + 1, 7, 2, C.hot); for (const y of [2, 7]) for (const z of [-3, 2]) for (const i of [0, 1]) put(x + i, y, z, null); const o = s < 0 ? -9 : 8; box(o, 4, -1, o, 5, 0, C.paper); }
    for (let a = 0; a <= 60; a++) { const t = a / 60 * Math.PI, x = Math.round(-.5 + Math.cos(t) * 9.1), y = Math.round(7.4 + Math.sin(t) * 10.2); for (const z of [-1, 0]) put(x, y, z, C.ink); }
  });
  // The jacket, or the T-shirt that shows a visitor's drawing
  const chest = tee => clay((put, box) => {
    const cloth = tee ? C.paper : C.navy; box(-5, 0, -3, 4, 9, 2, (x, y) => tee ? cloth : y < 1 ? C.navy2 : cloth); for (const x of [-5, 4]) for (const z of [-3, 2]) put(x, 9, z, null);
    if (tee) { box(-2, 9, 1, 1, 9, 2, C.skin); box(-5, 0, -3, 4, 0, 2, C.hot); return; }
    for (let y = 4; y < 10; y++) { const w = (y - 3) / 2; for (let x = -5; x < 5; x++) { const d = Math.abs(x + .5); if (d < w) put(x, y, 2, y > 7 && d < 1.6 ? C.skin : C.tee); else if (d < w + 1.1) put(x, y, 2, C.lapel); } }
    put(0, 3, 2, C.gold); put(0, 0, 2, C.tee); put(-1, 0, 2, C.tee); put(2, 7, 3, C.hot); put(3, 7, 3, C.hot); put(3, 8, 3, C.hot);
    ['.x..x.', 'x....x', '.x..x.'].forEach((r, j) => [...r].forEach((c, i) => c === 'x' && put(2 - i, 6 - j, -3, C.lime))); // <> on the back
  });
  const upper = tee => clay((put, box) => { box(-1, -5, -1, 1, 0, 1, (x, y) => tee ? (y < -3 ? C.skin : C.hot) : C.navy); }), lower = tee => clay((put, box) => { box(-1, -5, -1, 1, -1, 1, (x, y) => y < -3 ? C.skin : tee ? C.skin : y < -2 ? C.paper : C.navy); });
  const thigh = clay((put, box) => box(-2, -4, -2, 1, 0, 1, C.navy2)), shin = clay((put, box) => { box(-2, -3, -2, 1, -1, 1, C.navy2); box(-2, -4, -2, 1, -4, 3, C.hot); box(-2, -5, -2, 1, -5, 4, C.paper); box(-1, -4, 2, 0, -4, 3, C.paper); });
  const face = {
    eyes: art(['wk....kw', 'kk....kk', 'kk....kk'], { w: C.paper, k: 0x15100e }), shut: art(['kk....kk'], { k: 0x15100e }), glad: art(['.k......k.', 'k.k....k.k'], { k: 0x15100e }), dizzy: art(['k.k..k.k', '.k....k.', 'k.k..k.k'], { k: 0x15100e }),
    brows: art(['kkk....kkk'], { k: 0x17120f }), smile: art(['k..k', '.kk.'], { k: 0x6b2f28 }), open: art(['kwwwwk', 'kkkkkk', '.kppk.'], { k: 0x4a1d1a, w: C.paper, p: 0xe06a5c }), flat: art(['kkkk'], { k: 0x6b2f28 }), oh: art(['.kk.', 'kkkk', '.kk.'], { k: 0x4a1d1a })
  };
  // Things to hold. Each one hangs from the hand that carries it.
  const props = {
    laptop: clay((put, box) => { box(-6, 0, -4, 5, 0, 3, C.steel); box(-5, 1, -3, 4, 1, 2, (x, y, z) => (x + z) & 1 ? C.ink : 0x23262e); box(-6, 1, 4, 5, 9, 4, C.steel); box(-5, 2, 3, 4, 8, 3, C.ink); [[8, -4, 1, C.lime], [7, -3, 3, C.sky], [6, -3, 1, C.pink], [5, -2, 3, C.hot], [4, -4, 0, C.lime], [3, -4, -2, C.sky]].forEach(([y, a, b, c]) => box(a, y, 3, b, y, 3, c)); box(-1, 4, 5, 0, 5, 5, C.lime); }),
    book: clay((put, box) => { box(-6, 0, 0, -1, 8, 0, C.violet); box(0, 0, 0, 5, 8, 0, C.violet); box(-5, 1, -1, -1, 7, -1, C.paper); box(0, 1, -1, 4, 7, -1, C.paper); box(-4, 5, 1, 3, 6, 1, C.lime); }),
    trophy: clay((put, box) => { box(-3, 0, -3, 2, 1, 2, C.ink); box(-1, 2, -1, 0, 4, 0, C.gold); box(-3, 5, -3, 2, 5, 2, C.gold); box(-4, 6, -4, 3, 11, 3, C.gold); box(-3, 7, -3, 2, 11, 2, null); for (const x of [-6, 5]) { box(x, 7, -1, x, 10, 0, C.gold); } for (const x of [-5, 4]) { box(x, 7, -1, x, 7, 0, C.gold); box(x, 10, -1, x, 10, 0, C.gold); } box(-1, 8, 4, 0, 9, 4, C.paper); }),
    box: clay((put, box) => { box(-5, 0, -4, 4, 8, 3, (x, y, z) => Math.abs(x + .5) < 1.6 ? 0xe0b274 : C.wood); box(-4, 3, 4, -3, 5, 4, C.ink); }),
    brush: clay((put, box) => { box(0, -9, 0, 0, 2, 0, C.wood); box(-1, 2, -1, 1, 3, 1, C.steel); box(-1, 4, -1, 1, 7, 1, C.lime); }),
    letter: clay((put, box) => { box(-5, 0, 0, 4, 6, 0, C.paper); for (let i = 0; i < 5; i++) { put(-5 + i, 6 - i, 1, C.hot); put(4 - i, 6 - i, 1, C.hot); } box(-1, 1, 1, 0, 2, 1, C.hot); }),
    phone: clay((put, box) => { box(-2, 0, 0, 1, 6, 0, 0x33463d); box(-2, 4, 1, 0, 6, 1, C.ink); put(-2, 6, 1, C.steel); put(0, 6, 1, C.steel); put(-2, 4, 1, C.steel); }),
    board: clay((put, box) => { box(-10, 0, -3, 9, 0, 2, (x, y, z) => x < -8 || x > 7 ? C.hot : Math.abs(z + .5) < 1 ? C.ink : C.lime); for (const x of [-10, 9]) for (const z of [-3, 2]) put(x, 0, z, null); box(-7, -1, -2, -5, -1, 1, C.sky); box(4, -1, -2, 6, -1, 1, C.sky); }),
    pad: clay((put, box) => { box(-3, 0, -1, 2, 2, 0, C.ink); put(-2, 1, 1, C.hot); put(1, 1, 1, C.lime); put(2, 2, 1, C.sky); })
  };
  const shapes = { head, curls, phones, chest: chest(false), shirt: chest(true), upper: upper(false), upperT: upper(true), lower: lower(false), lowerT: lower(true), thigh, shin, ...face, ...props };

  // How it moves. Each move says where the joints go at time t; joints it doesn't name go back to rest.
  // a and b are the arms, l and m the legs. f = forward, o = out to the side, e and k = elbow and knee.
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, REST = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, sq: 1, hip: 0, tx: 0, ty: 0, tz: 0, hx: 0, hy: 0, hz: 0, af: 0, ao: .12, ae: .15, bf: 0, bo: .12, be: .15, lf: 0, lo: 0, lk: 0, mf: 0, mo: 0, mk: 0, brow: 0 };
  const walk = (t, k, lift, lean) => { const a = t * k, s = sin(a); return { y: abs(cos(a)) * lift, tx: lean, hx: -lean * .5, lf: s, lk: max(0, -cos(a)) * 1.3, mf: -s, mk: max(0, cos(a)) * 1.3, af: -s * 1.1, ae: 1.2, bf: s * 1.1, be: 1.2 }; };
  const sit = { hip: -5, lf: 1.55, mf: 1.55, lk: 1.5, mk: 1.5, lo: .25, mo: .25 };
  const moves = {
    stand: t => ({ hip: sin(t * 2) * .18, ao: .13 + sin(t * 2) * .03, bo: .13 + sin(t * 2) * .03, hz: sin(t * .8) * .05, look: 1 }),
    wave: t => ({ ao: 2.55 + sin(t * 9) * .32, ae: .25, hz: .12, tz: -.04, bo: .16, y: abs(sin(t * 4.5)) * .4, face: 'smile', look: 1 }),
    walk: t => walk(t, 7, .7, .06), run: t => walk(t, 12, 1.7, .2), back: t => ({ ...walk(-t, 6, .3, -.08), af: .2, bf: .2, ae: .3, be: .3 }),
    ride: t => ({ y: 1.6 + sin(t * 5) * .5, hip: -1.4, lf: .5, lk: .95, mf: .5, mk: .95, lo: .22, mo: .22, ao: 1.15 + sin(t * 6) * .12, bo: 1.15 - sin(t * 6) * .12, ae: .3, be: .3, hold: 'board', face: 'smile' }),
    // Three moves in turn: pump, twist, shuffle
    dance: t => { const b = t * 7.4, s = sin(b), n = Math.floor(t / 1.7) % 3; if (n === 0) return { hip: -abs(s) * 1.1, lk: abs(s) * .5, mk: abs(s) * .5, lf: abs(s) * .25, mf: abs(s) * .25, ao: 2.7 + s * .25, ae: .4 + s * .4, bo: .5, bf: -.2, be: 1.3, hz: s * .16, tz: s * .08, face: 'open', eye: 'glad' }; if (n === 1) return { ty: s * .55, yaw: -s * .2, hy: -s * .3, hip: -.8, lk: .4, mk: .4, lf: .2, mf: .2, ao: .5, ae: 1.7, af: s * .9, bo: .5, be: 1.7, bf: -s * .9, face: 'smile', eye: 'glad' }; return { x: s * 2.2, tz: -s * .18, hz: s * .2, y: abs(cos(b)) * 1.3, ao: .4 + max(0, s) * 1.4, bo: .4 + max(0, -s) * 1.4, ae: .5, be: .5, lo: max(0, s) * .4, mo: max(0, -s) * .4, face: 'open', eye: 'glad' }; },
    code: t => ({ ...sit, tx: .12, hx: .2 + sin(t * .9) * .05, hy: sin(t * .7) * .06, af: .75 + sin(t * 23) * .07, bf: .75 + sin(t * 19 + 1) * .07, ae: .85, be: .85, ao: -.12, bo: -.12, hold: 'laptop' }),
    read: t => ({ hx: .28, hy: sin(t * .6) * .12, af: 1, bf: 1, ae: .75, be: .75, ao: -.2, bo: -.2, hip: sin(t * 2) * .15, hold: 'book', face: 'flat' }),
    lift: t => ({ ao: 2.75, bo: 2.75, ae: .22, be: .22, y: max(0, sin(t * 5)) * 1.6, sq: 1 - max(0, -sin(t * 5)) * .05, hx: -.2, hold: 'trophy', face: 'open', eye: 'glad' }),
    paint: t => ({ af: 1.35 + sin(t * 3.4) * .5, ao: .25 + cos(t * 3.4) * .4, ae: .5, bo: .3, hx: -.05 + sin(t * 3.4) * -.12, hy: cos(t * 3.4) * -.15, tz: cos(t * 3.4) * -.05, hold: 'brush', face: 'smile' }),
    carry: t => ({ ...walk(t, 6, .4, 0), af: 1.35, bf: 1.35, ae: .5, be: .5, ao: -.05, bo: -.05, hold: 'box' }),
    climb: t => { const s = sin(t * 5); return { yaw: Math.PI, y: s * .5, ao: .2, bo: .2, af: 2.5 + s * .45, bf: 2.5 - s * .45, ae: .4, be: .4, lf: .75 - s * .6, lk: 1.2 - s * .5, mf: .75 + s * .6, mk: 1.2 + s * .5 }; },
    dangle: t => ({ ao: 2.9, bo: 2.9, ae: .1, be: .1, lf: sin(t * 13) * .7, mf: -sin(t * 13) * .7, lk: .6 + sin(t * 11) * .4, mk: .6 - sin(t * 11) * .4, hx: -.15, face: 'oh', brow: 1 }),
    // Rolled up tight whenever it spins
    tuck: () => ({ hip: -1, lf: 2.1, mf: 2.1, lk: 2.2, mk: 2.2, af: 1.5, bf: 1.5, ae: 1.2, be: 1.2, ao: -.1, bo: -.1, tx: .45, hx: .5, face: 'oh' }),
    dizzy: t => ({ tz: sin(t * 5) * .14, hz: cos(t * 5) * .25, hx: sin(t * 5) * .12, ao: .5, bo: .5, hip: -.6, lk: .3, mk: .3, lf: .15, mf: .15, eye: 'dizzy', face: 'flat' }),
    cheer: t => ({ ao: 2.6 + sin(t * 12) * .2, bo: 2.6 - sin(t * 12) * .2, y: abs(sin(t * 6)) * 2.4, face: 'open', eye: 'glad' }),
    point: t => ({ af: 1.5, ao: .5, ae: 0, hx: -.02, tz: -.05, y: abs(sin(t * 4)) * .5, face: 'smile' }),
    selfie: t => ({ af: 1.55, ao: -.35, ae: 1.15, bo: .22, bf: -.12, hx: .1, hy: -.3, hz: -.06, tz: .04, hip: sin(t * 2) * .12, hold: 'phone', eye: 'eyes', face: 'flat' }),
    sleep: t => ({ ...sit, tx: .3 + sin(t * 1.4) * .04, hx: .5 + sin(t * 1.4) * .06, hz: .18, ao: .2, bo: .2, eye: 'shut', face: 'flat' }),
    sit: t => ({ ...sit, lk: 1.5 + sin(t * 2.4) * .3, mk: 1.5 - sin(t * 2.4) * .3, ao: .5, bo: .5, af: -.35, bf: -.35, look: 1 }),
    post: t => ({ af: 1.5, bf: 1.5, ae: .1, be: .1, ao: -.18, bo: -.18, tx: .1 + sin(t * 3) * .05, hip: -.4 + sin(t * 3) * .3, hold: 'letter', face: 'smile', look: 1 }),
    play: t => ({ ...sit, tz: sin(t * 1.9) * .13, hz: sin(t * 1.9) * .1, af: .95, bf: .95, ae: 1, be: 1, ao: -.2, bo: -.2, hx: .1, hold: 'pad', face: 'open' }),
    show: t => ({ ao: 1.1, bo: 1.1, ae: 1.9, be: 1.9, af: -.2, bf: -.2, yaw: sin(t * 2.2) * .35, hx: .2, y: abs(sin(t * 4.4)) * .5, face: 'smile' }),
    study: t => ({ ...sit, tx: .3, hx: .42, af: .9 + sin(t * 17) * .09, ae: .8, bf: .7, be: 1, ao: -.1, bo: -.15, face: 'flat', brow: -1 }),
    think: t => ({ af: 1.2, ae: 2.1, ao: -.35, bf: .5, be: 1.6, bo: -.3, hz: .14 + sin(t) * .03, hy: .2, hx: -.12, face: 'flat', brow: 1 })
  };

  // One figure on one engine
  const make = vox => {
    const mesh = {}; for (const k in shapes) mesh[k] = vox.build(shapes[k]);
    const pose = { ...REST }; let print = null, tee = false, blink = 2;
    const { mul, move, rx, ry, rz, size, all } = M;
    return {
      pose, mesh, get tee() { return tee; },
      // A 16 by 16 drawing, or null for the suit
      wear(cells, colors) { if (print) vox.drop(print); print = null; tee = !!cells && cells.some(Boolean); if (tee) print = vox.build(clay(put => cells.forEach((c, i) => c && put(i % 16 - 8, 15 - (i >> 4), 0, colors[c])))); },
      step(name, t, dt, extra = {}) { const to = { ...REST, ...moves[name](t), ...extra }, f = 1 - Math.exp(-dt * (name === 'run' || name === 'code' ? 30 : 15)); for (const k in REST) pose[k] += (to[k] - pose[k]) * f; pose.face = to.face || 'smile'; pose.eye = to.eye || 'eyes'; pose.hold = to.hold; pose.look = to.look; blink -= dt; if (blink < 0) blink = 1.6 + Math.random() * 3.4; pose.shut = blink < .11 && pose.eye === 'eyes'; return pose; },
      draw(base = M.size(1), { hands = true } = {}) {
        const p = pose, q = 1 / Math.sqrt(p.sq), d = vox.draw, on = (m, k, x = 0, y = 0, z = 0) => d(mesh[k], x || y || z ? mul(m, move(x, y, z)) : m);
        const root = all(base, move(p.x, p.y, p.z), ry(p.yaw), move(0, 15, 0), rx(p.pitch), rz(p.roll), move(0, -15, 0), size(q, p.sq, q)), hip = mul(root, move(0, 9 + p.hip, 0));
        const torso = all(hip, ry(p.ty), rz(p.tz), rx(p.tx)), top = all(torso, move(0, 10.5, 0), ry(p.hy), rx(p.hx), rz(p.hz));
        on(top, 'head'); on(top, 'curls'); on(top, 'phones'); on(torso, tee ? 'shirt' : 'chest'); if (print) for (const m of [move(0, .9, 2.55), mul(ry(Math.PI), move(0, .9, 2.55))]) d(print, all(torso, m, size(.5, .5, .6)));
        const e = mul(top, move(0, 5, 4.35)); if (p.shut || p.eye === 'shut') on(e, 'shut'); else on(e, p.eye, 0, p.eye === 'glad' ? .5 : p.eye === 'dizzy' ? 0 : -.6); on(top, 'brows', 0, 8.1 + p.brow * .7, 4.4); on(top, p.face, 0, p.face === 'smile' ? 1.4 : p.face === 'flat' ? 2 : .8, 4.3);
        for (const [s, f, o, k] of [[1, p.lf, p.lo, p.lk], [-1, p.mf, p.mo, p.mk]]) { const up = all(hip, move(2.5 * s, .5, 0), rz(o * s), rx(-f)); on(up, 'thigh'); on(all(up, move(0, -4, 0), rx(k)), 'shin'); }
        const hand = []; for (const [s, f, o, k] of [[1, p.af, p.ao, p.ae], [-1, p.bf, p.bo, p.be]]) { const up = all(torso, move(6.4 * s, 8.8, 0), rz(o * s), rx(-f)), low = all(up, move(0, -5, 0), rx(-k)); on(up, tee ? 'upperT' : 'upper', -.5, 0, -.5); on(low, tee ? 'lowerT' : 'lower', -.5, 0, -.5); hand.push(low); }
        const h = hands && p.hold; if (!h) return;
        if (h === 'board') on(root, h, .5, -1.4, 0); else if (h === 'laptop') on(all(hip, rx(.1)), h, .5, 2.6, 7.6); else if (h === 'book') on(all(torso, move(0, 1.5, 9), rx(.55)), h); else if (h === 'box') on(torso, h, .5, 1.6, 9.5); else if (h === 'letter') on(all(torso, move(.5, 4.5, 10.5)), h); else if (h === 'pad') on(all(torso, move(.5, 1, 8), rx(-.5)), h);
        else if (h === 'trophy') on(torso, h, .5, 19, 0); else if (h === 'phone') on(all(top, move(3.2, .4, 9.5), ry(.25)), h); else if (h === 'brush') on(all(hand[0], move(0, -5.4, 0), rx(-1.25)), h);
      }
    };
  };
  return { make, moves: Object.keys(moves), clay, art, C, rnd };
})();
