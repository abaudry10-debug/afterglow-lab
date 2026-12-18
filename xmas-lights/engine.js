// Le moteur du clip « YOUR GPU vs. 100,000 Christmas lights », écrit de zéro en WebGL2.
// C'est un vrai moteur à éclairage par grappes (« clustered shading », Olsson, Billeter & Assarsson 2012 ; DOOM 2016) :
//   1. chaque image, le processeur découpe le champ de la caméra en 24 × 42 × 48 = 48 384 boîtes (tuiles d'écran × tranches de
//      profondeur) et range dans chaque boîte la liste des ampoules dont la sphère d'influence la touche ;
//   2. la carte graphique dessine la scène dans un G-buffer (couleur, normale, émission, profondeur) ;
//   3. pour chaque pixel, on retrouve sa boîte et on n'additionne QUE les lumières de sa liste.
// Le résultat est le même que si chaque pixel additionnait les 100 000 lumières (au-delà de son rayon, une ampoule n'éclaire rien),
// pour une petite fraction du calcul. Les vrais comptes de chaque image (entrées des listes, lumières par pixel) sont renvoyés.
// Autour : neige qui scintille, lune et ombres, fenêtres, sapins, flocons éclairés par les mêmes listes, halo, étalonnage.
// Vue « carte de chaleur » (uHeat) : la couleur de chaque pixel = le nombre de lumières de sa boîte, comme les vues de débogage des moteurs.
(function () {
  const WD = window.WORLD;
  const CL = { X: 24, Y: 42, Z: 48, NEAR: 0.5, FAR: 2600 };
  const M4 = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
    ortho(l, r, b, t, n, f) { const o = new Float32Array(16); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
    look(e, c, up) {
      const f = norm([c[0] - e[0], c[1] - e[1], c[2] - e[2]]), s = norm(cross(f, up)), u = cross(s, f);
      const o = new Float32Array(16);
      o[0] = s[0]; o[4] = s[1]; o[8] = s[2]; o[1] = u[0]; o[5] = u[1]; o[9] = u[2]; o[2] = -f[0]; o[6] = -f[1]; o[10] = -f[2];
      o[12] = -(s[0] * e[0] + s[1] * e[1] + s[2] * e[2]); o[13] = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]); o[14] = f[0] * e[0] + f[1] * e[1] + f[2] * e[2]; o[15] = 1;
      return { m: o, f, s, u };
    },
    inv(m) { // inverse 4×4 générale
      const o = new Float32Array(16), a = m;
      const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
      const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
      const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
      o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
      o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
      o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
      o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
      return o;
    },
  };
  function norm(v) { const l = Math.hypot(...v); return v.map((x) => x / l); }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  const MOON = norm([0.30, 0.52, -0.80]); // la lune : devant, à gauche, assez haute

  const COMMON = `
precision highp float; precision highp int; precision highp usampler2D;
uniform vec3 uCam, uMoon; uniform float uTime;
const float PI = 3.14159265;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
`;

  // ---------- G-buffer ----------
  // sorties : 0 = albédo + neige (a : 1 = neige qui scintille), 1 = normale + brillance, 2 = émission + occlusion
  const GB_OUT = `layout(location = 0) out vec4 g0; layout(location = 1) out vec4 g1; layout(location = 2) out vec4 g2;
const vec3 SNOW = vec3(0.86, 0.89, 0.95);
`;
  const VS_TERRAIN = COMMON + `
in vec3 aP; in vec3 aN; uniform mat4 uVP; out vec3 vW, vN;
void main(){ vW = aP; vN = aN; gl_Position = uVP * vec4(aP, 1.0); }`;
  const FS_TERRAIN = COMMON + GB_OUT + `
in vec3 vW, vN; uniform vec4 uStreet; // z0, z1, demi-largeur, 0
void main(){
  vec3 N = normalize(vN);
  float dist = length(uCam - vW);
  // le relief de la neige au pixel : congères douces + grain
  vec2 q = vW.xz * 0.6; float e = 0.05; float h0 = fbm(q), hx = fbm(q + vec2(e, 0)), hz = fbm(q + vec2(0, e));
  float k = clamp(1.0 - dist / 160.0, 0.0, 1.0);
  N = normalize(N + vec3(-(hx - h0), 0.0, -(hz - h0)) * 1.4 * k);
  vec3 alb = SNOW;
  // la roche des pentes raides (la neige ne tient pas)
  float steep = 1.0 - normalize(vN).y;
  float rk = smoothstep(0.42, 0.62, steep + 0.25 * (n2(vW.xz * 0.02) - 0.5));
  alb = mix(alb, vec3(0.075, 0.075, 0.085) * (0.7 + 0.6 * n2((vW.xz + vW.y) * 0.05)), rk);
  // la rue : neige tassée, deux traces de roues
  float inZ = smoothstep(uStreet.x + 4.0, uStreet.x, vW.z) * smoothstep(uStreet.y - 4.0, uStreet.y, vW.z);
  float sq = 1.0 - smoothstep(19.0, 22.0, length(vW.xz - vec2(0.0, -82.0)));
  float st = max(inZ * (1.0 - smoothstep(uStreet.z - 0.6, uStreet.z + 0.4, abs(vW.x))), sq);
  float tracks = (1.0 - smoothstep(0.18, 0.42, abs(abs(vW.x + 0.15 * sin(vW.z * 0.05)) - 1.0))) * inZ * (1.0 - sq);
  vec3 packed = mix(vec3(0.62, 0.65, 0.72), vec3(0.74, 0.76, 0.82), n2(vW.xz * 2.0));
  alb = mix(alb, packed, st * 0.75);
  alb = mix(alb, vec3(0.38, 0.40, 0.46), tracks * 0.55);
  // de loin, la forêt assombrit la neige (sous-bois) : léger
  alb *= 0.92 + 0.08 * n2(vW.xz * 0.05);
  g0 = vec4(alb, (1.0 - st * 0.7) * (1.0 - rk)); g1 = vec4(N, 0.25); g2 = vec4(0.0, 0.0, 0.0, 1.0);
}`;

  // maisons, lampadaires, grand sapin (aP, aN, aUV, aK = matériau, aS = graine) ; sapins instanciés (aI0 = x y z H, aI1 = rot, graine)
  const VS_OBJ = COMMON + `
in vec3 aP, aN; in vec2 aUV; in float aK, aS; in vec4 aI0; in vec2 aI1;
uniform mat4 uVP; uniform float uInst;
out vec3 vW, vN, vL; out vec2 vUV; flat out float vK; flat out float vS; flat out float vSeed;
void main(){
  vec3 p = aP, n = aN; vL = aP; vSeed = 0.0;
  if (uInst > 0.5) {
    float c = cos(aI1.x), s = sin(aI1.x);
    p = vec3(c * aP.x - s * aP.z, aP.y, s * aP.x + c * aP.z) * aI0.w + aI0.xyz;
    n = vec3(c * aN.x - s * aN.z, aN.y, s * aN.x + c * aN.z); vSeed = aI1.y;
  }
  vW = p; vN = n; vUV = aUV; vK = aK; vS = aS;
  gl_Position = uVP * vec4(p, 1.0);
}`;
  const FS_OBJ = COMMON + GB_OUT + `
in vec3 vW, vN, vL; in vec2 vUV; flat in float vK; flat in float vS; flat in float vSeed;
vec3 wallColor(float s, float wood){
  float h = h21(vec2(s, 3.7));
  vec3 pl = h < 0.3 ? vec3(0.78, 0.70, 0.56) : h < 0.55 ? vec3(0.70, 0.52, 0.36) : h < 0.8 ? vec3(0.60, 0.66, 0.70) : vec3(0.80, 0.78, 0.74);
  vec3 wd = h < 0.35 ? vec3(0.36, 0.11, 0.07) : h < 0.65 ? vec3(0.26, 0.15, 0.08) : h < 0.85 ? vec3(0.10, 0.20, 0.13) : vec3(0.42, 0.28, 0.14);
  return wood > 0.5 ? wd : pl;
}
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  int k = int(vK + 0.5);
  vec3 alb = vec3(0.5), em = vec3(0.0); float snow = 0.0, spec = 0.1, ao = 1.0;
  if (k == 1 || k == 2) { // murs : enduit ou planches, fenêtres, neige au pied
    float wood = float(k == 2);
    alb = wallColor(vS, wood);
    if (wood > 0.5) { float pl = fract(vUV.y / 0.22); alb *= 0.82 + 0.18 * smoothstep(0.0, 0.12, pl) * (0.85 + 0.3 * h21(vec2(floor(vUV.y / 0.22), vS))); }
    else alb *= 0.9 + 0.1 * n2(vUV * 3.0);
    // les fenêtres : une grille par étage
    float fl = floor((vUV.y - 0.9) / 2.9), fy = vUV.y - 0.9 - fl * 2.9;
    float cu = floor(vUV.x / 2.5), fx = vUV.x - cu * 2.5 - 0.7;
    float inW = step(0.0, fx) * step(fx, 1.1) * step(0.0, fy) * step(fy, 1.35) * step(0.0, fl) * step(vUV.x, 99.0);
    float edgeU = min(vUV.x, 99.0); // pas de fenêtre coupée par l'angle
    if (inW > 0.5 && vUV.x > 0.5) {
      float frame = 1.0 - step(0.07, fx) * step(fx, 1.03) * step(0.07, fy) * step(fy, 1.28);
      float mull = 1.0 - step(0.035, abs(fx - 0.55)) * step(0.035, abs(fy - 0.78));
      float on = step(0.28, h21(vec2(cu + vS * 7.0, fl + 3.0)));
      vec3 warm = mix(vec3(2.6, 1.25, 0.45), vec3(2.2, 1.45, 0.75), h21(vec2(cu, fl + vS))) * 0.6;
      // l'intérieur : plus clair en haut (lampe), rideaux sur les bords
      float curtain = smoothstep(0.32, 0.18, abs(fx - 0.55) - 0.2) ;
      vec3 inside = warm * (0.55 + 0.45 * smoothstep(0.0, 1.2, fy)) * mix(1.0, 0.55, 1.0 - curtain);
      inside = mix(vec3(0.015, 0.02, 0.035), inside, on);
      if (frame + mull > 0.5) { alb = vec3(0.12, 0.08, 0.05); }
      else { alb = vec3(0.02); em = inside; spec = 0.9; }
    }
    // l'appui de fenêtre enneigé
    if (fy < 0.0 && fy > -0.09 && fx > -0.05 && fx < 1.15 && fl >= 0.0 && vUV.x > 0.5) { alb = SNOW; snow = 1.0; }
    // la neige amassée au pied du mur
    float drift = 0.25 + 0.3 * n2(vec2(vUV.x * 0.8, vS));
    if (vUV.y < drift) { alb = SNOW; snow = 1.0; }
    ao = 0.65 + 0.35 * smoothstep(0.0, 1.2, vUV.y);
  } else if (k == 3) { // toit : couvert de neige, plus épais au milieu
    alb = SNOW; snow = 1.0;
    float n = fbm(vUV * vec2(1.5, 3.0) + vS);
    N = normalize(N + vec3(n - 0.5, 0.0, n2(vUV * 4.0) - 0.5) * 0.25);
    alb *= 0.92 + 0.08 * n;
    // bord du débord : neige qui déborde, un peu bleutée
    alb = mix(alb * vec3(0.9, 0.94, 1.0), alb, smoothstep(0.0, 0.25, vUV.y));
  } else if (k == 4) { alb = vec3(0.10, 0.065, 0.045); }
  else if (k == 5) { // pierre (cheminée), neige dessus
    vec2 b = vec2(vUV.x * 3.0 + floor(vUV.y * 5.0) * 0.5, vUV.y * 5.0);
    alb = mix(vec3(0.22, 0.20, 0.19), vec3(0.34, 0.31, 0.29), h21(floor(b) + vS)) * (0.7 + 0.3 * smoothstep(0.0, 0.1, min(fract(b.x), fract(b.y))));
    if (N.y > 0.5) { alb = SNOW; snow = 1.0; }
  } else if (k == 6) { // aiguilles de sapin, neige sur le dessus des étages
    float s = vSeed + abs(vS) * 13.0;
    vec3 p = vL * 40.0;
    float needles = n2(vec2(atan(vL.z, vL.x) * 18.0, length(vL.xz) * 90.0) + s);
    alb = mix(vec3(0.020, 0.055, 0.030), vec3(0.04, 0.10, 0.05), needles) * (0.8 + 0.4 * h21(vec2(s, 1.0)));
    N = normalize(N + (vec3(n2(p.xy), n2(p.yz), n2(p.zx)) - 0.5) * 0.9);
    if (vS > 0.0) {
      float sn = smoothstep(0.35, 0.75, N.y + 0.35 * (n2(vL.xz * 60.0 + s) - 0.5) + 0.25 * (1.0 - vUV.y));
      sn *= 0.45 + 0.55 * h21(vec2(s, 2.0));
      alb = mix(alb, SNOW * 0.95, sn); snow = sn;
    } else { alb *= 0.45; ao = 0.6; }
  } else if (k == 7) { alb = vec3(0.10, 0.06, 0.035); }
  else if (k == 8) { alb = vec3(0.025, 0.025, 0.03); spec = 0.6; if (N.y > 0.6) { alb = SNOW; snow = 1.0; } }
  else if (k == 9) { alb = vec3(0.1); em = vec3(5.0, 3.0, 1.35); }
  else if (k == 10) { alb = vec3(0.3); em = vec3(14.0, 9.0, 3.2) * (0.8 + 0.2 * N.z); }
  g0 = vec4(alb, snow); g1 = vec4(N, spec); g2 = vec4(em, ao);
}`;
  const FS_SHADOW = `precision highp float; out vec4 o; void main(){ o = vec4(1.0); }`;

  // ---------- l'éclairage, une fois par pixel ----------
  const VS_QUAD = `in vec3 aP; out vec2 vUV; void main(){ vUV = aP.xy * 0.5 + 0.5; gl_Position = vec4(aP.xy, 0.0, 1.0); }`;
  const CLUSTER = `
uniform highp usampler2D uIdx; uniform highp usampler2D uCl; uniform sampler2D uLP, uLC;
uniform vec4 uClDim; // X, Y, Z, log(far/near)
uniform vec4 uClPx;  // largeur et hauteur d'une tuile en pixels, near, 0
uniform vec3 uFwd; uniform float uNf; // le nombre (réel) d'ampoules allumées
ivec2 clusterOf(vec2 frag, float depth){
  int tx = clamp(int(frag.x / uClPx.x), 0, int(uClDim.x) - 1), ty = clamp(int(frag.y / uClPx.y), 0, int(uClDim.y) - 1);
  int tz = clamp(int(floor(log(max(depth, uClPx.z) / uClPx.z) / uClDim.w * uClDim.z)), 0, int(uClDim.z) - 1);
  return ivec2(tx + ty * int(uClDim.x), tz);
}
float litFade(int i){ float fi = float(i); return clamp((uNf - fi) / max(1.0, fi * 0.06), 0.0, 1.0); }
`;
  const FS_LIGHT = COMMON + CLUSTER + `
in vec2 vUV; uniform sampler2D uG0, uG1, uG2, uDepth; uniform mediump sampler2DShadow uShadow;
uniform mat4 uInvVP, uSM; uniform vec2 uRes; uniform vec3 uCR, uCU; uniform vec2 uTan;
uniform float uHeat, uSweep, uGrid, uMoonK, uAmb, uFog, uStars;
layout(location = 0) out vec4 o;
float shadowAt(vec3 p, vec3 n){
  vec4 s = uSM * vec4(p + n * 0.08, 1.0); vec3 q = s.xyz / s.w * 0.5 + 0.5;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0;
  float sum = 0.0; vec2 px = 1.0 / vec2(textureSize(uShadow, 0));
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) sum += texture(uShadow, vec3(q.xy + vec2(i, j) * px * 1.3, q.z - 0.0004));
  return sum / 9.0;
}
vec3 sky(vec3 d){
  float h = max(d.y, 0.0);
  vec3 c = mix(vec3(0.030, 0.045, 0.095), vec3(0.004, 0.008, 0.026), pow(h, 0.55));
  float m = max(dot(d, uMoon), 0.0);
  c += vec3(0.10, 0.13, 0.22) * pow(m, 18.0) * 0.6 + vec3(0.25, 0.3, 0.45) * pow(m, 300.0);
  c += vec3(9.0, 9.4, 10.0) * smoothstep(0.99985, 0.99990, m) * (0.85 + 0.15 * n2(d.xy * 3000.0));
  // les étoiles
  vec3 g = d * 420.0, cell = floor(g), f = fract(g) - 0.5; vec3 r = h33(cell);
  float st = step(0.985, r.x) * smoothstep(0.18, 0.0, length(f - (r - 0.5) * 0.5)) * (0.5 + 2.5 * r.y * r.y);
  st *= 0.6 + 0.4 * sin(uTime * (3.0 + 6.0 * r.z) + r.y * 40.0);
  c += vec3(0.8, 0.85, 1.0) * st * smoothstep(0.02, 0.2, d.y) * uStars;
  // un voile de brume sur l'horizon
  c += vec3(0.02, 0.03, 0.06) * exp(-h * 9.0);
  return c;
}
vec3 heat(float n){ // la palette des vues de débogage : bleu nuit → bleu → vert → jaune → rouge
  float t = clamp(log2(1.0 + n) / log2(1.0 + 512.0), 0.0, 1.0);
  vec3 a = vec3(0.02, 0.03, 0.12), b = vec3(0.05, 0.25, 0.95), c = vec3(0.05, 0.85, 0.35), d = vec3(1.0, 0.86, 0.1), e = vec3(1.0, 0.12, 0.06);
  vec3 col = t < 0.25 ? mix(a, b, t / 0.25) : t < 0.5 ? mix(b, c, (t - 0.25) / 0.25) : t < 0.75 ? mix(c, d, (t - 0.5) / 0.25) : mix(d, e, (t - 0.75) / 0.25);
  return col;
}
void main(){
  float z = texture(uDepth, vUV).r;
  vec3 dir = normalize(uFwd + (vUV.x * 2.0 - 1.0) * uTan.x * uCR + (vUV.y * 2.0 - 1.0) * uTan.y * uCU);
  if (z >= 1.0) { o = vec4(sky(dir), 0.0); return; }
  vec4 P4 = uInvVP * vec4(vUV * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); vec3 P = P4.xyz / P4.w;
  vec4 a0 = texture(uG0, vUV), a1 = texture(uG1, vUV), a2 = texture(uG2, vUV);
  vec3 alb = a0.rgb, N = normalize(a1.xyz), em = a2.rgb; float snow = a0.a, spec = a1.a, ao = a2.a;
  vec3 V = normalize(uCam - P); float dist = length(uCam - P);
  // la lune et le ciel
  float sh = shadowAt(P, N);
  float ndl = dot(N, uMoon);
  float wrap = mix(max(ndl, 0.0), max((ndl + 0.35) / 1.35, 0.0), snow);
  vec3 moonC = vec3(0.30, 0.40, 0.68) * uMoonK;
  vec3 c = alb * moonC * wrap * sh;
  vec3 amb = mix(vec3(0.010, 0.013, 0.022), vec3(0.030, 0.045, 0.095), N.y * 0.5 + 0.5) * uAmb;
  c += alb * amb * ao;
  // les paillettes de la neige : de minuscules facettes de glace qui renvoient la lumière vers l'œil
  vec3 cell = floor(P * 34.0); vec3 rnd = h33(cell);
  float isG = step(0.93, rnd.x) * snow * smoothstep(0.42, 0.18, length(fract(P * 34.0) - 0.5)) * smoothstep(45.0, 12.0, dist);
  vec3 gN = normalize(N * 1.3 + (h33(cell + 7.0) - 0.5) * 2.0);
  { vec3 H = normalize(uMoon + V); c += vec3(0.5, 0.6, 0.9) * isG * pow(max(dot(gN, H), 0.0), 220.0) * 30.0 * sh * uMoonK; }
  // les ampoules : seulement celles de la boîte de ce pixel
  float depth = dot(P - uCam, uFwd);
  ivec2 ci = clusterOf(gl_FragCoord.xy, depth);
  uvec2 cl = texelFetch(uCl, ci, 0).rg;
  int off = int(cl.x), cnt = int(cl.y);
  int n = min(cnt, 4096);
  vec3 acc = vec3(0.0);
  for (int j = 0; j < n; j++) {
    int q = off + j;
    int li = int(texelFetch(uIdx, ivec2(q & 4095, q >> 12), 0).r);
    ivec2 lt = ivec2(li & 1023, li >> 10);
    vec4 lp = texelFetch(uLP, lt, 0);
    vec3 L = lp.xyz - P; float d2 = dot(L, L);
    if (d2 > lp.w * lp.w) continue;
    vec4 lc = texelFetch(uLC, lt, 0);
    float d = sqrt(d2); L /= d;
    float x = d / lp.w; float win = 1.0 - x * x; win *= win;
    float att = lc.a * win / (d2 + 0.03) * litFade(li);
    float nl = dot(N, L);
    float diff = mix(max(nl, 0.0), max((nl + 0.3) / 1.3, 0.0), snow);
    vec3 H = normalize(L + V);
    float sp = pow(max(dot(N, H), 0.0), 48.0) * spec * 2.0;
    float gl = isG * pow(max(dot(gN, H), 0.0), 160.0) * 18.0;
    acc += lc.rgb * att * (alb * diff + sp + gl);
  }
  c += acc;
  c += em;
  // la brume de nuit (épaisse au fond de la vallée)
  float fogAmt = 1.0 - exp(-dist * 0.0011 * uFog * exp(-max(P.y, 0.0) / 160.0));
  c = mix(c, vec3(0.018, 0.026, 0.055), fogAmt);
  // la vue « carte de chaleur » : chaque pixel prend la couleur du nombre de lumières de sa boîte
  if (uHeat > 0.0) {
    float cov = smoothstep(uSweep + 0.004, uSweep - 0.004, 1.0 - vUV.y); // le balayage descend
    vec3 hc = heat(float(cnt));
    float slice = mod(float(ci.y), 2.0);
    hc *= 0.78 + 0.22 * slice;
    vec2 tp = fract(gl_FragCoord.xy / uClPx.xy), tw = 1.2 / uClPx.xy * (uRes.x / 1080.0);
    float grid = (1.0 - step(tw.x, tp.x) * step(tw.y, tp.y)) * uGrid;
    vec3 mixc = hc * 1.6 + c * 0.25;
    mixc = mix(mixc, vec3(1.0), grid * 0.35);
    c = mix(c, mixc, uHeat * cov);
  }
  o = vec4(c, float(cnt));
}`;

  // ---------- les ampoules elles-mêmes (petits points lumineux) ----------
  const VS_BULB = COMMON + `
in vec3 aP; uniform sampler2D uLP, uLC; uniform mat4 uVP; uniform vec2 uRes; uniform float uNf, uFocal, uBulbK;
out vec2 vQ; out vec3 vC; out float vE;
float litFade(int i){ float fi = float(i); return clamp((uNf - fi) / max(1.0, fi * 0.06), 0.0, 1.0); }
void main(){
  int i = gl_InstanceID; ivec2 lt = ivec2(i & 1023, i >> 10);
  vec4 lp = texelFetch(uLP, lt, 0), lc = texelFetch(uLC, lt, 0);
  vec3 toCam = normalize(uCam - lp.xyz);
  vec4 c = uVP * vec4(lp.xyz + toCam * 0.12, 1.0);
  float big = lp.w > 10.0 ? 1.0 : 0.0; // lampadaires et étoile : la lumière est dans le maillage
  float wr = 0.03; // rayon d'une ampoule (m)
  float px = wr * uFocal / max(c.w, 0.01) * uRes.y * 0.5; // son rayon à l'écran (pixels)
  float rc = max(px, 0.75 * uRes.y / 1920.0);
  float s = rc * 4.0;
  vQ = aP.xy * 4.0;
  vC = lc.rgb;
  float fade = litFade(i);
  vE = (1.0 - big) * fade * uBulbK * min(1.0, (px * px) / (rc * rc)) * (0.6 + 0.4 * lc.a / 0.5);
  c.xy += aP.xy * s / (uRes * 0.5) * c.w;
  gl_Position = c;
}`;
  const FS_BULB = `precision highp float; in vec2 vQ; in vec3 vC; in float vE; out vec4 o;
void main(){
  float r2 = dot(vQ, vQ);
  float core = exp(-r2 * 1.6), halo = exp(-r2 * 0.35) * 0.18;
  vec3 col = vC * (core + halo) * vE * 34.0 + vec3(1.0) * exp(-r2 * 5.0) * vE * 14.0;
  o = vec4(col, 0.0);
}`;

  // ---------- les flocons (éclairés par les mêmes listes de lumières) ----------
  const VS_FLAKE = COMMON + CLUSTER + `
in vec3 aP; uniform mat4 uVP; uniform vec2 uRes; uniform float uFocal, uFlakes; uniform vec3 uBox;
out vec2 vQ; out vec3 vC; out float vA;
void main(){
  int i = gl_InstanceID;
  vec3 r = h33(vec3(float(i) * 0.137, float(i) * 0.731, 3.1));
  vec3 r2 = h33(r * 91.7 + 1.3);
  float fall = 0.55 + 0.5 * r2.x;
  vec3 p = r * uBox;
  p.y -= uTime * fall; p.x += sin(uTime * (0.6 + r2.y) + r2.z * 6.28) * 0.35 + uTime * 0.18; p.z += cos(uTime * (0.5 + r2.z) + r2.y * 6.28) * 0.25;
  p = uCam + mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5; // la boîte de flocons suit la caméra
  vec4 c = uVP * vec4(p, 1.0);
  float wr = 0.010 + 0.010 * r2.y;
  float px = wr * uFocal / max(c.w, 0.01) * uRes.y * 0.5;
  float rc = max(px, 0.6 * uRes.y / 1920.0);
  vQ = aP.xy * 2.5;
  // la lumière que reçoit ce flocon : la lune, le ciel et les ampoules de sa boîte
  vec3 col = vec3(0.30, 0.40, 0.68) * 0.5 + vec3(0.03, 0.045, 0.095);
  if (c.w > 0.3) {
    vec2 fr = (c.xy / c.w * 0.5 + 0.5) * uRes;
    ivec2 ci = clusterOf(fr, c.w);
    uvec2 cl = texelFetch(uCl, ci, 0).rg;
    int n = min(int(cl.y), 64);
    for (int j = 0; j < n; j++) {
      int q = int(cl.x) + j; int li = int(texelFetch(uIdx, ivec2(q & 4095, q >> 12), 0).r);
      ivec2 lt = ivec2(li & 1023, li >> 10); vec4 lp = texelFetch(uLP, lt, 0);
      vec3 L = lp.xyz - p; float d2 = dot(L, L); if (d2 > lp.w * lp.w) continue;
      vec4 lc = texelFetch(uLC, lt, 0); float x = sqrt(d2) / lp.w; float win = 1.0 - x * x; win *= win;
      col += lc.rgb * lc.a * win / (d2 + 0.03) * litFade(li) * 0.6;
    }
  }
  float fog = exp(-c.w * 0.02);
  vC = col; vA = uFlakes * min(1.0, (px * px) / (rc * rc)) * fog * smoothstep(0.4, 1.2, c.w);
  c.xy += aP.xy * rc * 2.5 / (uRes * 0.5) * c.w;
  gl_Position = c;
}`;
  const FS_FLAKE = `precision highp float; in vec2 vQ; in vec3 vC; in float vA; out vec4 o;
void main(){ float a = exp(-dot(vQ, vQ) * 1.4) * vA; o = vec4(vC * a * 1.4, a * 0.7); }`;

  // ---------- post-traitement ----------
  const FS_DOWN = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uThr;
