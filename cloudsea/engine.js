// Le moteur du clip « mer de nuages » : un sommet au lever du soleil, au-dessus d'une mer de nuages.
// WebGL2, un seul shader plein écran (calculé au pixel), repris du moteur du ciel d'extra-42 (sky/engine.js) :
//   - l'atmosphère physique (Hillaire 2020 : transmittance, diffusion multiple, marche par pixel) : aucune couleur de ciel peinte ;
//   - une mer de nuages volumétrique (sommets en « choux-fleurs », ombre propre sur 2 km, diffusion multiple approchée),
//     qui coule avec le vent et se transforme lentement ;
//   - des sommets enneigés qui percent la mer de nuages et y projettent leur ombre ;
//   - au premier plan, en mètres : le rocher du sommet, un pin seul (champ de distance), Pixel en voxels (parcours de grille).
// Puis : rayons de soleil (flou radial), halo, courbe ACES, oiseaux, poussières dorées, grain.
// Unités : km pour le paysage, m pour le premier plan. Repère : origine au sol sous la caméra, y vers le haut, centre de la Terre en (0, -R, 0).
(function () {
  const R = 6371.0, RT = 6471.0;
  const EYE = 3.45; // altitude de l'œil (km)

  const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D;
const float R = ${R.toFixed(1)}, RT = ${RT.toFixed(1)}, PI = 3.14159265;
const vec3 RAY_S = vec3(5.802, 13.558, 33.1) * 1e-3;
const float MIE_S = 3.996e-3, MIE_E = 4.40e-3;
const vec3 OZO_A = vec3(0.650, 1.881, 0.085) * 1e-3;
uniform float uRay, uMie;
float altOf(vec3 p) {
  float q = p.y * p.y + 2.0 * R * p.y + dot(p.xz, p.xz);
  return q / (sqrt(max((p.y + R) * (p.y + R) + dot(p.xz, p.xz), 0.0)) + R);
}
vec3 upOf(vec3 p) { return normalize(p + vec3(0.0, R, 0.0)); }
void media(float h, out vec3 sS, out vec3 sE) {
  float dR = exp(-max(h, 0.0) / 8.0) * uRay, dM = exp(-max(h, 0.0) / 1.2) * uMie;
  float dO = max(0.0, 1.0 - abs(h - 25.0) / 15.0) * uRay;
  sS = RAY_S * dR + MIE_S * dM;
  sE = RAY_S * dR + MIE_E * dM + OZO_A * dO;
}
vec2 sph(vec3 ro, vec3 rd, float a, float h0) {
  vec3 oc = ro + vec3(0.0, R, 0.0);
  float b = dot(oc, rd);
  float c = (h0 - a) * (h0 + 2.0 * R + a);
  float d = b * b - c;
  if (d < 0.0) return vec2(1e9, -1e9);
  d = sqrt(d);
  return vec2(-b - d, -b + d);
}
const float HH = sqrt(RT * RT - R * R);
vec2 transUV(float r, float mu) {
  float rho = sqrt(max(r * r - R * R, 0.0));
  float disc = r * r * (mu * mu - 1.0) + RT * RT;
  float d = max(0.0, -r * mu + sqrt(max(disc, 0.0)));
  float dmin = RT - r, dmax = rho + HH;
  return vec2((d - dmin) / max(dmax - dmin, 1e-4), rho / HH);
}
`;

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

  const LIGHT = `
uniform sampler2D uTrans;
vec3 transTo(float h, float mu) { return texture(uTrans, transUV(R + h, mu)).rgb; }
vec3 sunAt(float h, float mu) {
  float r = R + max(h, 0.0);
  float muH = -sqrt(max(1.0 - (R / r) * (R / r), 0.0));
  return transTo(h, mu) * smoothstep(muH - 0.004, muH + 0.004, mu);
}
float phaseR(float c) { return 3.0 / (16.0 * PI) * (1.0 + c * c); }
float phaseM(float c) { const float g = 0.8; float k = 3.0 / (8.0 * PI) * (1.0 - g * g) / (2.0 + g * g); return k * (1.0 + c * c) / pow(1.0 + g * g - 2.0 * g * c, 1.5); }
`;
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

  // ---------- l'image ----------
  const FS_MAIN = COMMON + LIGHT + `
layout(location = 0) out vec4 o;
uniform sampler2D uMS; uniform sampler3D uDog;
uniform vec2 uRes; uniform float uTanF;
uniform vec3 uCam, uF, uR, uU, uSun;
uniform float uTime, uExpo, uSunSize, uDbg;
uniform vec2 uWind; uniform float uEvo;
uniform vec4 uTrunk[6];      // le tronc du pin : points (m) + rayon
uniform vec4 uPad[21];        // les coussins d'aiguilles : centre (m) + taille
uniform vec4 uPadR[21];       // leurs rayons (x, y, z) + inclinaison
uniform vec3 uDogPos, uDogF, uDogS; uniform vec3 uPal[10];
const float EYE = ${EYE.toFixed(3)};
vec3 msAt(float h, float mu) { return texture(uMS, vec2(mu * 0.5 + 0.5, clamp(h / (RT - R), 0.0, 1.0))).rgb; }

// ---------- bruit ----------
uint hu(uvec2 v) { uint h = v.x * 1597334677u ^ v.y * 3812015801u; h = (h ^ (h >> 16)) * 2246822519u; h = (h ^ (h >> 13)) * 3266489917u; return h ^ (h >> 16); }
float h2(vec2 p) { ivec2 i = ivec2(floor(p)); return float(hu(uvec2(i + 32768))) * (1.0 / 4294967295.0); }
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
float fbm2(vec2 p, int oct) { float a = 0.0, b = 0.5; for (int i = 0; i < 8; i++) { if (i >= oct) break; a += b * vnoise(p); b *= 0.5; p = M2 * p * 2.03 + 1.7; } return a; }
float billow(vec2 p, float oct) { float a = 0.0, b = 0.5; for (int i = 0; i < 6; i++) { float w = clamp(oct - float(i), 0.0, 1.0); if (w <= 0.0) break; a += b * w * abs(vnoise(p) * 2.0 - 1.0); b *= 0.5; p = M2 * p * 2.07 + 1.3; } return a; }

vec2 surf(vec3 p) { vec3 n = p + vec3(0.0, R, 0.0); float l = length(n.xz); return n.xz * (atan(l, n.y) * R / max(l, 1e-6)); }

// ---------- le relief (km) : des sommets qui percent la mer de nuages ----------
float eroded(vec2 p, int oct) { // bruit « érodé » (les pentes raides lissent les octaves suivantes), 0…1
  float a = 0.0, b = 1.0; vec2 d = vec2(0.0);
  for (int i = 0; i < 12; i++) { if (i >= oct) break; vec3 n = noised(p); d += n.yz; a += b * n.x / (1.0 + dot(d, d)); b *= 0.5; p = M2 * p * 2.0; }
  return a * 0.5 + 0.5;
}
float peak(vec2 q, vec2 c, float r, float H) { float d = length((q - c) * vec2(1.0, 0.8)) / r; return H * pow(max(1.0 - d, 0.0), 1.6); }
float massifs(vec2 q) {
  float m = 0.0;
  m = max(m, peak(q, vec2(-5.0, -30.0), 8.0, 2.6));   // le grand sommet à gauche
  m = max(m, peak(q, vec2(-1.0, -36.0), 4.5, 1.8));
  m = max(m, peak(q, vec2(13.0, -55.0), 11.0, 2.8));  // le massif à droite, plus loin
  m = max(m, peak(q, vec2(21.0, -50.0), 6.0, 2.1));
  m = max(m, peak(q, vec2(-30.0, -78.0), 14.0, 2.6));  // au loin
  m = max(m, peak(q, vec2(-2.0, -95.0), 10.0, 1.9));
  m = max(m, peak(q, vec2(45.0, -105.0), 18.0, 2.5));
  m = max(m, peak(q, vec2(-70.0, -140.0), 25.0, 2.9));
  m = max(m, peak(q, vec2(20.0, -170.0), 22.0, 2.6));
  return m;
}
float terrH(vec2 q, int oct) {
  float m = massifs(q);
  float e = eroded(q / 3.2 + 4.7, oct);
  float base = 1.7 + 0.5 * e;                       // le relief sous les nuages
  float r = length(q * vec2(1.0, 0.75));
  float home = EYE - 0.085 - 1.25 * pow(r / 1.1, 0.85) + 0.12 * (e - 0.5) * smoothstep(0.03, 0.2, r); // la montagne sous nos pieds
  return max(base + m * (0.55 + 0.75 * e), home);
}
float terrAt(vec3 p, int oct) { return terrH(surf(p), oct); }

// ---------- le premier plan (m) : le rocher du sommet ----------
const vec2 DOGXZ = vec2(${'${DOGXZ}'}), PINEXZ = vec2(${'${PINEXZ}'});
const float LEDGE_DOG = ${'${LEDGE_DOG}'}, LEDGE_PINE = ${'${LEDGE_PINE}'};
float rockH(vec2 m) { // hauteur (m) par rapport à l'œil
  float z = -m.y, x = m.x;
  float edge = 7.4 + 1.6 * (fbm2(vec2(x / 3.5, 3.0), 3) - 0.5) * 2.0 - 0.02 * x * x + 4.2 * smoothstep(-0.6, -2.4, x) * smoothstep(-4.5, -2.6, x); // le bord de la falaise (avancée du pin à gauche)
  float h = -1.75 - 0.03 * z - 0.004 * x * x;
  h -= 0.8 * pow(max(z - edge, 0.0), 1.5);
  h -= 0.6 * pow(max(abs(x - 0.3) - 5.5, 0.0), 1.5);
  float n = fbm2(m / 3.2 + 11.0, 4) - 0.5;
  float cr = 1.0 - abs(vnoise(m / 1.6 + 3.0) * 2.0 - 1.0);                // les fissures du granite
  h += 0.55 * n - 0.10 * pow(cr, 6.0) + 0.015 * (fbm2(m / 0.6 + 5.0, 2) - 0.5);
  float fd = length(m - DOGXZ), fp = length(m - PINEXZ);
  h = mix(h, LEDGE_DOG + 0.02 * (vnoise(m * 3.0) - 0.5), smoothstep(0.9, 0.4, fd));
  return h;
}
float rockDetail(vec2 m) { return 0.012 * (vnoise(m * 7.0) - 0.5) + 0.004 * (vnoise(m * 23.0) - 0.5); }

// ---------- le pin (m) ----------
float sdRC(vec3 p, vec3 a, vec3 b, float r1, float r2) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(r1, r2, h); }
float sdEll(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }
float trunkD(vec3 p) {
  float d = 1e9;
  for (int i = 0; i < 5; i++) d = min(d, sdRC(p, uTrunk[i].xyz, uTrunk[i + 1].xyz, uTrunk[i].w, uTrunk[i + 1].w));
  for (int i = 0; i < 7; i++) { // les branches, du tronc vers chaque coussin
    int k = i < 2 ? 2 : (i < 4 ? 3 : 4); if (i == 6) k = 1;
    d = min(d, sdRC(p, uTrunk[k].xyz, uPad[i].xyz - vec3(0.0, uPadR[i].y * 0.6, 0.0), 0.06, 0.035));
  }
  return d;
}
float padD(vec3 p, bool fine) {
  float d = 1e9;
  for (int i = 0; i < 21; i++) {
    vec3 q = p - uPad[i].xyz; float c = cos(uPadR[i].w), s = sin(uPadR[i].w); q.xy = mat2(c, -s, s, c) * q.xy;
    d = min(d, sdEll(q, uPadR[i].xyz));
  }
  if (d < 0.5) { // des touffes d'aiguilles
    d += 0.24 * (vnoise3(p * 2.3) - 0.55) + 0.1 * (vnoise3(p * 6.0 + 7.0) - 0.5);
    if (fine) d += 0.045 * (vnoise3(p * 17.0 + 2.0) - 0.5) + 0.02 * (vnoise3(p * 45.0) - 0.5);
  }
  return d;
}
float pineD(vec3 p, bool fine, out float mat) { float a = trunkD(p), b = padD(p, fine); mat = a < b ? 0.0 : 1.0; return min(a, b); }
// ---------- Pixel : une grille de voxels 16 × 16 × 20 (demi-voxels en profondeur) ----------
const float VS = 0.036;
float dogHit(vec3 ro, vec3 rd, out vec3 nrm, out float ci) { // ro, rd en m (monde) → t ou -1
  vec3 o = ro - uDogPos; vec3 lo = vec3(dot(o, uDogF), o.y, dot(o, uDogS)); vec3 ld = vec3(dot(rd, uDogF), rd.y, dot(rd, uDogS));
  vec3 cs = vec3(VS, VS, VS * 0.5);
  vec3 g0 = lo / cs + vec3(8.0, 2.0, 10.0); vec3 gd = ld / cs;
  vec3 bmin = vec3(0.0), bmax = vec3(16.0, 16.0, 20.0);
  vec3 inv = 1.0 / gd; vec3 t0 = (bmin - g0) * inv, t1 = (bmax - g0) * inv;
  vec3 tmn = min(t0, t1), tmx = max(t0, t1);
  float ta = max(max(tmn.x, tmn.y), tmn.z), tb = min(min(tmx.x, tmx.y), tmx.z);
  if (tb < max(ta, 0.0)) return -1.0;
  float t = max(ta, 0.0) + 1e-4;
  vec3 p = g0 + gd * t; ivec3 c = ivec3(clamp(floor(p), vec3(0.0), bmax - 1.0));
  ivec3 st = ivec3(sign(gd)); vec3 dl = abs(inv);
  vec3 nx = (vec3(c) + max(vec3(st), 0.0) - g0) * inv;
  vec3 lastN = -vec3(st) * vec3(equal(tmn, vec3(ta)));
  for (int i = 0; i < 64; i++) {
    float v = texelFetch(uDog, c, 0).r * 255.0;
    if (v > 0.5) {
      ci = v; vec3 nl = lastN;
      nrm = normalize(uDogF * nl.x + vec3(0.0, nl.y, 0.0) + uDogS * nl.z);
      return t;
    }
    if (nx.x < nx.y && nx.x < nx.z) { t = nx.x; nx.x += dl.x; c.x += st.x; lastN = vec3(-float(st.x), 0, 0); }
    else if (nx.y < nx.z) { t = nx.y; nx.y += dl.y; c.y += st.y; lastN = vec3(0, -float(st.y), 0); }
    else { t = nx.z; nx.z += dl.z; c.z += st.z; lastN = vec3(0, 0, -float(st.z)); }
    if (any(lessThan(c, ivec3(0))) || any(greaterThanEqual(c, ivec3(16, 16, 20)))) break;
  }
  return -1.0;
}

// ---------- la diffusion de l'air le long d'un rayon ----------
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
vec3 skyLight(vec3 ro, vec3 rd, float h0, int N) {
  vec2 ta = sph(ro, rd, RT - R, h0), tg = sph(ro, rd, 0.0, h0);
  float t0 = max(ta.x, 0.0), t1 = ta.y; if (tg.x > 0.0) t1 = min(t1, tg.x);
  vec3 T; return scatter(ro, rd, t0, t1, N, T);
}

// ---------- la mer de nuages ----------
const float CB = 1.2, CT = 3.05;
float topH(vec2 q, float oct) { // le dessus de la mer de nuages (km), q déjà poussé par le vent
  float swell = fbm2(q / 14.0 + 2.0, 3);
  float b = billow(q / 1.9, oct);
  return 2.05 + 0.55 * swell + 0.42 * b;
}
float cloudD(vec3 p, float oct, out float dTop) {
  float h = altOf(p);
  vec2 q = surf(p) + uWind;
  float top = topH(q, oct);
  dTop = top - h;
  if (dTop < -0.05 || h < CB) return 0.0;
  float d = smoothstep(-0.01, 0.10, dTop);
  float edge = 1.0 - smoothstep(0.0, 0.16, dTop);
  if (edge > 0.0 && oct > 2.5) {
    vec3 e3 = vec3(q * 5.0, h * 5.0 + uEvo);
    float er = vnoise3(e3) * 0.6 + vnoise3(e3 * 2.9 + 4.1) * 0.4;
    d -= edge * er * 0.75;
  }
  return clamp(d, 0.0, 1.0);
}
float shadowD(vec3 p, float oct) { float h = altOf(p); vec2 q = surf(p) + uWind; return smoothstep(-0.01, 0.1, topH(q, oct) - h); }
float peakShadow(vec3 p) { // l'ombre des sommets sur la mer de nuages (soleil rasant : longues ombres)
  float s = 1.0, t = 0.3;
  for (int i = 0; i < 18; i++) {
    vec3 q = p + uSun * t; float h = altOf(q);
    if (h > 5.6) break;
    float d = h - terrAt(q, 3);
    s = min(s, 8.0 * d / t + 0.0);
    t *= 1.32; t += 0.2;
  }
  return clamp(s, 0.0, 1.0);
}
vec4 clouds(vec3 ro, vec3 rd, float h0, float tmax, out float tAvg, vec3 amb) {
  tAvg = 0.0;
  vec2 tb = sph(ro, rd, CB, h0), tt = sph(ro, rd, CT, h0);
  float t0, t1;
  if (h0 < CT) { t0 = 0.0; t1 = tb.x > 0.0 && tb.x < 1e8 ? tb.x : tt.y; }
  else { if (tt.x < 0.0 || tt.x > 1e8) return vec4(0, 0, 0, 1); t0 = tt.x; t1 = tb.x > 0.0 && tb.x < 1e8 ? tb.x : tt.y; }
  t1 = min(min(t1, tmax), t0 + 320.0); t0 = max(t0, 0.0);
  if (t1 <= t0) return vec4(0, 0, 0, 1);
  float c = dot(rd, uSun);
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 L = vec3(0.0); float T = 1.0, wsum = 0.0;
  float t = t0 + 0.02 * jit;
  const float SIG = 30.0;
  bool inside = false; float tFine = -1.0; float pshadow = -1.0;
  for (int i = 0; i < 220; i++) {
    float dBig = clamp(0.03 + (t - t0) * 0.01 + t * 0.006, 0.03, 4.0);
    float dt = inside ? min(dBig, (0.012 + t * 0.0025) * (0.85 + 0.3 * jit)) : dBig;
    if (t > t1 || T < 0.01) break;
    vec3 p = ro + rd * (t + dt * 0.5);
    float oct = clamp(6.0 - log2(max(t, 1.0)) * 0.75, 2.0, 6.0);
    float dTop; float d = cloudD(p, oct, dTop);
    if (!inside && d > 0.002 && dt > 0.02) { inside = true; tFine = t + dt * 2.0; t = max(t - dt * 0.35, t0); continue; }
    if (d > 0.002) {
      float h = altOf(p); vec3 up = upOf(p); float muS = dot(up, uSun);
      if (pshadow < 0.0) pshadow = peakShadow(p);
      float so = max(oct - 1.5, 2.0);
      float od = SIG * (shadowD(p + uSun * 0.04, so) * 0.04 + shadowD(p + uSun * 0.16, so) * 0.12 + shadowD(p + uSun * 0.5, so - 1.0) * 0.34 + shadowD(p + uSun * 1.4, 2.0) * 0.9 + shadowD(p + uSun * 3.0, 2.0) * 1.6);
      vec3 sun = sunAt(h, muS) * pshadow;
      // diffusion multiple approchée (octaves : de moins en moins absorbée, de moins en moins dirigée)
      vec3 Ls = vec3(0.0); float a = 1.0, g = 0.72, k = 1.0;
      for (int j = 0; j < 4; j++) {
        float g1 = g, g2 = -0.25 * g;
        float ph = (0.75 * (1.0 - g1 * g1) / pow(1.0 + g1 * g1 - 2.0 * g1 * c, 1.5) + 0.25 * (1.0 - g2 * g2) / pow(1.0 + g2 * g2 - 2.0 * g2 * c, 1.5)) / (4.0 * PI);
        Ls += vec3(a * ph * exp(-od * k));
        a *= 0.55; g *= 0.5; k *= 0.3;
      }
      float powder = 1.0 - exp(-SIG * d * 0.25);
      float y = clamp((h - 1.9) / 1.0, 0.0, 1.0);
      vec3 S = sun * Ls * mix(0.6, 1.0, powder) * 3.0 + amb * mix(0.25, 1.0, y) * smoothstep(-0.2, 0.05, -dTop + 0.0 + 0.05) * 0.0 + amb * mix(0.3, 1.0, y) * 0.55 / PI;
      float sig = SIG * d, Ti = exp(-sig * dt);
      L += T * S * (1.0 - Ti); tAvg += T * (1.0 - Ti) * t; wsum += T * (1.0 - Ti); T *= Ti;
    } else if (inside && d <= 0.0 && t > tFine) { inside = false; }
    t += dt;
  }
  tAvg = wsum > 0.0 ? tAvg / wsum : t0;
  return vec4(L, T);
}

// ---------- le relief au loin ----------
const float HMAX = 5.6, FLOOR = 2.0;
float marchTerrain(vec3 ro, vec3 rd, float h0, float tStart) {
  vec2 tg = sph(ro, rd, FLOOR, h0);
  float tend = tg.x > 0.0 && tg.x < 1e8 ? tg.x : 400.0;
  tend = min(tend, 400.0);
  float t = tStart;
  for (int i = 0; i < 260; i++) {
    vec3 p = ro + rd * t;
    float h = altOf(p);
    if (h > HMAX && dot(rd, upOf(p)) > 0.0) break;
    vec2 q = surf(p);
    float db = h - max(2.25 + 1.32 * massifs(q), EYE - 0.02 - 1.25 * pow(length(q * vec2(1.0, 0.75)) / 1.1, 0.85) + 0.07); // borne haute du relief (sans bruit)
    if (db > 0.02) { t += max(db * 0.7, 0.001 * t + 0.002); if (t > tend) break; continue; }
    int oct = int(clamp(11.0 - log2(max(t, 0.05)) * 1.2, 3.0, 11.0));
    float d = h - terrH(q, oct);
    if (d < 0.0008 * max(t, 0.3)) return t;
    if (t > tend) break;
    t += max(d * 0.5, 0.001 * t + 0.002);
  }
  return -1.0;
}
float shadowTerrain(vec3 p) {
  float t = 0.03, s = 1.0;
  for (int i = 0; i < 28; i++) {
    vec3 q = p + uSun * t; float h = altOf(q);
    if (h > HMAX) break;
    float d = h - terrAt(q, 6);
    s = min(s, 14.0 * d / t);
    if (s < 0.0) break;
    t += clamp(d * 0.6, 0.05, 2.5);
  }
  return clamp(s, 0.0, 1.0);
}

// ---------- le premier plan : marches en mètres ----------
float marchRock(vec3 ro, vec3 rd, out float tSlab) { // ro en m (œil = 0) ; tSlab : où le rayon passe sous rocher + 0,4 m
  tSlab = -1.0;
  if (rd.y > -0.005) return -1.0;
  float t = 0.4;
  for (int i = 0; i < 200; i++) {
    vec3 p = ro + rd * t; float d = p.y - rockH(p.xz);
    if (tSlab < 0.0 && d < 0.42) tSlab = max(t - 0.05, 0.4);
    if (d < 0.0015 * t) {
      float a = t - max(d * 0.5, 0.0) - 0.05, b = t; // affinage
      for (int k = 0; k < 6; k++) { float m = 0.5 * (a + b); vec3 q = ro + rd * m; if (q.y - rockH(q.xz) < 0.0) b = m; else a = m; }
      return b;
    }
    t += max(d * 0.45, 0.006 + 0.004 * t);
    if (t > 90.0 || p.y < -60.0 || p.z < -17.0 || abs(p.x) > 11.0) break;
  }
  return -1.0;
}

// ---------- l'herbe (m) : des touffes, chacune de 5 brins, qui suivent le relief et plient au vent ----------
const float GC = 0.15; // taille d'une case (une touffe au plus par case)
float grassDens(vec2 m) {
  float z = -m.y;
  float patchy = smoothstep(0.25, 0.55, vnoise(m / 1.3 + 4.0)) * (0.75 + 0.25 * vnoise(m * 1.7));
  float band = smoothstep(2.2, 3.8, z);                        // pas d'herbe sous nos pieds
  float near = smoothstep(0.3, 0.55, length(m - DOGXZ)); // ni sous Pixel
  return clamp(patchy * band * near * 1.1, 0.0, 0.97);
}
float bladeD(vec3 q, vec3 root, float hgt, vec2 lean, float r0) {
  vec3 mid = root + vec3(lean.x * 0.3 * hgt, 0.55 * hgt, lean.y * 0.3 * hgt);
  vec3 tip = root + vec3(lean.x * hgt, hgt * (1.0 - 0.35 * dot(lean, lean)), lean.y * hgt);
  return min(sdRC(q, root, mid, r0, r0 * 0.7), sdRC(q, mid, tip, r0 * 0.7, 0.0005));
}
float grassD(vec3 q, out float tipK) { // q.y = hauteur au-dessus du rocher
  tipK = 0.0;
  if (q.y > 0.42) return q.y - 0.4;
  vec2 c0 = floor(q.xz / GC - 0.5);
  float d = 0.05;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
    vec2 cell = c0 + vec2(i, j);
    float hr = h2(cell + 71.0);
    vec2 pos = (cell + 0.2 + 0.6 * vec2(h2(cell + 3.0), h2(cell + 9.0))) * GC;
    if (hr > grassDens(pos)) continue;
    float H = (0.07 + 0.2 * h2(cell + 5.0)) * (0.7 + 0.5 * vnoise(pos * 0.9 + 1.0));
    // le vent : une rafale qui passe (6 par boucle), en vague le long du sol
    float w = 0.16 + 0.10 * sin(6.2831853 * 6.0 * uTime / 30.0 - dot(pos, vec2(1.6, 0.5)) * 1.3) + 0.04 * sin(6.2831853 * 13.0 * uTime / 30.0 + hr * 6.0);
    for (int k = 0; k < 8; k++) {
      float a = float(k) * 2.3998 + hr * 6.2831853;
      vec2 dir = vec2(cos(a), sin(a));
      float hk = H * (0.45 + 0.65 * h2(cell + float(k) * 13.0));
      vec2 lean = dir * (0.12 + 0.14 * h2(cell + float(k) * 7.0)) + vec2(-0.75, 0.3) * w;
      vec2 rp = pos + dir * (0.006 + 0.03 * h2(cell + float(k) * 3.7)); float bd = bladeD(q, vec3(rp.x, -0.03, rp.y), hk, lean, 0.0034);
      if (bd < d) { d = bd; tipK = clamp(q.y / hk, 0.0, 1.0); }
    }
  }
  return d;
}
float grassAt(vec3 p, out float tipK) { vec3 q = vec3(p.x, p.y - rockH(p.xz), p.z); return grassD(q, tipK); }
float marchGrass(vec3 ro, vec3 rd, float tIn, float tOut, out float tipK) {
  float t = tIn; tipK = 0.0;
  for (int i = 0; i < 110; i++) {
    vec3 p = ro + rd * t;
    float d = grassAt(p, tipK);
    if (d < 0.0006 + 0.0002 * t) return t;
    t += max(d * 0.8, 0.003 + 0.0006 * t);
    if (t > tOut) break;
  }
  return -1.0;
}
bool boxHit(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, out float ta, out float tb) {
  vec3 inv = 1.0 / rd; vec3 t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv;
  vec3 a = min(t0, t1), b = max(t0, t1); ta = max(max(a.x, a.y), a.z); tb = min(min(b.x, b.y), b.z);
  return tb > max(ta, 0.0);
}
uniform vec3 uPineMin, uPineMax;
float marchPine(vec3 ro, vec3 rd, out float mat) {
  float ta, tb; mat = 0.0;
  if (!boxHit(ro, rd, uPineMin, uPineMax, ta, tb)) return -1.0;
  float t = max(ta, 0.0);
  for (int i = 0; i < 120; i++) {
    vec3 p = ro + rd * t; float m; float d = pineD(p, true, m);
    if (d < 0.002 + 0.0008 * t) { mat = m; return t; }
    t += d * 0.6;
    if (t > tb) break;
  }
  return -1.0;
}
float pineShadow(vec3 p) { // ombre douce du pin sur le rocher
  float ta, tb; if (!boxHit(p, uSun, uPineMin, uPineMax, ta, tb)) return 1.0;
  float t = max(ta, 0.02), s = 1.0;
  for (int i = 0; i < 40; i++) {
    float m; float d = pineD(p + uSun * t, false, m);
    s = min(s, 10.0 * d / t);
    if (s < 0.01) break;
    t += clamp(d, 0.03, 0.5);
    if (t > tb) break;
  }
  return clamp(s, 0.0, 1.0);
}
float rockShadow(vec3 p) {
  float t = 0.05, s = 1.0;
  for (int i = 0; i < 30; i++) {
    vec3 q = p + uSun * t; float d = q.y - rockH(q.xz);
    s = min(s, 3.0 * d / t);
    if (s < 0.0 || q.y > 1.0) break;
    t += clamp(d * 0.6, 0.05, 2.0);
  }
  return clamp(s, 0.0, 1.0);
}

