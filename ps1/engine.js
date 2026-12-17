// Le moteur du clip « Why did PS1 games look like THIS? », écrit de zéro en WebGL2.
// Il sait dessiner la même scène (les mêmes triangles) de deux façons :
//   · comme une PlayStation de 1994, avec ses 6 vraies limites, chacune réglable à part :
//       snap    : coordonnées entières (le GPU ne reçoit que des pixels entiers : les coins sautent d'un pixel à l'autre)
//       affine  : textures plaquées sans tenir compte de la profondeur (interpolation linéaire à l'écran)
//       nozb    : pas de tampon de profondeur : les triangles sont triés par profondeur moyenne (table d'ordre) puis peints
//       dither  : image en 15 bits (32 niveaux par couleur) avec la trame 4 × 4 de la console
//       lowres  : 216 × 384 pixels (autant que 320 × 240, en vertical), agrandis sans lissage
//       lotex   : petites textures (64 × 64), sans filtrage ni mipmaps (1 Mo de mémoire vidéo pour l'écran ET les textures)
//     lumière calculée aux sommets (Gouraud), comme alors ;
//   · comme un jeu de 2026 : lumière au pixel, ombres, reflets, relief des matériaux, ciel, brouillard, rayons, halo.
// Une transition (balayage) compose deux états : chaque pixel prend l'un ou l'autre selon la ligne.
(function () {
  const S = window.SCENE;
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
  const SUN = norm(window.SUNDIR || [-0.85, 0.2, -0.5]);
  const LOW = [216, 384]; // la définition PS1 du clip (vertical) : 82 944 pixels, comme 320 × 240 (76 800)
  const NL = 15; // couches de textures (une par matériau)

  // ---------- GLSL commun ----------
  const COMMON = `
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform vec3 uSun, uCam; uniform float uTime, uLoop;
const float PI = 3.14159265;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
// le ciel du soir : dégradé, halo et disque du soleil
vec3 skyBase(vec3 d){
  float h = max(d.y, 0.0), mu = dot(d, uSun);
  vec3 zen = vec3(0.10, 0.11, 0.34), mid = vec3(0.62, 0.32, 0.52), hor = vec3(1.4, 0.58, 0.24);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.2, h));
  c = mix(c, zen, smoothstep(0.12, 0.75, h));
  c += vec3(1.4, 0.62, 0.22) * pow(max(mu, 0.), 7.) * 0.9 * (1. - 0.5*smoothstep(0., 0.5, h));
  c += vec3(1.8, 1.0, 0.5) * pow(max(mu, 0.), 120.) * 1.6;
  c += vec3(1.1, 0.42, 0.12) * pow(max(mu * 0.5 + 0.5, 0.), 6.) * 0.55 * (1. - smoothstep(0., 0.45, h));
  if (d.y < 0.0) c = mix(c, vec3(0.55, 0.30, 0.25), smoothstep(0.0, -0.1, d.y));
  return c;
}
float clouds(vec3 d){
  if (d.y < 0.005) return 0.0;
  vec2 p = d.xz / (d.y + 0.06) * 0.55 + vec2(uTime * 2.0 * PI / uLoop * 0.0, 0.0);
  float a = 2.0 * PI * uTime / uLoop;
  p += 0.06 * vec2(cos(a), sin(a));
  float n = fbm(p * vec2(1.0, 2.6) + 4.0);
  float m = smoothstep(0.44, 0.72, n) * smoothstep(0.01, 0.1, d.y) * (1.0 - smoothstep(0.4, 0.85, d.y));
  return m;
}
vec3 skyFull(vec3 d){
  vec3 c = skyBase(d);
  float mu = dot(d, uSun);
  c += vec3(60., 42., 22.) * smoothstep(0.99975, 0.99988, mu);
  float cl = clouds(d);
  vec3 cc = mix(vec3(0.42, 0.24, 0.36), vec3(2.6, 1.15, 0.45), pow(max(mu, 0.), 5.) * 0.85 + 0.15 * smoothstep(0.0, 0.2, d.y));
  return mix(c, cc, cl * 0.85);
}
`;

  // ---------- les textures : une fonction par matériau, calculée une fois au chargement (1024 × 1024, puis réduite à 64 × 64) ----------
  // rgb = couleur (sRGB) ; a = relief (0..1), sauf feuillage et flamme où a = couverture
  const FS_TEX = COMMON + `
in vec2 vUV; out vec4 o; uniform int uMat;
float pn(vec2 p, vec2 per){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(mod(i, per)), h21(mod(i+vec2(1,0), per)), f.x), mix(h21(mod(i+vec2(0,1), per)), h21(mod(i+vec2(1,1), per)), f.x), f.y); }
float pfbm(vec2 p, vec2 per){ float s = 0., a = .5; for (int i = 0; i < 6; i++){ s += a*pn(p, per); p *= 2.0; per *= 2.0; a *= .5; } return s; }
vec4 marble(vec2 uv){
  vec2 c = floor(uv * 4.0), f = fract(uv * 4.0);
  bool dark = mod(c.x + c.y, 2.0) > 0.5;
  float v = pfbm(uv * 6.0 + c * 1.7, vec2(6.0));
  float vein = 1.0 - abs(sin((uv.x * 9.0 + uv.y * 5.0 + v * 7.0 + h21(c) * 6.0)));
  vein = pow(vein, 9.0);
  float cloudy = pfbm(uv * 14.0 + 3.0, vec2(14.0));
  vec3 col = dark ? mix(vec3(0.07, 0.13, 0.12), vec3(0.16, 0.24, 0.21), cloudy) + vein * vec3(0.38, 0.42, 0.38)
                  : mix(vec3(0.80, 0.73, 0.62), vec3(0.93, 0.89, 0.80), cloudy) - vein * vec3(0.30, 0.30, 0.28);
  float g = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float grout = 1.0 - smoothstep(0.012, 0.03, g);
  col = mix(col, vec3(0.22, 0.19, 0.16), grout);
  return vec4(col, 1.0 - grout * 0.9 - 0.08 * smoothstep(0.03, 0.0, g));
}
vec4 brick(vec2 uv){ // grands blocs de grès, 2 m × 2 m par texture : 4 rangées de 2 blocs décalés
  vec2 p = uv * vec2(2.0, 4.0);
  float row = floor(p.y); p.x += mod(row, 2.0) * 0.5;
  vec2 c = floor(p), f = fract(p);
  float r = h21(mod(c, vec2(2.0, 4.0)) + 7.0);
  float n = pfbm(uv * 16.0, vec2(16.0)), n2_ = pfbm(uv * 48.0, vec2(48.0));
  vec3 col = mix(vec3(0.66, 0.50, 0.36), vec3(0.84, 0.69, 0.52), r) * (0.82 + 0.3 * n) ;
  col = mix(col, col * vec3(0.8, 0.75, 0.7), smoothstep(0.55, 0.75, pfbm(uv * 5.0 + r, vec2(5.0))));
  float g = min(min(f.x, 1.0 - f.x) * 0.5, min(f.y, 1.0 - f.y));
  float mortar = 1.0 - smoothstep(0.02, 0.05, g);
  col = mix(col, vec3(0.42, 0.36, 0.3), mortar);
  float hgt = (1.0 - mortar) * (0.75 + 0.25 * smoothstep(0.0, 0.12, g)) - 0.12 * n2_;
  return vec4(col, hgt);
}
vec4 column(vec2 uv){
  float fl = 0.5 + 0.5 * cos(uv.x * 2.0 * PI * 20.0);
  float v = pfbm(uv * vec2(4.0, 3.0), vec2(4.0, 3.0));
  vec3 col = mix(vec3(0.82, 0.78, 0.71), vec3(0.95, 0.92, 0.86), v) * (0.86 + 0.14 * fl);
  return vec4(col, fl * 0.8 + 0.2 * v);
}
vec4 trim(vec2 uv){
  float v = pfbm(uv * 8.0, vec2(8.0)), d = pfbm(uv * 40.0, vec2(40.0));
  vec3 col = mix(vec3(0.76, 0.69, 0.58), vec3(0.92, 0.87, 0.77), v) * (0.9 + 0.12 * d);
  return vec4(col, 0.5 + 0.3 * v + 0.2 * d);
}
vec4 banner(vec2 uv){
  vec3 red = vec3(0.50, 0.06, 0.07), gold = vec3(0.92, 0.66, 0.24);
  float fold = 0.5 + 0.5 * sin(uv.x * 2.0 * PI * 3.0 + 0.3 * sin(uv.y * 12.0));
  vec3 col = red * (0.75 + 0.4 * fold);
  float border = step(uv.x, 0.07) + step(0.93, uv.x) + step(0.965, uv.y);
  float inner = step(0.1, uv.x) * step(uv.x, 0.9) * (step(abs(uv.x - 0.1), 0.012) + step(abs(uv.x - 0.9), 0.012));
  vec2 q = (uv - vec2(0.5, 0.66)) * vec2(1.0, 4.2);
  float r = length(q), a = atan(q.y, q.x);
  float sun = 1.0 - smoothstep(0.16, 0.18, r);
  float ring = smoothstep(0.012, 0.0, abs(r - 0.24));
  float rays = step(0.26, r) * step(r, 0.36) * step(0.55, 0.5 + 0.5 * cos(a * 12.0));
  float m = clamp(border + inner + sun + ring + rays, 0.0, 1.0);
  col = mix(col, gold * (0.8 + 0.25 * fold), m);
  float cloth = pfbm(uv * vec2(60.0, 120.0), vec2(60.0, 120.0));
  col *= 0.9 + 0.15 * cloth;
  return vec4(col, fold * 0.7 + m * 0.3);
}
vec4 bronze(vec2 uv){
  float v = pfbm(uv * 10.0, vec2(10.0)), p = smoothstep(0.55, 0.75, pfbm(uv * 6.0 + 2.0, vec2(6.0)));
  vec3 col = mix(vec3(0.50, 0.32, 0.16), vec3(0.72, 0.52, 0.28), v);
  col = mix(col, vec3(0.22, 0.42, 0.36), p * 0.8);
  return vec4(col, 0.5 + 0.5 * v);
}
vec4 flame(vec2 uv){
  float x = (uv.x - 0.5) * 2.0, y = uv.y;
  float w = (1.0 - y) * 0.95 * (0.6 + 0.4 * sqrt(max(y, 0.)));
  float n = pfbm(vec2(uv.x * 4.0, uv.y * 3.0), vec2(4.0, 3.0));
  float core = 1.0 - smoothstep(w * 0.25, w * 0.55, abs(x));
  float body = 1.0 - smoothstep(w * (0.6 + 0.3 * n), w * (0.85 + 0.3 * n), abs(x));
  vec3 col = mix(vec3(1.0, 0.35, 0.05), vec3(1.0, 0.85, 0.4), core) ;
  return vec4(col, body * smoothstep(1.0, 0.8, y));
}
vec4 leaf(vec2 uv){
  float n = pfbm(uv * vec2(10.0, 10.0), vec2(10.0)), c = pfbm(uv * vec2(30.0, 40.0), vec2(30.0, 40.0));
  vec3 col = mix(vec3(0.07, 0.13, 0.05), vec3(0.20, 0.32, 0.10), n) * (0.75 + 0.5 * c);
  return vec4(col, 1.0);
}
vec4 bark(vec2 uv){ float n = pfbm(uv * vec2(20.0, 4.0), vec2(20.0, 4.0)); return vec4(mix(vec3(0.22, 0.15, 0.10), vec3(0.40, 0.30, 0.20), n), n); }
vec4 rock(vec2 uv){
  float n = pfbm(uv * 4.0, vec2(4.0)), s = 0.5 + 0.5 * sin(uv.y * 40.0 + n * 6.0);
  vec3 col = mix(vec3(0.42, 0.33, 0.27), vec3(0.70, 0.56, 0.42), n) * (0.85 + 0.2 * s);
  return vec4(col, n * 0.7 + s * 0.3);
}
vec4 water(vec2 uv){
  float n = pfbm(uv * vec2(8.0, 3.0), vec2(8.0, 3.0));
  float l = smoothstep(0.62, 0.7, n);
  return vec4(mix(vec3(0.10, 0.22, 0.36), vec3(0.55, 0.62, 0.72), l), n);
}
vec4 clay(vec2 uv){
  float n = pfbm(uv * 8.0, vec2(8.0)); float band = step(0.5, fract(uv.y * 3.0)) * 0.15;
  return vec4(mix(vec3(0.55, 0.25, 0.14), vec3(0.74, 0.40, 0.24), n) * (1.0 - band), n);
}
void main(){
  vec2 uv = vUV;
  vec4 c;
  if (uMat == 0) c = marble(uv); else if (uMat == 1) c = brick(uv); else if (uMat == 2) c = column(uv);
  else if (uMat == 3) c = trim(uv); else if (uMat == 4) c = banner(uv); else if (uMat == 5) c = bronze(uv);
  else if (uMat == 6) c = flame(uv); else if (uMat == 7) c = leaf(uv); else if (uMat == 8) c = bark(uv);
  else if (uMat == 9) c = rock(uv); else if (uMat == 10) c = water(uv); else if (uMat == 13) c = clay(uv);
  else { float n = pfbm(uv * 16.0, vec2(16.0)); c = vec4(vec3(0.92 + 0.08 * n), 0.5); }
  o = vec4(clamp(c.rgb, 0.0, 1.0), clamp(c.a, 0.0, 1.0));
}`;
  // la version PS1 : la grande texture réduite à 64 × 64 (moyenne de 16 × 16 texels), en 15 bits
  const FS_TEXLO = `precision highp float; precision highp sampler2DArray;
in vec2 vUV; out vec4 o; uniform sampler2DArray uHi; uniform int uLayer;
void main(){ vec4 c = textureLod(uHi, vec3(vUV, float(uLayer)), 4.0); o = vec4(floor(c.rgb * 31.0 + 0.5) / 31.0, c.a); }`;

  // ---------- le maillage ----------
  const VS_MESH = COMMON + `
in vec3 aP, aN, aC; in vec2 aUV; in float aM, aAO;
uniform mat4 uVP; uniform float uSnap, uMirror; uniform vec2 uGrid;
uniform vec3 uFire0, uFire1; uniform float uFireI;
out vec3 vW, vN, vC; out vec2 vUV; out vec3 vUVw; out vec4 vLw; out float vM, vAO; out float vFogw;
vec3 fireLight(vec3 p, vec3 n, vec3 f){ vec3 d = f - p; float l2 = dot(d, d); return vec3(1.6, 0.75, 0.3) * uFireI * max(dot(n, d * inversesqrt(l2)), 0.0) * 3.2 / (l2 + 0.6); }
void main(){
  vec3 p = aP;
  int m = int(aM + 0.5);
  float a = 2.0 * PI * uTime / uLoop;
  if (m == 7) { float k = max(p.y - 1.0, 0.0) * 0.012; p.x += k * sin(a * 3.0 + p.z * 0.3); p.z += k * 0.6 * cos(a * 2.0 + p.x * 0.4); }
  if (m == 4) { float k = (8.4 - p.y) * 0.03; p.z += k * (0.5 + 0.5 * sin(a * 2.0 + p.y * 0.8 + p.x)); }
  if (m == 12) p += uCam; // le ciel suit la caméra
  if (uMirror > 0.5) p.y = -p.y;
  vW = p; vN = aN; if (uMirror > 0.5) vN.y = -vN.y;
  vC = aC; vUV = aUV; vM = aM; vAO = aAO;
  vec4 c = uVP * vec4(p, 1.0);
  if (uSnap > 0.5 && c.w > 0.0) {
    vec2 ndc = c.xy / c.w;
    vec2 s = floor((ndc * 0.5 + 0.5) * uGrid + 0.5) / uGrid;
    c.xy = (s * 2.0 - 1.0) * c.w;
  }
  gl_Position = c;
  vUVw = vec3(aUV * c.w, c.w);
  // la lumière « Gouraud » : calculée une fois par sommet, comme sur PS1
  vec3 n = normalize(aN);
  vec3 L;
  if (m == 12) L = skyBase(normalize(aP));
  else if (m == 6 || m == 14) L = vec3(1.0);
  else {
    float sun = max(dot(n, uSun), 0.0);
    vec3 amb = mix(vec3(0.30, 0.25, 0.36), vec3(0.50, 0.42, 0.50), 0.5 + 0.5 * n.y);
    L = (amb + vec3(1.05, 0.62, 0.34) * sun * 1.5) * mix(1.0, aAO, 0.8) + fireLight(p, n, uFire0) + fireLight(p, n, uFire1);
    if (m == 10) L = vec3(0.75, 0.62, 0.62);
    if (m == 9 && p.y < -20.0) L *= 0.9;
  }
  float dist = length(p - uCam);
  float fog = (m == 12) ? 0.0 : smoothstep(60.0, 900.0, dist) * 0.85;
  vLw = vec4(L * c.w, c.w);
  vFogw = fog * c.w;
}`;

  // ---------- le rendu PS1 (et ses limites réparables une à une) ----------
  const FS_PS1 = COMMON + `
in vec3 vW, vN, vC; in vec2 vUV; in vec3 vUVw; in vec4 vLw; in float vM, vAO; in float vFogw;
uniform sampler2DArray uLo, uHi; uniform float uAffine, uLotex, uDither;
out vec4 o;
const float DM[16] = float[16](-4.,0.,-3.,1., 2.,-2.,3.,-1., -3.,1.,-4.,0., 3.,-1.,2.,-2.);
void main(){
  int m = int(vM + 0.5);
  float iw = 1.0 / vUVw.z;
  vec2 uv = uAffine > 0.5 ? vUVw.xy * iw : vUV;
  vec3 L = uAffine > 0.5 ? vLw.xyz / vLw.w : vLw.xyz / vLw.w; // (la couleur des sommets suit la même interpolation)
  if (uAffine > 0.5) L = vLw.xyz * iw;
  float fog = vFogw * iw;
  vec4 tx = uLotex > 0.5 ? texture(uLo, vec3(uv, vM)) : texture(uHi, vec3(uv, vM));
  if (m == 6 && tx.a < 0.5) discard;
  vec3 c;
  if (m == 12) {
    c = L;
    // le soleil : un disque plat (un sprite), comme alors
    vec3 d = normalize(vW - uCam);
    float mu = dot(d, uSun);
    c = mix(c, vec3(1.0, 0.93, 0.7), step(0.99955, mu));
  }
  else if (m == 6) c = tx.rgb * 1.15;
  else if (m == 14) c = vec3(0.37, 0.94, 1.0);
  else c = tx.rgb * vC * L;
  c = mix(c, vec3(1.0, 0.6, 0.38), fog);
  c = clamp(c, 0.0, 1.0);
  // 15 bits : 32 niveaux par couleur, avec la trame 4 × 4 de la console (24 bits sinon)
  if (uDither > 0.5) {
    ivec2 q = ivec2(gl_FragCoord.xy) & 3;
    float d = DM[(3 - q.y) * 4 + q.x];
    c = floor(clamp(c * 255.0 + d, 0.0, 255.0) / 8.0) * 8.0 / 255.0;
  }
  o = vec4(c, 1.0);
}`;

  // ---------- le rendu moderne ----------
  const FS_MODERN = COMMON + `
in vec3 vW, vN, vC; in vec2 vUV; in vec3 vUVw; in vec4 vLw; in float vM, vAO; in float vFogw;
uniform sampler2DArray uHi; uniform sampler2DShadow uShadow; uniform mat4 uLightVP; uniform sampler2D uRefl;
uniform vec3 uFire0, uFire1; uniform float uFireI, uMirror, uAmbK, uDbg; uniform vec2 uRes;
uniform float SKYK;
layout(location = 0) out vec4 o;
layout(location = 1) out vec4 oMask;
float shadowAt(vec3 p, vec3 n){
  vec4 l = uLightVP * vec4(p + n * 0.04, 1.0);
  vec3 s = l.xyz / l.w * 0.5 + 0.5;
  if (any(lessThan(s.xy, vec2(0.0))) || any(greaterThan(s.xy, vec2(1.0)))) return 1.0;
  float r = 0.0, ang = h21(gl_FragCoord.xy) * 6.283;
  mat2 R = mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
  vec2 tx = vec2(1.0 / 4096.0, 1.0 / 4096.0) * 2.2;
  for (int i = 0; i < 10; i++){
    float fi = float(i) + 0.5;
    vec2 o = vec2(cos(fi * 2.4), sin(fi * 2.4)) * sqrt(fi / 10.0);
    r += texture(uShadow, vec3(s.xy + R * o * tx, s.z - 0.0006));
  }
  return r / 10.0;
}
float D_GGX(float nh, float a){ float a2 = a*a; float d = nh*nh*(a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
vec3 fresnel(float c, vec3 f0){ return f0 + (1.0 - f0) * pow(1.0 - c, 5.0); }
vec3 aerial(vec3 col, vec3 p, vec3 d){
  float dist = length(p - uCam);
  float f = 1.0 - exp(-dist * 0.0016);
  f = max(f, 1.0 - exp(-max(dist - 30.0, 0.0) * 0.0005));
  vec3 fc = SKYK * skyBase(normalize(vec3(d.x, max(d.y, 0.02) * 0.3, d.z)));
  fc += vec3(1.2, 0.55, 0.2) * pow(max(dot(d, uSun), 0.0), 10.0) * 0.6;
  return mix(col, fc, clamp(f, 0.0, 1.0));
}
void main(){
  int m = int(vM + 0.5);
  vec3 V = normalize(uCam - vW), d = -V;
  if (uMirror > 0.5 && vW.y < -0.01 && m != 12) discard;
  float vdist = length(vW - uCam);
  if (m == 12) { vec3 sd = normalize(vW - uCam); o = vec4(SKYK * skyFull(sd), 1.0); oMask = vec4(1.0, 300.0, 0.0, 1.0); return; }
  vec2 uv = vUV;
  vec4 tx = texture(uHi, vec3(uv, vM));
  vec3 N = normalize(vN);
  if (!gl_FrontFacing && (m == 4 || m == 7)) N = -N;
  float a = 2.0 * PI * uTime / uLoop;
  if (m == 6) { // la flamme : du feu qui danse (bruit qui monte), très lumineux
    vec2 q = uv; float t = a;
    float n = fbm(vec2(q.x * 3.0 + 0.4 * sin(t * 4.0 + vW.x), q.y * 2.5 - t * 3.0));
    float n2_ = fbm(vec2(q.x * 3.0 + 7.0 + 0.4 * cos(t * 4.0), q.y * 2.5 - t * 3.0 + 9.0));
    float nn = mix(n, n2_, 0.5 + 0.5 * sin(t));
    float x = (q.x - 0.5) * 2.0, y = q.y;
    float w = (1.0 - y) * (0.55 + 0.5 * sqrt(max(y, 0.0))) * (0.75 + 0.5 * nn);
    float body = 1.0 - smoothstep(w * 0.55, w * 0.95, abs(x + 0.15 * (nn - 0.5) * y));
    float core = 1.0 - smoothstep(w * 0.1, w * 0.5, abs(x));
    float al = body * smoothstep(1.0, 0.55 - 0.2 * nn, y);
    if (al < 0.35) discard;
    vec3 c = mix(vec3(2.6, 0.7, 0.12), vec3(5.0, 3.2, 1.3), core * (1.0 - y * 0.6));
    o = vec4(c * 2.2, 1.0); oMask = vec4(0.0, vdist, 0.0, 1.0); return;
  }
  if (m == 14) { o = vec4(vec3(0.4, 2.2, 2.6) * 2.5, 1.0); oMask = vec4(0.0, vdist, 0.0, 1.0); return; }
  vec3 alb = pow(tx.rgb, vec3(2.2)) * vC;
  // le relief : la hauteur de la texture penche la normale (repère tangent tiré des dérivées)
  float rough = 0.7, spec = 0.04, bump = 0.6;
  if (m == 0) { rough = mix(0.32, 0.1, tx.a); bump = 0.5; }
  if (m == 1) { rough = 0.85; bump = 2.6; } if (m == 2) { rough = 0.4; bump = 1.4; } if (m == 3) { rough = 0.6; bump = 0.8; }
  if (m == 4) { rough = 0.9; bump = 1.2; } if (m == 5) { rough = 0.35; spec = 0.6; bump = 0.4; } if (m == 7) { rough = 0.8; bump = 2.0; }
  if (m == 9) { rough = 0.9; bump = 2.0; } if (m == 11) { rough = 0.55; bump = 0.0; } if (m == 13) { rough = 0.7; bump = 0.5; }
  if (bump > 0.0 && m != 10) {
    vec3 dp1 = dFdx(vW), dp2 = dFdy(vW); vec2 du1 = dFdx(uv), du2 = dFdy(uv);
    vec3 dp2p = cross(dp2, N), dp1p = cross(N, dp1);
    vec3 T = dp2p * du1.x + dp1p * du2.x, B = dp2p * du1.y + dp1p * du2.y;
    float inv = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-12);
    T *= inv; B *= inv;
    float e = 1.0 / 1024.0;
    float lod = log2(max(length(du1), length(du2)) * 1024.0 + 1e-6);
    float h0 = textureLod(uHi, vec3(uv, vM), lod).a;
    float hx = textureLod(uHi, vec3(uv + vec2(e * 2.0, 0.0), vM), lod).a, hy = textureLod(uHi, vec3(uv + vec2(0.0, e * 2.0), vM), lod).a;
    float k = bump * 0.035 / max(length(dp1) + length(dp2), 1e-4) * (length(du1) + length(du2)) * 512.0 ;
    N = normalize(N - k * ((hx - h0) * T + (hy - h0) * B));
  }
  if (m == 10) { // la mer : des vagues calculées au pixel
    vec2 p = vW.xz * 0.05;
    float t = a;
    float e = 0.6;
    float hh = fbm(p + vec2(cos(t), sin(t)) * 0.3), hx = fbm(p + vec2(e * 0.05, 0.0) + vec2(cos(t), sin(t)) * 0.3), hz = fbm(p + vec2(0.0, e * 0.05) + vec2(cos(t), sin(t)) * 0.3);
    N = normalize(vec3(-(hx - hh) * 9.0, 1.0, -(hz - hh) * 9.0));
    vec3 R = reflect(d, N); R.y = abs(R.y);
    float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 c = vec3(0.02, 0.05, 0.09) + SKYK * skyFull(R) * F;
    float nh = max(dot(N, normalize(uSun + V)), 0.0);
    c += vec3(40.0, 22.0, 10.0) * pow(nh, 900.0) * 3.0 + vec3(3.0, 1.6, 0.6) * pow(nh, 60.0) * 0.6;
    o = vec4(aerial(c, vW, d), 1.0); oMask = vec4(0.0, vdist, 0.0, 1.0); return;
  }
  float sh = shadowAt(vW, normalize(vN));
  float ndl = max(dot(N, uSun), 0.0);
  if (uDbg > 0.5) { o = vec4(uDbg < 1.5 ? vec3(sh) : (uDbg < 2.5 ? vec3(ndl) : N * 0.5 + 0.5), 1.0); oMask = vec4(0.0, vdist, 0.0, 1.0); return; }
  // feuillage et bannière : la lumière traverse un peu (transmission)
  float trans = (m == 7 || m == 4) ? pow(max(dot(d, uSun), 0.0), 4.0) * 0.8 : 0.0;
  vec3 H = normalize(uSun + V);
  float nh = max(dot(N, H), 0.0), nv = max(dot(N, V), 0.001);
  vec3 f0 = (m == 5) ? alb * 1.4 : vec3(spec);
  vec3 Fs = fresnel(max(dot(H, V), 0.0), f0);
  vec3 sunC = vec3(3.4, 1.85, 0.85) * 2.4;
  vec3 diff = alb * (1.0 - (m == 5 ? 0.7 : 0.0));
  vec3 c = (diff / PI * PI * ndl + Fs * D_GGX(nh, rough * rough) * ndl * 0.25) * sunC * sh;
  c += alb * sunC * trans * sh * 0.3;
  // le ciel et le sol renvoient de la lumière : lumière d'ambiance, occlusion
  float ao = mix(1.0, vAO, 0.9);
  vec3 skyAmb = mix(vec3(0.16, 0.10, 0.10), vec3(0.16, 0.18, 0.36), 0.5 + 0.5 * N.y) * uAmbK;
  // la lumière du soleil sur le sol de la cour remonte sur les murs (rebond chaud)
  vec3 bounce = vec3(1.2, 0.55, 0.22) * 0.12 * max(-N.y * 0.5 + 0.5, 0.0) * smoothstep(8.0, 0.0, vW.y) * smoothstep(5.5, 1.0, abs(vW.x));
  c += alb * (skyAmb + bounce) * ao;
  // les braseros
  for (int i = 0; i < 2; i++){
    vec3 f = i == 0 ? uFire0 : uFire1;
    vec3 dl = f - vW; float l2 = dot(dl, dl); vec3 ld = dl * inversesqrt(l2);
    float nl = max(dot(N, ld), 0.0);
    vec3 fc = vec3(2.6, 1.1, 0.35) * uFireI * 2.6 / (l2 + 0.4);
    c += (alb * nl + fresnel(max(dot(normalize(ld + V), V), 0.0), f0) * D_GGX(max(dot(N, normalize(ld + V)), 0.0), rough * rough) * nl * 0.25) * fc;
  }
  // le sol de marbre poli reflète la scène (reflet plan, flou selon la rugosité), le reste reflète le ciel
  vec3 Rv = reflect(d, N);
  float Fv = fresnel(nv, vec3(spec)).r;
  if (m == 0 && uMirror < 0.5) {
    vec2 su = gl_FragCoord.xy / uRes + N.xz * vec2(0.03, 0.03);
    vec3 refl = textureLod(uRefl, su, rough * 9.0).rgb;
    float Fr = 0.035 + 0.965 * pow(1.0 - nv, 5.0);
    c = mix(c, refl, clamp(Fr * 1.25 + 0.06, 0.0, 1.0) * (1.0 - rough * 1.6) * tx.a);
  } else if (m == 2 || m == 5 || m == 3) {
    c += SKYK * skyBase(normalize(vec3(Rv.x, abs(Rv.y), Rv.z))) * Fv * (1.0 - rough) * 0.6 * ao;
  }
  o = vec4(aerial(c, vW, d), 1.0); oMask = vec4(0.0, vdist, 0.0, 1.0);
}`;

  const FS_SHADOW = `precision highp float; in float vM; void main(){}`;
  // la poussière qui flotte dans la lumière : des grains qui ne brillent que là où le soleil passe
  const VS_DUST = `precision highp float; precision highp sampler2DShadow; in vec3 aP; uniform mat4 uVP, uLightVP; uniform vec3 uCam; uniform float uTime, uLoop, uRS; uniform sampler2DShadow uShadow; out float vL;
void main(){
  float a = 6.2831853 * uTime / uLoop;
  float k1 = floor(fract(aP.x * 7.13) * 3.0) + 1.0, k2 = floor(fract(aP.z * 3.71) * 3.0) + 1.0;
  vec3 p = aP + vec3(0.35 * sin(a * k1 + aP.y * 3.0), 0.25 * sin(a * k2 + aP.x * 2.0), 0.35 * cos(a * k1 + aP.z));
  vec4 l = uLightVP * vec4(p, 1.0); vec3 s = l.xyz / l.w * 0.5 + 0.5;
  vL = texture(uShadow, vec3(s.xy, s.z - 0.001));
  vec4 c = uVP * vec4(p, 1.0);
  gl_Position = c;
  gl_PointSize = clamp(9.0 / c.w, 1.2, 7.0) * uRS;
  vL *= smoothstep(0.6, 2.0, c.w) * (0.6 + 0.4 * sin(a * 3.0 * k2 + aP.y * 10.0));
}`;
  const FS_DUST = `precision highp float; in float vL; out vec4 o;
void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard; o = vec4(vec3(3.4, 2.0, 1.0) * 0.55 * vL * (1.0 - r) * (1.0 - r), 1.0); }`;
  const VS_QUAD = `in vec3 aP; out vec2 vUV; void main(){ vUV = aP.xy * 0.5 + 0.5; gl_Position = vec4(aP.xy, 0.0, 1.0); }`;
  // rayons de lumière : la part de ciel visible près du soleil, étirée vers le soleil
  const FS_RAYS = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uMask, uHdr; uniform vec2 uSunUV; uniform float uAsp;
void main(){
  vec2 d = (uSunUV - vUV); float s = 0.0, w = 1.0, tw = 0.0;
  for (int i = 0; i < 56; i++){
    vec2 p = vUV + d * (float(i) / 56.0);
    float m = texture(uMask, p).r;
    vec3 h = texture(uHdr, p).rgb;
    float b = m * min(max(dot(h, vec3(0.3, 0.5, 0.2)) - 0.7, 0.0), 10.0);
    vec2 dd = (p - uSunUV) * vec2(uAsp, 1.0);
    b *= exp(-dot(dd, dd) * 6.0);
    s += b * w; tw += w; w *= 0.975;
  }
  o = vec4(vec3(s / tw), 1.0);
}`;
  // la lumière dans l'air : on avance le long de chaque rayon de vue et on demande à la carte des ombres si l'air y voit le soleil
  const FS_VOL = `precision highp float; precision highp sampler2DShadow; in vec2 vUV; out vec4 o;
uniform sampler2D uMask; uniform sampler2DShadow uShadow; uniform mat4 uLightVP; uniform vec3 uCam, uCF, uCR, uCU, uSun; uniform vec2 uTan; uniform float uTime;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec3 d = normalize(uCF + (vUV.x * 2.0 - 1.0) * uTan.x * uCR + (vUV.y * 2.0 - 1.0) * uTan.y * uCU);
  float dist = texture(uMask, vUV).g; if (dist <= 0.0) dist = 300.0;
  float L = min(dist, 48.0);
  const int N = 64;
  float j = h21(gl_FragCoord.xy + fract(uTime) * 37.0);
  float acc = 0.0;
  for (int i = 0; i < N; i++){
    float t = (float(i) + j) / float(N); t = t * t * L;
    vec3 p = uCam + d * t;
    vec4 l = uLightVP * vec4(p, 1.0); vec3 s = l.xyz / l.w * 0.5 + 0.5;
    float lit = (any(lessThan(s.xy, vec2(0.0))) || any(greaterThan(s.xy, vec2(1.0))) || s.z > 1.0) ? 1.0 : texture(uShadow, vec3(s.xy, s.z));
    float inside = step(abs(p.x), 5.2) * step(p.z, 9.0) * step(-11.4, p.z) * step(p.y, 9.0);
    float dens = mix(0.04, 1.0, inside * smoothstep(7.8, 4.5, p.y));
    acc += lit * dens * (2.0 * t / L) / float(N);
  }
  acc *= L * 0.01;
  float mu = dot(d, uSun), g = 0.55;
  float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5) / 12.566;
  o = vec4(vec3(acc * (hg + 0.02)), 1.0);
}`;
  const FS_DOWN = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uThr;
void main(){ vec3 c = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(uT, vUV + vec2(i, j) * uPx).rgb * (i == 0 && j == 0 ? 4.0 : (i == 0 || j == 0 ? 2.0 : 1.0));
  c /= 16.0;
  if (uThr > 0.0) { float l = dot(c, vec3(0.3, 0.5, 0.2)); c *= smoothstep(uThr, uThr * 2.5, l); c = min(c, vec3(60.0)); }
  o = vec4(c, 1.0); }`;
  const FS_UP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT, uLow; uniform vec2 uPx;
