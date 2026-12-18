// extra-47-T-coast : une soirée au bord de la mer, en pixel art, en 4 scènes qui se succèdent.
//   1. les falaises à l'heure dorée  2. la chaumière sur le sentier, au coucher du soleil
//   3. la crique, juste après le coucher  4. le phare, à la nuit tombante (Pixel regarde la mer)
// Chaque scène est faite de calques (ciel, mer, falaises, herbe…) ; la caméra glisse lentement, les calques se décalent
// selon leur profondeur. Les scènes s'enchaînent par un fondu tramé ; la 4e se fond dans la 1re : boucle parfaite.
// Même code dans le navigateur (index.html) et dans Node (clip/make-clip.mjs).
(function (root) {
  const P = root.PXLIB;
  const { W, H, OW, OH, TAU, bay, bay8, clamp, sm, lerp, hex, mix, mul, band, hash, rng, vnoise, fbm, grad, Layer, blit } = P;
  const SLOT = 9, FADE = 1.6, NS = 4, DUR = SLOT * NS;
  const DOG = root.PIXEL_DOG;
  const H6 = (a) => a.map(hex);

  // ------------------------------------------------------------- petits outils de dessin
  // des brins d'herbe qui ondulent au vent (un coup de vent qui traverse l'image de gauche à droite)
  function makeBlades(seed, n, x0, x1, topFn, hMin, hMax, flowers) {
    const r = rng(seed), out = [];
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * (x1 - x0), h = hMin + r() * r() * (hMax - hMin);
      const fl = r() < flowers.p ? flowers.cols[Math.floor(r() * flowers.cols.length)] : null;
      out.push({ x, y: topFn(x) + 1 + r() * 3, h, ph: r() * TAU, k: 0.6 + r() * 0.8, dark: r() < 0.45, fl, lean: (r() - 0.5) * 0.25 });
    }
    return out.sort((a, b) => a.y - b.y);
  }
  function wind(t, x) { return 0.55 * Math.sin(t * 0.9 - x * 0.035) + 0.3 * Math.sin(t * 1.7 - x * 0.08 + 1.3) + 0.45; }
  function drawBlades(L, blades, t, col) {
    for (const b of blades) {
      const w = wind(t, b.x) * b.k;
      const n = Math.ceil(b.h);
      for (let j = 0; j <= n; j++) {
        const u = j / n;
        const x = b.x + (b.lean + w * 0.55) * b.h * u * u, y = b.y - j;
        const c = u > 0.62 ? col.tip : b.dark ? col.dark : col.mid;
        L.set(x, y, c);
      }
      if (b.fl) {
        const x = b.x + (b.lean + w * 0.55) * b.h, y = b.y - n - 1;
        L.set(x, y, b.fl); if (b.h > 9) { L.set(x + 1, y, b.fl); L.set(x, y + 1, col.dark); }
      }
    }
  }
  // un oiseau de mer qui plane : deux ailes en V qui battent lentement
  function drawGull(L, x, y, t, ph, c, s = 1) {
    const f = Math.sin(t * 3.2 + ph);
    const tip = f > 0.4 ? -1 : f < -0.5 ? 1 : 0;
    x = Math.round(x); y = Math.round(y);
    L.set(x, y, c);
    for (const d of [-1, 1]) {
      L.set(x + d, y - 1 * (tip >= 0 ? 1 : 0), c);
      L.set(x + 2 * d, y - 1 + tip, c);
      if (s > 1) { L.set(x + 3 * d, y - 1 + tip * 2, c); }
    }
  }
  // Pixel, le chien robot de la chaîne (son vrai sprite) ; light(alb, i, j) donne la couleur éclairée de chaque pixel
  function drawDog(L, x0, y0, t, light, flip = false) {
    const blinkPh = (t % 4.7) / 4.7, blink = blinkPh > 0.62 && blinkPh < 0.645;
    const wag = (t % 6.3) < 1.2 ? (Math.floor(t * 7) % 2) : 0;
    const breathe = Math.sin(t * 1.6) > 0.55 ? 1 : 0;
    for (let j = 0; j < 16; j++) for (let ii = 0; ii < 16; ii++) {
      let ch = DOG.rows[j][ii];
      if (wag && j === 7 && ii < 2) ch = '.';
      if (wag && j === 6 && ii === 1) ch = 'c';
      if (wag && j === 6 && ii === 0) ch = 'a';
      if (ch === '.') continue;
      if (blink && (ch === 'e' || ch === 'f')) ch = 'd';
      const i = flip ? 15 - ii : ii;
      const x = x0 + i, y = y0 + j - (breathe && j < 8 && ii > 8 ? 1 : 0);
      const alb = hex(DOG.pal[ch]);
      L.set(x, y, ch === 'f' || ch === 'e' ? alb : light(alb, ii, j));
    }
  }

  // ================================================================ 1. les falaises à l'heure dorée
  function sceneCliffs() {
    const HZ = 250, SUN = { x: 196, y: 214, r: 11 };
    const C = {
      sky: H6(['#26346f', '#37418a', '#524e98', '#7a5ca1', '#a46aa0', '#cc7c9c', '#ec9792', '#fab48c', '#ffd193', '#ffe3a6']),
      sea: H6(['#f0b996', '#d39b9e', '#a387aa', '#7175a2', '#4b5d90', '#344a7e', '#273c6c', '#21335e']),
      crest: hex('#b4a6c8'), crestSun: hex('#ffd9a6'), glint: hex('#fff3cf'), trough: hex('#1f2f58'),
      cloudLit: H6(['#ffe2ac', '#ffc495', '#f39f8f', '#cf7f97', '#9d6a98', '#6e5890']),
      haze: H6(['#c88c9c', '#ad7a98', '#94709a']),
      rock: H6(['#ffc48e', '#e9a074', '#c47d6c', '#91627a', '#674e78', '#47406c', '#332f58']),
      grass: H6(['#ffe08a', '#d9c063', '#9fae55', '#6d8a49', '#4b6a40', '#344c36', '#25392e']),
      foam: hex('#fff2df'), foamDim: hex('#d8c6d6'),
      gull: hex('#fff4e6'), gullFar: hex('#3a3262'),
    };
    const sky = new Layer(-20, -20, 310, HZ + 24, 0.08);
    const head = new Layer(-20, HZ - 30, 160, 34, 0.18);
    const sea = new Layer(-20, HZ, 310, H - HZ + 20, 0.2);
    const birds = new Layer(-20, 40, 310, 220, 0.35);
    const cliff = new Layer(-30, 240, 230, 250, 0.55);
    const foam = new Layer(-30, 330, 230, 120, 0.55);
    const fg = new Layer(-24, 380, 318, 124, 1.0);
    const fgBlades = new Layer(-24, 360, 318, 144, 1.0);

    // de longs nuages fins (stratus), en plusieurs bandes, éclairés par en dessous
    const CB = [[64, 16, 0.5, 33], [112, 22, 0.47, 34], [158, 14, 0.44, 35], [192, 6, 0.5, 36]];
    function cloud(x, y) {
      let best = -1;
      for (const [cy, th, thr, sd] of CB) {
        const e = Math.abs(y - cy - (vnoise(x * 0.008, sd, sd) - 0.5) * 30) / th;
        if (e > 1.6) continue;
        let d = fbm(x * 0.012 + sd, y * 0.07, sd) - thr - e * e * 0.25;
        d += (fbm(x * 0.05, y * 0.25, sd + 9) - 0.5) * 0.22;
        if (d > best) best = d;
      }
      return best;
    }
    function paintSky() {
      const L = sky;
      for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) {
        const dx = (x - SUN.x) / 90, dy = (y - SUN.y) / 70, d2 = dx * dx + dy * dy;
        const glow = Math.exp(-d2 * 1.3);
        const v = Math.pow(clamp(y / HZ, 0, 1), 1.15) + glow * 0.22 * sm(y / HZ * 2 - 0.3);
        let c = grad(C.sky, v, x, y);
        // le halo du soleil en anneaux tramés
        const ring = band(Math.exp(-Math.sqrt(d2) * 4.2) * 0.9, 4, x, y);
        c = mix(c, C.sky[C.sky.length - 1], ring * 0.55);
        // nuages
        const d = cloud(x, y);
        if (d > 0) {
          const below = cloud(x, y + 3), above = cloud(x, y - 3);
          const lit = clamp(0.5 + (above - below) * 3.5, 0, 1) * 0.6 + glow * 0.5 + (1 - y / 220) * -0.2;
          const k = band(clamp(1 - lit, 0, 1), 3, x, y) * (C.cloudLit.length - 1);
          const cc = C.cloudLit[clamp(Math.round(k), 0, C.cloudLit.length - 1)];
          const a = d > 0.035 ? 1 : (bay(x, y) < d / 0.035 ? 1 : 0);
          if (a) c = mix(c, cc, d > 0.08 ? 0.92 : 0.7);
        }
        // le soleil
        const r = Math.hypot(x - SUN.x, y - SUN.y);
        if (r < SUN.r) {
          const cl = cloud(x, y) > 0.02;
          c = cl ? mix(hex('#ffcf8a'), c, 0.4) : r < SUN.r - 2 ? hex('#fff8dc') : hex('#ffe9b0');
        }
        L.set(x, y, c);
      }
    }
    // la côte au loin, à gauche, avec un tout petit phare
    const headTop = (x) => HZ - 2 - 12 * sm((110 - x) / 70) - (fbm(x * 0.05, 0, 41) - 0.5) * 6 * sm((110 - x) / 30);
    function paintHead() {
      for (let x = head.x0; x < head.x0 + head.w; x++) {
        const top = Math.round(headTop(x));
        for (let y = top; y < HZ + 1; y++) {
          const u = (y - top) / Math.max(1, HZ - top);
          const lit = (headTop(x + 1) - headTop(x - 1)) > 0.3 ? 0 : 1;   // la pente tournée vers le soleil
          head.set(x, y, grad(C.haze, clamp(u * 0.7 + lit * 0.3, 0, 1), x, y));
        }
      }
      const lx = 86, ly = Math.round(headTop(lx));
      for (let y = ly - 7; y < ly; y++) head.set(lx, y, hex('#f3dcd2'));
      head.set(lx + 1, ly - 6, hex('#d9b8b8')); head.set(lx + 1, ly - 3, hex('#c46a6a')); head.set(lx, ly - 3, hex('#d47a74'));
      head.set(lx, ly - 8, hex('#7a5a7a'));
    }
    function drawSea(t) {
      const L = sea; L.clear();
      for (let y = L.y0; y < L.y0 + L.h; y++) {
        const dy = y - HZ + 1, s = 1 / (0.2 + dy * 0.05), ny = 20 * Math.log(dy + 2) - t * 0.8;
        const v = Math.pow(sm(dy / 240), 0.7);
        const cw = 2 + dy * 0.3;
        for (let x = L.x0; x < L.x0 + L.w; x++) {
          const nx = x * 0.13 * s + t * 0.03;
          const n = vnoise(nx, ny, 5) * 0.62 + vnoise(nx * 2.3 + 7, ny * 2.1, 6) * 0.38;
          const col = Math.exp(-(((x - SUN.x) / cw) ** 2));
          let c = grad(C.sea, v - (n - 0.5) * 0.12, x, y);
          c = mix(c, C.sky[C.sky.length - 2], band(col * 0.75 * (1 - v * 0.6), 3, x, y));
          if (n > 0.66) c = mix(c, col > 0.25 ? C.crestSun : C.crest, (0.35 + col * 0.5) * (1 - v * 0.4));
          else if (n < 0.3 && dy > 8) c = mix(c, C.trough, 0.35);
          const g = vnoise(x * 0.9 * s + 3, ny * 3 + t * 1.6, 9);
          if (g > 0.9 - col * 0.3 && col > 0.08) c = C.glint;
          L.set(x, y, c);
        }
      }
    }
    // la falaise de gauche : un mur de roche tourné vers le couchant, coiffé d'herbe
    const ctop = (x) => 276 + (x + 30) * 0.06 + 14 * sm((x - 95) / 40) + (fbm(x * 0.04, 1, 51) - 0.5) * 10;
    const cface = (y) => 132 - (y - 290) * 0.22 + (fbm(y * 0.06, 2, 53) - 0.5) * 18 + (vnoise(y * 0.5, 3, 54) - 0.5) * 3;
    const SEAL = 372;
    function paintCliff() {
      const L = cliff;
      for (let y = L.y0; y < SEAL + 6; y++) {
        const xf = cface(y);
        for (let x = L.x0; x < xf; x++) {
          const top = ctop(x);
          if (y < top) continue;
          const dd = y - top, ef = xf - x;
          let c;
          const g = 2.5 + vnoise(x * 0.3, 0, 55) * 3;
          if (dd < g) {
            c = grad(C.grass, clamp(dd / g * 0.6 + (ef < 6 ? 0 : 0.25) + (dd < 1 ? -0.3 : 0), 0, 1), x, y);
          } else {
            // relief en colonnes (bruit étiré à la verticale), éclairé par le soleil couchant, à droite
            const hf = (xx) => fbm(xx * 0.07, y * 0.012, 57) + 0.45 * fbm(xx * 0.18, y * 0.04, 58);
            const slope = (hf(x + 1) - hf(x - 1)) * 9;
            const edge = clamp(1 - (ef - 1) / (5 + vnoise(y * 0.05, 1, 56) * 10), 0, 1);
            const lit = clamp(0.35 + slope * 0.9 + edge * 0.7 - dd * 0.003, 0, 1);
            const strata = vnoise(x * 0.03, y * 0.4, 59);
            let v = 0.92 - lit * 0.82 + (strata - 0.5) * 0.14;
            if (y > SEAL - 8) v += (y - SEAL + 8) * 0.04;                         // roche mouillée en bas
            c = grad(C.rock, clamp(v, 0, 1), x, y, 2);
          }
          L.set(x, y, c);
        }
      }
      // deux rochers dans l'eau, au pied de la falaise
      for (const [cx, cy, rw, rh] of [[150, SEAL - 2, 9, 11], [168, SEAL + 4, 5, 6]]) {
        for (let y = cy - rh; y <= cy + 3; y++) for (let x = cx - rw; x <= cx + rw; x++) {
          const u = (x - cx) / rw, v = (cy - y) / rh;
          if (v > 1 - u * u * 0.9 - Math.abs(u) * 0.2 + (vnoise(x * 0.4, y * 0.4, 61) - 0.5) * 0.3) continue;
          const lit = u > 0.1 - v * 0.2 ? 0.15 : 0.6;
          L.set(x, y, grad(C.rock, clamp(lit + (y > cy - 2 ? 0.3 : 0), 0, 1), x, y, 2));
        }
      }
    }
    function drawFoam(t) {
      const L = foam; L.clear();
      for (let y = SEAL - 6; y < SEAL + 12; y++) {
        const xf = cface(Math.min(y, SEAL + 4));
        for (let x = L.x0; x < xf + 14; x++) {
          if (cliff.has(x, y) && y < SEAL) continue;
          const e = x - xf;
          const surge = 0.5 + 0.5 * Math.sin(t * 1.1 + y * 0.2);
          const n = vnoise(x * 0.35 - t * 0.6, y * 0.6 + t * 0.4, 71);
          const near = 1 - clamp(Math.abs(e - 2 - surge * 3) / (6 + surge * 4), 0, 1);
          const line = y >= SEAL - 1 && y <= SEAL + 1 + surge * 2;
          if ((line || e > -2) && n * near > 0.42) L.set(x, y, n * near > 0.55 ? C.foam : C.foamDim);
        }
      }
      // l'écume autour des rochers
      for (const [cx, cy, rw] of [[150, SEAL, 12], [168, SEAL + 5, 8]]) {
        for (let x = cx - rw; x <= cx + rw; x++) {
          const n = vnoise(x * 0.5 + t * 0.8, cy * 0.1 + t * 0.3, 73);
          if (n > 0.48) L.set(x, cy + 1 + (n > 0.7 ? 1 : 0), n > 0.62 ? C.foam : C.foamDim);
        }
      }
    }
    const GULLS = [[40, 120, 0.5, 2, 2], [-10, 160, 0.42, 0.7, 2], [60, 175, 0.35, 4.1, 1], [250, 95, -0.6, 1.2, 2], [205, 150, -0.25, 5, 1]];
    function drawBirds(t) {
      birds.clear();
      for (const [x, y, v, ph, s] of GULLS) {
        const xx = x + v * 7 * t, yy = y + Math.sin(t * 0.5 + ph) * 3;
        // à contre-jour devant le ciel clair : sombres ; sinon éclairés
        drawGull(birds, xx, yy, t, ph, s === 1 ? C.gullFar : hex('#4a3a6a'), s);
      }
    }
    // le premier plan : le haut de la falaise où l'on se tient, herbe à contre-jour et fleurs sauvages
    const fgTop = (x) => 458 - x * 0.1 + (fbm(x * 0.03, 4, 81) - 0.5) * 16;
    function paintFg() {
      for (let x = fg.x0; x < fg.x0 + fg.w; x++) {
        const top = fgTop(x);
        for (let y = Math.floor(top); y < fg.y0 + fg.h; y++) {
          const d = y - top;
          const n = vnoise(x * 0.2, y * 0.2, 83);
          fg.set(x, y, grad(C.grass, clamp(0.55 + d * 0.012 + (n - 0.5) * 0.3 - (d < 1.5 ? 0.45 : 0), 0, 1), x, y));
        }
      }
    }
    const blades = makeBlades(85, 520, -24, 294, fgTop, 3, 22, { p: 0.12, cols: H6(['#ffd0dc', '#fff3e0', '#ffd35e', '#f59ab8']) });
    const bladeCol = { tip: hex('#ffd98a'), mid: hex('#4b6a40'), dark: hex('#2e4434') };
    let ready = false;
    function init() {
      if (ready) return; ready = true;
      paintSky(); sky.finish(); paintHead(); head.finish(); paintCliff(); cliff.finish(); paintFg(); fg.finish();
    }
    return {
      name: 'cliffs', init,
      cam: (tau) => [lerp(-13, 13, tau / (SLOT + FADE)), lerp(5, -3, tau / (SLOT + FADE))],
      frame(tau) {
        drawSea(tau); sea.finish(); drawBirds(tau); birds.finish(); drawFoam(tau); foam.finish();
        fgBlades.clear(); drawBlades(fgBlades, blades, tau, bladeCol); fgBlades.finish();
        return [sky, head, sea, birds, cliff, foam, fg, fgBlades];
      },
    };
  }

  // la texture de l'herbe : de petits traits verticaux de tons différents
  const blade = (x, y, s) => hash(x, Math.floor((y + hash(x, 0, s) * 7) / 3), s) - 0.5;
  // un ciel en dégradé avec une lueur à l'horizon et des nuages fins éclairés par dessous
  function paintSkyG(L, o) {
    for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) {
      const dx = (x - o.glow.x) / o.glow.rx, dy = (y - o.glow.y) / o.glow.ry, d2 = dx * dx + dy * dy;
      const glow = Math.exp(-d2);
      const v = Math.pow(clamp(y / o.HZ, 0, 1), o.pow || 1.1) + glow * o.glow.k * sm(y / o.HZ * 2 - 0.3);
      let c = grad(o.stops, v, x, y);
      if (o.ring) c = mix(c, o.stops[o.stops.length - 1], band(Math.exp(-Math.sqrt(d2) * o.ring) * 0.8, 4, x, y) * 0.5);
      if (o.cloud) {
        const d = o.cloud(x, y);
        if (d > 0) {
          const below = o.cloud(x, y + 3), above = o.cloud(x, y - 3);
          const lit = clamp(0.5 + (above - below) * 3.5, 0, 1) * 0.55 + glow * 0.55 - (1 - y / o.HZ) * 0.25;
          const k = band(clamp(1 - lit, 0, 1), 3, x, y) * (o.cpal.length - 1);
          const cc = o.cpal[clamp(Math.round(k), 0, o.cpal.length - 1)];
          if (d > 0.035 || bay(x, y) < d / 0.035) c = mix(c, cc, d > 0.08 ? 0.92 : 0.7);
        }
      }
      L.set(x, y, c);
    }
  }
  function stratus(bands) {
    return (x, y) => {
      let best = -1;
      for (const [cy, th, thr, sd] of bands) {
        const e = Math.abs(y - cy - (vnoise(x * 0.008, sd, sd) - 0.5) * 30) / th;
        if (e > 1.6) continue;
        let d = fbm(x * 0.012 + sd, y * 0.07, sd) - thr - e * e * 0.25;
        d += (fbm(x * 0.05, y * 0.25, sd + 9) - 0.5) * 0.22;
        if (d > best) best = d;
      }
      return best;
    };
  }
  // une masse (rocher, colline) : inside(x, y) dit si le pixel en fait partie ; col(x, y, rim) donne sa couleur
  // (rim = le pixel est au bord, du côté de la lumière : dx, dy)
  function paintMass(L, x0, x1, y0, y1, inside, col, ldx = -1, ldy = -1) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (!inside(x, y)) continue;
      const rim = !inside(x + ldx, y + ldy) ? 2 : !inside(x + ldx * 2, y + ldy * 2) ? 1 : 0;
      L.set(x, y, col(x, y, rim));
    }
  }
  const curve = (pts, n = 30) => {   // une courbe lisse (Catmull-Rom) par des points
    const out = [];
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(pts.length - 1, k + 2)];
      for (let i = 0; i < n; i++) {
        const u = i / n, u2 = u * u, u3 = u2 * u;
        const cr = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
        out.push([cr(a[0], b[0], c[0], d[0]), cr(a[1], b[1], c[1], d[1])]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  // ================================================================ 2. la chaumière sur le sentier, au coucher du soleil
  function sceneCottage() {
    const HZ = 236, SUN = { x: 58, y: 233, r: 13 };
    const C = {
      sky: H6(['#272a64', '#3c387c', '#5d438d', '#864e96', '#b05a92', '#d66d88', '#f0857c', '#fca473', '#ffc677', '#ffe09a']),
      cloud: H6(['#ffd59a', '#ffb27f', '#ef8b7f', '#c96a8a', '#93588d', '#664a84']),
      sea: H6(['#f7b689', '#d98a8c', '#a86f92', '#77608e', '#544f82']),
      hazeHill: H6(['#d8838c', '#b46f8c', '#8f6189', '#6e5582']),
      grass: H6(['#ffd98a', '#f0b86a', '#c39a5a', '#8f8a52', '#64744a', '#4a5a44', '#36443e', '#29323a']),
      rock: H6(['#ffb98a', '#d98c78', '#a46e7c', '#73597c', '#4c4670']),
      wallLit: hex('#ffe0c4'), wallLit2: hex('#f6c2a6'), wallShade: hex('#b496ac'), wallShade2: hex('#9a80a0'),
      roof: H6(['#e0907e', '#7e6684', '#565378', '#3e3d60', '#2e2d4c']),
      win: hex('#ffcf73'), winHot: hex('#fff0bf'), frame: hex('#5a4458'), door: hex('#6a4048'),
      path: H6(['#ffd0a4', '#e3a88e', '#b98582', '#8f6c7c']),
      stone: H6(['#ffd2b0', '#c79c98', '#8f7790', '#62587a']),
      tree: H6(['#ffc77a', '#b49a58', '#6c7a4a', '#46573f', '#2f3d36', '#232c30']), trunk: hex('#4a3640'),
      smoke: hex('#d9b8c4'),
    };
    const sky = new Layer(-20, -20, 310, HZ + 24, 0.08);
    const sea = new Layer(-20, HZ, 200, 110, 0.2);
    const far = new Layer(90, 180, 220, 130, 0.3);
    const hill = new Layer(-24, 210, 318, 150, 0.55);
    const smoke = new Layer(150, 150, 120, 90, 0.55);
    const near = new Layer(-30, 300, 330, 200, 0.8);
    const flutter = new Layer(-30, 300, 330, 190, 0.85);
    const fgB = new Layer(-34, 340, 338, 160, 1.15);
    const birds = new Layer(-20, 40, 310, 200, 0.3);

    function drawSea(t) {
      sea.clear();
      for (let y = HZ; y < sea.y0 + sea.h; y++) {
        const dy = y - HZ + 1, s = 1 / (0.2 + dy * 0.05), ny = 20 * Math.log(dy + 2) - t * 0.8;
        const v = sm(dy / 70);
        const cw = 3 + dy * 0.45;
        for (let x = sea.x0; x < sea.x0 + sea.w; x++) {
          const nx = x * 0.13 * s + t * 0.03;
          const n = vnoise(nx, ny, 15) * 0.62 + vnoise(nx * 2.3 + 7, ny * 2.1, 16) * 0.38;
          const col = Math.exp(-(((x - SUN.x) / cw) ** 2));
          let c = grad(C.sea, v - (n - 0.5) * 0.15, x, y);
          c = mix(c, C.sky[C.sky.length - 1], band(col * 0.8 * (1 - v * 0.5), 3, x, y));
          if (n > 0.66) c = mix(c, hex('#ffd2a0'), 0.3 + col * 0.5);
          const g = vnoise(x * 0.9 * s + 3, ny * 3 + t * 1.6, 19);
          if (g > 0.88 - col * 0.3 && col > 0.1) c = hex('#fff2c8');
          sea.set(x, y, c);
        }
      }
    }
    const farTop = (x) => HZ + 1 - 32 * sm((x - 150) / 150) - (fbm(x * 0.03, 0, 21) - 0.5) * 10 * sm((x - 150) / 40);
    function paintFar() {
      paintMass(far, far.x0, far.x0 + far.w, far.y0, far.y0 + far.h, (x, y) => y >= farTop(x) && x > 156 + (vnoise(y * 0.2, 0, 22) - 0.5) * 4,
        (x, y, rim) => grad(C.hazeHill, clamp((y - farTop(x)) / 30 + 0.15 - rim * 0.12, 0, 1), x, y));
    }
    // la colline : le sentier monte vers la chaumière ; à gauche elle tombe dans la mer en falaise
    const hillTop = (x) => (x < 150 ? 300 - 36 * sm((x - 40) / 110) : x < 212 ? 264 : 264 - 22 * sm((x - 212) / 90)) + (fbm(x * 0.05, 5, 23) - 0.5) * 4;
    const CLIFFX = (y) => 36 + (vnoise(y * 0.3, 1, 24) - 0.5) * 3 + (y - 296) * 0.15;
    const pathA = curve([[181, 263], [174, 272], [156, 282], [140, 296], [132, 320], [138, 360]]);
    const pathB = curve([[138, 318], [128, 344], [112, 372], [118, 404], [146, 440], [160, 500]]);
    function pathAt(pts, x, y, wf) {
      let best = 1e9, wv = 0;
      for (const [px, py] of pts) { const d = Math.abs(px - x) + Math.abs(py - y) * 1.6; if (d < best) { best = d; wv = wf(py); } }
      return best < wv ? best / wv : -1;
    }
    function paintHill() {
      const inside = (x, y) => y >= hillTop(x) && x > CLIFFX(y);
      for (let y = hill.y0; y < hill.y0 + hill.h; y++) for (let x = hill.x0; x < hill.x0 + hill.w; x++) {
        if (!inside(x, y)) continue;
        const top = hillTop(x), d = y - top;
        let c;
        if (x < CLIFFX(y) + 5 && y > 296) {
          // la petite falaise au bord de la mer, éclairée de face par le soleil couchant
          c = grad(C.rock, clamp(0.1 + (x - CLIFFX(y)) * 0.12 + vnoise(x * 0.3, y * 0.1, 25) * 0.3, 0, 1), x, y, 2);
        } else {
          const slope = hillTop(x + 2) - hillTop(x - 2);          // > 0 : la pente descend vers la droite, tournée vers le soleil (à gauche)
          const n = fbm(x * 0.08, y * 0.12, 26);
          let v = 0.22 + d * 0.007 - slope * 0.09 + (n - 0.5) * 0.4 + blade(x, y, 7) * 0.22 - (d < 1.2 ? 0.25 : 0);
          c = grad(C.grass, clamp(v, 0, 1), x, y);
          const pa = pathAt(pathA, x, y, (py) => 1.2 + (py - 262) * 0.06);
          if (pa >= 0) c = grad(C.path, clamp(pa * 0.6 + 0.15 + (n - 0.5) * 0.3, 0, 1), x, y);
        }
        hill.set(x, y, c);
      }
      // le muret de pierres sèches qui suit la colline
      const wall = curve([[150, 271], [118, 283], [86, 293], [56, 302]], 40);
      for (const [wx, wy] of wall) {
        const x = Math.round(wx), y = Math.round(wy);
        if (pathAt(pathA, x, y, () => 4) >= 0) continue;
        const k = hash(x >> 1, 0, 27);
        hill.set(x, y - 1, C.stone[k > 0.5 ? 0 : 1]); hill.set(x, y, C.stone[2]); hill.set(x, y + 1, C.stone[3]);
        if (k > 0.75) hill.set(x, y - 2, C.stone[1]);
      }
      // la chaumière : mur pignon éclairé par le soleil, façade à l'ombre, toit d'ardoise, cheminée
      for (let y = 236; y < 264; y++) for (let x = 154; x < 200; x++) {
        let c = null;
        const roofL = 161 + (y - 236) * 0.5, roofR = 194 + (y - 236) * 0.5;
        if (y < 246 && x >= roofL - 0.5 && x <= roofR) {
          const edge = x < roofL + 1.5, ridge = y < 237.5;
          c = edge ? C.roof[0] : ridge ? C.roof[1] : grad(C.roof, clamp(0.4 + (y - 236) * 0.05 + (hash(x, y >> 1, 28) - 0.5) * 0.15, 0, 1), x, y, 2);
          if (y === 245) c = C.roof[4];
        } else if (y >= 246 && x >= 166 && x < 197) {
          c = band(vnoise(x * 0.4, y * 0.3, 29), 2, x, y) > 0.5 ? C.wallShade : C.wallShade2;
          if (y === 246 || y === 247) c = C.wallShade2;
        } else if (x >= 156 && x < 166 && y >= 236 + Math.abs(x - 161) * 2 && y >= 238) {
          c = band(vnoise(x * 0.5, y * 0.3, 30), 2, x, y) > 0.5 ? C.wallLit : C.wallLit2;
        }
        if (c) hill.set(x, y, c);
      }
      for (const [wx, wy] of [[171, 250], [186, 250]]) {
        for (let y = wy - 1; y < wy + 5; y++) for (let x = wx - 1; x < wx + 5; x++) hill.set(x, y, C.frame);
        for (let y = wy; y < wy + 4; y++) for (let x = wx; x < wx + 4; x++) hill.set(x, y, (x + y) % 5 === 0 ? C.winHot : C.win);
        hill.set(wx + 1, wy, C.winHot); hill.set(wx + 2, wy + 1, C.winHot);
        for (let x = wx; x < wx + 4; x++) { hill.set(x, wy + 2, C.frame); }
        for (let y = wy; y < wy + 4; y++) hill.set(wx + 2, y, C.frame);
      }
      for (let y = 253; y < 264; y++) for (let x = 178; x < 183; x++) hill.set(x, y, x === 178 || y === 253 ? C.frame : C.door);
      hill.set(181, 258, C.win);
      hill.set(160, 241, C.winHot); hill.set(161, 241, C.winHot); hill.set(160, 242, C.win); hill.set(161, 242, C.win);   // la lucarne du pignon, qui renvoie le soleil
      for (let y = 228; y < 238; y++) for (let x = 188; x < 193; x++) hill.set(x, y, x === 188 ? C.stone[0] : y === 228 ? C.stone[1] : C.stone[2]);
      // la lumière des fenêtres sur l'herbe devant la maison
      for (let y = 264; y < 272; y++) for (let x = 166; x < 197; x++) {
        const k = Math.exp(-((x - 180) ** 2) / 120 - (y - 264) / 4);
        if (band(k * 0.6, 3, x, y) > 0 && hill.has(x, y)) hill.set(x, y, mix(hill.get(x, y), C.win, 0.35));
      }
      // l'arbre courbé par le vent, à droite de la maison
      const trunk = curve([[214, 266], [216, 255], [221, 246], [228, 238]], 20);
      for (const [tx, ty] of trunk) { hill.set(tx, ty, C.trunk); hill.set(tx + 1, ty, C.trunk); }
      const canopy = (x, y) => {
        const dx = (x - 232) / 20, dy = (y - 233) / 9;
        return dx * dx + dy * dy + (fbm(x * 0.15, y * 0.2, 31) - 0.5) * 1.3 - Math.max(0, dx) * 0.2 < 1;
      };
      paintMass(hill, 205, 260, 215, 250, canopy, (x, y, rim) => {
        const n = fbm(x * 0.2, y * 0.25, 32);
        const v = clamp(0.55 + (y - 226) * 0.03 + (n - 0.5) * 0.5 - rim * 0.25, 0, 1);
        return grad(C.tree, v, x, y);
      });
    }
    let smokeP = null;
    function drawSmoke(t) {
      smoke.clear();
      for (let i = 0; i < 26; i++) {
        const age = ((t * 0.12 + i / 26) % 1), life = age;
        const x = 190 + life * 34 + Math.sin(life * 6 + i) * 2 + life * life * 20, y = 226 - life * 60;
        const r = 1.2 + life * 5;
        const a = 0.9 * (1 - life) * sm(life * 8);
        for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
          const d = Math.hypot(xx - x, yy - y) / r;
          if (d > 1) continue;
          if (bay(xx, yy) < a * (1 - d * d)) smoke.blend(xx, yy, mix(C.smoke, hex('#ffd0b0'), xx < x ? 0.5 : 0), 0.75);
        }
      }
    }
    const nearTop = (x) => 322 + (fbm(x * 0.03, 7, 33) - 0.5) * 12 + (x - 135) * (x - 135) * 0.0005;
    function paintNear() {
      const r = rng(34);
      for (let y = near.y0; y < near.y0 + near.h; y++) for (let x = near.x0; x < near.x0 + near.w; x++) {
        const top = nearTop(x), d = y - top;
        if (d < 0) continue;
        const n = fbm(x * 0.06, y * 0.09, 35);
        let c = grad(C.grass, clamp(0.24 + d * 0.0045 + (n - 0.5) * 0.45 + blade(x, y, 8) * 0.25 - (d < 1.2 ? 0.25 : 0) + (x > 180 ? (x - 180) * 0.002 : 0), 0, 1), x, y);
        const pb = pathAt(pathB, x, y, (py) => 2 + (py - 318) * 0.075);
        if (pb >= 0) c = grad(C.path, clamp(pb * 0.55 + 0.1 + (n - 0.5) * 0.35 + (y - 320) * 0.002, 0, 1), x, y);
        near.set(x, y, c);
      }
      // des fleurs sauvages (plus grosses de près), des touffes de bruyère
      const FL = H6(['#ffd6e0', '#fff4e4', '#ffd76a', '#f29ac0', '#b9a0ff', '#ff9a7a']);
      for (let i = 0; i < 1300; i++) {
        const x = near.x0 + r() * near.w, y = near.y0 + 20 + Math.pow(r(), 0.7) * (near.h - 20);
        if (y < nearTop(x) + 2 || pathAt(pathB, x, y, (py) => 3 + (py - 318) * 0.08) >= 0) continue;
        const c = FL[Math.floor(r() * FL.length)], big = y > 400 && r() < 0.5;
        near.set(x, y, c); if (big) { near.set(x + 1, y, c); near.set(x, y - 1, mix(c, hex('#ffffff'), 0.3)); }
        near.set(x, y + 1, C.grass[5]);
      }
    }
    const blades = [
      ...makeBlades(41, 260, -34, 70, (x) => 452 + (x + 34) * 0.15, 4, 30, { p: 0.14, cols: H6(['#ffd6e0', '#fff4e4', '#ffd76a']) }),
      ...makeBlades(42, 260, 200, 304, (x) => 470 - (x - 200) * 0.25, 4, 34, { p: 0.14, cols: H6(['#f29ac0', '#fff4e4', '#ffd76a']) }),
    ].sort((a, b) => a.y - b.y);
    const bladeCol = { tip: hex('#ffcf86'), mid: hex('#5a6a48'), dark: hex('#36443e') };
    const BF = [[60, 380, 0], [190, 410, 2.1], [100, 440, 4.4]];
    function drawFlutter(t) {
      flutter.clear();
      for (const [x0, y0, ph] of BF) {
        const x = x0 + Math.sin(t * 0.37 + ph) * 26 + Math.sin(t * 1.3 + ph * 2) * 5, y = y0 + Math.sin(t * 0.53 + ph) * 12 + Math.sin(t * 2.1 + ph) * 3;
        const up = Math.sin(t * 14 + ph * 5) > 0;
        const c = ph > 2 && ph < 3 ? hex('#ffe58a') : hex('#fff6ea');
        flutter.set(x, y, hex('#3a2e3a'));
        if (up) { flutter.set(x - 1, y - 1, c); flutter.set(x + 1, y - 1, c); }
        else { flutter.set(x - 1, y, c); flutter.set(x + 1, y, c); flutter.set(x - 2, y, c); flutter.set(x + 2, y, c); }
      }
      // Pixel, assis au bord du sentier, regarde le soleil se coucher (à gauche)
      drawDog(flutter, 92, 358, t, (alb, i, j) => {
        const rim = i < 8 || (DOG.rows[j][Math.max(0, 15 - i - 1)] === '.');
        return mix(mul(alb, 0.62), [alb[0] * 1.25 + 0.15, alb[1] * 0.95 + 0.05, alb[2] * 0.75], rim ? 0.75 : 0.2);
      }, true);
    }
    const GULLS = [[150, 120, -0.3, 0.3], [162, 128, -0.3, 1.1], [141, 131, -0.3, 2.2], [175, 112, -0.3, 3.0]];
    function drawBirds(t) {
      birds.clear();
      for (const [x, y, v, ph] of GULLS) drawGull(birds, x + v * 7 * t, y + Math.sin(t * 0.6 + ph) * 2, t, ph, hex('#3e2f5e'), 2);
    }
    let ready = false;
    function init() {
      if (ready) return; ready = true;
      paintSkyG(sky, { HZ, stops: C.sky, glow: { x: SUN.x, y: SUN.y, rx: 110, ry: 80, k: 0.25 }, ring: 3.6,
        cloud: stratus([[58, 14, 0.5, 43], [96, 20, 0.46, 44], [142, 16, 0.45, 45], [188, 8, 0.48, 46]]), cpal: C.cloud });
      for (let y = SUN.y - SUN.r; y < HZ; y++) for (let x = SUN.x - SUN.r; x <= SUN.x + SUN.r; x++) {
        const r = Math.hypot(x - SUN.x, y - SUN.y);
        if (r < SUN.r) sky.set(x, y, r < SUN.r - 2 ? hex('#fff6d6') : hex('#ffe2a0'));
      }
      sky.finish(); paintFar(); far.finish(); paintHill(); hill.finish(); paintNear(); near.finish();
    }
    return {
      name: 'cottage', init,
      cam: (tau) => [lerp(-12, 12, tau / (SLOT + FADE)), lerp(8, -2, tau / (SLOT + FADE))],
      frame(tau) {
        drawSea(tau); sea.finish(); drawBirds(tau); birds.finish(); drawSmoke(tau); smoke.finish(); drawFlutter(tau); flutter.finish();
        fgB.clear(); drawBlades(fgB, blades, tau, bladeCol); fgB.finish();
        return [sky, sea, far, birds, hill, smoke, near, flutter, fgB];
      },
    };
  }

  // ================================================================ 3. la crique, juste après le coucher du soleil
  function sceneCove() {
    const HZ = 222, GLOW = { x: 168, y: 232 }, MOON = { x: 72, y: 92, r: 7 };
    const C = {
      sky: H6(['#1d2452', '#283066', '#383b7a', '#524789', '#735493', '#9a6198', '#c27097', '#e28893', '#f3a596', '#f8c3a2']),
      cloud: H6(['#ffc9a8', '#f4a49c', '#d98197', '#a96a94', '#7a5a8c', '#564d80']),
      sea: H6(['#efb2a0', '#c9909f', '#9b7b9f', '#6f6898', '#4e568a', '#3a477a']),
      rock: H6(['#e6929a', '#9a6286', '#5f4878', '#433a68', '#302c55', '#231f44']),
      sandWet: H6(['#e7aaa6', '#bf8fa4', '#91789c', '#6d6690']),
      sand: H6(['#d6a7a2', '#b88e98', '#9a7a90', '#7c6886', '#5c5276']),
      foam: hex('#fff1ec'), foam2: hex('#e9cddd'), water: hex('#b38fb2'),
      star: hex('#fff6e8'), moon: hex('#fff1d0'),
      weed: H6(['#7a7a5a', '#55583f', '#3c4034']), grass: H6(['#e6b29c', '#9c8a74', '#6a6658', '#474a44', '#33373a']),
    };
    const sky = new Layer(-20, -20, 310, HZ + 24, 0.08);
    const stars = new Layer(-20, -20, 310, 200, 0.08);
    const sea = new Layer(-20, HZ, 310, 140, 0.2);
    const arch = new Layer(110, 150, 190, 130, 0.38);
    const archFoam = new Layer(110, 250, 190, 30, 0.38);
    const head = new Layer(-40, 120, 150, 260, 0.6);
    const beach = new Layer(-30, 300, 330, 200, 0.8);
    const surf = new Layer(-30, 290, 330, 200, 0.8);
    const fg = new Layer(-40, 380, 350, 120, 1.2);
    const fgB = new Layer(-40, 360, 350, 140, 1.2);

    const r0 = rng(61), STARS = [];
    for (let i = 0; i < 90; i++) { const y = Math.pow(r0(), 1.6) * 150 - 10; STARS.push({ x: r0() * 300 - 20, y, b: 0.3 + 0.7 * r0() * (1 - y / 160), ph: r0() * TAU, f: 0.5 + r0() * 1.5 }); }
    function drawStars(t) {
      stars.clear();
      for (const s of STARS) {
        const tw = 0.65 + 0.35 * Math.sin(t * s.f + s.ph);
        const a = s.b * tw;
        if (a > 0.25) stars.blend(s.x, s.y, C.star, Math.min(1, a));
      }
      // la lune, un fin croissant (pas de scintillement)
      for (let y = MOON.y - 12; y <= MOON.y + 12; y++) for (let x = MOON.x - 12; x <= MOON.x + 12; x++) {
        const d = Math.hypot(x - MOON.x, y - MOON.y), d2 = Math.hypot(x - MOON.x - 3, y - MOON.y + 2);
        if (d < MOON.r && d2 > MOON.r - 0.5) stars.set(x, y, d2 < MOON.r + 1 ? hex('#ffe0b0') : C.moon);
        else if (d < 12 && bay(x, y) < (1 - d / 12) * 0.35 && !(d < MOON.r)) stars.blend(x, y, hex('#c9a6c8'), 0.25);
      }
    }
    function drawSea(t) {
      sea.clear();
      for (let y = HZ; y < sea.y0 + sea.h; y++) {
        const dy = y - HZ + 1, s = 1 / (0.2 + dy * 0.05), ny = 20 * Math.log(dy + 2) - t * 0.7;
        const v = sm(dy / 110);
        const cw = 20 + dy * 0.8;
        for (let x = sea.x0; x < sea.x0 + sea.w; x++) {
          const nx = x * 0.13 * s + t * 0.02;
          const n = vnoise(nx, ny, 62) * 0.62 + vnoise(nx * 2.3 + 7, ny * 2.1, 63) * 0.38;
          const col = Math.exp(-(((x - GLOW.x) / cw) ** 2));
          let c = grad(C.sea, v - (n - 0.5) * 0.14 - col * 0.15, x, y);
          if (n > 0.66) c = mix(c, hex('#f8c0a8'), (0.25 + col * 0.35) * (1 - v * 0.5));
          else if (n < 0.3) c = mix(c, C.sea[5], 0.3);
          sea.set(x, y, c);
        }
      }
    }
    // l'arche de pierre et l'aiguille, dans la mer, à droite
    const archIn = (x, y) => {
      const top = 172 + Math.abs(x - 222) * 0.12 + (fbm(x * 0.08, 1, 64) - 0.5) * 10 + Math.max(0, (x - 250)) * 1.6 + Math.max(0, 196 - x) * 1.5;
      if (y < top || x < 186 || x > 268) {
        // l'aiguille
        const sx = 160 + (y - 200) * 0.05, w = 5 + (y - 200) * 0.06 + (vnoise(y * 0.2, 2, 65) - 0.5) * 2;
        return y > 202 + (vnoise(x * 0.5, 0, 66) * 3) && Math.abs(x - sx) < w && y < 262;
      }
      const hx = (x - 224) / 15, hy = (y - 246) / 24;
      if (hx * hx + hy * hy < 1 && y > 228) return false;           // le trou de l'arche
      return y < 262;
    };
    function paintArch() {
      paintMass(arch, arch.x0, arch.x0 + arch.w, arch.y0, arch.y0 + arch.h, archIn, (x, y, rim) => {
        const n = fbm(x * 0.1, y * 0.25, 67);
        const v = rim === 2 ? 0.05 : rim === 1 ? 0.3 : 0.55 + (n - 0.5) * 0.4 + (y - 200) * 0.004;
        return grad(C.rock, clamp(v, 0, 1), x, y, 2);
      }, 0, -1);
    }
    function drawArchFoam(t) {
      archFoam.clear();
      for (let x = arch.x0; x < arch.x0 + arch.w; x++) {
        if (!archIn(x, 261)) continue;
        const n = vnoise(x * 0.4 + t * 0.5, t * 0.6, 68);
        if (n > 0.45) archFoam.set(x, 262, n > 0.62 ? C.foam : C.foam2);
        if (n > 0.7) archFoam.set(x, 263, C.foam2);
      }
    }
    // le cap de gauche, sombre, avec un liseré de lumière rose et des touffes d'herbe
    const headR = (y) => 40 + (y - 150) * 0.32 + (fbm(y * 0.04, 3, 69) - 0.5) * 22 + (vnoise(y * 0.4, 4, 70) - 0.5) * 3;
    const headTop = (x) => 150 + (x + 40) * 0.25 + (fbm(x * 0.06, 5, 71) - 0.5) * 8;
    const headIn = (x, y) => y > headTop(x) && x < headR(y) && y < 380;
    function paintHead() {
      paintMass(head, head.x0, head.x0 + head.w, head.y0, head.y0 + head.h, headIn, (x, y, rim) => {
        if (y - headTop(x) < 2.5 + vnoise(x * 0.4, 0, 72) * 2) return grad(C.grass, clamp(0.4 + (y - headTop(x)) * 0.15 - (rim ? 0.4 : 0), 0, 1), x, y);
        const ef = headR(y) - x;
        const hf = (xx) => fbm(xx * 0.08, y * 0.015, 73);
        const v = clamp(0.62 - (hf(x + 1) - hf(x - 1)) * 6 + (ef < 2.5 ? -0.45 : ef < 5 ? -0.2 : 0) + (vnoise(x * 0.05, y * 0.5, 74) - 0.5) * 0.18, 0, 1);
        return grad(C.rock, v, x, y, 2);
      }, 1, -1);
    }
    // la plage : sable mouillé qui reflète le ciel, puis sable sec avec des rides
    const SHORE = 318;
    function paintBeach() {
      for (let y = beach.y0; y < beach.y0 + beach.h; y++) for (let x = beach.x0; x < beach.x0 + beach.w; x++) {
        if (y < SHORE + (vnoise(x * 0.04, 0, 88) - 0.5) * 5) continue;
        const d = y - SHORE;
        const dryLine = 392 + (fbm(x * 0.03, 0, 75) - 0.5) * 18;
        let c;
        if (y < dryLine) {
          const refl = Math.exp(-(((x - GLOW.x) / (40 + d)) ** 2));
          c = grad(C.sandWet, clamp(d / 90 - refl * 0.35 + (vnoise(x * 0.08, y * 0.4, 76) - 0.5) * 0.2, 0, 1), x, y);
        } else {
          const rip = Math.sin(y * 0.9 + vnoise(x * 0.05, y * 0.05, 77) * 8) * 0.5 + 0.5;
          c = grad(C.sand, clamp(0.15 + (y - dryLine) * 0.006 + (rip > 0.8 ? -0.12 : 0) + (vnoise(x * 0.2, y * 0.2, 78) - 0.5) * 0.15, 0, 1), x, y);
        }
        beach.set(x, y, c);
      }
    }
    // les vagues : une déferlante au bord de l'eau, puis l'écume qui monte sur le sable et redescend (une vague toutes les 6,5 s)
    const PER = 6.5;
    function drawSurf(t) {
      surf.clear();
      for (const k of [0, 1]) {
        const p = ((t + k * PER * 0.5) / PER) % 1, cyc = Math.floor((t + k * PER * 0.5) / PER) * 2 + k;
        const reach = k === 0 ? 62 : 40;
        const run = p < 0.38 ? sm(p / 0.38) : 1 - sm((p - 0.38) / 0.62);
        const fade = p < 0.38 ? 1 : 1 - sm((p - 0.55) / 0.45);
        for (let x = surf.x0; x < surf.x0 + surf.w; x++) {
          const yf = SHORE + 4 + run * reach * (0.75 + 0.5 * vnoise(x * 0.035, cyc, 79)) + (vnoise(x * 0.15, cyc + 0.5, 80) - 0.5) * 4;
          for (let y = SHORE - 3; y < yf; y++) {
            const back = yf - y;
            const streak = vnoise(x * 0.07, y * 0.9 + cyc * 7, 81);
            if (back < 1.6 && fade > 0.3) surf.set(x, y, C.foam);
            else if (back < 2.6 && fade > 0.3 && bay(x, y) < 0.5) surf.set(x, y, C.foam2);
            else if (back < 9 && streak > 0.62 + back * 0.012 && fade > bay(x, y)) surf.set(x, y, streak > 0.72 ? C.foam : C.foam2);
            else if (fade > bay(x, y) * 1.2) surf.blend(x, y, C.water, 0.28);
          }
        }
      }
      // la vague qui se forme et déferle au bord de l'eau
      const pb = (t / PER) % 1, cyb = Math.floor(t / PER);
      const by = SHORE - 3 + sm(pb / 0.3) * 4;
      for (let x = surf.x0; x < surf.x0 + surf.w; x++) {
        const n = vnoise(x * 0.12 - pb * 2, cyb, 82);
        const on = pb < 0.35 ? n > 0.65 - pb * 1.2 : n > 0.35 + (pb - 0.35) * 0.8;
        if (on) { surf.set(x, by, C.foam); if (n > 0.6) surf.set(x, by + 1, C.foam2); }
      }
    }
    // le premier plan : des rochers avec des algues à gauche, des oyats (herbes des dunes) à droite
    const ROCKS = [[-10, 470, 30, 22], [26, 478, 18, 12], [250, 486, 26, 14]];
    function paintFg() {
      for (const [cx, cy, rw, rh] of ROCKS) {
        paintMass(fg, cx - rw - 2, cx + rw + 2, cy - rh - 2, cy + 20, (x, y) => {
          const u = (x - cx) / rw, v = (cy - y) / rh;
          return v < 1 - u * u * 0.85 + (vnoise(x * 0.2, y * 0.2, 83) - 0.5) * 0.35 && y < cy + 20;
        }, (x, y, rim) => {
          if (y > cy - 4 && hash(x, y >> 1, 84) > 0.4) return grad(C.weed, hash(x, y, 85), x, y);
          return grad(C.rock, clamp(rim === 2 ? 0.08 : rim === 1 ? 0.35 : 0.6 + (vnoise(x * 0.15, y * 0.15, 86) - 0.5) * 0.4, 0, 1), x, y, 2);
        }, 1, -1);
      }
    }
    const blades = makeBlades(87, 150, 200, 310, (x) => 476 - (x - 200) * 0.18, 6, 34, { p: 0, cols: [] });
    const bladeCol = { tip: hex('#e7b39c'), mid: hex('#6a6658'), dark: hex('#3c3e40') };
    let ready = false;
    function init() {
      if (ready) return; ready = true;
      paintSkyG(sky, { HZ, stops: C.sky, glow: { x: GLOW.x, y: GLOW.y, rx: 130, ry: 60, k: 0.22 }, pow: 1.05,
        cloud: stratus([[118, 10, 0.5, 91], [176, 9, 0.47, 92], [205, 5, 0.47, 93]]), cpal: C.cloud });
      sky.finish(); paintArch(); arch.finish(); paintHead(); head.finish(); paintBeach(); beach.finish(); paintFg(); fg.finish();
    }
    return {
      name: 'cove', init,
      cam: (tau) => [lerp(6, -6, tau / (SLOT + FADE)), lerp(12, -10, tau / (SLOT + FADE))],
      frame(tau) {
        drawStars(tau); stars.finish(); drawSea(tau); sea.finish(); drawArchFoam(tau); archFoam.finish(); drawSurf(tau); surf.finish();
        fgB.clear(); drawBlades(fgB, blades, tau, bladeCol); fgB.finish();
        return [sky, stars, sea, arch, archFoam, head, beach, surf, fg, fgB];
      },
    };
  }

  // ================================================================ 4. le phare, à la nuit tombante
  function sceneLighthouse() {
    const HZ = 262, MOON = { x: 58, y: 70, r: 7 }, LH = { x: 204, base: 240, h: 70 };
    const LAMP = { x: LH.x, y: LH.base - LH.h - 5 };
    const C = {
      sky: H6(['#0a1030', '#0f173d', '#16214b', '#1e2b59', '#283664', '#34406e', '#454c78', '#5a5880', '#736586']),
      sea: H6(['#545a80', '#3c4672', '#2c3862', '#212c52', '#1a2446', '#141c3a']),
      land: H6(['#5a6a8c', '#3e4c72', '#2c385c', '#212a4a', '#181f3a']),
      grass: H6(['#9fb0c8', '#6a7a98', '#45547a', '#323e60', '#232c4a', '#1a2038']),
      white: hex('#c9d2e8'), whiteSh: hex('#8f9ac0'), red: hex('#9a4a5e'), redSh: hex('#6a3450'),
      metal: hex('#2a2f48'), lamp: hex('#fff6d8'), warm: hex('#ffd890'), win: hex('#ffc870'),
      star: hex('#fff8ec'), moon: hex('#fff4dc'),
    };
    const sky = new Layer(-20, -20, 310, HZ + 24, 0.06);
    const stars = new Layer(-20, -20, 310, HZ, 0.06);
    const sea = new Layer(-20, HZ, 310, 240, 0.18);
    const land = new Layer(90, 150, 220, 200, 0.42);
    const beam = new Layer(-20, 120, 330, 220, 0.42, 'add');
    const fg = new Layer(-30, 330, 330, 170, 1.0);
    const fgB = new Layer(-30, 320, 330, 180, 1.0);

    const r0 = rng(101), STARS = [];
    for (let i = 0; i < 260; i++) { const y = Math.pow(r0(), 1.3) * 230 - 18; STARS.push({ x: r0() * 300 - 20, y, b: (0.25 + 0.75 * r0() * r0()) * (1 - y / 260), ph: r0() * TAU, f: 0.6 + r0() * 2, blue: r0() < 0.3 }); }
    function paintSky() {
      paintSkyG(sky, { HZ, stops: C.sky, glow: { x: 230, y: HZ + 10, rx: 120, ry: 50, k: 0.12 }, pow: 1.0,
        cloud: stratus([[150, 8, 0.52, 102], [212, 6, 0.5, 103]]), cpal: H6(['#7d7aa0', '#5e6290', '#454c7c', '#343c68']) });
      // un voile de Voie lactée en diagonale
      for (let y = sky.y0; y < HZ - 20; y++) for (let x = sky.x0; x < sky.x0 + sky.w; x++) {
        const d = Math.abs((x - 40) * 0.6 - (y - 10) * 0.8 + 30) / 34;
        const m = Math.exp(-d * d) * fbm(x * 0.04, y * 0.04, 104) * (1 - y / HZ);
        const q = band(m * 0.55, 4, x, y);
        if (q > 0) { const c = sky.get(x, y); sky.set(x, y, mix(c, hex('#8a8cc0'), q * 0.5)); }
      }
    }
    function drawStars(t) {
      stars.clear();
      for (const s of STARS) {
        const a = s.b * (0.6 + 0.4 * Math.sin(t * s.f + s.ph));
        if (a > 0.18) stars.blend(s.x, s.y, s.blue ? hex('#c8d6ff') : C.star, Math.min(1, a * 1.2));
        if (s.b > 0.8 && a > 0.75) { stars.blend(s.x + 1, s.y, C.star, 0.35); stars.blend(s.x - 1, s.y, C.star, 0.35); stars.blend(s.x, s.y - 1, C.star, 0.35); stars.blend(s.x, s.y + 1, C.star, 0.35); }
      }
      for (let y = MOON.y - 16; y <= MOON.y + 16; y++) for (let x = MOON.x - 16; x <= MOON.x + 16; x++) {
        const d = Math.hypot(x - MOON.x, y - MOON.y), d2 = Math.hypot(x - MOON.x - 3.2, y - MOON.y + 2.2);
        if (d < MOON.r && d2 > MOON.r - 0.5) stars.set(x, y, C.moon);
        else if (d >= MOON.r && d < 16 && bay(x, y) < (1 - d / 16) * 0.5) stars.blend(x, y, hex('#7c80b0'), 0.3);
      }
    }
    // l'angle du faisceau : un tour toutes les 8 s
    const ang = (t) => (t / 8) * TAU + 0.6;
    function drawSea(t) {
      sea.clear();
      const a = ang(t), toward = Math.cos(a);
      for (let y = HZ; y < sea.y0 + sea.h; y++) {
        const dy = y - HZ + 1, s = 1 / (0.2 + dy * 0.05), ny = 20 * Math.log(dy + 2) - t * 0.6;
        const v = sm(dy / 140);
        const cw = 2 + dy * 0.22;
        for (let x = sea.x0; x < sea.x0 + sea.w; x++) {
          const nx = x * 0.13 * s + t * 0.02;
          const n = vnoise(nx, ny, 105) * 0.62 + vnoise(nx * 2.3 + 7, ny * 2.1, 106) * 0.38;
          const col = Math.exp(-(((x - MOON.x) / cw) ** 2));
          let c = grad(C.sea, v - (n - 0.5) * 0.14, x, y);
          if (n > 0.68) c = mix(c, hex('#6a7098'), 0.4);
          const g = vnoise(x * 0.9 * s + 3, ny * 3 + t * 1.4, 107);
          if (g > 0.86 - col * 0.25 && col > 0.15) c = mix(hex('#c9d0ec'), hex('#fff4dc'), col);
          // le reflet du phare quand le faisceau balaie vers nous
          const lc = Math.exp(-(((x - LAMP.x) / (3 + dy * 0.3)) ** 2)) * Math.max(0, toward) ** 3;
          if (lc > 0.05 && g > 0.78 - lc * 0.3 && dy < 70) c = mix(c, C.warm, Math.min(1, lc * 1.5));
          sea.set(x, y, c);
        }
      }
    }
    // le cap du phare, à droite, et la maison du gardien
    const landTop = (x) => 240 + (fbm(x * 0.05, 1, 108) - 0.5) * 6 + Math.max(0, 160 - x) * 0.4 - Math.max(0, x - 240) * 0.15;
    const landL = (y) => 142 + (y - 240) * 0.25 + (fbm(y * 0.08, 2, 109) - 0.5) * 10;
    function paintLand() {
      paintMass(land, land.x0, land.x0 + land.w, land.y0, land.y0 + land.h, (x, y) => y >= landTop(x) && x > landL(y) && y < 290 + (x - 140) * 0.1,
        (x, y, rim) => {
          const d = y - landTop(x);
          if (d < 3 + vnoise(x * 0.3, 0, 110) * 2) return grad(C.grass, clamp(0.35 + d * 0.1 - (rim ? 0.25 : 0), 0, 1), x, y);
          const ef = x - landL(y);
          const hf = (xx) => fbm(xx * 0.09, y * 0.02, 111);
          return grad(C.land, clamp(0.55 + (hf(x + 1) - hf(x - 1)) * 6 - (ef < 3 ? 0.35 : 0) + (y > 280 ? (y - 280) * 0.03 : 0), 0, 1), x, y, 2);
        }, -1, -1);
      // le pied du cap dans l'eau : roche mouillée, son reflet sombre et une frange d'écume
      for (let x = land.x0; x < land.x0 + land.w; x++) {
        let yb = -1;
        for (let y = land.y0 + land.h - 1; y > land.y0; y--) if (land.has(x, y)) { yb = y; break; }
        if (yb < 0 || x < landL(yb) + 1) continue;
        for (let k = 1; k < 16; k++) {
          const y = yb + k;
          if (bay(x, y) < 0.85 - k * 0.05) land.set(x, y, mix(hex('#1a2244'), hex('#24305a'), k / 16));
        }
        land.set(x, yb, hex('#1c2440'));
        if (hash(x, 0, 117) > 0.35) land.set(x, yb + 1, hash(x, 1, 118) > 0.5 ? hex('#aab4d8') : hex('#6c7aa8'));
      }
      // la tour : blanche à bandes rouges, un peu plus étroite en haut, éclairée par la lune (à gauche)
      const b = LH.base, top = b - LH.h;
      for (let y = top; y < b + 2; y++) {
        const u = (b - y) / LH.h, hw = 5.5 - u * 1.8;
        for (let x = Math.floor(LH.x - hw); x <= LH.x + hw; x++) {
          const fx = (x - (LH.x - hw)) / (2 * hw);
          const stripe = (u > 0.3 && u < 0.45) || (u > 0.68 && u < 0.82);
          const lit = fx < 0.42 ? 1 : fx < 0.7 ? 0.5 : 0;
          let c = stripe ? (lit > 0.5 ? C.red : C.redSh) : (lit === 1 ? C.white : lit > 0 ? mix(C.white, C.whiteSh, band(0.5, 2, x, y)) : C.whiteSh);
          if (lit === 0 && !stripe) c = mix(C.whiteSh, hex('#5a6290'), 0.35);
          land.set(x, y, c);
        }
      }
      for (const yy of [b - 20, b - 40]) land.set(LH.x - 1, yy, hex('#ffcf80'));   // de petites fenêtres
      // la galerie, la lanterne, le dôme
      for (let x = LH.x - 6; x <= LH.x + 6; x++) { land.set(x, top, C.metal); land.set(x, top - 1, hex('#3a4060')); }
      for (let x = LH.x - 5; x <= LH.x + 5; x += 2) land.set(x, top - 2, C.metal);
      for (let y = top - 8; y < top - 1; y++) for (let x = LH.x - 3; x <= LH.x + 3; x++) land.set(x, y, Math.abs(x - LH.x) === 3 ? C.metal : C.lamp);
      for (let y = top - 11; y < top - 8; y++) for (let x = LH.x - 3 + (top - 8 - y); x <= LH.x + 3 - (top - 8 - y); x++) land.set(x, y, y === top - 11 ? hex('#4a5070') : C.redSh);
      land.set(LH.x, top - 12, C.metal);
      // la maison du gardien
      for (let y = 226; y < 241; y++) for (let x = 216; x < 246; x++) {
        let c = null;
        if (y < 232) { if (x >= 216 + (232 - y) && x < 246 - (232 - y) * 0.6) c = y === 226 ? hex('#5a6088') : hex('#3a3f66'); }
        else c = x < 226 ? C.white : C.whiteSh;
        if (c) land.set(x, y, c);
      }
      for (const wx of [221, 231, 239]) for (let y = 234; y < 238; y++) for (let x = wx; x < wx + 3; x++) land.set(x, y, (y === 234 && x === wx) ? hex('#fff0c0') : C.win);
      for (let y = 241; y < 246; y++) for (let x = 214; x < 250; x++) {
        const k = Math.exp(-((x - 233) ** 2) / 90 - (y - 241) / 3);
        if (band(k * 0.5, 3, x, y) > 0 && land.has(x, y)) land.set(x, y, mix(land.get(x, y), C.win, 0.3));
      }
    }
    // le faisceau : deux pinceaux de lumière opposés qui tournent ; vus de côté, ils s'allongent et raccourcissent,
    // et quand l'un pointe vers nous, la lanterne s'illumine
    function drawBeam(t) {
      beam.clear();
      const a = ang(t);
      for (const side of [0, Math.PI]) {
        const aa = a + side, lat = Math.sin(aa), toward = Math.cos(aa);
        const len = Math.abs(lat) * 260 + 6, dir = Math.sign(lat) || 1;
        const k = 0.5 + 0.5 * Math.max(0, toward);
        for (let d = 3; d < len; d++) {
          const x = LAMP.x + dir * d, half = 2 + d * 0.1;
          const fall = Math.pow(1 - d / len, 1.3) * k;
          for (let yy = -Math.ceil(half); yy <= Math.ceil(half); yy++) {
            const e = 1 - Math.abs(yy) / (half + 0.5);
            const q = band(fall * e, 6, x, LAMP.y + yy);
            if (q > 0) beam.add(x, LAMP.y + yy, hex('#ffe4b0'), q * 0.55);
          }
        }
      }
      // la lanterne qui éclate quand le faisceau nous regarde
      const flash = Math.max(Math.cos(a), Math.cos(a + Math.PI)) ** 8;
      for (let y = LAMP.y - 14; y <= LAMP.y + 14; y++) for (let x = LAMP.x - 14; x <= LAMP.x + 14; x++) {
        const d = Math.hypot(x - LAMP.x, y - LAMP.y);
        const q = band(Math.exp(-d / 4.5) * (0.45 + flash * 1.1), 4, x, y);
        if (q > 0) beam.add(x, y, C.warm, q * 0.75);
      }
    }
    // le premier plan : le haut de la falaise où Pixel est assis, face au phare
    const fgTop = (x) => 404 - x * 0.12 + (fbm(x * 0.04, 3, 112) - 0.5) * 8 + Math.max(0, x - 150) * 0.5;
    function paintFg() {
      paintMass(fg, fg.x0, fg.x0 + fg.w, fg.y0, fg.y0 + fg.h, (x, y) => y >= fgTop(x), (x, y, rim) => {
        const d = y - fgTop(x);
        return grad(C.grass, clamp(0.3 + d * 0.01 + (vnoise(x * 0.15, y * 0.15, 113) - 0.5) * 0.35 + blade(x, y, 114) * 0.2 - (rim ? 0.3 : 0), 0, 1), x, y);
      }, -1, -1);
      const r = rng(115);
      for (let i = 0; i < 200; i++) {
        const x = fg.x0 + r() * fg.w, y = fgTop(x) + 4 + r() * 80;
        fg.set(x, y, r() < 0.5 ? hex('#c8cce8') : hex('#9aa4d0'));
      }
    }
    const blades = makeBlades(116, 420, -30, 300, fgTop, 2, 13, { p: 0.08, cols: H6(['#e8e8ff', '#c8c0f0']) }).filter((b) => b.x < 74 || b.x > 98 || b.h < 4);
    const bladeCol = { tip: hex('#a8b4d4'), mid: hex('#3a4668'), dark: hex('#262e4c') };
    const DOGP = { x: 78, y: Math.round(fgTop(86)) - 13 };
    function drawFgB(t) {
      fgB.clear();
      drawBlades(fgB, blades, t, bladeCol);
      drawDog(fgB, DOGP.x, DOGP.y, t, (alb, i, j) => {
        const rimL = DOG.rows[j][Math.max(0, i - 1)] === '.' || (j > 0 && DOG.rows[j - 1][i] === '.');
        const rimR = i === 15 || DOG.rows[j][i + 1] === '.';
        return rimR ? mix(alb, hex('#ffd890'), 0.35) : mix(tint3(alb, [0.55, 0.6, 0.9]), tint3(alb, [0.95, 1, 1.2]), rimL ? 0.75 : 0);
      });
    }
    const tint3 = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
    let ready = false;
    function init() {
      if (ready) return; ready = true;
      paintSky(); sky.finish(); paintLand(); land.finish(); paintFg(); fg.finish();
    }
    return {
      name: 'lighthouse', init,
      cam: (tau) => [lerp(8, -8, tau / (SLOT + FADE)), lerp(14, -8, tau / (SLOT + FADE))],
      frame(tau) {
        drawStars(tau); stars.finish(); drawSea(tau); sea.finish(); drawBeam(tau); beam.finish(); drawFgB(tau); fgB.finish();
        return [sky, stars, sea, land, beam, fg, fgB];
      },
    };
  }

  // ================================================================ montage
  const SCENES = [sceneCliffs(), sceneCottage(), sceneCove(), sceneLighthouse()];
  // seuil du fondu tramé, par pixel d'art : matrice de Bayer 8 × 8 + un bruit large (le fondu avance par nappes)
  const THR = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) THR[y * W + x] = 0.55 * bay8(x, y) + 0.45 * fbm(x * 0.025, y * 0.025, 99);
  let bufB = null;
  function renderScene(k, tau, out) {
    const s = SCENES[k % SCENES.length]; s.init();
    const cam = s.cam(tau), layers = s.frame(tau);
    for (const L of layers) blit(L, cam, out);
    for (let i = 3; i < out.length; i += 4) out[i] = 255;
  }
  function render(t, out) {
    t = ((t % DUR) + DUR) % DUR;
    const k = Math.floor(t / SLOT), tau = t - k * SLOT;
    renderScene(k, tau, out);
    if (tau < FADE) {
      // la scène précédente s'efface en pixels tramés
      if (!bufB) bufB = new Uint8ClampedArray(OW * OH * 4);
      renderScene((k + NS - 1) % NS, tau + SLOT, bufB);
      const u = sm(tau / FADE) * 1.02;
      for (let Y = 0; Y < OH; Y++) {
        const row = (Y >> 2) * W;
        for (let X = 0; X < OW; X++) {
          if (THR[row + (X >> 2)] < u) continue;
          const o = (Y * OW + X) * 4;
          out[o] = bufB[o]; out[o + 1] = bufB[o + 1]; out[o + 2] = bufB[o + 2];
        }
      }
    }
    return out;
  }

  const api = { W, H, OW, OH, DUR, SLOT, FADE, render, renderScene };
  root.COAST = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
