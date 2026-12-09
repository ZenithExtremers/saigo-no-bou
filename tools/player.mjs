// 「CPUと同じ腕前で、体力が減ったら逃げる人」が遊んだときの順位を見る: node tools/player.mjs [試合数]
import { Sim } from '../js/sim.js'; import { bot } from './bot.mjs'; import { DIFF } from '../js/data.js';
const n = +process.argv[2] || 30;
for (let d = 0; d < 3; d++) { let w = 0, p = 0, k = 0, t = 0; for (let s = 0; s < n; s++) { const m = new Sim({ seed: 500 + s * 31, diff: d, char: s % 4 }); while (!m.over && !m.me.dead) { bot(m); m.step(); m.ev.length = 0; } w += m.me.place === 1; p += m.me.place; k += m.me.kills; t += m.t; } console.log(DIFF[d].name, '勝率', (w / n * 100).toFixed(0) + '%', '平均順位', (p / n).toFixed(1), '撃破', (k / n).toFixed(1), '生存', (t / n).toFixed(0) + '秒'); }