vec3 sunColEye() { return sunAt(EYE, uSun.y); }

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 ndc = (frag / uRes) * 2.0 - 1.0;
  vec3 rd = normalize(uF + uR * ndc.x * uTanF * (uRes.x / uRes.y) + uU * ndc.y * uTanF);
  vec3 ro = uCam; float h0 = altOf(ro); vec3 up0 = upOf(ro);
  vec3 amb = skyLight(ro, up0, h0, 8) * 2.6 + msAt(h0, dot(up0, uSun)) * 0.6;
  float mask = 0.0; vec3 col;

  // 1. le premier plan, en mètres
  vec3 rom = vec3(ro.x * 1000.0, (h0 - EYE) * 1000.0, ro.z * 1000.0);
  float tSlab; float tR = marchRock(rom, rd, tSlab);
  float tipK = 0.0; float tG = tSlab > 0.0 && uDbg != 9.0 ? marchGrass(rom, rd, tSlab, tR > 0.0 ? tR : tSlab + 6.0, tipK) : -1.0;
  float pm; float tP = uDbg == 10.0 ? -1.0 : marchPine(rom, rd, pm);
  vec3 dn; float dci; float tD = dogHit(rom, rd, dn, dci);
  float tF = 1e9; int which = 0;
  if (tR > 0.0) { tF = tR; which = 1; }
  if (tP > 0.0 && tP < tF) { tF = tP; which = 2; }
  if (tD > 0.0 && tD < tF) { tF = tD; which = 3; }
  if (tG > 0.0 && tG < tF) { tF = tG; which = 4; }
  vec3 sunE = sunColEye();
  vec3 skyUp = amb;
  // la lumière renvoyée par la mer de nuages, sous nous (chaude, venue de l'avant)
  vec3 cloudBounce = sunE * 0.07 + amb * 0.25;
  if (which > 0) {
    vec3 p = rom + rd * tF; vec3 n; vec3 alb; float rough = 0.8; vec3 emit = vec3(0.0); float trans = 0.0;
    if (which == 1) {
      float e = 0.004 + tF * 0.0015;
      e = max(e, 0.03);
      float hx = rockH(p.xz + vec2(e, 0.0)), hz = rockH(p.xz + vec2(0.0, e));
      float hc = rockH(p.xz);
      n = normalize(vec3(-(hx - hc), e, -(hz - hc)));
      float v = vnoise(p.xz * 1.3) * 0.6 + vnoise(p.xz * 6.0) * 0.4;
      alb = mix(vec3(0.10, 0.095, 0.09), vec3(0.22, 0.2, 0.18), v) * (0.8 + 0.4 * vnoise(p.xz * 14.0));
      float lichen = smoothstep(0.62, 0.8, vnoise(p.xz * 2.2 + 9.0)) * smoothstep(0.3, 0.7, n.y);
      alb = mix(alb, vec3(0.52, 0.36, 0.12), lichen * 0.6);
      float grass = smoothstep(0.55, 0.85, n.y) * smoothstep(0.45, 0.75, vnoise(p.xz * 0.9 + 2.0));
      alb = mix(alb, vec3(0.16, 0.19, 0.07), grass * 0.8);
    } else if (which == 2) {
      float e = 0.006; float m;
      n = normalize(vec3(pineD(p + vec3(e, 0, 0), true, m) - pineD(p - vec3(e, 0, 0), true, m),
                         pineD(p + vec3(0, e, 0), true, m) - pineD(p - vec3(0, e, 0), true, m),
                         pineD(p + vec3(0, 0, e), true, m) - pineD(p - vec3(0, 0, e), true, m)));
      if (pm < 0.5) { alb = vec3(0.13, 0.08, 0.06) * (0.7 + 0.6 * vnoise(vec2(p.y * 14.0, atan(n.z, n.x) * 3.0))); }
      else {
        alb = mix(vec3(0.035, 0.06, 0.025), vec3(0.08, 0.11, 0.04), vnoise3(p * 5.0));
        float m2; trans = smoothstep(-0.03, 0.12, padD(p + uSun * 0.18, false));
      }
    } else if (which == 4) {
      float e = 0.002, k;
      n = normalize(vec3(grassAt(p + vec3(e, 0, 0), k) - grassAt(p - vec3(e, 0, 0), k), grassAt(p + vec3(0, e, 0), k) - grassAt(p - vec3(0, e, 0), k), grassAt(p + vec3(0, 0, e), k) - grassAt(p - vec3(0, 0, e), k)));
      float hv = h2(floor(p.xz / GC) + 17.0), pv = vnoise(p.xz * 0.8 + 6.0);
      alb = mix(vec3(0.05, 0.07, 0.025), mix(vec3(0.30, 0.25, 0.10), vec3(0.14, 0.18, 0.05), clamp(hv * 0.6 + pv * 0.6 - 0.2, 0.0, 1.0)), tipK);
      trans = (0.15 + 0.85 * tipK * tipK) * (0.55 + 0.45 * hv);
    } else {
      n = dn;
      int ci = int(dci + 0.5);
      alb = uPal[ci];
      alb *= 1.5; if (ci == 6) emit = vec3(0.37, 0.94, 1.0) * 1.6; // l'œil
    }
    float ndl = max(dot(n, uSun), 0.0);
    float sh = 1.0;
    if (ndl > 0.0) {
      vec3 ps = p + n * 0.01;
      if (which != 2) sh *= pineShadow(ps);
      if (which == 1) sh *= rockShadow(ps);
      vec3 dn2; float dc2; if (which != 3) sh *= dogHit(ps, uSun, dn2, dc2) > 0.0 ? 0.3 : 1.0;
    }
    vec3 diff = sunE * ndl * sh;
    vec3 ambient = skyUp * (0.55 + 0.45 * n.y) + cloudBounce * max(0.0, -n.y * 0.5 + 0.5) * smoothstep(-0.2, 0.6, -dot(n, normalize(vec3(rd.x, 0.0, rd.z))) * -1.0 + 0.4);
    // lumière qui traverse les aiguilles à contre-jour
    float back = pow(max(dot(rd, uSun), 0.0), 6.0);
    vec3 tr = sunE * trans * (which == 4 ? (0.015 + 1.3 * pow(max(dot(rd, uSun), 0.0), 3.0)) * vec3(0.95, 0.78, 0.32) : (0.04 + 0.5 * back) * vec3(0.6, 0.75, 0.25));
    // reflet rasant (le liseré doré sur les arêtes)
    vec3 hv = normalize(uSun - rd); float spec = pow(max(dot(n, hv), 0.0), 24.0) * (which == 1 ? 0.01 : (which == 3 ? 0.25 : 0.04)) * sh;
    col = alb * (diff + ambient) / PI * 3.2 + tr * 0.25 + sunE * spec + emit;
    // un peu de brume (les mètres d'air entre l'œil et l'objet)
    float fog = 1.0 - exp(-tF * 0.0025);
    col = mix(col, amb * 0.35 + sunE * 0.04, fog);
    if (uDbg == 5.0) { float kk; col = vec3(1.0 - smoothstep(0.0, 0.01, grassAt(p + vec3(0.0, 0.03, 0.0), kk))); }
    if (uDbg == 4.0) { float kk; col = vec3(grassDens(p.xz), grassAt(p + vec3(0.0, 0.05, 0.0), kk) * 10.0, tG > 0.0 ? 1.0 : 0.0); }
    if (uDbg == 1.0) col = n * 0.5 + 0.5; if (uDbg == 3.0) col = vec3(which == 4 ? 1.0 : 0.0, which == 1 ? 1.0 : 0.0, tSlab > 0.0 ? 1.0 : 0.0);
  } else {
    // 2. le paysage, en km
    float tHit = marchTerrain(ro, rd, h0, 0.03);
    float tFloor = -1.0;
    if (tHit < 0.0) { vec2 tg = sph(ro, rd, FLOOR, h0); if (tg.x > 0.0 && tg.x < 1e8) tFloor = tg.x; }
    vec2 ta = sph(ro, rd, RT - R, h0);
    float tA0 = max(ta.x, 0.0), tA1 = ta.y;
    float tSurf = tHit > 0.0 ? tHit : tFloor;
    float tEnd = tSurf > 0.0 ? tSurf : tA1;
    float tc; vec4 cl = uDbg == 11.0 ? vec4(0,0,0,1) : clouds(ro, rd, h0, tSurf > 0.0 ? tSurf : 1e7, tc, amb);
    vec3 Tfull, Tc; vec3 Lfull = scatter(ro, rd, tA0, tEnd, tSurf > 0.0 ? 18 : 26, Tfull);
    vec3 Lc = vec3(0.0); Tc = vec3(1.0);
    if (cl.a < 0.999) Lc = scatter(ro, rd, tA0, max(tc, tA0), 12, Tc);
    vec3 back = vec3(0.0);
    if (tHit > 0.0) {
      vec3 p = ro + rd * tHit; vec3 up = upOf(p); float h = altOf(p); vec2 q = surf(p);
      float hh = terrH(q, 11);
      float muS = dot(up, uSun);
      vec3 sun = sunAt(h, muS);
      float e = max(0.004, tHit * 0.0012);
      float dhx = terrH(q + vec2(e, 0.0), 11) - hh, dhz = terrH(q + vec2(0.0, e), 11) - hh;
      vec3 tx = normalize(cross(up, vec3(0, 0, 1))), tz = cross(tx, up);
      vec3 n = normalize(up * e - tx * dhx - tz * dhz);
      float slope = 1.0 - dot(n, up);
      float v = vnoise(q * 3.0) * 0.5 + vnoise(q * 17.0) * 0.5;
      vec3 rock = mix(vec3(0.16, 0.14, 0.13), vec3(0.30, 0.26, 0.23), v);
      vec3 forest = mix(vec3(0.04, 0.06, 0.03), vec3(0.08, 0.09, 0.04), v);
      vec3 alb = mix(forest, rock, smoothstep(2.4, 2.9, hh + v * 0.3));
      float snow = smoothstep(3.2, 3.6, hh + v * 0.35 - slope * 0.4) * smoothstep(0.75, 0.35, slope);
      alb = mix(alb, vec3(0.88, 0.9, 0.95), snow);
      float sh = muS > -0.05 && dot(n, uSun) > 0.0 ? shadowTerrain(p + up * 0.002) : 0.0;
      float dif = max(dot(n, uSun), 0.0) * sh;
      vec3 skyA = amb * (0.5 + 0.5 * dot(n, up));
      back = alb * (sun * dif + skyA + cloudBounce * 0.4 * (1.0 - dot(n, up))) / PI * 3.2;
    } else if (tFloor > 0.0) {
      back = amb * 0.02;
    } else {
      float cs = dot(rd, uSun), sr = uSunSize;
      float disk = smoothstep(cos(sr), cos(sr * 0.85), cs);
      back = disk * vec3(1.0, 0.96, 0.9) * 2600.0 * Tfull;
      mask = cl.a;
    }
    col = Lc + Tc * cl.rgb + cl.a * (Lfull - Lc + Tfull * back);
    // des cirrus très haut (8 km), allumés par en dessous par le soleil rasant
    vec2 t8 = sph(ro, rd, 8.0, h0);
    if (tSurf < 0.0 && cl.a > 0.5 && t8.y > 0.0 && t8.y < 400.0) {
      vec3 p8 = ro + rd * t8.y; vec2 q = surf(p8) + uWind * 1.8 + vec2(0.0, 0.0);
      // des voiles fibreux : bruit étiré dans une direction oblique, déformé, par plaques
      mat2 rot = mat2(0.87, 0.5, -0.5, 0.87);
      vec2 qq = rot * q;
      vec2 w = qq * vec2(0.03, 0.09); w += 1.6 * vec2(fbm2(q * 0.025 + 3.0, 4), fbm2(q * 0.025 + 8.0, 4));
      float f = fbm2(vec2(w.x * 0.7, w.y * 2.2), 6);
      float cov = smoothstep(0.5, 0.68, fbm2(q * 0.016 + 23.0, 4));
      float a = smoothstep(0.5, 0.74, f) * cov * 0.55 * smoothstep(0.0, 0.04, dot(rd, up0));
      if (a > 0.001) {
        vec3 up8 = upOf(p8); float mu8 = dot(up8, uSun);
        float cth = dot(rd, uSun);
        vec3 C = sunAt(8.0, mu8) * (0.05 + 0.9 * pow(max(cth, 0.0), 12.0) + 0.12 * pow(max(cth, 0.0), 2.0)) + amb * 0.18;
        vec3 T8; vec3 L8 = scatter(ro, rd, tA0, t8.y, 8, T8);
        col = L8 + T8 * a * C + (1.0 - a) * (col - L8);
      }
    }
    if (uDbg == 2.0) col = vec3(cl.a);
  }
  col *= uExpo;
  o = vec4(col, mask);
}`;

  // ---------- la finition ----------
  const VS = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  const FS_DOWN = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uThr; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * 2.0 * uTexel;
  vec4 c = vec4(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(uTex, uv + vec2(x, y) * uTexel) * (x == 0 && y == 0 ? 4.0 : (x == 0 || y == 0 ? 2.0 : 1.0));
  c /= 16.0;
  if (uThr > 0.0) { float l = max(c.r, max(c.g, c.b)); c.rgb *= max(l - uThr, 0.0) / max(l, 1e-4); }
  o = vec4(min(c.rgb, vec3(200.0)), c.a);
}`;
  const FS_UP = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform sampler2D uAdd; uniform vec2 uTexel; uniform vec2 uOutSz; out vec4 o;
