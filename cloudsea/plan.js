// Le plan du clip « mer de nuages » : la caméra, le soleil, le vent, le pin, Pixel, les oiseaux, les poussières.
// 30 s en boucle : tout ce qui bouge est périodique sur 30 s, sauf les nuages, qui coulent ; la boucle des nuages
// se fait au montage (les 2 dernières secondes calculées, 30 → 32 s, sont fondues dans les 2 premières).
// Lu par la page (window.PLAN) et par le montage (require).
(function () {
  const DUR = 30, XF = 2; // durée de la boucle, durée du fondu de raccord
  const TAU = Math.PI * 2, D2R = Math.PI / 180;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const lerp = (a, b, u) => a + (b - a) * u;
  const per = (t, n, ph = 0) => Math.sin((TAU * n * t) / DUR + ph); // n tours par boucle

  const EYE = 3.45;
  const SUN = { az: 4.5, el: 1.1 };
  // la caméra flotte à peine (comme tenue à la main, très calme) : un tour par boucle
  function cam(t) {
    return {
      pos: [0.0002 * per(t, 1), EYE + 0.00008 * per(t, 2, 1.0), 0.00015 * per(t, 1, 2.0)],
      yaw: 0.0 + 0.2 * per(t, 1, 0.4), pitch: -2.0 + 0.15 * per(t, 1, 2.5), fov: 52,
    };
  }
  // les nuages : poussés par le vent (km), et leurs bords qui se transforment
  const wind = (t) => [0.030 * t, -0.016 * t];
  const evo = (t) => 0.10 * t;

  // ---------- le pin (m, par rapport à l'œil) ----------
  const TRUNK = [[-1.55, -3.6, -7.8, 0.21], [-1.75, -1.3, -7.9, 0.16], [-1.6, -0.15, -8.1, 0.125], [-1.0, 0.75, -8.3, 0.095], [-0.2, 1.35, -8.5, 0.07], [0.6, 1.6, -8.6, 0.05]];
  const PADS = [ // centre, rayons (x, y, z), inclinaison
    [[-2.45, -0.2, -8.0], [0.85, 0.27, 0.7], 0.12],
    [[-0.95, 0.3, -7.65], [0.6, 0.21, 0.55], -0.08],
    [[-1.8, 1.0, -8.45], [0.72, 0.25, 0.6], 0.15],
    [[-0.35, 0.95, -8.0], [0.55, 0.2, 0.5], -0.1],
    [[0.1, 1.75, -8.6], [0.95, 0.3, 0.75], 0.05],
    [[1.15, 1.85, -8.7], [0.62, 0.22, 0.55], -0.12],
    [[-2.25, -1.05, -7.7], [0.45, 0.18, 0.42], 0.2],
  ];
  const PO = [-0.7, 0.25, -2.6]; // le pin est posé plus loin : on décale tout le modèle
  for (const n of TRUNK) { n[0] += PO[0]; n[1] += PO[1]; n[2] += PO[2]; }
  for (const [c] of PADS) { c[0] += PO[0]; c[1] += PO[1]; c[2] += PO[2]; }
  const SUB = [0, 1, 2].map((s) => PADS.map((_, i) => {
    if (!s) return [0, 0, 0];
    const r = (k) => { const v = Math.sin((i + 1) * 91.3 + s * 17.1 + k * 7.7) * 43758.5; return v - Math.floor(v); };
    const a = r(1) * Math.PI * 2; return [Math.cos(a) * 0.75, 0.25 + 0.3 * r(2), Math.sin(a) * 0.6];
  }));
  const PINE_BOX = [[-3.5 + PO[0], -2.9, -9.6 + PO[2]], [2.0 + PO[0], 2.4, -6.6 + PO[2]]];
  const PINE_BASE = [TRUNK[0][0], TRUNK[0][2]];
  function pine(t) {
    // le vent dans le pin : les coussins se balancent, d'autant plus qu'ils sont hauts (périodes 30/5, 30/7, 30/11 s)
    const sway = (y, k) => 0.012 * (y + 2.6) * (0.6 * per(t, 5, k) + 0.3 * per(t, 7, k * 1.7) + 0.15 * per(t, 11, k * 2.3));
    const trunk = TRUNK.map(([x, y, z, r], i) => [x + sway(y, 0.3) * 0.35, y, z + sway(y, 1.1) * 0.15, r]);
    // chaque coussin = 1 grand + 2 petits décalés (silhouette moins régulière)
    const pads = [], padR = [];
    [0, 1, 2].forEach((sub) => PADS.forEach(([c, r, tilt], i) => {
      const o = SUB[sub][i], k = sub ? 0.55 : 0.8;
      pads.push([c[0] + o[0] * r[0] + sway(c[1], i * 0.9 + sub), c[1] + o[1] * r[1] + 0.2 * sway(c[1], i * 1.3 + 2), c[2] + o[2] * r[2] + 0.4 * sway(c[1], i * 0.7 + 1 + sub), 0]);
      padR.push([r[0] * k, r[1] * k * (sub ? 1.2 : 1), r[2] * k, tilt + 0.03 * per(t, 5, i + sub)]);
    }));
    return { trunk, pads, padR, box: PINE_BOX };
  }

  // ---------- Pixel ----------
  const DOG = { x: 0.5, z: -6.5, ledge: -1.98, heading: 72 };
  const LEDGE_PINE = -2.2;
  function dogVox(t, D) { // la grille 16 × 16 × 20 (index de couleur, 0 = vide), depuis le vrai sprite
    const vox = new Uint8Array(16 * 16 * 20);
    const letters = 'abcdefghi';
    const set = (x, y, z, v) => { if (x >= 0 && x < 16 && y >= 0 && y < 16 && z >= 0 && z < 20) vox[x + 16 * (y + 16 * z)] = v; };
    // la queue remue de temps en temps (3 fois par boucle), une oreille frémit
    const wagOn = Math.max(0, per(t, 3, 0.5)) > 0.6 ? 1 : 0;
    const wag = wagOn ? Math.round(2.4 * Math.sin(t * TAU * 2.2)) : 0;
    const ear = per(t, 2, 2.0) > 0.92 ? 1 : 0;
        D.rows.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const ci = letters.indexOf(ch) + 1;
      const y = 15 - r; // pieds (ligne 13) au sol : y = 2
      let d = 3; if (r >= 7 && r <= 11) d = 4; if (r <= 1) d = 0.7;
      let zoff = 0;
      if (r === 7 && c <= 1) { d = 0.8; zoff = wag; }
      if (r === 0 && ear && c >= 13) return; // l'oreille de droite frémit (se couche un instant)
      if (r >= 12) { // les pattes : deux paires
        for (const [z0, z1] of [[-2.4, -1.4], [1.4, 2.4]]) for (let z = Math.round((z0 + 5) * 2); z < Math.round((z1 + 5) * 2); z++) set(c, y, z, ci);
        return;
      }
      const z0 = Math.round((-d + 5) * 2) + zoff, z1 = Math.round((d + 5) * 2) + zoff;
      for (let z = z0; z < z1; z++) {
        const outer = z === z0 || z === z1 - 1;
        set(c, y, z, ch === 'f' && !outer ? letters.indexOf('d') + 1 : ci);
      }
    }));
    return vox;
  }
  function dogPal(D) {
    const hex = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
    return ['#000000', '#2a2d3a', ...'bcdefghi'.split('').map((k) => D.pal[k])].map(hex);
  }

  // ---------- les oiseaux (px, 1080 × 1920) ----------
  // chacun traverse le ciel une fois par boucle (de gauche à droite), en planant, avec quelques battements
  const BIRDS = [
    { y: 560, x0: -80, x1: 1160, ph: 0.05, size: 15, k: 0.0 },
    { y: 600, x0: -120, x1: 1120, ph: 0.09, size: 11, k: 1.3 },
    { y: 515, x0: -60, x1: 1180, ph: 0.12, size: 9, k: 2.1 },
    { y: 455, x0: 1180, x1: -100, ph: 0.55, size: 7, k: 0.7 },
  ];
  function birds(t) {
    return BIRDS.map((b) => {
      const u = (((t / DUR) + b.ph) % 1 + 1) % 1;
      const x = lerp(b.x0, b.x1, u), y = b.y - 40 * Math.sin(u * Math.PI) + 6 * per(t, 4, b.k);
      const flapping = per(t, 3, b.k * 3) > 0.55; // parfois quelques battements, sinon plané
      const w = flapping ? (TAU * 43 * t) / DUR + b.k : 1.15 + 0.15 * per(t, 6, b.k);
      const dir = b.x1 > b.x0 ? 1 : -1;
      return [x, y, b.size, w, dir];
    }).map(([x, y, s, w]) => [x, y, s, w]);
  }
  // ---------- les poussières dorées (px) : chacune vit 30 s (apparaît, dérive, s'efface) ----------
  const MOTES = Array.from({ length: 34 }, (_, i) => {
    const r = (k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    return { x: 80 + r(1) * 940, y: 820 + r(2) * 950, vx: 4 + r(3) * 10, vy: -5 - r(4) * 9, s: 3 + r(5) * 9, a: 0.04 + r(6) * 0.12, ph: r(7), wob: r(8) * TAU };
  });
  function motes(t) {
    return MOTES.map((m) => {
      const u = (((t / DUR) + m.ph) % 1 + 1) % 1, life = u * DUR;
      const x = m.x + m.vx * life + 12 * Math.sin(life * 0.5 + m.wob), y = m.y + m.vy * life + 8 * Math.sin(life * 0.37 + m.wob);
      const a = m.a * Math.pow(Math.sin(u * Math.PI), 1.5) * (0.7 + 0.3 * Math.sin(life * 2.1 + m.wob));
      return [x, y, m.s, a];
    });
  }

  const PLAN = { DUR, XF, EYE, SUN, cam, wind, evo, pine, PINE_BASE, DOG, LEDGE_PINE, dogVox, dogPal, birds, motes, clamp, sm, lerp };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
