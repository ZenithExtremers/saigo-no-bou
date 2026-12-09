// ハメの確認：プレイヤーが「自分で動けない時間」が続いた最長と、その合計の割合: node tools/lock.mjs [試合数]
import { Sim } from '../js/sim.js'; import { bot } from './bot.mjs';
const n = +process.argv[2] || 40; let longest = 0, lockT = 0, liveT = 0, push = 0, ch = [];
for (let s = 0; s < n; s++) { const m = new Sim({ seed: 300 + s * 17, diff: 1, char: s % 6 }); let run = 0, best = 0; while (!m.over && !m.me.dead) { bot(m); const f = m.me, x = f.x, y = f.y, want = Math.hypot(f.in.mx, f.in.my) > .5; m.step(); m.ev.length = 0; if (m.t < 3) continue; liveT += 1 / 60; const lock = f.stun > 0 || f.ice > 0, moved = Math.hypot(f.x - x, f.y - y) * 60, off = want && hyp2(f) > 120; if (lock) lockT += 1 / 60; if (off) push += 1 / 60; run = lock ? run + 1 / 60 : 0; best = Math.max(best, run); } ch.push(best); longest = Math.max(longest, best); }
function hyp2(f) { return Math.hypot(f.kx, f.ky); }
ch.sort((a, b) => a - b); console.log(`動けない時間の割合 ${(lockT / liveT * 100).toFixed(1)}%  吹き飛ばされている割合 ${(push / liveT * 100).toFixed(1)}%  1試合で最長の連続 中央${ch[n >> 1].toFixed(2)}秒 最大${longest.toFixed(2)}秒`);
