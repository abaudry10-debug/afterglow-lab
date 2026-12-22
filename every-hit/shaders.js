// Les matières et la lumière des versions 6 à 20 : un seul programme, chaque version ajoute une étape (`uV >= n`).
//   6 volumes sans lumière · 7 lumière et ombres · 8 corps sculpté · 9 écailles · 10 cornes et crocs · 11 ailes · 12 roche, dalles, pics
//   13 éclipse (HDR, nuages cuits) · 14 lave · 15 cœur en fusion, yeux · 16 feu · 17 fumée, braises, brume, halo · 18 ruines · 19 orage · 20 forme finale
(function () {
  const S = window.WORLD;
  const COMMON = `precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler2D;
uniform int uV; uniform vec3 uSun, uCam; uniform float uTime, uDark, uFlash; uniform sampler2D uClouds; uniform vec4 uFire, uChest; uniform float uRot;
const float PI = 3.14159265, LY = ${S.LY.toFixed(1)};
float h11(float n){ return fract(sin(n) * 43758.5453); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y), mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm2(vec2 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
float fbm3(vec3 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++){ s += a*n3(p); p = p*2.03 + 5.1; a *= .5; } return s; }
const vec3 KEY = vec3(2.5, 1.62, 1.18), LAVA = vec3(3.4, 0.80, 0.13);
float lights(){ return 1. - uDark; }
// le ciel (sans nuages) : crépuscule violet, puis éclipse au-dessus d'un horizon en feu
vec3 skyBase(vec3 d){
  float h = max(d.y, 0.0);
  if (uV < 12) return mix(vec3(0.86,0.42,0.42), vec3(0.16,0.12,0.38), smoothstep(-0.02, 0.55, d.y));
  if (uV < 13) return mix(vec3(0.66,0.34,0.42), vec3(0.08,0.10,0.32), pow(smoothstep(0.0, 0.7, h), 0.6));
  float az = clamp(dot(normalize(d.xz + 1e-5), normalize(uSun.xz)) * 0.5 + 0.5, 0., 1.), mu = max(dot(d, uSun), 0.);
  vec3 zen = vec3(0.012,0.050,0.105), mid = mix(vec3(0.030,0.075,0.14), vec3(0.085,0.090,0.17), az), hor = mix(vec3(0.20,0.075,0.10), vec3(0.95,0.27,0.085), pow(az, 2.));
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.24, h)); c = mix(c, zen, smoothstep(0.18, 0.75, h));
  c += vec3(0.95,0.50,0.36) * pow(mu, 14.) * 0.10;
  return c * mix(1., 0.03, uDark) + uFlash * vec3(0.16,0.25,0.46) * (0.4 + 0.6 * h);
}
vec4 cloudsAt(vec3 d){ return textureLod(uClouds, vec2(atan(d.z, d.x) / (2.*PI) + 0.5 + uRot + uTime * 0.0006, sqrt(clamp(d.y, 0., 1.) / 0.94)), 0.); }
const float ER = 0.088;
vec3 eclipse(vec3 d, out float disc){ // le disque noir, la couronne, ses filaments, le diamant
  float mu = dot(d, uSun); disc = 0.; if (mu < 0.80) return vec3(0.);
  float a = acos(min(mu, 1.)); vec3 r = normalize(cross(uSun, vec3(0,1,0))), u = cross(r, uSun); float th = atan(dot(d, u), dot(d, r)), e = a - ER;
  disc = smoothstep(0.0014, -0.0014, e); float st = 0.45 + 1.1 * pow(n2(vec2(cos(th), sin(th)) * 4.5 + 7. + e * 3.), 2.) + 0.5 * n2(vec2(th * 14., e * 9. - uTime * 0.12));
  vec3 c = vec3(1.0,0.80,0.66) * (9. * exp(-max(e,0.) / 0.0042) + 1.25 * exp(-max(e,0.) / 0.020) * st + 0.17 * exp(-max(e,0.) / 0.075) * st);
  c += vec3(4.,1.0,0.5) * exp(-max(e,0.) / 0.006) * smoothstep(0.55, 0.9, n2(vec2(th * 6., 3.))); float dt = length(vec2(th - 2.25, e / ER * 1.0)); c += vec3(24.,20.,17.) * exp(-dt * dt * 90.);
  return c * (1. - disc);
}
vec3 sky(vec3 d){
  vec3 c = skyBase(d);
  if (uV >= 13) { float k; vec3 e = eclipse(d, k); c = mix(c, vec3(0.006,0.008,0.016), k) + e * (1. - uDark); }
  else if (uV >= 12) { float w = smoothstep(0.50, 0.75, fbm2(d.xz / (max(d.y,0.) + 0.25) * 2.2 + 4., 4)) * smoothstep(0.03, 0.2, d.y); c = mix(c, vec3(0.55,0.36,0.50), w * 0.7); }
  if (uV >= 13 && d.y > 0.) { vec4 k = cloudsAt(d); c = c * k.a + k.rgb * mix(1., 0.02, uDark) + (1. - k.a) * uFlash * vec3(0.32,0.45,0.80) * (0.25 + 1.6 * fbm2(d.xz / (d.y + 0.2) * 2. + 9., 3)); }
  return c;
}
// l'air : la distance s'enfonce dans la couleur de l'horizon ; près du lac, une brume rougeoyante
vec3 air(vec3 col, vec3 p){
  if (uV < 12) return mix(col, vec3(0.62,0.34,0.44), uV < 7 ? 0. : 0.55 * (1. - exp(-length(p - uCam) / 260.)));
  vec3 v = p - uCam; float L = length(v); vec3 d = v / L; vec3 hz = min(skyBase(normalize(vec3(d.x, 0.06, d.z))), vec3(1.0,0.42,0.22)); if (uV >= 13) hz = mix(vec3(0.030,0.066,0.105), vec3(0.15,0.066,0.064), pow(clamp(dot(normalize(d.xz), normalize(uSun.xz)) * 0.5 + 0.5, 0., 1.), 3.)) * mix(1., 0.03, uDark) + uFlash * vec3(0.05,0.08,0.15);
  if (uV < 13) return mix(col, vec3(0.30,0.20,0.36), 1. - exp(-L / 420.));
  col = mix(col, hz, 1. - exp(-max(L - 20., 0.) / 330.));
  if (uV >= 14) { float H = uV >= 17 ? 5.5 : 4.0, a = uCam.y - LY, b = p.y - LY, dy = b - a, den = (uV >= 17 ? 0.0085 : 0.0045) * (0.5 + 1.0 * n3(vec3(p.x * 0.05 - uTime * 0.25, p.y * 0.08, p.z * 0.05))); float od = den * max(L - 6., 0.) * (abs(dy) < 0.01 ? exp(-a / H) : H * (exp(-a / H) - exp(-b / H)) / dy);
    col = mix(col, vec3(0.40,0.095,0.035) * mix(1., 0.03, uDark) + uFlash * vec3(0.12,0.16,0.28), (1. - exp(-max(od, 0.))) * 0.85); }
  return col;
}
// la lave : des plaques de croûte noire qui dérivent, le feu dans les fissures
vec3 lavaCol(vec2 p, float L){
  float t = uTime * 0.16; vec2 q = p * 0.16 + 0.7 * vec2(fbm2(p * 0.07 + t * 0.5, 3), fbm2(p * 0.07 + 7. - t * 0.4, 3)); vec2 i = floor(q), f = fract(q); float d1 = 9., d2 = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y); vec2 o = vec2(h21(i + g), h21(i + g + 31.7)); o = 0.5 + 0.42 * sin(uTime * 0.25 + 6.283 * o); float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  float e = d2 - d1, n = fbm2(p * 0.9 + t, 4); float hot = smoothstep(0.34, 0.02, e + (n - 0.5) * 0.35); hot = max(hot, smoothstep(0.58, 0.72, fbm2(p * 0.05 - t * 0.3, 3)) * 0.8); hot = mix(hot, 0.55, smoothstep(40., 260., L));
  return vec3(0.030,0.012,0.012) * (0.5 + n) + vec3(5.0,1.05,0.13) * hot * (0.55 + 0.7 * n) + vec3(4.5,2.6,0.8) * pow(hot, 5.) * 0.8;
}
`;
  const VS = COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aM; layout(location=4) in vec3 aB;
uniform mat4 uVP, uModel, uB[20]; uniform float uSkin, uBreath; out vec3 vW, vN, vC, vO; out vec2 vM; out vec2 vE;
void main(){
  vec3 p = aP, n = aN; vO = aP;
  if (uSkin > 0.5) { float b = aB.x; int i = int(floor(b + 1e-3)); float f = clamp(b - float(i), 0., 1.); f = f*f*(3.-2.*f); if (b < 0.5) { float g = exp(-dot(p - vec3(0.8,3.6,0.), p - vec3(0.8,3.6,0.)) / 3.5); p += n * g * uBreath; } mat4 A = uB[i], B = uB[min(i + 1, 19)]; if (i == 8 || i == 7 || i == 9) B = A; p = mix((A * vec4(p, 1.)).xyz, (B * vec4(p, 1.)).xyz, f); n = mix(mat3(A) * n, mat3(B) * n, f); }
  p = (uModel * vec4(p, 1.)).xyz; n = mat3(uModel) * n; vW = p; vN = n; vC = aC; vM = aM; vE = aB.yz; gl_Position = uVP * vec4(p, 1.);
}`;
  const FS = COMMON + `
in vec3 vW, vN, vC, vO; in vec2 vM, vE; layout(location=0) out vec4 o;
uniform sampler2DShadow uShadow; uniform mat4 uLVP; uniform float uToon, uGlow, uEye, uCrack, uTexel; uniform vec3 uHero;
float shadowAt(vec3 p, vec3 n){
  if (uV < 7 || uToon > 0.5) return 1.;
  vec4 l = uLVP * vec4(p + n * 0.09, 1.); vec3 s = l.xyz * 0.5 + 0.5; if (any(lessThan(s.xy, vec2(0.005))) || any(greaterThan(s.xy, vec2(0.995))) || s.z > 1.) return 1.;
  float r = 0., g = h21(gl_FragCoord.xy) * 6.283; mat2 R = mat2(cos(g), sin(g), -sin(g), cos(g)); for (int i = 0; i < 8; i++){ float f = float(i) + 0.5; r += texture(uShadow, vec3(s.xy + R * vec2(cos(f*2.4), sin(f*2.4)) * sqrt(f/8.) * 0.0017, s.z - 0.0012)); }
  float e = max(abs(s.x - 0.5), abs(s.y - 0.5)); return mix(r / 8., 1., smoothstep(0.42, 0.495, e));
}
vec3 bumpN(vec3 N, float h, float k){ vec3 dx = dFdx(vW), dy = dFdy(vW); vec3 r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * N - k * g); }
// les écailles : des cellules en 3D, bombées, qui se chevauchent dans le sens du corps. x : relief, y : sillon, z : hasard
vec3 scales(vec3 p, vec3 f, float k){ p *= k; vec3 i = floor(p - 0.5); float d1 = 9., d2 = 9.; vec3 c = vec3(0.), id = vec3(0.); for (int j = 0; j < 8; j++){ vec3 g = i + vec3(j & 1, (j >> 1) & 1, j >> 2); vec3 q = g + 0.5 + 0.62 * (h33(g) - 0.5); float d = length((p - q) + f * dot(p - q, f) * -0.25); if (d < d1) { d2 = d1; d1 = d; c = q; id = g; } else if (d < d2) d2 = d; }
  float e = d2 - d1; return vec3(smoothstep(0., 0.42, e) * 0.62 + 0.42 * dot(p - c, f), smoothstep(0.16, 0.0, e), h31(id + 3.)); }
void main(){
  int m = int(vM.x + 0.5); float ao = vM.y; vec3 W = vW, V = normalize(uCam - vW), d = -V, N = normalize(vN), G = N, alb = vC, emi = vec3(0.); float dist = length(uCam - vW), gloss = 0., rough = 40., trans = 0., S = 1.; bool drag = m >= 20;
  if (drag && dot(N, V) < 0. && m == 25) { N = -N; G = N; }
  // la pierre
  if (m == 1 || m == 16) { float s = fbm3(W * vec3(0.5, 1.6, 0.5), 4), t = fbm3(W * vec3(2.6) + 9., 4), cr = smoothstep(0.09, 0., abs(fbm3(W * vec3(0.8, 0.35, 0.8) + 3., 3) - 0.46)); vec3 a = m == 16 ? mix(vec3(0.085,0.080,0.095), vec3(0.30,0.27,0.27), t * 1.2) : mix(vec3(0.045,0.042,0.055), vec3(0.20,0.17,0.18), s * 1.2 - 0.1); alb = a * (0.55 + 0.8 * t) * (1. - 0.55 * cr); if (m == 16) { float j = smoothstep(0.045, 0., abs(fract(W.y * 0.62) - 0.5) * 1.6); alb *= 1. - 0.6 * j; t -= j * 0.25; } N = bumpN(N, s * 0.30 + t * 0.14 - cr * 0.09, 1.); gloss = 0.25; if (uV >= 14) emi = LAVA * 0.16 * exp(-max(W.y - LY, 0.) / 1.6); }
  else if (m == 2) { // les dalles : de grands pavés fendus, la lave dessous
    vec2 p = W.xz * vec2(0.42, 0.50) + 0.10 * vec2(n2(W.xz * 0.9), n2(W.zx * 0.9 + 5.)); vec2 q = p; q.x += 0.5 * mod(floor(p.y), 2.); vec2 id = floor(q), f = abs(fract(q) - 0.5); float ed = 0.5 - max(f.x, f.y); float t = fbm2(W.xz * 1.7, 5), g = fbm2(W.xz * 7., 3); float j = smoothstep(0.035 + 0.03 * t, 0.0, ed); float cr = smoothstep(0.020, 0.0, abs(fbm2(W.xz * 0.36 + 2., 5) - 0.5)) * smoothstep(0.42, 0.60, n2(W.xz * 0.16 + 9.));
    alb = mix(vec3(0.060,0.056,0.072), vec3(0.23,0.205,0.215), t) * (0.72 + 0.5 * h21(id)) * (0.65 + 0.6 * g) * (1. - 0.75 * j); N = bumpN(N, g * 0.05 + t * 0.10 - j * 0.09 - cr * 0.14, dist < 70. ? 1. : 0.3); gloss = 0.22 * smoothstep(0.75, 0.25, g); rough = 30.; alb *= 1. - 0.8 * cr; if (uV >= 14) emi = LAVA * cr * smoothstep(0.1, 0.9, cr) * 0.7 * (0.7 + 0.5 * sin(uTime * 1.3 + W.x * 0.4)) * 1.15; }
  else if (m == 3) { float t = fbm3(W * vec3(0.10, 0.05, 0.10), 5), s = fbm3(W * 0.03, 3); alb = (uV >= 13 ? vec3(0.55) : vec3(0.62,0.58,0.92)) * mix(vec3(0.050,0.048,0.065), vec3(0.21,0.18,0.20), t * 0.9 + 0.35 * (N.y - 0.5)); N = bumpN(N, t * 5.5, smoothstep(900., 120., dist)); if (uV >= 14) { float ch = smoothstep(0.028, 0.0, abs(fbm3(vec3(W.x * 0.021, W.y * 0.010, W.z * 0.021) + 2., 4) - 0.47)) * smoothstep(120., 5., W.y); emi = LAVA * mix(1., 0.04, uDark) * (ch * 0.55 + 0.16 * exp(-max(W.y - LY, 0.) / 14.)); } }
  else if (m == 6) { gloss = uV >= 12 ? 0.45 : 0.; }
  else if (m == 7) { o = vec4(uV >= 13 ? vec3(0.35, 2.4, 3.0) * 1.7 : vC, dist); if (uV >= 7 && uV < 13) o.rgb *= 1.1; return; }
  else if (m == 13) { float u = vC.x, y = vC.y, k = vC.z, s = n2(vec2(u * 5. + floor(vM.y * 0.) + 3., y * 0.22 - uTime * 0.5)) * 0.6 + n2(vec2(u * 11., y * 0.45 - uTime * 0.9)) * 0.4; float a = smoothstep(1., 0.5, abs(u) + 0.45 * (s - 0.4)); if (a < 0.4) discard; o = vec4(air(mix(vec3(1.8,0.25,0.05), vec3(8.,3.4,0.9), s * s * 1.7) * mix(0.55, 0.02, uDark), vW), dist); return; }
  // le dragon
  else if (m == 27) { alb = vC; if (vM.y < 0.5) emi = vC * (uV >= 7 ? 1.2 : 0.); ao = 1.; }
  else if (m == 20 || m == 26) {
    vec3 F = normalize(vC); float belly = smoothstep(0.42, 0.66, vE.x), k = m == 26 ? 7.2 : 2.9; vec3 back = mix(vec3(0.23,0.018,0.030), vec3(0.075,0.010,0.024), smoothstep(0.1, -0.8, vE.x)), bel = vec3(0.46,0.21,0.105); if (uV >= 13) { back *= 0.95; bel *= 0.72; }
    if (uToon > 0.5) { alb = mix(vec3(0.80,0.10,0.16), vec3(0.98,0.62,0.30), smoothstep(0.35, 0.5, vE.x)); }
    else if (uV < 9) { alb = mix(vec3(0.36,0.030,0.045), bel, belly) ; gloss = 0.15; }
    else {
      vec3 s = scales(vO, F, k), s2 = scales(vO + 9., F, k * 2.3); float big = m == 26 ? 0.6 : 1.; float relief = s.x * 0.16 * big + s2.x * 0.028; vec3 sc = back * (0.62 + 0.75 * s.z) * (0.75 + 0.5 * s2.z); sc = mix(sc, sc * vec3(1.9,1.35,1.1) + 0.012, smoothstep(0.45, 1.0, s.x)); float gr = s.y;
      float by = fract(vE.y * 2.3), pl = smoothstep(0.0, 0.16, by) * smoothstep(1.0, 0.72, by); vec3 pc = bel * (0.55 + 0.55 * pl) * (0.8 + 0.4 * fbm3(vO * 5., 3)); relief = mix(relief, pl * 0.13 + by * 0.06, belly); gr = mix(gr, 1. - pl, belly); alb = mix(sc, pc, belly) * (1. - 0.72 * gr); N = bumpN(N, relief / (m == 26 ? 1.0 : 0.72) * uTexel, 1.); gloss = 0.75 * (1. - gr); rough = 34.; ao *= 1. - 0.4 * gr;
      if (uV >= 15) { vec3 q = vO - vec3(1.6,3.7,0.); float heart = exp(-dot(q, q) / 2.2) + 0.75 * smoothstep(0.25, 0.8, vE.x) * smoothstep(9.8, 4., vO.y) * smoothstep(1.2, 2.2, vO.y) * step(0.3, vO.x); float puls = 0.72 + 0.28 * sin(uTime * 6.283); float cracks = smoothstep(0.035, 0.0, abs(fbm3(vO * 0.85 + 4., 4) - 0.48)) * uCrack; emi = LAVA * (heart * (0.035 + 1.0 * gr * gr) * puls * uGlow + 1.3 * cracks * (0.25 + 0.75 * smoothstep(-0.5, 0.6, vE.x)) + uCrack * gr * gr * 0.035); }
    } }
  else if (m == 21) { alb = vec3(0.30,0.035,0.045) * (0.7 + 0.5 * n3(vO * 8.)); gloss = 0.8; rough = 60.; if (uV >= 15) emi = LAVA * uGlow * 1.1 * smoothstep(1.4, -0.5, length(vO - vec3(3.2, 9.4, 0.)) - 0.6); if (uToon > 0.5) alb = vec3(0.35,0.03,0.12); }
  else if (m == 22) { float r = 0.5 + 0.5 * sin(vC.x * 60. + 3. * n3(vO * 5.)); alb = mix(vec3(0.022,0.018,0.024), vec3(0.20,0.155,0.13), smoothstep(0.25, 1., vC.x)) * (0.75 + 0.4 * r); N = bumpN(N, r * 0.02 + fbm3(vO * 9., 2) * 0.02, uTexel); gloss = 0.7; rough = 50.; if (uV >= 15) emi = LAVA * 0.10 * uCrack * smoothstep(0.35, 0., vC.x); }
  else if (m == 23) { alb = mix(vec3(0.50,0.36,0.20), vec3(0.86,0.80,0.68), smoothstep(0., 0.45, vC.x)); gloss = 0.8; rough = 70.; }
  else if (m == 24) { vec3 q = vC; float a = atan(q.z, q.x), slit = smoothstep(0.055, 0.02, abs(q.x - 0.10 + 0.10 * q.y) * (1.0 + 1.6 * q.y * q.y)) * step(0., q.z); float r = length(q.xy - vec2(0.10,0.)); vec3 iris = mix(vec3(1.0,0.80,0.12), vec3(0.95,0.22,0.02), smoothstep(0.1, 0.75, r)) * (0.7 + 0.5 * n2(vec2(atan(q.y, q.x - 0.1) * 9., r * 3.))); alb = mix(iris, vec3(0.01), slit); if (uToon > 0.5) { o = vec4(1.0,0.86,0.15,1.); return; } if (uV >= 15) { o = vec4(mix(iris * 6.5, vec3(0.02), slit) * uEye, dist); return; } emi = alb * 0.5 * (1. - slit); gloss = 1.; rough = 200.; }
  else if (m == 25) { // la membrane : veines, bords déchirés, lumière qui la traverse
    float a = vC.x, t = vC.y, id = vC.z; float n = fbm2(vec2(a * 5. + id * 7., t * 7.), 4); if (t > 0.80 + 0.30 * n - 0.10 * step(0.93, h11(floor(a * 14.) + id * 13.))) { if (t > 0.93 - 0.28 * smoothstep(0.55, 0.75, n2(vec2(a * 16. + id * 5., id)))) discard; } float ho = n2(vec2(a * 9. + id * 3.7, t * 8. + id)); if (ho > 0.905 && t > 0.35) discard;
    float v = smoothstep(0.045, 0., abs(fract(a * 3. + 0.35 * sin(t * 5. + id) * t + 0.2 * n) - 0.5) * (0.35 + t)) * 0.8 + smoothstep(0.03, 0., abs(fbm2(vec2(a * 6. + id, t * 9.), 3) - 0.48)) * 0.5; alb = mix(vec3(0.17,0.020,0.030), vec3(0.060,0.010,0.022), clamp(v + 0.3 * n, 0., 1.)); N = bumpN(N, v * 0.05 + n * 0.12, uTexel); trans = (uV >= 13 ? 0.62 : 0.8) * (1. - 0.75 * v) * (0.35 + 1.0 * n) * mix(1.25, 0.55, t); gloss = 0.35; rough = 20.; ao = 0.65 + 0.35 * smoothstep(0., 0.25, t); }
  if (uToon > 0.5) { float l = dot(normalize(vN), normalize(vec3(-0.45,0.75,0.5))) * 0.5 + 0.5; l = l > 0.72 ? 1.12 : l > 0.42 ? 0.82 : 0.52; o = vec4(min(floor(alb * l * 12. + 0.5) / 12., 1.), 1.); return; }
  if (uV < 7) { alb *= mix(vec3(0.72), vec3(1.), step(0.3, N.y)); if (abs(N.x) > 0.6) alb *= 0.84; o = vec4(alb, dist); return; }
  float sh = shadowAt(W, G), nl = dot(N, uSun); vec3 c, H = normalize(uSun + V);
  if (uV < 13) { // le crépuscule de carte postale
    float w = clamp(nl * 0.85 + 0.15, 0., 1.); c = alb * (vec3(1.85,1.45,1.15) * w * sh + mix(vec3(0.24,0.12,0.15), vec3(0.30,0.28,0.52), 0.5 + 0.5 * N.y) * ao * 1.25);
    c += vec3(1.3,1.0,0.8) * pow(max(dot(N, H), 0.), rough) * gloss * 0.35 * sh + alb * trans * vec3(1.2,0.5,0.4) * max(-nl, 0.) * sh;
  } else {
    float on = lights(), mu = max(dot(N, V), 0.), fr = pow(1. - mu, 5.);
    vec3 back = KEY * on, fill = vec3(0.62,0.74,1.12) * 1.30 * on, fdir = normalize(vec3(-0.62, 0.62, 0.48)), hF = normalize(fdir + V);
    vec3 amb = mix(uV >= 14 ? vec3(0.52,0.125,0.035) * (0.35 + 1.1 * exp(-max(W.y, 0.) / 16.)) : vec3(0.22,0.13,0.14), vec3(0.15,0.21,0.36), smoothstep(-0.55, 0.55, N.y)) * mix(1., 0.015, uDark);
    float fl = max(dot(N, fdir), 0.); c = alb * (back * max(nl, 0.) * sh + fill * fl * 0.80 * (0.35 + 0.65 * ao) + amb * ao);
    c += alb * trans * (KEY * 1.15 * on * max(-nl, 0.12) * vec3(1.35,0.42,0.22) + LAVA * 0.10 * on);
    if (gloss > 0.) { vec3 R = reflect(d, N); c += (0.045 + 0.55 * fr) * skyBase(normalize(vec3(R.x, abs(R.y) + 0.05, R.z))) * gloss * ao * 0.9; c += gloss * ao * (KEY * on * pow(max(dot(N, H), 0.), rough) * sh * 0.75 + fill * pow(max(dot(N, hF), 0.), rough * 0.8) * 0.42); if (uV >= 14 && R.y < 0. && drag) c += LAVA * gloss * ao * (0.05 + 0.45 * fr) * on * exp(-max(W.y, 0.) / 14.); }
    if (drag) { float rim = pow(1. - mu, 3.) * smoothstep(-0.35, 0.5, dot(G, uSun)); c += KEY * on * rim * 0.42 * vec3(1.,0.85,0.8); }
    if (m == 6) { c *= 1.35; c += alb * vec3(0.55,0.60,0.85) * mu * on + KEY * 0.20 * pow(1. - mu, 2.5) * (0.15 + 0.85 * on); }
    // le feu et le cœur éclairent ; l'éclair aplatit tout en bleu
    for (int i = 0; i < 2; i++) { vec4 q = i == 0 ? uFire : uChest; if (q.w <= 0.) continue; vec3 l = q.xyz - W; float r2 = dot(l, l); l /= sqrt(r2); float w = drag && i == 1 ? 0.03 : 0.30; c += alb * LAVA * q.w * w * (max(dot(N, l), 0.) * 0.9 + 0.1) / (r2 + 2.) + LAVA * gloss * q.w * w * 0.25 * pow(max(dot(N, normalize(l + V)), 0.), rough) / (r2 + 2.); }
    c += (alb * (max(dot(N, normalize(vec3(-0.5,0.75,-0.42))), 0.) * 3.2 + 0.35) + gloss * 0.8 * pow(max(dot(N, normalize(normalize(vec3(-0.5,0.75,-0.42)) + V)), 0.), rough)) * vec3(0.72,0.86,1.25) * uFlash * ao;
  }
  if (m == 2 || m == 1 || m == 16) emi *= mix(1., 0.04, uDark); c += emi; if (uV < 13) c = min(c, vec3(1.2)); o = vec4(air(c, vW), dist);
}`;
  const FS_LAVA = COMMON + `in vec3 vW, vN, vC, vO; in vec2 vM, vE; layout(location=0) out vec4 o;
void main(){ float L = length(vW - uCam); if (uV < 14) { vec2 p = vW.xz; vec3 c = mix(vec3(0.09,0.07,0.12), skyBase(normalize(reflect(normalize(vW - uCam), vec3(0.04 * (n2(p * 0.3 + uTime * 0.2) - 0.5), 1., 0.04)))), 0.45); o = vec4(air(c, vW), L); return; } o = vec4(air(lavaCol(vW.xz, L) * mix(0.75, 0.02, uDark), vW), L); }`;
  const VQ = `layout(location=0) in vec2 aP; out vec2 vUV; void main(){ vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0., 1.); }`;
  const FS_SKY = COMMON + `in vec2 vUV; out vec4 o; uniform vec3 uCF, uCR, uCU; uniform vec2 uTan; void main(){ vec3 d = normalize(uCF + (vUV.x*2.-1.)*uTan.x*uCR + (vUV.y*2.-1.)*uTan.y*uCU); o = vec4(sky(d), 9000.); }`;
  // les nuages d'orage, cuits une fois : frangés par la couronne, rougis par en dessous
  const FS_CLOUD = COMMON + `in vec2 vUV; out vec4 o; const float B = 0.95, T = 2.9;
