// La distribution : qui est là, à quel moment, où, et dans quelle pose. Tout se calcule à partir du temps.
(function () {
  const P = window.PLAN, PE = window.PEOPLE, W = window.WORLD, { T, clamp, sm, lerp } = P, S = Math.sin, C = Math.cos;
  const LK = {
    baby: { top: '#e8f1f7', bot: '#7db9dc', shoe: '#f4f0e6', bulk: 1.1 }, kid: { top: '#e0372c', bot: '#2d5f9e', shoe: '#f5f5f0', short: 1, shorts: 1 }, teen: { top: '#1f8f86', bot: '#46619a', shoe: '#f2f2ee', hood: 1, bulk: 1.1, pack: '#d8653a' },
    city: { top: '#35589c', bot: '#3a4460', shoe: '#5a3520', coat: 0.17, bulk: 1.1, sole: '#2a1c14' }, dad2: { top: '#5b8a6a', bot: '#86694d', shoe: '#5a3520', bulk: 1.1, sole: '#2a1c14' },
    love: { top: '#d43444', bot: '#454560', shoe: '#3a2018', coat: 0.19, bulk: 1.05, sole: '#2a1c14' }, love2: { top: '#c8707e', bot: '#4e6088', shoe: '#6a4030', bulk: 1.05 },
    mum: { top: '#8c6bc0', bot: '#8c6bc0', shoe: '#f0e6da', skirt: 0.20, short: 1 }, dad: { top: '#3f78b5', bot: '#b59a72', shoe: '#6b4630' },
    f1: { top: '#f08a24', bot: '#56749c', shoe: '#ffffff', short: 1 }, f2: { top: '#e65a92', bot: '#5a70a8', shoe: '#ffffff', short: 1, shorts: 1 },
    son: { top: '#f2f2ec', bot: '#c9506a', shoe: '#ffffff', short: 1, shorts: 1 }, son2: { top: '#5f8fd0', bot: '#33415e', shoe: '#f2f2ee', pack: '#2fa7a0' } };
  const HERO = { skin: '#cf9270', hair: { style: 'short', col: '#5a3620' } };
  const place = (s, off, y = 0) => { const p = P.at(s, off); p[1] = W.hgt(p[0], -p[2]) + y; return p; };
  // la figure du héros à un âge donné (sert aussi aux silhouettes dorées de la vue finale)
  const outfit = (a) => (a < 5 ? LK.baby : a < 12 ? LK.kid : a < 21 ? LK.teen : a < 36 ? LK.city : LK.dad2), hairOf = (a) => ({ ...HERO.hair, style: a < 4 ? 'baby' : 'short' });
  const PART = { x: 0, y: 0 };
  function build(t) {
    PE.reset(); const s = P.heroS(t), a = t >= T.baby ? 80 : P.age(t), ph = P.phase(t), info = { hero: null, uppos: [] };
    const yaw = P.smoothYaw(Math.min(s, P.TOP)), th = { time: t };
    const YA = (q) => P.smoothYaw(q);
    // ── le héros ──
    if (t < T.child) { // le bébé : bras écartés, il se dandine
      info.hero = PE.human({ ...HERO, hair: hairOf(a), age: a, pos: place(s, 0), yaw: 0, scarf: 1, look: LK.baby, pose: { type: 'baby', ph, wind: 0.45, tilt: 0.10 * S(t * 3.1), turn: 0.10 * S(t * 2.1), ...th } });
    } else if (t < T.teen) { // l'enfant, entre ses parents : une, deux… hop !
      const J = [[4.2, 0.95], [5.7, 1.0]], j = J.map(([b, d]) => clamp((t - b) / d)).map((u) => S(Math.PI * u)).reduce((x, y) => Math.max(x, y), 0), air = sm(j * 1.6), lift = 0.46 * j, hy = 0.93 + 0.36 * j;
      const near = 1 - sm((t - 6.75) / 0.4), pin = sm((t - T.child) / 0.35), dpar = 0.60 + 1.9 * (1 - pin), hx = 0.33, hz = -0.04 - 0.10 * j;
      const held = pin * near > 0.55; info.hero = PE.human({ ...HERO, hair: hairOf(a), age: a, pos: place(s, 0), yaw, scarf: 1, look: LK.kid, hands: held ? [[-hx, hy, hz], [hx, hy, hz]] : null, poles: [[-1, -0.6, 0.4], [1, -0.6, 0.4]], pose: { type: 'walk', run: 0.85, ph, lift, air: j > 0.03 ? air : 0, lean: -0.10 * j, wind: 0.75, nod: -0.12 * j, tilt: 0.05 * S(t * 4), ...th } });
      for (const sd of [-1, 1]) { const back = 1.4 * (1 - pin) + 0.5 * (1 - near), o = sd * (dpar + 0.35 * (1 - near)), pos = place(s - back, o), hd = held ? [-(o - sd * (hx + 0.02)), hy + 0.03 + (P.at(s, 0)[1] - pos[1]), hz] : null; PE.human({ age: 33, tall: sd < 0 ? 0.95 : 1.03, broad: sd < 0 ? 0.88 : 1.04, q: 115, skin: sd < 0 ? '#c98a68' : '#d39a78', hair: { style: sd < 0 ? 'bun' : 'short', col: sd < 0 ? '#4a2b18' : '#2a1a12', grey: 0 }, pos, yaw, look: sd < 0 ? LK.mum : LK.dad, hands: sd < 0 ? [null, hd] : [hd, null], pose: { type: 'walk', run: 0.12, ph: ph / 2 + (sd > 0 ? 0.08 : 0), amp: 1.25, turn: sd * 0.30, nod: 0.10, ...th } }); }
    } else if (t < T.city) { // l'adolescence, à vélo
      const pd = (t - T.teen) * 0.95, k = P.lerp(0.90, 1.02, clamp((a - 12) / 6)), tl = 0.03 * S(t * 2.6); PE.bike(place(s, 0), yaw, k, '#2aa79b', s / 0.34 / k); info.hero = PE.human({ ...HERO, hair: hairOf(a), age: a, pos: place(s, 0), yaw, scarf: 1, look: LK.teen, pose: { type: 'bike', ph: pd, wind: 0.95, tilt: tl, ...th } });
      const wv = sm((t - T.leave + 0.30) / 0.3); // les parents courent à côté, puis s'arrêtent et font signe
      const PS = P.heroS(Math.min(t, T.leave - 0.45)) + 1.3 * sm((t - T.teen - 0.4) / 1.2) - 0.3 + (t > T.leave - 0.45 ? 1.1 * (1 - Math.exp(-(t - T.leave + 0.45) * 3)) : 0);
      if (t < T.leave + 1.8) for (const sd of [-1, 1]) { const run = 1 - sm((t - T.leave + 0.5) / 0.4), pos = place(PS + sd * 0.18, sd * lerp(1.02, 1.38, sm((t - T.teen) / 1.2))); const w2 = S(t * 11 + sd) * 0.13; PE.human({ age: 44, tall: sd < 0 ? 0.95 : 1.03, broad: sd < 0 ? 0.88 : 1.04, q: 115, skin: sd < 0 ? '#c98a68' : '#d39a78', hair: { style: sd < 0 ? 'bun' : 'short', col: sd < 0 ? '#4a2b18' : '#2a1a12', grey: 0.35 }, pos, yaw: P.smoothYaw(PS), look: sd < 0 ? LK.mum : LK.dad, hands: wv > 0.02 ? (sd < 0 ? [[lerp(-0.25, -0.34 + w2, wv), lerp(0.9, 2.02, wv), -0.14], null] : [null, [lerp(0.25, 0.36 + w2, wv), lerp(0.9, 2.15, wv), -0.14]]) : null, poles: [[-1, -0.2, 0], [1, -0.2, 0]], pose: { type: run > 0.05 ? 'walk' : 'stand', run: 0.8 * run, amp: run, ph: t * 1.55 + (sd > 0 ? 0.3 : 0), turn: -sd * 0.2 * wv, ...th } }); }
      // deux amis, à vélo eux aussi
      for (const [i, sd, lk, hr, sk, c, b0] of [[0, -1, LK.f1, { style: 'curly', col: '#17100c', grey: 0 }, '#7a4a30', '#f0a52a', 8.0], [1, 1, LK.f2, { style: 'pony', col: '#a5562a', grey: 0 }, '#eab896', '#d6457f', 8.35]]) { if (t < b0 - 0.6) continue; const inn = sm((t - b0 + 0.6) / 1.7), out = sm((t - 10.3) / 1.2), fs = s - 6.5 * (1 - inn) + inn * (1.5 - i * 0.6) + 0.35 * S(t * 1.3 + i * 2) + 5 * out, o = sd * (lerp(2.5, 0.98, sm(inn * 1.25)) + 1.5 * out ** 2), y = YA(fs) - sd * 0.35 * out; PE.bike(place(fs, o), y, 1.0, c, fs / 0.34); PE.human({ age: a, tall: 0.99 - 0.03 * i, q: 110, skin: sk, hair: hr, pos: place(fs, o), yaw: y, look: lk, pose: { type: 'bike', ph: pd * 0.96 + 0.3 + i * 0.35, turn: -sd * 0.35 * S(t * 1.1 + i) * inn, ...th } }); }
    } else if (t < T.fam) { // la ville sous la pluie : deux parapluies qui deviennent un seul
      const one = sm((t - T.one + 0.25) / 0.7), com = sm((t - T.meet + 0.35) / 1.0), off = -0.24 * com, pos = place(s, off), hh = [0.20 + 0.06 * one, 1.13, -0.23]; info.hero = PE.human({ ...HERO, hair: hairOf(a), age: a, pos, yaw, scarf: 1, look: LK.city, hands: [null, hh], poles: [null, [1, -1, 0.3]], pose: { type: 'walk', ph, wind: 0.42, turn: -0.42 * com * (0.6 + 0.4 * S(t * 2)), amp: 1.05, ...th } });
      PE.umbrella(pos, yaw, hh, '#e2a80f', 1 + 0.12 * one, 0.06 * S(t * 1.7) + 0.10 * one); info.umb = pos;
      if (t > T.meet - 0.6) { const o2 = lerp(2.0, lerp(0.95, 0.30, one), com), s2 = s - 0.9 * (1 - com), p2 = place(s2, o2), h2 = [0.22, 1.10, -0.22]; PE.human({ age: a - 1, tall: 0.95, broad: 0.88, q: 120, skin: '#e0a887', hair: { style: 'long', col: '#5a2c16', len: 0.1, grey: 0 }, pos: p2, yaw: yaw + 0.12 * (1 - com), look: LK.love, hands: one < 0.6 ? [null, h2] : null, poles: [null, [1, -1, 0.3]], pose: { type: 'walk', ph: ph + 0.5, turn: 0.42 * com, tilt: 0.16 * one, ...th } }); if (one < 0.98) PE.umbrella(p2, yaw, h2, '#c22436', 1 - one, 0); }
    } else family(t, s, a, ph, yaw, th, info);
    if (t >= T.child && t < T.leave + 1.8) { // le chien : chiot, puis il grandit
      const g = sm((t - T.child) / 5), k = lerp(0.62, 1.12, g) * sm((t - T.child) / 0.25), st = t > T.leave - 0.45, wz = sm((T.teen - 0.2 - t) / 1.0), ds = t < T.leave - 0.45 ? s + 1.0 + wz * (0.2 + 1.7 * sm((t - T.child) / 0.9)) + 0.4 * S(t * 1.5) - 0.8 * sm((t - T.teen + 0.8) / 1.6) : P.heroS(T.leave - 0.45) + 0.6 + 0.8 * (1 - Math.exp(-(t - T.leave + 0.45) * 3)), o = lerp(lerp(1.28, 1.95, sm((t - T.teen + 0.6) / 1.0)), 0.75 * C((t - T.child) * 2.3) + 0.1, wz); PE.dog({ pos: place(ds, -o), yaw: YA(ds) + 0.12 * S(t * 2) - 0.55 * wz * S((t - T.child) * 2.3), k: k * 1.15, time: t, ph: t * (st ? 0 : 2.6), still: st }); }
    if (t >= T.view - 1.2 && t < T.baby) ghosts(t); // toute sa vie, en silhouettes de lumière
    return info;
  }
  // la famille, puis la colline ; après le sommet, on reste là : c'est la caméra qui tourne
  function family(t, s, a, ph, yaw, th, info) {
    const stop = sm((t - 20.75) / 0.5), old = sm((a - 62) / 14), turnA = t > T.stop ? Math.PI * (sm((t - T.stop) / 1.05) + sm((t - 23.8) / 1.0)) : 0, lead = sm((t - T.fam) / 0.4), y = yaw + turnA, still = stop > 0.97, ty = still ? 'stand' : 'walk', amp = lerp(1.1, 0.8, old) * (1 - stop), step = sm((t - 23.9) / 0.6);
    const o = 0.52, fx = t < T.stop ? 1 : -1; // après le demi-tour, gauche et droite s'échangent : on tourne autour du milieu du couple
    const mid = P.at(s, 0), R = (x, z = 0) => { const p = [mid[0] + C(y) * x + S(y) * z, 0, mid[2] - S(y) * x + C(y) * z]; p[1] = W.hgt(p[0], -p[2]); return p; };
    const ca = t < T.stop ? clamp(P.lerp(1.2, 22, (t - T.fam) / (T.off - T.fam)), 1.2, 22) : 1, kH = PE.Hh(ca), go = sm((t - T.off) / 1.1), kid = t < T.off + 1.3;
    const gap = kid ? lerp(0.44, 0.50, clamp((ca - 1) / 12)) * (1 - 0.45 * go) : 0.27, hold = kid && ca < 13 ? 1 - sm((ca - 11.5) / 1.5) : 0, hy = Math.min(kH * 0.80, 0.88) + 0.03 * S(ph * 12.56), cane = sm((a - 70) / 4);
    const couple = kid ? 0 : sm((t - T.off - 1.3) / 0.4), hj = [0, 0.74, -0.02];
    info.hero = PE.human({ ...HERO, hair: hairOf(a), age: a, pos: R(-gap), yaw: y, scarf: 1, look: LK.dad2, hands: [cane > 0.05 ? [-0.30, 0.76, -0.16 + 0.10 * S(ph * 6.283) * amp] : null, hold > 0.3 ? [gap - 0.05 - kH * 0.10, hy, -0.02] : couple > 0.2 ? [gap - 0.02, 0.74, -0.03] : null], poles: [[-1, -0.3, 0.6], [1, -0.4, 0.5]], pose: { type: ty, ph, amp, wind: lerp(0.5, 0.62, old), turn: kid ? -0.3 * hold : -0.12, nod: kid ? 0.14 * hold : 0, ...th } });
    if (cane > 0.05) { const x = -0.30, z = -0.16 + 0.10 * S(ph * 6.283) * amp; PE.frame(R(-gap), y); PE.tube([x, 0.0, z - 0.05], [x, 0.76, z], 0.013, 0.015, [0.16, 0.07, 0.03], 0, 8); PE.tube([x, 0.765, z - 0.055], [x, 0.765, z + 0.055], 0.017, 0.017, [0.16, 0.07, 0.03], 0, 8); }
    PE.human({ age: a - 1, tall: 0.95, broad: 0.88, q: 120, skin: '#e0a887', hair: { style: 'long', col: '#5a2c16', len: -0.12 * old }, pos: R(gap), yaw: y, look: LK.love2, hands: [hold > 0.3 ? [-(gap - 0.05 - kH * 0.10), hy, -0.02] : couple > 0.2 ? [-(gap - 0.02), 0.74, -0.03] : null, null], poles: [[-1, -0.4, 0.5], [1, -0.4, 0.5]], pose: { type: ty, ph: ph + 0.5, amp, turn: kid ? 0.3 * hold : 0.18, nod: kid ? 0.14 * hold : 0, tilt: couple * 0.12 * stop, ...th } });
    if (kid && t < T.stop) { const ahead = 0.12 * lead + 9 * go * go + 3 * go, pk = P.at(s + ahead, 0.0); pk[1] = W.hgt(pk[0], -pk[2]); const ky = P.smoothYaw(s + ahead), hs = [[-kH * 0.10 - 0.03, hy - 0.02, 0.10], [kH * 0.10 + 0.03, hy - 0.02, 0.10]];
      if (go > 0.02) PE.bike(pk, ky, 1.0, '#e6b03a', (s + ahead) / 0.34);
      PE.human({ age: ca, tall: lerp(1, 0.97, lead), broad: 0.95, q: 115, skin: '#d99f7e', hair: { style: ca < 3 ? 'baby' : 'pony', col: '#4a2716', grey: 0 }, pos: pk, yaw: ky, look: ca < 12 ? LK.son : LK.son2, hands: hold > 0.3 ? hs : null, poles: [[-1, -0.5, 0.3], [1, -0.5, 0.3]], pose: go > 0.02 ? { type: 'bike', ph: t * 1.3, ...th } : { type: ca < 3 ? 'baby' : 'walk', run: ca < 11 ? 0.45 : 0.1, ph: ca < 11 ? t / 0.6 : ph, ...th } }); }
    if (t > T.view + 0.6) babyIn(t, th, info);
  }
  // le nouveau bébé : debout à côté d'eux, puis son premier pas (même pose que l'image 0)
  function babyIn(t, th, info) { const u = t - P.DUR, s = P.babyS(t), go = sm((t - T.baby + 0.1) / 0.35); const h = PE.human({ ...HERO, hair: hairOf(1), age: 1, pos: place(s, 0), yaw: 0, scarf: 1, look: LK.baby, pose: { type: 'baby', ph: P.phase(u + 1.2), amp: go, wind: 0.45, tilt: 0.10 * S(u * 3.1), turn: 0.10 * S(u * 2.1), time: u } }); if (t >= T.down) info.hero = h; }
  // les âges de la vie, là où ils ont été vécus
  const GH = [[1, 1.4], [7, 4.6], [15, 9.0], [21, 11.2], [28, 14.0], [40, 16.2], [52, 17.9], [64, 19.3]].map(([a, x]) => [a, P.heroS(x)]);
  function ghosts(t) { const k0 = sm((t - T.view + 0.9) / 1.2); for (const [i, [a, s]] of GH.entries()) { const on = sm((t - (T.view - 0.35 + (GH.length - 1 - i) * 0.13)) / 0.35); if (on <= 0) continue; const k = on * lerp(2.6, 1.6, i / 7), ph = t / 1.2 + i * 0.37, pos = place(s, 0), yaw = P.smoothYaw(s); 
      if (a === 15) PE.bike(pos, yaw, k, '#ffcc66', t * 3); PE.human({ age: a, pos, yaw, k, q: 60, glow: 1, look: outfit(a), hair: hairOf(a), pose: { type: a === 15 ? 'bike' : a === 1 ? 'baby' : 'walk', ph, time: t } }); if (a === 28 || a === 40 || a === 52 || a === 64) PE.human({ age: a, tall: 0.95, pos: place(s, 0.62 * k), yaw, k, q: 60, glow: 1, look: LK.love2, hair: { style: 'long' }, pose: { type: 'walk', ph: ph + 0.5, time: t } }); if (a === 7) for (const sd of [-1, 1]) PE.human({ age: 33, pos: place(s, sd * 0.65 * k), yaw, k, q: 60, glow: 1, look: sd < 0 ? LK.mum : LK.dad, hair: { style: 'short' }, pose: { type: 'walk', ph: ph / 2, time: t } }); if (a === 40) PE.human({ age: 5, pos: place(s + 0.3, 0.31 * k), yaw, k, q: 60, glow: 1, look: LK.kid, hair: { style: 'short' }, pose: { type: 'walk', ph: ph * 2, time: t } }); } }
  window.CAST = { build, GH, place };
})();
