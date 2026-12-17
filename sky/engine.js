// Le moteur du clip « Fly up until the sky turns BLACK. » : une planète entière, calculée au pixel.
// WebGL2, écrit de zéro. La couleur du ciel n'est pas peinte : elle vient de la lumière du soleil diffusée par l'air,
// selon la méthode des moteurs de jeu actuels (Hillaire 2020, « A Scalable and Production Ready Sky and Atmosphere
// Rendering Technique », celle du ciel d'Unreal Engine) :
//   1. une table de transmittance (ce qui reste de la lumière du soleil après la traversée de l'air, selon l'altitude et l'angle) ;
//   2. une table de diffusion multiple (la lumière qui rebondit plusieurs fois dans l'air) ;
//   3. pour chaque pixel : une marche le long du rayon de vue (diffusion de Rayleigh par les molécules, de Mie par les poussières,
//      absorption par l'ozone), à travers les nuages, jusqu'au relief ou à la mer.
// Unités : kilomètres. Repère local : origine à la surface (point de départ), y vers le haut, centre de la Terre en (0, -R, 0).
(function () {
  const R = 6371.0, RT = 6471.0; // rayon de la Terre, haut de l'atmosphère (100 km : la ligne de Kármán)

  const COMMON = `#version 300 es
precision highp float; precision highp int;
const float R = ${R.toFixed(1)}, RT = ${RT.toFixed(1)}, PI = 3.14159265;
// coefficients par km (valeurs de Bruneton 2017 et Hillaire 2020, pour la Terre)
const vec3 RAY_S = vec3(5.802, 13.558, 33.1) * 1e-3;  // Rayleigh : le bleu est diffusé ~6× plus que le rouge
const float MIE_S = 3.996e-3, MIE_E = 4.40e-3;          // Mie (poussières, gouttelettes) : diffuse toutes les couleurs
const vec3 OZO_A = vec3(0.650, 1.881, 0.085) * 1e-3;   // ozone : absorbe un peu de rouge et de vert
uniform float uRay, uMie; // réglages pédagogiques (1 = la vraie Terre ; 0 = sans air)
float altOf(vec3 p) { // altitude précise (évite de soustraire deux grands nombres)
  float q = p.y * p.y + 2.0 * R * p.y + dot(p.xz, p.xz);
  return q / (sqrt(max((p.y + R) * (p.y + R) + dot(p.xz, p.xz), 0.0)) + R);
}
vec3 upOf(vec3 p) { return normalize(p + vec3(0.0, R, 0.0)); }
void media(float h, out vec3 sS, out vec3 sE) { // diffusion et extinction à l'altitude h
  float dR = exp(-max(h, 0.0) / 8.0) * uRay, dM = exp(-max(h, 0.0) / 1.2) * uMie;
  float dO = max(0.0, 1.0 - abs(h - 25.0) / 15.0) * uRay;
  sS = RAY_S * dR + MIE_S * dM;
  sE = RAY_S * dR + MIE_E * dM + OZO_A * dO;
}
// intersection rayon / sphère centrée sur la Terre, rayon R + a ; h0 = altitude de l'origine
vec2 sph(vec3 ro, vec3 rd, float a, float h0) {
  vec3 oc = ro + vec3(0.0, R, 0.0);
  float b = dot(oc, rd);
  float c = (h0 - a) * (h0 + 2.0 * R + a);
  float d = b * b - c;
  if (d < 0.0) return vec2(1e9, -1e9);
  d = sqrt(d);
  return vec2(-b - d, -b + d);
}
// table de transmittance : paramétrage de Bruneton (2017)
const float HH = sqrt(RT * RT - R * R);
vec2 transUV(float r, float mu) {
  float rho = sqrt(max(r * r - R * R, 0.0));
  float disc = r * r * (mu * mu - 1.0) + RT * RT;
  float d = max(0.0, -r * mu + sqrt(max(disc, 0.0)));
  float dmin = RT - r, dmax = rho + HH;
  return vec2((d - dmin) / max(dmax - dmin, 1e-4), rho / HH);
}
`;

  // 1. la transmittance du soleil jusqu'à un point (sans la planète)
  const FS_TRANS = COMMON + `
out vec4 o; uniform vec2 uSize;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  float rho = HH * uv.y, r = sqrt(rho * rho + R * R);
  float dmin = RT - r, dmax = rho + HH, d = dmin + uv.x * (dmax - dmin);
  float mu = d == 0.0 ? 1.0 : (HH * HH - rho * rho - d * d) / (2.0 * r * d);
  mu = clamp(mu, -1.0, 1.0);
  vec3 ro = vec3(0.0, r - R, 0.0), rd = vec3(sqrt(1.0 - mu * mu), mu, 0.0);
  vec3 od = vec3(0.0); const int N = 64;
  for (int i = 0; i < N; i++) {
    float t = (float(i) + 0.5) / float(N) * d;
    vec3 p = ro + rd * t; vec3 sS, sE; media(altOf(p), sS, sE); od += sE * (d / float(N));
  }
  o = vec4(exp(-od), 1.0);
}`;

  // fonctions partagées par la diffusion multiple et le rendu
  const LIGHT = `
uniform sampler2D uTrans;
vec3 transTo(float h, float mu) { return texture(uTrans, transUV(R + h, mu)).rgb; }
// la lumière du soleil qui arrive en un point : atténuée par l'air, coupée par l'ombre de la planète (bord adouci)
vec3 sunAt(float h, float mu) {
  float r = R + max(h, 0.0);
  float muH = -sqrt(max(1.0 - (R / r) * (R / r), 0.0));
  return transTo(h, mu) * smoothstep(muH - 0.004, muH + 0.004, mu);
}
float phaseR(float c) { return 3.0 / (16.0 * PI) * (1.0 + c * c); }
float phaseM(float c) { const float g = 0.8; float k = 3.0 / (8.0 * PI) * (1.0 - g * g) / (2.0 + g * g); return k * (1.0 + c * c) / pow(1.0 + g * g - 2.0 * g * c, 1.5); }
`;
  // 2. diffusion multiple (Hillaire 2020, §5.5) : pour chaque altitude et hauteur du soleil, la lumière rediffusée
  const FS_MS = COMMON + LIGHT + `
out vec4 o; uniform vec2 uSize;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  float muS = uv.x * 2.0 - 1.0, h = max(uv.y * (RT - R), 0.01);
  vec3 sunD = vec3(sqrt(max(1.0 - muS * muS, 0.0)), muS, 0.0), ro = vec3(0.0, h, 0.0);
  vec3 L2 = vec3(0.0), fms = vec3(0.0);
  const int ND = 8, NS = 20; const vec3 ALB = vec3(0.3);
  for (int a = 0; a < ND; a++) for (int b = 0; b < ND; b++) {
    float cz = 1.0 - 2.0 * (float(a) + 0.5) / float(ND), sz = sqrt(1.0 - cz * cz), ph = 2.0 * PI * (float(b) + 0.5) / float(ND);
    vec3 rd = vec3(sz * cos(ph), cz, sz * sin(ph));
    vec2 tg = sph(ro, rd, 0.0, h), ta = sph(ro, rd, RT - R, h);
    bool ground = tg.x > 0.0;
    float tmax = ground ? tg.x : ta.y;
    vec3 T = vec3(1.0), L = vec3(0.0), F = vec3(0.0);
    float dt = tmax / float(NS);
    for (int i = 0; i < NS; i++) {
      vec3 p = ro + rd * (float(i) + 0.5) * dt; float hp = altOf(p); vec3 up = upOf(p);
      vec3 sS, sE; media(hp, sS, sE);
      vec3 Ti = exp(-sE * dt);
      vec3 S = sS * sunAt(hp, dot(up, sunD)) / (4.0 * PI);
      vec3 Sint = (S - S * Ti) / max(sE, 1e-6), Fint = (sS - sS * Ti) / max(sE, 1e-6);
      L += T * Sint; F += T * Fint; T *= Ti;
    }
    if (ground) { vec3 pg = ro + rd * tmax; vec3 up = upOf(pg); L += T * sunAt(0.0, dot(up, sunD)) * max(dot(up, sunD), 0.0) * ALB / PI; }
    L2 += L; fms += F;
  }
  L2 /= float(ND * ND); fms /= float(ND * ND);
  o = vec4(L2 / (1.0 - fms), 1.0);
}`;

  // 3. l'image
  const FS_MAIN = COMMON + LIGHT + `
out vec4 o;
uniform sampler2D uMS;
uniform vec2 uRes, uOff; uniform float uTanF;
uniform vec3 uCam, uF, uR, uU, uSun;
uniform float uTime, uLoop, uExpo, uClouds, uTerrain, uStars, uSunSize;
uniform vec2 uCloudOff; uniform float uCloudBias; uniform vec4 uHoleSeg; uniform float uHoleR; uniform float uCity; uniform float uJit; uniform float uRefine; uniform float uDbg;
vec3 msAt(float h, float mu) { return texture(uMS, vec2(mu * 0.5 + 0.5, clamp(h / (RT - R), 0.0, 1.0))).rgb; }

// ---------- bruit ----------
uint hu(uvec2 v) { uint h = v.x * 1597334677u ^ v.y * 3812015801u; h = (h ^ (h >> 16)) * 2246822519u; h = (h ^ (h >> 13)) * 3266489917u; return h ^ (h >> 16); }
float h2(vec2 p) { ivec2 i = ivec2(floor(p)); return float(hu(uvec2(i + 32768))) * (1.0 / 4294967295.0); }
// bruit de valeurs avec ses dérivées (quintique), entre -1 et 1
vec3 noised(vec2 x) {
  vec2 p = floor(x), w = fract(x);
  vec2 u = w * w * w * (w * (w * 6.0 - 15.0) + 10.0), du = 30.0 * w * w * (w * (w - 2.0) + 1.0);
  float a = h2(p), b = h2(p + vec2(1, 0)), c = h2(p + vec2(0, 1)), d = h2(p + vec2(1, 1));
  float k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  return vec3(-1.0 + 2.0 * (a + k1 * u.x + k2 * u.y + k4 * u.x * u.y), 2.0 * du * vec2(k1 + k4 * u.y, k2 + k4 * u.x));
}
float vnoise(vec2 x) { vec2 p = floor(x), w = fract(x), u = w * w * (3.0 - 2.0 * w);
  return mix(mix(h2(p), h2(p + vec2(1, 0)), u.x), mix(h2(p + vec2(0, 1)), h2(p + vec2(1, 1)), u.x), u.y); }
const mat2 M2 = mat2(0.8, -0.6, 0.6, 0.8);
float h3(vec3 p) { ivec3 i = ivec3(floor(p)) + 32768; return float(hu(uvec2(uint(i.x) * 73856093u ^ uint(i.z), uint(i.y) * 19349663u))) * (1.0 / 4294967295.0); }
float vnoise3(vec3 x) { vec3 p = floor(x), w = fract(x), u = w * w * (3.0 - 2.0 * w);
  return mix(mix(mix(h3(p), h3(p + vec3(1, 0, 0)), u.x), mix(h3(p + vec3(0, 1, 0)), h3(p + vec3(1, 1, 0)), u.x), u.y),
             mix(mix(h3(p + vec3(0, 0, 1)), h3(p + vec3(1, 0, 1)), u.x), mix(h3(p + vec3(0, 1, 1)), h3(p + vec3(1, 1, 1)), u.x), u.y), u.z); }

// coordonnées 2D à la surface (projection azimutale équidistante autour du point de départ)
vec2 surf(vec3 p) {
  vec3 n = p + vec3(0.0, R, 0.0); float l = length(n.xz);
  return n.xz * (atan(l, n.y) * R / max(l, 1e-6));
}
// ---------- le relief (km) ----------
const vec2 ORIGIN = vec2(${'${ORIGIN}'});
float landMask(vec2 q) { // continents : grandes formes sur des centaines de km
  vec2 p = q / 420.0; float a = 0.0, b = 0.5;
  for (int i = 0; i < 5; i++) { a += b * (vnoise(p) * 2.0 - 1.0); b *= 0.5; p = M2 * p * 2.03; }
  return a;
}
float heightL(vec2 q, int oct) {
  q += ORIGIN;
  float c = landMask(q) + 0.10;
  if (c < -0.08) return -0.3 + c;
  // montagnes : bruit à dérivées « érodé » (les pentes raides lissent les octaves suivantes)
  vec2 p = q / 7.0; float a = 0.0, b = 1.0; vec2 d = vec2(0.0);
  for (int i = 0; i < 14; i++) { if (i >= oct) break; vec3 n = noised(p); d += n.yz; a += b * n.x / (1.0 + dot(d, d)); b *= 0.5; p = M2 * p * 2.0; }
  float m = a * 0.5 + 0.5;                       // 0 … 1
  float inland = smoothstep(-0.08, 0.10, c);
  return c * 0.8 + (m * m * 2.9 - 0.35) * inland - 0.06 * (1.0 - inland);
}
float heightAt(vec3 p, int oct) { return heightL(surf(p), oct); }

// ---------- la diffusion le long d'un rayon ----------
// renvoie la lumière diffusée vers l'œil entre t0 et t1 ; T = transmittance
vec3 scatter(vec3 ro, vec3 rd, float t0, float t1, int N, out vec3 T) {
  T = vec3(1.0); vec3 L = vec3(0.0);
  if (t1 <= t0) return L;
  float c = dot(rd, uSun), pR = phaseR(c), pM = phaseM(c);
  float tp = t0;
  for (int i = 0; i < 48; i++) {
    if (i >= N) break;
    float s = (float(i) + 1.0) / float(N); s = s * s * (3.0 - 2.0 * s) * 0.5 + s * 0.5;
    float tn = mix(t0, t1, s), dt = tn - tp, tm = 0.5 * (tp + tn); tp = tn;
    vec3 p = ro + rd * tm; float h = altOf(p);
    if (h > RT - R) continue;
    float muS = dot(upOf(p), uSun);
    vec3 sS, sE; media(h, sS, sE);
    float dR = exp(-max(h, 0.0) / 8.0) * uRay, dM = exp(-max(h, 0.0) / 1.2) * uMie;
    vec3 sun = sunAt(h, muS);
    vec3 S = sun * (RAY_S * dR * pR + MIE_S * dM * pM) + msAt(h, muS) * sS;
    vec3 Ti = exp(-sE * dt);
    L += T * (S - S * Ti) / max(sE, vec3(1e-7)); T *= Ti;
  }
  return L;
}
vec3 skyLight(vec3 ro, vec3 rd, float h0, int N) { // le ciel dans une direction (sans relief)
  vec2 ta = sph(ro, rd, RT - R, h0), tg = sph(ro, rd, 0.0, h0);
  float t0 = max(ta.x, 0.0), t1 = ta.y; if (tg.x > 0.0) t1 = min(t1, tg.x);
  vec3 T; return scatter(ro, rd, t0, t1, N, T);
}

// ---------- les nuages : une couche de cumulus entre 1,5 et 3,2 km ----------
const float CB = 1.5, CT = 4.6;
float fbmC(vec2 p, float oct) { float a = 0.0, b = 0.5; for (int i = 0; i < 6; i++) { float w = clamp(oct - float(i), 0.0, 1.0); if (w <= 0.0) break; a += b * mix(0.5, vnoise(p), w); b *= 0.5; p = M2 * p * 2.07 + 1.3; } return a; }
float cloudCover(vec2 q) { // où sont les champs de nuages (structures de 50 à 300 km)
  vec2 g = (q + ORIGIN) / 160.0;
  float big = fbmC(g, 4.0) / 0.9375;
  return clamp(smoothstep(0.40, 0.70, big) * 1.05 + uCloudBias, 0.0, 1.0);
}
float gEro = 1.0; float gIter = 0.0;
float cloudD(vec3 p, float oct) {
  float h = altOf(p); float y = (h - CB) / (CT - CB);
  if (y < 0.0 || y > 1.0) return 0.0;
  vec2 q = surf(p) + uCloudOff;
  float cov = cloudCover(q);
  { vec2 pa = surf(p) - uHoleSeg.xy, ba = uHoleSeg.zw - uHoleSeg.xy; float hd = length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
    cov *= smoothstep(uHoleR, uHoleR * 2.5, hd); } // la trouée où passe la caméra
  if (cov <= 0.01) return 0.0;
  float base = fbmC((q + ORIGIN) / 4.2, oct) / 0.98;          // les cellules de cumulus (~4 km)
  float b = base * (0.55 + 0.6 * cov);
  float shape = min((b - 0.37 - 0.42 * y * y) * 2.2, y * 2.5); // fond plat ; plus on monte, plus il faut de matière : des dômes
  vec3 e3 = vec3((q + ORIGIN) * 1.9, h * 1.9); float er = vnoise3(e3) * 0.65 + vnoise3(e3 * 2.7 + 4.1) * 0.35 * gEro; // effilochage des bords (s'efface au loin)
  shape -= (1.0 - smoothstep(0.0, 0.4, shape)) * er * 0.24 * gEro;
  return clamp(shape * 5.0, 0.0, 1.0) * uClouds;
}
// marche dans la couche de nuages : couleur (prémultipliée) + transmittance + distance moyenne
vec4 clouds(vec3 ro, vec3 rd, float h0, float tmax, out float tAvg, vec3 amb) {
  tAvg = 0.0; if (uClouds <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
  vec2 tb = sph(ro, rd, CB, h0), tt = sph(ro, rd, CT, h0);
  float t0, t1;
  if (h0 < CB) { t0 = tb.y; t1 = tt.y; }
  else if (h0 < CT) { t0 = 0.0; t1 = tb.x > 0.0 && tb.x < 1e8 ? tb.x : tt.y; }
  else { if (tt.x < 0.0 || tt.x > 1e8) return vec4(0, 0, 0, 1); t0 = tt.x; t1 = tb.x > 0.0 && tb.x < 1e8 ? tb.x : tt.y; }
  t1 = min(min(t1, tmax), t0 + 260.0); t0 = max(t0, 0.0);
  if (t1 <= t0) return vec4(0, 0, 0, 1);
  float c = dot(rd, uSun);
  // fonction de phase à deux lobes (vers l'avant : le liseré doré ; vers l'arrière : un peu)
  float g1 = 0.75, g2 = -0.2;
  float ph = 0.7 * (1.0 - g1 * g1) / pow(1.0 + g1 * g1 - 2.0 * g1 * c, 1.5) + 0.3 * (1.0 - g2 * g2) / pow(1.0 + g2 * g2 - 2.0 * g2 * c, 1.5);
  ph /= 4.0 * PI;
  vec3 L = vec3(0.0); float T = 1.0, wsum = 0.0;
  float jit = uJit > 0.5 ? fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) : 0.5;
  float t = t0 + 0.04 * (jit - 0.5) + 0.02;
  float oct = uDbg == 10.0 ? 5.0 : clamp(6.5 - log2(max(t0, 1.0)) * 0.7, 2.0, 6.0);
  const float SIG = 24.0; // extinction des nuages (par km, densité 1)
  bool inside = false; float tFine = -1.0; int dbgI = 0;
  for (int i = 0; i < 200; i++) {
    float dBig = clamp(0.04 + (t - t0) * 0.02 + t * 0.012, 0.04, 6.0);
    float dt = inside ? min(dBig, (0.03 + t * 0.005) * (0.85 + 0.3 * jit)) : dBig;
    if (t > t1 || T < 0.01) break;
    dbgI = i;
    vec3 p = ro + rd * (t + dt * 0.5);
    gEro = uDbg == 9.0 ? 1.0 : clamp(0.25 / dt, 0.0, 1.0);
    oct = clamp(6.5 - log2(max(t, 1.0)) * 0.7, 2.0, 6.0);
    float d = cloudD(p, oct);
    if (uRefine > 0.5 && !inside && d > 0.002 && dt > 0.05) { inside = true; tFine = t + dt * 2.0; t = max(t - dt * 0.25, t0); continue; } // on recule et on affine à l'entrée du nuage
    if (d > 0.002) {
      float h = altOf(p); vec3 up = upOf(p); float muS = dot(up, uSun);
      // ombre propre : deux échantillons vers le soleil
      float ds = cloudD(p + uSun * 0.1, max(oct - 1.0, 2.0)) * 0.1 + cloudD(p + uSun * 0.4, max(oct - 2.0, 2.0)) * 0.3;
      if (uDbg == 8.0) ds = 0.0;
      float beer = exp(-SIG * ds), powder = 1.0 - exp(-SIG * d * 0.3);
      float y = clamp((h - CB) / (CT - CB), 0.0, 1.0);
      vec3 sun = sunAt(h, muS);
      vec3 S = sun * (beer * ph * mix(0.5, 1.0, powder) + 0.10 * exp(-SIG * ds * 0.15)) + amb * mix(0.45, 1.0, y) * 0.9 / PI;
      if (uDbg == 7.0) S = amb * 0.3;
      float sig = SIG * d, Ti = exp(-sig * dt);
      L += T * S * (1.0 - Ti); tAvg += T * (1.0 - Ti) * t; wsum += T * (1.0 - Ti); T *= Ti;
    } else if (inside && d <= 0.0 && t > tFine) { inside = false; }
    t += dt;
  }
  tAvg = wsum > 0.0 ? tAvg / wsum : t0;
  gIter = float(dbgI) / 200.0;
  return vec4(L, T);
}

// ---------- le relief : marche sur la carte des hauteurs ----------
const float HMAX = 3.2;
float marchTerrain(vec3 ro, vec3 rd, float h0) {
  vec2 ts = sph(ro, rd, HMAX, h0);
  float t0 = h0 > HMAX ? ts.x : 0.0;
  if (t0 > 1e8 || t0 < 0.0 && h0 > HMAX) return -1.0;
  vec2 tg = sph(ro, rd, -0.4, h0);
  float tend = tg.x > 0.0 ? tg.x : (h0 > HMAX ? ts.y : 1e9);
  tend = min(tend, h0 > HMAX ? ts.y : 2500.0);
  float t = max(t0, 0.0);
  for (int i = 0; i < 220; i++) {
    vec3 p = ro + rd * t;
    float lod = log2(max(t, 0.05));
    int oct = int(clamp(10.0 - lod * 1.3, 3.0, 11.0));
    float hs = max(heightAt(p, oct), 0.0);
    float d = altOf(p) - hs;
    if (d < 0.0015 * max(t, 0.3)) return t;
    if (t > tend) break;
    t += max(d * 0.45, 0.0012 * t + 0.003);
  }
  return -1.0;
}
float shadowTerrain(vec3 p) { // le relief qui fait de l'ombre au soleil (pas de 24, adoucie)
  float t = 0.03, s = 1.0;
  for (int i = 0; i < 26; i++) {
    vec3 q = p + uSun * t; float h = altOf(q);
    if (h > HMAX) break;
    float d = h - max(heightAt(q, 6), 0.0);
    s = min(s, 12.0 * d / t);
    if (s < 0.0) break;
    t += clamp(d * 0.6, 0.05, 2.5);
  }
  return clamp(s, 0.0, 1.0);
}

void main() {
  vec2 frag = gl_FragCoord.xy + uOff;
  vec2 ndc = (frag / uRes) * 2.0 - 1.0;
  vec3 rd = normalize(uF + uR * ndc.x * uTanF * (uRes.x / uRes.y) + uU * ndc.y * uTanF);
  vec3 ro = uCam; float h0 = altOf(ro); vec3 up0 = upOf(ro);
  // le ciel ambiant (en haut) pour éclairer les nuages et le sol
  vec3 amb = skyLight(ro + up0 * max(0.0, 3.0 - h0), up0, max(h0, 3.0), 8) * 2.6 + msAt(max(h0, 3.0), dot(up0, uSun)) * 0.6;

  // 1. le relief ou la mer
  float tHit = -1.0;
  if (uTerrain > 0.0) tHit = marchTerrain(ro, rd, h0);
  if (tHit < 0.0) { vec2 tg0 = sph(ro, rd, 0.0, h0); if (tg0.x > 0.0 && tg0.x < 1e8) tHit = tg0.x; } // la marche n'a rien trouvé : le niveau de la mer
  vec2 ta = sph(ro, rd, RT - R, h0);
  float tA0 = max(ta.x, 0.0), tA1 = ta.y;
  float tEnd = tHit > 0.0 ? tHit : tA1;
  // 2. les nuages devant le relief
  float tc; vec4 cl = clouds(ro, rd, h0, tHit > 0.0 ? tHit : 1e7, tc, amb);
  // 3. l'air entre l'œil et le nuage, puis jusqu'au fond
  vec3 Tfull, Tc; vec3 Lfull = scatter(ro, rd, tA0, tEnd, tHit > 0.0 ? 20 : 28, Tfull);
  vec3 Lc = vec3(0.0); Tc = vec3(1.0);
  if (cl.a < 0.999) Lc = scatter(ro, rd, tA0, max(tc, tA0), 10, Tc);

  vec3 surfc = vec3(0.0);
  if (tHit > 0.0) {
    vec3 p = ro + rd * tHit; vec3 up = upOf(p); float h = altOf(p);
    vec2 q = surf(p);
    float hh = heightL(q, 12);
    float muS = dot(up, uSun);
    vec3 sun = sunAt(max(h, 0.0), muS);
    // l'ombre des nuages sur le sol
    float cs = 1.0;
    if (uClouds > 0.0) { vec2 tcb = sph(p, uSun, CB + 0.5, h); if (tcb.y > 0.0) { vec3 pc = p + uSun * tcb.y; cs = exp(-30.0 * cloudD(pc, 3.0) * 0.6); } }
    if (hh <= 0.0) {
      // la mer : reflet du ciel (Fresnel) et du soleil, plus sombre en profondeur
      float e = 0.0015 * tHit + 0.0005;
      vec2 wq = q * 9.0; float ph = 6.2831853 * uTime / uLoop;
      vec3 n1 = noised(wq + vec2(ph * 2.0, 0.0)), n2 = noised(M2 * wq * 2.3 - vec2(0.0, ph * 3.0));
      vec2 g = (n1.yz + n2.yz * 0.5) * 0.04 / (1.0 + tHit * 0.08);
      // les normales s'aplanissent au loin ; la rugosité les remplace (reflet du soleil étalé)
      vec3 tx = normalize(cross(up, vec3(0, 0, 1))), tz = cross(tx, up);
      vec3 n = normalize(up - tx * g.x - tz * g.y);
      vec3 rr = reflect(rd, n); if (dot(rr, up) < 0.01) rr = normalize(rr + up * (0.01 - dot(rr, up)));
      float F = 0.02 + 0.98 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
      vec3 sky = skyLight(p + up * 0.01, rr, max(h, 0.0) + 0.01, 8);
      float rough = clamp(0.06 + tHit * 0.0012, 0.06, 0.5);
      vec3 hv = normalize(uSun - rd); float nh = max(dot(n, hv), 0.0);
      float a2 = rough * rough; float D = a2 / (PI * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
      vec3 spec = sun * cs * D * F * 0.25 / max(dot(n, -rd), 0.05) * step(0.0, muS);
      vec3 deep = (sun * max(muS, 0.0) * cs * 0.4 + amb * 0.6) * vec3(0.004, 0.018, 0.03);
      float coast = smoothstep(-0.08, 0.0, hh);
      deep = mix(deep, (sun * max(muS, 0.0) * cs + amb) * vec3(0.02, 0.06, 0.06), coast * 0.6);
      surfc = deep * (1.0 - F) + sky * F + spec;
    } else {
      float e = max(0.004, tHit * 0.0012);
      vec2 tx2 = q + vec2(e, 0.0), tz2 = q + vec2(0.0, e);
      float dhx = heightL(tx2, 12) - hh, dhz = heightL(tz2, 12) - hh;
      vec3 tx = normalize(cross(up, vec3(0, 0, 1))), tz = cross(tx, up);
      vec3 n = normalize(up * e - tx * dhx - tz * dhz);
      float slope = 1.0 - dot(n, up);
      // les couleurs du sol : plage, forêt, roche, neige
      float v = vnoise(q * 3.0) * 0.5 + vnoise(q * 17.0) * 0.5;
      vec3 rock = mix(vec3(0.20, 0.17, 0.14), vec3(0.32, 0.27, 0.22), v);
      vec3 forest = mix(vec3(0.045, 0.075, 0.03), vec3(0.09, 0.11, 0.045), v);
      vec3 alb = mix(forest, rock, smoothstep(0.18, 0.42, slope + (hh - 1.4) * 0.25));
      alb = mix(vec3(0.42, 0.38, 0.30), alb, smoothstep(0.002, 0.008, hh));
      float snow = smoothstep(1.75, 2.1, hh + v * 0.25) * smoothstep(0.55, 0.3, slope);
      alb = mix(alb, vec3(0.85, 0.88, 0.92), snow);
      float sh = muS > -0.05 && dot(n, uSun) > 0.0 ? shadowTerrain(p + up * 0.002) : 0.0;
      float dif = max(dot(n, uSun), 0.0) * sh * cs;
      vec3 skyA = amb * (0.5 + 0.5 * dot(n, up));
      surfc = alb * (sun * dif + skyA) / PI * 3.2;
      // les lumières des villes, côté nuit : des grappes sur les plaines côtières
      if (uCity > 0.0) {
        float night = smoothstep(0.02, -0.1, muS);
        float town = smoothstep(0.78, 0.97, vnoise(q / 7.0 + 3.1)) * smoothstep(0.9, 0.2, hh) * smoothstep(0.3, 0.1, slope);
        float spark = pow(vnoise(q * 1.3), 4.0) * 2.0 + pow(vnoise(q * 0.31 + 7.0), 3.0);
        surfc += vec3(1.0, 0.62, 0.28) * town * spark * night * 0.05 * uCity;
      }
    }
  }
  // 4. le fond : soleil et étoiles
  vec3 bg = vec3(0.0);
  if (tHit < 0.0) {
    vec2 tg = sph(ro, rd, 0.0, h0);
    bool hitPlanet = tg.x > 0.0 && tg.x < 1e8;
    if (!hitPlanet) {
      float cs = dot(rd, uSun), sr = uSunSize;
      float disk = smoothstep(cos(sr), cos(sr * 0.85), cs);
      bg += disk * vec3(1.0, 0.96, 0.9) * 2600.0 * Tfull;
      // étoiles : une grille de directions, une étoile au plus par case
      if (uStars > 0.0) {
        vec3 a = abs(rd); vec2 uv; float f;
        if (a.x > a.y && a.x > a.z) { uv = rd.yz / a.x; f = rd.x > 0.0 ? 0.0 : 1.0; }
        else if (a.y > a.z) { uv = rd.xz / a.y; f = rd.y > 0.0 ? 2.0 : 3.0; }
        else { uv = rd.xy / a.z; f = rd.z > 0.0 ? 4.0 : 5.0; }
        vec2 g = uv * 260.0; vec2 cell = floor(g);
        float rnd = h2(cell + f * 1000.0);
        if (rnd > 0.955) {
          vec2 sp = vec2(h2(cell + 17.0 + f * 1000.0), h2(cell + 51.0 + f * 1000.0));
          float dd = length(fract(g) - sp) * (uRes.y / 260.0) / (uTanF * 2.0) * 1.0;
          float mag = pow((rnd - 0.955) / 0.045, 8.0);
          vec3 col = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.85, 0.7), h2(cell + 3.0));
          bg += col * mag * exp(-dd * dd * 2.2) * 0.9 * uStars * Tfull;
        }
      }
    }
  }
  vec3 back = tHit > 0.0 ? surfc : bg;
  vec3 col = Lc + Tc * cl.rgb + cl.a * (Lfull - Lc + Tfull * back);
  col *= uExpo;
  if (uDbg == 1.0) col = vec3(cl.a) * 3.0; else if (uDbg == 2.0) col = vec3(gIter) * 3.0; else if (uDbg == 3.0) col = vec3(tc / 30.0) * 3.0; else if (uDbg == 4.0) col = Lc * uExpo; else if (uDbg >= 5.0 && uDbg != 6.0) col = cl.rgb * uExpo; else if (uDbg == 6.0) col = Tc;
  o = vec4(col, 1.0);
}`;

  // 4. la finition : halo (bloom) au quart, courbe ACES, grain
  const VS = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  const FS_DOWN = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uThr; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * 2.0 * uTexel;
  vec3 c = vec3(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(uTex, uv + vec2(x, y) * uTexel).rgb * (x == 0 && y == 0 ? 4.0 : (x == 0 || y == 0 ? 2.0 : 1.0));
  c /= 16.0;
  if (uThr > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= max(l - uThr, 0.0) / max(l, 1e-4); }
  o = vec4(min(c, vec3(200.0)), 1.0);
}`;
  const FS_UP = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform sampler2D uAdd; uniform vec2 uTexel; uniform vec2 uOutSz; out vec4 o;
void main() { vec2 uv = gl_FragCoord.xy / uOutSz;
  vec3 c = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(uTex, uv + vec2(x, y) * uTexel).rgb * (x == 0 && y == 0 ? 4.0 : (x == 0 || y == 0 ? 2.0 : 1.0));
  o = vec4(c / 16.0 * 0.65 + texture(uAdd, uv).rgb, 1.0); }`;
  const FS_FINAL = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform sampler2D uBloom0;
uniform vec2 uOut; uniform float uGrain, uSeed, uBloomK, uSat; out vec4 o;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float hh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
void main() {
  vec2 uv = gl_FragCoord.xy / uOut;
  vec3 c = texture(uTex, uv).rgb;
  vec3 b = texture(uBloom0, uv).rgb * 0.2;
  c += b * uBloomK;
  c = aces(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, uSat), 0.0);
  c = pow(c, vec3(1.0 / 2.2));
  c += (hh(gl_FragCoord.xy) - 0.5) * uGrain;
  vec2 v = uv - 0.5; c *= 1.0 - dot(v, v) * 0.35;
  o = vec4(c, 1.0);
}`;

  let gl, P = {}, W, H, SC, tex = {}, fbo = {}, info = {};
  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); console.error(log); throw new Error(log); }
    return s;
  }
  function prog(fs) {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function target(w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  }
  function pass(pr, tgt, set) {
    gl.useProgram(pr.p); gl.bindFramebuffer(gl.FRAMEBUFFER, tgt ? tgt.f : null);
    gl.viewport(0, 0, tgt ? tgt.w : W, tgt ? tgt.h : H);
    set && set(pr.u); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function bindTex(unit, t, loc) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); }

  function init(canvas, scale = 1, opts = {}) {
    SC = scale; W = Math.round(1080 * SC); H = Math.round(1920 * SC);
    canvas.width = W; canvas.height = H;
    gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false });
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float manquant');
    const origin = opts.origin ?? [0, 0];
    const main = FS_MAIN.replace('${ORIGIN}', origin.map((v) => v.toFixed(3)).join(', '));
    P.trans = prog(FS_TRANS); P.ms = prog(FS_MS); P.main = prog(main);
    P.down = prog(FS_DOWN); P.up = prog(FS_UP); P.fin = prog(FS_FINAL);
    fbo.trans = target(256, 64); fbo.ms = target(32, 32);
    fbo.hdr = target(W, H);
    fbo.b = [target(W >> 1, H >> 1), target(W >> 2, H >> 2), target(W >> 3, H >> 3), target(W >> 4, H >> 4)];
    fbo.u = [target(W >> 1, H >> 1), target(W >> 2, H >> 2), target(W >> 3, H >> 3), target(W >> 4, H >> 4), target(W >> 5, H >> 5)];
    fbo.b.push(target(W >> 5, H >> 5));
    luts(1, 1);
    return { W, H };
  }
  let lutKey = '';
  function luts(ray, mie) {
    const k = ray + ':' + mie; if (k === lutKey) return; lutKey = k;
    pass(P.trans, fbo.trans, (u) => { gl.uniform2f(u.uSize, 256, 64); gl.uniform1f(u.uRay, ray); gl.uniform1f(u.uMie, mie); });
    pass(P.ms, fbo.ms, (u) => { gl.uniform2f(u.uSize, 32, 32); gl.uniform1f(u.uRay, ray); gl.uniform1f(u.uMie, mie); bindTex(0, fbo.trans.t, u.uTrans); });
  }

  // s = { t, loop, cam: { pos, fwd, right, up, tanF }, sun, expo, clouds, terrain, stars, ray, mie, bloom, grain, sat }
  function render(s) {
    luts(s.ray ?? 1, s.mie ?? 1);
    const c = s.cam;
    pass(P.main, fbo.hdr, (u) => {
      gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uOff, 0, 0); gl.uniform1f(u.uTanF, c.tanF);
      gl.uniform3fv(u.uCam, c.pos); gl.uniform3fv(u.uF, c.fwd); gl.uniform3fv(u.uR, c.right); gl.uniform3fv(u.uU, c.up);
      gl.uniform3fv(u.uSun, s.sun); gl.uniform1f(u.uTime, s.t); gl.uniform1f(u.uLoop, s.loop);
      gl.uniform1f(u.uExpo, s.expo); gl.uniform1f(u.uClouds, s.clouds ?? 1); gl.uniform1f(u.uTerrain, s.terrain ?? 1);
      gl.uniform1f(u.uStars, s.stars ?? 0); gl.uniform1f(u.uSunSize, s.sunSize ?? 0.0085);
      gl.uniform1f(u.uRay, s.ray ?? 1); gl.uniform1f(u.uMie, s.mie ?? 1);
      gl.uniform2fv(u.uCloudOff, s.cloudOff ?? [0, 0]); gl.uniform1f(u.uCloudBias, s.cloudBias ?? 0); gl.uniform4fv(u.uHoleSeg, s.holeSeg ?? [0, 0, 0, 1]); gl.uniform1f(u.uHoleR, s.holeR ?? 0); gl.uniform1f(u.uCity, s.city ?? 0); gl.uniform1f(u.uJit, s.jit ?? 1); gl.uniform1f(u.uRefine, s.refine ?? 1); gl.uniform1f(u.uDbg, s.dbg ?? 0);
      bindTex(0, fbo.trans.t, u.uTrans); bindTex(1, fbo.ms.t, u.uMS);
    });
    // halo : seuil, réductions successives, puis remontée
    let src = fbo.hdr;
    fbo.b.forEach((b, i) => {
      pass(P.down, b, (u) => { bindTex(0, src.t, u.uTex); gl.uniform2f(u.uTexel, 1 / src.w, 1 / src.h); gl.uniform1f(u.uThr, i === 0 ? (s.bloomThr ?? 1.5) : 0.0); });
      src = b;
    });
    // remontée : chaque niveau = le sien + le niveau du dessous agrandi (filtre en tente)
    let low = fbo.b[fbo.b.length - 1];
    for (let i = fbo.b.length - 2; i >= 0; i--) {
      const dst = fbo.u[i], add = fbo.b[i], lw = low;
      pass(P.up, dst, (u) => { bindTex(0, lw.t, u.uTex); bindTex(1, add.t, u.uAdd); gl.uniform2f(u.uTexel, 1 / lw.w, 1 / lw.h); gl.uniform2f(u.uOutSz, dst.w, dst.h); });
      low = dst;
    }
    pass(P.fin, null, (u) => {
      bindTex(0, fbo.hdr.t, u.uTex); bindTex(1, fbo.u[0].t, u.uBloom0);
      gl.uniform2f(u.uOut, W, H); gl.uniform1f(u.uGrain, s.grain ?? 0.02); gl.uniform1f(u.uSeed, (s.t * 13.7) % 100);
      gl.uniform1f(u.uBloomK, s.bloom ?? 0.35); gl.uniform1f(u.uSat, s.sat ?? 1.0);
    });
  }
  function sync() { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  window.ENGINE = { init, render, sync, R, RT };
})();
