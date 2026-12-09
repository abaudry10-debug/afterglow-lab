// Le monde : un tore de W×H cellules, les 3 règles de Conway, rien d'autre.
// Partagé par la page et les essais en Node (module.exports en bas).
const W = 180, H = 320;
const GUN = [ // le canon à planeurs de Gosper (1970) : il tire un planeur vers le bas à droite toutes les 30 générations
  '........................O',
  '......................O.O',
  '............OO......OO............OO',
  '...........O...O....OO............OO',
  'OO........O.....O...OO',
  'OO........O...O.OO....O.O',
  '..........O.....O.......O',
  '...........O...O',
  '............OO',
];
function makeWorld(guns) {
  const w = { cells: new Uint8Array(W * H), next: new Uint8Array(W * H), age: new Uint16Array(W * H), gen: 0, born: new Int32Array(W * H), nBorn: 0, died: new Int32Array(W * H), nDied: 0, alive: 0 };
  const set = (x, y) => (w.cells[((y + H) % H) * W + ((x + W) % W)] = 1);
  // chaque canon est posé 4 fois, en miroir : la symétrie reste vraie à jamais (les règles sont symétriques)
  for (const [gx, gy] of guns) GUN.forEach((row, dy) => [...row].forEach((c, dx) => {
    if (c !== 'O') return;
    const x = gx + dx, y = gy + dy;
    set(x, y); set(W - 1 - x, y); set(x, H - 1 - y); set(W - 1 - x, H - 1 - y);
  }));
  w.alive = w.cells.reduce((a, b) => a + b, 0);
  return w;
}
function step(w) {
  const c = w.cells, n = w.next;
  let nb = 0, nd = 0, alive = 0;
  for (let y = 0; y < H; y++) {
    const up = ((y + H - 1) % H) * W, mid = y * W, dn = ((y + 1) % H) * W;
    for (let x = 0; x < W; x++) {
      const l = (x + W - 1) % W, r = (x + 1) % W;
      const k = c[up + l] + c[up + x] + c[up + r] + c[mid + l] + c[mid + r] + c[dn + l] + c[dn + x] + c[dn + r];
      const i = mid + x, a = c[i];
      const v = a ? (k === 2 || k === 3 ? 1 : 0) : k === 3 ? 1 : 0;
      n[i] = v;
      if (v && !a) { w.born[nb++] = i; w.age[i] = 0; }
      else if (v) w.age[i] = Math.min(60000, w.age[i] + 1);
      else if (a) w.died[nd++] = i;
      alive += v;
    }
  }
  w.cells = n; w.next = c; w.nBorn = nb; w.nDied = nd; w.alive = alive; w.gen++;
}
function neighbours(w, x, y) {
  let k = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) k += w.cells[((y + dy + H) % H) * W + ((x + dx + W) % W)];
  return k;
}
// Le décor du clip : le canon du gros plan, deux autres canons tirés au sort, et au centre une petite
// étincelle aléatoire de 8×8 ; le tout posé 4 fois en miroir. `cfg` choisit le tirage.
function rng(s) { return () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let MAIN = [20, 103];
function layout(cfg, soup = 8, d = -83, extra = 2) {
  MAIN = [20, 20 - d];
  const r = rng(cfg * 977), guns = [MAIN];
  const ov = (a, b) => !(a[0] + 40 < b[0] || b[0] + 40 < a[0] || a[1] + 13 < b[1] || b[1] + 13 < a[1]);
  while (guns.length < 1 + extra) { const g = [2 + Math.floor(r() * 48), 2 + Math.floor(r() * 135)]; if (guns.every((h) => !ov(g, h))) guns.push(g); }
  const w = makeWorld(guns);
  for (let y = 0; y < soup; y++) for (let x = 0; x < soup; x++) if (r() < 0.45) {
    const X = W / 2 - 1 - x, Y = H / 2 - 1 - y;
    for (const [a, b] of [[X, Y], [W - 1 - X, Y], [X, H - 1 - Y], [W - 1 - X, H - 1 - Y]]) w.cells[b * W + a] = 1;
  }
  w.alive = w.cells.reduce((a, b) => a + b, 0);
  w.guns = guns;
  return w;
}
if (typeof module !== 'undefined') module.exports = { W, H, GUN, get MAIN() { return MAIN; }, makeWorld, layout, step, neighbours };
