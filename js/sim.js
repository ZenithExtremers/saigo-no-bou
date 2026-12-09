// 試合の計算だけをする（画面や音にはさわらない）。描画と動画は frame() と events から作る
import { ULT_GAIN, ULT_TAKE, K, CHARS, DIFF, ITEMS, ZONE, ZONE0, PLAYERS, SUPPLY, TILE as T, GRID as N, SIZE, FALL, ORB_MAX, HEAL } from './data.js';
import { makeIsland, rng, G, W, tileAt, wallAt, blocked, clearSpot } from './island.js';
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, adiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const FL = { INV: 1, BUSH: 2, ICE: 4, SLOW: 8, SHIELD: 16, DECOY: 32, MOVE: 64, STUN: 128, DASH: 256, ULT: 512, GUARD: 1024 };
export const AN = { NONE: 0, ATK: 1, ABI: 2, THROW: 3 };
// 残り人数の目安（秒, 人）
const PACE = [[0, 24], [50, 20], [110, 14], [170, 9], [220, 5], [255, 2.6], [285, 0]];

const SIGHT = 440;  // CPUが敵に気づく距離
// 怯み対策：吹き飛ばしの倍率と、動けなくなった後に同じ効果を受けない時間（秒）
const KB = .35, CC_IMMUNE = 2;
const R0 = 14, DT = 1 / 60, KEEP = 24;

