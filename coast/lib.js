// extra-47-T-coast : outils communs du rendu pixel art en plans (calques).
// La scène est peinte en vrais pixels (270 × 480, chaque pixel = un carré de 4 × 4 dans la vidéo 1080 × 1920).
// Chaque plan (ciel, mer, falaises, herbe…) est un calque peint une fois (ou à chaque image s'il bouge) ;
// la caméra glisse doucement et chaque calque se décale selon sa profondeur (parallaxe).
// Les calques se posent au pixel de l'écran près (1/4 de pixel d'art) : les pixels restent nets, le mouvement reste fluide.
(function (root) {
  const W = 270, H = 480, K = 4, OW = W * K, OH = H * K, TAU = Math.PI * 2;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const bay = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];
  const B8 = (() => {   // matrice de Bayer 8 × 8 (pour les fondus entre scènes : 64 niveaux)
    let m = [[0]];
    for (let n = 1; n < 8; n *= 2) {   // M(2n) = [[4M, 4M+2], [4M+3, 4M+1]]
      const r = [];
      for (let y = 0; y < 2 * n; y++) { r.push([]); for (let x = 0; x < 2 * n; x++) r[y].push(4 * m[y % n][x % n] + [[0, 2], [3, 1]][(y / n) | 0][(x / n) | 0]); }
      m = r;
    }
    return Float32Array.from(m.flat(), (v) => (v + 0.5) / 64);
  })();
  const bay8 = (x, y) => B8[((y & 7) << 3) | (x & 7)];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sm = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const lerp = (a, b, u) => a + (b - a) * u;
  const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const tint = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
  // une valeur continue découpée en n bandes, tramées (le look pixel art)
  const band = (v, n, x, y) => Math.floor(v * n + bay(x, y) * 0.999) / n;
  function hash(ix, iy, s) {
    let h = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(s | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
  function vnoise(x, y, s) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  const fbm = (x, y, s) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 1) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.15;
  // un dégradé entre plusieurs couleurs, en bandes tramées (v de 0 à 1)
  function grad(stops, v, x, y, n = 3) {
    const f = clamp(v, 0, 1) * (stops.length - 1);
    const q = Math.min(stops.length - 1.0001, band(f, n, x, y));
    const i = Math.floor(q);
    return mix(stops[i], stops[Math.min(stops.length - 1, i + 1)], q - i);
  }

  // ------------------------------------------------------------- les calques
  // x0, y0 : place du pixel (0, 0) du calque dans l'image quand la caméra est au repos ; depth : 0 = infini, 1 = premier plan
  class Layer {
    constructor(x0, y0, w, h, depth, mode = 'over') {
      Object.assign(this, { x0, y0, w, h, depth, mode });
      this.rgb = new Float32Array(w * h * 3); this.a = new Float32Array(w * h); this.px = new Uint8ClampedArray(w * h * 4);
    }
    clear() { this.rgb.fill(0); this.a.fill(0); }
    idx(x, y) { x = Math.floor(x) - this.x0; y = Math.floor(y) - this.y0; return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x; }
    set(x, y, c, a = 1) { const i = this.idx(x, y); if (i < 0) return; this.rgb[i * 3] = c[0]; this.rgb[i * 3 + 1] = c[1]; this.rgb[i * 3 + 2] = c[2]; this.a[i] = a; }
    blend(x, y, c, a) {
      const i = this.idx(x, y); if (i < 0) return;
      if (this.a[i] === 0) { this.rgb[i * 3] = c[0]; this.rgb[i * 3 + 1] = c[1]; this.rgb[i * 3 + 2] = c[2]; this.a[i] = a; return; }
      this.rgb[i * 3] += (c[0] - this.rgb[i * 3]) * a; this.rgb[i * 3 + 1] += (c[1] - this.rgb[i * 3 + 1]) * a; this.rgb[i * 3 + 2] += (c[2] - this.rgb[i * 3 + 2]) * a;
      this.a[i] = Math.max(this.a[i], a);
    }
    add(x, y, c, k) { const i = this.idx(x, y); if (i < 0) return; this.rgb[i * 3] += c[0] * k; this.rgb[i * 3 + 1] += c[1] * k; this.rgb[i * 3 + 2] += c[2] * k; if (this.mode === 'add') this.a[i] = 1; }
    get(x, y) { const i = this.idx(x, y); return i < 0 ? null : [this.rgb[i * 3], this.rgb[i * 3 + 1], this.rgb[i * 3 + 2]]; }
    has(x, y) { const i = this.idx(x, y); return i >= 0 && this.a[i] > 0; }
    // passe en 8 bits (couleurs « d'écran », simplement bornées)
    finish() {
      const { rgb, a, px } = this;
      for (let i = 0, n = this.w * this.h; i < n; i++) {
        px[i * 4] = rgb[i * 3] * 255 + 0.5; px[i * 4 + 1] = rgb[i * 3 + 1] * 255 + 0.5; px[i * 4 + 2] = rgb[i * 3 + 2] * 255 + 0.5;
        px[i * 4 + 3] = a[i] * 255 + 0.5;
      }
      return this;
    }
  }

  // pose un calque sur l'image finale (1080 × 1920, RGBA), décalé par la caméra selon sa profondeur
  function blit(L, cam, out) {
    const sx = Math.round((L.x0 - cam[0] * L.depth) * K), sy = Math.round((L.y0 - cam[1] * L.depth) * K);
    const X0 = Math.max(0, sx), X1 = Math.min(OW, sx + L.w * K), Y0 = Math.max(0, sy), Y1 = Math.min(OH, sy + L.h * K);
    const px = L.px, add = L.mode === 'add';
    for (let Y = Y0; Y < Y1; Y++) {
      const row = ((Y - sy) >> 2) * L.w;
      let o = (Y * OW + X0) * 4;
      for (let X = X0; X < X1; X++, o += 4) {
        const p = (row + ((X - sx) >> 2)) * 4, a = px[p + 3];
        if (a === 0) continue;
        if (add) { out[o] += px[p]; out[o + 1] += px[p + 1]; out[o + 2] += px[p + 2]; }
        else if (a === 255) { out[o] = px[p]; out[o + 1] = px[p + 1]; out[o + 2] = px[p + 2]; }
        else { const k = a / 255; out[o] += (px[p] - out[o]) * k; out[o + 1] += (px[p + 1] - out[o + 1]) * k; out[o + 2] += (px[p + 2] - out[o + 2]) * k; }
      }
    }
  }

  root.PXLIB = { W, H, K, OW, OH, TAU, bay, bay8, clamp, sm, lerp, hex, mix, mul, tint, band, hash, rng, vnoise, fbm, grad, Layer, blit };
  if (typeof module !== 'undefined') module.exports = root.PXLIB;
})(typeof window !== 'undefined' ? window : globalThis);
