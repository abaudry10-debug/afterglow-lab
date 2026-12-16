// Le décor et les oiseaux de « Pick a bird », dessinés en code (Canvas 2D) : ciel de nuit, aurore, montagnes et
// ville au loin, colonnes de cristal, eau qui reflète tout, oiseaux en origami lumineux, traînées, éclats de plumes.
// Aucune image extérieure. window.ART.draw(ctx, r, opt) dessine la course à l'heure r.
(function () {
  const S = window.FLIGHT, P = window.PLAN;
  const W = 1080, H = 1920;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = Math.imul(n, 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const A = {};

  // ---------- les couches fixes (dessinées une fois) ----------
  let SKY, STARS, AURORA, MOUNT, CITY, GLOW = [], GLOW_W;
  const TILE = 2160;
  A.init = () => {
    // le ciel : indigo profond en haut, violet puis un liseré sarcelle à l'horizon
    SKY = mk(W, H); { const o = SKY.getContext('2d'); const g = o.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#04030d'); g.addColorStop(0.25, '#0a0726'); g.addColorStop(0.55, '#1b0f45'); g.addColorStop(0.75, '#2a1457'); g.addColorStop(0.83, '#14304f'); g.addColorStop(1, '#050712');
      o.fillStyle = g; o.fillRect(0, 0, W, H); }
    // les étoiles (tuile de 2160 px, défile très lentement)
    STARS = mk(TILE, 1400); { const o = STARS.getContext('2d');
      for (let i = 0; i < 900; i++) { const x = hash(i * 3 + 1) * TILE, y = hash(i * 3 + 2) ** 1.4 * 1400, s = hash(i * 3 + 3);
        o.fillStyle = `rgba(${200 + s * 55},${210 + s * 45},255,${0.25 + s * 0.6})`; o.fillRect(x, y, s > 0.93 ? 3 : s > 0.6 ? 2 : 1.2, s > 0.93 ? 3 : s > 0.6 ? 2 : 1.2);
        if (s > 0.97) { const g = o.createRadialGradient(x + 1.5, y + 1.5, 0, x + 1.5, y + 1.5, 14); g.addColorStop(0, 'rgba(190,220,255,0.5)'); g.addColorStop(1, 'rgba(190,220,255,0)'); o.fillStyle = g; o.fillRect(x - 14, y - 14, 30, 30); } } }
    // l'aurore : des rideaux verticaux verts et violets, en tuile
    AURORA = mk(TILE, 900); { const o = AURORA.getContext('2d'); o.globalCompositeOperation = 'lighter';
      for (let band = 0; band < 3; band++) {
        const base = 260 + band * 140, amp = 90 + band * 30, hueA = [150, 175, 285][band];
        for (let x = 0; x < TILE; x += 3) {
          const u = (x / TILE) * Math.PI * 2;
          const y = base + Math.sin(u * 2 + band) * amp + Math.sin(u * 5 + band * 2) * amp * 0.35;
          const k = 0.5 + 0.5 * Math.sin(u * 3 + band * 1.7), len = 220 + 160 * k;
          const g = o.createLinearGradient(0, y - len, 0, y + 30);
          g.addColorStop(0, `hsla(${hueA + 40},90%,60%,0)`); g.addColorStop(0.7, `hsla(${hueA},95%,60%,${0.05 + 0.07 * k})`); g.addColorStop(0.95, `hsla(${hueA - 20},100%,70%,${0.12 + 0.12 * k})`); g.addColorStop(1, `hsla(${hueA - 20},100%,70%,0)`);
          o.fillStyle = g; o.fillRect(x, y - len, 3, len + 30);
        } } }
    // montagnes lointaines (tuile)
    MOUNT = mk(TILE, 420); { const o = MOUNT.getContext('2d'); const g = o.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, '#2b1d5e'); g.addColorStop(1, '#120b2c');
      o.fillStyle = g; o.beginPath(); o.moveTo(0, 420);
      for (let x = 0; x <= TILE; x += 6) { const u = (x / TILE) * Math.PI * 2; o.lineTo(x, 190 - 90 * Math.sin(u * 3 + 1) * Math.sin(u * 2) - 40 * Math.sin(u * 11) - 18 * Math.sin(u * 23)); }
      o.lineTo(TILE, 420); o.fill();
      // neige rose sur les crêtes
      o.globalCompositeOperation = 'source-atop'; const g2 = o.createLinearGradient(0, 60, 0, 200); g2.addColorStop(0, 'rgba(255,140,220,0.35)'); g2.addColorStop(1, 'rgba(255,140,220,0)'); o.fillStyle = g2; o.fillRect(0, 0, TILE, 420); }
    // la ville au bord de l'eau : tours et fenêtres allumées (tuile)
    CITY = mk(TILE, 360); { const o = CITY.getContext('2d');
      let x = 0, i = 0;
      while (x < TILE) { const w = 40 + hash(i * 7 + 1) * 70, h = 60 + hash(i * 7 + 2) ** 2 * 280; const top = 360 - h;
        const g = o.createLinearGradient(0, top, 0, 360); g.addColorStop(0, '#1a1240'); g.addColorStop(1, '#0a0820'); o.fillStyle = g; o.fillRect(x, top, w - 4, h);
        if (hash(i * 7 + 3) > 0.7) { o.fillStyle = `hsla(${hash(i) > 0.5 ? 320 : 190},100%,65%,0.9)`; o.fillRect(x + w / 2 - 3, top - 26, 2, 26); o.fillRect(x + w / 2 - 6, top - 28, 8, 4); }
        for (let wy = top + 10; wy < 350; wy += 14) for (let wx = x + 6; wx < x + w - 12; wx += 11) if (hash(i * 131 + wy * 7 + wx) > 0.62) {
          const hh = hash(wx * 3 + wy); o.fillStyle = hh > 0.85 ? 'rgba(120,230,255,0.85)' : hh > 0.6 ? 'rgba(255,120,210,0.7)' : 'rgba(255,214,150,0.75)'; o.fillRect(wx, wy, 5, 7); }
        x += w; i++; } }
    // les halos des oiseaux : un dégradé par teinte
    GLOW_W = 128;
    for (let i = 0; i < 100; i++) { const c = mk(GLOW_W, GLOW_W), o = c.getContext('2d'), h = P.HUES[i];
      const g = o.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, `hsla(${h},100%,75%,0.75)`); g.addColorStop(0.25, `hsla(${h},100%,62%,0.32)`); g.addColorStop(1, `hsla(${h},100%,55%,0)`);
      o.fillStyle = g; o.fillRect(0, 0, GLOW_W, GLOW_W); GLOW.push(c); }
    A.WHITE_GLOW = mk(256, 256); { const o = A.WHITE_GLOW.getContext('2d'); const g = o.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.2, 'rgba(255,240,210,0.45)'); g.addColorStop(1, 'rgba(255,220,180,0)'); o.fillStyle = g; o.fillRect(0, 0, 256, 256); }
  };
  const tiled = (o, img, off, y, alpha = 1) => { const x0 = -(((off % TILE) + TILE) % TILE); o.globalAlpha = alpha; o.drawImage(img, x0, y); o.drawImage(img, x0 + TILE, y); o.globalAlpha = 1; };

  // ---------- la teinte des colonnes : du cyan au magenta le long du parcours ; 49 en rouge, 50 en or ----------
  A.gateHue = (i) => (i === 48 ? 355 : i === 49 ? 45 : 190 + 120 * (0.5 + 0.5 * Math.sin(i * 0.55)));

  // ---------- un oiseau en origami ----------
  // ph : temps depuis le dernier battement (s) ; tilt : inclinaison (rad) ; s : taille
  A.bird = (o, x, y, hue, ph, tilt, s = 1, alpha = 1) => {
    // l'aile s'abat en 0,08 s puis remonte doucement
    const down = ph < 0.08 ? ph / 0.08 : Math.max(0, 1 - (ph - 0.08) / 0.32);
    const wing = lerp(-1, 0.85, down); // -1 : aile levée ; 0,85 : aile basse
    o.save(); o.translate(x, y); o.rotate(tilt); o.scale(s, s); o.globalAlpha = alpha;
    const L = `hsl(${hue},100%,82%)`, M = `hsl(${hue},95%,62%)`, D = `hsl(${hue},80%,40%)`;
    // aile du fond
    o.fillStyle = D; o.beginPath(); o.moveTo(-4, -2); o.lineTo(10, -3); o.lineTo(-2 + 6 * wing, -26 * wing - 4); o.closePath(); o.fill();
    // corps : deux facettes
    o.fillStyle = M; o.beginPath(); o.moveTo(-24, -3); o.lineTo(6, -9); o.lineTo(24, -2); o.lineTo(4, 7); o.closePath(); o.fill();
    o.fillStyle = L; o.beginPath(); o.moveTo(-24, -3); o.lineTo(6, -9); o.lineTo(24, -2); o.closePath(); o.fill();
    // queue en éventail
    o.fillStyle = D; o.beginPath(); o.moveTo(-18, -2); o.lineTo(-32, -12); o.lineTo(-28, 2); o.closePath(); o.fill();
    // bec et œil
    o.fillStyle = '#fff6d8'; o.beginPath(); o.moveTo(24, -2); o.lineTo(32, 1); o.lineTo(22, 2); o.closePath(); o.fill();
    o.fillStyle = '#ffffff'; o.beginPath(); o.arc(14, -4, 2.6, 0, 6.283); o.fill();
    // aile de devant
    o.fillStyle = L; o.beginPath(); o.moveTo(-8, -3); o.lineTo(12, -4); o.lineTo(-6 + 10 * wing, -34 * wing - 2); o.closePath(); o.fill();
    o.fillStyle = M; o.beginPath(); o.moveTo(-8, -3); o.lineTo(2, -3.5); o.lineTo(-6 + 10 * wing, -34 * wing - 2); o.closePath(); o.fill();
    o.restore();
  };

  // ---------- le monde à l'heure r ----------
  // opt : { R (vols), cam: { z, cx, cy } (zoom autour d'un point), dim (0-1 : autres oiseaux pâlis), focus (n° d'oiseau),
  //         map (fonction qui peint le cerveau, appelée entre les colonnes et les oiseaux), shakeX, shakeY, T (heure du clip) }
  A.draw = (o, r, opt) => {
    const R = opt.R, scroll = P.scroll(r), T = opt.T ?? 0;
    o.save();
    // le ciel et le lointain ne zooment presque pas
    o.drawImage(SKY, 0, 0);
    tiled(o, STARS, scroll * 0.02, 0, 0.9);
    o.globalCompositeOperation = 'lighter';
    const sh = 0.75 + 0.25 * Math.sin(T * 1.3);
    tiled(o, AURORA, scroll * 0.05 + T * 12, 160, sh);
    o.globalCompositeOperation = 'source-over';
    tiled(o, MOUNT, scroll * 0.12, 1040, 1);
    tiled(o, CITY, scroll * 0.3, 1250, 1);
    // brume à l'horizon
    { const g = o.createLinearGradient(0, 1380, 0, 1620); g.addColorStop(0, 'rgba(60,30,120,0)'); g.addColorStop(1, 'rgba(90,50,160,0.45)'); o.fillStyle = g; o.fillRect(0, 1380, W, 240); }

    // la caméra du jeu (zoom, secousse)
    const cam = opt.cam ?? { z: 1, cx: W / 2, cy: H / 2 };
    o.translate(cam.cx + (opt.shakeX ?? 0), cam.cy + (opt.shakeY ?? 0)); o.scale(cam.z, cam.z); o.translate(-cam.cx, -cam.cy);

    drawPlay(o, r, opt, scroll, T, false);
    o.restore();

    // l'eau : le reflet de la zone de jeu, retourné, ondulé, assombri
    reflect(o, opt);
  };

  let PLAYBUF = null;
  function drawPlay(o, r, opt, scroll, T) {
    const R = opt.R;
    // le plafond d'énergie
    o.save(); o.globalCompositeOperation = 'lighter';
    { const g = o.createLinearGradient(0, S.TOP - 30, 0, S.TOP + 26); g.addColorStop(0, 'rgba(120,200,255,0)'); g.addColorStop(0.55, 'rgba(120,200,255,0.25)'); g.addColorStop(0.6, 'rgba(200,240,255,0.9)'); g.addColorStop(0.66, 'rgba(120,200,255,0.25)'); g.addColorStop(1, 'rgba(120,200,255,0)'); o.fillStyle = g; o.fillRect(-200, S.TOP - 30, W + 400, 56); }
    o.restore();
    // les colonnes visibles
    const first = Math.max(0, Math.floor((scroll - 400) / S.SP) - 1);
    for (let i = first; i < S.NG && i < first + 5; i++) gate(o, i, S.GATES[i].x - scroll, r, opt, T);
    // la ligne d'arrivée après la 50e porte
    { const fx = S.GATES[S.NG - 1].x + S.GW + 120 - scroll; if (fx > -200 && fx < W + 200) finishLine(o, fx, T); }
    // le cerveau peint (entre les colonnes et les oiseaux)
    if (opt.map) opt.map(o, r, scroll);
    // les oiseaux : morts (débris), traînées, halos, corps
    const dim = opt.dim ?? 0, focus = opt.focus ?? -1;
    for (const b of R.birds) if (b.cause && b.cause !== 'finish' && r >= b.end) debris(o, b, r, scroll);
    o.save(); o.globalCompositeOperation = 'lighter';
    for (const b of R.birds) { if (b.cause && b.cause !== 'finish' && r >= b.end) continue; trail(o, b, r, b.i === focus ? 1 : 1 - dim * 0.8); }
    for (const b of R.birds) { if (b.cause && b.cause !== 'finish' && r >= b.end) continue;
      const y = birdY(b, r), a = b.i === focus ? 1 : 1 - dim * 0.75, gs = b.i === focus ? 1.5 : 1;
      o.globalAlpha = a * 0.55; o.drawImage(GLOW[b.i], birdX(b, r) - 64 * gs, y - 64 * gs, 128 * gs, 128 * gs); }
    o.restore(); o.globalAlpha = 1;
    // le gagnant passe devant les autres
    const order = R.birds.filter((b) => !(b.cause && b.cause !== 'finish' && r >= b.end)).sort((a, b) => (a.i === focus) - (b.i === focus));
    for (const b of order) {
      const y = birdY(b, r), vy = (birdY(b, r + 0.01) - birdY(b, r - 0.01)) / 0.02;
      const tilt = clamp(vy / 1400, -0.6, 1) * 0.75;
      A.bird(o, birdX(b, r), y, P.HUES[b.i], P.sinceFlap(b, r), tilt, b.i === focus ? 1.7 : 1.4, b.i === focus ? 1 : 1 - dim * 0.7);
    }
    // éclats (au-dessus de tout)
    o.save(); o.globalCompositeOperation = 'lighter';
    for (const b of R.birds) if (b.cause && b.cause !== 'finish' && r >= b.end && r < b.end + 1.6) burst(o, b, r, scroll);
    o.restore();
  }
  // après l'arrivée, le gagnant s'envole (vol de parade, hors course : l'entraînement s'arrête à la ligne)
  const birdX = (b, r) => (b.done && r > b.end ? S.BX + Math.min(260, (r - b.end) * 90) : S.BX);
  const birdY = (b, r) => {
    if (b.done && r > b.end) { const u = r - b.end; return b.yEnd - 120 * (1 - Math.exp(-u * 0.9)) - 14 * Math.sin(u * 5) * Math.min(1, u); }
    return P.yAt(b, r);
  };
  A.birdPos = (b, r) => [birdX(b, r), birdY(b, r)];
  function trail(o, b, r, a) {
    const N = 14, span = 0.3, x0 = birdX(b, r);
    o.strokeStyle = `hsla(${P.HUES[b.i]},100%,60%,${0.16 * a})`; o.lineCap = 'round';
    o.lineWidth = 6; o.beginPath();
    for (let k = 0; k <= N; k++) { const rk = r - (span * k) / N; if (rk < 0) break; const x = x0 - (r - rk) * S.V, y = birdY(b, rk); k ? o.lineTo(x, y) : o.moveTo(x, y); }
    o.stroke();
    o.strokeStyle = `hsla(${P.HUES[b.i]},100%,72%,${0.28 * a})`; o.lineWidth = 2; o.stroke();
  }
  // le crash : le corps tombe en tournoyant et part avec le décor
  function debris(o, b, r, scroll) {
    const u = r - b.end; if (u > 2.5) return;
    const x = S.BX - u * S.V * 0.85, y = b.yEnd + b.vyEnd * 0.3 * u + 0.5 * 2400 * u * u;
    if (y > S.BOTTOM + 40) return;
    o.save(); o.globalAlpha = clamp(1 - u / 2.5) * 0.85; A.bird(o, x, y, P.HUES[b.i], 0.2, u * 9 * (hash(b.i) > 0.5 ? 1 : -1), 1.1); o.restore();
  }
  // l'éclat : flash, anneau, plumes
  function burst(o, b, r, scroll) {
    const u = r - b.end, h = P.HUES[b.i], x0 = S.BX - u * S.V * 0.5, y0 = b.yEnd;
    if (u < 0.2) { const k = (1 - u / 0.2) * 0.35; o.globalAlpha = k; o.drawImage(GLOW[b.i], x0 - 90, y0 - 90, 180, 180); o.globalAlpha = 1; }
    const rr = 20 + u * 300; o.strokeStyle = `hsla(${h},100%,75%,${clamp(0.45 - u * 1.2)})`; o.lineWidth = 3 * clamp(1 - u * 2) + 1; o.beginPath(); o.arc(x0, y0, rr, 0, 6.283); o.stroke();
    for (let k = 0; k < 16; k++) {
      const a = hash(b.i * 97 + k) * 6.283, sp = 200 + hash(b.i * 31 + k) * 520, life = 0.7 + hash(b.i * 13 + k) * 0.9; if (u > life) continue;
      const px = x0 + Math.cos(a) * sp * u - S.V * 0.3 * u, py = y0 + Math.sin(a) * sp * u + 900 * u * u, al = clamp(1 - u / life);
      o.save(); o.translate(px, py); o.rotate(a + u * 12 * (k % 2 ? 1 : -1)); o.fillStyle = `hsla(${h},100%,${65 + 20 * (k % 3) / 2}%,${al})`;
      o.beginPath(); o.moveTo(-9, 0); o.lineTo(9, -3); o.lineTo(6, 3); o.closePath(); o.fill(); o.restore();
    }
  }
  // une porte : deux colonnes de cristal
  function gate(o, i, x, r, opt, T) {
    if (x > W + 50 || x + S.GW < -60) return;
    const g = S.GATES[i], top = g.c - S.GAP / 2, bot = g.c + S.GAP / 2, h = A.gateHue(i), hl = opt.highlight === i ? 1 : 0;
    const passedBy = opt.leaderGates ?? 0, pulse = i < passedBy ? 0 : 0;
    for (const [y0, y1, capY, dir] of [[S.TOP - 20, top, top, -1], [bot, S.BOTTOM + 30, bot, 1]]) {
      // le corps : du verre sombre, plus clair sur les bords
      const gr = o.createLinearGradient(x, 0, x + S.GW, 0);
      gr.addColorStop(0, `hsla(${h},90%,70%,0.55)`); gr.addColorStop(0.12, `hsla(${h},70%,25%,0.55)`); gr.addColorStop(0.5, `hsla(${h},70%,18%,0.78)`); gr.addColorStop(0.88, `hsla(${h},70%,25%,0.55)`); gr.addColorStop(1, `hsla(${h},90%,70%,0.55)`);
      o.fillStyle = gr; o.fillRect(x, y0, S.GW, y1 - y0);
      // reflets intérieurs : facettes en diagonale qui glissent
      o.save(); o.beginPath(); o.rect(x, y0, S.GW, y1 - y0); o.clip(); o.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 6; k++) { const yy = ((k * 230 + i * 97 + T * 60) % 1400) + S.TOP - 100; o.fillStyle = `hsla(${h},100%,80%,0.07)`; o.beginPath(); o.moveTo(x, yy); o.lineTo(x + S.GW, yy - 70); o.lineTo(x + S.GW, yy - 40); o.lineTo(x, yy + 30); o.fill(); }
      o.restore();
      // les arêtes de néon (halo large + trait vif)
      o.save(); o.globalCompositeOperation = 'lighter';
      for (const [lw, al] of [[22, 0.08], [10, 0.18], [4, 0.6], [1.5, 1]]) {
        o.strokeStyle = `hsla(${h},100%,${al === 1 ? 88 : 65}%,${al * (1 + hl * 0.6)})`; o.lineWidth = lw;
        o.beginPath(); o.moveTo(x, y0); o.lineTo(x, y1); o.moveTo(x + S.GW, y0); o.lineTo(x + S.GW, y1); o.stroke();
      }
      // le chapiteau : une barre lumineuse au bord de l'ouverture
      const cy = capY + (dir < 0 ? -16 : 0);
      o.fillStyle = `hsla(${h},100%,60%,0.35)`; o.fillRect(x - 14, cy - 10, S.GW + 28, 36);
      o.fillStyle = `hsla(${h},100%,75%,0.9)`; o.fillRect(x - 10, cy, S.GW + 20, 16);
      o.fillStyle = 'rgba(255,255,255,0.95)'; o.fillRect(x - 10, dir < 0 ? cy + 13 : cy, S.GW + 20, 3);
      o.restore();
    }
    // le champ de l'ouverture : de fines particules qui montent
    o.save(); o.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 10; k++) { const px = x + 10 + hash(i * 50 + k) * (S.GW - 20), py = bot - ((hash(i * 77 + k) * S.GAP + T * (40 + 30 * hash(k))) % S.GAP);
      o.fillStyle = `hsla(${h},100%,80%,${0.25 + 0.3 * hash(k + i)})`; o.fillRect(px, py, 2, 6); }
    o.restore();
    // le numéro de la porte, gravé sur la colonne du bas
    if (opt.numbers !== false) {
      o.save(); o.font = `800 ${i >= 48 ? 40 : 30}px "Inter Display", Inter, sans-serif`; o.textAlign = 'center'; o.textBaseline = 'top';
      o.fillStyle = i === 48 ? 'rgba(255,120,120,0.95)' : i === 49 ? 'rgba(255,220,120,0.95)' : `hsla(${h},100%,85%,0.6)`;
      o.fillText(String(i + 1), x + S.GW / 2, bot + 36); o.restore();
    }
  }
  function finishLine(o, x, T) {
    o.save(); o.globalCompositeOperation = 'lighter';
    for (let y = S.TOP; y < S.BOTTOM; y += 40) { const k = ((y / 40) | 0) % 2; o.fillStyle = k ? 'rgba(255,215,120,0.55)' : 'rgba(255,255,255,0.25)'; o.fillRect(x - 6, y, 12, 40); }
    const g = o.createLinearGradient(x - 60, 0, x + 60, 0); g.addColorStop(0, 'rgba(255,200,90,0)'); g.addColorStop(0.5, 'rgba(255,200,90,0.25)'); g.addColorStop(1, 'rgba(255,200,90,0)');
    o.fillStyle = g; o.fillRect(x - 60, S.TOP, 120, S.BOTTOM - S.TOP);
    o.restore();
  }
  // l'eau : on recopie la bande du dessus, à l'envers, par tranches ondulées
  function reflect(o, opt) {
    const y0 = S.BOTTOM, hgt = H - y0, T = opt.T ?? 0, cv = o.canvas;
    if (!PLAYBUF) PLAYBUF = mk(W, hgt);
    const b = PLAYBUF.getContext('2d'); b.clearRect(0, 0, W, hgt);
    b.save(); b.translate(0, hgt); b.scale(1, -1); b.drawImage(cv, 0, y0 - hgt, W, hgt, 0, 0, W, hgt); b.restore();
    // l'eau elle-même
    const g = o.createLinearGradient(0, y0, 0, H); g.addColorStop(0, '#0d0a2a'); g.addColorStop(1, '#030308'); o.fillStyle = g; o.fillRect(0, y0, W, hgt);
    for (let y = 0; y < hgt; y += 4) {
      const k = y / hgt, off = Math.sin(y * 0.12 + T * 3) * (2 + 8 * k);
      o.globalAlpha = 0.42 * (1 - k) ** 1.4; o.drawImage(PLAYBUF, 0, y, W, 4, off, y0 + y, W, 4);
    }
    o.globalAlpha = 1;
    // la ligne de l'eau, qui brille
    o.save(); o.globalCompositeOperation = 'lighter'; o.fillStyle = 'rgba(160,140,255,0.5)'; o.fillRect(0, y0, W, 2);
    const g2 = o.createLinearGradient(0, y0 - 14, 0, y0 + 14); g2.addColorStop(0, 'rgba(140,120,255,0)'); g2.addColorStop(0.5, 'rgba(140,120,255,0.25)'); g2.addColorStop(1, 'rgba(140,120,255,0)'); o.fillStyle = g2; o.fillRect(0, y0 - 14, W, 28);
    o.restore();
  }
  window.ART = A;
})();
