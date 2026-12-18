// Le moteur du clip « Why do trees POP IN? », écrit de zéro en WebGL2.
// Il fait ce que font les jeux pour dessiner une forêt immense, et chaque astuce se règle à part (le plan les allume une à une) :
//   cull    : la caméra du « jeu » n'envoie pas au GPU les arbres hors de son champ (frustum culling)
//   lod     : distances de passage LOD 0 → 1 → 2 → 3 (3 = imposteur, une photo de l'arbre sur 2 triangles)
//   fade    : largeur du fondu entre deux niveaux (0 = l'arbre « saute » d'un niveau à l'autre : le pop)
// Les arbres sont choisis chaque image par le processeur (comme un jeu) ; les compteurs renvoyés sont les vrais nombres de cette image.
// La caméra filmée (cam) et la caméra du jeu (lodCam) peuvent être séparées : on voit alors de haut ce que le jeu voit.
// Autour : relief avec ombres, lac qui reflète, ciel du soir, brume, rayons du soleil, halo, étalonnage.
(function () {
  const WD = window.WORLD, TR = window.TREES;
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
  };
  function norm(v) { const l = Math.hypot(...v); return v.map((x) => x / l); }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  const SUN = norm([-0.55, 0.42, 0.72]); // la lune : derrière la caméra, à gauche
  const TH = TR.H; // hauteur d'un arbre de taille 1
  const IMP = { S: 512, box: 26, cy: 11.5, views: [0, 45, 90] }; // les photos des imposteurs : 3 hauteurs de vue

  const COMMON = `
precision highp float; precision highp int;
uniform vec3 uSun, uCam; uniform float uTime, uLoop, uAur, uPxAng;
uniform vec3 uLampP[3], uLampN[3]; uniform float uLampK;
const float PI = 3.14159265;
// uSun est ici la lune (derrière la caméra, à gauche) : une lumière froide et douce
const vec3 MOONC = vec3(0.24, 0.31, 0.54);
const vec3 LAMPC = vec3(1.0, 0.50, 0.17);
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
float fbm3(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 3; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
// la lumière chaude des fenêtres du chalet (3 sources, chacune tournée vers dehors)
vec3 lamp(vec3 p, vec3 N){
  vec3 c = vec3(0.0);
  for (int i = 0; i < 3; i++){
    vec3 L = uLampP[i] - p; float d2 = dot(L, L); L *= inversesqrt(d2);
    float cone = 0.25 + 0.75 * max(dot(-L, uLampN[i]), 0.0);
    c += LAMPC * max(dot(N, L) * 0.85 + 0.15, 0.0) * cone / (d2 + 2.0);
  }
  return c * uLampK;
}
vec3 ambient(vec3 N){
  return mix(vec3(0.010, 0.016, 0.034), vec3(0.042, 0.062, 0.115), N.y * 0.5 + 0.5) + vec3(0.0, 0.026, 0.016) * uAur * (N.y * 0.5 + 0.5);
}
// ---------- l'aurore boréale ----------
// trois rideaux verticaux (des nappes), au nord (−z), entre 100 et ~300 km d'altitude (1 unité = 100 km).
// Pour chaque rayon, on cherche à quelle altitude il traverse chaque nappe (point fixe : la nappe ondule en z selon x),
// puis la couleur dépend de cette altitude : vert de l'oxygène en bas (557,7 nm), rouge-violet en haut (630 nm), lisière rose (azote).
float wave(float x, float k, float a){
  vec2 o = vec2(cos(a), sin(a));
  return 1.4 * (n2(vec2(x * 1.05 + k * 5.1, k * 2.3) + o * 0.2) - 0.5) * 2.0
       + 0.32 * (n2(vec2(x * 3.2 + k * 9.7, k * 4.1 + 7.0) + o * 0.28) - 0.5) * 2.0
       + 0.06 * (n2(vec2(x * 9.0 + k * 3.3, 11.0 + k) + o * 0.45) - 0.5) * 2.0;
}
vec3 aurora(vec3 d){
  if (d.y < 0.004 || d.z > -0.05) return vec3(0.0);
  float a = 2.0 * PI * uTime / uLoop;
  vec3 acc = vec3(0.0);
  for (int k = 0; k < 3; k++){
    float fk = float(k);
    float Z0 = -(2.2 + fk * 1.6);
    float h = 1.5, x = 0.0;
    for (int it = 0; it < 5; it++){ x = d.x * h / d.y + fk * 1.7; h = (Z0 + wave(x, fk, a)) * d.y / d.z; }
    float base = 1.0 + 0.10 * (n2(vec2(x * 0.9 + fk * 7.0, 3.0) + vec2(cos(a), sin(a)) * 0.25) - 0.5);
    float y = h - base;
    if (y < -0.05 || y > 3.0) continue;
    float prof = smoothstep(-0.03, 0.05, y) * exp(-max(y, 0.0) * (1.25 + 0.3 * fk));
    // les rayons verticaux du rideau (ils glissent lentement le long de la nappe)
    float st = n2(vec2(x * 30.0 + 0.8 * sin(a + fk), fk * 13.0)) * 0.6 + n2(vec2(x * 80.0 - 0.6 * sin(a * 2.0 + fk), fk * 5.0)) * 0.4;
    st = 0.45 + 0.55 * st * st * 1.6;
    // où le rideau est allumé
    float on = smoothstep(0.25, 0.7, n2(vec2(x * 1.3 + fk * 3.3, 5.0 + fk) + vec2(cos(a), sin(a)) * 0.18));
    // la nappe vue par la tranche est plus lumineuse (le rayon la traverse plus longtemps)
    float wp = (wave(x + 0.02, fk, a) - wave(x - 0.02, fk, a)) / 0.04;
    float edge = 1.0 / max(abs(dot(normalize(vec2(-wp, 1.0)), normalize(d.xz))), 0.14);
    float I = prof * st * on * min(edge, 7.0) * (1.0 - 0.28 * fk);
    vec3 col = mix(vec3(0.10, 1.0, 0.42), vec3(0.55, 0.18, 0.75), smoothstep(0.3, 1.2, y));
    col = mix(col, vec3(0.08, 0.9, 0.62), 0.35 * n2(vec2(x * 0.7 + fk, 9.0)));
    col += vec3(1.0, 0.22, 0.7) * exp(-pow((y + 0.01) / 0.035, 2.0)) * 0.55 * n2(vec2(x * 2.0 + fk * 4.0, 2.0) + vec2(cos(a), sin(a)) * 0.3);
    acc += col * I;
  }
  return acc * 0.16 * uAur * smoothstep(0.0, 0.05, d.y);
}
// ---------- les étoiles ----------
vec3 stars(vec3 d){
  vec3 ad = abs(d); vec2 uv; float face;
  if (ad.x > ad.y && ad.x > ad.z) { uv = d.yz / ad.x; face = sign(d.x); } else if (ad.y > ad.z) { uv = d.xz / ad.y; face = 2.0 + sign(d.y); } else { uv = d.xy / ad.z; face = 4.0 + sign(d.z); }
  const float NS = 360.0;
  vec2 g = uv * NS, id = floor(g), f = fract(g); id += face * 1013.0;
  // la Voie lactée : une bande plus dense d'étoiles
  vec3 nm = normalize(vec3(0.62, 0.42, 0.66));
  float band = exp(-pow(dot(d, nm) / 0.2, 2.0));
  if (h21(id) < 0.972 - 0.02 * band) return vec3(0.0);
  vec2 sp = vec2(h21(id + 3.1), h21(id + 7.7)) * 0.7 + 0.15;
  float dd = length(f - sp) / NS / (1.0 / max(max(ad.x, ad.y), ad.z));
  float px = max(uPxAng, 1e-5) * 0.85;
  float mag = pow(h21(id + 11.3), 10.0) * 5.0 + 0.04 + 0.12 * h21(id + 5.2);
  float tw = 0.82 + 0.18 * sin(2.0 * PI * uTime / uLoop * (3.0 + floor(h21(id + 2.2) * 5.0)) + h21(id) * 40.0);
  vec3 tint = mix(vec3(0.75, 0.85, 1.15), vec3(1.15, 0.92, 0.7), h21(id + 9.9));
  return tint * mag * tw * exp(-dd * dd / (px * px));
}
vec3 milky(vec3 d){
  vec3 nm = normalize(vec3(0.62, 0.42, 0.66));
  float b = exp(-pow(dot(d, nm) / 0.16, 2.0));
  vec3 t = normalize(cross(nm, vec3(0.0, 1.0, 0.0))); vec3 u = cross(nm, t);
  vec2 q = vec2(dot(d, t), dot(d, u)) * 6.0;
  float dust = fbm(q * 1.5 + 4.0);
  return vec3(0.010, 0.012, 0.020) * b * (0.5 + 1.2 * dust) * smoothstep(0.55, 0.3, fbm3(q * 3.0)) ;
}
// le ciel de nuit
vec3 skyGrad(vec3 d){
  float h = max(d.y, 0.0);
  vec3 zen = vec3(0.004, 0.008, 0.022), hor = vec3(0.030, 0.045, 0.072);
  vec3 c = mix(hor, zen, pow(smoothstep(0.0, 0.7, h), 0.55));
  c += MOONC * 0.035 * pow(max(dot(d, uSun), 0.0), 5.0);
  // la lueur verte diffuse de l'aurore, au ras de l'horizon nord
  c += vec3(0.006, 0.040, 0.022) * uAur * exp(-h * 6.0) * smoothstep(0.1, -0.6, d.z);
  return c;
}
vec3 skyFull(vec3 d){
  vec3 c = skyGrad(d);
  float ext = smoothstep(0.0, 0.12, d.y); // près de l'horizon, l'air éteint les étoiles
  vec3 au = aurora(d);
  c += (stars(d) + milky(d)) * ext * (1.0 - clamp(dot(au, vec3(0.3, 0.5, 0.2)) * 3.0, 0.0, 0.7));
  return c + au;
}
// la brume de nuit, plus épaisse au ras du lac
uniform float uFogK;
vec3 fogApply(vec3 c, vec3 p){
  vec3 rd = p - uCam; float dist = length(rd); rd /= dist;
  float b = 1.0 / 14.0, a = 0.0016 * uFogK;
  float k = rd.y * b, base = a * exp(-max(uCam.y, 0.0) * b);
  float fh = abs(k) > 1e-5 ? base * (1.0 - exp(-dist * k)) / k : base * dist;
  float aerial = (1.0 - exp(-dist * 0.00022 * uFogK)) * 0.9;
  float f = clamp(1.0 - exp(-max(fh, 0.0)), 0.0, 1.0);
  f = max(f, aerial);
  vec3 hz = vec3(0.028, 0.042, 0.068) + vec3(0.004, 0.030, 0.016) * uAur * smoothstep(0.2, -0.8, rd.z);
  return mix(c, hz, f);
}
`;

  // ---------- le sol ----------
  const VS_TERRAIN = COMMON + `
in vec3 aP; in vec3 aN; in vec2 aD; uniform mat4 uVP; uniform float uMirror;
out vec3 vW, vN; out vec2 vD;
void main(){ vec3 p = aP; vW = p; vN = aN; vD = aD; if (uMirror > 0.5) p.y = -p.y; gl_Position = uVP * vec4(p, 1.0); }`;
  const FS_TERRAIN = COMMON + `
in vec3 vW, vN; in vec2 vD; uniform float uMirror; uniform mediump sampler2DShadow uShadow; uniform mat4 uSM; uniform sampler2D uCover;
uniform vec4 uCoverBox;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oM;
float shadowAt(vec3 p, vec3 n){
  vec4 s = uSM * vec4(p + n * 0.6, 1.0); vec3 q = s.xyz / s.w * 0.5 + 0.5;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0;
  float sum = 0.0; vec2 px = 1.0 / vec2(textureSize(uShadow, 0));
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) sum += texture(uShadow, vec3(q.xy + vec2(i, j) * px * 1.2, q.z - 0.0008));
  float e = max(max(abs(q.x - 0.5), abs(q.y - 0.5)) * 2.0 - 0.85, 0.0) / 0.15;
  return mix(sum / 9.0, 1.0, clamp(e, 0.0, 1.0));
}
void main(){
  if (uMirror > 0.5 && vW.y < 0.0) discard;
  vec3 N = normalize(vN);
  // le détail au pixel : un peu de relief
  vec2 q = vW.xz * 0.35;
  float e = 0.08; float h0 = fbm3(q), hx = fbm3(q + vec2(e, 0)), hz = fbm3(q + vec2(0, e));
  float dist = length(uCam - vW);
  N = normalize(N + vec3(-(hx - h0), 0.0, -(hz - h0)) * 1.4 * clamp(1.0 - dist / 300.0, 0.0, 1.0));
  { vec2 q2 = vW.xz * 0.09; float g0 = fbm3(q2), gx = fbm3(q2 + vec2(0.05, 0)), gz = fbm3(q2 + vec2(0, 0.05)); N = normalize(N + vec3(-(gx - g0), 0.0, -(gz - g0)) * 3.5); } // de grandes congères douces
  float slope = 1.0 - N.y;
  float cover = texture(uCover, (vW.xz - uCoverBox.xy) / uCoverBox.zw).r; // la densité de la forêt ici (comptée sur les vrais arbres)
  float var = fbm(vW.xz * 0.02);
  // la neige partout, un peu tassée et salie sous les arbres ; la roche dans les pentes raides
  vec3 snow = vec3(0.80, 0.85, 0.95) * (0.92 + 0.08 * fbm3(vW.xz * 0.5));
  vec3 under = vec3(0.50, 0.55, 0.62);
  vec3 rock = mix(vec3(0.07, 0.07, 0.08), vec3(0.13, 0.13, 0.14), fbm3(vW.xz * 0.08));
  vec3 alb = mix(snow, under, smoothstep(0.2, 0.9, cover) * 0.6);
  alb = mix(alb, rock, smoothstep(0.42, 0.62, slope + 0.12 * var));
  // le bord de l'eau : sable mouillé sombre sous la neige
  alb = mix(alb, vec3(0.12, 0.12, 0.13), 1.0 - smoothstep(0.05, 0.45, vW.y + 0.3 * var));
  float sh = uMirror > 0.5 ? 1.0 : shadowAt(vW, N);
  float ndl = max(dot(N, uSun), 0.0);
  float ao = 1.0 - 0.45 * smoothstep(0.1, 0.8, cover);
  vec3 V = normalize(uCam - vW);
  vec3 c = alb * (MOONC * ndl * sh * mix(1.0, 0.6, cover) + ambient(N) * ao + lamp(vW, N));
  // les paillettes de la neige : de minuscules cristaux, chacun avec sa propre pente
  if (dist < 26.0 && uMirror < 0.5) {
    vec2 cell = floor(vW.xz / 0.022);
    float hh = h21(cell);
    if (hh > 0.93) {
      vec3 mn = normalize(N + (vec3(h21(cell + 1.7), 0.7, h21(cell + 4.1)) - vec3(0.5, 0.0, 0.5)) * 1.6);
      vec2 f = fract(vW.xz / 0.022) - 0.5;
      float spot = smoothstep(0.5, 0.0, length(f));
      float gl = pow(max(dot(reflect(-uSun, mn), V), 0.0), 60.0) * sh;
      vec3 Lw = normalize(uLampP[0] - vW);
      float gw = pow(max(dot(reflect(-Lw, mn), V), 0.0), 60.0) * uLampK / (dot(uLampP[0] - vW, uLampP[0] - vW) + 2.0) * 30.0;
      c += (MOONC * gl * 14.0 + LAMPC * gw) * spot * smoothstep(26.0, 8.0, dist);
    }
  }
  o = vec4(fogApply(c, vW), 1.0); oM = vec4(0.0, dist, 0.0, 1.0);
}`;

  // ---------- les arbres (LOD 0, 1, 2 : de vrais maillages) ----------
  // une instance : aI0 = x, y, z, taille ; aI1 = rotation, teinte, graine, fondu (+ = apparaît, − = disparaît, 0 = plein) ; aI2.x = niveau
  const INST = `
in vec4 aI0, aI1; in float aI2;
uniform vec4 uGrow; // x, z du centre, rayon, largeur : les arbres poussent depuis l'arbre du début
uniform float uGhost;
float growOf(){ float d = length(aI0.xz - uGrow.xy); return clamp((uGrow.z - d) / uGrow.w, 0.0, 1.0); }
`;
  const VS_TREE = COMMON + INST + `
in vec3 aP, aN; in vec2 aUV; in float aK, aAO; uniform mat4 uVP; uniform float uMirror, uWind;
out vec3 vW, vN; out vec2 vUV; out float vK, vAO, vHue, vFade, vLod, vY;
void main(){
  float g = growOf(); g = g * g * (3.0 - 2.0 * g);
  float s = aI0.w * (g < 1.0 ? mix(0.0, 1.0, g) : 1.0);
  float c = cos(aI1.x), sn = sin(aI1.x);
  vec3 p = aP * s; p.xz = mat2(c, -sn, sn, c) * p.xz;
  vec3 n = aN; n.xz = mat2(c, -sn, sn, c) * n.xz;
  // le vent : la cime se balance (un nombre entier de balancements par boucle)
  float w = 2.0 * PI * uTime / uLoop;
  float sway = (sin(w * 6.0 + aI1.z * 40.0) * 0.6 + sin(w * 11.0 + aI1.z * 17.0) * 0.25) * uWind;
  float hk = pow(max(aP.y, 0.0) / ${TH.toFixed(1)}, 2.0);
  p.x += sway * hk * 0.35 * s; p.z += sway * hk * 0.2 * s;
  if (aK > 0.5) { float fl = sin(w * 17.0 + aI1.z * 60.0 + aP.x * 0.8 + aP.z * 0.6) * 0.05 * aUV.x; p.y += fl * s; }
  vec3 wp = p + aI0.xyz;
  vW = wp; vN = n; vUV = aUV; vK = aK; vAO = aAO; vHue = aI1.y; vFade = aI1.w; vLod = aI2; vY = aP.y / ${TH.toFixed(1)};
  if (uMirror > 0.5) wp.y = -wp.y;
  gl_Position = uVP * vec4(wp, 1.0);
}`;
  const TREE_SHADE = `
uniform float uTint; uniform vec3 uTintC[4];
// les aiguilles : une plume de part et d'autre de la tige (le reste de la lanière est transparent)
bool needleMask(float u, float v, float seed){
  float edge = (1.0 - u * 0.3) * (0.78 + 0.22 * n2(vec2(u * 9.0, seed * 31.0)));
  float s = fract(u * 46.0 - v * 2.2);
  bool needle = s < 0.58 || v < 0.12;
  float hole = n2(vec2(u * 6.0, v * 2.5) + seed * 50.0);
  return v < edge && needle && hole > 0.16;
}
const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
bool dithered(float fade){ // fondu entre deux niveaux : chaque pixel choisit l'un ou l'autre
  if (fade == 0.0) return false;
  ivec2 ip = ivec2(gl_FragCoord.xy) % 4; float th = (BAYER[ip.y * 4 + ip.x] + 0.5) / 16.0;
  return fade > 0.0 ? th > fade : th < 1.0 + fade;
}
// la neige posée sur les branches : sur ce qui regarde vers le haut, par plaques
float snowOn(vec3 N, vec3 p, float tip){
  float n = n2(p.xz * 2.3 + p.y * 1.7) * 0.6 + n2(p.xz * 7.0 - p.y * 3.0) * 0.4;
  return smoothstep(0.6, 0.85, N.y + 0.5 * (n - 0.5) - 0.15 * tip) * 0.85;
}
vec3 foliage(vec3 alb, vec3 N, vec3 V, float ao, float tip, float sh, float hue, float lod, vec3 p){
  vec3 L = uSun;
  float far = smoothstep(120.0, 700.0, length(uCam - p));
  float sn = snowOn(N, p, tip) * (1.0 - 0.45 * far);
  alb = mix(alb, vec3(0.78, 0.83, 0.93), sn);
  float wrap = clamp((dot(N, L) + 0.3) / 1.3, 0.0, 1.0);
  vec3 c = alb * (MOONC * 1.05 * wrap * sh + ambient(N) * ao * 1.25 + lamp(p, N) * (0.4 + 0.6 * ao));
  return c;
}
vec3 needleAlb(float hue, float y){
  vec3 a = mix(vec3(0.028, 0.072, 0.040), vec3(0.060, 0.115, 0.038), hue);
  a = mix(a, vec3(0.085, 0.095, 0.040), smoothstep(0.8, 1.0, hue) * 0.8);
  return a * (0.85 + 0.3 * y);
}
`;
  const FS_TREE = COMMON + TREE_SHADE + `
in vec3 vW, vN; in vec2 vUV; in float vK, vAO, vHue, vFade, vLod, vY; uniform float uMirror, uSolid;
uniform mediump sampler2DShadow uShadow; uniform mat4 uSM;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oM;
float shadowAt(vec3 p, vec3 n){
  vec4 s = uSM * vec4(p + n * 0.3, 1.0); vec3 q = s.xyz / s.w * 0.5 + 0.5;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0;
  float sum = 0.0; vec2 px = 1.0 / vec2(textureSize(uShadow, 0));
  for (int j = -1; j <= 0; j++) for (int i = -1; i <= 0; i++) sum += texture(uShadow, vec3(q.xy + (vec2(i, j) + 0.5) * px * 1.3, q.z - 0.0012));
  float e = max(max(abs(q.x - 0.5), abs(q.y - 0.5)) * 2.0 - 0.85, 0.0) / 0.15;
  return mix(sum / 4.0, 1.0, clamp(e, 0.0, 1.0));
}
void main(){
  if (uMirror > 0.5 && vW.y < 0.0) discard;
  if (dithered(vFade)) discard;
  float tip = 0.0;
  if (vK > 0.5 && uSolid < 0.5 && vUV.y < 4.0) {
    // les aiguilles : la lanière est découpée en plumes (le reste est transparent)
    float u = vUV.x, v = abs(vUV.y);
    if (!needleMask(u, v, vHue)) discard;
    tip = smoothstep(0.55, 1.0, u) + smoothstep(0.6, 0.95, v) * 0.5;
  }
  vec3 V = normalize(uCam - vW);
  vec3 N = normalize(vN); if (!gl_FrontFacing && vK < 0.5) N = -N;
  float sh = uMirror > 0.5 ? 1.0 : shadowAt(vW, N);
  vec3 c;
  if (vK < 0.5) { // le tronc
    vec3 alb = vec3(0.10, 0.065, 0.045) * (0.8 + 0.4 * n2(vUV * vec2(8.0, 3.0)));
    float ndl = max(dot(N, uSun), 0.0);
    c = alb * (MOONC * ndl * sh + ambient(N) * vAO + lamp(vW, N));
  } else {
    float ao = vAO; vec3 alb = needleAlb(vHue, vY);
    if (vUV.y > 4.0) { // LOD 2 : un cône sans aiguilles ; des rangées de branches peintes dessus
      float rows = fract(vY * 14.0 + n2(vW.xz * 1.5) * 0.6);
      alb *= 0.55 + 0.6 * smoothstep(0.0, 0.7, rows) * (0.6 + 0.4 * n2(vW.xz * 3.0 + vW.y));
      ao *= 0.8;
    }
    c = foliage(alb, N, V, ao, tip, sh, vHue, vLod, vW);
  }
  o = vec4(fogApply(c, vW), 1.0); oM = vec4(0.0, length(uCam - vW), 0.0, 1.0);
}`;
  // l'ombre : seulement la profondeur (avec les aiguilles découpées)
  const FS_TREE_SH = COMMON + `
in vec3 vW, vN; in vec2 vUV; in float vK, vAO, vHue, vFade, vLod, vY; uniform float uSolid;
out vec4 o;
void main(){
  if (vK > 0.5 && uSolid < 0.5 && vUV.y < 4.0) { float u = vUV.x, v = abs(vUV.y); if (v > (1.0 - u * 0.25) * 0.8) discard; }
  o = vec4(1.0);
}`;

  // ---------- LOD 3 : l'imposteur (2 triangles qui font face à la caméra du jeu, avec la photo de l'arbre) ----------
  const VS_IMP = COMMON + INST + `
in vec3 aP; uniform mat4 uVP; uniform vec3 uLodCam, uFaceDir; uniform float uMirror, uFaceSun;
out vec2 vUV; out vec3 vW, vR, vU, vF; out float vHue, vFade, vView, vGhost, vLod;
void main(){
  float g = growOf(); g = g * g * (3.0 - 2.0 * g);
  float s = aI0.w * g;
  vec3 c = aI0.xyz + vec3(0.0, ${IMP.cy.toFixed(1)} * s, 0.0);
  vec3 F = uFaceSun > 0.5 ? -uFaceDir : normalize(uLodCam - c); // vers la caméra du jeu (ou vers le soleil, pour l'ombre)
  vec3 R = normalize(cross(vec3(0.0, 1.0, 0.0), F) + vec3(1e-5, 0.0, 0.0));
  vec3 U = cross(F, R);
  float el = degrees(asin(clamp(F.y, -1.0, 1.0)));
  vView = clamp(el / 45.0, 0.0, 2.0);
  float hs = ${(IMP.box / 2).toFixed(1)} * s;
  vec3 wp = c + R * aP.x * hs + U * aP.y * hs;
  vUV = aP.xy * 0.5 + 0.5; vW = wp; vR = R; vU = U; vF = F; vHue = aI1.y; vFade = aI1.w; vGhost = uGhost; vLod = aI2;
  if (uMirror > 0.5) wp.y = -wp.y;
  gl_Position = uVP * vec4(wp, 1.0);
}`;
  const FS_IMP = COMMON + TREE_SHADE + `
in vec2 vUV; in vec3 vW, vR, vU, vF; in float vHue, vFade, vView, vGhost, vLod; uniform sampler2D uImpC, uImpN; uniform float uMirror, uShadowPass, uGhostGrey;
uniform mediump sampler2DShadow uShadow; uniform mat4 uSM;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oM;
float shadowAt(vec3 p){
  vec4 s = uSM * vec4(p, 1.0); vec3 q = s.xyz / s.w * 0.5 + 0.5;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0;
  return texture(uShadow, vec3(q.xy, q.z - 0.002));
}
void main(){
  if (uMirror > 0.5 && vW.y < 0.0) discard;
  if (dithered(vFade)) discard;
  // deux des trois photos (vue de côté, à 45°, de dessus), mélangées en tramage selon la hauteur du regard
  float v0 = floor(vView), fr = vView - v0;
  ivec2 ip = ivec2(gl_FragCoord.xy) % 4; float th = (BAYER[ip.y * 4 + ip.x] + 0.5) / 16.0;
  float view = min(v0 + (fr > th ? 1.0 : 0.0), 2.0);
  vec2 uv = vec2((vUV.x + view) / 3.0, vUV.y);
  vec4 tc = texture(uImpC, uv);
  // de loin, la photo est réduite (mipmaps) et ses aiguilles deviennent trop transparentes : on abaisse le seuil avec la réduction
  vec2 dx = dFdx(uv * vec2(${IMP.S * 3}.0, ${IMP.S}.0)), dy = dFdy(uv * vec2(${IMP.S * 3}.0, ${IMP.S}.0));
  float mip = 0.5 * log2(max(max(dot(dx, dx), dot(dy, dy)), 1.0));
  if (tc.a < clamp(0.5 - 0.055 * mip, 0.2, 0.5)) discard;
  if (uShadowPass > 0.5) { o = vec4(1.0); return; }
  vec3 nn = texture(uImpN, uv).xyz * 2.0 - 1.0; // la normale de la photo, dans le repère de la photo
  vec3 N = normalize(vR * nn.x + vU * nn.y + vF * nn.z);
  vec3 V = normalize(uCam - vW);
  float sh = uMirror > 0.5 ? 1.0 : shadowAt(vW + N * 0.5);
  float ao = tc.b; float tip = tc.g;
  vec3 c = foliage(needleAlb(vHue, tc.r) * 0.8, N, V, ao * 0.8, tip * 0.25, sh, vHue, vLod, vW);
  if (vGhost > 0.0) { // un arbre que le jeu ne dessine pas : un fantôme gris
    float l = dot(c, vec3(0.3, 0.5, 0.2));
    c = mix(c, vec3(0.5, 0.52, 0.6) * (0.2 + l * 1.5), 0.85 * uGhostGrey);
    if (th > vGhost) discard;
  }
  o = vec4(fogApply(c, vW), 1.0); oM = vec4(0.0, length(uCam - vW), 0.0, 1.0);
}`;
  // la cuisson des photos : l'arbre LOD 0 vu de face, en orthographique ; r = hauteur relative, g = bout des branches, b = ombre interne, a = couverture
  const FS_BAKE = COMMON + `
in vec3 vW, vN; in vec2 vUV; in float vK, vAO, vHue, vFade, vLod, vY; uniform vec3 uBR, uBU, uBF;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oN;
void main(){
  float tip = 0.0;
  if (vK > 0.5) {
    float u = vUV.x, v = abs(vUV.y);
    if (v > (1.0 - u * 0.3) * 0.85 || n2(vec2(u * 6.0, v * 2.5)) < 0.16) discard;
    tip = smoothstep(0.55, 1.0, u);
  }
  vec3 N = normalize(vN); if (dot(N, uBF) < -0.2 && vK < 0.5) N = -N;
  o = vec4(vY, tip, vK < 0.5 ? vAO * 0.5 : vAO, 1.0);
  oN = vec4(vec3(dot(N, uBR), dot(N, uBU), dot(N, uBF)) * 0.5 + 0.5, 1.0);
}`;

  // ---------- Pixel ----------
  const VS_DOG = COMMON + `
in vec3 aP, aN; in vec2 aUV; in float aK, aAO; uniform mat4 uVP, uModel; uniform float uMirror;
out vec3 vW, vN, vC; out float vK;
void main(){ vec4 w = uModel * vec4(aP, 1.0); vW = w.xyz; vN = mat3(uModel) * aN; vC = vec3(aUV, aAO); vK = aK; if (uMirror > 0.5) w.y = -w.y; gl_Position = uVP * w; }`;
  const FS_DOG = COMMON + `
in vec3 vW, vN, vC; in float vK; uniform mediump sampler2DShadow uShadow; uniform mat4 uSM; uniform float uMirror;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oM;
void main(){
  if (uMirror > 0.5 && vW.y < 0.0) discard;
  vec3 N = normalize(vN), V = normalize(uCam - vW);
  vec4 s = uSM * vec4(vW + N * 0.12, 1.0); vec3 q = s.xyz / s.w * 0.5 + 0.5; float sh = texture(uShadow, vec3(q.xy, q.z - 0.0012));
  vec3 c;
  if (vK > 2.5) c = vec3(0.4, 2.4, 2.8) * 2.2;
  else c = vC * (MOONC * 1.6 * max(dot(N, uSun), 0.0) * sh + ambient(N) * 3.0 + lamp(vW, N) * 1.5)
        + vec3(0.25, 0.9, 0.6) * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.06 * uAur;
  o = vec4(fogApply(c, vW), 1.0); oM = vec4(0.0, length(uCam - vW), 0.0, 1.0);
}`;

  // ---------- le chalet ----------
  const FS_CABIN = COMMON + `
in vec3 vW, vN, vC; in float vK; uniform mediump sampler2DShadow uShadow; uniform mat4 uSM; uniform float uMirror;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oM;
float shadowAt(vec3 p, vec3 n){
  vec4 s = uSM * vec4(p + n * 0.08, 1.0); vec3 q = s.xyz / s.w * 0.5 + 0.5;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0;
  float sum = 0.0; vec2 px = 1.0 / vec2(textureSize(uShadow, 0));
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) sum += texture(uShadow, vec3(q.xy + vec2(i, j) * px, q.z - 0.0006));
  return sum / 9.0;
}
void main(){
  if (uMirror > 0.5 && vW.y < 0.0) discard;
  vec3 V = normalize(uCam - vW);
  vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
  vec2 uv = vC.xy; int k = int(vK + 0.5);
  vec3 alb; vec3 emit = vec3(0.0);
  if (k == 10) { // rondins : des bandes de 30 cm, arrondies, avec leurs joints
    float s = fract(vW.y / 0.3 + 0.1);
    float round_ = sin(s * PI);
    alb = vec3(0.15, 0.092, 0.055) * (0.55 + 0.45 * round_) * (0.8 + 0.4 * n2(vec2(uv.x * 3.0, floor(vW.y / 0.3) * 7.0)));
    alb *= 0.85 + 0.15 * n2(vec2(uv.x * 40.0, vW.y * 9.0));
    N = normalize(N + vec3(0.0, cos(s * PI) * 0.5, 0.0));
    // un peu de neige collée sur le haut de chaque rondin
    alb = mix(alb, vec3(0.7, 0.75, 0.85), smoothstep(0.9, 0.97, s) * 0.5 * n2(vec2(uv.x * 6.0, vW.y)));
  } else if (k == 11) alb = vec3(0.07, 0.045, 0.03);
  else if (k == 13) { // pierre
    vec2 b = vec2(uv.x / 0.42 + floor(vW.y / 0.22) * 0.5, vW.y / 0.22);
    vec2 f = fract(b); float j = smoothstep(0.0, 0.08, f.x) * smoothstep(1.0, 0.92, f.x) * smoothstep(0.0, 0.1, f.y) * smoothstep(1.0, 0.9, f.y);
    alb = vec3(0.17, 0.17, 0.19) * (0.6 + 0.6 * h21(floor(b))) * (0.35 + 0.65 * j);
  } else if (k == 14) { // porte en planches
    float pl = fract(uv.x / 0.22);
    alb = vec3(0.19, 0.11, 0.06) * (0.6 + 0.4 * smoothstep(0.0, 0.08, pl) * smoothstep(1.0, 0.92, pl)) * (0.85 + 0.3 * n2(vec2(floor(uv.x / 0.22) * 5.0, uv.y * 3.0)));
  } else if (k == 15) alb = vec3(0.80, 0.85, 0.95) * (0.92 + 0.08 * n2(vW.xz * 3.0));
  else { // la fenêtre : la lumière du feu derrière les carreaux, les croisillons en bois
    float fr = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    float bars = min(abs(uv.x - 0.5), abs(uv.y - 0.52));
    float wood = 1.0 - smoothstep(0.035, 0.05, min(fr, bars + 0.012));
    vec3 glow = vec3(2.9, 1.25, 0.38) * (0.75 + 0.35 * (1.0 - uv.y)) * (0.9 + 0.1 * sin(2.0 * PI * uTime / uLoop * 7.0 + uv.x * 3.0));
    // le reflet froid du ciel sur la vitre
    glow += vec3(0.05, 0.09, 0.12) * pow(1.0 - max(dot(N, V), 0.0), 2.0);
    alb = vec3(0.06, 0.04, 0.03); emit = glow * (1.0 - wood) * uLampK * 1.6;
  }
  float sh = uMirror > 0.5 ? 1.0 : shadowAt(vW, N);
  vec3 c = alb * (MOONC * max(dot(N, uSun), 0.0) * sh + ambient(N) * vC.z + lamp(vW, N)) + emit;
  o = vec4(fogApply(c, vW), 1.0); oM = vec4(0.0, length(uCam - vW), 0.0, 1.0);
}`;

  // ---------- la fumée de la cheminée ----------
  // des bouffées qui montent et s'étirent avec le vent ; chacune refait 3 fois le trajet par boucle (boucle parfaite)
  const VS_SMOKE = COMMON + `
in vec3 aP; in vec4 aI0; uniform mat4 uVP; uniform vec3 uSrc, uCR, uCU;
out vec2 vQ; out float vA, vU, vS; out vec3 vW;
void main(){
  float u = fract(aI0.x + 3.0 * uTime / uLoop);
  float a = 2.0 * PI * (aI0.x + 3.0 * uTime / uLoop);
  vec3 p = uSrc + vec3(2.6 * u + 1.4 * u * u, 7.5 * u, -0.9 * u);
  p.x += 0.55 * u * sin(a * 1.0 + aI0.y * 6.283) ; p.z += 0.4 * u * cos(a + aI0.z * 6.283);
  float size = 0.35 + 2.4 * u;
  vec3 q = p + (uCR * aP.x + uCU * aP.y) * size;
  vQ = aP.xy; vU = u; vS = aI0.w; vW = p;
  vA = smoothstep(0.0, 0.08, u) * pow(1.0 - u, 1.6);
  gl_Position = uVP * vec4(q, 1.0);
}`;
  const FS_SMOKE = COMMON + `
in vec2 vQ; in float vA, vU, vS; in vec3 vW; layout(location = 0) out vec4 o; layout(location = 1) out vec4 oM;
void main(){
  float r = length(vQ); if (r > 1.0) discard;
  float n = fbm3(vQ * 1.6 + vS * 37.0 + vU * 2.0);
  float al = smoothstep(1.0, 0.2, r + (n - 0.5) * 0.8) * vA * 0.16;
  vec3 c = vec3(0.55, 0.58, 0.64) * (MOONC * 0.9 + ambient(vec3(0, 1, 0)) * 1.6 + lamp(vW, vec3(0, -1, 0)) * 2.0);
  c = fogApply(c, vW);
  o = vec4(c * al, al); oM = vec4(0.0);
}`;

  // ---------- la neige qui tombe ----------
  // chaque flocon : une position dans une boîte fixe du monde ; il descend d'une hauteur de boîte (ou deux) par boucle
  // et se balance un nombre entier de fois : la boucle est parfaite. Étiré verticalement par le flou de bouge.
  const VS_SNOW = COMMON + `
in vec3 aP; in vec4 aI0, aI1; uniform mat4 uVP; uniform vec3 uBoxC, uBoxS, uCR, uCU;
out vec2 vQ; out float vA; out vec3 vW;
void main(){
  float a = 2.0 * PI * uTime / uLoop;
  float fall = aI1.x, sw = aI1.y;
  vec3 p = uBoxC + (vec3(aI0.x, fract(aI0.y - fall * uTime / uLoop), aI0.z) - 0.5) * uBoxS;
  p.x += 0.32 * sin(a * sw + aI1.z * 6.283); p.z += 0.22 * cos(a * (sw + 1.0) + aI1.w * 6.283);
  float size = aI0.w;
  vec4 cp = uVP * vec4(p, 1.0);
  float pxr = size / max(cp.w * uPxAng, 1e-4); // le rayon en pixels
  float grow = max(1.0, 1.1 / max(pxr, 1e-3));
  vA = 1.0 / (grow * grow);
  // le flou de bouge : la chute pendant un demi-temps d'image
  float streak = fall * uBoxS.y / uLoop / 60.0;
  vec3 q = p + uCR * aP.x * size * grow + uCU * (aP.y * size * grow + aP.y * streak * 0.5);
  vQ = aP.xy; vW = p;
  float dist = cp.w;
  vA *= smoothstep(1.4, 3.5, dist) * smoothstep(40.0, 18.0, dist);
  gl_Position = uVP * vec4(q, 1.0);
}`;
  const FS_SNOW = COMMON + `
in vec2 vQ; in float vA; in vec3 vW; layout(location = 0) out vec4 o; layout(location = 1) out vec4 oM;
void main(){
  float r = length(vQ); if (r > 1.0) discard;
  float al = smoothstep(1.0, 0.15, r) * vA;
  vec3 c = vec3(0.80, 0.85, 0.95) * (MOONC * 1.1 + ambient(vec3(0, 1, 0)) * 1.4 + lamp(vW, normalize(uCam - vW)) * 1.2);
  o = vec4(c * al * 0.9, 0.0); oM = vec4(0.0);
}`;

  // ---------- le lac ----------
  const VS_WATER = COMMON + `
in vec3 aP; uniform mat4 uVP; out vec3 vW; void main(){ vW = aP; gl_Position = uVP * vec4(aP, 1.0); }`;
  const FS_WATER = COMMON + `
in vec3 vW; uniform sampler2D uRefl, uDepthMap; uniform vec4 uDepthBox; uniform vec2 uRes; uniform float uRipple;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oM;
void main(){
  float ground = texture(uDepthMap, (vW.xz - uDepthBox.xy) / uDepthBox.zw).r;
  if (ground > 0.25) discard;
  float depth = -ground;
  vec3 V = normalize(uCam - vW), d = -V; float dist = length(uCam - vW);
  float a = 2.0 * PI * uTime / uLoop;
  vec2 q = vW.xz * 0.12 + vec2(cos(a), sin(a)) * 0.3;
  float e = 0.04, h0 = fbm3(q), hx = fbm3(q + vec2(e, 0)), hz = fbm3(q + vec2(0, e));
  vec2 q2 = vW.xz * 0.5 - vec2(sin(a * 2.0), cos(a * 2.0)) * 0.4; float g0 = n2(q2), gx = n2(q2 + vec2(e, 0)), gz = n2(q2 + vec2(0, e));
  float fade = clamp(1.0 - dist / 900.0, 0.0, 1.0) * uRipple;
  vec3 N = normalize(vec3(0.0, 1.0, 0.0) + fade * (vec3(-(hx - h0), 0.0, -(hz - h0)) * 0.5 + vec3(-(gx - g0), 0.0, -(gz - g0)) * 0.18));
  float nv = max(dot(N, V), 0.0);
  float F = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
  vec3 R = reflect(d, N); R.y = abs(R.y);
  vec3 refl = skyFull(normalize(R));
  vec2 suv = gl_FragCoord.xy / uRes + N.xz * 0.04;
  vec2 rp = 1.5 / uRes;
  vec4 ro = (texture(uRefl, suv) * 2.0 + texture(uRefl, suv + vec2(rp.x, 0.0)) + texture(uRefl, suv - vec2(rp.x, 0.0)) + texture(uRefl, suv + vec2(0.0, rp.y)) + texture(uRefl, suv - vec2(0.0, rp.y))) / 6.0;
  refl = mix(refl, ro.rgb / max(ro.a, 1e-3), smoothstep(0.0, 0.6, ro.a));
  vec3 deep = vec3(0.002, 0.005, 0.009);
  // une eau noire et calme : presque un miroir (on garde un peu plus que Fresnel, l'image est plus belle)
  vec3 c = mix(deep, refl, F * 0.75 + 0.25);
  // une fine bordure de glace enneigée le long de la rive
  float ice = smoothstep(0.55, 0.12, depth + 0.25 * (fbm3(vW.xz * 0.4) - 0.5));
  vec3 iceC = vec3(0.62, 0.70, 0.82) * (MOONC * max(uSun.y, 0.0) + ambient(vec3(0, 1, 0)) + lamp(vW, vec3(0, 1, 0)));
  c = mix(c, iceC, ice * 0.9);
  o = vec4(fogApply(c, vW), 1.0); oM = vec4(0.0, dist, 0.0, 1.0);
}`;

  // ---------- fil de fer ----------
  const VS_WIRE = VS_TREE;
  const FS_WIRE = COMMON + `
in vec3 vW, vN; in vec2 vUV; in float vK, vAO, vHue, vFade, vLod, vY; uniform vec4 uWireC; uniform vec3 uTintC[4]; uniform float uWireTint;
out vec4 o;
void main(){ vec3 c = mix(uWireC.rgb, uTintC[int(vLod + 0.5)] * 1.6, uWireTint); o = vec4(c * uWireC.a, 1.0); }`;

  // ---------- la caméra du jeu, vue de haut : son champ, ses anneaux de distance ----------
  const VS_OVL = COMMON + `
in vec3 aP; in vec4 aC; uniform mat4 uVP; out vec4 vC; void main(){ vC = aC; gl_Position = uVP * vec4(aP, 1.0); }`;
  const FS_OVL = `precision highp float; in vec4 vC; out vec4 o; void main(){ o = vec4(vC.rgb * vC.a, vC.a); }`;

  const VS_QUAD = `in vec3 aP; out vec2 vUV; void main(){ vUV = aP.xy * 0.5 + 0.5; gl_Position = vec4(aP.xy, 0.9999, 1.0); }`;
  const FS_SKY = COMMON + `
in vec2 vUV; uniform vec3 uCF, uCR, uCU; uniform vec2 uTan;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oM;
void main(){
  vec3 d = normalize(uCF + (vUV.x * 2.0 - 1.0) * uTan.x * uCR + (vUV.y * 2.0 - 1.0) * uTan.y * uCU);
  vec3 c = d.y >= 0.0 ? skyFull(d) : skyGrad(vec3(d.x, 0.0, d.z));
  o = vec4(c, 1.0); oM = vec4(d.y > 0.0 ? 1.0 : 0.0, 9e4, 0.0, 1.0);
}`;
  const FS_RAYS = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uMask, uHdr; uniform vec2 uSunUV; uniform float uAsp;
void main(){
  vec2 d = (uSunUV - vUV); float s = 0.0, w = 1.0, tw = 0.0;
  for (int i = 0; i < 56; i++){
    vec2 p = vUV + d * (float(i) / 56.0);
    float m = texture(uMask, p).r;
    vec3 h = texture(uHdr, p).rgb;
    float b = m * min(max(dot(h, vec3(0.3, 0.5, 0.2)) - 1.2, 0.0), 6.0);
    vec2 dd = (p - uSunUV) * vec2(uAsp, 1.0);
    b *= exp(-dot(dd, dd) * 3.0);
    s += b * w; tw += w; w *= 0.975;
  }
  o = vec4(vec3(s / tw), 1.0);
}`;
  const FS_DOWN = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uThr;
void main(){ vec3 c = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(uT, vUV + vec2(i, j) * uPx).rgb * (i == 0 && j == 0 ? 4.0 : (i == 0 || j == 0 ? 2.0 : 1.0));
  c /= 16.0;
  if (uThr > 0.0) { float l = dot(c, vec3(0.3, 0.5, 0.2)); c *= smoothstep(uThr, uThr * 2.5, l); c = min(c, vec3(40.0)); }
  o = vec4(c, 1.0); }`;
  const FS_UP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT, uLow; uniform vec2 uPx;
void main(){ vec3 c = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(uLow, vUV + vec2(i, j) * uPx).rgb * (i == 0 && j == 0 ? 4.0 : (i == 0 || j == 0 ? 2.0 : 1.0));
  o = vec4(texture(uT, vUV).rgb + c / 16.0, 1.0); }`;
  const FS_FINAL = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uHdr, uBloom, uRays, uOvl;
uniform float uTime, uGrain, uBloomK, uRaysK, uExpo, uCurve, uSat; uniform vec2 uRes;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec3 c = texture(uHdr, vUV).rgb;
  c += texture(uBloom, vUV).rgb * uBloomK;
  c += texture(uRays, vUV).r * vec3(2.0, 1.25, 0.6) * uRaysK;
  c *= uExpo;
  c = aces(c);
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(c * vec3(0.92, 0.99, 1.08), c * vec3(1.06, 1.0, 0.9), smoothstep(0.1, 0.7, l));
  c = mix(vec3(l), c, uSat);
  c = mix(c, c * c * (3.0 - 2.0 * c), uCurve);
  vec4 ov = texture(uOvl, vUV); c = c * (1.0 - ov.a) + ov.rgb; // les tracés de la caméra du jeu (après l'étalonnage : couleurs franches)
  vec2 q = vUV - 0.5; q.x *= uRes.x / uRes.y;
  c *= 1.0 - 0.32 * smoothstep(0.35, 0.95, length(q * vec2(1.15, 0.9)));
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c += (h21(gl_FragCoord.xy + fract(uTime * 7.31) * 913.0) - 0.5) * uGrain;
  o = vec4(c, 1.0);
}`;
  const FS_COPY = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx;
void main(){ vec3 c = texture(uT, vUV + vec2(-0.25, -0.25) * uPx).rgb + texture(uT, vUV + vec2(0.25, -0.25) * uPx).rgb + texture(uT, vUV + vec2(-0.25, 0.25) * uPx).rgb + texture(uT, vUV + vec2(0.25, 0.25) * uPx).rgb; o = vec4(c * 0.25, 1.0); }`;

  // ---------- WebGL ----------
  let gl, W, H, RS;
  const P = {}, R = {}, buf = {};
  const ATTR = ['aP', 'aN', 'aUV', 'aK', 'aAO', 'aI0', 'aI1', 'aI2', 'aD', 'aC'];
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
  function tex(w, h, fmt = gl.RGBA16F, filter = gl.LINEAR, levels = 1) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, levels, fmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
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
  function target(F, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, F ? F.f : null); gl.viewport(0, 0, w ?? F.w, h ?? F.h); }
  function quad() { gl.bindVertexArray(buf.quad); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function bind2(pr, name, t, unit) { if (pr.u[name] == null) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.t ?? t); gl.uniform1i(pr.u[name], unit); }
  // un maillage d'arbre + son tampon d'instances (rempli à chaque image)
  function treeVAO(m, inst) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32], [4, 1, 36]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); });
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    [[5, 4, 0], [6, 4, 16], [7, 1, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o); gl.vertexAttribDivisor(l, 1); });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
    let eb = null; if (m.edges) { eb = gl.createBuffer(); }
    gl.bindVertexArray(null);
    let evao = null;
    if (m.edges) {
      evao = gl.createVertexArray(); gl.bindVertexArray(evao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32], [4, 1, 36]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); });
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      [[5, 4, 0], [6, 4, 16], [7, 1, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o); gl.vertexAttribDivisor(l, 1); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.edges, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
    }
    return { vao, n: m.idx.length, evao, en: m.edges ? m.edges.length : 0 };
  }
  const INSTF = 9; // flottants par instance

  function init(canvas, scale = 1) {
    RS = scale;
    gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false });
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float manquant');
    gl.getExtension('OES_texture_float_linear');
    W = Math.round(canvas.width * RS); H = Math.round(canvas.height * RS);
    P.terrain = compile(VS_TERRAIN, FS_TERRAIN, 'terrain');
    P.tree = compile(VS_TREE, FS_TREE, 'tree');
    P.treeSh = compile(VS_TREE, FS_TREE_SH, 'treeSh');
    P.imp = compile(VS_IMP, FS_IMP, 'imp');
    P.bake = compile(VS_TREE, FS_BAKE, 'bake');
    P.dog = compile(VS_DOG, FS_DOG, 'dog');
    P.cabin = compile(VS_DOG, FS_CABIN, 'cabin');
    P.snow = compile(VS_SNOW, FS_SNOW, 'snow');
    P.smoke = compile(VS_SMOKE, FS_SMOKE, 'smoke');
    P.water = compile(VS_WATER, FS_WATER, 'water');
    P.wire = compile(VS_WIRE, FS_WIRE, 'wire');
    P.ovl = compile(VS_OVL, FS_OVL, 'ovl');
    P.sky = compile(VS_QUAD, FS_SKY, 'sky');
    P.rays = compile(VS_QUAD, FS_RAYS, 'rays');
    P.down = compile(VS_QUAD, FS_DOWN, 'down');
    P.up = compile(VS_QUAD, FS_UP, 'up');
    P.final = compile(VS_QUAD, FS_FINAL, 'final');
    P.copy = compile(VS_QUAD, FS_COPY, 'copy');

    // le sol : une grille plus serrée au centre (x = S·sinh(a·u)/sinh(a))
    {
      const NG = 640, S = 4200, A = 3.0, sh = Math.sinh(A);
      const coord = (i) => S * Math.sinh(A * (2 * i / NG - 1)) / sh;
      const n1 = NG + 1, pos = new Float32Array(n1 * n1 * 3), hgt = new Float32Array(n1 * n1);
      for (let j = 0; j < n1; j++) for (let i = 0; i < n1; i++) { const x = coord(i), z = coord(j), k = j * n1 + i; pos[k * 3] = x; pos[k * 3 + 2] = z; hgt[k] = WD.height(x, z); pos[k * 3 + 1] = hgt[k]; }
      const data = new Float32Array(n1 * n1 * 8);
      for (let j = 0; j < n1; j++) for (let i = 0; i < n1; i++) {
        const k = j * n1 + i, i0 = Math.max(0, i - 1), i1 = Math.min(NG, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(NG, j + 1);
        const dx = coord(i1) - coord(i0), dz = coord(j1) - coord(j0);
        const gx = (hgt[j * n1 + i1] - hgt[j * n1 + i0]) / dx, gz = (hgt[j1 * n1 + i] - hgt[j0 * n1 + i]) / dz;
        const nn = norm([-gx, 1, -gz]);
        data.set([pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2], nn[0], nn[1], nn[2], 0, 0], k * 8);
      }
      const idx = new Uint32Array(NG * NG * 6); let q = 0;
      for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const a = j * n1 + i, b = a + 1, c = a + n1, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(8); gl.vertexAttribPointer(8, 2, gl.FLOAT, false, 32, 24);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      buf.terrain = { vao, n: idx.length }; gl.bindVertexArray(null);
      R.terrainTris = NG * NG * 2;
    }
    // la densité de la forêt (comptée sur les vrais arbres), pour assombrir le sol sous les arbres
    {
      const N = 512, box = [-WD.HALF, -WD.HALF, 2 * WD.HALF, 2 * WD.HALF], cnt = new Float32Array(N * N), T = WD.trees;
      for (let n = 0; n < WD.N_TREES; n++) { const i = Math.floor((T[n * 8] - box[0]) / box[2] * N), j = Math.floor((T[n * 8 + 2] - box[1]) / box[3] * N); if (i >= 0 && j >= 0 && i < N && j < N) cnt[j * N + i] += 1; }
      // flou léger, puis normaliser (≈ 7 arbres par case de 11 m = forêt pleine)
      const out = new Float32Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0, w = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= N || y >= N) continue; const k = a === 0 && b === 0 ? 2 : 1; s += cnt[y * N + x] * k; w += k; } out[j * N + i] = Math.min(1, s / w / 5); }
      R.cover = tex(N, N, gl.R16F, gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, R.cover.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RED, gl.FLOAT, out);
      R.coverBox = box;
    }
    // la profondeur du lac
    {
      const L = WD.LAKE, box = [L.x - L.rx * 1.7, L.z - L.rz * 1.7, L.rx * 3.4, L.rz * 3.4], N = 256, d = new Float32Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) d[j * N + i] = WD.height(box[0] + (i + 0.5) / N * box[2], box[1] + (j + 0.5) / N * box[3]);
      R.depthMap = tex(N, N, gl.R16F, gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, R.depthMap.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RED, gl.FLOAT, d);
      R.depthBox = box;
      const v = new Float32Array([box[0], 0, box[1], box[0] + box[2], 0, box[1], box[0], 0, box[1] + box[3], box[0] + box[2], 0, box[1] + box[3]]);
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      buf.water = vao; gl.bindVertexArray(null);
    }
    // les arbres : un tampon d'instances par niveau (+ les fantômes, + l'arbre seul)
    R.inst = {}; R.cpu = {};
    const mkInst = (name, cap) => { R.inst[name] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.inst[name]); gl.bufferData(gl.ARRAY_BUFFER, cap * INSTF * 4, gl.DYNAMIC_DRAW); R.cpu[name] = new Float32Array(cap * INSTF); };
    mkInst('l0', 60000); mkInst('l1', 200000); mkInst('l2', 1000000); mkInst('l3', 1000000); mkInst('ghost', 1000000);
    buf.lod = [treeVAO(TR.LOD[0], R.inst.l0), treeVAO(TR.LOD[1], R.inst.l1), treeVAO(TR.LOD[2], R.inst.l2)];
    {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      const mk = (name) => {
        const v = gl.createVertexArray(); gl.bindVertexArray(v);
        gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, R.inst[name]);
        [[5, 4, 0], [6, 4, 16], [7, 1, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o); gl.vertexAttribDivisor(l, 1); });
        gl.bindVertexArray(null); return v;
      };
      buf.imp = mk('l3'); buf.ghost = mk('ghost');
    }
    // Pixel
    {
      const m = TR.DOG; const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32], [4, 1, 36]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); });
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
      buf.dog = { vao, n: m.idx.length }; gl.bindVertexArray(null);
    }
    // le chalet
    {
      const m = window.CABIN_MESH; const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32], [4, 1, 36]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); });
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
      buf.cabin = { vao, n: m.idx.length }; gl.bindVertexArray(null);
    }
    // les flocons : 4 + 4 nombres chacun (position dans la boîte, taille ; vitesse de chute, balancement, phases), tirés une fois
    {
      const NF = 30000; let sd = 4242; const rr = () => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296);
      const d = new Float32Array(NF * 8);
      for (let i = 0; i < NF; i++) { const big = rr(); d.set([rr(), rr(), rr(), 0.0045 + 0.007 * big * big, rr() < 0.72 ? 1 : 2, 2 + Math.floor(rr() * 3), rr(), rr()], i * 8); }
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(5, 1);
      gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(6, 1);
      buf.snow = { vao, n: NF }; gl.bindVertexArray(null);
    }
    // les bouffées de fumée
    {
      const NP = 90; let sd = 99; const rr = () => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296);
      const d = new Float32Array(NP * 4); for (let i = 0; i < NP; i++) d.set([i / NP, rr(), rr(), rr()], i * 4);
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(5, 1);
      buf.smoke = { vao, n: NP }; gl.bindVertexArray(null);
    }
    // les tracés (champ de la caméra du jeu, anneaux)
    buf.ovlB = gl.createBuffer();
    buf.ovl = gl.createVertexArray(); gl.bindVertexArray(buf.ovl); gl.bindBuffer(gl.ARRAY_BUFFER, buf.ovlB);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(9); gl.vertexAttribPointer(9, 4, gl.FLOAT, false, 28, 12);
    gl.bindVertexArray(null);
    const qv = gl.createVertexArray(); gl.bindVertexArray(qv);
    const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    buf.quad = qv; gl.bindVertexArray(null);

    // les cibles
    const T = {};
    T.hdr = tex(W, H); T.mask = tex(W, H, gl.RGBA16F, gl.NEAREST); T.depth = tex(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST);
    T.refl = tex(W >> 1, H >> 1); T.reflD = tex(W >> 1, H >> 1, gl.DEPTH_COMPONENT24, gl.NEAREST); T.reflM = tex(W >> 1, H >> 1, gl.RGBA16F, gl.NEAREST);
    T.rays = tex(W >> 2, H >> 2);
    T.ovl = tex(W, H, gl.RGBA8);
    T.bloom = []; { let w = W >> 1, h = H >> 1; for (let i = 0; i < 6; i++) { T.bloom.push(tex(w, h)); w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); } }
    T.bloomUp = T.bloom.map((b) => tex(b.w, b.h));
    T.ldr = tex(W, H, gl.RGBA8);
    T.sm = tex(2048, 2048, gl.DEPTH_COMPONENT24, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, T.sm.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    T.smDummy = tex(4, 4, gl.DEPTH_COMPONENT24, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, T.smDummy.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    const F = {};
    F.hdr = fbo([T.hdr, T.mask], T.depth);
    F.refl = fbo([T.refl, T.reflM], T.reflD);
    F.rays = fbo([T.rays]);
    F.ovl = fbo([T.ovl], T.depth);
    F.bloom = T.bloom.map((b) => fbo([b])); F.bloomUp = T.bloomUp.map((b) => fbo([b]));
    F.ldr = fbo([T.ldr]);
    F.sm = fbo([], T.sm);
    R.T = T; R.F = F;
    bakeImpostors();
    return { lodTris: TR.tris, trees: WD.N_TREES, terrainTris: R.terrainTris };
  }

  // les 3 photos de l'arbre LOD 0 (vue de côté, à 45°, de dessus), couleur + normale, avec mipmaps
  function bakeImpostors() {
    const S = IMP.S, T = R.T;
    T.impC = tex(S * 3, S, gl.RGBA8, gl.LINEAR, 10); T.impN = tex(S * 3, S, gl.RGBA8, gl.LINEAR, 10);
    const dep = tex(S * 3, S, gl.DEPTH_COMPONENT24, gl.NEAREST);
    const F = fbo([T.impC, T.impN], dep);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    const one = new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 0]);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.inst.l0); gl.bufferSubData(gl.ARRAY_BUFFER, 0, one);
    const pr = P.bake; gl.useProgram(pr.p);
    IMP.views.forEach((el, v) => {
      gl.viewport(v * S, 0, S, S);
      const e = (el * Math.PI) / 180, dir = [0, Math.sin(e), Math.cos(e)]; // de la photo vers la caméra
      const c = [0, IMP.cy, 0], eye = [c[0] + dir[0] * 100, c[1] + dir[1] * 100, c[2] + dir[2] * 100];
      const L = M4.look(eye, c, el > 80 ? [0, 0, -1] : [0, 1, 0]);
      const h = IMP.box / 2, VP = M4.mul(M4.ortho(-h, h, -h, h, 1, 200), L.m);
      gl.uniformMatrix4fv(pr.u.uVP, false, VP);
      gl.uniform3fv(pr.u.uBR, L.s); gl.uniform3fv(pr.u.uBU, L.u); gl.uniform3fv(pr.u.uBF, dir);
      gl.uniform4f(pr.u.uGrow, 0, 0, 1e9, 1); gl.uniform1f(pr.u.uWind, 0); gl.uniform1f(pr.u.uTime, 0); gl.uniform1f(pr.u.uLoop, 25);
      gl.bindVertexArray(buf.lod[0].vao); gl.drawElementsInstanced(gl.TRIANGLES, buf.lod[0].n, gl.UNSIGNED_INT, 0, 1);
    });
    // déborder la couleur dans les pixels vides n'est pas nécessaire : le mélange se fait par seuil d'alpha
    gl.bindTexture(gl.TEXTURE_2D, T.impC.t); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, T.impN.t); gl.generateMipmap(gl.TEXTURE_2D);
  }

  function project(VP, p) { const x = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12], y = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13], w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [(x / w * 0.5 + 0.5), (y / w * 0.5 + 0.5), w]; }
  // les 6 plans d'un champ de caméra (pour savoir si une sphère est dedans)
  function planes(VP) {
    const m = VP, p = [];
    const row = (r) => [m[r], m[4 + r], m[8 + r], m[12 + r]];
    const r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);
    for (const [a, s] of [[r0, 1], [r0, -1], [r1, 1], [r1, -1], [r2, 1], [r2, -1]]) { const q = [r3[0] + s * a[0], r3[1] + s * a[1], r3[2] + s * a[2], r3[3] + s * a[3]]; const l = Math.hypot(q[0], q[1], q[2]); p.push(q.map((v) => v / l)); }
    return p;
  }
  const inside = (pl, x, y, z, r) => { for (const q of pl) if (q[0] * x + q[1] * y + q[2] * z + q[3] < -r) return false; return true; };

  // ---------- le choix des arbres, comme un jeu, à chaque image ----------
  // o = { lodCam: { pos, target, fov, asp }, cull, d: [D0, D1, D2], fade, grow: [x, z, R, w], solo }
  // Rend les listes d'instances et les vrais compteurs (vus par la caméra du jeu).
  function select(o, renderPl) {
    const T = WD.trees, n = WD.N_TREES, cpu = R.cpu;
    const lc = o.lodCam, LV = M4.look(lc.pos, lc.target, [0, 1, 0]);
    const lodPl = planes(M4.mul(M4.persp(lc.fov, lc.asp, 0.5, 20000), LV.m));
    const [D0, D1, D2] = o.d, fd = o.fade;
    const G = o.grow || [0, 0, 1e9, 1];
    const cnt = { l0: 0, l1: 0, l2: 0, l3: 0, ghost: 0 }, stats = { trees: 0, inView: 0, perLod: [0, 0, 0, 0], tris: 0, full: 0, lod2: 0 };
    const put = (name, i, fade, lod) => { const k = cnt[name]++; const b = cpu[name], q = k * INSTF; b[q] = T[i * 8]; b[q + 1] = T[i * 8 + 1]; b[q + 2] = T[i * 8 + 2]; b[q + 3] = T[i * 8 + 3]; b[q + 4] = T[i * 8 + 4]; b[q + 5] = T[i * 8 + 5]; b[q + 6] = T[i * 8 + 6]; b[q + 7] = fade; b[q + 8] = lod; };
    const cap = { l0: 60000, l1: 200000, l2: 1000000, l3: 1000000, ghost: 1000000 };
    const px = lc.pos[0], py = lc.pos[1], pz = lc.pos[2];
    const tris = TR.tris;
    for (const C of WD.chunks) {
      const vis = !renderPl || inside(renderPl, C.c[0], C.c[1], C.c[2], C.r); // seulement pour aller vite : ce que la caméra filmée ne voit pas
      const gd = Math.hypot(C.c[0] - G[0], C.c[2] - G[1]) - C.r;
      if (gd > G[2]) continue; // pas encore poussés
      const inLod = inside(lodPl, C.c[0], C.c[1], C.c[2], C.r);
      for (let i = C.start, e = C.start + C.count; i < e; i++) {
        const x = T[i * 8], y = T[i * 8 + 1], z = T[i * 8 + 2], s = T[i * 8 + 3];
        if (o.solo != null && i !== o.solo) continue;
        if (G[2] < 1e8 && Math.hypot(x - G[0], z - G[1]) > G[2]) continue;
        stats.trees++;
        const cy = y + 11 * s;
        let seen = inLod && inside(lodPl, x, cy, z, 12 * s);
        if (!o.cull) seen = true;
        if (!seen) { if (vis && o.ghost && cnt.ghost < cap.ghost) put('ghost', i, 0, 3); continue; }
        stats.inView++;
        const d = Math.hypot(x - px, cy - py, z - pz);
        // le niveau, et le fondu dans la bande au-delà de chaque seuil
        const lod = d < D0 ? 0 : d < D1 ? 1 : d < D2 ? 2 : 3;
        let lodB = -1, f = 0;
        if (fd > 0) { const th = [D0, D1, D2][lod - 1]; if (lod > 0 && d < th + fd) { lodB = lod - 1; f = (d - th) / fd; } }
        stats.perLod[lod]++; stats.tris += tris[lod];
        if (lodB >= 0) { stats.perLod[lodB]++; stats.tris += tris[lodB]; }
        stats.lod2 += tris[Math.min(lod, 2)];
        if (!vis) continue;
        // la couleur montrée (étapes 4-5) : le modèle que le jeu choisirait sans imposteur (maxLod 2) ; vu de 1 km, le dessin est le même
        const shown = (l) => (o.maxLod != null ? Math.min(l, o.maxLod) : l);
        const nm = ['l0', 'l1', 'l2', 'l3'];
        if (lodB >= 0) { // les deux niveaux, en tramage complémentaire
          if (cnt[nm[lod]] < cap[nm[lod]]) put(nm[lod], i, Math.max(1e-3, f), shown(lod));
          if (cnt[nm[lodB]] < cap[nm[lodB]]) put(nm[lodB], i, -Math.max(1e-3, f), shown(lodB));
        } else if (cnt[nm[lod]] < cap[nm[lod]]) put(nm[lod], i, 0, shown(lod));
      }
    }
    stats.full = stats.trees * tris[0];
    stats.cull = stats.inView * tris[0];
    stats.one = tris[0];
    stats.lod3 = stats.tris; stats.live = stats.tris;
    return { cnt, stats };
  }

  // st = { t, loop, cam: { pos, target, fov }, lodCam?, sel: { cull, d, fade, grow, ghost, maxLod, solo }, tint, wire, wireAll, wireTint, fog, wind, shadow: { c, size }, dog, ovl: [...], tune, grain }
  function render(st) {
    const T = R.T, F = R.F, K = Object.assign({ bloom: 0.025, rays: 0.12, expo: 1.0, curve: 0.4, sat: 1.06 }, st.tune || {});
    const c = st.cam, L = M4.look(c.pos, c.target, [0, 1, 0]);
    const proj = M4.persp(c.fov, W / H, 0.4, 30000), VP = M4.mul(proj, L.m);
    const ty = Math.tan(c.fov / 2), tx = ty * W / H;
    const lc = Object.assign({ asp: W / H }, st.lodCam || c);
    const t0 = performance.now();
    const sel = select({ ...st.sel, lodCam: lc }, planes(VP));
    const tSel = performance.now() - t0;
    for (const k of ['l0', 'l1', 'l2', 'l3', 'ghost']) if (sel.cnt[k]) { gl.bindBuffer(gl.ARRAY_BUFFER, R.inst[k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, R.cpu[k], 0, sel.cnt[k] * INSTF); }
    const tintC = new Float32Array([0.25, 0.9, 1.0, 0.45, 1.0, 0.35, 1.0, 0.82, 0.22, 1.0, 0.42, 0.38]);
    // l'ombre du soleil : une boîte orthographique autour du point demandé
    const shc = st.shadow?.c ?? c.target, shs = st.shadow?.size ?? 400;
    const sEye = [shc[0] + SUN[0] * 2000, shc[1] + SUN[1] * 2000, shc[2] + SUN[2] * 2000];
    const SL = M4.look(sEye, shc, [0, 1, 0]);
    const SM = M4.mul(M4.ortho(-shs, shs, -shs, shs, 1000, 3200), SL.m);
    const common = (pr, VPx, mirror = 0) => {
      const u = pr.u; gl.useProgram(pr.p);
      if (u.uSun) gl.uniform3fv(u.uSun, SUN); if (u.uCam) gl.uniform3fv(u.uCam, mirror === 2 ? sEye : c.pos);
      if (u.uTime) gl.uniform1f(u.uTime, st.t); if (u.uLoop) gl.uniform1f(u.uLoop, st.loop);
      if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, VPx);
      if (u.uMirror) gl.uniform1f(u.uMirror, mirror === 1 ? 1 : 0);
      if (u.uFogK) gl.uniform1f(u.uFogK, st.fog ?? 1);
      if (u.uGrow) { const g = st.sel.grow || [0, 0, 1e9, 1]; gl.uniform4f(u.uGrow, g[0], g[1], g[2], g[3]); }
      if (u.uWind) gl.uniform1f(u.uWind, st.wind ?? 1);
      if (u.uTint) gl.uniform1f(u.uTint, st.tint ?? 0);
      if (u.uTintC) gl.uniform3fv(u.uTintC, tintC);
      if (u.uLodCam) gl.uniform3fv(u.uLodCam, lc.pos);
      if (u.uFaceSun) gl.uniform1f(u.uFaceSun, mirror === 2 ? 1 : 0);
      if (u.uFaceDir) gl.uniform3fv(u.uFaceDir, [-SUN[0], -SUN[1], -SUN[2]]);
      if (u.uSM) gl.uniformMatrix4fv(u.uSM, false, SM);
      if (u.uGhost) gl.uniform1f(u.uGhost, 0);
      if (u.uSolid) gl.uniform1f(u.uSolid, 0);
      if (u.uShadowPass) gl.uniform1f(u.uShadowPass, mirror === 2 ? 1 : 0);
      if (pr.u.uShadow != null) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, mirror === 2 ? T.smDummy.t : T.sm.t); gl.uniform1i(pr.u.uShadow, 7); }
      bind2(pr, 'uCover', R.cover, 4); if (u.uCoverBox) gl.uniform4fv(u.uCoverBox, R.coverBox);
      bind2(pr, 'uImpC', T.impC, 5); bind2(pr, 'uImpN', T.impN, 6);
      if (u.uAur) gl.uniform1f(u.uAur, st.aur ?? 1);
      if (u.uPxAng) gl.uniform1f(u.uPxAng, 2 * ty / H);
      if (u.uLampP) gl.uniform3fv(u.uLampP, lampP);
      if (u.uLampN) gl.uniform3fv(u.uLampN, lampN);
      if (u.uLampK) gl.uniform1f(u.uLampK, st.lampK ?? 1);
      if (u.uRipple) gl.uniform1f(u.uRipple, st.ripple ?? 0.3);
    };
    const cabM = st.cabin;
    const lampP = new Float32Array(9), lampN = new Float32Array(9);
    if (cabM) window.CABIN_MESH.lights.forEach((p, i) => {
      for (let r = 0; r < 3; r++) lampP[i * 3 + r] = cabM[r] * p[0] + cabM[4 + r] * p[1] + cabM[8 + r] * p[2] + cabM[12 + r];
      const n = i < 2 ? [0, 0, -1] : [1, 0, 0];
      for (let r = 0; r < 3; r++) lampN[i * 3 + r] = cabM[r] * n[0] + cabM[4 + r] * n[1] + cabM[8 + r] * n[2];
    });
    else lampP.fill(1e5);
    const drawCabin = (VPx, mode) => { if (!cabM) return; const pr = P.cabin; common(pr, VPx, mode); gl.uniformMatrix4fv(pr.u.uModel, false, cabM); gl.bindVertexArray(buf.cabin.vao); gl.drawElements(gl.TRIANGLES, buf.cabin.n, gl.UNSIGNED_INT, 0); };
    const drawTrees = (VPx, mode, lods = [0, 1, 2]) => { // mode : 0 image, 1 reflet, 2 ombre
      const pr = mode === 2 ? P.treeSh : P.tree; common(pr, VPx, mode);
      const nm = ['l0', 'l1', 'l2'];
      for (const k of lods) { if (!sel.cnt[nm[k]]) continue; gl.bindVertexArray(buf.lod[k].vao); gl.drawElementsInstanced(gl.TRIANGLES, buf.lod[k].n, gl.UNSIGNED_INT, 0, sel.cnt[nm[k]]); }
    };
    const drawImp = (VPx, mode) => {
      common(P.imp, VPx, mode);
      if (sel.cnt.l3) { gl.bindVertexArray(buf.imp); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sel.cnt.l3); }
      if (mode === 0 && sel.cnt.ghost && st.ghost > 0) { gl.uniform1f(P.imp.u.uGhost, st.ghost); gl.uniform1f(P.imp.u.uGhostGrey, st.ghostGrey ?? 1); gl.bindVertexArray(buf.ghost); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sel.cnt.ghost); }
    };
    const drawTerrain = (VPx, mode) => { common(P.terrain, VPx, mode); gl.bindVertexArray(buf.terrain.vao); gl.drawElements(gl.TRIANGLES, buf.terrain.n, gl.UNSIGNED_INT, 0); };
    const dogM = st.dog;
    const drawDog = (VPx, mode) => { if (!dogM) return; const pr = P.dog; if (mode === 2) return; common(pr, VPx, mode); gl.uniformMatrix4fv(pr.u.uModel, false, dogM); gl.bindVertexArray(buf.dog.vao); gl.drawElements(gl.TRIANGLES, buf.dog.n, gl.UNSIGNED_INT, 0); };
    const prof = {}; let tp = performance.now(); const mark = (k) => { if (!st.prof) return; const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, null); sync(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const n = performance.now(); prof[k] = Math.round(n - tp); tp = n; };
    mark('upload');
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    // 1. l'ombre
    target(F.sm); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    drawTerrain(SM, 2); drawTrees(SM, 2); drawImp(SM, 2);
    if (dogM) { const pr = P.dog; common(pr, SM, 2); gl.uniformMatrix4fv(pr.u.uModel, false, dogM); gl.bindVertexArray(buf.dog.vao); gl.drawElements(gl.TRIANGLES, buf.dog.n, gl.UNSIGNED_INT, 0); }
    drawCabin(SM, 2);
    gl.disable(gl.POLYGON_OFFSET_FILL); mark('shadow');
    // 2. le reflet dans le lac (à demi-résolution, seulement si le lac est à l'écran)
    const lakeOn = st.lake !== false;
    if (lakeOn) {
      target(F.refl); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawTerrain(VP, 1); drawTrees(VP, 1, [0, 1, 2]); drawImp(VP, 1); drawDog(VP, 1); drawCabin(VP, 1);
    }
    mark('refl');
    // 3. l'image
    target(F.hdr); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); common(P.sky, VP); { const u = P.sky.u; gl.uniform3fv(u.uCF, L.f); gl.uniform3fv(u.uCR, L.s); gl.uniform3fv(u.uCU, L.u); gl.uniform2f(u.uTan, tx, ty); } quad(); gl.enable(gl.DEPTH_TEST);
    drawTerrain(VP, 0); mark('terrain'); drawTrees(VP, 0); mark('trees'); drawImp(VP, 0); mark('imp'); drawDog(VP, 0); drawCabin(VP, 0);
    if (lakeOn) {
      const pr = P.water; common(pr, VP); bind2(pr, 'uRefl', T.refl, 0); bind2(pr, 'uDepthMap', R.depthMap, 1); gl.uniform4fv(pr.u.uDepthBox, R.depthBox); gl.uniform2f(pr.u.uRes, W, H);
      gl.bindVertexArray(buf.water); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // la fumée (mélange « par-dessus », sans écrire la profondeur)
    if (cabM && st.smoke !== false) {
      const pr = P.smoke; common(pr, VP); const u = pr.u;
      const sp = [2.0, 5.7, 1.1], src = [0, 1, 2].map((r) => cabM[r] * sp[0] + cabM[4 + r] * sp[1] + cabM[8 + r] * sp[2] + cabM[12 + r]);
      gl.uniform3fv(u.uSrc, src); gl.uniform3fv(u.uCR, L.s); gl.uniform3fv(u.uCU, L.u);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.bindVertexArray(buf.smoke.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, buf.smoke.n);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    // la neige qui tombe (après tout l'opaque : elle se cache derrière les arbres, pas devant)
    if (st.snow) {
      const pr = P.snow; common(pr, VP); const u = pr.u;
      gl.uniform3fv(u.uBoxC, st.snow.c); gl.uniform3fv(u.uBoxS, st.snow.s); gl.uniform3fv(u.uCR, L.s); gl.uniform3fv(u.uCU, L.u);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      gl.bindVertexArray(buf.snow.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(buf.snow.n * (st.snow.k ?? 1)));
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    mark('snow');
    // 4. les tracés (fil de fer, champ de la caméra du jeu) : à part, mélangés après l'étalonnage
    target(F.ovl); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (st.wire > 0) {
      const pr = P.wire; common(pr, VP); gl.uniform4f(pr.u.uWireC, 0.45, 0.95, 1.0, st.wire); gl.uniform1f(pr.u.uWireTint, st.wireTint ?? 0);
      gl.blendFunc(gl.ONE, gl.ONE);
      const nm = ['l0', 'l1', 'l2'];
      for (const k of st.wireLods ?? [0]) if (sel.cnt[nm[k]] && buf.lod[k].evao) { gl.bindVertexArray(buf.lod[k].evao); gl.drawElementsInstanced(gl.LINES, buf.lod[k].en, gl.UNSIGNED_INT, 0, st.wireAll ? sel.cnt[nm[k]] : 1); }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    if (st.ovl && st.ovl.length) {
      const pr = P.ovl; common(pr, VP); const v = new Float32Array(st.ovl);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.ovlB); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW);
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(buf.ovl); gl.drawArrays(gl.TRIANGLES, 0, v.length / 7); gl.enable(gl.DEPTH_TEST);
    }
    gl.depthMask(true); gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    mark('water+ovl');
    // 5. les rayons du soleil
    const sp = project(VP, [c.pos[0] + SUN[0] * 20000, c.pos[1] + SUN[1] * 20000, c.pos[2] + SUN[2] * 20000]);
    target(F.rays); gl.useProgram(P.rays.p); bind2(P.rays, 'uMask', T.mask, 0); bind2(P.rays, 'uHdr', T.hdr, 1);
    gl.uniform2f(P.rays.u.uSunUV, sp[0], sp[1]); gl.uniform1f(P.rays.u.uAsp, W / H); quad();
    // 6. le halo
    let src = T.hdr;
    T.bloom.forEach((b, i) => { target(F.bloom[i]); gl.useProgram(P.down.p); bind2(P.down, 'uT', src, 0); gl.uniform2f(P.down.u.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(P.down.u.uThr, i === 0 ? 1.4 : 0); quad(); src = b; });
    let low = T.bloom[T.bloom.length - 1];
    for (let i = T.bloom.length - 2; i >= 0; i--) { target(F.bloomUp[i]); gl.useProgram(P.up.p); bind2(P.up, 'uT', T.bloom[i], 0); bind2(P.up, 'uLow', low, 1); gl.uniform2f(P.up.u.uPx, 1 / low.w, 1 / low.h); quad(); low = T.bloomUp[i]; }
    // 7. l'image finale, réduite vers la toile
    target(F.ldr); const pf = P.final; gl.useProgram(pf.p);
    bind2(pf, 'uHdr', T.hdr, 0); bind2(pf, 'uBloom', T.bloomUp[0], 1); bind2(pf, 'uRays', T.rays, 2); bind2(pf, 'uOvl', T.ovl, 3);
    gl.uniform1f(pf.u.uTime, st.t); gl.uniform1f(pf.u.uGrain, st.grain ?? 0.016); gl.uniform2f(pf.u.uRes, W, H);
    gl.uniform1f(pf.u.uBloomK, K.bloom); const sOn = sp[2] > 0 ? Math.max(0, 1 - Math.max(Math.abs(sp[0] - 0.5), Math.abs(sp[1] - 0.5)) * 2 + 0.6) : 0; gl.uniform1f(pf.u.uRaysK, K.rays * Math.min(1, sOn)); gl.uniform1f(pf.u.uExpo, K.expo); gl.uniform1f(pf.u.uCurve, K.curve); gl.uniform1f(pf.u.uSat, K.sat);
    quad();
    target(null, gl.canvas.width, gl.canvas.height); gl.useProgram(P.copy.p); bind2(P.copy, 'uT', T.ldr, 0); gl.uniform2f(P.copy.u.uPx, 1 / gl.canvas.width, 1 / gl.canvas.height); quad();
    mark('post');
    return { prof, stats: sel.stats, cnt: sel.cnt, tSel, sun: [sp[0], 1 - sp[1]], VP, project: (p) => { const q = project(VP, p); return [q[0], 1 - q[1], q[2]]; } };
  }
  function sync() { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  // pour le plan : la liste brute des arbres et les niveaux d'un arbre vu d'un point (les pops de l'accroche)
  window.ENGINE = { init, render, sync, SUN, M4, IMP };
})();