float dens(vec3 p, int oc){ float h = (p.y - B) / (T - B); if (h < 0. || h > 1.) return 0.; float cov = fbm2(p.xz * 0.20 + vec2(3.7, 1.3), 3), g = smoothstep(0.955, 0.992, dot(normalize(p), uSun)); float th = 0.405 + 0.36 * h * h - (cov - 0.47) * 1.2 + 0.42 * g; float n = fbm3(p * vec3(1.15, 1.35, 1.15) + 2., oc); return smoothstep(0., 0.14, n - th) * smoothstep(0., 0.10, h); }
void main(){
  float az = (vUV.x - 0.5) * 2. * PI, y = vUV.y * vUV.y * 0.94; vec3 d = vec3(cos(az) * sqrt(1. - y*y), y, sin(az) * sqrt(1. - y*y)); float yy = max(d.y, 0.012), t0 = B / (yy + 0.03), t1 = min(T / (yy + 0.03), t0 + 8.); vec3 dd = vec3(d.x, yy + 0.03, d.z), acc = vec3(0.); float Tr = 1.; const int N = 72; float st = (t1 - t0) / float(N), j = h21(gl_FragCoord.xy), mu = max(dot(d, uSun), 0.);
  float ph = 0.22 + 0.8 * pow(mu, 7.) + 0.35 * pow(mu, 50.);
  if (t0 < 50.) for (int i = 0; i < N; i++){ if (Tr < 0.02) break; vec3 p = dd * (t0 + (float(i) + j) * st); float q = dens(p, 6); if (q > 0.002) { float od = 0.; for (int k = 1; k <= 5; k++) od += dens(p + uSun * 0.13 * float(k) * float(k) * 0.5, 3) * 0.13 * float(k); float l = exp(-od * 5.) + 0.18 * exp(-od * 1.1), h = (p.y - B) / (T - B);
      vec3 c = vec3(0.60,0.36,0.33) * l * ph + mix(vec3(0.40,0.095,0.050) * (0.35 + 0.9 * exp(-t0 / 9.)), vec3(0.045,0.075,0.135), smoothstep(0.0, 0.42, h)); float a = 1. - exp(-q * st * 13.); acc += Tr * a * c; Tr *= 1. - a; } }
  vec3 hz = skyBase(normalize(vec3(d.x, max(d.y, 0.03), d.z))); float f = exp(-t0 / 26.); acc = mix(hz * (1. - Tr), acc, f); o = vec4(acc, Tr);
}`;
  // les particules : fumée (1, opaque) et feu, étincelles, éclairs (0, 2 : lumière pure)
  const VS_SP = COMMON + `layout(location=0) in vec2 aP; layout(location=1) in vec4 iP; layout(location=2) in vec4 iA; uniform mat4 uVP; uniform vec3 uCR, uCU; out vec2 vQ; out vec4 vA; out float vY, vL;
