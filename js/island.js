// 島を自動で作る。地面 g と、壊せる物 w（種類）・hp・brk（壊れた時刻）を持つ
import { GRID as N, TILE as T, SIZE, ITEMS, K, DRUMS, PADS } from './data.js';
export const G = { DEEP: 0, WATER: 1, SAND: 2, GRASS: 3, BUSH: 4, BRIDGE: 5, FLOOR: 6, PAVE: 7, PAD: 8 };
export const W = { NONE: 0, WOOD: 1, METAL: 2, STONE: 3, TREE: 4, BOX: 5, DRUM: 6 };
const WHP = [0, 55, 110, 90, 45, 35, 18];
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function makeIsland(seed) {
  const R = rng(seed), g = new Uint8Array(N * N), w = new Uint8Array(N * N), hp = new Float32Array(N * N), brk = new Float32Array(N * N).fill(1e9);
  const ri = (a, b) => a + Math.floor(R() * (b - a + 1)), at = (x, y) => y * N + x, C = N / 2;
  const L = 24, lat = Array.from({ length: L * L }, R);
  const noise = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), f = x - X, h = y - Y, q = (a, b) => lat[(b % L + L) % L * L + (a % L + L) % L], s = t => t * t * (3 - 2 * t); const u = s(f), v = s(h); return (q(X, Y) * (1 - u) + q(X + 1, Y) * u) * (1 - v) + (q(X, Y + 1) * (1 - u) + q(X + 1, Y + 1) * u) * v; };
  // 海岸線：角度ごとに違う半径
  const ph = [R() * 7, R() * 7, R() * 7], am = [3 + R() * 2.5, 2 + R() * 2, 1 + R()], sq = R() * .18, sa = R() * 3.14;
  const rad = a => 33 * K + am[0] * Math.sin(2 * a + ph[0]) * .6 + am[1] * Math.sin(3 * a + ph[1]) * .8 + am[2] * Math.sin(7 * a + ph[2]) - sq * 14 * K * Math.abs(Math.cos(a - sa));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x + .5 - C, dy = y + .5 - C, d = Math.hypot(dx, dy), r = Math.min(37 * K, rad(Math.atan2(dy, dx))) + (noise(x / 4, y / 4) - .5) * 2.5;
    g[at(x, y)] = d > r + 2 ? G.DEEP : d > r ? G.WATER : d > r - 2.6 ? G.SAND : noise(x / 5 + 9, y / 5 + 3) > .69 ? G.BUSH : G.GRASS;
  }
  // 川：島を横切る曲線
  const ra = R() * Math.PI * 2, off = (R() - .5) * 22 * K, cs = Math.cos(ra), sn = Math.sin(ra), wv = 4 + R() * 4, wp = R() * 7, riv = [];
  for (let s = -42 * K; s <= 42 * K; s += .25) { const o = off + Math.sin(s / 9 + wp) * wv + Math.sin(s / 4 + wp * 2) * 1.2, x = C + cs * s - sn * o, y = C + sn * s + cs * o; riv.push([x, y]); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = Math.floor(x + i), Y = Math.floor(y + j); if (X < 0 || Y < 0 || X >= N || Y >= N) continue; if (Math.hypot(X + .5 - x, Y + .5 - y) < 1.5 && g[at(X, Y)] > G.WATER) g[at(X, Y)] = G.WATER; } }
  const bridges = [], land = riv.map((p, i) => [p, i]).filter(([p]) => Math.hypot(p[0] - C, p[1] - C) < 28 * K);
  const NB = Math.round(4 * K); for (let k = 0; k < NB && land.length > 40; k++) {
    const i = land[Math.floor(land.length * (k + .5 + (R() - .5) * .4) / NB)][1], p = riv[i], q = riv[Math.min(riv.length - 1, i + 3)], hz = Math.abs(q[1] - p[1]) > Math.abs(q[0] - p[0]);
    const bx = Math.floor(p[0]), by = Math.floor(p[1]); bridges.push({ x: bx * T, y: by * T, hz });
    for (let s = -4; s <= 4; s++) for (let t = 0; t < 2; t++) { const X = hz ? bx + s : bx + t, Y = hz ? by + t : by + s; if (g[at(X, Y)] === G.WATER) g[at(X, Y)] = G.BRIDGE; else if (g[at(X, Y)] === G.BUSH) g[at(X, Y)] = G.GRASS; }
  }
  // 建物と名所
  const used = [], spots = [], items = [];
  const fits = (x, y, bw, bh, m) => { if (x < 3 || y < 3 || x + bw > N - 3 || y + bh > N - 3) return false; if (used.some(u => x < u.x + u.w + m && x + bw + m > u.x && y < u.y + u.h + m && y + bh + m > u.y)) return false; for (let j = -1; j <= bh; j++) for (let i = -1; i <= bw; i++) if (![G.GRASS, G.BUSH].includes(g[at(x + i, y + j)])) return false; return true; };
  const put = (x, y, k) => { const i = at(x, y); w[i] = k; hp[i] = WHP[k]; };
  const find = (bw, bh, m, n = 400) => { for (let k = 0; k < n; k++) { const x = ri(5, N - 6 - bw), y = ri(5, N - 6 - bh); if (fits(x, y, bw, bh, m)) { used.push({ x, y, w: bw, h: bh }); return [x, y]; } } return null; };
  const floor = (x, y, bw, bh, f) => { for (let j = -1; j <= bh; j++) for (let i = -1; i <= bw; i++) g[at(x + i, y + j)] = (i < 0 || j < 0 || i === bw || j === bh) ? G.GRASS : f; };
  const ring = (x, y, bw, bh, k) => { for (let i = 0; i < bw; i++) { put(x + i, y, k); put(x + i, y + bh - 1, k); } for (let j = 0; j < bh; j++) { put(x, y + j, k); put(x + bw - 1, y + j, k); } };
  const gate = (x, y, bw, bh, s, o) => { for (let t = 0; t < 2; t++) { const X = s === 0 || s === 2 ? x + o + t : s === 1 ? x + bw - 1 : x, Y = s === 0 ? y : s === 2 ? y + bh - 1 : y + o + t; w[at(X, Y)] = 0; } };
  const drop = (x, y, k) => items.push({ x: x * T + T / 2, y: y * T + T / 2, k, t0: -99, t1: 1e9 });
  const pick = (hi) => { const e = Object.entries(ITEMS); let s = 0; for (const [, v] of e) s += v.w * (hi && v.sp ? 2 : 1); s *= R(); for (const [k, v] of e) { s -= v.w * (hi && v.sp ? 2 : 1); if (s <= 0) return k; } return 'heal'; };
  const inside = (x, y, bw, bh, n, hi) => { for (let k = 0, c = 0; k < 80 && c < n; k++) { const X = ri(x + 1, x + bw - 2), Y = ri(y + 1, y + bh - 2); if (w[at(X, Y)] || items.some(o => Math.floor(o.x / T) === X && Math.floor(o.y / T) === Y)) continue; drop(X, Y, pick(hi)); c++; } };
  const marks = [
    ['廃工場', 13, 10, (x, y, a, b) => { floor(x, y, a, b, G.PAVE); ring(x, y, a, b, W.METAL); gate(x, y, a, b, 0, 3); gate(x, y, a, b, 2, 8); gate(x, y, a, b, 1, 2); gate(x, y, a, b, 3, 5); for (let j = 3; j < 7; j++) put(x + 6, y + j, W.METAL); for (const [i, j] of [[2, 2], [3, 2], [9, 3], [10, 3], [3, 7], [9, 7]]) put(x + i, y + j, W.BOX); }],
    ['砦', 12, 12, (x, y, a, b) => { floor(x, y, a, b, G.PAVE); ring(x, y, a, b, W.STONE); for (let s = 0; s < 4; s++) gate(x, y, a, b, s, 5); for (const [i, j] of [[3, 3], [8, 3], [3, 8], [8, 8]]) put(x + i, y + j, W.STONE); }],
    ['遺跡', 12, 10, (x, y, a, b) => { floor(x, y, a, b, G.FLOOR); for (let j = 0; j < b; j += 3) for (let i = 0; i < a; i += 3) if (R() < .85) put(x + i, y + j, W.STONE); }],
    ['資材置き場', 12, 9, (x, y, a, b) => { floor(x, y, a, b, G.PAVE); for (const [i, j, l] of [[1, 1, 4], [7, 1, 4], [1, 4, 3], [6, 4, 3], [2, 7, 4], [8, 7, 3]]) for (let k = 0; k < l; k++) put(x + i + k, y + j, R() < .25 ? W.BOX : W.METAL); }],
  ];
  const big = R() < .5 ? marks : [...marks, ...marks.filter(() => R() < .5)];  // 広い島では同じ名所が2つあることもある
  for (const [name, a, b, f] of big.slice(0, Math.round(marks.length * K * K) - 1)) { const p = find(a, b, 4); if (!p) continue; f(p[0], p[1], a, b); inside(p[0], p[1], a, b, 9, true); spots.push({ name, x: (p[0] + a / 2) * T, y: (p[1] + b / 2) * T, big: 1 }); }
  for (let k = 0; k < Math.round(15 * K * K); k++) {
    const a = ri(6, 9), b = ri(5, 7), p = find(a, b, 3, 120); if (!p) continue; const [x, y] = p, m = R() < .75 ? W.WOOD : W.STONE;
    floor(x, y, a, b, G.FLOOR); ring(x, y, a, b, m); const s = ri(0, 3); gate(x, y, a, b, s, ri(1, (s % 2 ? b : a) - 3)); const s2 = (s + ri(1, 3)) % 4; gate(x, y, a, b, s2, ri(1, (s2 % 2 ? b : a) - 3));
    inside(x, y, a, b, ri(2, 4), false); spots.push({ x: (x + a / 2) * T, y: (y + b / 2) * T });
  }
  for (let k = 0; k < 900 * K * K; k++) { const x = ri(3, N - 4), y = ri(3, N - 4), i = at(x, y); if (![G.GRASS, G.BUSH].includes(g[i]) || w[i]) continue; if (used.some(u => x >= u.x - 1 && x <= u.x + u.w && y >= u.y - 1 && y <= u.y + u.h)) continue; let n = 0; for (let j = -1; j < 2; j++) for (let h = -1; h < 2; h++) if (w[at(x + h, y + j)] || g[at(x + h, y + j)] === G.BRIDGE) n++; if (!n && noise(x / 6, y / 6 + 5) > .5) put(x, y, W.TREE); }
  // ドラム缶：半分は名所や建物の近く、残りは島のあちこち
  for (let k = 0, c = 0; k < 3000 && c < Math.round(DRUMS * K * K); k++) { let x, y; if (k % 2 && spots.length) { const p = spots[ri(0, spots.length - 1)]; x = Math.floor(p.x / T) + ri(-8, 8); y = Math.floor(p.y / T) + ri(-8, 8); } else { x = ri(4, N - 5); y = ri(4, N - 5); } if (x < 3 || y < 3 || x > N - 4 || y > N - 4) continue; const i = at(x, y); if (![G.GRASS, G.FLOOR, G.PAVE, G.SAND].includes(g[i]) || w[i]) continue; let n = 0; for (let j = -1; j < 2; j++) for (let h = -1; h < 2; h++) if (w[at(x + h, y + j)]) n++; if (n > 2) continue; put(x, y, W.DRUM); c++; }
  // ジャンプ台：まわりが開けた草地に置く
  for (let k = 0, c = 0; k < 3000 && c < Math.round(PADS * K * K); k++) { const x = ri(5, N - 6), y = ri(5, N - 6); let ok = true; for (let j = -2; j < 3 && ok; j++) for (let h = -2; h < 3; h++) { const v = g[at(x + h, y + j)]; if (w[at(x + h, y + j)] || v < G.SAND || v === G.PAD) { ok = false; break; } } if (!ok || g[at(x, y)] !== G.GRASS) continue; g[at(x, y)] = G.PAD; c++; }
  for (let k = 0, c = 0; k < 900 * K * K && c < 46 * K * K; k++) { const x = ri(3, N - 4), y = ri(3, N - 4), i = at(x, y); if (g[i] < G.SAND || w[i] || items.some(o => Math.hypot(o.x / T - x, o.y / T - y) < 4)) continue; drop(x, y, pick(false)); c++; }
  return { seed, g, w, w0: w.slice(), hp, brk, items, spots, bridges };
}
export const tileAt = (M, x, y) => { const X = Math.floor(x / T), Y = Math.floor(y / T); return X < 0 || Y < 0 || X >= N || Y >= N ? 0 : M.g[Y * N + X]; };
export const wallAt = (M, x, y) => { const X = Math.floor(x / T), Y = Math.floor(y / T); return X < 0 || Y < 0 || X >= N || Y >= N ? 0 : M.w[Y * N + X]; };
// 直線に壁があるか
export function blocked(M, x0, y0, x1, y1) { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 14); for (let i = 1; i < n; i++) { const k = i / n; if (wallAt(M, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k)) return true; } return false; }
// 立てる場所を返す。壁ぎわで体が引っかかるときは、マスのまん中にずらす
export function clearSpot(M, x, y) { for (let r = 0; r < 900; r += 20) for (let a = 0; a < 12; a++) { const X = x + Math.cos(a * .5236) * r, Y = y + Math.sin(a * .5236) * r; if (tileAt(M, X, Y) >= G.SAND && !wallAt(M, X, Y)) { const tx = Math.floor(X / T) * T + T / 2, ty = Math.floor(Y / T) * T + T / 2; const room = [-13, 13].every(i => [-13, 13].every(j => tileAt(M, X + i, Y + j) && !wallAt(M, X + i, Y + j))); return r || !room ? [tx, ty] : [X, Y]; } } return [SIZE / 2, SIZE / 2]; }