void main(){ vec3 c = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(uLow, vUV + vec2(i, j) * uPx).rgb * (i == 0 && j == 0 ? 4.0 : (i == 0 || j == 0 ? 2.0 : 1.0));
  o = vec4(texture(uT, vUV).rgb + c / 16.0, 1.0); }`;
  // l'image finale moderne : halo, rayons, courbe filmique, étalonnage, vignette, grain
  const FS_FINAL = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uHdr, uBloom, uRays, uVol; uniform float uVolK; uniform float uTime, uGrain, uBloomK, uRaysK, uExpo, uCurve; uniform vec2 uSunUV, uRes;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec3 c = texture(uHdr, vUV).rgb;
  c += texture(uBloom, vUV).rgb * uBloomK;
  c += texture(uRays, vUV).r * vec3(1.9, 1.0, 0.45) * uRaysK;
  c += texture(uVol, vUV).r * vec3(3.4, 1.85, 0.85) * uVolK;
  c *= uExpo;
  c = aces(c);
  // étalonnage : ombres un peu bleutées, lumières chaudes
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(c * vec3(0.92, 0.98, 1.08), c * vec3(1.05, 1.0, 0.92), smoothstep(0.1, 0.7, l));
  c = mix(vec3(l), c, 1.1);
  c = mix(c, c * c * (3.0 - 2.0 * c), uCurve);
  vec2 q = vUV - 0.5; q.x *= uRes.x / uRes.y;
  c *= 1.0 - 0.38 * smoothstep(0.35, 0.95, length(q * vec2(1.15, 0.9)));
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c += (h21(gl_FragCoord.xy + fract(uTime * 7.31) * 913.0) - 0.5) * uGrain;
  o = vec4(c, 1.0);
}`;
  // la composition : deux états, un balayage ; les images PS1 sont agrandies sans lissage
  const FS_COMP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uA, uB; uniform vec2 uSzA, uSzB, uRes;
