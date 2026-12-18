// Le chalet du bord du lac, construit en code : murs en rondins, toit couvert de neige, cheminée, porte, fenêtres allumées.
// Repère local : x = largeur (façade), y = haut, z = profondeur ; la façade (porte, 2 fenêtres) regarde vers −z (le lac).
// Sommet : position (3), normale (3), uv (2), genre (1), ombre interne (1) = 10 flottants, comme les sapins.
// Genres : 10 rondins, 11 bois du toit (dessous, bords), 12 fenêtre allumée, 13 pierre (cheminée, socle), 14 porte, 15 neige.
(function () {
  const V = [], I = [];
  const vert = (p, n, uv, k, ao) => { V.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1], k, ao); return V.length / 10 - 1; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nrm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  // un quadrilatère a b c d (sens direct vu de dehors) ; uv en mètres le long de a→b et a→d
  function quad(a, b, c, d, k, ao = 1, uvk = 1) {
    const n = nrm(crs(sub(b, a), sub(d, a))), lu = Math.hypot(...sub(b, a)) * uvk, lv = Math.hypot(...sub(d, a)) * uvk;
    const i = vert(a, n, [0, 0], k, ao); vert(b, n, [lu, 0], k, ao); vert(c, n, [lu, lv], k, ao); vert(d, n, [0, lv], k, ao);
    I.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function tri(a, b, c, k) { const n = nrm(crs(sub(b, a), sub(c, a))); const i = vert(a, n, [a[0], a[1]], k, 1); vert(b, n, [b[0], b[1]], k, 1); vert(c, n, [c[0], c[1]], k, 1); I.push(i, i + 1, i + 2); }
  function box(x0, y0, z0, x1, y1, z1, k, top = k) {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], k);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], k); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], k);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top);
  }
  const WX = 3.5, WZ = 2.75, WH = 2.7, RH = 4.75, OV = 0.55, TH = 0.28;
  // le socle de pierre et les murs
  box(-WX - 0.1, -0.6, -WZ - 0.1, WX + 0.1, 0.35, WZ + 0.1, 13, 13);
  box(-WX, 0.35, -WZ, WX, WH, WZ, 10, 10);
  // les pignons
  tri([-WX, WH, -WZ], [-WX, WH, WZ], [-WX, RH, 0], 10);
  tri([WX, WH, WZ], [WX, WH, -WZ], [WX, RH, 0], 10);
  // le toit : deux pans épais ; dessus en neige, dessous et bords en bois
  const ex = WX + OV, ez = WZ + OV, ey = WH - OV * (RH - WH) / WZ;
  for (const s of [-1, 1]) {
    const e0 = [-ex, ey, s * ez], e1 = [ex, ey, s * ez], r0 = [-ex, RH, 0], r1 = [ex, RH, 0];
    const up = (p, h) => [p[0], p[1] + h, p[2]];
    const SN = 0.32; // l'épaisseur de neige
    if (s < 0) { quad(up(e1, TH + SN), up(e0, TH + SN), up(r0, TH + SN), up(r1, TH + SN), 15); quad(e0, e1, r1, r0, 11); quad(e0, e1, up(e1, TH), up(e0, TH), 11); quad(up(e0, TH), up(e1, TH), up(e1, TH + SN), up(e0, TH + SN), 15); }
    else { quad(up(e0, TH + SN), up(e1, TH + SN), up(r1, TH + SN), up(r0, TH + SN), 15); quad(e1, e0, r0, r1, 11); quad(e1, e0, up(e0, TH), up(e1, TH), 11); quad(up(e1, TH), up(e0, TH), up(e0, TH + SN), up(e1, TH + SN), 15); }
    // les bords latéraux (bois + neige)
    const sideX = (x, d) => { const a = [x, ey, s * ez], b = [x, RH, 0]; const q = d * s > 0 ? [a, b] : [b, a]; quad(q[0], q[1], up(q[1], TH), up(q[0], TH), 11); quad(up(q[0], TH), up(q[1], TH), up(q[1], TH + SN), up(q[0], TH + SN), 15); };
    sideX(-ex, 1); sideX(ex, -1);
  }
  // la cheminée de pierre (traverse le pan arrière), un chapeau de neige
  box(1.6, 2.5, 0.7, 2.4, 5.6, 1.5, 13, 15);
  // la porte, les fenêtres (légèrement en saillie sur les rondins), leurs appuis enneigés
  quad([-0.55, 0.35, -WZ - 0.04], [0.55, 0.35, -WZ - 0.04], [0.55, 2.25, -WZ - 0.04], [-0.55, 2.25, -WZ - 0.04], 14);
  const win = (x0, x1, y0, y1, z, face) => {
    if (face === 'front') { quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], 12, 1, 0); box(x0 - 0.12, y0 - 0.12, z - 0.16, x1 + 0.12, y0 - 0.02, z + 0.02, 11, 15); }
    else { quad([z, y0, x0], [z, y0, x1], [z, y1, x1], [z, y1, x0], 12, 1, 0); }
  };
  win(-2.75, -1.25, 1.0, 2.2, -WZ - 0.05, 'front');
  win(1.25, 2.75, 1.0, 2.2, -WZ - 0.05, 'front');
  win(-1.0, 0.6, 1.0, 2.1, WX + 0.05, 'side');
  {
    // l'uv des fenêtres : 0..1 dans la fenêtre (pour dessiner les croisillons) ; 4 sommets par fenêtre, dans l'ordre du quadrilatère
    let q = 0;
    for (let v = 0; v < V.length / 10; v++) if (V[v * 10 + 8] === 12) { const c = q % 4; V[v * 10 + 6] = c === 0 || c === 3 ? 1 : 0; V[v * 10 + 7] = c >= 2 ? 1 : 0; q++; }
  }
  // la lumière des fenêtres, dans le repère local (le moteur la place dans le monde)
  const LIGHTS = [[-2.0, 1.6, -WZ - 0.9], [2.0, 1.6, -WZ - 0.9], [WX + 0.9, 1.55, -0.2]];
  window.CABIN_MESH = { verts: new Float32Array(V), idx: new Uint32Array(I), lights: LIGHTS, size: [WX, RH, WZ] };
})();
