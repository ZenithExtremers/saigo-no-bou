// 降りた場所やワープ先で動けなくならないか調べる: node tools/stuck.mjs
import { Sim } from '../js/sim.js'; import { tileAt } from '../js/island.js'; import { SIZE } from '../js/data.js';
let n = 0, bad = 0, spots = 0, sb = 0, cpu = 0, cb = 0;
const stuck = (m, f) => { const x = f.x, y = f.y; let mx = 0; for (let a = 0; a < 8; a++) { f.x = x; f.y = y; f.kx = f.ky = 0; f.in.mx = Math.cos(a * .785); f.in.my = Math.sin(a * .785); for (let i = 0; i < 12; i++) m.move(f, 1 / 60); mx = Math.max(mx, Math.hypot(f.x - x, f.y - y)); } f.x = x; f.y = y; return mx < 5; };
for (let s = 0; s < 25; s++) {
  const b = new Sim({ seed: s * 91 + 5 }); b.t = 5; for (const f of b.fs) { cpu++; if (stuck(b, f)) cb++; }
  for (const p of b.M.spots) { const m = new Sim({ seed: s * 91 + 5, drop: [p.x, p.y] }); m.t = 5; spots++; if (stuck(m, m.me)) sb++; }
  for (let k = 0; k < 30; k++) { const x = 400 + Math.random() * (SIZE - 800), y = 400 + Math.random() * (SIZE - 800); if (tileAt(b.M, x, y) < 2) continue; const m = new Sim({ seed: s * 91 + 5, drop: [x, y] }); m.t = 5; n++; if (stuck(m, m.me)) bad++; }
}
console.log(`動けない割合  タップした場所 ${bad}/${n}  おまかせ ${sb}/${spots}  全員の開始位置 ${cb}/${cpu}`);