void main(){ float c = cos(iA.w), s = sin(iA.w); vec2 q = mat2(c, s, -s, c) * aP; vec3 p = iP.xyz + (uCR * q.x + uCU * q.y) * iP.w; vQ = aP; vA = iA; vY = p.y / iP.w; vL = length(p - uCam); gl_Position = uVP * vec4(p, 1.); }`;
  const FS_SP = COMMON + `in vec2 vQ; in vec4 vA; in float vY, vL; out vec4 o;
void main(){ float r = length(vQ), life = vA.y, sd = vA.z; if (r > 1.) discard; float near = smoothstep(0.6, 3.5, vL);
  if (vA.x < 0.5) { float n = fbm2(vQ * 1.5 + sd * 37. + vec2(0., -uTime * 1.6), 4); float a = smoothstep(1., 0.15, r + (n - 0.45) * 1.5 + life * 0.35); vec3 c = mix(vec3(7.5,4.3,1.5), vec3(4.2,0.75,0.08), smoothstep(0.0, 0.55, life + (0.5 - a) * 0.5)); c = mix(c, vec3(0.9,0.09,0.02), smoothstep(0.5, 1., life)); o = vec4(c * a * (1. - life) * 0.30 * near, 0.); }
  else if (vA.x < 1.5) { float n = fbm2(vQ * 1.3 + sd * 51. + vec2(0., -uTime * 0.18), 5), n1 = fbm2(vQ * 1.3 + sd * 51. + vec2(-0.12, 0.16 - uTime * 0.18), 3); float a = smoothstep(1.0, 0.25, r + (n - 0.45) * 1.7) * sin(PI * clamp(life, 0., 1.)) * smoothstep(0.0, 0.7, vY) * near; float up = clamp(0.5 + (n - n1) * 3.2 + 0.25 * vQ.y, 0., 1.); vec3 c = mix(vec3(0.50,0.115,0.035), vec3(0.085,0.090,0.135), up) * mix(1., 0.12, uDark) + vec3(0.10,0.13,0.2) * uFlash; a *= 0.50; o = vec4(c * a, a); }
  else { float a = exp(-r * r * 5.) * (1. - r); vec3 c = vA.x < 2.5 ? vec3(6.,2.2,0.5) : vA.x < 3.5 ? vec3(5.,7.,12.) : vec3(9.,6.5,3.2); o = vec4(c * a * life, 0.); } }`;
  const FS_FINAL = `precision highp float; precision highp int; in vec2 vUV; out vec4 o; uniform int uV; uniform sampler2D uT, uBloom, uRays; uniform float uTime, uExp;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
