// L'image à l'instant t : la version d'avant, et la nouvelle qui sort du sol, là où le pied vient de tomber.
// Versions 1 à 4 : sortie/pix (pixel.py). Versions 5 à 20 : images calculées d'avance (rendu.py puis developpe.py).
(function () {
  const P = window.PLAN, { clamp, sm, lerp, h1 } = P, W = 1080, H = 1920; let dir = '/sortie/rp'; const mk = () => { const c = new OffscreenCanvas(W, H); return [c, c.getContext('2d', window.CPU2D ? { willReadFrequently: true } : undefined)]; }, [tmp, tg] = mk(), [msk, mg] = mk(), BLOC = { 1: 60, 2: 40, 3: 12, 4: 8, 5: 4 };
  const name = (v, i) => `${String(v).padStart(2, '0')}_${String(i).padStart(4, '0')}`;
  async function load(v, i) { const r = await fetch(`${v < 5 ? '/sortie/pix' : dir}/${name(v, i)}.png`); if (!r.ok) throw new Error(`image absente : version ${v}, image ${i}`); return createImageBitmap(await r.blob()); }
  async function layer(g, t, v) {
    const i = Math.round(t * P.FPS), m = await load(v, i); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = v > 5; g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, W, H);
    if (v < 5) { const q = P.T.findIndex((x) => t >= x - 1e-6 && t < x + 0.12); if (q >= 0) { const f = Math.round((t - P.T[q]) * 30), d = f < 2 ? BLOC[v] * (v > 2 ? 3 : 1) : f < 4 && v > 2 ? -BLOC[v] : 0; if (d) g.drawImage(m, 0, d, W, H); } } // le sol saute d'un cran à chaque pas
    m.close();
  }
  // ── des bouffées dessinées une fois (bruit fractal), posées ensuite sur le bord de l'onde : poussière, brume ──
  const TEINTE = { sec: [[118, 88, 58], [232, 208, 168]], soir: [[120, 60, 34], [255, 190, 120]], nuit: [[60, 78, 104], [206, 224, 246]] }; let PUFF = null;
  function puffs() { if (PUFF) return PUFF; const N = 256, hh = (a, b, s) => { let n = Math.imul(a + s * 911 + 77, 374761393) ^ Math.imul(b + 991, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }, vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); return lerp(lerp(hh(i, j, s), hh(i + 1, j, s), u), lerp(hh(i, j + 1, s), hh(i + 1, j + 1, s), u), w); }; PUFF = { w: [], sec: [], soir: [], nuit: [] };
    for (let k = 0; k < 6; k++) { const E = new Float32Array(N * N), Q = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x - N / 2) / N * 2, w = (y - N / 2) / N * 2; let n = 0, q = 0.5, z = 4; for (let o = 0; o < 5; o++) { n += q * vn(x / N * z, y / N * z, k * 7 + o); q *= 0.5; z *= 2.1; } const r = Math.hypot(u, w) + (n - 0.5) * 0.9, a = clamp((0.86 - r) / 0.62); E[y * N + x] = a * a * (3 - 2 * a); Q[y * N + x] = clamp(0.5 + (n - 0.5) * 1.6 - w * 0.35 - u * 0.15); }
      for (const nom of ['w', 'sec', 'soir', 'nuit']) { const c = new OffscreenCanvas(N, N), g = c.getContext('2d', window.CPU2D ? { willReadFrequently: true } : undefined), im = g.createImageData(N, N), T = TEINTE[nom]; for (let i = 0; i < N * N; i++) im.data.set(T ? [0, 1, 2].map((j) => lerp(T[0][j], T[1][j], Q[i])).concat(255 * E[i] ** 1.2) : [255, 255, 255, 255 * E[i]], i * 4); g.putImageData(im, 0, 0); PUFF[nom].push(c); } } return PUFF; }
  async function draw(g, t) {
    const v = P.ver(t); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.shadowBlur = 0;
    if (t >= P.BLACK - 1e-6 && t < P.END - 1e-6) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); return; } // dans la gueule : le noir
    await layer(g, t, v.a);
    if (v.u < 1) {
      const [ox, oy] = P.SRC[Math.round(t * P.FPS)], R = 2150 * (1 - (1 - v.u) ** 1.7) + 60, k = Math.floor(t * 30); await layer(tg, t, v.b); g.setTransform(1, 0, 0, 1, 0, 0);
      if (v.b < 6) { const q = [0, 0, 60, 40, 24, 24][v.b], C = { 2: ['#ffffff', '#38b038', '#985c2c'], 3: ['#ffffff', '#48b838', '#b07038'], 4: ['#ffe098', '#c08050', '#5c3c34'], 5: ['#ffffff', '#c89860', '#8a5a34'] }[v.b]; g.imageSmoothingEnabled = false; for (let y = 0; y < H; y += q) for (let x = 0; x < W; x += q) { const d = R - Math.hypot(x + q / 2 - ox, y + q / 2 - oy) - (h1(x * 0.37 + y * 0.73 + v.b) - 0.5) * 210; if (d < 0) continue; if (d < 170 * (1 - v.u * 0.5) && h1(x * 0.11 + y * 0.29 + k) < 0.85 - d / 260) { g.fillStyle = C[Math.min(C.length - 1, Math.floor(h1(x + y * 3.1 + k) * C.length))]; g.fillRect(x, y, q, q); } else g.drawImage(tmp, x, y, q, q, x, y, q, q); } }
      else {
        const S = puffs(), n = 34, ring = (ctx, L, rad, size, al, sp, sd) => { for (let i = 0; i < n; i++) { const a = (i + 0.7 * h1(i + sd)) / n * 6.283, r = rad * (0.94 + 0.12 * h1(i * 3 + sd)), x = ox + Math.cos(a) * r, y = oy + Math.sin(a) * r, s = size * (0.75 + 0.6 * h1(i * 7 + sd)); if (x < -s || x > W + s || y < -s || y > H + s) continue; ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y); ctx.rotate(6.283 * h1(i * 5 + sd) + sp * (h1(i) - 0.5)); ctx.drawImage(L[(i + sd) % 6], -s, -s, s * 2, s * 2); ctx.restore(); } }, sz = 90 + R * 0.16;
        mg.globalCompositeOperation = 'source-over'; mg.clearRect(0, 0, W, H); const gr = mg.createRadialGradient(ox, oy, Math.max(0, R - sz * 1.1), ox, oy, R); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); mg.fillStyle = gr; mg.fillRect(0, 0, W, H); ring(mg, S.w, R * 0.95, sz, 1, v.u * 2, v.b); ring(mg, S.w, R * 0.84, sz, 1, -v.u * 2, v.b + 3);
        tg.globalCompositeOperation = 'destination-in'; tg.setTransform(1, 0, 0, 1, 0, 0); tg.drawImage(msk, 0, 0); tg.globalCompositeOperation = 'source-over'; g.drawImage(tmp, 0, 0);
        // le bord : la poussière soulevée, et un fin trait de lumière
        const fade = 1 - sm((v.u - 0.30) / 0.65), L = S[v.b < 14 ? 'sec' : v.b < 16 ? 'soir' : 'nuit'], al = Math.min(1, 6.283 * R / (n * sz)), nuit = v.b >= 16 ? 0.6 : 1; ring(g, L, R * 0.99, sz * 0.95, 0.62 * fade * al * nuit, v.u * 2, v.b); ring(g, L, R * 0.90, sz * 0.7, 0.45 * fade * al * nuit, -v.u * 3, v.b + 11);
        g.globalCompositeOperation = 'lighter'; const lw = 26 * (1 - v.u) + 6, g2 = g.createRadialGradient(ox, oy, Math.max(0, R * 1.03 - lw * 2), ox, oy, R * 1.03 + lw), c = v.b < 14 ? '255,244,214' : v.b < 16 ? '255,214,150' : '190,215,255'; g2.addColorStop(0, `rgba(${c},0)`); g2.addColorStop(0.68, `rgba(${c},${0.42 * fade})`); g2.addColorStop(1, `rgba(${c},0)`); g.fillStyle = g2; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } }
    if (t >= P.DARK && t < P.DARK + 0.16) { const m = await load(19, Math.round(P.DARK * P.FPS) - 1).catch(() => null); if (m) { g.globalAlpha = 1 - sm((t - P.DARK) / 0.15); g.drawImage(m, 0, 0, W, H); m.close(); g.globalAlpha = 1; } }
    const n = sm((t - (P.BLACK - 0.13)) / 0.12); if (n > 0 && t < P.END - 1e-6) { g.fillStyle = `rgba(0,0,0,${n})`; g.fillRect(0, 0, W, H); }
  }
  window.COMPOSE = { draw, name, set(d) { dir = d; } };
})();
