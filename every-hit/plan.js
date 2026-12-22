// Le plan du clip « Every hit, Opus 5.6 makes this boss scarier. » : les 20 coups de Pixel, la taille du boss, la caméra, les 20 versions.
// 120 BPM : un coup par seconde, chaque coup tombe sur un temps, enlève un vingtième de la barre de vie et fait passer le jeu à la version suivante.
// Repère : le boss est en x = 0 et regarde vers -x ; Pixel attaque depuis la gauche ; le sol est à y = 0.
// Lu par la page (window.PLAN) et par la bande-son (require).
(function () {
  const DUR = 24, FPS = 30, NV = 20;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u;
  const NAMES = ['A CUBE', 'COLOR', 'ANGRY EYES', 'PIXEL ART', 'A LAIR', '3D', 'LIGHT', 'A REAL BODY', 'SCALES', 'HORNS & TEETH',
    'WINGS', 'A REAL WORLD', 'AN ECLIPSE', 'LAVA', 'A BURNING HEART', 'FIRE', 'SMOKE & EMBERS', 'RUINS', 'A STORM', 'FINAL FORM'];
  // la hauteur du boss à chaque version (mètres ; Pixel fait 1,1 m)
  const SIZE = [1.25, 1.45, 1.7, 2.7, 3.1, 3.5, 3.9, 4.5, 5.0, 5.6, 6.3, 6.9, 7.5, 8.2, 8.9, 9.7, 10.5, 11.3, 12.2, 23];
  const NH = 19, L = [...Array(NH).keys()].map((k) => 0.5 + k); // les coups 1 à 19
  const DARK = 18.5, ROAR = 19.5, LINE1 = 20.25, LINE2 = 21.0, JUMP = 21.7, END = 22.5; // tout s'éteint, l'éclair, le dernier bond, le 20e coup
  const FALL = 23.05; // le cube gris retombe : retour à la version 1
  const REB = 0.42, AIR = 0.30, AIR0 = 0.8;
  const FIN = [-17.0, 9.6]; // la gueule du dragon au 20e coup
  const cube = (v) => v <= 3, U = 10.5;
  const home = (v) => (v === 20 ? -29.5 : cube(v) ? -(SIZE[v - 1] * 0.5 + 2.3) : -(SIZE[v - 1] * 0.40 + 2.2)); // où Pixel attend
  const hitP = (v) => { const s = SIZE[v - 1]; return cube(v) ? [-(s * 0.5 + 0.55), s * 0.42] : [-(s / U * 2.5 + 0.55), Math.min(s / U * 4.1, 1.6 + s * 0.22)]; };

  // Pixel : bond, choc, salto arrière, réception
  function dog(t) {
    const G = { x: 0, y: 0, z: 0, rot: 0, air: 0, vy: 0, squash: 0, run: 0, stride: 0, look: 0, hide: 0 };
    const leap = (v, u, P) => { const h = home(v); G.x = lerp(h, P[0], u); G.y = lerp(0, P[1], u) + 4 * 0.35 * u * (1 - u) * (v > 10 ? 0.6 : 1); G.air = 1; G.vy = 1 - 1.3 * u; G.rot = 0.25 * (1 - u); };
    if (t >= END) { // de retour dans la version 1 : Pixel retombe à sa place, puis repart
      const u = (t - END) / 0.42, h = home(1); if (u < 1) { G.x = h - 0.8 * (1 - u); G.y = 5.5 * (1 - u * u); G.air = 1; G.vy = -u; G.rot = (1 - u) * 3; return G; }
      const lt = 24.5 - AIR0; if (t >= lt) { leap(1, (t - lt) / AIR0, hitP(1)); G.y += 1.6 * 4 * ((t - lt) / AIR0) * (1 - (t - lt) / AIR0) * 0.45; return G; }
      const s = t - END - 0.42; G.x = h; G.squash = Math.exp(-s * 9) * Math.cos(s * 24) * 0.25; return G;
    }
    let k = -1; while (k + 1 < NH && t >= L[k + 1]) k++;
    if (k < 0) { const u = (t - (0.5 - AIR0)) / AIR0; leap(1, u, hitP(1)); G.y += 1.6 * 4 * u * (1 - u) * 0.45; return G; }
    const v = k + 2, s = t - L[k], P = hitP(k + 1), h = home(v);
    if (v === 20) { // le souffle l'emporte, il freine, attend, puis saute dans la gueule
      const R = 0.95; if (s < R) { const u = s / R; G.x = lerp(P[0], h + 1.5, 1 - Math.pow(1 - u, 1.6)); G.y = lerp(P[1], 0, u) + 4 * 2.2 * u * (1 - u); G.rot = 4 * Math.PI * u; G.air = 1; G.vy = 1 - 2 * u; return G; }
      if (t >= JUMP) { const u = Math.pow((t - JUMP) / (END - JUMP), 1.15); G.x = lerp(h, FIN[0], u); G.y = lerp(0, FIN[1], u) + 4 * 1.6 * u * (1 - u); G.air = 1; G.vy = 1 - 0.8 * u; G.rot = 0.45 - 0.2 * u; return G; }
      const q = s - R; G.x = h + 1.5 * Math.exp(-q * 5); G.squash = Math.exp(-q * 9) * Math.cos(q * 24) * 0.25 + 0.22 * sm((t - JUMP + 0.3) / 0.25); G.look = 1; return G;
    }
    const nxt = L[k + 1] - AIR;
    if (s < REB) { const u = s / REB; G.x = lerp(P[0], h, 1 - Math.pow(1 - u, 1.4)); G.y = lerp(P[1], 0, u * u * 0.5 + u * 0.5) + 4 * (0.75 + 0.02 * v) * u * (1 - u); G.rot = 2 * Math.PI * u; G.air = 1; G.vy = 1 - 2 * u; return G; }
    if (t >= nxt) { leap(v, (t - nxt) / AIR, hitP(v)); return G; }
    const q = s - REB; G.x = h; G.squash = Math.exp(-q * 9) * Math.cos(q * 24) * 0.22 + 0.2 * sm((t - nxt + 0.12) / 0.1); return G;
  }

  // la version affichée : A (dehors), B (dans l'onde), u = avancée de l'onde 0 → 1
  const WAVE = 0.45;
  function ver(t) {
    if (t >= END) { const u = (t - END) / 0.5; return u < 1 ? { a: 20, b: 1, u, k: NH, back: 1 } : { a: 1, b: 1, u: 1, k: -1, back: 1 }; }
    let n = 0; while (n < NH && t >= L[n]) n++;
    const u = n ? (t - L[n - 1]) / WAVE : 1;
    return n && u < 1 ? { a: n, b: n + 1, u, k: n - 1 } : { a: n + 1, b: n + 1, u: 1, k: n - 1 };
  }

  // le boss : sa taille (avec le rebond de la pousse), le recul du coup
  function boss(t, v) {
    const born = v === 1 ? (t >= END ? 99 : -9) : L[v - 2], s = t - born, S = SIZE[v - 1];
    const grow = v > 1 && s >= 0 ? 1 + (v === 20 ? 0 : 0.16 * Math.exp(-s * 6.5) * Math.cos(s * 19)) - (v === 20 ? 0 : 0.30 * Math.exp(-s * 16)) : 1;
    const hit = v === 20 ? END : L[v - 1], r = t - hit, rec = r > 0 ? Math.exp(-r * 7) * Math.sin(Math.min(1, r * 14) * Math.PI / 2) : 0; // recul quand on le frappe
    const kick = s >= 0 && s < 1.2 ? Math.exp(-s * 6) * Math.sin(Math.min(1, s * 12) * Math.PI / 2) : 0;
    let y = 0, sq = 0; if (v === 1 && t >= END) { const d = FALL - END, u = (t - END) / d; if (u < 1) y = 9 * (1 - u * u); else { const q = t - FALL; for (const [a, b, h] of [[0, 0.34, 0.75], [0.34, 0.54, 0.22]]) if (q >= a && q < b) { const w = (q - a) / (b - a); y = h * 4 * w * (1 - w); } sq = Math.exp(-q * 8) * Math.cos(q * 26) * 0.28; } }
    return { S: S * grow, s: S * grow / U, rec, kick, since: s, y, sq, x: 0.22 * S * 0.25 * (rec + kick * 0.6) };
  }

  // la caméra : de côté, elle passe derrière Pixel et recule quand le boss grandit
  const sizeAt = (t) => { let s = 0, w = 0; for (let i = -10; i <= 10; i++) { const k = clamp(Math.floor(t + i * 0.09 + 0.5), 0, 18), g = Math.exp(-i * i / 40); s += SIZE[k] * g; w += g; } return s / w; };
  const homeAt = (t) => { let s = 0, w = 0; for (let i = -10; i <= 10; i++) { const k = clamp(Math.floor(t + i * 0.09 + 0.5), 0, 18), g = Math.exp(-i * i / 40); s += home(k + 1) * g; w += g; } return s / w; };
  function cam(t, v = 0) {
    if (t >= END && v !== 20) t = 0; // la version 1 retrouve son cadre
    const S = sizeAt(t), h = homeAt(t), o = sm((t - DARK - 0.05) / 1.0), slow = clamp((t - DARK) / 5);
    const yaw = lerp(1.12 * sm((t - 5.4) / 7.4) + 0.12 * sm((t - 12) / 7), 1.34 + 0.07 * slow, o), beh = Math.sin(yaw);
    const u1 = sm(yaw / 1.1), wide = (-h + 1.0 + S * 0.42) / 0.607, fov = lerp(lerp(0.99, 1.08, u1), 1.24, o);
    const hc = lerp(1.6 + S * 0.06, 1.3, o), py = lerp(lerp(-0.36, -0.40, u1), -0.42, o); // hauteur de la caméra ; où tombe le sol de Pixel à l'écran
    const fx1 = lerp((h - 0.8 + S * 0.45) / 2, h + 1.9 + S * 0.12, u1), D1 = lerp(Math.max(7.6, wide), Math.max(8.4, fit(S, h, yaw, fov, hc, py, fx1)), u1);
    const D = lerp(D1, 13.5 - 1.2 * slow, o) * (1 - 0.025 * punch(t)), fx = lerp(fx1, home(20) + 0.6, o), fz = lerp(0, 0.55, o);
    const lo = sm((t - JUMP) / 0.8) * (t < END + 1 ? 1 : 0);
    const pitch = -Math.atan(hc / D) - Math.atan(py * Math.tan(fov / 2)) + 0.02 * lo;
    const sk = shake(t), pos = [fx - Math.sin(yaw) * D + sk[0], hc + sk[1], fz + Math.cos(yaw) * D + sk[2]];
    const dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
    return { pos, dir, target: pos.map((p, i) => p + dir[i] * 100), fov, yaw, beh, open: o, D };
  }
  // la distance qui garde la tête du boss sous la barre de vie
  function fit(S, h, yaw, fov, hc, py, k0) { let a = 5, b = 60; for (let i = 0; i < 18; i++) { const D = (a + b) / 2, pitch = -Math.atan(hc / D) - Math.atan(py * Math.tan(fov / 2)), dx = -0.40 * S - k0 + Math.sin(yaw) * D, dz = Math.cos(yaw) * D, f = dx * Math.sin(yaw) + dz * Math.cos(yaw), el = Math.atan2(S * 1.07 - hc, f); if (f < 1 || Math.tan(el - pitch) / Math.tan(fov / 2) > 0.33 + 0.019 * S) a = D; else b = D; } void h; return b; }
  const HITS = [...L, END];
  const punch = (t) => { let k = 0; for (const l of HITS) { const s = t - l; if (s >= 0 && s < 1) k += Math.exp(-s * 9); } return k; };
  function shake(t) { let a = 0; HITS.forEach((l, i) => { const s = t - l; if (s >= 0 && s < 0.8) a += (0.02 + 0.0045 * i) * Math.exp(-s * 7); }); const r = t - ROAR; if (r >= 0 && r < 2) a += 0.09 * Math.exp(-r * 1.8); const g = t - DARK; if (g >= 0 && g < 1) a += 0.02; return [Math.sin(t * 71) * a, Math.sin(t * 83 + 1) * a, Math.sin(t * 67 + 2) * a]; }
  // la vie du boss, en vingtièmes
  const hp = (t) => (t >= END ? (t < FALL ? 0 : 20 * sm((t - FALL) / 0.45)) : 20 - HITS.filter((l) => t >= l).length);
  const PLAN = { DUR, FPS, NV, NAMES, SIZE, L, NH, U, HITS, sizeAt, REB, AIR, AIR0, WAVE, DARK, ROAR, LINE1, LINE2, JUMP, END, FALL, FIN, home, hitP, dog, ver, boss, cam, hp, punch, shake, clamp, sm, lerp };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
