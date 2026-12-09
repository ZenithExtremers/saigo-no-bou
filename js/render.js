// 描画。試合中も名場面の動画も、同じ frame から同じ関数で描く
import { ZONE0, CHARS, ITEMS, TILE as T, GRID as N, SIZE, FALL } from './data.js';
import { G, W, rng } from './island.js';
import { FL, AN } from './sim.js';
export const FONT = '"Dela","Hiragino Sans","Noto Sans JP",sans-serif', INK = '#1a1c2c';
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = q => 1 - (1 - q) ** 3;
const CH = 400, CS = 2;
const FLOORC = { [G.WATER]: '#57c1df', [G.SAND]: '#f5e2a9', [G.GRASS]: '#97d46f', [G.BUSH]: '#7cc25c', [G.FLOOR]: '#dcb98a', [G.PAVE]: '#c3c9d3', [G.BRIDGE]: '#b9803f', [G.DEEP]: '#2f9fcb' };
const WC = { [W.WOOD]: ['#d98f4e', '#a9632d', '#8a4d20'], [W.METAL]: ['#8fa3bb', '#5f7590', '#475a72'], [W.STONE]: ['#cfcabd', '#9a9485', '#7b7567'], [W.BOX]: ['#f0b354', '#c17f2a', '#9b6119'] };
export const WH = 34;

export class Ground {
  constructor(M) { this.M = M; this.ch = new Map(); }
  get(cx, cy) {
    const k = cy * 99 + cx; let c = this.ch.get(k); if (c) { this.ch.delete(k); this.ch.set(k, c); return c; }
    if (this.ch.size > 26) { const o = this.ch.keys().next().value; c = this.ch.get(o); this.ch.delete(o); } else { c = document.createElement('canvas'); c.width = c.height = CH * CS; }
    this.paint(c.getContext('2d', { alpha: false }), cx * CH, cy * CH); this.ch.set(k, c); return c;
  }
  paint(g, ox, oy) {
    const M = this.M, at = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? 0 : M.g[y * N + x]; g.setTransform(CS, 0, 0, CS, -ox * CS, -oy * CS); g.fillStyle = FLOORC[0]; g.fillRect(ox, oy, CH, CH);
    const x0 = Math.floor(ox / T) - 2, y0 = Math.floor(oy / T) - 2, x1 = x0 + CH / T + 4, y1 = y0 + CH / T + 4;
    const layer = (f, col, r) => { g.fillStyle = col; g.beginPath(); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (f(at(x, y))) { const X = x * T + 20, Y = y * T + 20; g.moveTo(X + r, Y); g.arc(X, Y, r, 0, 7); } g.fill(); };
    layer(v => v === G.WATER || v >= G.SAND, '#45b2d8', 46); layer(v => v === G.WATER || v >= G.SAND, FLOORC[1], 36); layer(v => v >= G.SAND, '#c9f1f2', 33); layer(v => v >= G.SAND, FLOORC[2], 29);
    layer(v => v >= G.GRASS && v !== G.BRIDGE, '#7fbf5a', 33); layer(v => v >= G.GRASS && v !== G.BRIDGE, FLOORC[3], 30);
    // 川は草の上に重ねる
    const riv = (x, y) => { if (at(x, y) !== G.WATER && at(x, y) !== G.BRIDGE) return false; for (let j = -3; j < 4; j++) for (let i = -3; i < 4; i++) if (at(x + i, y + j) === 0) return false; return true; };
    for (const [c, r] of [['#e6d69a', 34], ['#57c1df', 28.6]]) { g.fillStyle = c; g.beginPath(); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (riv(x, y)) { g.moveTo(x * T + 20 + r, y * T + 20); g.arc(x * T + 20, y * T + 20, r, 0, 7); } g.fill(); }
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const v = at(x, y), X = x * T, Y = y * T, R = rng(x * 7919 + y * 104729 + M.seed);
      if (v === G.GRASS && R() < .5) { g.strokeStyle = R() < .5 ? '#7fc05a' : '#b2e48b'; g.lineWidth = 2.4; g.lineCap = 'round'; const a = X + R() * 30 + 5, b = Y + R() * 26 + 10; g.beginPath(); g.moveTo(a - 4, b - 5); g.lineTo(a, b); g.lineTo(a + 4, b - 6); g.stroke(); if (R() < .16) { g.fillStyle = ['#fff', '#ffd84d', '#ff9ec2'][Math.floor(R() * 3)]; g.beginPath(); g.arc(a + 9, b, 2.6, 0, 7); g.fill(); } }
      if (v === G.BUSH) { g.fillStyle = '#6ab24e'; g.beginPath(); g.arc(X + 20, Y + 20, 26, 0, 7); g.fill(); }
      if (v === G.SAND && R() < .3) { g.fillStyle = '#e2ca86'; g.beginPath(); g.arc(X + R() * 40, Y + R() * 40, 2.2, 0, 7); g.fill(); }
      if ((v === G.WATER || v === 0) && R() < .16) { g.strokeStyle = v ? '#a6e4f1' : '#56b6dc'; g.lineWidth = 2.4; g.lineCap = 'round'; const a = X + R() * 20, b = Y + R() * 34; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + 6, b - 5, a + 12, b); g.quadraticCurveTo(a + 18, b + 5, a + 24, b); g.stroke(); }
    }
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = at(x, y), X = x * T, Y = y * T; if (v < G.BRIDGE) continue; g.fillStyle = FLOORC[v]; g.fillRect(X, Y, T + .5, T + .5);
      if (v === G.PAVE) { g.fillStyle = (x + y) % 2 ? '#b8bfca' : '#c8ced8'; g.fillRect(X + 1, Y + 1, 38, 38); } else { const hz = v === G.BRIDGE && (at(x, y - 1) === G.BRIDGE || at(x, y + 1) === G.BRIDGE) && (at(x, y - 2) === G.BRIDGE || at(x, y + 2) === G.BRIDGE) ? 0 : v === G.BRIDGE ? 1 : 0; g.strokeStyle = v === G.BRIDGE ? '#8f5c27' : '#c49c69'; g.lineWidth = 1.8; g.beginPath(); for (let i = 0; i < 40; i += 13.4) { if (hz) { g.moveTo(X + i, Y); g.lineTo(X + i, Y + 40); } else { g.moveTo(X, Y + i); g.lineTo(X + 40, Y + i); } } g.stroke(); } }
  }
  mini(px) { const c = document.createElement('canvas'); c.width = c.height = N * px; const g = c.getContext('2d'); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, w = this.M.w0[i], v = this.M.g[i]; g.fillStyle = w ? (w === W.TREE ? '#4c9a45' : WC[w][1]) : FLOORC[v]; g.fillRect(x * px, y * px, px, px); } return c; }
}

