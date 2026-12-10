// Un labyrinthe (avec quelques boucles) et trois façons d'en trouver la sortie.
// Chaque algorithme rend l'ordre dans lequel il a regardé les cases, et le chemin trouvé.
const MW = 50, MH = 17;
function rng(s) { return () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function makeMaze(seed, loops = 0.08) {
  const r = rng(seed), wall = new Uint8Array(MW * MH).fill(1);
  const stack = [[1, 1]]; wall[MW + 1] = 0;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const nb = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([X, Y]) => X > 0 && Y > 0 && X < MW - 1 && Y < MH - 1 && wall[Y * MW + X]);
    if (!nb.length) { stack.pop(); continue; }
    const [X, Y, dx, dy] = nb[Math.floor(r() * nb.length)];
    wall[(y + dy / 2) * MW + x + dx / 2] = 0; wall[Y * MW + X] = 0; stack.push([X, Y]);
  }
  // quelques murs ouverts : des boucles, donc plusieurs chemins possibles
  for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
    const i = y * MW + x;
    if (!wall[i] || (x % 2) === (y % 2)) continue;
    if (r() < loops) wall[i] = 0;
  }
  const start = [1, (MH >> 1) | 1], goal = [MW - 2, (MH >> 1) | 1];
  return { wall, start, goal };
}
function solve(m, kind) {
  const { wall, start, goal } = m, S = start[1] * MW + start[0], G = goal[1] * MW + goal[0];
  const h = (i) => Math.abs((i % MW) - goal[0]) + Math.abs(((i / MW) | 0) - goal[1]);
  const gcost = new Map([[S, 0]]), parent = new Map([[S, -1]]), seen = new Set(), order = [];
  let open = [[S, 0, 0]], n = 0; // [case, priorité, ordre d'arrivée]
  const pri = (i, g) => (kind === 'bfs' ? g : kind === 'greedy' ? h(i) : g + h(i));
  while (open.length) {
    let bi = 0;
    for (let k = 1; k < open.length; k++) {
      const a = open[k], b = open[bi];
      if (a[1] < b[1] || (a[1] === b[1] && (kind === 'astar' ? h(a[0]) < h(b[0]) || (h(a[0]) === h(b[0]) && a[2] < b[2]) : a[2] < b[2]))) bi = k;
    }
    const [i] = open.splice(bi, 1)[0];
    if (seen.has(i)) continue;
    seen.add(i); order.push(i);
    if (i === G) break;
    const x = i % MW, y = (i / MW) | 0;
    for (const [dx, dy] of [[1, 0], [0, -1], [0, 1], [-1, 0]]) {
      const j = (y + dy) * MW + x + dx;
      if (wall[j] || seen.has(j)) continue;
      const g = gcost.get(i) + 1;
      if (!gcost.has(j) || g < gcost.get(j)) { gcost.set(j, g); parent.set(j, i); open.push([j, pri(j, g), n++]); }
    }
  }
  const path = [];
  for (let i = G; i !== -1 && i !== undefined; i = parent.get(i)) path.unshift(i);
  return { order, path };
}
// Un terrain ouvert : des blocs, des murs, et un piège en U tourné vers le départ.
function makeField(seed, density = 0.16) {
  const r = rng(seed), wall = new Uint8Array(MW * MH);
  const set = (x, y) => { if (x >= 0 && y >= 0 && x < MW && y < MH) wall[y * MW + x] = 1; };
  for (let x = 0; x < MW; x++) (set(x, 0), set(x, MH - 1));
  for (let y = 0; y < MH; y++) (set(0, y), set(MW - 1, y));
  for (let k = 0; k < MW * MH * density / 6; k++) {
    const x = 1 + Math.floor(r() * (MW - 2)), y = 1 + Math.floor(r() * (MH - 2)), len = 2 + Math.floor(r() * 5), vert = r() < 0.5;
    for (let j = 0; j < len; j++) vert ? set(x, y + j) : set(x + j, y);
  }
  // le piège : un U ouvert vers la gauche, au milieu du chemin
  const ux = 22 + Math.floor(r() * 10), top = 3 + Math.floor(r() * 2), bot = MH - 4 - Math.floor(r() * 2), depth = 8 + Math.floor(r() * 4);
  for (let y = top; y <= bot; y++) set(ux, y);
  for (let x = ux - depth; x <= ux; x++) (set(x, top), set(x, bot));
  for (let y = top + 1; y < bot; y++) for (let x = ux - depth + 1; x < ux; x++) wall[y * MW + x] = 0;
  const start = [2, MH >> 1], goal = [MW - 3, MH >> 1];
  for (const [x, y] of [start, goal]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) wall[(y + dy) * MW + x + dx] = 0;
  return { wall, start, goal };
}
if (typeof module !== 'undefined') module.exports = { MW, MH, makeMaze, makeField, solve };
