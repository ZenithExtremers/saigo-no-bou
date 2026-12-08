// 名場面を縦型（1080×1920）で再生し、動画にする
import { draw, Ground, Fx, FONT, INK } from './render.js';
import * as A from './audio.js';
export const VW = 1080, VH = 1920;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const jaTitle = c => c.type === 'duel' ? '最後の一騎打ち' : c.type === 'cpu' ? 'CPU同士の名勝負' : `${c.n}人連続撃破`;
const KILLS = ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'QUAD KILL', 'PENTA KILL'];
export const enTitle = c => c.type === 'duel' ? 'FINAL DUEL' : c.type === 'cpu' ? 'CLOSE FIGHT' : KILLS[Math.min(c.n, 5)] || 'MULTI KILL';

export class Player {
  constructor(sim, clip, cv) { this.S = sim; this.c = clip; this.cv = cv; cv.width = VW; cv.height = VH; this.g = cv.getContext('2d', { alpha: false }); this.gr = new Ground(sim.M); this.len = clip.t1 - clip.t0; const f = sim.fs; this.nm = i => f[i].C.id + (clip.ids.some(j => j !== i && f[j].ci === f[i].ci) ? ' ' + f[i].num : ''); this.reset(); }
  reset() { this.t = 0; this.ei = 0; this.fx = new Fx(); this.fx.nums = false; this.cam = null; this.kos = []; this.endT = -1; }
  frameAt(t) { const F = this.c.frames, i = clamp(Math.round((t - F[0].t) * 30), 0, F.length - 1); return F[i]; }
  step(dt, snd) {
    const c = this.c; this.t = Math.min(this.len, this.t + dt); const T = c.t0 + this.t, ev = []; while (this.ei < c.ev.length && c.ev[this.ei].t <= T) ev.push(c.ev[this.ei++]);
    const F = this.frameAt(T); this.fx.feed(ev, this.S.fs, -1, this.cam); this.fx.step(dt); if (snd) A.feed(ev, this.cam ? this.cam.x : 0, this.cam ? this.cam.y : 0);
    for (const e of ev) { if (e.k === 'ko' && c.ids.includes(e.id)) { this.kos.push({ t: this.t, id: e.id }); if (snd && c.type === 'duel') A.play('win'); } }
    // 主役が全員入るように寄ったり引いたりする
    const on = F.e.filter(e => c.ids.includes(e.id)), w = on.find(e => e.id === c.win) || on[0]; let pts = on.length ? on : F.e.slice(0, 1); if (c.type === 'multi' && w) pts = pts.filter(e => Math.hypot(e.x - w.x, e.y - w.y) < 330); if (!pts.length) pts = [{ x: this.cam ? this.cam.x : 0, y: this.cam ? this.cam.y : 0 }];
    const xs = pts.map(e => e.x), ys = pts.map(e => e.y), bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys), s = clamp(Math.min(VW / (bw + 190), 1250 / (bh + 230)), 1.5, pts.length < 2 ? 4 : 4.4), tg = { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 - 24, s };
    if (!this.cam) this.cam = tg; else { const q = 1 - Math.pow(.004, dt), r = 1 - Math.pow(s < this.cam.s ? .01 : .15, dt); this.cam.x += (tg.x - this.cam.x) * q; this.cam.y += (tg.y - this.cam.y) * q; this.cam.s += (tg.s - this.cam.s) * r; }
    this.F = F; return this.t >= this.len;
  }
  paint() {
    const g = this.g, c = this.c, S = this.S, F = this.F, t = this.t; draw(g, VW, VH, this.cam, S, F, this.gr, this.fx, { me: -1, bars: false, mark: c.ids });
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    const txt = (s, x, y, z, col, lw = z * .24, max = 960) => { g.font = `${z}px ${FONT}`; const w = g.measureText(s).width; if (w > max) { z *= max / w; g.font = `${z}px ${FONT}`; } g.lineWidth = lw; g.strokeStyle = INK; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };
    txt(enTitle(c), VW / 2, 300, 116, '#ffd166');
    const [a, b] = c.ids, f = S.fs;
    if (c.type !== 'multi') { [[a, 60], [b, 560]].forEach(([i, x], k) => { const e = F.e.find(q => q.id === i), h = e ? clamp(e.hp, 0, 1) : 0, w = 460; g.fillStyle = INK; g.fillRect(x - 8, 392, w + 16, 46); g.fillStyle = '#4a4d63'; g.fillRect(x, 400, w, 30); g.fillStyle = f[i].C.c; g.fillRect(k ? x : x + w * (1 - h), 400, w * h, 30); txt(this.nm(i), x + w / 2, 380, 54, '#fff', 14, 440); }); }
    else { const n = this.kos.length; txt(this.nm(a), VW / 2, 385, 62, '#fff', 15); if (n) { const q = clamp((t - this.kos[n - 1].t) / .16, 0, 1), z = 1 + (1 - q) * .7; if (t - this.kos[n - 1].t < 1.4) txt(n === 1 ? 'KO!' : (KILLS[Math.min(n, 5)] + '!'), VW / 2, 1430, 130 * z, '#fff', 30 * z, 1000); } }
    if (c.type !== 'multi' && this.kos.length) { const q = clamp((t - this.kos[0].t - .25) / .16, 0, 1); if (q > 0) txt(`${this.nm(c.win)} WINS!`, VW / 2, 1430, 128 * (1 + (1 - q) * .7), '#fff', 32, 1000); }
    txt('STICK DUEL', VW / 2, 1520, 40, 'rgba(255,255,255,.95)', 10);
  }
  // 録画：1倍速で再生しながら記録する
  async record(onp) {
    if (!window.MediaRecorder || !this.cv.captureStream) throw new Error('unsupported');
    const ty = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)); if (!ty) throw new Error('unsupported');
    this.reset(); this.step(1 / 60, false); this.paint(); const st = this.cv.captureStream(30), au = A.stream(); if (au) for (const t of au.getAudioTracks()) st.addTrack(t);
    const r = new MediaRecorder(st, { mimeType: ty, videoBitsPerSecond: 9e6 }), parts = []; r.ondataavailable = e => e.data.size && parts.push(e.data); const fin = new Promise((ok, ng) => { r.onstop = ok; r.onerror = () => ng(new Error('rec')); });
    A.music(3); r.start(500); let bad = false; this.stop = () => { bad = true; };
    await new Promise(ok => { let last = performance.now(), acc = 0; const f = now => { if (bad || document.hidden) { bad = true; return ok(); } const d = Math.min(.1, (now - last) / 1000); last = now; acc += d; if (acc >= 1 / 31) { const e = this.step(acc, true); acc = 0; this.paint(); onp(this.t / this.len); if (e) return setTimeout(ok, 120); } requestAnimationFrame(f); }; requestAnimationFrame(f); });
    A.music(0); if (r.state !== 'inactive') r.stop(); await fin; st.getVideoTracks().forEach(t => t.stop()); this.stop = null; if (bad) return null;
    const mp4 = ty.includes('mp4'); return new File(parts, `stickduel_${this.c.type}_${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.${mp4 ? 'mp4' : 'webm'}`, { type: mp4 ? 'video/mp4' : 'video/webm' });
  }
}