// ---- 演出（events から作る。動画のときも作り直せる） ----
export class Fx {
  constructor() { this.l = []; this.shake = 0; this.flash = 0; this.nums = true; }
  add(o) { o.t = 0; if (this.l.length < 420) this.l.push(o); }
  bits(x, y, z, n, c, v, o = {}) { for (let i = 0; i < n; i++) { const a = o.a != null ? o.a + (Math.random() - .5) * (o.w || 1.2) : Math.random() * 6.3, s = v * (.4 + Math.random() * .8); this.add({ k: 'bit', x, y, z: z + Math.random() * 10, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .7, vz: (o.up || 60) * (.4 + Math.random()), c: Array.isArray(c) ? c[i % c.length] : c, r: (o.r || 4) * (.6 + Math.random() * .7), T: (o.T || .5) * (.7 + Math.random() * .6), g: o.g ?? 260 }); } }
  smoke(x, y, n, c, s = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3; this.add({ k: 'smk', x: x + Math.cos(a) * 8 * s, y: y + Math.sin(a) * 6 * s, vx: Math.cos(a) * 60 * s, vy: Math.sin(a) * 40 * s, c, r: (9 + Math.random() * 9) * s, T: .45 + Math.random() * .35 }); } }
  feed(ev, fs, me = -1, near = null) {
    for (const e of ev) {
      const k = e.k, sh = v => { if (!near || hyp(near.x - e.x, near.y - e.y) < 520) this.shake = Math.max(this.shake, v); };
      if (k === 'swing') { const C = CHARS[e.c]; if (C.kind === 'melee') this.add({ k: 'arc', x: e.x, y: e.y, a: e.a, r: C.rng, c: C.c, s: e.s, T: C.id === 'TITAN' ? .3 : .19, w: C.id === 'TITAN' ? 1.15 : .95, dl: C.id === 'TITAN' ? .1 : 0 }); else if (C.kind === 'shell') this.smoke(e.x + Math.cos(e.a) * 26, e.y + Math.sin(e.a) * 26 - 22, 3, '#fff', .6); }
      else if (k === 'hit') { const c = e.src >= 0 && fs[e.src] ? fs[e.src].C.c : '#fff'; this.add({ k: 'star', x: e.x, y: e.y - 26, r: e.big ? 30 : 19, T: .13, a: Math.random() * 3 }); this.bits(e.x, e.y, 22, e.big ? 9 : 5, ['#fff', c], e.big ? 230 : 150, { a: e.a, r: 3.4, T: .35 }); if (e.big) sh(5); if (e.id === me) sh(6); if (this.nums && (e.src === me || e.id === me) && e.d) this.add({ k: 'num', x: e.x + (Math.random() - .5) * 16, y: e.y - 60, s: '' + e.d, c: e.id === me ? '#ff5a5a' : '#fff', T: .7, z: e.big ? 22 : 17 }); }
      else if (k === 'burn') { this.bits(e.x, e.y, 20, 3, '#b77bff', 40, { up: 90, r: 4, T: .5, g: 0 }); if (this.nums && e.id === me) this.add({ k: 'num', x: e.x, y: e.y - 60, s: '' + e.d, c: '#c493ff', T: .6, z: 15 }); }
      else if (k === 'boom') { const s = e.r / 60; this.add({ k: 'ring', x: e.x, y: e.y, r: e.r, c: '#fff', T: .28 }); this.add({ k: 'ball', x: e.x, y: e.y - 6, r: e.r * .8, T: .3 }); this.smoke(e.x, e.y, Math.round(6 * s), '#5b5566', s); this.bits(e.x, e.y, 8, Math.round(8 * s), ['#ffd166', '#ff8a2a', '#fff'], 220 * s, { up: 150, r: 5 }); sh(e.r > 60 ? 9 : 4); }
      else if (k === 'break') { const c = WC[e.w]; this.bits(e.x, e.y, 14, 10, c || ['#58a64a', '#3c7f37', '#8a5a2e'], 130, { up: 150, r: 7, T: .7, g: 420 }); this.smoke(e.x, e.y, 3, '#e9e0d0', .8); sh(3); }
      else if (k === 'chip') { const c = WC[e.w]; this.bits(e.x, e.y, 14, 3, c || '#58a64a', 80, { r: 4 }); }
      else if (k === 'abi2') { const C = CHARS[e.c]; if (C.id === 'BLADES') { for (const q of [1, -1]) this.add({ k: 'arc', x: e.x, y: e.y, a: e.a + q * 1.6, r: 92, c: C.c, s: q, T: .32, w: 3.1, dl: q < 0 ? .08 : 0 }); this.add({ k: 'ring', x: e.x, y: e.y, r: 96, c: '#fff', T: .3 }); sh(4); } else if (C.id === 'TITAN') { this.add({ k: 'ring', x: e.x, y: e.y, r: 130, c: C.c, T: .45 }); this.add({ k: 'ring', x: e.x, y: e.y, r: 90, c: '#fff', T: .3 }); this.smoke(e.x, e.y, 10, '#d8cbb3', 1.2); this.bits(e.x, e.y, 6, 16, ['#8a6a48', '#c9b08a'], 260, { up: 220, r: 6, T: .7, g: 500 }); sh(10); } else if (C.id === 'VOLT') { this.add({ k: 'streak', x: e.x, y: e.y - 22, x2: e.x + Math.cos(e.a) * 215, y2: e.y + Math.sin(e.a) * 215 - 22, c: '#ffe45c', T: .3 }); } else this.add({ k: 'ring', x: e.x, y: e.y, r: 40, c: C.c, T: .25 }); }
      else if (k === 'recoil') { this.smoke(e.x + Math.cos(e.a) * 30, e.y + Math.sin(e.a) * 30 - 22, 6, '#fff', .9); this.smoke(e.x, e.y, 4, '#d8cbb3', .8); sh(6); }
      else if (k === 'pin') { this.add({ k: 'ring', x: e.x, y: e.y, r: 34, c: '#8a3ff0', T: .4 }); this.bits(e.x, e.y, 30, 8, ['#8a3ff0', '#fff'], 120, { r: 3.5 }); }
      else if (k === 'abi') { const C = CHARS[e.c]; this.add({ k: 'ring', x: e.x, y: e.y, r: 44, c: C.c, T: .3 }); }
      else if (k === 'blink') { this.smoke(e.x, e.y - 16, 7, e.c, .9); this.smoke(e.x2, e.y2 - 16, 6, e.c, .8); this.add({ k: 'streak', x: e.x, y: e.y - 22, x2: e.x2, y2: e.y2 - 22, c: e.c, T: hyp(e.x2 - e.x, e.y2 - e.y) < 260 ? .25 : 0 }); }
      else if (k === 'nova') { this.add({ k: 'nova', x: e.x, y: e.y, r: e.r, T: .5 }); this.bits(e.x, e.y, 10, 18, ['#e8fbff', '#7fdcf2', '#fff'], 300, { r: 5, T: .5 }); sh(5); }
      else if (k === 'strike' && e.small) { this.add({ k: 'ring', x: e.x, y: e.y, r: 34, c: '#ffe45c', T: .25 }); this.bits(e.x, e.y, 24, 8, ['#ffe45c', '#fff'], 160, { r: 3 }); }
      else if (k === 'strike') { const p = [[e.x + 30, e.y - 420]]; for (let i = 1; i < 8; i++) p.push([e.x + 30 * (1 - i / 8) + (Math.random() - .5) * 46, e.y - 420 * (1 - i / 8)]); p.push([e.x, e.y]); this.add({ k: 'bolt', p, w: 8, T: .26 }); this.add({ k: 'ring', x: e.x, y: e.y, r: 46, c: '#ffe45c', T: .25 }); sh(5); }
      else if (k === 'bolt') { const p = []; e.pts.forEach((q, i) => { if (i) { const o = e.pts[i - 1]; for (let j = 1; j < 5; j++) p.push([o[0] + (q[0] - o[0]) * j / 5 + (Math.random() - .5) * 20, o[1] + (q[1] - o[1]) * j / 5 + (Math.random() - .5) * 20]); } p.push(q); }); this.add({ k: 'bolt', p, w: 5, T: .16 }); }
      else if (k === 'ice') this.bits(e.x, e.y, 20, 6, ['#e8fbff', '#7fdcf2'], 120, { r: 4, T: .35 });
      else if (k === 'guard') { this.add({ k: 'star', x: e.x + Math.cos(e.a) * 22, y: e.y - 24 + Math.sin(e.a) * 12, r: 16, T: .12, a: 0 }); }
      else if (k === 'get') { this.bits(e.x, e.y, 10, 7, ITEMS[e.i].c, 70, { up: 110, r: 4, g: 90 }); if (e.id === me && this.nums) this.add({ k: 'num', x: e.x, y: e.y - 64, s: ITEMS[e.i].name, c: '#fff', T: 1.1, z: 14 }); }
      else if (k === 'puff' || k === 'clone') this.smoke(e.x, e.y - 14, 8, e.c, .9);
      else if (k === 'ko') { const f = fs[e.id], d = e.a; this.add({ k: 'body', x: e.x, y: e.y, f, vx: Math.cos(d) * 170, vy: Math.sin(d) * 110, T: 1.25, dir: Math.cos(d) < 0 ? -1 : 1 }); this.bits(e.x, e.y, 24, 16, ['#fff', f.C.c, INK], 260, { up: 160, r: 5, T: .7 }); this.add({ k: 'ring', x: e.x, y: e.y - 14, r: 80, c: f.C.c, T: .35 }); sh(8); }
      else if (k === 'win') { for (let i = 0; i < 60; i++) this.add({ k: 'conf', x: e.x + (Math.random() - .5) * 420, y: e.y - 190 - Math.random() * 200, vx: (Math.random() - .5) * 40, vy: 90 + Math.random() * 90, c: ['#ffd166', '#ff5a5f', '#39b6ff', '#59c93c', '#fff'][i % 5], a: Math.random() * 6, T: 2.8 }); }
    }
  }
  step(dt) { for (const o of this.l) { if (o.dl > 0) { o.dl -= dt; continue; } o.t += dt; if (o.k === 'bit') { o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.vz -= o.g * dt; if (o.z < 0) { o.z = 0; o.vz *= -.4; o.vx *= .6; o.vy *= .6; } } else if (o.vx != null) { const q = o.k === 'conf' ? 1 : Math.pow(.03, dt); o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= q; if (o.k !== 'conf') o.vy *= q; } } this.l = this.l.filter(o => o.t < o.T); this.shake *= Math.pow(.0008, dt); }
  under(g) { for (const o of this.l) { const q = o.t / o.T; if (o.k === 'ring') { g.globalAlpha = 1 - q; g.strokeStyle = o.c; g.lineWidth = 9 * (1 - q) + 1; g.beginPath(); g.ellipse(o.x, o.y, o.r * ease(q), o.r * .72 * ease(q), 0, 0, 7); g.stroke(); } else if (o.k === 'nova') { g.globalAlpha = (1 - q) * .75; g.fillStyle = '#c9f4ff'; g.beginPath(); g.ellipse(o.x, o.y, o.r * ease(q), o.r * .8 * ease(q), 0, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); } } g.globalAlpha = 1; }
  over(g, t) {
    for (const o of this.l) {
      if (o.dl > 0) continue; const q = o.t / o.T, k = o.k;
      if (k === 'bit') { g.globalAlpha = 1 - q * q; g.fillStyle = o.c; g.beginPath(); g.arc(o.x, o.y - o.z, o.r * (1 - q * .5), 0, 7); g.fill(); }
      else if (k === 'smk') { g.globalAlpha = (1 - q) * .7; g.fillStyle = o.c; g.beginPath(); g.arc(o.x, o.y - q * 16, o.r * (.6 + q * .9), 0, 7); g.fill(); }
      else if (k === 'arc') { // 斬撃の残像：三日月
        const p = ease(clamp(q * 1.5, 0, 1)), a0 = o.a - o.w * o.s, a1 = o.a - o.w * o.s + 2 * o.w * o.s * p, tl = o.a - o.w * o.s + 2 * o.w * o.s * clamp(q * 1.7 - .7, 0, 1), n = 12; g.globalAlpha = 1 - q * q; g.beginPath(); for (let i = 0; i <= n; i++) { const b = tl + (a1 - tl) * i / n; g.lineTo(o.x + Math.cos(b) * o.r, o.y - 20 + Math.sin(b) * o.r * .8); } for (let i = n; i >= 0; i--) { const b = tl + (a1 - tl) * i / n, r = o.r * (1 - .42 * Math.sin(i / n * PI * .62)); g.lineTo(o.x + Math.cos(b) * r, o.y - 20 + Math.sin(b) * r * .8); } g.closePath(); g.fillStyle = o.c; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); }
      else if (k === 'star') { g.globalAlpha = 1; g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 12; i++) { const a = o.a + i * PI / 6, r = o.r * (i % 2 ? .35 : 1) * (1 - q * .4); g.lineTo(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r); } g.fill(); }
      else if (k === 'ball') { g.globalAlpha = 1 - q * q; for (const [c, r] of [['#ff7b22', 1], ['#ffd166', .72], ['#fff', .42 * (1 - q)]]) { g.fillStyle = c; g.beginPath(); g.arc(o.x, o.y, o.r * r * ease(Math.min(1, q * 2 + .25)), 0, 7); g.fill(); } }
      else if (k === 'streak') { g.globalAlpha = (1 - q) * .6; g.strokeStyle = o.c; g.lineWidth = 16 * (1 - q); g.lineCap = 'round'; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(o.x2, o.y2); g.stroke(); }
      else if (k === 'bolt') { g.globalAlpha = 1 - q * q; g.lineJoin = 'round'; for (const [c, w] of [['#e0a800', o.w + 5], ['#ffe95c', o.w + 1], ['#fff', o.w * .45]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); o.p.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); } }
      else if (k === 'body') { const a = o.dir * ease(Math.min(1, q * 2.2)) * 1.57, up = Math.sin(Math.min(1, q * 2.4) * PI) * 34; g.globalAlpha = q < .7 ? 1 : (1 - q) / .3; g.save(); g.translate(o.x, o.y - up); g.rotate(a); stick(g, { a: o.dir > 0 ? PI : 0, an: 0, at: 9, fl: 0, wp: o.t * 60, hu: 9, sw: 1 }, o.f.C, o.f.band || o.f.C.c, t); g.restore(); }
      else if (k === 'conf') { g.globalAlpha = Math.min(1, (1 - q) * 3); g.fillStyle = o.c; g.save(); g.translate(o.x, o.y); g.rotate(o.a + o.t * 5); g.fillRect(-5, -3 * Math.cos(o.t * 8), 10, 6 * Math.cos(o.t * 8)); g.restore(); }
    } g.globalAlpha = 1;
  }
  text(g) { g.textAlign = 'center'; g.lineJoin = 'round'; for (const o of this.l) if (o.k === 'num') { const q = o.t / o.T; g.globalAlpha = q < .6 ? 1 : (1 - q) / .4; g.font = `${o.z}px ${FONT}`; g.lineWidth = 5; g.strokeStyle = INK; const y = o.y - ease(q) * 24; g.strokeText(o.s, o.x, y); g.fillStyle = o.c; g.fillText(o.s, o.x, y); } g.globalAlpha = 1; }
}

