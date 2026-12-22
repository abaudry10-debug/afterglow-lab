// Le moteur des versions 6 à 20 (WebGL2) : le dragon animé, le décor, les particules, les passes d'image, et l'onde qui compose deux versions.
(function () {
  const S = window.WORLD, D = window.DRAGON, P0 = window.PLAN, X = window.SHADERS, G = window.GLX, { clamp, sm, lerp } = P0, { M4, norm, cross, prog, set, tex, use, mkTex, fbo, target } = G;
  const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), DAY = norm([-0.55, 0.72, 0.50]);
  const dirOf = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)], ECL = dirOf(1.30, 0.42), ECL20 = dirOf(1.51, 0.49); // l'éclipse : derrière le dragon, vue de la caméra
  let gl, W, H, cv2, c2; const PR = {}, B = {}, T = {}, F = {}; const SMAX = 1500;
  const quad = () => { gl.bindVertexArray(B.quad); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  function geo(m, dyn) { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.verts, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36], [4, 3, 44]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 56, o); });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, vb, n: m.idx.length }; }

  async function init(canvas, scale = 1) {
    canvas.width = 1080; canvas.height = 1920; gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }); G.ctx(gl); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
    W = Math.round(1080 * scale); H = Math.round(1920 * scale); cv2 = document.createElement('canvas'); cv2.width = 1080; cv2.height = 1920; c2 = cv2.getContext('2d', { willReadFrequently: true });
    B.quad = gl.createVertexArray(); gl.bindVertexArray(B.quad); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    Object.assign(PR, { mesh: prog(X.VS, X.FS), lava: prog(X.VS, X.FS_LAVA), sky: prog(X.VQ, X.FS_SKY), cloud: prog(X.VQ, X.FS_CLOUD), sp: prog(X.VS_SP, X.FS_SP), rays: prog(X.VQ, G.FS_RAYS), down: prog(X.VQ, G.FS_DOWN), up: prog(X.VQ, G.FS_UP), final: prog(X.VQ, X.FS_FINAL), comp: prog(X.VQ, X.FS_COMP) });
    for (const k of ['toy', 'rock', 'terrain', 'lava', 'falls', 'ruins', 'dog']) B[k] = geo(S[k]); for (const k of ['body', 'head', 'jaw', 'horns', 'teeth', 'jteeth', 'eyes', 'voxel']) B['d_' + k] = geo(D[k]); B.wings = geo(D.wings({ open: 1 }), true);
    { B.sp = gl.createVertexArray(); gl.bindVertexArray(B.sp); const a = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, a); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); B.spb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, B.spb); gl.bufferData(gl.ARRAY_BUFFER, SMAX * 32, gl.DYNAMIC_DRAW); for (const l of [1, 2]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, (l - 1) * 16); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null); }
    const HF = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], half = (d) => [Math.round(W / d), Math.round(H / d)], L8 = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    T.hdr = mkTex(W, H, ...HF, gl.LINEAR); F.hdr = fbo(T.hdr, true); T.rays = mkTex(...half(4), ...HF, gl.LINEAR); F.rays = fbo(T.rays);
    T.bl = [2, 4, 8, 16, 32, 64].map((d) => mkTex(...half(d), ...HF, gl.LINEAR)); F.bl = T.bl.map((t) => fbo(t)); T.bu = [2, 4, 8, 16, 32].map((d) => mkTex(...half(d), ...HF, gl.LINEAR)); F.bu = T.bu.map((t) => fbo(t));
    T.out = [0, 1].map(() => mkTex(W, H, ...L8, gl.LINEAR)); F.out = T.out.map((t) => fbo(t)); T.flat = [0, 1].map(() => mkTex(1080, 1920, ...L8, gl.LINEAR)); T.none = mkTex(1, 1, ...L8, gl.NEAREST);
    { const N = 2560, mk = (n) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, n, n); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, n > 1 ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, n > 1 ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); return { t, w: n, h: n }; }; T.sh = mk(N); T.shNo = mk(1); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, T.sh.t, 0); gl.drawBuffers([gl.NONE]); F.sh = { f, w: N, h: N }; }
    { const w = 4096, h = 640; T.clouds = mkTex(w, h, ...HF, gl.LINEAR, null, gl.REPEAT); target(fbo(T.clouds)); const p = use(PR.cloud); set(p, { uV: 13, uSun: ECL, uCam: [0, 0, 0], uTime: 0, uDark: 0, uFlash: 0, uRot: 0 }); tex(p, 'uClouds', T.none); gl.disable(gl.DEPTH_TEST); gl.enable(gl.SCISSOR_TEST); const px = new Float32Array(4); for (let x = 0; x < w; x += 512) { gl.scissor(x, 0, 512, h); quad(); gl.readPixels(x, 0, 1, 1, gl.RGBA, gl.FLOAT, px); await new Promise((r) => setTimeout(r)); } gl.disable(gl.SCISSOR_TEST); }
  }
  function camera(t, v) { const c = P0.cam(t, v), L = M4.look(c.pos, c.target, [0, 1, 0]), pr = M4.persp(c.fov, W / H, 0.25, 9000), ty = Math.tan(c.fov / 2); return { ...c, L, VP: M4.mul(pr, L.m), tan: [ty * W / H, ty] }; }
  const project = (VP, p) => { const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [(VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w * 0.5 + 0.5, (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w * 0.5 + 0.5, w]; };
  const draw = (pr, g, o = {}) => { gl.bindVertexArray(g.vao); set(pr, { uModel: o.model ?? ID, uSkin: o.skin ? 1 : 0 }); gl.drawElements(gl.TRIANGLES, o.n ?? g.n, gl.UNSIGNED_INT, (o.i0 ?? 0) * 4); };
  const h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

  // ── ce que fait le dragon à l'instant t : pose, gueule, ailes, lueur ──
  const TR = -1, HZ = 0.42;
  const dr20 = (t) => sm((t - P0.ROAR + 0.12) / 0.22) * (1 - sm((t - 20.75) / 0.35));
  function dragon(t, v) {
    const b = P0.boss(t, v), s = b.since, v20 = v === 20, r = (a, c, d) => sm((t - a) / c) * (1 - sm((t - d) / 0.35));
    const cry = v20 ? r(P0.ROAR - 0.12, 0.22, 20.75) : v >= 8 ? sm((s - 0.08) / 0.12) * (1 - sm((s - 0.62) / 0.3)) * lerp(0.55, 1, (v - 8) / 11) : 0;
    const fire = v === 16 || v === 17 || v === 18 || v === 19 ? sm((s - 0.16) / 0.1) * (1 - sm((s - 0.66) / 0.14)) : 0, lunge = v20 ? sm((t - 20.95) / 1.1) : 0;
    const o = { t, wave: 1, low: 0.05 * b.rec + 0.03 * Math.sin(t * 1.3), high: 0.10 * cry + 0.05 * b.rec, hz: 0.34 * cry + 0.18 * b.rec, yaw: 0.10 * Math.sin(t * 0.9), hy: 0.10 * Math.sin(t * 1.4 + 1), hx: 0.05 * Math.sin(t * 1.1), jaw: 0.06 + 0.62 * cry };
    if (v >= 13 && !v20) { o.high -= 0.10; o.hz -= 0.02; }
    if (fire) { o.hz = lerp(o.hz, -0.42, fire); o.high = lerp(o.high, -0.16, fire); o.jaw = lerp(o.jaw, 0.62, fire); o.yaw *= 0.3; o.hy *= 0.2; }
    if (v20) { const a = sm((t - P0.DARK) / 0.1) * (1 - lunge), roar = dr20(t); o.low += -0.30 * a - 1.05 * lunge; o.high += -0.34 * a - 0.30 * lunge + 0.22 * roar; o.hz = lerp(o.hz, 0, a) - 0.27 * a + 0.59 * lunge + 0.12 * roar + 0.03 * Math.sin(t * 31) * roar; o.jaw = Math.max(o.jaw, 0.72 * sm((t - 21.2) / 0.5)); o.yaw = lerp(o.yaw * 0.5, 0, lunge); o.hy = o.hy * 0.4 * (1 - lunge) + TR * 0.72 * roar; o.yaw += TR * 0.36 * roar; o.hz += HZ * roar; o.high -= 0.10 * roar; o.hx = o.hx * (1 - lunge); o.jaw = lerp(o.jaw, 0.66, roar); } // il rugit de trois quarts, crocs visibles
    const wOpen = v < 11 ? 0 : v === 11 ? lerp(0.1, 0.92, sm(s / 0.35)) : v20 ? lerp(0.55, 1, sm((t - P0.ROAR + 0.1) / 0.35)) : 0.86, flap = 0.10 * Math.sin(t * 3.14159 * 2) + (v20 ? 0.12 * Math.exp(-Math.max(0, t - P0.ROAR) * 2) * Math.sin(t * 9) : 0) + 0.12 * b.kick;
    const pose = D.pose(o), k = b.s, q = b.kick * 0.10 + b.rec * 0.07, model = new Float32Array([-k * (1 - q * 0.5), 0, 0, 0, 0, k * (1 - q), 0, 0, 0, 0, -k * (1 + q * 0.5), 0, b.x, 0, 0, 1]);
    const w = (p) => D.xf(model, p), beat = 0.75 + 0.25 * Math.sin(t * Math.PI * 2);
    return { b, pose, model, cry, fire, lunge, wing: { open: wOpen, flap, sweep: 0.42, t, scale: v20 ? 1.42 : v >= 13 ? 1.12 : 1 }, mouth: w(pose.mouth), throat: w(pose.throat), nose: w(pose.nose), head: w(pose.headC), eyes: [w(pose.eyeL), w(pose.eyeR)], chest: w([2.9, 3.7, 0]), beat,
      glow: v < 15 ? 0 : (v20 ? 0.004 + 0.996 * sm((t - P0.ROAR) / 0.3) : 1) * (0.55 + 0.45 * beat) * (v20 ? 0.55 + 0.9 * cry + 1.7 * lunge : 0.8 + 0.8 * fire), crack: v20 ? 0.75 * sm((t - P0.ROAR) / 0.4) + 0.9 * lunge : v >= 18 ? 0.25 : 0, eye: v20 ? sm((t - P0.DARK - 0.28) / 0.12) * (0.75 + 0.5 * cry) : 0.85 };
  }
  function dragonDraw(pr, v, dr) {
    const k = dr.b.s * 1.0; set(pr, { 'uB[0]': dr.pose.M, uBreath: 0.05 * Math.sin(dr.wing.t * 3.14), uGlow: dr.glow, uEye: dr.eye, uCrack: dr.crack, uTexel: k }); const o = { model: dr.model, skin: 1 };
    if (v === 6 || v === 7) return draw(pr, B.d_voxel, o);
    draw(pr, B.d_body, o); draw(pr, B.d_head, o); draw(pr, B.d_jaw, o); draw(pr, B.d_eyes, o);
    if (v >= 10) { draw(pr, B.d_horns, o); draw(pr, B.d_teeth, o); draw(pr, B.d_jteeth, o); }
    if (v >= 11) draw(pr, B.wings, { model: dr.model });
  }
  function dogDraw(pr, t, v) {
    const d = P0.dog(v === 20 && t >= P0.END ? P0.END - 0.001 : t); if (v === 20 && t >= P0.END) return; const sx = 1 + d.squash * 0.5, sy = 1 - d.squash, DG = S.dog, vs = DG.vs, seg = (n, m) => draw(pr, B.dog, { model: m, i0: DG.parts[n][0], n: DG.parts[n][1] });
    const base = M4.mul(M4.mul(M4.trs(d.x, d.y + 0.55 + 0.012 * Math.sin(t * 7), 0, 0, d.rot, sx, sy, sx), ID), M4.trs(0, -0.55, 0, 0, 0, 1, 1, 1)); seg('body', base);
    const piv = (x, y, rz, ry = 0) => M4.mul(M4.mul(base, M4.trs(x, y, 0, ry, rz, 1, 1, 1)), M4.trs(-x, -y, 0, 0, 0, 1, 1, 1)); seg('tail', piv(-5 * vs, 6 * vs, 0.2, 0.35 * Math.sin(t * 13)));
    [['fl', 3.5], ['fr', 3.5], ['bl', -2.5], ['br', -2.5]].forEach(([n, x]) => { const f = n[0] === 'f'; seg(n, piv(x * vs, 3 * vs, d.air ? (f ? 0.9 : -0.9) * (0.6 + 0.4 * d.vy) : (f ? 0.12 : -0.12))); });
  }
  function scene(pr, v, t, dr, sh) {
    if (v < 12) draw(pr, B.toy); else { draw(pr, B.rock); if (!sh) draw(pr, B.terrain); }
    if (v >= 14 && !sh) draw(pr, B.falls); if (v >= 18) draw(pr, B.ruins);
    dragonDraw(pr, v, dr); dogDraw(pr, t, v);
  }

  // ── les particules, calculées à partir du temps seul (chaque image se refait à l'identique) ──
  const SP = new Float32Array(SMAX * 8); let nsp = 0;
  const put = (p, size, kind, life, seed, rot = 0) => { if (nsp < SMAX) SP.set([p[0], p[1], p[2], size, kind, life, seed, rot], nsp++ * 8); };
  function particles(t, v, dr, cam) {
    nsp = 0; const k = dr.b.s, v20 = v === 20, dk = v20 && t < P0.ROAR ? 1 - 0.9 * sm((t - P0.DARK) / 0.2) : 1;
    if (v >= 17) { // la fumée, de la plus lointaine à la plus proche
      const L = []; for (let i = 0; i < 64; i++) { const T0 = 5 + 3 * h1(i), u = ((t + h1(i + 40) * T0) / T0) % 1, x = lerp(-24, 16, h1(i + 7)), z = (h1(i + 80) - 0.5) * 30, far = Math.abs(z) > 7 || x > 3; if (!far) continue; const y = -1 + u * (v20 ? 9 : 5); L.push([[x + Math.sin(u * 3 + i) * 1.5 - u * 2, y, z], (v20 ? 5.5 : 3.6) * (0.5 + 0.8 * u), u, h1(i + 5), i + t * 0.05]); }
      L.sort((a, b) => Math.hypot(b[0][0] - cam.pos[0], b[0][2] - cam.pos[2]) - Math.hypot(a[0][0] - cam.pos[0], a[0][2] - cam.pos[2])); for (const [p, s, u, sd, r] of L) put(p, s, 1, u, sd, r);
      if (!v20) for (const n of [1, -1]) for (let i = 0; i < 7; i++) { const u = ((t * 0.9 + i / 7) % 1), q = [dr.nose[0] - u * 1.6 * k, dr.nose[1] + u * u * 2.2 * k, dr.nose[2] + n * (0.3 + u * 0.7) * k]; put(q, (0.25 + u * 1.0) * k, 1, u * 0.9, h1(i + n * 9), i); }
      const dn = v20 ? 260 : 170; for (let i = 0; i < dn; i++) { const T0 = 2.5 + 3 * h1(i + 300), u = ((t + h1(i + 200) * T0) / T0) % 1, R = v20 ? 30 : 16, x = cam.pos[0] + h1(i + 11) * R * 1.25 + 1.5, z = (h1(i + 21) - 0.5) * R * 0.95; put([x + Math.sin(t * 1.3 + i) * 0.5 + u * 1.2, u * R * 0.62 - 0.5, z + Math.cos(t * 1.1 + i * 2) * 0.5], 0.05 + 0.07 * h1(i + 4) + 0.0022 * (x - cam.pos[0]), 2, dk * Math.sin(Math.PI * u) * (0.55 + 0.45 * Math.sin(t * 9 + i * 3)), 0); }
    }
    // le souffle de feu : de la gueule vers le sol, devant Pixel
    const jet = (a, b, T0, n, w0, w1, on) => { for (let i = 0; i < n; i++) { const u = ((t / T0) + i / n) % 1, born = t - u * T0; if (!on(born)) continue; const e = u * (1.15 - 0.15 * u), spread = lerp(w0, w1, u), h = (j) => (h1(i * 7 + j + Math.floor(t / T0 + i / n) * 31) - 0.5) * 2; put([lerp(a[0], b[0], e) + h(1) * spread * 0.55, lerp(a[1], b[1], e) + h(2) * spread * 0.5 + u * u * spread * 0.6, lerp(a[2], b[2], e) + h(3) * spread * 0.55], spread * (0.75 + 0.35 * h1(i)), 0, u * 0.72, h1(i + 60), i); } };
    if (v >= 16 && !v20) { const L0 = P0.L[v - 2], hx = P0.home(v); jet(dr.mouth, [hx * 0.98, 0.2, 1.7], 0.30, 170, 0.22 * k, 0.95 * k + 0.4, (b) => b > L0 + 0.18 && b < L0 + 0.68); }
    if (v20) { // le rugissement : des flammes entre les crocs, puis l'air aspiré avant le souffle
      if (dr.cry > 0.02) for (let i = 0; i < 34; i++) { const u = (t * 1.7 + i / 34) % 1, a = h1(i) * 6.283; put([dr.mouth[0] - u * 3.2 * k + 0.6 * k, dr.mouth[1] + (u * u * 1.2 - u * 0.4 + (h1(i + 4) - 0.5) * 0.4) * k, dr.mouth[2] + Math.cos(a) * (0.2 + u * 0.9) * k], (0.25 + 0.6 * u) * k, 0, 0.35 + 0.75 * u + (1 - dr.cry) * 0.5, h1(i + 60), i); }
      if (dr.lunge > 0) for (let i = 0; i < 60; i++) { const u = (t * 2.2 + i / 60) % 1, a = h1(i) * 6.283, c = h1(i + 9) * 2 - 1, R = (1 - u) * 5.5, q = Math.sqrt(1 - c * c); put([dr.throat[0] - Math.abs(Math.cos(a) * q) * R - 1, dr.throat[1] + c * R, dr.throat[2] + Math.sin(a) * q * R], 0.10 + 0.12 * u, 4, u * dr.lunge * 1.1, 0); put([lerp(dr.throat[0], dr.mouth[0], h1(i + 3)), lerp(dr.throat[1], dr.mouth[1], h1(i + 3)) + 0.4 * c, dr.throat[2] + (h1(i + 5) - 0.5) * 1.2 * k], 0.55 * k * (0.6 + 0.6 * h1(i)), 0, 0.15 + 0.5 * (1 - dr.lunge) + 0.3 * u, h1(i + 60), i); } }
    if (v >= 16 && dk === 1) for (let i = 0; i < 26; i++) { const u = (t * 2 + i / 26) % 1; put([lerp(dr.throat[0], dr.mouth[0], 0.35 + 0.8 * u), lerp(dr.throat[1], dr.mouth[1], 0.35 + 0.8 * u) + u * u * 0.6 * k, dr.mouth[2] + (h1(i) - 0.5) * 0.7 * k], 0.30 * k * (1 - 0.4 * u), 0, 0.35 + 0.6 * u, h1(i + 1), i); }
    if (v >= 15) dr.eyes.forEach((q) => put([q[0] - 0.45 * k, q[1] - (v20 ? 0.12 * k : 0), q[2]], (v20 ? 0.42 : 0.28) * k, 2, (v20 ? 0.55 : 0.32) * dr.eye, 0)); // le regard qui brûle
    // les étincelles du choc
    P0.L.forEach((l, i) => { const s = t - l; if (s < 0 || s > 0.5) return; const p = P0.hitP(i + 1), n = 46; if (v < 20 || i < 18) put([p[0] + 0.5, p[1] + 0.4, 0], (1.6 + i * 0.05) * (0.4 + s * 5), 4, Math.exp(-s * 13) * 1.1, 0); for (let j = 0; j < n; j++) { const a = h1(j + i * 50) * 6.283, e = 3 + 9 * h1(j + 9), c = h1(j + 70) * 2 - 0.8; put([p[0] + 0.45 - Math.abs(Math.cos(a)) * e * s, Math.max(0.05, p[1] + 0.4 + c * e * s * 0.8 - 7 * s * s), Math.sin(a) * e * s], 0.10 + 0.08 * h1(j), 4, clamp(1.2 - s * 2.6), 0); } });
    if (v20 && t >= P0.END - 0.04) { const s = t - P0.END + 0.04, F0 = P0.FIN; put([F0[0], F0[1], 0], 6 + 60 * s, 4, 1.4 * Math.exp(-s * 5), 0); for (let j = 0; j < 260; j++) { const a = h1(j) * 6.283, c = h1(j + 70) * 2 - 1, q = Math.sqrt(1 - c * c), e = 14 + 40 * h1(j + 9); put([F0[0] - Math.abs(Math.cos(a) * q) * e * s, F0[1] + c * e * s, Math.sin(a) * q * e * s], 0.25 + 0.5 * h1(j + 3), j % 3 ? 4 : 0, j % 3 ? 1.2 - s : s * 1.5, h1(j + 5), j); } }
    // les éclairs
    if (v >= 19) for (const [t0, x, z, sd] of BOLTS) { const s = t - t0; if (s < 0 || s > 0.34) continue; const a = s < 0.07 ? 1 : 0.55 * Math.exp(-(s - 0.07) * 9) * (0.6 + 0.4 * Math.sin(s * 120)); const bolt = (p, y0, y1, n, w, g, sd) => { let q = [...p]; const st = (y0 - y1) / n; for (let i = 0; i < n; i++) { const e = [q[0] + (h1(sd + i * 3) - 0.5) * st * 1.5, q[1] - st, q[2] + (h1(sd + i * 3 + 1) - 0.5) * st * 1.5]; for (let j = 0; j < 10; j++) put([0, 1, 2].map((c) => lerp(q[c], e[c], j / 10)), w, 3, g, 0); if (n > 8 && h1(sd + i * 3 + 2) > 0.72) bolt(e, e[1], e[1] - st * 5, 5, w * 0.55, g * 0.5, sd + i * 17); q = e; } }; bolt([x, 190, z], 190, 6, 22, 2.6, a, sd); put([x, 60, z], 95, 3, a * 0.05, 0); }
    return nsp;
  }
  const BOLTS = [[17.72, 170, -88, 1], [18.02, 210, -10, 40], [P0.ROAR, 150, -62, 77], [P0.ROAR + 0.05, 190, 26, 120], [20.1, 230, -120, 160], [20.9, 180, 40, 210], [21.6, 170, -80, 260], [22.2, 200, 10, 310]];
  const flashAt = (t) => { let f = 0; for (const [t0, , , sd] of BOLTS) { const s = t - t0; if (s >= 0 && s < 1) f += (sd === 77 ? 2.2 : 0.45) * (Math.exp(-s * (sd === 77 ? 5.5 : 12)) * (0.75 + 0.25 * Math.cos(s * 75))); } return f; };

  function world(t, v, slot) {
    const cam = camera(t, v), sun = v === 20 ? ECL20 : v >= 13 ? ECL : DAY, dr = dragon(t, v), sz = dr.b.S, hm = P0.home(v), dark = v === 20 ? sm((t - P0.DARK) / 0.16) * (1 - sm((t - P0.ROAR) / 0.05)) : 0, flash = v >= 19 ? flashAt(t) : 0;
    if (v >= 11) { const w = D.wings(dr.wing); gl.bindBuffer(gl.ARRAY_BUFFER, B.wings.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, w.verts); }
    const R = Math.max(9, sz * 1.15 + 3), c0 = [Math.max(hm * 0.4, -10), sz * 0.35, 0], Ls = M4.look(c0.map((x, i) => x + sun[i] * 90), c0, [0, 1, 0]), LVP = M4.mul(M4.ortho(-R, R, -R, R, 10, 200), Ls.m);
    const U = { uV: v, uSun: sun, uCam: cam.pos, uTime: t, uVP: cam.VP, uLVP: LVP, uCR: cam.L.s, uCU: cam.L.u, uCF: cam.L.f, uTan: cam.tan, uDark: dark, uFlash: flash, uToon: 0, uRot: v === 20 ? -0.21 / 6.2832 : 0, uFire: [...dr.mouth, v >= 16 ? (v === 20 ? 40 * dr.cry + 260 * dr.lunge : 6 + 60 * dr.fire) * dr.b.s * (dr.fire || v === 20 ? 1 : 0.6) : 0], uChest: [...dr.chest, v >= 15 ? 7 * dr.glow * dr.b.s * dr.b.s * (1 - 0.8 * dark) : 0] };
    if (dr.fire) { const f = dr.fire; U.uFire = [lerp(dr.mouth[0], hm * 0.98, 0.7), lerp(dr.mouth[1], 0.8, 0.65), dr.mouth[2] + 0.4, 34 * f]; }
    const bind = (p, no) => { tex(p, 'uClouds', T.clouds); tex(p, 'uShadow', no ? T.shNo : T.sh); }; let p;
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    if (v >= 7) { target(F.sh); gl.clear(gl.DEPTH_BUFFER_BIT); p = use(PR.mesh); set(p, { ...U, uV: 6, uVP: LVP, uCam: c0 }); bind(p, true); scene(p, v, t, dr, true); }
    target(F.hdr); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); p = use(PR.sky); set(p, U); bind(p); quad(); gl.enable(gl.DEPTH_TEST);
    p = use(PR.mesh); set(p, U); bind(p); scene(p, v, t, dr, false); if (v >= 12) { p = use(PR.lava); set(p, U); bind(p); draw(p, B.lava); }
    const n = particles(t, v, dr, cam); if (n) { p = use(PR.sp); set(p, U); bind(p); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.bindVertexArray(B.sp); gl.bindBuffer(gl.ARRAY_BUFFER, B.spb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, SP.subarray(0, n * 8)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.disable(gl.DEPTH_TEST);
    if (v >= 13) {
      if (v >= 17) { const s = project(cam.VP, cam.pos.map((c, i) => c + sun[i] * 1000)); target(F.rays); p = use(PR.rays); tex(p, 'uT', T.hdr); set(p, { uSunUV: [s[0], s[1]], uOn: s[2] > 0 ? clamp(1.8 - Math.abs(s[0] - 0.5) * 1.6) : 0 }); quad(); }
      let sr = T.hdr; T.bl.forEach((b, i) => { target(F.bl[i]); p = use(PR.down); tex(p, 'uT', sr); set(p, { uPx: [1 / sr.w, 1 / sr.h], uThr: i ? 0 : 1.1 }); quad(); sr = b; }); let low = T.bl[5]; for (let i = 4; i >= 0; i--) { target(F.bu[i]); p = use(PR.up); tex(p, 'uT', T.bl[i]); tex(p, 'uLow', low); set(p, { uPx: [1 / low.w, 1 / low.h] }); quad(); low = T.bu[i]; }
    }
    target(F.out[slot]); p = use(PR.final); tex(p, 'uT', T.hdr); tex(p, 'uBloom', T.bu[0]); tex(p, 'uRays', T.rays); set(p, { uV: v, uTime: t, uExp: v >= 13 ? 0.80 : 1 }); quad(); return T.out[slot];
  }
  // le petit dragon des versions 4 et 5, rendu en n × n pixels (lu par flat.js)
  function sprite(t, v, n) {
    if (!T.spr) { T.spr = mkTex(n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST); F.spr = fbo(T.spr, true); }
    const dr = dragon(t, v), c = [-7, 7, 40], L = M4.look(c, [0, 7, 0], [0, 1, 0]), VP = M4.mul(M4.ortho(-7, 7, -7, 7, 1, 90), L.m); target(F.spr); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const p = use(PR.mesh); set(p, { uV: 8, uToon: 1, uVP: VP, uLVP: VP, uCam: c, uSun: DAY, uTime: t, uDark: 0, uFlash: 0, uFire: [0, 0, 0, 0], uChest: [0, 0, 0, 0] }); tex(p, 'uClouds', T.clouds); tex(p, 'uShadow', T.shNo); dr.model = new Float32Array([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1]); dragonDraw(p, 8, { ...dr, b: { s: 1 } });
    const px = new Uint8Array(n * n * 4); gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px); return px;
  }
  function one(t, v, slot) { if (v > 5) return world(t, v, slot); FLAT.draw(c2, t, v); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.flat[slot].t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv2); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); return T.flat[slot]; }
  function render(t, v) {
    const b = one(t, v.b, 1), a = v.a !== v.b ? one(t, v.a, 0) : b; let c = [0.5, 0.5];
    if (v.a !== v.b) { const h = v.back ? P0.FIN : P0.hitP(v.k + 1), s = project(camera(t, v.a).VP, [h[0] + (v.back ? 0 : 0.5), h[1] + 0.4, 0]); c = [s[0], s[1]]; }
    target(null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const p = use(PR.comp); tex(p, 'uA', a); tex(p, 'uB', b); const u = v.u;
    set(p, { uC: c, uSz: [W, H], uR: 1950 * (0.06 * u + 0.94 * Math.pow(u, 1.55)), uOn: v.a !== v.b ? 1 : 0, uG: 1 - 0.65 * u, uTint: v.a >= 13 ? [1.0, 0.62, 0.30] : [1.0, 0.90, 0.62] }); quad();
    const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }
  window.ENGINE = { init, render, sprite, dragon };
})();