void main() { vec2 uv = gl_FragCoord.xy / uOutSz;
  vec3 c = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(uTex, uv + vec2(x, y) * uTexel).rgb * (x == 0 && y == 0 ? 4.0 : (x == 0 || y == 0 ? 2.0 : 1.0));
  o = vec4(c / 16.0 * 0.65 + texture(uAdd, uv).rgb, 1.0); }`;
  // les rayons du soleil : flou radial (vers le soleil) du ciel dégagé, au quart de la définition
  const FS_RAYS = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uSunUV, uOutSz; uniform float uAspect; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uOutSz;
  vec2 dv = (uSunUV - uv); float L = length(dv * vec2(uAspect, 1.0));
  vec3 acc = vec3(0.0); float w = 1.0, ws = 0.0;
  const int N = 64;
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < N; i++) {
    vec2 s = uv + dv * ((float(i) + j) / float(N)) * 0.97;
    vec4 c = texture(uTex, s);
    float l = dot(c.rgb, vec3(0.3, 0.5, 0.2));
    acc += min(c.rgb, vec3(6.0)) * c.a * smoothstep(0.6, 3.0, l) * w; ws += w; w *= 0.985;
  }
  o = vec4(acc / ws * exp(-L * 1.6), 1.0);
}`;
  const FS_FINAL = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform sampler2D uBloom0; uniform sampler2D uRays;