// ---- 棒人間 ----
function limb(x0, y0, x1, y1, l, bend) { const dx = x1 - x0, dy = y1 - y0, d = Math.min(hyp(dx, dy), l * 2 - .1) || .1, h = Math.sqrt(Math.max(0, l * l - d * d / 4)) * bend, D = hyp(dx, dy) || .1; return [x0 + dx / D * d / 2 - dy / D * h, y0 + dy / D * d / 2 + dx / D * h, x0 + dx / D * d, y0 + dy / D * d]; }
const bandC = (c, t) => c === 'rainbow' ? `hsl(${(t * 160) % 360} 90% 58%)` : c;
export function stick(g, e, C, band, t) {
  const dir = Math.cos(e.a) >= 0 ? 1 : -1, big = C.id === 'TITAN' ? 1.16 : 1, mv = e.fl & FL.MOVE, ph = e.wp / 13, dash = e.fl & FL.DASH, atk = e.an === AN.ATK && e.at < .3, sw = C.id === 'TITAN' ? .3 : .18;
  const c = bandC(band, t), body = INK, lw = C.id === 'TITAN' ? 6.6 : 5.4; g.save(); g.scale(big, big); g.lineCap = g.lineJoin = 'round';
  const bob = mv ? Math.abs(Math.sin(ph)) * 3 : Math.sin(t * 3.2 + e.wp) * .8, lean = dash ? 13 : mv ? 5 : atk ? 5 : 0;
  const hx = 0, hy = -20 - bob + (dash ? 4 : atk ? 2 : 0), nx = lean * dir, ny = hy - 18, HX = nx + dir * (1.5 + lean * .25), HY = ny - 9;
  const foot = p => dash ? [(p ? -17 : 15) * dir, p ? -5 : 0] : mv ? [Math.sin(ph + p) * 14 * dir, -Math.max(0, Math.cos(ph + p)) * 9] : [(p ? -8 : 7) * dir, 0];
  const f1 = foot(0), f2 = foot(PI), k1 = limb(hx, hy, f1[0], f1[1], 11.6, -dir), k2 = limb(hx, hy, f2[0], f2[1], 11.6, -dir);
  // 武器を持つ手は狙う方向へ
  let wa = e.a, reach = 14; const arc = C.id === 'TITAN' ? 1.5 : 1.35, s = e.sw || 1;
  if (C.kind === 'melee') { if (atk) { const q = clamp(e.at / sw, 0, 1); wa = e.a + (-arc + 2 * arc * ease(q)) * s; reach = 17; } else wa = dash && C.id === 'BLADES' ? e.a + .5 * dir : (dir > 0 ? -.95 : PI + .95) + Math.sin(t * 3) * .06; }
  else if (atk) reach = 14 - 6 * (1 - clamp(e.at / .2, 0, 1)); if (e.an > 1 && e.at < .28 && !dash) { wa = C.kind === 'melee' ? e.a : e.a - dir * .9 * (1 - e.at / .28); reach = 18; }
  const sx = nx * .9, sy = ny + 2.5, h1 = [sx + Math.cos(wa) * reach, sy + 3 + Math.sin(wa) * reach * .85], a1 = limb(sx, sy, h1[0], h1[1], 9.6, dir);
  const shield = C.id === 'TITAN', h2 = shield ? [sx + Math.cos(e.a) * 14, sy + 8 + Math.sin(e.a) * 8] : C.id === 'BLADES' && (atk || dash) ? [sx - Math.cos(wa) * 13, sy + 5 - Math.sin(wa) * 9] : mv ? [sx + Math.sin(ph) * 12 * dir, sy + 11] : [sx - 8 * dir, sy + 13], a2 = limb(sx, sy, h2[0], h2[1], 9.6, dir);
  const P = new Path2D(); P.moveTo(k2[2], k2[3]); P.lineTo(k2[0], k2[1]); P.lineTo(hx, hy); P.lineTo(k1[0], k1[1]); P.lineTo(k1[2], k1[3]); P.moveTo(hx, hy); P.quadraticCurveTo(hx + lean * dir * .2, (hy + ny) / 2, nx, ny); P.lineTo(HX, HY); P.moveTo(sx, sy); P.lineTo(a2[0], a2[1]); P.lineTo(a2[2], a2[3]); P.moveTo(sx, sy); P.lineTo(a1[0], a1[1]); P.lineTo(a1[2], a1[3]);
  const hr = 9; g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = lw + 4.4; g.stroke(P); g.beginPath(); g.arc(HX, HY, hr + 2.2, 0, 7); g.fill();
  // ハチマキの尾
  const w1 = Math.sin(t * 9 + e.wp * .05) * 3, tl = mv || dash ? 17 : 12; if (C.id !== 'PHANTOM') { g.strokeStyle = c; g.lineWidth = 3.6; g.beginPath(); g.moveTo(HX - dir * 8, HY - 2); g.quadraticCurveTo(HX - dir * (8 + tl * .5), HY - 4 + w1, HX - dir * (8 + tl), HY + (mv ? 0 : 6) - w1); g.moveTo(HX - dir * 8, HY - 2); g.quadraticCurveTo(HX - dir * (6 + tl * .4), HY + 3 + w1, HX - dir * (5 + tl * .8), HY + (mv ? 6 : 11)); g.stroke(); }
  else { g.fillStyle = c; g.beginPath(); g.moveTo(nx + dir * 4, ny - 2); g.lineTo(nx - dir * 5, ny - 4); g.quadraticCurveTo(nx - dir * (12 + (mv ? 8 : 0)), hy - 4 + w1, nx - dir * (12 + (mv ? 14 : 0)), hy + 10 - w1); g.lineTo(hx - dir * 1, hy + 5); g.closePath(); g.fill(); }
  g.strokeStyle = body; g.lineWidth = lw; g.stroke(P); g.fillStyle = body; g.beginPath(); g.arc(HX, HY, hr, 0, 7); g.fill();
  // 頭の飾り
  if (C.id === 'PHANTOM') { g.fillStyle = c; g.beginPath(); g.arc(HX, HY - .5, hr + 1, dir > 0 ? PI * .62 : -PI * .38 - PI * .24, dir > 0 ? PI * 1.8 : PI * .38, false); g.quadraticCurveTo(HX - dir * 2, HY, HX - dir * 4, HY + 9); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(HX + dir * 4.5, HY, 2.6, 1.5, 0, 0, 7); g.fill(); }
  else { g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.moveTo(HX - dir * 8.6, HY - 2); g.quadraticCurveTo(HX, HY - 5.4, HX + dir * 8.6, HY - 3); g.stroke(); }
  if (C.id === 'FROST') { g.fillStyle = '#aef0ff'; g.strokeStyle = C.c; g.lineWidth = 1.6; for (const [o, h] of [[-6, 8], [0, 12], [6, 8]]) { g.beginPath(); g.moveTo(HX + o - 3, HY - 7); g.lineTo(HX + o * 1.3, HY - 7 - h); g.lineTo(HX + o + 3, HY - 7); g.closePath(); g.fill(); g.stroke(); } }
  if (C.id === 'VOLT') { g.fillStyle = C.c; g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(HX + dir * 7, HY - 6); g.lineTo(HX + dir * 4, HY - 18); g.lineTo(HX, HY - 10); g.lineTo(HX - dir * 6, HY - 20); g.lineTo(HX - dir * 7, HY - 9); g.lineTo(HX - dir * 15, HY - 12); g.lineTo(HX - dir * 9, HY - 3); g.closePath(); g.fill(); g.stroke(); }
  if (C.id === 'TITAN') { g.strokeStyle = '#8ea4c0'; g.lineWidth = 4; g.beginPath(); g.arc(HX, HY - 1, 8.6, PI * 1.12, PI * 1.88); g.stroke(); }
  // 武器
  const blade = (x, y, a, l, w = 5) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = INK; g.beginPath(); g.moveTo(-4, -w / 2 - 1.6); g.lineTo(l - 2, -w / 2 - 1.6); g.lineTo(l + 6, 0); g.lineTo(l - 2, w / 2 + 1.6); g.lineTo(-4, w / 2 + 1.6); g.fill(); g.fillStyle = '#f4f8ff'; g.beginPath(); g.moveTo(5, -w / 2); g.lineTo(l - 2, -w / 2); g.lineTo(l + 3, 0); g.lineTo(5, w / 2); g.fill(); g.fillStyle = C.c; g.fillRect(2, -w - .5, 3.6, w * 2 + 1); g.restore(); };
  if (C.id === 'BLADES') { blade(a2[2], a2[3], atk || dash ? wa + PI * (atk ? 1 : 0) + (dash ? .3 * dir : 0) : dir > 0 ? PI - .6 : .6, 25); blade(a1[2], a1[3], wa, 29); }
  else if (C.id === 'PHANTOM') blade(a1[2], a1[3], wa, 18, 4);
  else if (C.id === 'CANNON') { g.save(); g.translate(a1[2], a1[3]); g.rotate(wa); g.fillStyle = INK; g.beginPath(); g.roundRect(-13, -9.5, 35, 19, 6); g.fill(); g.fillStyle = C.c; g.beginPath(); g.roundRect(-10.5, -7, 26, 14, 4); g.fill(); g.fillStyle = '#ffd166'; g.fillRect(-2, -7, 5, 14); g.fillStyle = '#3a3d55'; g.fillRect(16, -8, 5, 16); g.restore(); }
  else if (C.id === 'TITAN') { g.save(); g.translate(a1[2], a1[3]); g.rotate(wa); g.strokeStyle = '#6b4526'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(-6, 0); g.lineTo(24, 0); g.stroke(); g.fillStyle = INK; g.beginPath(); g.roundRect(17, -14, 18, 28, 4); g.fill(); g.fillStyle = '#b9c8dc'; g.beginPath(); g.roundRect(19.5, -11.5, 13, 23, 2.5); g.fill(); g.fillStyle = C.c; g.fillRect(19.5, -3, 13, 6); g.restore();
    const up = e.fl & FL.SHIELD || dash, X = a2[2] + Math.cos(e.a) * (up ? 9 : 0), Y = a2[3] + (up ? -2 : 2), q = up ? 1.25 : .85; g.save(); g.translate(X, Y); g.scale(q * (up ? 1 : .8), q); g.fillStyle = INK; g.beginPath(); g.moveTo(-12, -14); g.lineTo(12, -14); g.lineTo(12, 3); g.quadraticCurveTo(10, 13, 0, 18); g.quadraticCurveTo(-10, 13, -12, 3); g.fill(); g.fillStyle = C.c; g.beginPath(); g.moveTo(-9, -11); g.lineTo(9, -11); g.lineTo(9, 2); g.quadraticCurveTo(8, 10, 0, 14); g.quadraticCurveTo(-8, 10, -9, 2); g.fill(); g.fillStyle = '#fff'; g.fillRect(-2, -8, 4, 17); g.fillRect(-6, -4, 12, 4); g.restore(); }
  else if (C.id === 'FROST') { g.save(); g.translate(a1[2], a1[3]); g.rotate(atk ? wa : dir > 0 ? -1.2 : PI + 1.2); g.strokeStyle = '#4b6d8f'; g.lineWidth = 4; g.beginPath(); g.moveTo(-17, 0); g.lineTo(18, 0); g.stroke(); g.fillStyle = '#c6f6ff'; g.strokeStyle = C.c; g.lineWidth = 2.2; g.beginPath(); g.moveTo(15, 0); g.lineTo(22, -7); g.lineTo(34, 0); g.lineTo(22, 7); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  else if (C.id === 'VOLT') for (const [x, y] of [[a1[2], a1[3]], [a2[2], a2[3]]]) { g.fillStyle = '#e0a800'; g.beginPath(); g.arc(x, y, 6.4, 0, 7); g.fill(); g.fillStyle = '#fff29a'; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); g.strokeStyle = '#fff29a'; g.lineWidth = 1.8; g.beginPath(); for (let i = 0; i < 2; i++) { const b = t * 23 + i * 3 + x; g.moveTo(x + Math.cos(b) * 6, y + Math.sin(b) * 6); g.lineTo(x + Math.cos(b + .5) * 11, y + Math.sin(b + .5) * 11); } g.stroke(); }
  g.restore();
}
export function itemIcon(g, k, r = 12) {
  const c = ITEMS[k].c; g.lineJoin = g.lineCap = 'round'; g.fillStyle = INK; g.beginPath(); g.arc(0, 0, r + 2.6, 0, 7); g.fill(); g.fillStyle = ITEMS[k].sp ? '#ffd166' : c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.save(); g.scale(r / 12, r / 12); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 3;
  if (k === 'heal') { g.fillRect(-2.2, -7, 4.4, 14); g.fillRect(-7, -2.2, 14, 4.4); }
  else if (k === 'atk') { g.beginPath(); g.moveTo(-5, 6); g.lineTo(6, -6); g.moveTo(-6, 0); g.lineTo(0, 6); g.stroke(); }
  else if (k === 'spd') { g.beginPath(); g.moveTo(-5, -5); g.lineTo(0, 0); g.lineTo(-5, 5); g.moveTo(1, -5); g.lineTo(6, 0); g.lineTo(1, 5); g.stroke(); }
  else if (k === 'cdr') { g.beginPath(); g.arc(0, 0, 6, -1.2, 4); g.stroke(); g.beginPath(); g.moveTo(0, -3); g.lineTo(0, 0); g.lineTo(3, 1); g.lineWidth = 2; g.stroke(); }
  else if (k === 'bomb') { g.fillStyle = INK; g.beginPath(); g.arc(-1, 2, 6, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); g.moveTo(2, -3); g.quadraticCurveTo(4, -8, 8, -6); g.stroke(); g.fillStyle = '#ff5a2a'; g.beginPath(); g.arc(8, -6, 2.4, 0, 7); g.fill(); }
  else if (k === 'clone') { for (const [x, q] of [[4, '#b98a2a'], [-3, INK]]) { g.strokeStyle = g.fillStyle = q; g.lineWidth = 2.4; g.beginPath(); g.arc(x, -5, 2.8, 0, 7); g.fill(); g.beginPath(); g.moveTo(x, -3); g.lineTo(x, 3); g.lineTo(x - 3, 8); g.moveTo(x, 3); g.lineTo(x + 3, 8); g.moveTo(x - 4, 0); g.lineTo(x + 4, 0); g.stroke(); } }
  else { g.strokeStyle = '#0b7f9d'; g.lineWidth = 2.6; g.beginPath(); for (let i = 0; i < 26; i++) { const a = i * .5, r2 = i * .33; g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); } g.stroke(); } g.restore();
}
function block(g, X, Y, w, front) {
  if (w === W.TREE) { g.fillStyle = '#7a4f2a'; g.fillRect(X + 15, Y + 4, 10, 26); g.fillStyle = '#2f7a3b'; g.beginPath(); g.arc(X + 20, Y - 14, 27, 0, 7); g.fill(); g.fillStyle = '#43984a'; g.beginPath(); g.arc(X + 17, Y - 19, 21, 0, 7); g.fill(); g.fillStyle = '#62b85c'; g.beginPath(); g.arc(X + 12, Y - 25, 11, 0, 7); g.fill(); return; }
  const c = WC[w], i = w === W.BOX ? 3 : 0, h = w === W.BOX ? 26 : WH; g.fillStyle = c[0]; g.fillRect(X + i, Y - h + i, T - i * 2 + .4, T - i + .4);
  if (front) { const y = Y + T - h; g.fillStyle = c[1]; g.fillRect(X + i, y, T - i * 2 + .4, h); g.fillStyle = c[2]; if (w === W.WOOD) { g.fillRect(X, y + 10, T, 2.4); g.fillRect(X, y + 22, T, 2.4); } else if (w === W.STONE) { g.fillRect(X, y + 16, T, 2.2); g.fillRect(X + 19, y, 2.2, 16); g.fillRect(X + 8, y + 17, 2.2, 17); g.fillRect(X + 31, y + 17, 2.2, 17); } else if (w === W.METAL) for (let k = 4; k < 40; k += 9) g.fillRect(X + k, y + 3, 3, h - 6); else { g.fillRect(X + 3, y + 3, 34, 3); g.fillRect(X + 3, y + h - 5, 34, 3); g.save(); g.strokeStyle = c[2]; g.lineWidth = 3; g.beginPath(); g.moveTo(X + 6, y + 5); g.lineTo(X + 34, y + h - 4); g.stroke(); g.restore(); } }
  g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(X + i, Y - h + i, T - i * 2, 3);
}