void main(){ vec3 c = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(uT, vUV + vec2(i, j) * uPx).rgb * (i == 0 && j == 0 ? 4.0 : (i == 0 || j == 0 ? 2.0 : 1.0));
  c /= 16.0;
  if (uThr > 0.0) { float l = dot(c, vec3(0.3, 0.5, 0.2)); c *= smoothstep(uThr, uThr * 3.0, l); c = min(c, vec3(60.0)); }
  o = vec4(c, 1.0); }`;
  const FS_UP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT, uLow; uniform vec2 uPx; uniform float uW;
void main(){ vec3 c = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(uLow, vUV + vec2(i, j) * uPx).rgb * (i == 0 && j == 0 ? 4.0 : (i == 0 || j == 0 ? 2.0 : 1.0));
  o = vec4(texture(uT, vUV).rgb + c / 16.0 * uW, 1.0); }`;
  const FS_FINAL = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uHdr, uBloom;
uniform float uTime, uGrain, uBloomK, uExpo, uCurve, uSat; uniform vec2 uRes;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec3 c = texture(uHdr, vUV).rgb;
  c += texture(uBloom, vUV).rgb * uBloomK;
  c *= uExpo;
  c = aces(c);
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(c * vec3(0.94, 0.98, 1.08), c * vec3(1.05, 1.0, 0.93), smoothstep(0.15, 0.7, l));
  c = mix(vec3(l), c, uSat);
  c = mix(c, c * c * (3.0 - 2.0 * c), uCurve);
  vec2 q = vUV - 0.5; q.x *= uRes.x / uRes.y;
  c *= 1.0 - 0.36 * smoothstep(0.3, 0.95, length(q * vec2(1.15, 0.9)));
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c += (h21(gl_FragCoord.xy + fract(uTime * 7.31) * 913.0) - 0.5) * uGrain;
  o = vec4(c, 1.0);
}`;
  const FS_COPY = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx;
void main(){ vec3 c = texture(uT, vUV + vec2(-0.25, -0.25) * uPx).rgb + texture(uT, vUV + vec2(0.25, -0.25) * uPx).rgb + texture(uT, vUV + vec2(-0.25, 0.25) * uPx).rgb + texture(uT, vUV + vec2(0.25, 0.25) * uPx).rgb; o = vec4(c * 0.25, 1.0); }`;
  // la moyenne du nombre de lumières par pixel (alpha de l'image HDR), par blocs de 16 × 16
  const FS_AVG = `precision highp float; out vec4 o; uniform sampler2D uT;
void main(){ ivec2 b = ivec2(gl_FragCoord.xy) * 16; float s = 0.0, m = 0.0, g = 0.0; ivec2 sz = textureSize(uT, 0);
  for (int j = 0; j < 16; j++) for (int i = 0; i < 16; i++) { ivec2 p = min(b + ivec2(i, j), sz - 1); float a = texelFetch(uT, p, 0).a; s += a; m = max(m, a); g += step(0.5, a); }
  o = vec4(s, m, g, 256.0); }`;

  // ---------- WebGL ----------
  let gl, W, H, RS;
  const P = {}, T = {}, F = {}, buf = {};
  const ATTR = ['aP', 'aN', 'aUV', 'aK', 'aS', 'aI0', 'aI1'];
  function compile(vs, fs, name) {
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(o); const ln = +(log.match(/ERROR: \d+:(\d+)/) || [])[1]; throw new Error(name + ': ' + log + '\n' + s.split('\n').map((l, i) => (i + 1) + ' ' + l).filter((l, i) => Math.abs(i + 1 - ln) < 3).join('\n')); } return o; };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, '#version 300 es\n' + vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, '#version 300 es\n' + fs));
    ATTR.forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' link: ' + gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function tex(w, h, fmt = gl.RGBA16F, filter = gl.LINEAR) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { t, w, h };
  }
  function fbo(colors, depth) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    colors.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.t, 0));
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.t, 0);
    gl.drawBuffers(colors.length ? colors.map((c, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('fbo ' + st);
    return { f, w: (colors[0] ?? depth).w, h: (colors[0] ?? depth).h };
  }
  function target(Fb, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, Fb ? Fb.f : null); gl.viewport(0, 0, w ?? Fb.w, h ?? Fb.h); }
  function quad() { gl.bindVertexArray(buf.quad); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function bind2(pr, name, t, unit) { if (pr.u[name] == null) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.t ?? t); gl.uniform1i(pr.u[name], unit); }
  function meshVAO(m, inst) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32], [4, 1, 36]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); });
    if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, inst); [[5, 4, 0], [6, 2, 16]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 24, o); gl.vertexAttribDivisor(l, 1); }); }
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: m.idx.length };
  }
  const NL = WD.N, LW = 1024, LH = Math.ceil(NL / LW);
  const IDXW = 4096;
  let idxCap = 0;

  function init(canvas, scale = 1) {
    RS = scale;
    gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false });
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float manquant');
    gl.getExtension('OES_texture_float_linear');
    W = Math.round(canvas.width * RS); H = Math.round(canvas.height * RS);
    P.terrain = compile(VS_TERRAIN, FS_TERRAIN, 'terrain');
    P.obj = compile(VS_OBJ, FS_OBJ, 'obj');
    P.objSh = compile(VS_OBJ, FS_SHADOW, 'objSh');
    P.terrSh = compile(VS_TERRAIN, FS_SHADOW, 'terrSh');
    P.light = compile(VS_QUAD, FS_LIGHT, 'light');
    P.bulb = compile(VS_BULB, FS_BULB, 'bulb');
    P.flake = compile(VS_FLAKE, FS_FLAKE, 'flake');
    P.down = compile(VS_QUAD, FS_DOWN, 'down');
    P.up = compile(VS_QUAD, FS_UP, 'up');
    P.final = compile(VS_QUAD, FS_FINAL, 'final');
    P.copy = compile(VS_QUAD, FS_COPY, 'copy');
    P.avg = compile(VS_QUAD, FS_AVG, 'avg');
    // géométrie
    buf.quad = gl.createVertexArray(); gl.bindVertexArray(buf.quad);
    const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    buf.sprite = gl.createVertexArray(); gl.bindVertexArray(buf.sprite);
    const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const tm = WD.terrainMesh();
    buf.terrain = gl.createVertexArray(); gl.bindVertexArray(buf.terrain);
    const tb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tb); gl.bufferData(gl.ARRAY_BUFFER, tm.verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    const tib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tm.idx, gl.STATIC_DRAW);
    buf.terrainN = tm.idx.length;
    gl.bindVertexArray(null);
    buf.statics = meshVAO(WD.statics);
    buf.inst0 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf.inst0); gl.bufferData(gl.ARRAY_BUFFER, WD.firs.byteLength, gl.DYNAMIC_DRAW);
    buf.inst1 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf.inst1); gl.bufferData(gl.ARRAY_BUFFER, WD.firs.byteLength, gl.DYNAMIC_DRAW);
    buf.fir0 = meshVAO(WD.FIR0, buf.inst0); buf.fir1 = meshVAO(WD.FIR1, buf.inst1);
    // les lumières : position + rayon, couleur + intensité (une texture chacune, 1024 de large)
    const lp = new Float32Array(LW * LH * 4), lc = new Float32Array(LW * LH * 4); lp.set(WD.LP); lc.set(WD.LC);
    T.lp = tex(LW, LH, gl.RGBA32F, gl.NEAREST); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LW, LH, gl.RGBA, gl.FLOAT, lp);
    T.lc = tex(LW, LH, gl.RGBA32F, gl.NEAREST); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LW, LH, gl.RGBA, gl.FLOAT, lc);
    T.cl = tex(CL.X * CL.Y, CL.Z, gl.RG32UI, gl.NEAREST);
    // cibles
    T.g0 = tex(W, H, gl.RGBA8); T.g1 = tex(W, H, gl.RGBA16F); T.g2 = tex(W, H, gl.RGBA16F);
    T.depth = tex(W, H, gl.DEPTH_COMPONENT32F, gl.NEAREST);
    F.g = fbo([T.g0, T.g1, T.g2], T.depth);
    T.hdr = tex(W, H, gl.RGBA16F); F.hdr = fbo([T.hdr], T.depth); F.hdrL = fbo([T.hdr]);
    const SMS = 3072;
    T.sm = tex(SMS, SMS, gl.DEPTH_COMPONENT32F, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, T.sm.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    F.sm = fbo([], T.sm);
    T.bloom = []; F.bloom = []; T.bloomUp = []; F.bloomUp = [];
    let bw = W, bh = H;
    for (let i = 0; i < 6; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); const t = tex(bw, bh); T.bloom.push(t); F.bloom.push(fbo([t])); const u = tex(bw, bh); T.bloomUp.push(u); F.bloomUp.push(fbo([u])); }
    T.ldr = tex(W, H, gl.RGBA8); F.ldr = fbo([T.ldr]);
    T.avg = tex(Math.ceil(W / 16), Math.ceil(H / 16), gl.RGBA32F, gl.NEAREST); F.avg = fbo([T.avg]);
    return { W, H, lights: NL, firs: WD.firs.length / 6 };
  }

  // ---------- les boîtes : quelles lumières touchent quelle boîte (calculé par le processeur, chaque image) ----------
  let pairs = new Uint32Array(1 << 22), counts = new Uint32Array(CL.X * CL.Y * CL.Z), offs = new Uint32Array(CL.X * CL.Y * CL.Z), idxList = new Uint32Array(1 << 22);
  const LOGR = Math.log(CL.FAR / CL.NEAR);
  const sliceZ = (k) => CL.NEAR * Math.exp((k / CL.Z) * LOGR);
  let last = null;
  function buildClusters(V, nLit, tx, ty) {
    counts.fill(0); let np = 0;
    const LP = WD.LP, X = CL.X, Y = CL.Y, Z = CL.Z;
    for (let i = 0; i < nLit; i++) {
      const x = LP[i * 4], y = LP[i * 4 + 1], z = LP[i * 4 + 2], r = LP[i * 4 + 3];
      const vx = V[0] * x + V[4] * y + V[8] * z + V[12], vy = V[1] * x + V[5] * y + V[9] * z + V[13], d = -(V[2] * x + V[6] * y + V[10] * z + V[14]);
      if (d + r < CL.NEAR || d - r > CL.FAR) continue;
      // hors du champ (test large)
      if (vx - r > (d + r) * tx || vx + r < -(d + r) * tx || vy - r > (d + r) * ty || vy + r < -(d + r) * ty) continue;
      const k0 = Math.max(0, Math.floor(Math.log(Math.max(d - r, CL.NEAR) / CL.NEAR) / LOGR * Z)), k1 = Math.min(Z - 1, Math.floor(Math.log(Math.max(d + r, CL.NEAR) / CL.NEAR) / LOGR * Z));
      for (let k = k0; k <= k1; k++) {
        const z0 = Math.max(sliceZ(k), d - r, CL.NEAR), z1 = Math.min(sliceZ(k + 1), d + r);
        if (z1 < z0) continue;
        // l'étendue de la sphère à l'écran, entre ces deux profondeurs (prudente)
        const ax = (vx - r) / tx, bx = (vx + r) / tx, ay = (vy - r) / ty, by = (vy + r) / ty;
        const nx0 = Math.min(ax / z0, ax / z1), nx1 = Math.max(bx / z0, bx / z1), ny0 = Math.min(ay / z0, ay / z1), ny1 = Math.max(by / z0, by / z1);
        if (nx0 > 1 || nx1 < -1 || ny0 > 1 || ny1 < -1) continue;
        const i0 = Math.max(0, Math.floor((nx0 * 0.5 + 0.5) * X)), i1 = Math.min(X - 1, Math.floor((nx1 * 0.5 + 0.5) * X));
        const j0 = Math.max(0, Math.floor((ny0 * 0.5 + 0.5) * Y)), j1 = Math.min(Y - 1, Math.floor((ny1 * 0.5 + 0.5) * Y));
        // test plus fin : la sphère touche-t-elle vraiment la boîte ? (distance du centre à la boîte, en vue)
        for (let j = j0; j <= j1; j++) {
          for (let ii = i0; ii <= i1; ii++) {
            // la boîte en coordonnées de vue : x ∈ [xa, xb]·z, y ∈ [ya, yb]·z, z ∈ [z0', z1'] (z0', z1' de la tranche)
            const xa = (ii / X * 2 - 1) * tx, xb = ((ii + 1) / X * 2 - 1) * tx, ya = (j / Y * 2 - 1) * ty, yb = ((j + 1) / Y * 2 - 1) * ty;
            // point de la boîte le plus proche du centre : approché à la profondeur d du centre, bornée à la tranche
            const zz = Math.min(Math.max(d, sliceZ(k)), sliceZ(k + 1));
            const cxp = Math.min(Math.max(vx, xa * zz), xb * zz), cyp = Math.min(Math.max(vy, ya * zz), yb * zz);
            const ddx = vx - cxp, ddy = vy - cyp, ddz = d - zz;
            if (ddx * ddx + ddy * ddy + ddz * ddz > r * r * 1.25) continue;
            const c = ii + j * X + k * X * Y;
            if (np + 2 > pairs.length) { const n = new Uint32Array(pairs.length * 2); n.set(pairs); pairs = n; }
            pairs[np++] = c; pairs[np++] = i; counts[c]++;
          }
        }
      }
    }
    let s = 0; for (let c = 0; c < counts.length; c++) { offs[c] = s; s += counts[c]; }
    if (idxList.length < s) idxList = new Uint32Array(Math.max(s, idxList.length * 2));
    const fill = offs.slice();
    for (let p = 0; p < np; p += 2) idxList[fill[pairs[p]]++] = pairs[p + 1];
    last = { total: s, counts, offs, idx: idxList, X, Y, Z, tx, ty, V };
    return s;
  }
  function uploadClusters(total) {
    const rows = Math.max(1, Math.ceil(total / IDXW));
    if (rows > idxCap) {
      if (T.idx) gl.deleteTexture(T.idx.t);
      idxCap = Math.ceil(rows * 1.3) + 4; T.idx = tex(IDXW, idxCap, gl.R32UI, gl.NEAREST);
    }
    gl.bindTexture(gl.TEXTURE_2D, T.idx.t);
    const full = Math.floor(total / IDXW);
    if (full) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, IDXW, full, gl.RED_INTEGER, gl.UNSIGNED_INT, idxList.subarray(0, full * IDXW));
    const rest = total - full * IDXW;
    if (rest) { const row = new Uint32Array(IDXW); row.set(idxList.subarray(full * IDXW, total)); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, full, IDXW, 1, gl.RED_INTEGER, gl.UNSIGNED_INT, row); }
    const cl = new Uint32Array(CL.X * CL.Y * CL.Z * 2);
    for (let c = 0; c < counts.length; c++) { cl[c * 2] = offs[c]; cl[c * 2 + 1] = counts[c]; }
    gl.bindTexture(gl.TEXTURE_2D, T.cl.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, CL.X * CL.Y, CL.Z, gl.RG_INTEGER, gl.UNSIGNED_INT, cl);
  }
  // pour l'écran : les lumières de la boîte d'un point du monde
  function lightsAt(p) {
    if (!last) return [];
    const V = last.V, x = p[0], y = p[1], z = p[2];
    const vx = V[0] * x + V[4] * y + V[8] * z + V[12], vy = V[1] * x + V[5] * y + V[9] * z + V[13], d = -(V[2] * x + V[6] * y + V[10] * z + V[14]);
    const i = Math.floor(((vx / (d * last.tx)) * 0.5 + 0.5) * CL.X), j = Math.floor(((vy / (d * last.ty)) * 0.5 + 0.5) * CL.Y), k = Math.floor(Math.log(d / CL.NEAR) / LOGR * CL.Z);
    const c = i + j * CL.X + k * CL.X * CL.Y;
    return { tile: [i, j, k], list: Array.from(last.idx.subarray(last.offs[c], last.offs[c] + last.counts[c])) };
  }

  // ---------- les sapins de cette image (hors champ écartés, détail selon la distance) ----------
  const inst0 = new Float32Array(WD.firs.length), inst1 = new Float32Array(WD.firs.length);
  function selectFirs(cam, VP) {
    const f = WD.firs; let n0 = 0, n1 = 0;
    for (let i = 0; i < f.length; i += 6) {
      const x = f[i], y = f[i + 1], z = f[i + 2], h = f[i + 3];
      const cy = y + h * 0.5, rr = h * 0.6;
      const cw = VP[3] * x + VP[7] * cy + VP[11] * z + VP[15];
      if (cw < -rr) continue;
      const cxx = VP[0] * x + VP[4] * cy + VP[8] * z + VP[12], cyy = VP[1] * x + VP[5] * cy + VP[9] * z + VP[13];
      const m = Math.max(cw, 0) + rr * 3;
      if (cxx > m || cxx < -m || cyy > m || cyy < -m) continue;
      const dist = Math.hypot(x - cam[0], y - cam[1], z - cam[2]);
      if (dist < 90 + h * 6) { inst0.set(f.subarray(i, i + 6), n0); n0 += 6; } else { inst1.set(f.subarray(i, i + 6), n1); n1 += 6; }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.inst0); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst0, 0, n0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.inst1); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst1, 0, n1);
    return [n0 / 6, n1 / 6];
  }

  // ---------- une image ----------
  // st : { t, cam: { pos, target, fov }, nLit (réel), heat, sweep, grid, expo, bloom, flakes, shadow: { c, size }, measure }
  function render(st) {
    const K = Object.assign({ bloom: 0.07, expo: 1.0, curve: 0.25, sat: 1.05, moon: 1.0, amb: 1.0, fog: 1.0, stars: 1.0, bulb: 1.0 }, st.tune || {});
    const c = st.cam, Lk = M4.look(c.pos, c.target, [0, 1, 0]);
    const proj = M4.persp(c.fov, W / H, 0.3, 6000), VP = M4.mul(proj, Lk.m);
    const ty = Math.tan(c.fov / 2), tx = ty * W / H;
    const nf = Math.min(NL, Math.max(0, st.nLit)), nLit = Math.min(NL, Math.ceil(nf));
    const prof = {}; let tp = performance.now(); const mark = (k) => { if (!st.prof) return; sync(); const n = performance.now(); prof[k] = Math.round(n - tp); tp = n; };
    const total = buildClusters(Lk.m, nLit, tx, ty); prof.cluster = Math.round(performance.now() - tp); tp = performance.now();
    uploadClusters(total);
    const nF = selectFirs(c.pos, VP);
    mark('upload');
    // l'ombre de la lune
    const shc = st.shadow?.c ?? c.target, shs = st.shadow?.size ?? 80;
    const sEye = [shc[0] + MOON[0] * 1500, shc[1] + MOON[1] * 1500, shc[2] + MOON[2] * 1500];
    const SL = M4.look(sEye, shc, [0, 1, 0]);
    const SM = M4.mul(M4.ortho(-shs, shs, -shs, shs, 1000, 2100), SL.m);
    const common = (pr, VPx) => {
      const u = pr.u; gl.useProgram(pr.p);
      if (u.uCam) gl.uniform3fv(u.uCam, c.pos); if (u.uMoon) gl.uniform3fv(u.uMoon, MOON);
      if (u.uTime) gl.uniform1f(u.uTime, st.t); if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, VPx);
      if (u.uStreet) gl.uniform4f(u.uStreet, WD.STREET.z0, WD.STREET.z1, WD.STREET.half, 0);
    };
    const drawAll = (VPx, shadow) => {
      common(shadow ? P.terrSh : P.terrain, VPx); gl.bindVertexArray(buf.terrain); gl.drawElements(gl.TRIANGLES, buf.terrainN, gl.UNSIGNED_INT, 0);
      const po = shadow ? P.objSh : P.obj; common(po, VPx);
      gl.uniform1f(po.u.uInst, 0); gl.bindVertexArray(buf.statics.vao); gl.drawElements(gl.TRIANGLES, buf.statics.n, gl.UNSIGNED_INT, 0);
      gl.uniform1f(po.u.uInst, 1);
      if (nF[0]) { gl.bindVertexArray(buf.fir0.vao); gl.drawElementsInstanced(gl.TRIANGLES, buf.fir0.n, gl.UNSIGNED_INT, 0, nF[0]); }
      if (nF[1]) { gl.bindVertexArray(buf.fir1.vao); gl.drawElementsInstanced(gl.TRIANGLES, buf.fir1.n, gl.UNSIGNED_INT, 0, nF[1]); }
    };
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    target(F.sm); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    drawAll(SM, true); gl.disable(gl.POLYGON_OFFSET_FILL); mark('shadow');
    // le G-buffer
    target(F.g); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawAll(VP, false); mark('gbuffer');
    // l'éclairage (plein écran, sans test de profondeur ; la profondeur reste attachée pour les ampoules et les flocons)
    target(F.hdrL); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    const pl = P.light; common(pl, VP);
    bind2(pl, 'uG0', T.g0, 0); bind2(pl, 'uG1', T.g1, 1); bind2(pl, 'uG2', T.g2, 2); bind2(pl, 'uDepth', T.depth, 3);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, T.sm.t); gl.uniform1i(pl.u.uShadow, 4);
    const clu = (pr, base) => {
      gl.activeTexture(gl.TEXTURE0 + base); gl.bindTexture(gl.TEXTURE_2D, T.idx.t); gl.uniform1i(pr.u.uIdx, base);
      gl.activeTexture(gl.TEXTURE0 + base + 1); gl.bindTexture(gl.TEXTURE_2D, T.cl.t); gl.uniform1i(pr.u.uCl, base + 1);
      bind2(pr, 'uLP', T.lp, base + 2); bind2(pr, 'uLC', T.lc, base + 3);
      gl.uniform4f(pr.u.uClDim, CL.X, CL.Y, CL.Z, LOGR); gl.uniform4f(pr.u.uClPx, W / CL.X, H / CL.Y, CL.NEAR, 0);
      gl.uniform3fv(pr.u.uFwd, Lk.f); gl.uniform1f(pr.u.uNf, nf);
    };
    clu(pl, 5);
    gl.uniformMatrix4fv(pl.u.uInvVP, false, M4.inv(VP)); gl.uniformMatrix4fv(pl.u.uSM, false, SM);
    gl.uniform2f(pl.u.uRes, W, H); gl.uniform3fv(pl.u.uCR, Lk.s); gl.uniform3fv(pl.u.uCU, Lk.u); gl.uniform2f(pl.u.uTan, tx, ty);
    gl.uniform1f(pl.u.uHeat, st.heat ?? 0); gl.uniform1f(pl.u.uSweep, st.sweep ?? 1); gl.uniform1f(pl.u.uGrid, st.grid ?? 1);
    gl.uniform1f(pl.u.uMoonK, K.moon); gl.uniform1f(pl.u.uAmb, K.amb); gl.uniform1f(pl.u.uFog, K.fog); gl.uniform1f(pl.u.uStars, K.stars);
    quad(); mark('light');
    // les ampoules et les flocons, testés contre la profondeur de la scène
    target(F.hdr); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.colorMask(true, true, true, false);
    if (nLit) {
      const pb = P.bulb; common(pb, VP); bind2(pb, 'uLP', T.lp, 0); bind2(pb, 'uLC', T.lc, 1);
      gl.uniform2f(pb.u.uRes, W, H); gl.uniform1f(pb.u.uNf, nf); gl.uniform1f(pb.u.uFocal, 1 / ty); gl.uniform1f(pb.u.uBulbK, K.bulb * (1 - (st.heat ?? 0) * 0.7));
      gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(buf.sprite); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nLit);
    }
    if ((st.flakes ?? 1) > 0) {
      const pf = P.flake; common(pf, VP); clu(pf, 0);
      gl.uniform2f(pf.u.uRes, W, H); gl.uniform1f(pf.u.uFocal, 1 / ty); gl.uniform1f(pf.u.uFlakes, st.flakes ?? 1); gl.uniform3f(pf.u.uBox, 36, 22, 36);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(buf.sprite); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, st.nFlakes ?? 14000);
    }
    gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
    mark('sprites');
    // la mesure : combien de lumières chaque pixel a-t-il vraiment additionnées ?
    let meas = null;
    if (st.measure) {
      target(F.avg); gl.useProgram(P.avg.p); bind2(P.avg, 'uT', T.hdr, 0); quad();
      const px = new Float32Array(T.avg.w * T.avg.h * 4); gl.readPixels(0, 0, T.avg.w, T.avg.h, gl.RGBA, gl.FLOAT, px);
      let s = 0, m = 0, g = 0, cnt = 0; for (let i = 0; i < px.length; i += 4) { s += px[i]; m = Math.max(m, px[i + 1]); g += px[i + 2]; cnt += px[i + 3]; }
      const area = W * H;
      meas = { avg: s / area, max: m, litPixels: g / area };
    }
    // le halo
    let src = T.hdr;
    T.bloom.forEach((b, i) => { target(F.bloom[i]); gl.useProgram(P.down.p); bind2(P.down, 'uT', src, 0); gl.uniform2f(P.down.u.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(P.down.u.uThr, i === 0 ? 0.6 : 0); quad(); src = b; });
    let low = T.bloom[T.bloom.length - 1];
    for (let i = T.bloom.length - 2; i >= 0; i--) { target(F.bloomUp[i]); gl.useProgram(P.up.p); bind2(P.up, 'uT', T.bloom[i], 0); bind2(P.up, 'uLow', low, 1); gl.uniform2f(P.up.u.uPx, 1 / low.w, 1 / low.h); gl.uniform1f(P.up.u.uW, 1.15); quad(); low = T.bloomUp[i]; }
    // l'image finale, réduite vers la toile
    target(F.ldr); const pf = P.final; gl.useProgram(pf.p);
    bind2(pf, 'uHdr', T.hdr, 0); bind2(pf, 'uBloom', T.bloomUp[0], 1);
    gl.uniform1f(pf.u.uTime, st.t); gl.uniform1f(pf.u.uGrain, st.grain ?? 0.018); gl.uniform2f(pf.u.uRes, W, H);
    gl.uniform1f(pf.u.uBloomK, K.bloom); gl.uniform1f(pf.u.uExpo, K.expo); gl.uniform1f(pf.u.uCurve, K.curve); gl.uniform1f(pf.u.uSat, K.sat);
    quad();
    target(null, gl.canvas.width, gl.canvas.height); gl.useProgram(P.copy.p); bind2(P.copy, 'uT', T.ldr, 0); gl.uniform2f(P.copy.u.uPx, 1 / gl.canvas.width, 1 / gl.canvas.height); quad();
    mark('post');
    const project = (p) => { const x = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12], y = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13], w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [(x / w * 0.5 + 0.5), 1 - (y / w * 0.5 + 0.5), w]; };
    return { prof, total, nLit, nf, firs: nF, meas, VP, project, clusters: CL.X * CL.Y * CL.Z };
  }
  function sync() { const px = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  // pour l'écran : la profondeur (le point du monde) sous un pixel de l'image, depuis le G-buffer
  window.ENGINE = { init, render, sync, lightsAt, CL, MOON, M4 };
})();
