// 数値はここにまとめる。公開のたびに VERSION と sw.js の VER を上げる
export const VERSION = '1.5.0';
// K：島の広さの倍率（1.0 で初版の広さ）
export const K = 1.4;
export const PLAYERS = 24, TILE = 40, GRID = Math.round(80 * K / 2) * 2, SIZE = TILE * GRID, FALL = 2.6;

// rng=攻撃が届く距離  cd=攻撃の間隔  acd=能力の待ち時間（秒）
export const CHARS = [
  { id: 'BLADES', c: '#e02d3c', hp: 265, spd: 178, kind: 'melee', rng: 66, dmg: 16, cd: .42, acd: 5, role: '剣で近接', abi: 'ダッシュ斬り', desc: '前へ一気に踏みこみ、通り道の敵を斬る', abi2: '回転斬り', desc2: 'その場で回って、周りの敵をまとめて斬る', acd2: 6, ult: '千刃乱舞', desc3: '近くの敵3人のもとへ次々に飛び、斬り抜ける', need: 0 },
  { id: 'CANNON', c: '#f07a13', hp: 230, spd: 160, kind: 'shell', rng: 350, dmg: 16, cd: .9, acd: 8, role: '砲撃で遠距離', abi: '一斉砲撃', desc: '離れた場所に3発落とす。建物も壊せる', abi2: '反動砲', desc2: '前へ撃ちながら、反動で後ろへ大きく跳ぶ', acd2: 7, ult: '集中砲火', desc3: '狙った場所に砲弾を8発降らせる', need: 0 },
  { id: 'PHANTOM', c: '#8a3ff0', hp: 240, spd: 190, kind: 'melee', rng: 54, dmg: 15, cd: .34, acd: 7, role: 'かく乱', abi: '瞬間移動と透明化', desc: '消えて移動する。透明中の最初の一撃は2倍', abi2: '影縫い', desc2: '短刀を投げ、当たった敵をしばらく動けなくする', acd2: 7, ult: '影の宴', desc3: '4秒消えたまま、分身を3体出す', need: 0 },
  { id: 'TITAN', c: '#2468c9', hp: 265, spd: 152, kind: 'melee', rng: 68, dmg: 24, cd: .78, acd: 7, role: '重装', abi: '盾の突進', desc: '壁をくだいて突進し、その後は盾で前を守る', abi2: '地割れ', desc2: '地面をたたき、周りの敵と壁をまとめてくずす', acd2: 8, ult: '鉄壁進撃', desc3: '地面を割り、4秒間どこから撃たれても受けるダメージを減らす', need: 0 },
  { id: 'FROST', c: '#0fa3c7', hp: 225, spd: 166, kind: 'ice', rng: 290, dmg: 10, cd: .74, acd: 9, role: '足止め', abi: '氷結', desc: '周りの敵を凍らせる。氷弾は足を遅くする', abi2: '吹雪', desc2: '氷のつぶてを扇の形に5発ばらまく', acd2: 6, ult: '氷河期', desc3: '周りの敵を広くまとめて凍らせる', need: 1 },
  { id: 'VOLT', c: '#e3b000', hp: 200, spd: 176, kind: 'bolt', rng: 215, dmg: 11, cd: .62, acd: 9, role: '連鎖', abi: '落雷', desc: '近くの敵3人に雷を落とす。攻撃は隣へ連鎖する', abi2: '電光石火', desc2: '雷になって一直線に走り、通った敵をしびれさせる', acd2: 6, ult: '雷神降臨', desc3: '近くの敵へ雷を6回落とす', need: 3 },
];

export const DIFF = [
  { id: 'easy', name: 'やさしい', desc: '敵の反応が遅く、ダメージも小さい', react: .55, err: .34, hit: .62, gang: 1, rest: 6, abi: .35, pt: 1 },
  { id: 'normal', name: 'ふつう', desc: '油断すると負ける', react: .3, err: .17, hit: .85, gang: 2, rest: 4, abi: .65, pt: 1.5 },
  { id: 'hard', name: 'むずかしい', desc: '反応が速く、能力も使いこなす', react: .14, err: .07, hit: 1.05, gang: 3, rest: 1, abi: 1, pt: 2.5 },
];

export const ITEMS = {
  atk: { name: '攻撃力アップ', c: '#ff4d4d', w: 18 }, spd: { name: '速さアップ', c: '#23c16b', w: 15 }, cdr: { name: '能力が早くたまる', c: '#3f8cff', w: 15 },
  soul: { name: '能力のかけら', c: '#ffffff', w: 0, sp: 1 }, gold: { name: '金の補給', c: '#ffc21a', w: 0 },
  heal: { name: '回復', c: '#ff7fb0', w: 26 }, bomb: { name: '爆弾', c: '#2b2d42', w: 10, sp: 1 }, clone: { name: '分身', c: '#8a3ff0', w: 8, sp: 1 }, warp: { name: 'ワープ', c: '#0fa3c7', w: 8, sp: 1 },
};
// 補給：first秒から every秒ごとに、残り人数×per 個（min〜max）を次の安全地帯の中に落とす
export const SUPPLY = { first: 50, every: 15, per: .7, min: 5, max: 10, fall: 1, w: { heal: 40, bomb: 16, clone: 12, warp: 8, atk: 9, spd: 7, cdr: 8 } };
export const ORB_MAX = 3, HEAL = 70;

// 安全地帯：待つ秒数、縮む秒数、縮んだ後の半径、外にいるときの毎秒ダメージ
export const ZONE0 = Math.round(1650 * K);
export const ZONE = [[40, 35, 950, 2], [32, 30, 560, 3], [28, 26, 300, 5], [22, 22, 130, 8], [14, 20, 0, 13]].map(([a, b, r, d]) => [a, b, Math.round(r * K), d]);

export const place2pt = p => p === 1 ? 100 : p === 2 ? 60 : p === 3 ? 45 : p <= 6 ? 30 : p <= 12 ? 15 : 5;
export const KILL_PT = 10;
// ポイントで選べるハチマキの色（見た目だけ）
export const BANDS = [
  { name: 'キャラの色', c: '', pt: 0 }, { name: '白', c: '#ffffff', pt: 100 }, { name: '桃', c: '#ff6fa5', pt: 200 }, { name: '若草', c: '#59c93c', pt: 300 },
  { name: '空', c: '#39b6ff', pt: 500 }, { name: '金', c: '#ffc21a', pt: 1000 }, { name: '虹', c: 'rainbow', pt: 2500 },
];

// 必殺技：与えたダメージ1につき ULT_GAIN、受けたダメージ1につき ULT_TAKE たまる（100で満タン）
export const ULT_GAIN = .32, ULT_TAKE = .12;
// 島の仕掛け（数は K×K 倍）：爆発するドラム缶、ジャンプ台
export const DRUMS = 26, PADS = 12;
// キャラのレベル（強さは変わらない）。経験値は試合のポイントと同じ
export const lvOf = xp => Math.min(30, Math.floor((1 + Math.sqrt(1 + 8 * xp / 60)) / 2));
export const lvXp = l => 30 * l * (l - 1);
export const TITLES = [[1, '新人'], [3, '見習い'], [5, '一人前'], [8, '腕利き'], [12, '達人'], [16, '名人'], [20, '伝説'], [25, '最後の棒']];
export const titleOf = l => TITLES.filter(t => t[0] <= l).pop()[1];
export const LV_LOOKS = [[5, '名前が金色になる'], [10, '走ると火花が散る'], [15, '体のまわりにオーラ'], [20, '頭上に王冠']];