export class Sim {
  constructor({ seed, diff = 1, char = 0, drop = null, unlocked = 6, ai = false }) {
    this.M = makeIsland(seed); this.R = rng(seed ^ 0x5bd1e995); this.D = DIFF[diff]; this.t = 0; this.n = 0; this.ai = ai;
    this.ps = []; this.decoys = []; this.ev = []; this.log = []; this.ring = []; this.pend = []; this.clips = []; this.pair = new Map(); this.calm = 0; this.tq = []; this.warns = []; this.storm = null; this.evDone = false; this.supT = SUPPLY.first; this.rest = FALL + this.D.rest; this.over = false; this.overT = 0; this.nid = 100; this.duel = null;
    this.zones = this.makeZones();
    this.fs = []; const cnt = {};
    for (let i = 0; i < PLAYERS; i++) {
      const ci = i === 0 ? char : (i - 1) % unlocked, C = CHARS[ci]; cnt[ci] = (cnt[ci] || 0) + 1;
      let p; if (i === 0 && drop) p = drop; else { const s = this.M.spots, b = this.R() < .55 && s.length ? s[Math.floor(this.R() * s.length)] : null, a = this.R() * 6.28, r = Math.sqrt(this.R()) * 1050 * K; p = b ? [b.x + (this.R() - .5) * 260, b.y + (this.R() - .5) * 260] : [SIZE / 2 + Math.cos(a) * r, SIZE / 2 + Math.sin(a) * r]; }
      p = clearSpot(this.M, p[0], p[1]);
      if (i) for (let k = 0; k < 14 && this.fs.some(o => hyp(o.x - p[0], o.y - p[1]) < 210); k++) { const a = this.R() * 6.28; p = clearSpot(this.M, p[0] + Math.cos(a) * 170, p[1] + Math.sin(a) * 170); }
      this.fs.push({ id: i, own: i, ci, C, num: cnt[ci], x: p[0], y: p[1], kx: 0, ky: 0, aim: this.R() * 6.28, hp: C.hp, mhp: C.hp, cd: 0, acd: 2, acd2: 3, ult: 0, lv: 1, an: 0, at: 9, inv: 0, ice: 0, stun: 0, slow: 0, shield: 0, dash: null, hit: null, orb: { atk: 0, spd: 0, cdr: 0 }, sp: null, kills: 0, dead: false, place: 0, wp: 0, mv: false, hurtT: 9, seen: 9, last: -1, lastT: -99, killT: [], dealt: 0, in: { mx: 0, my: 0 },
        b: { next: this.R() * .5 + FALL, tgt: -1, st: 1, goal: null, path: null, pt: 0, aimE: 0, brave: .25 + this.R() * .75, rt: 0 } });
    }
    this.me = this.fs[0]; this.alive = PLAYERS;
  }
  makeZones() { const z = [{ x: SIZE / 2, y: SIZE / 2, r: ZONE0 }]; for (const [, , r] of ZONE) { const p = z[z.length - 1]; let x = p.x, y = p.y; for (let k = 0; k < 60; k++) { const a = this.R() * 6.28, d = this.R() * Math.max(0, Math.min(p.r, 1300 * K) - r) * .85, X = p.x + Math.cos(a) * d, Y = p.y + Math.sin(a) * d; if (tileAt(this.M, X, Y) >= G.SAND && !wallAt(this.M, X, Y) && hyp(X - SIZE / 2, Y - SIZE / 2) < 1150 * K) { x = X; y = Y; break; } } z.push({ x, y, r }); } return z; }
  zone(t = this.t) {
    let s = FALL; const Z = this.zones;
    for (let i = 0; i < ZONE.length; i++) { const [w, k, , d] = ZONE[i], a = Z[i], b = Z[i + 1]; if (t < s + w) return { ...a, n: b, d, i, mov: false, left: s + w - t }; s += w; if (t < s + k) { const q = (t - s) / k; return { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, r: a.r + (b.r - a.r) * q, n: b, d, i, mov: true, left: s + k - t }; } s += k; }
    const l = Z[Z.length - 1]; return { ...l, n: l, d: ZONE[ZONE.length - 1][3], i: ZONE.length, mov: false, left: 0 };
  }
  emit(k, x, y, o) { const e = { t: this.t, k, x, y, ...o }; this.ev.push(e); this.log.push(e); }
  name(i) { const f = this.fs[i]; return f.C.id; }
  // ---- 1コマ進める ----
  step() {
    const dt = DT, M = this.M; this.t += dt; this.n++; const z = this.z = this.zone();
    if (this.over) this.overT += dt;
    if (this.tq.length) { const l = this.tq; this.tq = []; for (const q of l) if (q.t <= this.t) q.fn(); else this.tq.push(q); }
    if (!this.over && !this.evDone && this.alive <= 5 && this.t > FALL) { this.evDone = true; this.bigEvent(); }
    if (this.storm && !this.over) this.stormStep();
    if (false) this.calm = clamp((this.want2(this.t) - this.alive - (this.ai ? 0 : this.me.kills * .5)) / 2 + .8, 0, 1);  // 減りすぎていたら、CPU同士の戦いは決着がつきにくくなる（戦うのはやめない。プレイヤーの撃破は半分だけ数える）
    if (this.t > FALL) for (const f of this.fs) if (!f.dead) { if (f.id || this.ai) this.think(f, dt); this.act(f, f.in, dt); }
    for (const f of this.fs) if (!f.dead) this.move(f, dt);
    for (const d of this.decoys) { d.life -= dt; d.in.mx = Math.cos(d.a); d.in.my = Math.sin(d.a); d.aim = d.a; const x = d.x, y = d.y; this.move(d, dt); if (hyp(d.x - x, d.y - y) < .8) d.a += 1.9; if (d.life <= 0 || d.hp <= 0) { d.gone = true; this.emit('puff', d.x, d.y, { c: d.C.c }); } }
    this.decoys = this.decoys.filter(d => !d.gone);
    for (const p of this.ps) this.proj(p, dt); this.ps = this.ps.filter(p => !p.gone);
    if (!this.over) for (const f of this.fs) if (!f.dead && hyp(f.x - z.x, f.y - z.y) > z.r) { f.out = (f.out || 0) + dt; if (f.out > .5) { f.out -= .5; this.hurt(f, z.d * .5, f.last >= 0 && this.t - f.lastT < 7 ? f.last : -1, { zone: true }); } } else f.out = 0;
    if (!this.over && this.t > this.supT) this.supply();
    if (this.t > FALL) for (const o of M.items) if (o.t1 > 1e8 && o.t0 <= this.t) for (const f of this.fs) if (!f.dead && Math.abs(f.x - o.x) < 30 && Math.abs(f.y - o.y) < 30 && this.take(f, o)) break;
    if (this.n % 2 === 0) { this.ring.push(this.frame()); if (this.ring.length > KEEP * 30) this.ring.shift(); while (this.log.length && this.log[0].t < this.t - KEEP) this.log.shift(); }
    for (const c of this.pend) if (this.t >= c.t1) { c.done = true; this.cut(c); } if (this.pend.length) this.pend = this.pend.filter(c => !c.done);
    if (!this.over && !this.duel && this.alive === 2) { const a = this.fs.filter(f => !f.dead); this.duel = { t: this.t, ids: [a[0].id, a[1].id] }; this.emit('duel', a[0].x, a[0].y, { ids: this.duel.ids }); }
  }
  // 補給：次の安全地帯の中にアイテムが落ちてくる
  supply() {
    this.supT = this.t + SUPPLY.every; const z = this.z.n.r > 70 ? this.z.n : this.z, n = clamp(Math.round(this.alive * SUPPLY.per), SUPPLY.min, SUPPLY.max), r = Math.max(40, z.r * .85), W = Object.entries(SUPPLY.w), sum = W.reduce((a, b) => a + b[1], 0), at = [];
    for (let i = 0; i < n; i++) { let p, k = 0; do { const a = this.R() * 6.28, d = Math.sqrt(this.R()) * r; p = clearSpot(this.M, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d); } while (++k < 12 && at.some(q => hyp(q[0] - p[0], q[1] - p[1]) < Math.min(160, r * .5))); at.push(p); let q = this.R() * sum, kind = 'heal'; for (const [a, b] of W) { q -= b; if (q <= 0) { kind = a; break; } } if (!i) kind = 'heal'; this.M.items.push({ x: p[0], y: p[1], k: kind, ts: this.t, t0: this.t + SUPPLY.fall + i * .12, t1: 1e9, sup: 1 }); }
    this.emit('supply', z.x, z.y, { n });
  }
  after(s, fn) { this.tq.push({ t: this.t + s, fn }); }
  // 終盤の大事件（残り5人で1回）
  bigEvent() {
    const z = this.z.n.r > 60 ? this.z.n : this.z, kind = this.R() < .5 ? 'gold' : 'storm';
    if (kind === 'gold') for (let i = 0; i < 3; i++) { const a = i * 2.09 + this.R(), p = clearSpot(this.M, z.x + Math.cos(a) * Math.min(160, z.r * .5), z.y + Math.sin(a) * Math.min(160, z.r * .5)); this.M.items.push({ x: p[0], y: p[1], k: 'gold', ts: this.t, t0: this.t + 1.4, t1: 1e9, sup: 1 }); }
    else this.storm = { until: this.t + 18, next: this.t + 1.2 };
    this.emit('event', z.x, z.y, { kind });
  }
  stormStep() {
    const S = this.storm; if (this.t > S.until) { this.storm = null; return; } if (this.t < S.next) return; S.next = this.t + .45;
    const live = this.fs.filter(f => !f.dead), z = this.z; let x, y;
    if (this.R() < .55 && live.length) { const f = live[Math.floor(this.R() * live.length)]; x = f.x + (this.R() - .5) * 170; y = f.y + (this.R() - .5) * 170; } else { const a = this.R() * 6.28, r = Math.sqrt(this.R()) * Math.max(80, z.r); x = z.x + Math.cos(a) * r; y = z.y + Math.sin(a) * r; }
    const w = { x, y, r: 72, t0: this.t, t1: this.t + 1.1 }; this.warns.push(w);
    this.after(1.1, () => { this.warns = this.warns.filter(q => q !== w); this.emit('strike', x, y, {}); for (const f of this.fs.concat(this.decoys)) if (!f.dead && !f.gone && hyp(f.x - x, f.y - y) < w.r) this.hurt(f, 30, -1, { a: Math.atan2(f.y - y, f.x - x), kb: 120, big: true, storm: true }); this.dig(x, y, 40); });
  }
  take(f, o) {
    const k = o.k, I = ITEMS[k];
    if (k === 'soul') { if (f.sp) return false; f.sp = 'soul'; f.spc = o.c; f.spn = 2; }
    else if (k === 'gold') { f.hp = f.mhp; f.ult = 100; for (const q of ['atk', 'spd', 'cdr']) f.orb[q] = Math.min(ORB_MAX, f.orb[q] + 1); }
    else if (k === 'heal') { if (f.hp >= f.mhp) return false; f.hp = Math.min(f.mhp, f.hp + HEAL); }
    else if (I.sp) { if (f.sp) return false; f.sp = k; }
    else { if (f.orb[k] >= ORB_MAX) return false; f.orb[k]++; }
    o.t1 = this.t; this.emit('get', o.x, o.y, { i: k, id: f.id }); return true;
  }
  want2(t) { const P = PACE; for (let i = 1; i < P.length; i++) if (t < P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return 0; }
  spd(f) { const g = tileAt(this.M, f.x, f.y); return f.C.spd * (1 + f.orb.spd * .07) * (g === G.WATER ? .58 : 1) * (f.slow > 0 ? .74 : 1) * (f.shield > 0 ? .85 : 1) * (f.inv > 0 ? 1.15 : 1); }
  free(x, y, r = R0) { const M = this.M; for (let j = -1; j < 2; j += 2) for (let i = -1; i < 2; i += 2) { const X = x + i * r * .85, Y = y + j * r * .85; if (wallAt(M, X, Y) || !tileAt(M, X, Y)) return false; } return true; }
  move(f, dt) {
    for (const k of ['inv', 'ice', 'stun', 'slow', 'shield', 'cd', 'acd', 'acd2']) if (f[k] > 0) f[k] = Math.max(0, f[k] - dt);
    if (f.hurtT > 7 && f.hp < f.mhp && !f.life) f.hp = Math.min(f.mhp, f.hp + f.mhp * .035 * dt);  // しばらく攻撃されなければ少しずつ回復
    f.at += dt; f.hurtT += dt; f.seen += dt; f.bush = tileAt(this.M, f.x, f.y) === G.BUSH;
    if (this.t < FALL) return;
    if (!f.dash && !f.life && f.ice <= 0 && f.stun <= 0 && tileAt(this.M, f.x, f.y) === G.PAD && !(f.padT > this.t)) { const m = hyp(f.in.mx, f.in.my), a = m > .2 ? Math.atan2(f.in.my, f.in.mx) : f.aim; f.dash = { k: 'pad', a, v: 700, t: .5, d: 0, h: new Set() }; f.padT = this.t + 1; this.emit('pad', f.x, f.y, {}); }
    let vx = 0, vy = 0; f.mv = false;
    if (f.dash) { const d = f.dash; d.t -= dt; vx = Math.cos(d.a) * d.v; vy = Math.sin(d.a) * d.v; this.dashHit(f, d); if (d.t <= 0) { f.dash = null; if (d.k === 'ram') f.shield = 2.2; } }
    else if (f.ice <= 0 && f.stun <= 0) { const m = hyp(f.in.mx, f.in.my); if (m > .12) { const s = this.spd(f) * Math.min(1, m) * (f.an === AN.ATK && f.at < .16 ? .55 : 1); vx = f.in.mx / m * s; vy = f.in.my / m * s; f.mv = true; } }
    vx += f.kx; vy += f.ky; const q = Math.pow(.0015, dt); f.kx *= q; f.ky *= q;
    const sp = hyp(vx, vy), n = Math.max(1, Math.ceil(sp * dt / 10)), ox = f.x, oy = f.y;
    for (let i = 0; i < n; i++) { const x = f.x + vx * dt / n, y = f.y + vy * dt / n; if (this.free(x, f.y)) f.x = x; else if (f.dash && f.dash.k === 'ram') this.ram(f, Math.sign(vx), 0); if (this.free(f.x, y)) f.y = y; else if (f.dash && f.dash.k === 'ram') this.ram(f, 0, Math.sign(vy)); }
    if (!this.free(f.x, f.y)) [f.x, f.y] = clearSpot(this.M, f.x, f.y);
    f.wp += hyp(f.x - ox, f.y - oy);
    if (!f.dash && !f.life) for (const o of this.fs) if (o !== f && !o.dead) { const dx = f.x - o.x, dy = f.y - o.y, d = hyp(dx, dy); if (d < 24 && d > .01) { const p = (24 - d) * .25, X = f.x + dx / d * p, Y = f.y + dy / d * p; if (this.free(X, Y)) { f.x = X; f.y = Y; } } }
  }
  ram(f, sx, sy) { for (const s of [-1, 0, 1]) this.dig(f.x + sx * 22 + (sy ? s * 14 : 0), f.y + sy * 22 + (sx ? s * 14 : 0), 999); }
  dig(x, y, d, src = -1) { const X = Math.floor(x / T), Y = Math.floor(y / T), i = Y * N + X, M = this.M; if (X < 0 || Y < 0 || X >= N || Y >= N || !M.w[i]) return false; M.hp[i] -= d; if (M.hp[i] <= 0) { const w = M.w[i]; this.emit('break', X * T + 20, Y * T + 20, { w }); M.w[i] = 0; M.brk[i] = this.t; if (w === W.DRUM) this.after(.12, () => this.boom(X * T + 20, Y * T + 20, 95, 34, src, 'drum')); } else this.emit('chip', x, y, { w: M.w[i] }); return true; }
  // ---- 攻撃 ----
  sees(a, b, los = true) { if (b.dead || b.gone) return false; const d = hyp(a.x - b.x, a.y - b.y); if (b.inv > 0 && d > 46) return false; if (b.bush && d > 92 && b.seen > .9 && !(a.bush && d < 160)) return false; return !los || !blocked(this.M, a.x, a.y, b.x, b.y); }
  foes(f) { return this.fs.concat(this.decoys).filter(o => o.own !== f.id && !o.dead && !o.gone); }
  autoAim(f, r) { let b = null, bd = r; for (const o of this.foes(f)) { const d = hyp(o.x - f.x, o.y - f.y); if (d < bd && this.sees(f, o)) { bd = d; b = o; } } return b; }
  act(f, i, dt) {
    if (f.hit) { f.hit.t -= dt; if (f.hit.t <= 0) { const h = f.hit; f.hit = null; this.strike(f, h); } }
    if (f.ice > 0 || f.stun > 0 || f.dash) { i.abi = i.ab2 = i.sp = i.ult = false; return; }
    const C = f.C, me = f.id === 0 && !this.ai;
    const at = r => { if (i.aim != null) return i.aim; if (me) { const o = this.autoAim(f, r); if (o) return Math.atan2(o.y - f.y, o.x - f.x); } return f.aim; };
    if (i.aim != null) f.aim = i.aim; else if (f.mv && f.at > .3 && hyp(i.mx, i.my) > .12) f.aim = Math.atan2(i.my, i.mx);
    if (i.ult) { i.ult = false; if (f.ult >= 100) { f.aim = i.ultA != null ? i.ultA : at(380); this.ultimate(f, i); return; } }
    if (i.abi) { i.abi = false; if (f.acd <= 0) { if (i.abiA != null) f.aim = i.abiA; else f.aim = at(C.id === 'CANNON' ? 430 : 290); this.ability(f, i); return; } }
    if (i.ab2) { i.ab2 = false; if (f.acd2 <= 0) { f.aim = i.ab2A != null ? i.ab2A : at(300); this.ability2(f, i); return; } }
    if (i.sp) { i.sp = false; if (f.sp) { if (i.spA != null) f.aim = i.spA; else f.aim = at(300); this.special(f, i); } }
    if (i.atk && f.cd <= 0) { f.aim = at(C.rng * 1.25); f.cd = C.cd; f.an = AN.ATK; f.at = 0; f.sw = !f.sw; f.seen = 0; f.hit = { t: C.kind === 'melee' ? (C.id === 'TITAN' ? .17 : .07) : .05, a: f.aim, x2: f.inv > 0 }; f.inv = 0; this.emit('swing', f.x, f.y, { c: f.ci, a: f.aim, id: f.id, s: f.sw ? 1 : -1 }); }
  }
  pow(f) { return 1 + f.orb.atk * .13; }
  strike(f, h) {
    const C = f.C, p = this.pow(f) * (h.x2 ? 2 : 1), a = h.a;
    if (C.kind === 'melee') {
      let hit = false; const arc = C.id === 'TITAN' ? 1.15 : .95;
      for (const o of this.foes(f)) { const dx = o.x - f.x, dy = o.y - f.y, d = hyp(dx, dy); if (d < C.rng + 12 && (d < 24 || Math.abs(adiff(Math.atan2(dy, dx), a)) < arc) && !blocked(this.M, f.x, f.y, o.x, o.y)) { hit = true; this.hurt(o, C.dmg * p, f.id, { a: Math.atan2(dy, dx), kb: C.id === 'TITAN' ? 330 : 120, big: h.x2 || C.id === 'TITAN' }); } }
      if (!hit) this.dig(f.x + Math.cos(a) * 34, f.y + Math.sin(a) * 34, C.dmg, f.id);
    } else if (C.kind === 'bolt') {
      let o = null, bd = 1e9; for (const q of this.foes(f)) { const d = hyp(q.x - f.x, q.y - f.y); if (d < C.rng + 10 && Math.abs(adiff(Math.atan2(q.y - f.y, q.x - f.x), a)) < .3 && d < bd && !blocked(this.M, f.x, f.y, q.x, q.y)) { bd = d; o = q; } }
      const pts = [[f.x + Math.cos(a) * 18, f.y + Math.sin(a) * 18 - 24]];
      if (!o) { let r = 20; while (r < C.rng && !wallAt(this.M, f.x + Math.cos(a) * r, f.y + Math.sin(a) * r)) r += 12; pts.push([f.x + Math.cos(a) * r, f.y + Math.sin(a) * r - 20]); this.dig(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, C.dmg); }
      else { pts.push([o.x, o.y - 24]); this.hurt(o, C.dmg * p, f.id, { a, kb: 50 }); const n = this.foes(f).filter(q => q !== o && !q.dead && hyp(q.x - o.x, q.y - o.y) < 145 && !blocked(this.M, q.x, q.y, o.x, o.y))[0]; if (n) { pts.push([n.x, n.y - 24]); this.hurt(n, C.dmg * p * .7, f.id, { a, kb: 30 }); } }
      this.emit('bolt', f.x, f.y, { pts });
    } else { const s = C.kind === 'shell' ? 440 : 500; this.ps.push({ k: C.kind, x: f.x + Math.cos(a) * 16, y: f.y + Math.sin(a) * 16, a, vx: Math.cos(a) * s, vy: Math.sin(a) * s, o: f.id, d: C.dmg * p, l: C.rng / s, t: 0, z: 22 }); }
  }
  lob(f, k, tx, ty, T1, o) { this.ps.push({ k, x: f.x, y: f.y, sx: f.x, sy: f.y, tx, ty, T1, t: 0, o: f.id, a: f.aim, z: 24, ...o }); }
  ability(f, i, C = f.C) {
    const a = f.aim, p = this.pow(f); if (C === f.C) f.acd = C.acd * (1 - f.orb.cdr * .13); f.an = AN.ABI; f.at = 0; f.seen = 0; f.hit = null;
    this.emit('abi', f.x, f.y, { c: CHARS.indexOf(C), a, id: f.id });
    if (C.id === 'BLADES') f.dash = { k: 'cut', a, v: 880, t: .23, d: 27 * p, h: new Set() };
    else if (C.id === 'TITAN') f.dash = { k: 'ram', a, v: 500, t: .5, d: 23 * p, h: new Set() };
    else if (C.id === 'PHANTOM') { let r = 0; for (let q = 20; q <= 190; q += 10) if (this.free(f.x + Math.cos(a) * q, f.y + Math.sin(a) * q)) r = q; const x = f.x, y = f.y; f.x += Math.cos(a) * r; f.y += Math.sin(a) * r; f.inv = 2.6; f.seen = 9; this.emit('blink', x, y, { x2: f.x, y2: f.y, c: C.c }); }
    else if (C.id === 'CANNON') { const o = this.autoAim(f, 440), man = i.abiA != null, d = man ? i.abiR || 260 : o ? clamp(hyp(o.x - f.x, o.y - f.y), 80, 430) : 240, cx = f.x + Math.cos(a) * d, cy = f.y + Math.sin(a) * d; for (let k = 0; k < 3; k++) { const b = this.R() * 6.28; this.lob(f, 'mortar', cx + (k ? Math.cos(b) * 62 : 0), cy + (k ? Math.sin(b) * 62 : 0), .72 + k * .2, { r: 78, d: 21 * p }); } }
    else if (C.id === 'FROST') { this.emit('nova', f.x, f.y, { r: 135 }); for (const o of this.foes(f)) { const d = hyp(o.x - f.x, o.y - f.y); if (d < 140 && !blocked(this.M, f.x, f.y, o.x, o.y)) { this.hurt(o, 15 * p, f.id, { a: Math.atan2(o.y - f.y, o.x - f.x), kb: 40 }); this.cc(o, 'ice', .55); o.dash = null; } } }
    else if (C.id === 'VOLT') { const l = this.foes(f).filter(o => hyp(o.x - f.x, o.y - f.y) < 255 && this.sees(f, o)).sort((q, w) => hyp(q.x - f.x, q.y - f.y) - hyp(w.x - f.x, w.y - f.y)).slice(0, 3); for (const o of l) { this.emit('strike', o.x, o.y, {}); this.hurt(o, 24 * p, f.id, { a: Math.atan2(o.y - f.y, o.x - f.x), kb: 60, big: true }); this.cc(o, 'stun', .3); } if (!l.length) this.emit('strike', f.x + Math.cos(a) * 110, f.y + Math.sin(a) * 110, {}); }
  }
  // 必殺技
  ultimate(f, i) {
    const C = f.C, a = f.aim, p = this.pow(f); f.ult = 0; f.an = AN.ABI; f.at = 0; f.seen = 0; f.hit = null; f.cci = Math.max(f.cci || 0, this.t + 1.2);
    this.emit('ult', f.x, f.y, { c: f.ci, a, id: f.id, nm: C.ult });
    const near = (r, n) => this.foes(f).filter(o => !o.life && hyp(o.x - f.x, o.y - f.y) < r && this.sees(f, o)).sort((q, w) => hyp(q.x - f.x, q.y - f.y) - hyp(w.x - f.x, w.y - f.y)).slice(0, n);
    if (C.id === 'BLADES') { const l = near(330, 3); if (!l.length) f.dash = { k: 'cut', a, v: 900, t: .3, d: 30 * p, h: new Set() }; l.forEach((o, k) => this.after(.16 * k + .05, () => { if (f.dead || o.dead) return; const b = Math.atan2(o.y - f.y, o.x - f.x), x0 = f.x, y0 = f.y; for (const r of [34, 22, 0]) { const X = o.x + Math.cos(b) * r, Y = o.y + Math.sin(b) * r; if (this.free(X, Y)) { f.x = X; f.y = Y; break; } } f.aim = b; f.an = AN.ATK; f.at = 0; f.sw = !f.sw; this.emit('blink', x0, y0, { x2: f.x, y2: f.y, c: C.c }); this.emit('swing', f.x, f.y, { c: f.ci, a: b, id: f.id, s: f.sw ? 1 : -1 }); this.hurt(o, 34 * p, f.id, { a: b, kb: 220, big: true }); })); }
    else if (C.id === 'CANNON') { const o = near(460, 1)[0], d = i.ultA != null ? i.ultR || 300 : o ? hyp(o.x - f.x, o.y - f.y) : 260, cx = f.x + Math.cos(a) * d, cy = f.y + Math.sin(a) * d; for (let k = 0; k < 8; k++) { const b = this.R() * 6.28, r = k ? 40 + this.R() * 90 : 0; this.lob(f, 'mortar', cx + Math.cos(b) * r, cy + Math.sin(b) * r, .6 + k * .13, { r: 66, d: 22 * p }); } }
    else if (C.id === 'PHANTOM') { f.inv = 4; f.seen = 9; for (let k = 0; k < 3; k++) { const A = a + (k - 1) * 1.3; this.decoys.push({ ...f, id: this.nid++, own: f.id, hp: 30, mhp: 30, dead: false, orb: { ...f.orb }, in: { mx: 0, my: 0 }, dash: null, hit: null, a: A, life: 6, kx: 0, ky: 0, hpv: f.hp / f.mhp, inv: 0 }); } this.emit('clone', f.x, f.y, { c: C.c }); }
    else if (C.id === 'TITAN') { f.guard = this.t + 4; f.cci = this.t + 4; for (const o of near(150, 9)) { this.hurt(o, 18 * p, f.id, { a: Math.atan2(o.y - f.y, o.x - f.x), kb: 320, big: true }); this.cc(o, 'stun', .3); } for (let j = -4; j <= 4; j++) for (let k = -4; k <= 4; k++) if (hyp(j, k) * T < 150) this.dig(f.x + j * T, f.y + k * T, 90, f.id); }
    else if (C.id === 'FROST') { this.emit('nova', f.x, f.y, { r: 280 }); for (const o of this.foes(f)) if (hyp(o.x - f.x, o.y - f.y) < 285 && !blocked(this.M, f.x, f.y, o.x, o.y)) { this.hurt(o, 26 * p, f.id, { a: Math.atan2(o.y - f.y, o.x - f.x), kb: 60 }); this.cc(o, 'ice', .8); } }
    else if (C.id === 'VOLT') for (let k = 0; k < 6; k++) this.after(.28 * k + .1, () => { if (f.dead) return; const l = near(360, 6); if (!l.length) { this.emit('strike', f.x + Math.cos(a) * 140, f.y + Math.sin(a) * 140, {}); return; } const o = l[k % l.length]; this.emit('strike', o.x, o.y, {}); this.hurt(o, 17 * p, f.id, { a: Math.atan2(o.y - f.y, o.x - f.x), kb: 60, big: true }); });
  }
  // 2つ目の能力
  ability2(f, i) {
    const C = f.C, a = f.aim, p = this.pow(f), cs = Math.cos(a), sn = Math.sin(a); f.acd2 = C.acd2 * (1 - f.orb.cdr * .13); f.an = AN.ABI; f.at = 0; f.seen = 0; f.hit = null; f.inv = 0;
    this.emit('abi2', f.x, f.y, { c: f.ci, a, id: f.id });
    const area = (r, d, kb, o = {}) => { for (const q of this.foes(f)) { const D = hyp(q.x - f.x, q.y - f.y); if (D < r && !blocked(this.M, f.x, f.y, q.x, q.y)) { this.hurt(q, d, f.id, { a: Math.atan2(q.y - f.y, q.x - f.x), kb, big: true }); if (o.stun) { this.cc(q, 'stun', o.stun); q.dash = null; } } } };
    if (C.id === 'BLADES') { area(92, 21 * p, 260); for (let k = 0; k < 8; k++) this.dig(f.x + Math.cos(k * .785) * 50, f.y + Math.sin(k * .785) * 50, 30); }
    else if (C.id === 'CANNON') { this.ps.push({ k: 'shell', x: f.x + cs * 16, y: f.y + sn * 16, a, vx: cs * 560, vy: sn * 560, o: f.id, d: 24 * p, l: .7, t: 0, z: 22, big: 1 }); f.kx -= cs * 620; f.ky -= sn * 620; this.emit('recoil', f.x, f.y, { a }); }
    else if (C.id === 'PHANTOM') this.ps.push({ k: 'knife', x: f.x + cs * 14, y: f.y + sn * 14, a, vx: cs * 720, vy: sn * 720, o: f.id, d: 14 * p, l: .45, t: 0, z: 26 });
    else if (C.id === 'TITAN') { area(115, 16 * p, 260, { stun: .3 }); for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) if (hyp(j, k) * T < 115) this.dig(f.x + j * T, f.y + k * T, 70); }
    else if (C.id === 'FROST') for (let k = -2; k <= 2; k++) { const b = a + k * .2; this.ps.push({ k: 'ice', x: f.x + Math.cos(b) * 16, y: f.y + Math.sin(b) * 16, a: b, vx: Math.cos(b) * 520, vy: Math.sin(b) * 520, o: f.id, d: 9 * p, l: .5, t: 0, z: 22 }); }
    else if (C.id === 'VOLT') f.dash = { k: 'volt', a, v: 980, t: .22, d: 17 * p, h: new Set() };
  }
  special(f, i) {
    if (f.sp === 'soul') { const C = CHARS[f.spc]; if (!C) { f.sp = null; return; } this.ability(f, i, C); if (--f.spn <= 0) f.sp = null; return; }
    const k = f.sp, a = f.aim; f.sp = null; f.an = AN.THROW; f.at = 0; f.seen = 0;
    if (k === 'bomb') { const o = this.autoAim(f, 310), d = i.spA != null ? i.spR || 220 : o ? hyp(o.x - f.x, o.y - f.y) : 190; this.lob(f, 'bomb', f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, .85, { r: 112, d: 46 * this.pow(f) }); this.emit('throw', f.x, f.y, {}); }
    else if (k === 'clone') { for (let s = -1; s < 2; s += 2) { const A = a + s * .9; this.decoys.push({ ...f, id: this.nid++, own: f.id, hp: 22, mhp: 22, dead: false, orb: { ...f.orb }, in: { mx: 0, my: 0 }, dash: null, hit: null, a: A, life: 6, kx: 0, ky: 0, hpv: f.hp / f.mhp }); } this.emit('clone', f.x, f.y, { c: f.C.c }); }
    else { const z = this.z.n.r > 60 ? this.z.n : this.z; let b = null, bs = -1; for (let q = 0; q < 16; q++) { const A = this.R() * 6.28, r = Math.sqrt(this.R()) * Math.min(z.r * .8, 900 * K), p = clearSpot(this.M, z.x + Math.cos(A) * r, z.y + Math.sin(A) * r), s = Math.min(700, ...this.foes(f).map(o => hyp(o.x - p[0], o.y - p[1]))); if (s > bs) { bs = s; b = p; } } this.emit('blink', f.x, f.y, { x2: b[0], y2: b[1], c: '#0fa3c7' }); [f.x, f.y] = b; f.b.path = null; f.b.tgt = -1; }
  }
  dashHit(f, d) { if (d.k === 'pad') return; for (const o of this.foes(f)) if (!d.h.has(o.id) && hyp(o.x - f.x, o.y - f.y) < (d.k === 'ram' ? 40 : 36)) { d.h.add(o.id); this.hurt(o, d.d, f.id, { a: d.a, kb: d.k === 'ram' ? 560 : 150, big: true }); if (d.k === 'ram') this.cc(o, 'stun', .25); if (d.k === 'volt') { this.cc(o, 'stun', .35); o.dash = null; this.emit('strike', o.x, o.y, { small: 1 }); } } }
  boom(x, y, r, d, o, k) { this.emit('boom', x, y, { r, s: k }); for (const f of this.fs.concat(this.decoys)) if (!f.dead && !f.gone && f.own !== o) { const q = hyp(f.x - x, f.y - y); if (q < r + 10) this.hurt(f, d * (q < r * .5 ? 1 : .65), o, { a: Math.atan2(f.y - y, f.x - x), kb: r * 2.6, big: r > 60 }); } const n = Math.ceil(r / T); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const X = x + i * T, Y = y + j * T; if (hyp(i, j) * T < r + 12) this.dig(X, Y, d * 2.2, o); } }
  proj(p, dt) {
    p.t += dt;
    if (p.T1) { const q = Math.min(1, p.t / p.T1); p.x = p.sx + (p.tx - p.sx) * q; p.y = p.sy + (p.ty - p.sy) * q; p.z = 24 * (1 - q) + Math.sin(q * Math.PI) * (p.k === 'mortar' ? 170 : 90); if (q >= 1) { p.gone = true; this.boom(p.x, p.y, p.r, p.d, p.o, p.k); } return; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; let end = p.l <= 0, tg = null;
    if (this.dig(p.x, p.y, p.k === 'shell' || p.k === 'knife' ? 0 : p.d, p.o)) end = true;
    for (const o of this.fs.concat(this.decoys)) if (!o.dead && !o.gone && o.own !== p.o && hyp(o.x - p.x, o.y - p.y) < 22) { tg = o; end = true; break; }
    if (!end) return; p.gone = true;
    if (p.k === 'shell') this.boom(p.x, p.y, p.big ? 62 : 44, p.d, p.o, 'shell'); else if (p.k === 'knife') { this.emit('chip', p.x, p.y, { w: 2 }); if (tg) { this.hurt(tg, p.d, p.o, { a: p.a, kb: 30 }); this.cc(tg, 'stun', .5); tg.dash = null; this.emit('pin', tg.x, tg.y, {}); } } else { this.emit('ice', p.x, p.y, {}); if (tg) { this.hurt(tg, p.d, p.o, { a: p.a, kb: 40 }); tg.slow = .9; } }
  }
  // 動けなくする効果。切れた後しばらくは受けない（続けてハメられない）
  cc(f, k, t) { if (f.life || this.t < (f.cci || 0)) return; f[k] = Math.max(f[k], t); f.dash = null; f.cci = this.t + t + CC_IMMUNE; this.emit('cc', f.x, f.y, { id: f.id }); }
  hurt(f, d, src, o = {}) {
    if (f.dead || f.gone || this.over || this.t < FALL) return;
    if (f.life) { f.hp -= d; f.hurtT = 0; this.emit('hit', f.x, f.y, { a: o.a || 0, big: 0, d: 0, id: f.id }); return; }
    if (!o.zone && f.guard > this.t) { d *= .65; o.kb = 0; this.emit('guard', f.x, f.y, { a: o.a + Math.PI || 0 }); }
    if (!o.zone) { if (f.dash && f.dash.k === 'ram') d *= .5; else if (f.shield > 0 && Math.abs(adiff((o.a || 0) + Math.PI, f.aim)) < 1.2) { d *= .3; o.kb = 0; this.emit('guard', f.x, f.y, { a: f.aim }); } if (f.id === 0 && !this.ai) d *= this.D.hit; }
    const s = src >= 0 ? this.fs[src] : null; d = Math.min(d, f.hp); f.hp -= d; f.hurtT = 0; f.seen = Math.min(f.seen, .5);
    if (s && !o.zone) { f.last = src; f.lastT = this.t; s.dealt += d; s.b.hitT = this.t; s.ult = Math.min(100, s.ult + d * ULT_GAIN); f.ult = Math.min(100, f.ult + d * ULT_TAKE); const a = Math.min(src, f.id), b = Math.max(src, f.id), k = a * 64 + b; let p = this.pair.get(k); if (!p || this.t - p.t1 > 4.5) this.pair.set(k, p = { t0: this.t, t1: 0, d: {} }); p.t1 = this.t; p.d[src] = (p.d[src] || 0) + d; if ((f.b.tgt < 0 || this.R() < .35) && !(src && f.b.truce > this.t) && (src || this.t - f.lastT < 9)) f.b.tgt = src; }
    if (o.kb) { const kb = Math.min(o.kb * KB, 150); f.kx += Math.cos(o.a) * kb; f.ky += Math.sin(o.a) * kb; const m = hyp(f.kx, f.ky); if (m > 220) { f.kx *= 220 / m; f.ky *= 220 / m; } }
    this.emit(o.zone ? 'burn' : 'hit', f.x, f.y, { a: o.a || 0, big: o.big ? 1 : 0, d: Math.round(d), id: f.id, src });
    if (f.hp <= .01) this.kill(f, s, o);
  }
  kill(f, s, o) {
    f.dead = true; f.place = this.alive--; f.hp = 0; f.deadT = this.t; f.by = s ? s.id : -1;
    if (f.b.tgt === 0) this.rest = this.t + this.D.rest;  // 倒した直後は、次の敵が来るまで少し間をあける
    if (s) { s.kills++; s.killT.push(this.t); }
    this.emit('ko', f.x, f.y, { id: f.id, src: s ? s.id : -1, a: o.a || 0, alive: this.alive });
    const ks = []; if (f.sp && f.sp !== 'soul') ks.push(f.sp); ks.push('heal'); const own = ['atk', 'spd', 'cdr'].filter(k => f.orb[k]); ks.push(own.length ? own[Math.floor(this.R() * own.length)] : ['atk', 'spd', 'cdr'][Math.floor(this.R() * 3)]);
    if (s && s.id !== f.id) { const a = this.R() * 6.28, q = clearSpot(this.M, f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 20); this.M.items.push({ x: q[0], y: q[1], k: 'soul', c: f.ci, t0: this.t + .25, t1: 1e9 }); }
    ks.forEach((k, i) => { const a = this.R() * 6.28, p = clearSpot(this.M, f.x + Math.cos(a) * 34, f.y + Math.sin(a) * 34 + i * 4); this.M.items.push({ x: p[0], y: p[1], k, t0: this.t + .25, t1: 1e9 }); });
    if (this.alive === 1) { const w = this.fs.find(q => !q.dead); w.place = 1; this.over = true; this.win = w; this.emit('win', w.x, w.y, { id: w.id }); const L = this.duel ? this.t - this.duel.t : 0; this.want({ type: 'duel', t0: Math.max(this.t - 9, this.duel ? this.duel.t - 1 : 0), t1: this.t + 1.8, ids: [w.id, f.id], win: w.id, score: 1000 + (w.id === 0 ? 500 : 0) + L }); return; }
    if (!s) return;
    const r = s.killT.filter(t => this.t - t < 7);
    if (r.length >= 2) { const e = this.pend.find(c => c.type === 'multi' && c.win === s.id); if (e) { e.n = r.length; e.t1 = this.t + 1.3; e.ids.push(f.id); e.score += 60; e.t0 = Math.max(e.t0, e.t1 - 11); } else this.want({ type: 'multi', n: r.length, t0: Math.max(r[0] - 2.2, this.t - 9.5), t1: this.t + 1.3, ids: [s.id, ...this.fs.filter(q => q.dead && q.by === s.id && this.t - q.deadT < 7).map(q => q.id)], win: s.id, score: (s.id === 0 ? 400 : 60) + r.length * 60 }); return; }
    if (s.id && f.id) { const p = this.pair.get(Math.min(s.id, f.id) * 64 + Math.max(s.id, f.id)); if (p && (p.d[s.id] || 0) > f.mhp * .55 && (p.d[f.id] || 0) > s.mhp * .4 && this.t - p.t0 > 2 && s.hp < s.mhp * .6) this.want({ type: 'cpu', t0: Math.max(p.t0 - 1, this.t - 9), t1: this.t + 1.3, ids: [s.id, f.id], win: s.id, score: 100 + (1 - s.hp / s.mhp) * 100 + Math.min(40, (this.t - p.t0) * 4) }); }
  }
  // ---- 名場面 ----
  want(c) { this.pend.push(c); }
  cut(c) { const f = this.ring.filter(q => q.t >= c.t0 && q.t <= c.t1 + .05); if (f.length < 30) return; this.clips.push({ ...c, t0: f[0].t, t1: f[f.length - 1].t, frames: f, ev: this.log.filter(e => e.t >= f[0].t && e.t <= c.t1) });
    // 一騎打ちは必ず残し、ほかは点の高い順に、連続撃破3本・CPUの名勝負2本まで
    for (const [k, n] of [['multi', 3], ['cpu', 2]]) { const l = this.clips.filter(q => q.type === k).sort((a, b) => b.score - a.score); if (l.length > n) { const x = l.slice(n); this.clips = this.clips.filter(q => !x.includes(q)); } } }
  frame() {
    const e = [], add = f => { let fl = 0; if (f.inv > 0) fl |= FL.INV; if (f.bush && f.seen > .9) fl |= FL.BUSH; if (f.ice > 0) fl |= FL.ICE; if (f.slow > 0) fl |= FL.SLOW; if (f.shield > 0) fl |= FL.SHIELD; if (f.life) fl |= FL.DECOY; if (f.mv) fl |= FL.MOVE; if (f.stun > 0) fl |= FL.STUN; if (f.dash) fl |= FL.DASH; if (f.ult >= 100) fl |= FL.ULT; if (f.guard > this.t) fl |= FL.GUARD; e.push({ id: f.id, own: f.own, x: f.x, y: f.y, jq: f.dash && f.dash.k === 'pad' ? 1 - f.dash.t / .5 : 0, a: f.aim, an: f.an, at: f.at, hp: f.life ? f.hpv : f.hp / f.mhp, fl, wp: f.wp, sw: f.sw ? 1 : -1, hu: f.hurtT }); };
    for (const f of this.fs) if (!f.dead) add(f); for (const d of this.decoys) add(d);
    return { t: this.t, e, w: this.warns.map(w => ({ x: w.x, y: w.y, r: w.r, q: (this.t - w.t0) / (w.t1 - w.t0) })), p: this.ps.map(p => ({ k: p.k, x: p.x, y: p.y, z: p.z, a: p.a, tx: p.tx, ty: p.ty, r: p.r, q: p.T1 ? p.t / p.T1 : 0 })), alive: this.alive };
  }
  // ---- CPU（ルールで動く。AIは使わない） ----
  clearWalk(x0, y0, x1, y1) { const d = hyp(x1 - x0, y1 - y0), n = Math.ceil(d / 13); for (let i = 1; i <= n; i++) if (!this.free(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 16)) return false; return true; }
  route(f, gx, gy) {
    const M = this.M, B = this._bfs || (this._bfs = { p: new Int32Array(N * N), q: new Int32Array(N * N) }), s = Math.floor(f.y / T) * N + Math.floor(f.x / T), g = Math.floor(clamp(gy, 0, SIZE - 1) / T) * N + Math.floor(clamp(gx, 0, SIZE - 1) / T);
    const { p, q } = B; p.fill(-1); let h = 0, t = 0; q[t++] = g; p[g] = g; const ok = i => M.g[i] && !M.w[i];
    while (h < t) { const c = q[h++]; if (c === s) break; const x = c % N; const L = x > 0 && ok(c - 1), Rr = x < N - 1 && ok(c + 1), U = c >= N && ok(c - N), Dn = c < N * N - N && ok(c + N); const tr = n => { if (p[n] < 0) { p[n] = c; q[t++] = n; } }; if (L) tr(c - 1); if (Rr) tr(c + 1); if (U) tr(c - N); if (Dn) tr(c + N); if (L && U && ok(c - N - 1)) tr(c - N - 1); if (Rr && U && ok(c - N + 1)) tr(c - N + 1); if (L && Dn && ok(c + N - 1)) tr(c + N - 1); if (Rr && Dn && ok(c + N + 1)) tr(c + N + 1); }
    if (p[s] < 0) return null; const o = []; let c = s; while (c !== g && o.length < 200) { c = p[c]; o.push([c % N * T + T / 2, Math.floor(c / N) * T + T / 2]); } return o;
  }
  go(f, x, y) {
    const b = f.b; if (b.pt <= 0 || !b.goal || !b.path || hyp(b.goal[0] - x, b.goal[1] - y) > 70) { b.goal = [x, y]; b.pt = .6 + this.R() * .4; b.path = this.clearWalk(f.x, f.y, x, y) ? [[x, y]] : this.route(f, x, y); if (!b.path || !b.path.length) b.path = [[x, y]]; }
    const P = b.path; while (P.length > 1 && hyp(P[0][0] - f.x, P[0][1] - f.y) < 16) P.shift(); for (let k = Math.min(P.length - 1, 7); k > 0; k -= 2) if (this.clearWalk(f.x, f.y, P[k][0], P[k][1])) { P.splice(0, k); break; }
    const dx = P[0][0] - f.x, dy = P[0][1] - f.y, d = hyp(dx, dy); if (d < 5) { f.in.mx = f.in.my = 0; return; } f.in.mx = dx / d; f.in.my = dy / d;
  }
  think(f, dt) {
    const b = f.b, i = f.in, z = this.z, D = this.D, C = f.C; b.pt -= dt; b.next -= dt; b.st2 = (b.st2 || 0) - dt;
    if (this.over) { i.mx = i.my = 0; i.atk = false; i.aim = null; return; }
    if (b.next <= 0) {
      if ((f.id || this.ai) && f.hp < f.mhp * .3 && this.alive > 3 && !(b.truce > this.t) && this.R() < .25) { b.truce = this.t + 3 + this.R() * 3; b.w = null; }
      b.next = .16 + this.R() * .16 + D.react * .4; let best = null, bs = 1e9; const gang = this.alive <= D.gang + 1 ? 0 : this.fs.reduce((n, q) => n + (q.id && q !== f && !q.dead && q.b.tgt === 0 ? 1 : 0), 0);  // 同時にプレイヤーを狙う人数を制限
      for (const o of this.foes(f)) { const d = hyp(o.x - f.x, o.y - f.y); if (f.b.truce > this.t && (o.own || d > 90)) continue; if (!o.own && f.id && b.tgt !== o.id && (gang >= D.gang || d > 110 && this.t < this.rest)) continue; if (d > SIGHT || !this.sees(f, o)) continue; const s = d + (o.hp / o.mhp) * 90 - (o.id === b.tgt ? 80 : 0); if (s < bs) { bs = s; best = o; } }
      if (best && b.tgt !== best.id) { b.rt = D.react; b.ch = this.t; } if (best && f.id && this.alive > 3 && this.t - Math.max(b.ch || 0, f.lastT, b.hitT || 0) > 4.5) { best = null; b.truce = this.t + 5; b.w = null; }  // 追いつけない相手はあきらめる
      b.tgt = best ? best.id : -1; b.aimE = (this.R() - .5) * 2 * D.err; if (this.R() < .25) b.st = -b.st;
      b.wantAbi = this.R() < D.abi; b.want2 = this.R() < D.abi; b.stuck = hyp(f.x - (b.lx || 0), f.y - (b.ly || 0)) < 3 ? (b.stuck || 0) + 1 : 0; b.lx = f.x; b.ly = f.y;
    }
    b.rt -= dt; i.aim = null; i.atk = false; i.abi = false; i.ab2 = false; i.sp = false; i.ult = false;
    const tg = b.tgt < 0 ? null : b.tgt < PLAYERS ? this.fs[b.tgt] : this.decoys.find(d => d.id === b.tgt), zd = hyp(f.x - z.x, f.y - z.y), nd = hyp(f.x - z.n.x, f.y - z.n.y);
    const outside = zd > z.r - 25, late = nd > z.n.r * .9 && (z.mov ? zd > z.r - 190 : z.left < nd / 150 * 1.1 - z.n.r / 150 + 3), low = f.hp < f.mhp * .35;
    if (f.sp === 'warp' && (low && tg && b.wantAbi || outside && zd > z.r + 350)) i.sp = true;
    if (tg && !tg.dead && !tg.gone && !(outside && zd > z.r + 60 && z.r > 60)) {
      const dx = tg.x - f.x, dy = tg.y - f.y, d = hyp(dx, dy) || 1, a = Math.atan2(dy, dx), los = !blocked(this.M, f.x, f.y, tg.x, tg.y), ml = C.kind === 'melee', pref = ml ? C.rng * .55 : C.rng * .72;
      const heal = low ? this.near(f, 480, o => o.k === 'heal') : null, flee = low && b.brave < .6 && tg.hp / tg.mhp > f.hp / f.mhp + .15 && this.alive > 3 && d > 60;
      if (heal && b.brave < .85 && d > 70) this.go(f, heal.x, heal.y); else if (flee) { const e = this.away(f, tg); this.go(f, e[0], e[1]); }
      else if (!los || d > pref * 1.25) { if (tg.seen < 3 || d < 400) this.go(f, tg.x, tg.y); }
      else { const k = ml ? (d < pref * .6 ? -.2 : .35) : d < pref * .55 ? -.9 : d < pref * .85 ? -.3 : .25, sx = -dy / d * b.st, sy = dx / d * b.st; let mx = dx / d * k + sx * .8, my = dy / d * k + sy * .8; if (outside || late && !ml) { mx += (z.n.x - f.x) / nd; my += (z.n.y - f.y) / nd; } if (!this.free(f.x + mx * 26, f.y + my * 26)) { b.st = -b.st; mx = -mx; my = -my; } i.mx = mx; i.my = my; }
      if (b.rt <= 0 && los) {
        const lead = C.kind === 'shell' || C.kind === 'ice' ? d / 470 * .7 * (1 - D.err * 2) : 0, ax = tg.x + (tg.mv ? tg.in.mx : 0) * tg.C.spd * lead, ay = tg.y + (tg.mv ? tg.in.my : 0) * tg.C.spd * lead; i.aim = Math.atan2(ay - f.y, ax - f.x) + b.aimE;
        if (d < C.rng + (ml ? 8 : -8)) i.atk = !(f.inv > 0 && d > C.rng * .8);
        if (f.acd <= 0 && b.wantAbi) { const id = C.id, ok = id === 'BLADES' ? d > 60 && d < 195 : id === 'TITAN' ? d > 60 && d < 240 : id === 'CANNON' ? d < 410 : id === 'PHANTOM' ? d > 90 && d < 270 || flee : id === 'FROST' ? d < 118 : d < 235; if (ok) { i.abi = true; i.abiA = id === 'PHANTOM' && flee ? a + Math.PI : null; b.wantAbi = false; } }
        if (f.ult >= 100 && this.R() < .5 + D.abi * .5) { const id = C.id, ok = id === 'BLADES' ? d < 300 : id === 'CANNON' ? d < 440 : id === 'PHANTOM' ? d < 200 || low : id === 'TITAN' ? d < 140 : id === 'FROST' ? d < 260 : d < 340; if (ok) { i.ult = true; i.ultA = null; } }
        if (!i.ult && !i.abi && f.acd2 <= 0 && b.want2) { const id = C.id, ok = id === 'BLADES' ? d < 88 : id === 'CANNON' ? d < 170 : id === 'PHANTOM' ? d > 70 && d < 300 : id === 'TITAN' ? d < 112 : id === 'FROST' ? d < 240 : d > 70 && d < 220; if (ok) { i.ab2 = true; i.ab2A = null; b.want2 = false; } }
        if (f.sp && b.wantAbi) { if (f.sp === 'bomb' && d > 85 && d < 300) i.sp = true; else if (f.sp === 'clone' && f.hp < f.mhp * .65) i.sp = true; else if (f.sp === 'soul' && d < 250) i.sp = true; if (i.sp) b.wantAbi = false; }
      }
    } else {
      if (outside || late) { if (!b.zg || b.zi !== z.i) { b.zi = z.i; const a = this.R() * 6.28, r = this.R() * z.n.r * .6; b.zg = clearSpot(this.M, z.n.x + Math.cos(a) * r, z.n.y + Math.sin(a) * r); } this.go(f, b.zg[0], b.zg[1]); }
      else { if (b.st2 <= 0) { b.st2 = .7; b.it = this.near(f, 620, o => this.useful(f, o) && hyp(o.x - z.x, o.y - z.y) < z.r - 20); } if (b.it && b.it.t1 < 1e8) b.it = null; if (b.it) this.go(f, b.it.x, b.it.y); else { if (!b.w || hyp(b.w[0] - f.x, b.w[1] - f.y) < 50 || b.stuck > 5) { const a = this.R() * 6.28, r = Math.sqrt(this.R()) * Math.min(1100, Math.max(60, z.n.r * .9)); b.w = clearSpot(this.M, z.n.x + Math.cos(a) * r, z.n.y + Math.sin(a) * r); } this.go(f, b.w[0], b.w[1]); } }
    }
    if (b.stuck > 4) { i.aim = Math.atan2(i.my, i.mx); i.atk = true; }
  }
  useful(f, o) { return o.k === 'gold' ? true : o.k === 'heal' ? f.hp < f.mhp * .65 : ITEMS[o.k].sp ? !f.sp : f.orb[o.k] < 2; }
  near(f, r, t) { let b = null, bd = r; for (const o of this.M.items) if (o.t1 > 1e8 && o.t0 <= this.t) { const d = Math.abs(o.x - f.x) + Math.abs(o.y - f.y); if (d < bd && t(o)) { bd = d; b = o; } } return b; }
  away(f, o) { const z = this.z, a = Math.atan2(f.y - o.y, f.x - o.x); let b = [f.x, f.y], bs = -1e9; for (let k = -2; k <= 2; k++) { const A = a + k * .55, x = f.x + Math.cos(A) * 190, y = f.y + Math.sin(A) * 190, s = (this.free(x, y) ? 100 : 0) - Math.abs(k) * 12 - Math.max(0, hyp(x - z.x, y - z.y) - z.r + 60) * 2; if (s > bs) { bs = s; b = [x, y]; } } return b; }
}
export const STEP = DT;