uniform float uWipe, uMode, uGlow; uniform vec2 uSunUV;
vec3 fetch(sampler2D t, vec2 sz, vec2 uv){
  if (sz.x < 400.0) return texture(t, (floor(uv * sz) + 0.5) / sz).rgb;
  vec2 px = 1.0 / sz; vec3 c = vec3(0.0);
  c += texture(t, uv + vec2(-0.5, -0.5) * px * 1.5).rgb; c += texture(t, uv + vec2(0.5, -0.5) * px * 1.5).rgb;
  c += texture(t, uv + vec2(-0.5, 0.5) * px * 1.5).rgb; c += texture(t, uv + vec2(0.5, 0.5) * px * 1.5).rgb;
  return c * 0.25;
}
void main(){
  vec2 uv = vUV;
  float k, e;
  if (uMode < 0.5) { // balayage de gauche à droite, un peu penché
    float x = uv.x + (uv.y - 0.5) * 0.12;
    k = x - (uWipe * 1.16 - 0.08);
    e = abs(k);
  } else if (uMode > 1.5) { // retour à la PS1 : des blocs qui basculent un à un
    vec2 bq = floor(uv * vec2(9.0, 16.0));
    float hb = fract(sin(dot(bq, vec2(12.9898, 78.233))) * 43758.5453);
    k = hb - uWipe; e = 1.0;
  } else { // un cercle qui part du soleil
    vec2 q = (uv - uSunUV) * vec2(uRes.x / uRes.y, 1.0);
    k = length(q) - uWipe * 1.75;
    e = abs(k);
  }
  vec3 a = fetch(uA, uSzA, uv), b = fetch(uB, uSzB, uv);
  vec3 c = k < 0.0 ? b : a;
  vec3 gc = uMode < 0.5 ? vec3(0.55, 0.95, 1.0) : vec3(1.0, 0.8, 0.45);
  c += gc * uGlow * (exp(-e * 260.0) * 0.9 + exp(-e * 40.0) * 0.25);
  o = vec4(c, 1.0);
}`;
  const VS_TEX = `in vec3 aP; out vec2 vUV; void main(){ vUV = aP.xy * 0.5 + 0.5; gl_Position = vec4(aP.xy, 0.0, 1.0); }`;

  // ---------- WebGL ----------
  let gl, W, H, RS;
  const P = {}, R = {}, buf = {};
  function compile(vs, fs, name, attribs = true) {
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(o); const ln = +(log.match(/ERROR: \d+:(\d+)/) || [])[1]; throw new Error(name + ': ' + log + '\n' + s.split('\n').map((l, i) => (i + 1) + ' ' + l).filter((l, i) => Math.abs(i + 1 - ln) < 3).join('\n')); } return o; };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, '#version 300 es\n' + vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, '#version 300 es\n' + fs));
    ['aP', 'aN', 'aUV', 'aC', 'aM', 'aAO'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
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
    const w = (colors[0] ?? depth).w, h = (colors[0] ?? depth).h;
    return { f, w, h };
  }
  function target(F, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, F ? F.f : null); gl.viewport(0, 0, w ?? F.w, h ?? F.h); }
  function quad() { gl.bindVertexArray(buf.quad); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function bind2(pr, name, t, unit) { if (pr.u[name] == null) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.t ?? t); gl.uniform1i(pr.u[name], unit); }
  function bindArr(pr, name, t, unit) { if (pr.u[name] == null) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.uniform1i(pr.u[name], unit); }

  function init(canvas, scale = 1) {
    RS = scale;
    gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false });
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float manquant');
    gl.getExtension('OES_texture_float_linear');
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    W = Math.round(canvas.width * RS); H = Math.round(canvas.height * RS);
    P.tex = compile(VS_TEX, FS_TEX, 'tex');
    P.texlo = compile(VS_TEX, FS_TEXLO, 'texlo');
    P.ps1 = compile(VS_MESH, FS_PS1, 'ps1');
    P.modern = compile(VS_MESH, FS_MODERN, 'modern');
    P.shadow = compile(VS_MESH, FS_SHADOW, 'shadow');
    P.rays = compile(VS_QUAD, FS_RAYS, 'rays');
    P.vol = compile(VS_QUAD, FS_VOL, 'vol');
    P.dust = compile(VS_DUST, FS_DUST, 'dust');
    { // 1 600 grains dans l'air de la cour
      let sd = 5; const r = () => ((sd = (Math.imul(sd, 1103515245) + 12345) >>> 0) / 4294967296);
      const d = new Float32Array(1600 * 3); for (let i = 0; i < 1600; i++) { d[i * 3] = -5 + r() * 10; d[i * 3 + 1] = 0.2 + r() * 5.5; d[i * 3 + 2] = -11 + r() * 18; }
      const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); buf.dust = { vao: v, n: 1600 }; gl.bindVertexArray(null);
    }
    P.down = compile(VS_QUAD, FS_DOWN, 'down');
    P.up = compile(VS_QUAD, FS_UP, 'up');
    P.final = compile(VS_QUAD, FS_FINAL, 'final');
    P.comp = compile(VS_QUAD, FS_COMP, 'comp');

    // le maillage
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, S.verts, gl.STATIC_DRAW);
    const st = 13 * 4;
    [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 3, 32], [4, 1, 44], [5, 1, 48]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st, o); });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, S.idx, gl.DYNAMIC_DRAW);
    buf.mesh = { vao, ib, n: S.idx.length };
    const qv = gl.createVertexArray(); gl.bindVertexArray(qv);
    const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    buf.quad = qv;
    gl.bindVertexArray(null);
    // centres des triangles (pour le tri « table d'ordre »)
    const nT = S.idx.length / 3; R.cent = new Float32Array(nT * 3);
    for (let i = 0; i < nT; i++) for (let k = 0; k < 3; k++) { let s = 0; for (let j = 0; j < 3; j++) s += S.verts[S.idx[i * 3 + j] * 13 + k]; R.cent[i * 3 + k] = s / 3; }
    R.sorted = new Uint32Array(S.idx.length);

    // les textures : 1024 × 1024 avec mipmaps (moderne), 64 × 64 sans filtrage (PS1)
    const HI = 1024, LO = 64, LV = 11;
    R.hi = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.hi);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, LV, gl.RGBA8, HI, HI, NL);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.useProgram(P.tex.p); gl.uniform1f(P.tex.u.uLoop, 1);
    for (let l = 0; l < NL; l++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, R.hi, 0, l);
      gl.viewport(0, 0, HI, HI); gl.uniform1i(P.tex.u.uMat, l); quad();
    }
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    R.lo = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.lo);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, LO, LO, NL);
    gl.useProgram(P.texlo.p);
    for (let l = 0; l < NL; l++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, R.lo, 0, l);
      gl.viewport(0, 0, LO, LO); bindArr(P.texlo, 'uHi', R.hi, 0); gl.uniform1i(P.texlo.u.uLayer, l); quad();
    }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.lo);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);

    // les cibles
    const T = {};
    T.lowA = tex(LOW[0], LOW[1], gl.RGBA8, gl.NEAREST); T.lowB = tex(LOW[0], LOW[1], gl.RGBA8, gl.NEAREST); T.lowD = tex(LOW[0], LOW[1], gl.DEPTH_COMPONENT24, gl.NEAREST);
    T.fullA = tex(W, H, gl.RGBA8); T.fullB = tex(W, H, gl.RGBA8); T.fullD = tex(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST);
    T.hdr = tex(W, H); T.mask = tex(W, H, gl.RGBA16F, gl.NEAREST);
    T.shadow = tex(4096, 4096, gl.DEPTH_COMPONENT24, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, T.shadow.t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const RL = 7;
    T.refl = tex(W >> 1, H >> 1, gl.RGBA16F, gl.LINEAR, RL); T.reflD = tex(W >> 1, H >> 1, gl.DEPTH_COMPONENT24, gl.NEAREST); T.reflM = tex(W >> 1, H >> 1, gl.RGBA16F, gl.NEAREST);
    T.rays = tex(W >> 2, H >> 2); T.vol = tex(W >> 2, H >> 2); T.vol2 = tex(W >> 2, H >> 2);
    T.bloom = []; { let w = W >> 1, h = H >> 1; for (let i = 0; i < 6; i++) { T.bloom.push(tex(w, h)); w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); } }
    T.bloomUp = T.bloom.map((b) => tex(b.w, b.h));
    const F = {};
    F.lowA = fbo([T.lowA], T.lowD); F.lowB = fbo([T.lowB], T.lowD);
    F.fullA = fbo([T.fullA], T.fullD); F.fullB = fbo([T.fullB], T.fullD);
    F.hdr = fbo([T.hdr, T.mask], T.fullD);
    F.shadow = fbo([], T.shadow);
    F.refl = fbo([T.refl, T.reflM], T.reflD);
    F.rays = fbo([T.rays]); F.vol = fbo([T.vol]); F.vol2 = fbo([T.vol2]);
    F.bloom = T.bloom.map((b) => fbo([b])); F.bloomUp = T.bloomUp.map((b) => fbo([b]));
    R.T = T; R.F = F;
    return { triangles: S.idx.length / 3, low: LOW };
  }

  function camera(c) {
    const L = M4.look(c.pos, c.target, [0, 1, 0]);
    const proj = M4.persp(c.fov, W / H, 0.25, 6000);
    return { L, proj, VP: M4.mul(proj, L.m) };
  }
  function setMesh(pr, st, VP, extra = {}) {
    const u = pr.u;
    gl.useProgram(pr.p);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    if (u.uSun) gl.uniform3fv(u.uSun, SUN);
    if (u.uCam) gl.uniform3fv(u.uCam, st.cam.pos);
    if (u.uTime) gl.uniform1f(u.uTime, st.t);
    if (u.uLoop) gl.uniform1f(u.uLoop, st.loop);
    if (u.uFire0) { gl.uniform3fv(u.uFire0, S.fires[0]); gl.uniform3fv(u.uFire1, S.fires[1]); }
    if (u.uFireI) { const a = (2 * Math.PI * st.t) / st.loop; gl.uniform1f(u.uFireI, 1 + 0.12 * Math.sin(a * 11) + 0.08 * Math.sin(a * 17 + 1)); }
    if (u.uGrid) gl.uniform2f(u.uGrid, LOW[0], LOW[1]);
    if (u.uSnap) gl.uniform1f(u.uSnap, extra.snap ? 1 : 0);
    if (u.uMirror) gl.uniform1f(u.uMirror, extra.mirror ? 1 : 0);
  }
  // le tri des triangles du plus loin au plus près, par seaux (la « table d'ordre » des jeux PS1)
  function sortTris(viewM) {
    const nT = S.idx.length / 3, C = R.cent, B = 2048, key = new Uint16Array(nT), cnt = new Uint32Array(B + 1);
    for (let i = 0; i < nT; i++) {
      let k;
      if (S.group[i] === 0) k = 0;
      else { const z = -(viewM[2] * C[i * 3] + viewM[6] * C[i * 3 + 1] + viewM[10] * C[i * 3 + 2] + viewM[14]); k = B - Math.min(B - 1, Math.max(1, Math.floor(Math.sqrt(Math.max(z, 0)) * 40))); }
      key[i] = k; cnt[k + 1]++;
    }
    for (let k = 1; k <= B; k++) cnt[k] += cnt[k - 1];
    const ord = new Uint32Array(nT); for (let i = 0; i < nT; i++) ord[cnt[key[i]]++] = i;
    for (let j = 0; j < nT; j++) { const i = ord[j]; R.sorted[j * 3] = S.idx[i * 3]; R.sorted[j * 3 + 1] = S.idx[i * 3 + 1]; R.sorted[j * 3 + 2] = S.idx[i * 3 + 2]; }
  }

  // dessine un état PS1 (ou PS1 réparé) dans la cible A ou B ; renvoie { tex, size }
  function renderPS1(st, fl, slot) {
    const T = R.T, F = R.F, cam = camera(st.cam);
    const low = fl.lowres;
    const Fb = low ? (slot ? F.lowB : F.lowA) : (slot ? F.fullB : F.fullA);
    target(Fb);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    setMesh(P.ps1, st, cam.VP, { snap: fl.snap });
    gl.uniform1f(P.ps1.u.uAffine, fl.affine ? 1 : 0);
    gl.uniform1f(P.ps1.u.uLotex, fl.lotex ? 1 : 0);
    gl.uniform1f(P.ps1.u.uDither, fl.dither ? 1 : 0);
    bindArr(P.ps1, 'uLo', R.lo, 0); bindArr(P.ps1, 'uHi', R.hi, 1);
    gl.bindVertexArray(buf.mesh.vao);
    if (fl.nozb) {
      sortTris(cam.L.m);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.mesh.ib); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, R.sorted);
      gl.disable(gl.DEPTH_TEST);
    } else {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.mesh.ib); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, S.idx);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    }
    gl.drawElements(gl.TRIANGLES, buf.mesh.n, gl.UNSIGNED_INT, 0);
    gl.disable(gl.DEPTH_TEST);
    const t = low ? (slot ? T.lowB : T.lowA) : (slot ? T.fullB : T.fullA);
    return { tex: t, size: [t.w, t.h] };
  }

  // le rendu moderne complet, dans la cible A ou B (8 bits, après étalonnage)
  function renderModern(st, slot) {
    const T = R.T, F = R.F, cam = camera(st.cam);
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.bindVertexArray(buf.mesh.vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.mesh.ib); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, S.idx);
    // 1. la carte des ombres : la scène vue du soleil (sans le ciel ni la mer)
    const ctr = [0, 2, -8], Ls = M4.look([ctr[0] + SUN[0] * 80, ctr[1] + SUN[1] * 80, ctr[2] + SUN[2] * 80], ctr, [0, 1, 0]);
    const lightVP = M4.mul(M4.ortho(-16, 16, -12, 14, 20, 140), Ls.m);
    target(F.shadow); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    setMesh(P.shadow, st, lightVP);
    const nNoSky = S.sky.firstTri * 3;
    gl.drawElements(gl.TRIANGLES, nNoSky, gl.UNSIGNED_INT, 0);
    // 2. le reflet du sol : la scène redessinée à l'envers sous le marbre
    const mod = P.modern;
    target(F.refl); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    setMesh(mod, st, cam.VP, { mirror: true });
    gl.uniformMatrix4fv(mod.u.uLightVP, false, lightVP);
    gl.uniform2f(mod.u.uRes, T.refl.w, T.refl.h); gl.uniform1f(mod.u.uAmbK, (window.TUNE || {}).amb ?? 0.6); gl.uniform1f(mod.u.SKYK, (window.TUNE || {}).sky ?? 0.45);
    gl.activeTexture(gl.TEXTURE0 + 2); gl.bindTexture(gl.TEXTURE_2D, T.shadow.t); gl.uniform1i(mod.u.uShadow, 2);
    bindArr(mod, 'uHi', R.hi, 1);
    gl.activeTexture(gl.TEXTURE0 + 3); gl.bindTexture(gl.TEXTURE_2D, null); gl.uniform1i(mod.u.uRefl, 3);
    gl.drawElements(gl.TRIANGLES, buf.mesh.n, gl.UNSIGNED_INT, 0);
    gl.bindTexture(gl.TEXTURE_2D, T.refl.t); gl.generateMipmap(gl.TEXTURE_2D);
    // 3. la scène, lumière au pixel
    target(F.hdr); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    setMesh(mod, st, cam.VP, { mirror: false });
    gl.uniformMatrix4fv(mod.u.uLightVP, false, lightVP);
    gl.uniform2f(mod.u.uRes, W, H); gl.uniform1f(mod.u.uDbg, (window.TUNE || {}).dbg ?? 0); gl.uniform1f(mod.u.SKYK, (window.TUNE || {}).sky ?? 0.45); gl.uniform1f(mod.u.uAmbK, (window.TUNE || {}).amb ?? 0.6);
    gl.activeTexture(gl.TEXTURE0 + 2); gl.bindTexture(gl.TEXTURE_2D, T.shadow.t); gl.uniform1i(mod.u.uShadow, 2);
    bindArr(mod, 'uHi', R.hi, 1);
    gl.activeTexture(gl.TEXTURE0 + 3); gl.bindTexture(gl.TEXTURE_2D, T.refl.t); gl.uniform1i(mod.u.uRefl, 3);
    gl.drawElements(gl.TRIANGLES, buf.mesh.n, gl.UNSIGNED_INT, 0);
    // 3 bis. la poussière dans la lumière (ajoutée, derrière les objets)
    {
      const pd = P.dust; gl.useProgram(pd.p);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniformMatrix4fv(pd.u.uVP, false, cam.VP); gl.uniformMatrix4fv(pd.u.uLightVP, false, lightVP);
      gl.uniform1f(pd.u.uTime, st.t); gl.uniform1f(pd.u.uLoop, st.loop); gl.uniform1f(pd.u.uRS, RS);
      gl.activeTexture(gl.TEXTURE0 + 2); gl.bindTexture(gl.TEXTURE_2D, T.shadow.t); gl.uniform1i(pd.u.uShadow, 2);
      gl.bindVertexArray(buf.dust.vao); gl.drawArrays(gl.POINTS, 0, buf.dust.n);
      gl.disable(gl.BLEND); gl.depthMask(true); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.bindVertexArray(buf.mesh.vao);
    }
    gl.disable(gl.DEPTH_TEST);
    // 4. les rayons de lumière
    const sp = project(cam.VP, [st.cam.pos[0] + SUN[0] * 1000, st.cam.pos[1] + SUN[1] * 1000, st.cam.pos[2] + SUN[2] * 1000]);
    const sunUV = [sp[0], 1 - sp[1]];
    target(F.rays); gl.useProgram(P.rays.p);
    bind2(P.rays, 'uMask', T.mask, 0); bind2(P.rays, 'uHdr', T.hdr, 1);
    gl.uniform2f(P.rays.u.uSunUV, sunUV[0], sunUV[1]); gl.uniform1f(P.rays.u.uAsp, W / H); quad();
    // 4 bis. la lumière dans l'air (volumétrique), puis un léger flou
    {
      const c = st.cam, L = M4.look(c.pos, c.target, [0, 1, 0]), ty = Math.tan(c.fov / 2), tx = ty * W / H;
      target(F.vol); const pv = P.vol; gl.useProgram(pv.p);
      bind2(pv, 'uMask', T.mask, 0);
      gl.activeTexture(gl.TEXTURE0 + 1); gl.bindTexture(gl.TEXTURE_2D, T.shadow.t); gl.uniform1i(pv.u.uShadow, 1);
      gl.uniformMatrix4fv(pv.u.uLightVP, false, lightVP);
      gl.uniform3fv(pv.u.uCam, c.pos); gl.uniform3fv(pv.u.uCF, L.f); gl.uniform3fv(pv.u.uCR, L.s); gl.uniform3fv(pv.u.uCU, L.u); gl.uniform3fv(pv.u.uSun, SUN);
      gl.uniform2f(pv.u.uTan, tx, ty); gl.uniform1f(pv.u.uTime, st.t); quad();
      target(F.vol2); gl.useProgram(P.down.p); bind2(P.down, 'uT', T.vol, 0); gl.uniform2f(P.down.u.uPx, 1 / T.vol.w, 1 / T.vol.h); gl.uniform1f(P.down.u.uThr, 0); quad();
    }
    // 5. le halo
    let src = T.hdr;
    T.bloom.forEach((b, i) => { target(F.bloom[i]); gl.useProgram(P.down.p); bind2(P.down, 'uT', src, 0); gl.uniform2f(P.down.u.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(P.down.u.uThr, i === 0 ? 1.4 : 0); quad(); src = b; });
    let low = T.bloom[T.bloom.length - 1];
    for (let i = T.bloom.length - 2; i >= 0; i--) { target(F.bloomUp[i]); gl.useProgram(P.up.p); bind2(P.up, 'uT', T.bloom[i], 0); bind2(P.up, 'uLow', low, 1); gl.uniform2f(P.up.u.uPx, 1 / low.w, 1 / low.h); quad(); low = T.bloomUp[i]; }
    // 6. l'image finale
    const Fo = slot ? F.fullB : F.fullA;
    target(Fo); gl.useProgram(P.final.p);
    bind2(P.final, 'uHdr', T.hdr, 0); bind2(P.final, 'uBloom', T.bloomUp[0], 1); bind2(P.final, 'uRays', T.rays, 2); bind2(P.final, 'uVol', T.vol2, 3);
    gl.uniform1f(P.final.u.uTime, st.t); const K = Object.assign({ bloom: 0.03, rays: 0.0, expo: 1.0, vol: 28, curve: 0.7 }, window.TUNE || {}); gl.uniform1f(P.final.u.uBloomK, K.bloom); gl.uniform1f(P.final.u.uRaysK, K.rays); gl.uniform1f(P.final.u.uExpo, K.expo); gl.uniform1f(P.final.u.uVolK, K.vol); gl.uniform1f(P.final.u.uCurve, K.curve ?? 0.35); gl.uniform1f(P.final.u.uGrain, st.grain ?? 0.02);
    gl.uniform2f(P.final.u.uSunUV, sunUV[0], sunUV[1]); gl.uniform2f(P.final.u.uRes, W, H);
    quad();
    const t = slot ? T.fullB : T.fullA;
    return { tex: t, size: [t.w, t.h], sunUV };
  }
  function project(VP, p) { const x = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12], y = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13], w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [(x / w * 0.5 + 0.5), 1 - (y / w * 0.5 + 0.5), w]; }

  // un état = { snap, affine, nozb, dither, lowres, lotex, modern }
  function renderState(st, fl, slot) { return fl.modern ? renderModern(st, slot) : renderPS1(st, fl, slot); }
  // st = { t, loop, cam, A: état, B: état, wipe (0..1), mode (0 balayage, 1 cercle depuis le soleil), glow }
  function render(st) {
    const a = renderState(st, st.A, 0);
    const b = st.B && st.wipe > 0 ? renderState(st, st.B, 1) : a;
    const cam = camera(st.cam);
    const sp = project(cam.VP, [st.cam.pos[0] + SUN[0] * 1000, st.cam.pos[1] + SUN[1] * 1000, st.cam.pos[2] + SUN[2] * 1000]);
    target(null, gl.canvas.width, gl.canvas.height);
    const pr = P.comp; gl.useProgram(pr.p);
    bind2(pr, 'uA', a.tex, 0); bind2(pr, 'uB', b.tex, 1);
    gl.uniform2f(pr.u.uSzA, a.size[0], a.size[1]); gl.uniform2f(pr.u.uSzB, b.size[0], b.size[1]);
    gl.uniform2f(pr.u.uRes, gl.canvas.width, gl.canvas.height);
    gl.uniform1f(pr.u.uWipe, st.B ? st.wipe : 0); gl.uniform1f(pr.u.uMode, st.mode ?? 0); gl.uniform1f(pr.u.uGlow, st.B ? (st.glow ?? 0) : 0);
    gl.uniform2f(pr.u.uSunUV, Math.min(1.1, Math.max(-0.12, sp[0])), Math.min(0.85, Math.max(0.15, 1 - sp[1])));
    quad();
    return { sunUV: [sp[0], sp[1]] };
  }
  // pour les schémas : projette des points du monde à l'écran (0..1), avec ou sans l'arrondi PS1
  function screen(camSt, pts) {
    const cam = camera(camSt);
    return pts.map((p) => project(cam.VP, p));
  }
  function sync() { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  window.ENGINE = { init, render, screen, sync, SUN, LOW };
})();
