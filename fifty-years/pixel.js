// Les trois époques en pixels (1976 1-bit, 1985 8-bit, 1991 16-bit) : polices, sprites et décors, tout en code.
// Chaque époque dessine dans une petite toile (90×160, 180×320, 360×640) que la page agrandit sans lissage.
(function () {
  const W = window.WORLD;

  // ---------- polices bitmap ----------
  const F3 = {
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
    '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111',
    'B': '110101110101110', 'I': '111010010010111', 'T': '111010010010010', '-': '000000111000000', 'D': '110101101101110',
    'x': '000101010101000', 'P': '110101110100100', 'X': '101101010101101', 'E': '111100110100111', 'L': '100100100100111',
    ' ': '000000000000000',
  };
  const F5 = {
    '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
    '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
    '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
    'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    'I': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
    'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    'x': ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
    ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  };
  // cellules allumées d'un texte : [[x, y], ...] en pixels de police, et sa largeur
  function glyphCells(str, font) {
    const cells = [];
    let cx = 0;
    const gw = font === 3 ? 3 : 5, gh = font === 3 ? 5 : 7;
    for (const ch of str) {
      const g = font === 3 ? F3[ch] : F5[ch];
      if (g) for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const on = font === 3 ? g[y * 3 + x] === '1' : g[y][x] === '#';
        if (on) cells.push([cx + x, y]);
      }
      cx += gw + 1;
    }
    return { cells, w: cx - 1, h: gh };
  }
  // texte en pixels : x = gauche (ou centre si align = 'c'), y = haut ; fill(ctx, x, y, s) pour styler chaque cellule
  function pixText(ctx, str, x, y, s, font, color, align) {
    const g = glyphCells(str, font);
    const x0 = Math.round(align === 'c' ? x - (g.w * s) / 2 : align === 'r' ? x - g.w * s : x);
    for (const [cx, cy] of g.cells) {
      ctx.fillStyle = typeof color === 'function' ? color(cy, g.h) : color;
      ctx.fillRect(x0 + cx * s, y + cy * s, s, s);
    }
    return { x: x0, w: g.w * s, h: g.h * s };
  }

  // ---------- sprites ----------
  const grid = (rows, pal) => rows.map((r) => [...r].map((c) => (c === '.' ? null : pal[c] ?? null)));
  const drawGrid = (ctx, g, x, y, flip) => {
    for (let j = 0; j < g.length; j++) for (let i = 0; i < g[j].length; i++) {
      const c = g[j][flip ? g[j].length - 1 - i : i];
      if (c) { ctx.fillStyle = c; ctx.fillRect(x + i, y + j, 1, 1); }
    }
  };
  // Scale2x (EPX) : double un sprite en arrondissant ses diagonales — l'allure « 16 bits »
  function scale2x(g) {
    const h = g.length, w = g[0].length, o = [];
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : g[y][x]);
    for (let y = 0; y < h; y++) {
      const r0 = [], r1 = [];
      for (let x = 0; x < w; x++) {
        const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
        r0.push(C === A && C !== D && A !== B ? A : P, A === B && A !== C && B !== D ? B : P);
        r1.push(D === C && D !== B && C !== A ? C : P, B === D && B !== A && D !== C ? D : P);
      }
      o.push(r0, r1);
    }
    return o;
  }

  // Pixel : le vrai sprite de Vesper, pattes redessinées pour la course (2 images) et le saut
  const DOG = window.PIXEL_DOG;
  function dogRows(legs) {
    const rows = DOG.rows.map((r) => [...r]);
    rows[12] = [...'................']; rows[13] = [...'................'];
    for (const [lx, up] of legs) {
      rows[12 - up][lx] = 'a'; rows[12 - up][lx + 1] = 'b';
      rows[13 - up][lx] = 'a'; rows[13 - up][lx + 1] = 'a';
    }
    return rows.map((r) => r.join(''));
  }
  const DOG_FRAMES = {
    run0: dogRows([[4, 0], [6, 0], [10, 0], [12, 0]]),
    run1: dogRows([[3, 0], [7, 0], [9, 0], [13, 0]]),
    jump: dogRows([[2, 1], [5, 1], [11, 1], [13, 1]]),
  };
  // 4 couleurs pour la 8-bit
  const PAL8 = { a: '#1e0c1c', b: '#7a7fa0', d: '#7a7fa0', c: '#e4eaf2', e: '#e4eaf2', f: '#e4eaf2', g: '#f2b636', h: '#f2b636', i: '#f2b636' };
  const DOG16 = {}, DOG8 = {}, DOG1 = {};
  for (const k in DOG_FRAMES) {
    DOG16[k] = scale2x(grid(DOG_FRAMES[k], DOG.pal));
    DOG8[k] = grid(DOG_FRAMES[k], PAL8);
  }
  // 1-bit : silhouette 8×8 avec un œil
  const W1 = { '#': '#f4f4f4' };
  DOG1.run0 = grid(['.....#.#', '.....###', '.....#.#', '#.######', '.######.', '.######.', '.#.#..#.#'.slice(0, 8), '........'], W1);
  DOG1.run1 = grid(['.....#.#', '.....###', '.....#.#', '#.######', '.######.', '.######.', '#..#.#..', '........'], W1);
  DOG1.jump = grid(['.....#.#', '.....###', '.....#.#', '#.######', '.######.', '#######.', '#......#', '........'], W1);

  // os
  const BONE8 = grid(['.oo....oo.', 'owwo..owwo', '.owwwwwwso', '.osswwwwso', 'owso..owso', '.oo....oo.'], { o: '#2a1418', w: '#fbefd2', s: '#d2b48a' });
  const BONE16 = scale2x(BONE8);
  const BONE1 = grid(['#....#', '######', '#....#'], W1);
  // la bestiole
  const BUGP = { o: '#24102a', p: '#a447c8', h: '#d58cf0', w: '#ffffff', k: '#24102a' };
  const BUG8 = [
    grid(['..o......o..', '...o....o...', '..oooooooo..', '.ohhpppppppo', '.ohppppppppo', '.owkpwkppppo', '..oooooooo..', '..o.o..o.o..'], BUGP),
    grid(['..o......o..', '...o....o...', '..oooooooo..', '.ohhpppppppo', '.ohppppppppo', '.owkpwkppppo', '..oooooooo..', '.o.o..o.o...'], BUGP),
  ];
  const BUG16 = BUG8.map(scale2x);
  const BUG1 = [grid(['.###.', '#####', '#.#.#', '.#.#.'], W1), grid(['.###.', '#####', '#.#.#', '#.#.#'], W1)];

  const dogFrame = (d) => (d.air ? 'jump' : Math.floor(d.x * 2) % 2 ? 'run1' : 'run0');

  // ---------- outils de scène ----------
  // passage monde → petite toile : 1 case = ppt pixels (= 128 px à l'écran) ; Pixel à 336 px du bord, ses pattes à 1152 px quand y = camY
  function mapper(v, ppt) {
    const camX = Math.round((v.dog.x - 2.625) * ppt) / ppt;
    const camY = Math.round(v.camY * ppt) / ppt;
    return {
      ppt, camX, camY,
      x: (x) => Math.round((x - camX) * ppt),
      y: (y) => Math.round(9 * ppt - (y - camY) * ppt),
    };
  }
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const visible = (m, x0, x1, vw) => m.x(x1) >= -4 && m.x(x0) <= vw + 4;
  // piliers sous une plateforme (un tous les 4 cases)
  const pillarsOf = (p) => { const r = []; for (let x = p.x0 + 1; x < p.x1 - 0.6; x += 4) r.push(x); if (!r.length) r.push((p.x0 + p.x1) / 2); return r; };
  // os encore là (pas ramassés)
  const bonesLeft = (v) => W.BONES.filter((b) => b.x > v.dog.x);
  // éclats d'os ramassés depuis moins de 0,4 s
  const recentBones = (v) => W.BONES.filter((b) => b.x <= v.dog.x && v.dog.x - b.x < 0.4 * W.SPEED);
  const groundUnder = (x) => W.groundAt(x) ?? 0;

  // ---------- 1976 : 1-bit ----------
  function era1976(ctx, v) {
    const VW = 68, VH = 120, m = mapper(v, 8);
    ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, VW, VH);
    const ON = '#f4f4f4';
    ctx.fillStyle = ON;
    // la mer : une ligne pointillée qui suit le monde
    const wy = m.y(W.WATER);
    for (let x = 0; x < VW; x++) if (Math.floor((x + m.camX * 8) / 2) % 3 === 0) ctx.fillRect(x, wy, 1, 1);
    for (const p of W.PLATFORMS) {
      if (!visible(m, p.x0, p.x1, VW)) continue;
      const x0 = m.x(p.x0), x1 = m.x(p.x1), y = m.y(p.h);
      ctx.fillRect(x0, y, x1 - x0, 4);
      for (const px of pillarsOf(p)) ctx.fillRect(m.x(px) - 1, y + 4, 2, wy - y - 4);
    }
    for (const g of W.GATES) {
      if (!visible(m, g.x - 2, g.x + 2, VW)) continue;
      const h = groundUnder(g.x), yb = m.y(h), yt = m.y(h + 3);
      ctx.fillRect(m.x(g.x - 1.3), yt, 1, yb - yt); ctx.fillRect(m.x(g.x + 1.3), yt, 1, yb - yt);
      const bx0 = m.x(g.x - 1.7), bx1 = m.x(g.x + 1.7);
      ctx.fillRect(bx0, yt - 8, bx1 - bx0, 9);
      ctx.fillStyle = '#050505'; ctx.fillRect(bx0 + 1, yt - 7, bx1 - bx0 - 2, 7);
      pixText(ctx, g.year, m.x(g.x) + 1, yt - 6, 1, 3, ON, 'c');
      ctx.fillStyle = ON;
    }
    for (const b of W.BUGS) {
      if (!visible(m, b.x - 1, b.x + 1, VW)) continue;
      drawGrid(ctx, BUG1[Math.floor(v.T * 6) % 2], m.x(b.x) - 2, m.y(b.h) - 4);
    }
    for (const b of bonesLeft(v)) if (visible(m, b.x - 1, b.x + 1, VW)) drawGrid(ctx, BONE1, m.x(b.x) - 3, m.y(b.y) - 1);
    for (const b of recentBones(v)) {
      const k = (v.dog.x - b.x) / W.SPEED / 0.4, r = 2 + k * 6;
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.6; ctx.fillRect(m.x(b.x) + Math.round(Math.cos(a) * r), m.y(b.y) + Math.round(Math.sin(a) * r), 1, 1); }
    }
    drawGrid(ctx, DOG1[dogFrame(v.dog)], m.x(v.dog.x) - 4, m.y(v.dog.y) - 7);
    if (v.hud) {
      pixText(ctx, v.year ?? '1976', 34, 16, 2, 3, ON, 'c');
      pixText(ctx, '1-BIT', 34, 29, 1, 3, ON, 'c');
      drawGrid(ctx, BONE1, 3, 18);
      pixText(ctx, 'x' + String(v.score).padStart(2, '0'), 3, 22, 1, 3, ON);
    }
  }

  // ---------- 1985 : 8-bit ----------
  const SKY8 = ['#1a1238', '#2c1a5a', '#4a2470', '#7c3480', '#c0507c', '#f08a64'];
  const SKY8_AT = [0, 0.34, 0.54, 0.69, 0.81, 0.91];
  function era1985(ctx, v) {
    const VW = 135, VH = 240, m = mapper(v, 16);
    const hy = m.y(W.WATER);
    // ciel en bandes franches, une ligne tramée entre deux bandes
    for (let y = 0; y < hy; y++) {
      const t = y / hy;
      let k = 0;
      for (let i = 0; i < SKY8_AT.length; i++) if (t >= SKY8_AT[i]) k = i;
      ctx.fillStyle = SKY8[k]; ctx.fillRect(0, y, VW, 1);
      const nxt = SKY8_AT[k + 1];
      if (nxt !== undefined && Math.floor(nxt * hy) - 1 === y) {
        ctx.fillStyle = SKY8[k + 1];
        for (let x = y % 2; x < VW; x += 2) ctx.fillRect(x, y, 1, 1);
      }
    }
    // étoiles
    for (let i = 0; i < 26; i++) {
      const sx = Math.floor((hash(i) * 260 - m.camX * 16 * 0.04) % VW + VW) % VW, sy = Math.floor(hash(i + 50) * hy * 0.42);
      if ((Math.floor(v.T * 3 + i) % 7) === 0) continue;
      ctx.fillStyle = i % 3 ? '#ffffff' : '#b8a8ff'; ctx.fillRect(sx, sy, 1, 1);
    }
    // soleil
    const sunX = 97, sunY = hy - 44, R = 15;
    for (let y = -R; y <= R; y++) {
      const w = Math.floor(Math.sqrt(R * R - y * y));
      if (sunY + y >= hy) break;
      ctx.fillStyle = y < -R * 0.45 ? '#ffe28a' : '#ffc060'; ctx.fillRect(sunX - w, sunY + y, 2 * w + 1, 1);
    }
    // montagnes lointaines (marches d'escalier)
    const off = m.camX * 16 * 0.22;
    for (let x = 0; x < VW; x++) {
      const wx = x + off;
      const h = 16 + 12 * Math.abs(((wx / 46) % 2 + 2) % 2 - 1) + 9 * Math.abs(((wx / 19 + 0.3) % 2 + 2) % 2 - 1);
      ctx.fillStyle = '#3c1c58'; ctx.fillRect(x, hy - Math.floor(h), 1, Math.floor(h));
    }
    // nuages plats
    const coff = m.camX * 16 * 0.14;
    for (let i = 0; i < 4; i++) {
      const cx = Math.floor(((hash(i + 9) * 240 - coff) % 240 + 240) % 240) - 50, cy = Math.floor(hy * (0.3 + 0.12 * i));
      const w = 26 + Math.floor(hash(i + 3) * 22);
      ctx.fillStyle = '#e07090'; ctx.fillRect(cx, cy, w, 4); ctx.fillRect(cx + 5, cy - 3, w - 12, 3);
      ctx.fillStyle = '#ffb0a0'; ctx.fillRect(cx + 2, cy + 3, w - 4, 2);
    }
    // la mer
    ctx.fillStyle = '#24164a'; ctx.fillRect(0, hy, VW, VH - hy);
    ctx.fillStyle = '#3a2a70';
    for (let y = hy + 2; y < VH; y += 5) for (let x = 0; x < VW; x++) if ((Math.floor((x + m.camX * 16 * 0.6 + y * 3) / 6)) % 3 === 0) ctx.fillRect(x, y, 1, 1);
    for (let y = hy + 1; y < VH; y += 3) {
      const w = Math.floor(10 * (1 - (y - hy) / (VH - hy)) + 4 * hash(y + Math.floor(v.T * 6)));
      ctx.fillStyle = y % 2 ? '#ffc060' : '#ffe28a'; ctx.fillRect(sunX - w, y, 2 * w, 1);
    }
    // plateformes
    for (const p of W.PLATFORMS) {
      if (!visible(m, p.x0, p.x1, VW)) continue;
      const x0 = m.x(p.x0), x1 = m.x(p.x1), y = m.y(p.h);
      for (const px of pillarsOf(p)) {
        const cx = m.x(px);
        ctx.fillStyle = '#a85c3c'; ctx.fillRect(cx - 5, y + 16, 10, hy - y - 16);
        ctx.fillStyle = '#d89060'; ctx.fillRect(cx - 5, y + 16, 2, hy - y - 16);
        ctx.fillStyle = '#6c3428'; ctx.fillRect(cx + 3, y + 16, 2, hy - y - 16);
        for (let yy = y + 20; yy < hy; yy += 8) { ctx.fillStyle = '#6c3428'; ctx.fillRect(cx - 5, yy, 10, 1); }
      }
      ctx.fillStyle = '#1e0c1c'; ctx.fillRect(x0 - 1, y - 1, x1 - x0 + 2, 18);
      ctx.fillStyle = '#d89060'; ctx.fillRect(x0, y + 4, x1 - x0, 12);
      ctx.fillStyle = '#a85c3c';
      for (let yy = 0; yy < 3; yy++) {
        ctx.fillRect(x0, y + 8 + yy * 4, x1 - x0, 1);
        for (let xx = x0 + ((yy % 2) * 4); xx < x1; xx += 8) ctx.fillRect(xx, y + 4 + yy * 4, 1, 4);
      }
      ctx.fillStyle = '#f0b078'; ctx.fillRect(x0, y + 5, x1 - x0, 1);
      ctx.fillStyle = '#1c7048'; ctx.fillRect(x0, y, x1 - x0, 5);
      ctx.fillStyle = '#38c070'; ctx.fillRect(x0, y, x1 - x0, 3);
      ctx.fillStyle = '#88e8a0'; ctx.fillRect(x0, y, x1 - x0, 1);
      ctx.fillStyle = '#1c7048';
      for (let xx = x0; xx < x1; xx += 4) ctx.fillRect(xx + 1, y + 5, 2, 1);
    }
    // portes
    for (const g of W.GATES) {
      if (!visible(m, g.x - 2, g.x + 2, VW)) continue;
      const h = groundUnder(g.x), yb = m.y(h), yt = m.y(h + 3);
      for (const s of [-1.3, 1.3]) {
        const px = m.x(g.x + s);
        ctx.fillStyle = '#1e0c1c'; ctx.fillRect(px - 2, yt, 4, yb - yt);
        ctx.fillStyle = '#a85c3c'; ctx.fillRect(px - 1, yt, 2, yb - yt);
      }
      const bx0 = m.x(g.x - 1.75), bx1 = m.x(g.x + 1.75);
      ctx.fillStyle = '#1e0c1c'; ctx.fillRect(bx0 - 1, yt - 13, bx1 - bx0 + 2, 15);
      ctx.fillStyle = '#c03050'; ctx.fillRect(bx0, yt - 12, bx1 - bx0, 13);
      ctx.fillStyle = '#ff6a78'; ctx.fillRect(bx0, yt - 12, bx1 - bx0, 1);
      pixText(ctx, g.year, m.x(g.x) + 1, yt - 9, 1, 5, '#ffffff', 'c');
    }
    for (const b of W.BUGS) if (visible(m, b.x - 1, b.x + 1, VW)) drawGrid(ctx, BUG8[Math.floor(v.T * 6) % 2], m.x(b.x) - 6, m.y(b.h) - 8);
    for (const b of bonesLeft(v)) if (visible(m, b.x - 1, b.x + 1, VW)) drawGrid(ctx, BONE8, m.x(b.x) - 5, m.y(b.y) - 3 + (Math.floor(v.T * 4 + b.x) % 2));
    for (const b of recentBones(v)) {
      const k = (v.dog.x - b.x) / W.SPEED / 0.4, cx = m.x(b.x), cy = m.y(b.y) - Math.round(k * 6);
      ctx.fillStyle = k < 0.5 ? '#ffffff' : '#ffe28a';
      const r = k < 0.5 ? 2 : 3;
      ctx.fillRect(cx - r, cy, 2 * r + 1, 1); ctx.fillRect(cx, cy - r, 1, 2 * r + 1);
    }
    drawGrid(ctx, DOG8[dogFrame(v.dog)], m.x(v.dog.x) - 8, m.y(v.dog.y) - 14);
    if (v.hud) {
      pixText(ctx, v.year ?? '1985', 68, 34, 2, 5, '#1e0c1c', 'c');
      pixText(ctx, v.year ?? '1985', 67, 33, 2, 5, '#ffffff', 'c');
      pixText(ctx, '8-BIT', 68, 51, 1, 5, '#1e0c1c', 'c');
      pixText(ctx, '8-BIT', 67, 50, 1, 5, '#ffe28a', 'c');
      drawGrid(ctx, BONE8, 5, 34);
      pixText(ctx, 'x' + String(v.score).padStart(2, '0'), 5, 42, 1, 5, '#1e0c1c');
      pixText(ctx, 'x' + String(v.score).padStart(2, '0'), 4, 41, 1, 5, '#ffffff');
    }
  }

  // ---------- 1991 : 16-bit ----------
  const SKY16 = [[0, '#120a30'], [0.18, '#2a1458'], [0.36, '#521e74'], [0.54, '#8a2a84'], [0.7, '#c63e80'], [0.82, '#ef6a74'], [0.92, '#ff9a6a'], [1, '#ffc884']];
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const SKY16C = SKY16.map(([t, c]) => [t, hex(c)]);
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  function skyAt(t, stops) {
    for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return lerp3(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
    return stops[stops.length - 1][1];
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((b) => (b + 0.5) / 16);
  const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  let sky16Img = null;
  function era1991(ctx, v) {
    const VW = 270, VH = 480, m = mapper(v, 32);
    const hy = m.y(W.WATER);
    // ciel : dégradé en 24 bandes, tramage ordonné entre bandes (le dégradé « 16 bits »)
    if (!sky16Img) sky16Img = ctx.createImageData(VW, VH);
    const d = sky16Img.data, NB = 24;
    for (let y = 0; y < VH; y++) {
      const sy = y < hy ? y : 2 * hy - y; // la mer reflète le ciel
      const t = Math.max(0, Math.min(1, sy / hy)) * (NB - 1);
      const k = Math.floor(t), f = t - k;
      let c0 = skyAt(k / (NB - 1), SKY16C), c1 = skyAt(Math.min(NB - 1, k + 1) / (NB - 1), SKY16C);
      if (y >= hy) { const k = Math.min(1, (y - hy) / 90), w = 0.36 - 0.2 * k, deep = [40, 30, 110]; c0 = c0.map((u, i) => u * w + deep[i] * (1 - w)); c1 = c1.map((u, i) => u * w + deep[i] * (1 - w)); }
      for (let x = 0; x < VW; x++) {
        const c = f > BAYER[(y & 3) * 4 + (x & 3)] ? c1 : c0, i = (y * VW + x) * 4;
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
      }
    }
    ctx.putImageData(sky16Img, 0, 0);
    // étoiles
    for (let i = 0; i < 40; i++) {
      const sx = Math.floor(((hash(i + 7) * 500 - m.camX * 32 * 0.03) % VW + VW) % VW), sy = Math.floor(hash(i + 70) * hy * 0.45);
      const tw = (Math.sin(v.T * 5 + i * 1.7) + 1) / 2;
      ctx.fillStyle = tw > 0.6 ? '#ffffff' : '#9a88d8'; ctx.fillRect(sx, sy, 1, 1);
      if (tw > 0.85 && i % 4 === 0) { ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3); }
    }
    // soleil : disque en anneaux + halo tramé
    const sunX = 194, sunY = hy - 96, R = 30;
    for (let ring = 3; ring >= 1; ring--) {
      const rr = R + ring * 9;
      ctx.fillStyle = ['', 'rgba(255,190,120,.35)', 'rgba(255,150,120,.22)', 'rgba(255,120,130,.12)'][ring];
      for (let y = -rr; y <= rr; y++) { if (sunY + y >= hy) break; const w = Math.floor(Math.sqrt(rr * rr - y * y)); for (let x = -w; x <= w; x++) if (((x + y) & 1) === 0 || ring === 1) ctx.fillRect(sunX + x, sunY + y, 1, 1); }
    }
    const SUNB = ['#fff6c8', '#ffe39a', '#ffc870', '#ffa860'];
    for (let y = -R; y <= R; y++) {
      if (sunY + y >= hy) break;
      const w = Math.floor(Math.sqrt(R * R - y * y));
      ctx.fillStyle = SUNB[Math.min(3, Math.floor(((y + R) / (2 * R)) * 4))];
      ctx.fillRect(sunX - w, sunY + y, 2 * w + 1, 1);
    }
    // montagnes : deux plans, arêtes éclairées du côté du soleil
    const ridge = (wx, a, b, c) => a * Math.abs(((wx / b) % 2 + 2) % 2 - 1) + c * Math.abs(((wx / (b * 0.43) + 0.37) % 2 + 2) % 2 - 1);
    for (const [par, base, col, lit, a, b, c] of [[0.08, 30, '#4a2266', '#9a3c88', 40, 90, 18], [0.17, 12, '#2e1448', '#6a2a70', 30, 64, 12]]) {
      const off = m.camX * 32 * par;
      let prev = null;
      for (let x = 0; x < VW; x++) {
        const h = Math.floor(base + ridge(x + off, a, b, c));
        ctx.fillStyle = col; ctx.fillRect(x, hy - h, 1, h);
        if (prev !== null && h < prev) { ctx.fillStyle = lit; ctx.fillRect(x, hy - h, 1, Math.min(3, prev - h + 1)); }
        prev = h;
      }
    }
    // nuages éclairés par-dessous
    const coff = m.camX * 32 * 0.22;
    for (let i = 0; i < 6; i++) {
      const cx = Math.floor(((hash(i + 21) * 470 - coff) % 470 + 470) % 470) - 100, cy = Math.floor(hy * (0.36 + 0.085 * i));
      const w = 40 + Math.floor(hash(i + 5) * 50);
      for (let j = 0; j < 5; j++) {
        const ex = cx + j * (w / 5), ey = cy - Math.floor(4 * Math.sin(j * 1.3 + i)), rx = 10 + ((i + j) % 3) * 4, ry = 5 + (j % 2) * 2;
        for (let y = -ry; y <= ry; y++) {
          const ww = Math.floor(rx * Math.sqrt(1 - (y * y) / (ry * ry)));
          ctx.fillStyle = y > ry * 0.35 ? '#ffb48e' : y > -ry * 0.2 ? '#e2708e' : '#a8467e';
          ctx.fillRect(Math.floor(ex - ww), ey + y, 2 * ww, 1);
        }
      }
    }
    // reflet du soleil sur la mer, lignes de houle
    for (let y = hy + 1; y < VH; y += 2) {
      const k = (y - hy) / (VH - hy);
      const w = Math.floor((18 + 30 * k) * (0.45 + 0.55 * hash(y * 3 + Math.floor(v.T * 8))));
      ctx.fillStyle = (y >> 1) % 3 === 0 ? '#fff0b8' : '#ffb870';
      if (hash(y + Math.floor(v.T * 10)) > 0.25) ctx.fillRect(sunX - w + Math.floor(6 * Math.sin(y * 0.7 + v.T * 3)), y, 2 * w, 1);
      ctx.fillStyle = (y >> 1) % 4 === 0 ? 'rgba(14,8,44,.45)' : (y >> 1) % 4 === 2 ? 'rgba(150,110,220,.18)' : 'rgba(0,0,0,0)';
      ctx.fillRect(0, y, VW, 1);
    }
    // plateformes : herbe en brins, pierre en blocs ombrés, piliers
    for (const p of W.PLATFORMS) {
      if (!visible(m, p.x0, p.x1, VW)) continue;
      const x0 = m.x(p.x0), x1 = m.x(p.x1), y = m.y(p.h);
      for (const px of pillarsOf(p)) {
        const cx = m.x(px);
        for (let xx = -9; xx < 9; xx++) {
          const u = (xx + 9) / 18;
          ctx.fillStyle = u < 0.18 ? '#6c3428' : u < 0.5 ? '#9a5638' : u < 0.82 ? '#c47a4c' : '#eaa874';
          ctx.fillRect(cx + xx, y + 32, 1, hy - y - 32);
        }
        for (let yy = y + 40; yy < hy; yy += 14) { ctx.fillStyle = 'rgba(60,20,20,.5)'; ctx.fillRect(cx - 9, yy, 18, 1); }
        ctx.fillStyle = '#2c9058';
        for (let yy = y + 32; yy < Math.min(hy, y + 32 + 40 + (Math.floor(px * 7) % 30)); yy += 1) if (Math.sin(yy * 0.4 + px) > 0.2) ctx.fillRect(cx - 7 + Math.floor(3 * Math.sin(yy * 0.2 + px * 3)), yy, 2, 1);
      }
      ctx.fillStyle = '#2a1018'; ctx.fillRect(x0 - 1, y - 1, x1 - x0 + 2, 34);
      for (let yy = 10; yy < 32; yy++) {
        const row = Math.floor((yy - 10) / 11);
        for (let xx = x0; xx < x1; xx++) {
          const bx = (xx - x0 + (row % 2) * 8) % 16, by = (yy - 10) % 11;
          let c = '#d8945c';
          if (bx === 0 || by === 0) c = '#7a4030';
          else if (bx === 1 || by === 1) c = '#f0b880';
          else if (bx > 12 || by > 8) c = '#b06c44';
          ctx.fillStyle = c; ctx.fillRect(xx, y + yy, 1, 1);
        }
      }
      ctx.fillStyle = '#2c9058'; ctx.fillRect(x0, y, x1 - x0, 10);
      ctx.fillStyle = '#4cc878'; ctx.fillRect(x0, y, x1 - x0, 7);
      ctx.fillStyle = '#8af0a0'; ctx.fillRect(x0, y, x1 - x0, 2);
      for (let xx = x0; xx < x1; xx++) {
        const s = hash(xx * 1.3 + p.x0);
        ctx.fillStyle = '#2c9058'; if (s > 0.4) ctx.fillRect(xx, y + 10, 1, 1 + Math.floor(s * 3));
        if (s > 0.72) { ctx.fillStyle = '#8af0a0'; ctx.fillRect(xx, y - 2, 1, 2); }
        else if (s > 0.6) { ctx.fillStyle = '#4cc878'; ctx.fillRect(xx, y - 1, 1, 1); }
      }
      ctx.fillStyle = '#2a1018'; ctx.fillRect(x0 - 1, y + 9, 1, 23); ctx.fillRect(x1, y + 9, 1, 23);
    }
    // portes
    for (const g of W.GATES) {
      if (!visible(m, g.x - 2, g.x + 2, VW)) continue;
      const h = groundUnder(g.x), yb = m.y(h), yt = m.y(h + 3);
      for (const s of [-1.3, 1.3]) {
        const px = m.x(g.x + s);
        ctx.fillStyle = '#2a1018'; ctx.fillRect(px - 4, yt, 8, yb - yt);
        ctx.fillStyle = '#9a5638'; ctx.fillRect(px - 3, yt, 6, yb - yt);
        ctx.fillStyle = '#eaa874'; ctx.fillRect(px + 1, yt, 2, yb - yt);
      }
      const bx0 = m.x(g.x - 1.8), bx1 = m.x(g.x + 1.8);
      ctx.fillStyle = '#2a1018'; ctx.fillRect(bx0 - 2, yt - 28, bx1 - bx0 + 4, 32);
      for (let yy = 0; yy < 28; yy++) { ctx.fillStyle = rgb(lerp3([236, 70, 96], [120, 24, 64], yy / 28)); ctx.fillRect(bx0, yt - 26 + yy, bx1 - bx0, 1); }
      ctx.fillStyle = '#ffd36a'; ctx.fillRect(bx0, yt - 27, bx1 - bx0, 2); ctx.fillRect(bx0, yt + 1, bx1 - bx0, 1);
      pixText(ctx, g.year, m.x(g.x) + 2, yt - 18, 2, 5, '#2a1018', 'c');
      pixText(ctx, g.year, m.x(g.x) + 1, yt - 19, 2, 5, (cy, h) => (cy < h / 2 ? '#fff3b0' : '#ffc040'), 'c');
    }
    for (const b of W.BUGS) if (visible(m, b.x - 1, b.x + 1, VW)) drawGrid(ctx, BUG16[Math.floor(v.T * 6) % 2], m.x(b.x) - 12, m.y(b.h) - 16);
    for (const b of bonesLeft(v)) if (visible(m, b.x - 1, b.x + 1, VW)) {
      const bob = Math.round(2 * Math.sin(v.T * 6 + b.x));
      ctx.fillStyle = 'rgba(255,240,190,.25)';
      for (let i = -14; i <= 14; i++) for (let j = -9; j <= 9; j++) if (i * i / 196 + j * j / 81 < 1 && ((i + j) & 1) === 0) ctx.fillRect(m.x(b.x) + i, m.y(b.y) + j + bob, 1, 1);
      drawGrid(ctx, BONE16, m.x(b.x) - 10, m.y(b.y) - 6 + bob);
    }
    for (const b of recentBones(v)) {
      const k = (v.dog.x - b.x) / W.SPEED / 0.4, cx = m.x(b.x), cy = m.y(b.y);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.3, r = 4 + k * 22;
        ctx.fillStyle = i % 2 ? '#fff3b0' : '#ffffff';
        const px = cx + Math.round(Math.cos(a) * r), py = cy + Math.round(Math.sin(a) * r);
        ctx.fillRect(px - 1, py, 3, 1); ctx.fillRect(px, py - 1, 1, 3);
      }
    }
    drawGrid(ctx, DOG16[dogFrame(v.dog)], m.x(v.dog.x) - 16, m.y(v.dog.y) - 28);
    if (v.hud) {
      const yr = v.year ?? '1991';
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [2, 2], [3, 3]]) pixText(ctx, yr, 135 + dx, 66 + dy, 4, 5, '#2a0c20', 'c');
      pixText(ctx, yr, 135, 66, 4, 5, (cy, h) => (cy < 2 ? '#fff8c0' : cy < 4 ? '#ffd060' : cy < 6 ? '#ff9a3a' : '#ff6a30'), 'c');
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) pixText(ctx, '16-BIT', 135 + dx, 100 + dy, 2, 5, '#2a0c20', 'c');
      pixText(ctx, '16-BIT', 135, 100, 2, 5, '#ffe6b0', 'c');
      drawGrid(ctx, BONE16, 10, 69);
      for (const [dx, dy] of [[1, 1], [-1, 0], [0, -1]]) pixText(ctx, 'x' + String(v.score).padStart(2, '0'), 10 + dx, 86 + dy, 2, 5, '#2a0c20');
      pixText(ctx, 'x' + String(v.score).padStart(2, '0'), 10, 86, 2, 5, '#ffffff');
    }
  }

  window.PIXEL_ERAS = {
    sizes: [[68, 120], [135, 240], [270, 480]],
    draw: [era1976, era1985, era1991],
    pixText, glyphCells, scale2x, grid, DOG_FRAMES, BONE8, BUG8,
  };
})();