uniform vec2 uOut; uniform float uGrain, uSeed, uBloomK, uSat, uRaysK; uniform float uScale;
uniform vec4 uBird[8]; uniform vec4 uMote[40]; uniform vec3 uBirdCol, uMoteCol; out vec4 o;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float hh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
float bird(vec2 px, vec4 b) { // un oiseau planant, ailes en M ; b = (x, y, taille, battement)
  vec2 u = (px - b.xy) / b.z; float ax = abs(u.x);
  if (ax > 1.2 || abs(u.y) > 1.0) return 0.0;
  float flap = sin(b.w);
  float wing = mix(0.0, -0.35 * flap, smoothstep(0.0, 1.0, ax)) + 0.22 * sin(min(ax, 1.0) * 3.1416) * (0.6 + 0.4 * flap) * 1.0;
  float th = mix(0.13, 0.025, smoothstep(0.0, 1.0, ax));
  float body = length(u * vec2(1.0, 1.4) - vec2(0.0, 0.03)) - 0.11;
  float d = min(abs(u.y - wing) - th, body);
  return (1.0 - smoothstep(-0.02, 0.06, d)) * step(ax, 1.05);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uOut;
  vec3 c = texture(uTex, uv).rgb;
  c += texture(uBloom0, uv).rgb * 0.2 * uBloomK;
  c += texture(uRays, uv).rgb * uRaysK;
  // les poussières dorées dans la lumière (hors foyer)
  vec2 px = gl_FragCoord.xy / uScale; px.y = 1920.0 - px.y;
  for (int i = 0; i < 40; i++) {
    vec4 m = uMote[i]; if (m.w <= 0.0) continue;
    float d = length(px - m.xy) / m.z;
    c += uMoteCol * m.w * (smoothstep(1.0, 0.75, d) * 0.6 + exp(-d * d * 3.0) * 0.4);
  }
  // les oiseaux (silhouettes, un peu fondues dans l'air)
  for (int i = 0; i < 8; i++) { vec4 b = uBird[i]; if (b.z <= 0.0) continue; float a = bird(px, b); c = mix(c, uBirdCol * (0.3 + 0.7 * c), a * 0.92); }
  c = aces(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, uSat), 0.0);
  c = pow(c, vec3(1.0 / 2.2));
  // étalonnage : ombres un peu plus froides, hautes lumières crème
  c = mix(c, c * vec3(0.96, 0.99, 1.06), (1.0 - l) * 0.35);
  c += (hh(gl_FragCoord.xy) - 0.5) * uGrain;
  vec2 v = uv - 0.5; c *= 1.0 - dot(v * vec2(1.0, 0.8), v * vec2(1.0, 0.8)) * 0.45;
  o = vec4(c, 1.0);
}`;

  let gl, P = {}, W, H, SC, fbo = {}, dogTex;
  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); console.error(log); throw new Error(log); }
    return s;
  }
  function prog(fs) {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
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
  function bindTex(unit, t, loc, kind) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind ?? gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); }

  // opts : { dog: [x, z], ledgeDog, pine: [x, z], ledgePine }
  function init(canvas, scale = 1, opts = {}) {
    SC = scale; W = Math.round(1080 * SC); H = Math.round(1920 * SC);
    canvas.width = W; canvas.height = H;
    gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false });
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float manquant');
    const f = (v) => (+v).toFixed(4);
    const main = FS_MAIN.replace('${DOGXZ}', opts.dog.map(f).join(', ')).replace('${PINEXZ}', opts.pine.map(f).join(', '))
      .replace('${LEDGE_DOG}', f(opts.ledgeDog)).replace('${LEDGE_PINE}', f(opts.ledgePine));
    P.trans = prog(FS_TRANS); P.ms = prog(FS_MS); P.main = prog(main);
    P.down = prog(FS_DOWN); P.up = prog(FS_UP); P.rays = prog(FS_RAYS); P.fin = prog(FS_FINAL);
    fbo.trans = target(256, 64); fbo.ms = target(32, 32);
    fbo.hdr = target(W, H);
    fbo.b = [1, 2, 3, 4, 5].map((k) => target(W >> k, H >> k));
    fbo.u = [1, 2, 3, 4, 5].map((k) => target(W >> k, H >> k));
    fbo.rays = target(W >> 2, H >> 2);
    dogTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, dogTex);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 16, 16, 20, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(16 * 16 * 20));
    pass(P.trans, fbo.trans, (u) => { gl.uniform2f(u.uSize, 256, 64); gl.uniform1f(u.uRay, 1); gl.uniform1f(u.uMie, opts.mie ?? 1); });
    pass(P.ms, fbo.ms, (u) => { gl.uniform2f(u.uSize, 32, 32); gl.uniform1f(u.uRay, 1); gl.uniform1f(u.uMie, opts.mie ?? 1); bindTex(0, fbo.trans.t, u.uTrans); });
    return { W, H };
  }

  // s = { t, cam: { pos, fwd, right, up, tanF }, sun, sunUV, expo, wind, evo, mie, trunk, pads, padR, pineBox, dog: { pos, f, s, vox, pal }, birds, motes, ... }
  function render(s) {
    const c = s.cam;
    gl.bindTexture(gl.TEXTURE_3D, dogTex);
    gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, 16, 16, 20, gl.RED, gl.UNSIGNED_BYTE, s.dog.vox);
    pass(P.main, fbo.hdr, (u) => {
      gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uTanF, c.tanF);
      gl.uniform3fv(u.uCam, c.pos); gl.uniform3fv(u.uF, c.fwd); gl.uniform3fv(u.uR, c.right); gl.uniform3fv(u.uU, c.up);
      gl.uniform3fv(u.uSun, s.sun); gl.uniform1f(u.uTime, s.t); gl.uniform1f(u.uExpo, s.expo); gl.uniform1f(u.uSunSize, s.sunSize ?? 0.0095);
      gl.uniform1f(u.uRay, 1); gl.uniform1f(u.uMie, s.mie ?? 1); gl.uniform1f(u.uDbg, s.dbg ?? 0);
      gl.uniform2fv(u.uWind, s.wind); gl.uniform1f(u.uEvo, s.evo);
      gl.uniform4fv(u.uTrunk, s.trunk.flat()); gl.uniform4fv(u.uPad, s.pads.flat()); gl.uniform4fv(u.uPadR, s.padR.flat());
      gl.uniform3fv(u.uPineMin, s.pineBox[0]); gl.uniform3fv(u.uPineMax, s.pineBox[1]);
      gl.uniform3fv(u.uDogPos, s.dog.pos); gl.uniform3fv(u.uDogF, s.dog.f); gl.uniform3fv(u.uDogS, s.dog.s); gl.uniform3fv(u.uPal, s.dog.pal.flat());
      bindTex(0, fbo.trans.t, u.uTrans); bindTex(1, fbo.ms.t, u.uMS); bindTex(2, dogTex, u.uDog, gl.TEXTURE_3D);
    });
    let src = fbo.hdr;
    fbo.b.forEach((b, i) => {
      pass(P.down, b, (u) => { bindTex(0, src.t, u.uTex); gl.uniform2f(u.uTexel, 1 / src.w, 1 / src.h); gl.uniform1f(u.uThr, i === 0 ? (s.bloomThr ?? 1.5) : 0.0); });
      src = b;
    });
    let low = fbo.b[fbo.b.length - 1];
    for (let i = fbo.b.length - 2; i >= 0; i--) {
      const dst = fbo.u[i], add = fbo.b[i], lw = low;
      pass(P.up, dst, (u) => { bindTex(0, lw.t, u.uTex); bindTex(1, add.t, u.uAdd); gl.uniform2f(u.uTexel, 1 / lw.w, 1 / lw.h); gl.uniform2f(u.uOutSz, dst.w, dst.h); });
      low = dst;
    }
    // les rayons : depuis l'image au quart, sans seuil (le masque du ciel est dans l'alpha)
    const quarter = fbo.hdr; // échantillonné directement (filtre linéaire)
    pass(P.rays, fbo.rays, (u) => { bindTex(0, quarter.t, u.uTex); gl.uniform2fv(u.uSunUV, s.sunUV); gl.uniform2f(u.uOutSz, fbo.rays.w, fbo.rays.h); gl.uniform1f(u.uAspect, W / H); });
    pass(P.fin, null, (u) => {
      bindTex(0, fbo.hdr.t, u.uTex); bindTex(1, fbo.u[0].t, u.uBloom0); bindTex(2, fbo.rays.t, u.uRays);
      gl.uniform2f(u.uOut, W, H); gl.uniform1f(u.uScale, SC); gl.uniform1f(u.uGrain, s.grain ?? 0.018); gl.uniform1f(u.uSeed, (s.t * 13.7) % 100);
      gl.uniform1f(u.uBloomK, s.bloom ?? 0.35); gl.uniform1f(u.uSat, s.sat ?? 1.0); gl.uniform1f(u.uRaysK, s.raysK ?? 0.5);
      const B = new Float32Array(32); (s.birds ?? []).slice(0, 8).forEach((b, i) => B.set(b, i * 4)); gl.uniform4fv(u.uBird, B);
      const M = new Float32Array(160); (s.motes ?? []).slice(0, 40).forEach((m, i) => M.set(m, i * 4)); gl.uniform4fv(u.uMote, M);
      gl.uniform3fv(u.uBirdCol, s.birdCol ?? [0.05, 0.04, 0.06]); gl.uniform3fv(u.uMoteCol, s.moteCol ?? [1.0, 0.75, 0.4]);
    });
  }
  function sync() { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  window.ENGINE = { init, render, sync, R, RT, EYE };
})();