// 1コマを描く。cam={x,y,s}  o.me=自分の番号（-1なら観戦・動画）
export function draw(g, VW, VH, cam, S, F, gr, fx, o = {}) {
  const M = S.M, t = F.t, s = cam.s, sk = fx.shake, qx = sk ? (Math.random() - .5) * sk : 0, qy = sk ? (Math.random() - .5) * sk : 0, L = cam.x - VW / 2 / s, U = cam.y - VH / 2 / s, Rr = L + VW / s, B = U + VH / s, me = o.me ?? -1, m = me >= 0 ? F.e.find(e => e.id === me) : null;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = FLOORC[0]; g.fillRect(0, 0, VW, VH); const tx = Math.round((qx - L) * s), ty = Math.round((qy - U) * s); g.setTransform(s, 0, 0, s, tx, ty); g.imageSmoothingEnabled = true;
  for (let y = Math.floor(U / CH); y <= Math.floor(B / CH); y++) for (let x = Math.floor(L / CH); x <= Math.floor(Rr / CH); x++) if (x >= 0 && y >= 0 && x * CH < SIZE && y * CH < SIZE) g.drawImage(gr.get(x, y), x * CH, y * CH, CH + .4, CH + .4);
  // 落ちる場所の印
  for (const p of F.p) if (p.tx != null) { g.strokeStyle = '#ff3b3b'; g.fillStyle = 'rgba(255,59,59,.2)'; g.lineWidth = 3; g.beginPath(); g.arc(p.tx, p.ty, p.r, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,59,59,.28)'; g.beginPath(); g.arc(p.tx, p.ty, p.r * p.q, 0, 7); g.fill(); }
  fx.under(g); if (o.aim && m) { const a = o.aim; g.save(); g.translate(m.x, m.y); g.fillStyle = 'rgba(255,255,255,.42)'; if (a.r) { g.beginPath(); g.arc(Math.cos(a.a) * a.d, Math.sin(a.a) * a.d, a.r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); } else { g.rotate(a.a); if (a.arc) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, a.d, -a.arc, a.arc); g.fill(); } else g.fillRect(16, -a.w / 2, a.d - 16, a.w); } g.restore(); }
  const D = []; const fall = t < FALL ? ease(clamp(t / FALL, 0, 1)) : 1;
  for (const i of M.items) if ((i.ts ?? i.t0) <= t && i.t1 > t && i.x > L - 30 && i.x < Rr + 30 && i.y > U - 30 && i.y < B + 40) D.push([i.y - 4, 0, i]);
  for (const e of F.e) { if (e.x < L - 60 || e.x > Rr + 60 || e.y < U - 40 || e.y > B + 420) continue; if (m && e.own !== me) { const d = hyp(e.x - m.x, e.y - m.y); if (e.fl & FL.INV && d > 46 || e.fl & FL.BUSH && d > 92) continue; } D.push([e.y, 1, e]); }
  for (const p of F.p) D.push([p.y, 2, p]);
  const x0 = Math.max(0, Math.floor(L / T) - 1), x1 = Math.min(N - 1, Math.ceil(Rr / T) + 1), y0 = Math.max(0, Math.floor(U / T) - 1), y1 = Math.min(N - 1, Math.ceil(B / T) + 2), W0 = M.w0, has = i => W0[i] && M.brk[i] > t;
  g.fillStyle = 'rgba(26,28,44,.16)'; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * N + x; if (has(i)) { if (W0[i] === W.TREE) { g.beginPath(); g.ellipse(x * T + 22, y * T + 30, 24, 11, 0, 0, 7); g.fill(); } else g.fillRect(x * T + 5, y * T + 8, T + 5, T + 1); D.push([y * T + T, 3, i]); } else if (M.g[i] === G.BUSH) { D.push([y * T + 21, 4, i, 0]); D.push([y * T + 40, 4, i, 1]); } }
  D.sort((a, b) => a[0] - b[0]);
  for (const [, k, e, h] of D) {
    if (k === 3) { const x = e % N, y = Math.floor(e / N), see = W0[e] === W.TREE && F.e.some(q => Math.abs(q.x - x * T - 20) < 30 && y * T - q.y > -24 && y * T - q.y < 44); if (see) g.globalAlpha = .5; block(g, x * T, y * T, W0[e], !(y < N - 1 && has(e + N) && W0[e + N] !== W.TREE && W0[e + N] !== W.BOX)); g.globalAlpha = 1; }
    else if (k === 4) { const x = e % N * T, y = Math.floor(e / N) * T + (h ? 40 : 21), z = Math.sin(t * 1.7 + x * .02) * 1.6; let close = false; for (const q of F.e) if (Math.abs(q.x - x - 20) < 34 && Math.abs(q.y - y) < 30) { close = true; break; } g.globalAlpha = close ? .6 : 1; g.fillStyle = h ? '#4d9c42' : '#3f8c3c'; g.beginPath(); g.moveTo(x - 2, y + 2); for (let i = 0; i < 5; i++) { const X = x + i * 9.4; g.lineTo(X + 2 + z, y - 25 - ((i * 7 + e) % 5) * 2); g.lineTo(X + 7, y - 9); } g.lineTo(x + 43, y + 2); g.fill(); g.globalAlpha = 1; }
    else if (k === 0) { const up = e.sup && t < e.t0 ? (1 - clamp((t - e.ts) / (e.t0 - e.ts), 0, 1)) * 420 : 0, b = Math.sin(t * 3 + e.x) * 3 - up; if (e.sup) { g.fillStyle = 'rgba(255,224,110,.34)'; g.fillRect(e.x - 9, e.y - 150, 18, 156); g.fillStyle = 'rgba(255,245,190,.5)'; g.fillRect(e.x - 3.5, e.y - 150, 7, 156); g.strokeStyle = '#ffd166'; g.lineWidth = 3; g.beginPath(); g.ellipse(e.x, e.y + 8, 17 + Math.sin(t * 5) * 2, 8, 0, 0, 7); g.stroke(); } g.fillStyle = 'rgba(26,28,44,.2)'; g.beginPath(); g.ellipse(e.x, e.y + 8, 12, 5, 0, 0, 7); g.fill(); g.save(); g.translate(e.x, e.y - 9 + b); itemIcon(g, e.k, 11); g.restore(); }
    else if (k === 2) { g.fillStyle = 'rgba(26,28,44,.25)'; g.beginPath(); g.ellipse(e.x, e.y, 8, 4, 0, 0, 7); g.fill(); g.save(); g.translate(e.x, e.y - e.z); if (e.k === 'knife') { g.rotate(e.a); g.fillStyle = INK; g.beginPath(); g.moveTo(16, 0); g.lineTo(-2, -5); g.lineTo(-12, -3); g.lineTo(-12, 3); g.lineTo(-2, 5); g.closePath(); g.fill(); g.fillStyle = '#e9e2ff'; g.beginPath(); g.moveTo(13, 0); g.lineTo(0, -3); g.lineTo(0, 3); g.closePath(); g.fill(); g.fillStyle = '#8a3ff0'; g.fillRect(-11, -2, 7, 4); } else if (e.k === 'ice') { g.rotate(e.a); g.fillStyle = '#e8fbff'; g.strokeStyle = '#0fa3c7'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(14, 0); g.lineTo(-4, -6); g.lineTo(-12, 0); g.lineTo(-4, 6); g.closePath(); g.fill(); g.stroke(); } else { if (e.k === 'shell') { g.rotate(e.a); g.fillStyle = 'rgba(255,180,70,.6)'; g.beginPath(); g.moveTo(-4, -7); g.lineTo(-30, 0); g.lineTo(-4, 7); g.fill(); } g.fillStyle = INK; g.beginPath(); g.arc(0, 0, e.k === 'bomb' ? 12 : 9, 0, 7); g.fill(); g.fillStyle = e.k === 'bomb' ? (Math.sin(e.q * 40) > 0 ? '#ff4d4d' : '#ffd166') : '#ff8a2a'; g.beginPath(); g.arc(-2, -2, 4, 0, 7); g.fill(); } g.restore(); }
    else { const f = S.fs[e.own], z = t < FALL ? (1 - fall) * 420 : 0, inv = e.fl & FL.INV; g.save(); g.translate(e.x, e.y); g.fillStyle = 'rgba(26,28,44,.28)'; g.beginPath(); g.ellipse(0, 0, 15 * (z ? .6 : 1), 6, 0, 0, 7); g.fill();
      if (e.id === me || o.mark && o.mark.includes(e.id)) { g.strokeStyle = e.id === me ? '#fff' : f.C.c; g.lineWidth = 3.5; g.beginPath(); g.ellipse(0, 0, 21, 10, 0, 0, 7); g.stroke(); }
      g.translate(0, -z); if (inv) g.globalAlpha = e.id === me || me < 0 ? .4 : .3; if (e.fl & FL.DECOY && e.own === me) g.globalAlpha = .55; if (e.hu < .1) g.translate((Math.random() - .5) * 5, 0); if (z > 4) { g.rotate(Math.sin(t * 5 + e.id) * .25); }
      if (e.fl & FL.DASH) { g.globalAlpha *= .35; for (let i = 3; i > 0; i--) { g.save(); g.translate(-Math.cos(e.a) * i * 20, -Math.sin(e.a) * i * 20); stick(g, e, f.C, f.C.c, t); g.restore(); } g.globalAlpha = 1; }
      stick(g, e, f.C, f.band || f.C.c, t);
      if (e.fl & FL.ICE) { g.globalAlpha = .72; g.fillStyle = '#b9efff'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(-20, 3); g.lineTo(-24, -32); g.lineTo(-9, -62); g.lineTo(12, -58); g.lineTo(23, -28); g.lineTo(18, 4); g.closePath(); g.fill(); g.stroke(); }
      if (e.fl & FL.STUN) { g.globalAlpha = 1; g.fillStyle = '#ffd84d'; for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; g.beginPath(); g.arc(Math.cos(a) * 14, -64 + Math.sin(a) * 4, 3.4, 0, 7); g.fill(); } } g.restore(); }
  }
  fx.over(g, t);
  // 安全地帯の外
  const z = S.zone(t); if (z.r < ZONE0 - 10 && !o.noZone) { g.fillStyle = 'rgba(101,40,190,.34)'; g.beginPath(); g.rect(L - 20, U - 20, Rr - L + 40, B - U + 40); g.arc(z.x, z.y, Math.max(0, z.r), 0, 2 * PI, true); g.fill('evenodd'); g.strokeStyle = '#5b22b0'; g.lineWidth = 9; g.beginPath(); g.arc(z.x, z.y, Math.max(0, z.r), 0, 7); g.stroke(); g.strokeStyle = '#e6d2ff'; g.lineWidth = 3; g.stroke(); }
  if (o.bars !== false && t > FALL) for (const [, k, e] of D) if (k === 1 && !(e.fl & FL.INV && e.id !== me)) { const f = S.fs[e.own], y = e.y - 70 * (f.C.id === 'TITAN' ? 1.12 : 1), w = 42; g.fillStyle = INK; g.fillRect(e.x - w / 2 - 2, y - 2, w + 4, 10); g.fillStyle = e.own === me ? '#4fd66b' : '#ff4b4b'; g.fillRect(e.x - w / 2, y, w * clamp(e.hp, 0, 1), 6); g.font = `11px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = INK; const s2 = e.own === me ? 'あなた' : f.C.id; g.strokeText(s2, e.x, y - 5); g.fillStyle = '#fff'; g.fillText(s2, e.x, y - 5); }
  fx.text(g); g.setTransform(1, 0, 0, 1, 0, 0);
}
