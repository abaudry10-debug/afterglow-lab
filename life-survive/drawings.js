// Les quatre dessins de départ (X = cellule vivante) et leur monde : une boîte de GW×GH cellules, bords morts.
const GW = 64, GH = 72;
const ART = {
  heart: [
    '.XX...XX.',
    'XXXX.XXXX',
    'XXXXXXXXX',
    'XXXXXXXXX',
    '.XXXXXXX.',
    '..XXXXX..',
    '...XXX...',
    '....X....',
  ],
  smiley: [
    '...XXXXX...',
    '.XX.....XX.',
    'X.........X',
    'X..X...X..X',
    'X..X...X..X',
    'X.........X',
    'X.X.....X.X',
    'X..XXXXX..X',
    '.XX.....XX.',
    '...XXXXX...',
  ],
  rocket: [
    '...X...',
    '..XXX..',
    '..X.X..',
    '..XXX..',
    '..X.X..',
    '..XXX..',
    '.XXXXX.',
    'XX.X.XX',
    'X..X..X',
    '...X...',
  ],
  dog: [ // Pixel, le chien robot
    '........XX..',
    '.......XXXX.',
    '.......X.XXX',
    '.......XXXX.',
    'XXXXXXXXXX..',
    '.XXXXXXXXX..',
    '.X.X...X.X..',
    '.X.X...X.X..',
  ],
};
function seed(name, flips = []) {
  const a = ART[name], h = a.length, w = a[0].length, c = new Uint8Array(GW * GH);
  const ox = Math.floor((GW - w) / 2), oy = Math.floor((GH - h) / 2);
  a.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') c[(oy + y) * GW + ox + x] = 1; }));
  for (const [x, y] of flips) c[(oy + y) * GW + ox + x] ^= 1;
  return c;
}
function stepBox(c) {
  const n = new Uint8Array(GW * GH);
  let alive = 0;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    let k = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < GW && Y < GH) k += c[Y * GW + X];
    }
    const v = c[y * GW + x] ? (k === 2 || k === 3) : k === 3;
    if (v) (n[y * GW + x] = 1), alive++;
  }
  return { n, alive };
}
// le destin d'un dessin : mort (population 0) à la génération g, ou figé (identique 2 générations plus tôt) à g
function fate(c, max = 500) {
  const hist = [c];
  for (let g = 1; g <= max; g++) {
    const { n, alive } = stepBox(hist[hist.length - 1]);
    if (!alive) return { dead: g, gens: hist.concat([n]) };
    hist.push(n);
    if (g > 2 && hist[g - 2].every((v, i) => v === n[i])) return { stable: g, alive, gens: hist };
  }
  return { open: max, gens: hist };
}
if (typeof module !== 'undefined') module.exports = { GW, GH, ART, seed, stepBox, fate };