void main(){ vec3 c = textureLod(uT, vUV, 0.).rgb; if (uV >= 13) c += texture(uBloom, vUV).rgb * (uV >= 17 ? 0.055 : 0.040); if (uV >= 17) c += texture(uRays, vUV).rgb * 0.06;
  if (uV >= 13) { c = aces(c * uExp); float l = dot(c, vec3(0.3,0.55,0.15)); c = mix(vec3(l), c, 1.14); }
  c = pow(clamp(c, 0., 1.), vec3(1./2.2)); if (uV >= 13) { c = mix(c, c*c*(3.-2.*c), 0.42); float l = dot(c, vec3(0.3,0.55,0.15)); c = mix(c * vec3(0.93,1.0,1.09), c * vec3(1.03,1.0,0.96), smoothstep(0.08, 0.55, l)); vec2 q = (vUV - 0.5) * vec2(1.05, 0.95); c *= 1. - 0.42 * smoothstep(0.34, 0.85, length(q)); }
  o = vec4(c, 1.); }`;
  const FS_COMP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uA, uB; uniform vec2 uC, uSz; uniform float uR, uOn, uG; uniform vec3 uTint;
vec3 g4(sampler2D t, vec2 uv){ vec2 p = 0.375 / uSz; if (uSz.x < 1100.) return texture(t, uv).rgb; return (texture(t, uv + p*vec2(-1,-1)).rgb + texture(t, uv + p*vec2(1,-1)).rgb + texture(t, uv + p*vec2(-1,1)).rgb + texture(t, uv + p*vec2(1,1)).rgb) * 0.25; }
void main(){ vec2 q = (vUV - uC) * vec2(1080., 1920.); float d = length(q), e = d - uR; vec2 n = q / max(d, 1.); vec3 c;
  if (uOn < 0.5) c = g4(uB, vUV); else { float b = exp(-e*e / 3600.) * uG; vec2 uv = vUV - n / vec2(1080., 1920.) * b * 34.; c = e < 0. ? g4(uB, uv) : g4(uA, uv); c += uTint * uG * (exp(-abs(e) / 5.) * 1.0 + exp(-abs(e) / 42.) * 0.36 * (e < 0. ? 1. : 0.35)); }
  o = vec4(c, 1.); }`;
  window.SHADERS = { VS, FS, FS_LAVA, VQ, FS_SKY, FS_CLOUD, VS_SP, FS_SP, FS_FINAL, FS_COMP };
})();
