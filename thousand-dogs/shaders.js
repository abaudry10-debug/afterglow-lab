// Matières, ciel, nuages volumétriques, lave, particules, passes finales. Un seul jeu de lumières (plan.js → light) du plein jour à la nuit.
(function () {
  const COMMON = `precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler2D; precision highp sampler3D;
uniform vec3 uSun, uSunC, uZen, uMid, uHor, uHorS, uAU, uAD, uCam; uniform float uStars, uTime, uLavaY, uNight; uniform sampler3D uNoise;
const float PI = 3.14159265; const vec2 VC = vec2(0., 184.); const vec3 LAVA = vec3(3.6, 0.82, 0.12);
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm2(vec2 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
vec3 skyBase(vec3 d){ float h = max(d.y, 0.); float az = clamp(dot(normalize(d.xz + 1e-5), normalize(uSun.xz)) * 0.5 + 0.5, 0., 1.), mu = max(dot(d, uSun), 0.);
  vec3 hor = mix(uHor, uHorS, pow(az, 3.)); vec3 c = mix(hor, uMid, smoothstep(-0.02, 0.17, h)); c = mix(c, uZen, smoothstep(0.10, 0.62, h));
  c += uSunC * (pow(mu, 8.) * 0.035 + pow(mu, 90.) * 0.10) * (1. - 0.6 * uNight); return c; }
vec3 stars(vec3 d){ if (uStars < 0.01 || d.y < 0.) return vec3(0.); vec3 c = vec3(0.); for (int k = 0; k < 2; k++){ float s = k == 0 ? 95. : 190.; vec2 p = vec2(atan(d.x, d.z) * s * 0.9, asin(d.y) * s); vec2 i = floor(p), f = fract(p) - 0.5; float r = h21(i + float(k) * 37.); if (r > 0.86) { vec2 o = (vec2(h21(i + 5.), h21(i + 9.)) - 0.5) * 0.6; float b = pow(h21(i + 3.), 4.) * 2.6 + 0.35; c += mix(vec3(0.7,0.8,1.3), vec3(1.3,1.0,0.8), h21(i + 11.)) * b * exp(-dot(f - o, f - o) * (k == 0 ? 55. : 34.)); } }
  float mw = exp(-pow(dot(d, normalize(vec3(0.62, -0.28, 0.45))) * 3.2, 2.)); float n = texture(uNoise, d * 0.9).r * 0.6 + texture(uNoise, d * 2.3).r * 0.4; c += vec3(0.20,0.19,0.36) * mw * smoothstep(0.35, 0.75, n) * 0.55; return c * uStars * smoothstep(0.02, 0.25, d.y); }
vec3 sky(vec3 d){ vec3 c = skyBase(d) + stars(d); float mu = dot(d, uSun), night = uNight; float R = mix(0.99945, 0.99945, night); float k = smoothstep(R, R + 0.0003, mu); vec3 disc = mix(uSunC * 9., vec3(2.6,2.7,2.9) * (0.75 + 0.5 * n2(d.xy * 60.)), night); c = mix(c, disc, k); return c; }
// l'air : la distance s'enfonce dans la couleur du ciel, une brume chaude au ras de la lave
vec3 air(vec3 col, vec3 p){ vec3 v = p - uCam; float L = length(v); vec3 d = v / L; vec3 hz = skyBase(normalize(vec3(d.x, 0.05, d.z))); col = mix(col, hz, 1. - exp(-max(L - 30., 0.) / 520.));
  float cr = length(p.xz - VC); float in1 = smoothstep(62., 30., cr) * uNight; float g = exp(-max(p.y - uLavaY, 0.) / 5.) * in1; return mix(col, vec3(0.42,0.085,0.03), (1. - exp(-L * 0.008)) * g * 0.8); }
vec3 lavaCol(vec2 p, float L){ float t = uTime * 0.22; vec2 q = p * 0.13 + 0.7 * vec2(fbm2(p * 0.07 + t * 0.5, 3), fbm2(p * 0.07 + 7. - t * 0.4, 3)); vec2 i = floor(q - 0.5), f = q - i; float d1 = 9., d2 = 9.; for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++){ vec2 g = vec2(x, y); vec2 o = vec2(h21(i + g), h21(i + g + 31.7)); o = 0.5 + 0.34 * sin(uTime * 0.35 + 6.283 * o); float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  float e = d2 - d1, n = fbm2(p * 0.8 + t, 4); float hot = smoothstep(0.26, 0.0, e + (n - 0.5) * 0.34); hot = max(hot, smoothstep(0.56, 0.74, fbm2(p * 0.05 - t * 0.3, 3)) * 0.75); float gl = exp(-max(e, 0.) * 3.2); return vec3(0.040,0.013,0.014) * (0.4 + 1.2 * n) + vec3(0.42,0.055,0.012) * gl * (0.4 + n) + vec3(2.3,0.42,0.045) * hot * (0.45 + 0.75 * n) + vec3(1.7,0.95,0.22) * pow(hot, 6.) * 0.7; }
`;
  const LIT = `
uniform sampler2DShadow uShadow; uniform mat4 uLVP;
float shadowAt(vec3 p, vec3 n){ vec4 l = uLVP * vec4(p + n * 0.05, 1.); vec3 s = l.xyz * 0.5 + 0.5; if (any(lessThan(s.xy, vec2(0.004))) || any(greaterThan(s.xy, vec2(0.996))) || s.z > 1.) return 1.;
  float r = 0., g = h21(gl_FragCoord.xy) * 6.283; mat2 R = mat2(cos(g), sin(g), -sin(g), cos(g)); for (int i = 0; i < 7; i++){ float f = float(i) + 0.5; r += texture(uShadow, vec3(s.xy + R * vec2(cos(f*2.4), sin(f*2.4)) * sqrt(f/7.) * 0.0011, s.z - 0.0009)); } float e = max(abs(s.x - 0.5), abs(s.y - 0.5)); return mix(r / 7., 1., smoothstep(0.44, 0.496, e)); }
// une matière de jouet : diffus enveloppant, vernis (reflet du ciel et du soleil), lumière de lave par dessous
vec3 shade(vec3 W, vec3 N, vec3 G, vec3 alb, float gloss, float wrap, float ao, vec3 bounce){
  vec3 V = normalize(uCam - W), H = normalize(uSun + V); float nl = dot(N, uSun), sh = nl > -wrap ? shadowAt(W, G) : 0.; float w = clamp((nl + wrap) / (1. + wrap), 0., 1.);
  vec3 c = alb * (uSunC * w * w * sh * (1. + wrap) + mix(uAD + bounce, uAU, smoothstep(-0.8, 0.9, N.y)) * ao);
  float mu = max(dot(N, V), 0.), fr = 0.04 + 0.96 * pow(1. - mu, 5.); vec3 R = reflect(-V, N); vec3 env = skyBase(normalize(vec3(R.x, abs(R.y) + 0.03, R.z))); env = mix(env, uAD * 0.7, smoothstep(0.1, -0.35, R.y));
  c += gloss * (env * fr * ao * 0.75 + uSunC * sh * (pow(max(dot(N, H), 0.), 90.) * 1.1 + pow(max(dot(N, H), 0.), 18.) * 0.10));
  float rim = pow(1. - mu, 3.) * smoothstep(-0.2, 0.7, dot(G, uSun)); c += uSunC * rim * 0.10 * sh * alb;
  float cr = smoothstep(66., 44., length(W.xz - VC)) * uNight; if (cr > 0.01) { float hh = max(W.y - uLavaY, 0.), e = exp(-hh / 13.); vec3 L = LAVA * cr * e; c += alb * L * (0.10 + 0.42 * clamp(0.45 - 0.75 * N.y, 0., 1.)) * mix(1., ao, 0.5) + gloss * L * (0.03 + 0.35 * pow(1. - mu, 4.)) * smoothstep(0.3, -0.6, R.y); }
  return c; }
`;
  // ── les chiens : une instance par chien, les pattes, les oreilles et la queue bougent dans le sommet ──
  const VS_DOG = COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=3) in vec2 aM; layout(location=5) in vec4 i0; layout(location=6) in vec4 i1; layout(location=7) in vec4 i2;
uniform mat4 uVP; out vec3 vW, vN; flat out vec3 vI; out float vY;
void rx(inout vec3 p, inout vec3 n, vec3 c, float a){ float s = sin(a), k = cos(a); p -= c; p.yz = vec2(k*p.y - s*p.z, s*p.y + k*p.z); n.yz = vec2(k*n.y - s*n.z, s*n.y + k*n.z); p += c; }
void ry(inout vec3 p, inout vec3 n, vec3 c, float a){ float s = sin(a), k = cos(a); p -= c; p.xz = vec2(k*p.x + s*p.z, -s*p.x + k*p.z); n.xz = vec2(k*n.x + s*n.z, -s*n.x + k*n.z); p += c; }
void rz(inout vec3 p, inout vec3 n, vec3 c, float a){ float s = sin(a), k = cos(a); p -= c; p.xy = vec2(k*p.x - s*p.y, s*p.x + k*p.y); n.xy = vec2(k*n.x - s*n.y, s*n.x + k*n.y); p += c; }
void main(){ vec3 p = aP, n = aN; int part = int(aM.y + 0.5); float ph = i1.z, st = i1.w, run = st > 1.5 ? 0. : st, sd = i2.z, fl = st > 1.5 && st < 2.5 ? 1. : 0., fly = st > 2.5 ? 1. : 0.;
  if (part >= 2 && part <= 5) { float f = part < 4 ? 1. : -1., q = (part == 2 || part == 5) ? 0. : PI; float a = sin(ph + q) * 0.85 * run - f * 0.85 * fly + sin(ph * 1.7 + float(part) * 2.) * 1.1 * fl; rx(p, n, vec3(p.x, 0.32, f * 0.27 - 0.06), a); }
  if (part == 6) { ry(p, n, vec3(0., 0.6, -0.46), sin(uTime * 14. + sd * 40.) * 0.6); }
  if (part == 7 || part == 8) { rx(p, n, vec3(0., 0.95, 0.20), 0.18 * sin(ph * 2. + 1.) * run + 0.45 * fl + 0.35 * fly); }
  if (part == 1 || part >= 7) { rx(p, n, vec3(0., 0.62, 0.15), 0.07 * sin(ph * 2.) * run - 0.10 + i2.w * 0.5); ry(p, n, vec3(0.), i2.w * 0.); }
  p.y += abs(sin(ph)) * 0.09 * run; if (part < 2 || part > 5) rx(p, n, vec3(0., 0.4, 0.), 0.06 * sin(ph * 2. + 0.7) * run);
  float sq = i2.y; p *= vec3(1. + sq * 0.5, 1. - sq, 1. + sq * 0.5);
  vec3 c = vec3(0., 0.45, 0.); rx(p, n, c, i1.x); rz(p, n, c, i1.y); ry(p, n, vec3(0.), i0.w); p += i0.xyz; vW = p; vN = n; vI = vec3(i2.x, aM.x, sd); vY = aP.y; gl_Position = uVP * vec4(p, 1.); }`;
  const FS_DOG = COMMON + LIT + `in vec3 vW, vN; flat in vec3 vI; in float vY; out vec4 o; uniform vec3 uCol[8];
void main(){ vec3 N = normalize(vN), V = normalize(uCam - vW); int m = int(vI.y + 0.5), k = int(vI.x + 0.5); float D = length(uCam - vW); vec3 tc = uCol[k], alb = tc; float gl = 0.9, ao = mix(0.45, 1., smoothstep(0., 0.55, vY)), w = 0.35;
  if (m == 1) alb = k == 7 ? vec3(0.42,0.47,0.58) : vec3(0.88,0.88,0.90); else if (m == 2) { alb = vec3(0.012,0.014,0.030); gl = 1.6; } else if (m == 4) alb = vec3(0.02);
  if (m == 3) { o = vec4(air(vec3(0.25,2.2,2.7) * mix(1.15, 1.9, uNight), vW), D); return; }
  vec3 c = shade(vW, N, N, alb, gl, w, ao, vec3(0.10)); if (m == 0) c += tc * (0.05 + 0.10 * uNight) + tc * uAU * pow(1. - max(dot(N, V), 0.), 2.5) * 0.35; // la couleur doit rester lisible la nuit
  o = vec4(air(c, vW), D); }`;
  // ── le sol : dalles, plateformes, hexagones ── i0 : position + inclinaison, i1 : type, alerte, hasard, lacet
  const VS_TILE = COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aM; layout(location=5) in vec4 i0; layout(location=6) in vec4 i1; uniform mat4 uVP; out vec3 vW, vN, vO, vC; flat out vec3 vI;
void main(){ vec3 p = aP, n = aN; float a = i0.w, b = i0.w * (i1.z - 0.5) * 1.6; float s = sin(a), c = cos(a); p.yz = vec2(c*p.y - s*p.z, s*p.y + c*p.z); n.yz = vec2(c*n.y - s*n.z, s*n.y + c*n.z); s = sin(b); c = cos(b); p.xy = vec2(c*p.x - s*p.y, s*p.x + c*p.y); n.xy = vec2(c*n.x - s*n.y, s*n.x + c*n.y); p += i0.xyz; vW = p; vN = n; vO = aP; vC = aC; vI = i1.xyz; gl_Position = uVP * vec4(p, 1.); }`;
  const FS_TILE = COMMON + LIT + `in vec3 vW, vN, vO, vC; flat in vec3 vI; out vec4 o;
void main(){ vec3 N = normalize(vN); int k = int(vI.x + 0.5); float D = length(uCam - vW), warn = vI.y, r = vI.z, gl = 0.55; vec3 alb, emi = vec3(0.); float ed = 0., top = smoothstep(0.7, 0.95, vN.y);
  if (k <= 1) { alb = k == 0 ? vec3(0.27,0.22,0.55) : vec3(0.13,0.34,0.50); gl = 0.35; } else if (k <= 3) alb = mix(vec3(0.62,0.40,0.42), vec3(0.72,0.52,0.42), r); else if (k <= 5) alb = vec3(0.13,0.11,0.19); else alb = vec3(0.10,0.09,0.21);
  if (k == 7) alb = vec3(0.36,0.31,0.64); if (k == 8) alb = vec3(0.20,0.44,0.58); if (k >= 7) gl = 0.35;
  alb *= 0.93 + 0.14 * r;
  if (k <= 3 || k > 6) { vec2 q = abs(vO.xz) / 1.21; float e = max(q.x, q.y); ed = smoothstep(0.70, 0.74, e) * smoothstep(0.86, 0.82, e) * top; alb = mix(alb, alb * 1.35 + 0.05, ed * 0.8); vec2 g = abs(fract(vO.xz * 2.2) - 0.5); alb *= 1. - 0.05 * smoothstep(0.32, 0.28, length(g)) * top; }
  else if (k == 4) { vec2 q = abs(vO.xz) / vec2(2.3, 2.2); float e = max(q.x, q.y); ed = smoothstep(0.82, 0.85, e) * smoothstep(0.94, 0.91, e) * top; float n = fbm2(vW.xz * 1.6, 4); alb *= 0.6 + 0.9 * n; emi = vec3(0.25,1.9,2.4) * ed * (1. - warn); }
  else { ed = smoothstep(0.80, 0.83, vC.y) * smoothstep(0.93, 0.90, vC.y) * top; emi = mix(vec3(0.30,1.7,2.6), vec3(1.5,0.55,2.8), r) * ed * (1. - warn) * 0.9; alb = mix(alb, vec3(0.13,0.12,0.30), top); gl = 0.4; }
  if (warn > 0.) { float bl = 0.55 + 0.45 * sin(uTime * 38.); alb = mix(alb, vec3(1.0,0.16,0.10), warn * 0.85); emi += vec3(3.0,0.42,0.14) * warn * bl * (0.16 + 0.9 * ed) * (k >= 4 && k <= 6 ? 1. : 0.55); }
  vec3 c = shade(vW, N, N, alb, gl, 0.10, mix(0.55, 1., smoothstep(-0.7, 0., vO.y)), vec3(0.)) + emi; o = vec4(air(c, vW), D); }`;
  // ── le reste : obstacles, portiques, volcan, lave, ballons, fanions ──
  const VS = COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aM; uniform mat4 uVP, uModel; out vec3 vW, vN, vO, vC; flat out int vM;
void main(){ vec3 p = aP, n = aN; int m = int(aM.x + 0.5); if (m == 29) { float a = sin(uTime * 7. + aP.z * 2.1 - aM.y * 5.) * 0.45 * aM.y; p.x += a; n = normalize(vec3(n.x, 0., -a * 1.4)); } p = (uModel * vec4(p, 1.)).xyz; if (m == 31) p.y = uLavaY + 0.25 * sin(p.x * 0.3 + uTime * 1.5) * cos(p.z * 0.27 - uTime); vW = p; vN = mat3(uModel) * n; vO = aP; vC = aC; vM = m; gl_Position = uVP * vec4(p, 1.); }`;
  const FS = COMMON + LIT + `in vec3 vW, vN, vO, vC; flat in int vM; out vec4 o; uniform vec3 uTint;
vec3 bumpN(vec3 N, float h){ vec3 dx = dFdx(vW), dy = dFdy(vW), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); return normalize(abs(det) * N - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }
void main(){ vec3 N = normalize(vN), V = normalize(uCam - vW); if (vM == 29 && dot(N, V) < 0.) N = -N; float D = length(uCam - vW), gl = 0.9, ao = 1., w = 0.1; vec3 alb = vC, emi = vec3(0.); const vec3 HOT = vec3(1.0,0.12,0.22), CR = vec3(0.94,0.90,0.86), GLD = vec3(1.0,0.60,0.10); float glow = mix(0.0, 1., smoothstep(0.2, 0.8, uNight));
  if (vM == 31) { o = vec4(air(lavaCol(vW.xz, D) * mix(0.8, 1., uNight), vW), D); return; }
  if (vM == 20) { float r = length(vO.xz), s = fract(r * 0.42 + atan(vO.y - 0.55, 1.) * 0.35); float k = smoothstep(0.48, 0.52, s) * smoothstep(1.0, 0.96, s); alb = mix(CR, HOT, k); emi = HOT * k * 0.9 * glow; }
  else if (vM == 21) alb = vec3(0.17,0.13,0.40);
  else if (vM == 22) { alb = GLD; emi = vec3(3.2,1.7,0.42) * (0.10 + 0.9 * glow); }
  else if (vM == 23) { alb = vec3(0.55,0.57,0.70); }
  else if (vM == 24) { float x = abs(vO.x); alb = x > 1.45 ? HOT : vec3(0.98,0.70,0.16); if (x > 1.45 && x < 1.62) alb = CR; emi = HOT * glow * step(1.62, x) * 0.55; }
  else if (vM == 25) { vec3 q = vO; float a = atan(q.z, q.x), y = fract(a / 6.2832 * 8.); alb = mix(vec3(0.24,0.16,0.62), vec3(1.0,0.42,0.72), smoothstep(0.48, 0.52, y) * smoothstep(1., 0.96, y)); emi = alb * glow * 0.35; }
  else if (vM == 26) { float s = fract((vO.x + vO.y) * 0.36); alb = mix(CR, vec3(0.20,0.68,0.76), smoothstep(0.48, 0.52, s) * smoothstep(1., 0.96, s)); }
  else if (vM == 27) { float a = atan(vO.z, vO.x), s = fract(a / 6.2832 * 8.); alb = mix(CR, uTint, smoothstep(0.47, 0.53, s) * smoothstep(1., 0.94, s)); gl = 0.3; w = 0.5; emi = alb * vec3(1.0,0.55,0.2) * glow * 0.5 * smoothstep(3., -7., vO.y); }
  else if (vM == 28) gl = 0.5;
  else if (vM == 29) { gl = 0.15; w = 0.7; }
  else if (vM == 30) { float n = fbm2(vW.xz * 0.16 + vW.y * 0.05, 5), f = fbm2(vec2(vW.x + vW.z, vW.y * 1.1) * 0.30, 4), s = fbm2(vW.xz * 0.9 + vW.y * 0.4, 3); alb = mix(vec3(0.060,0.046,0.062), vec3(0.24,0.17,0.18), n * 0.7 + f * 0.5 - 0.1); float slope = N.y; N = bumpN(N, (n * 2.2 + f * 1.4 + s * 0.35) * smoothstep(420., 60., D)); gl = 0.10; ao = 0.55 + 0.7 * n;
    float r = length(vW.xz - VC); alb = mix(alb, vec3(0.36,0.27,0.30), smoothstep(0.75, 0.95, slope) * step(52., r) * 0.5); float cr = smoothstep(0.011, 0., abs(fbm2(vW.xz * 0.075 + vec2(vW.y * 0.03), 4) - 0.47)) * smoothstep(0.40, 0.62, n); emi = LAVA * cr * (0.10 + 0.55 * uNight) * smoothstep(-40., 12., vW.y) * (0.6 + 0.4 * sin(uTime * 1.4 + vW.x * 0.1)); if (r < 60.) emi += LAVA * 0.35 * exp(-abs(vW.y - uLavaY) / 1.2) * uNight; }
  vec3 c = shade(vW, N, normalize(vN), alb, gl, w, ao, vec3(0.06)) + emi; if (vM == 29) c += alb * uSunC * 0.22 * max(-dot(N, uSun), 0.); o = vec4(air(c, vW), D); }`;
  const FS_SH = `precision highp float; out vec4 o; void main(){ o = vec4(1.); }`;
  const VQ = `layout(location=0) in vec2 aP; out vec2 vUV; void main(){ vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0., 1.); }`;
  const RAY = `in vec2 vUV; out vec4 o; uniform vec3 uCF, uCR, uCU; uniform vec2 uTan; vec3 ray(){ return normalize(uCF + (vUV.x*2.-1.)*uTan.x*uCR + (vUV.y*2.-1.)*uTan.y*uCU); }`;
  const FS_SKY = COMMON + RAY + `void main(){ o = vec4(sky(ray()), 9000.); }`;
  // la mer de nuages : marche volumétrique au quart de la résolution, arrêtée par la profondeur de la scène
  const FS_CLOUD = COMMON + RAY + `uniform sampler2D uT; const float B = -95., T = 34.;
float top(vec2 p){ float a = texture(uNoise, vec3(p * 0.00075, 0.13)).r, b = texture(uNoise, vec3(p * 0.0027 + 0.3, 0.61)).r; float far = smoothstep(170., 700., length(p - vec2(0., 100.))); return -64. + (a - 0.5) * 60. + smoothstep(0.60, 0.98, a) * 62. * far + (b - 0.5) * (46. + 14. * far); }
float dens(vec3 p, float lod){ float h = top(p.xz) - p.y; if (h < -10.) return 0.; vec3 q = p + vec3(uTime * 0.9, 0., uTime * 0.35); float n = texture(uNoise, q * 0.0105).r * 0.62 + (lod < 1. ? texture(uNoise, q * 0.036).g * 0.28 + texture(uNoise, q * 0.105).g * 0.10 : 0.19); return clamp((h * 0.055 + (n - 0.60) * 3.4), 0., 1.); }
void main(){ vec3 d = ray(); float zs = 1e5; vec2 px = 1.5 / vec2(textureSize(uT, 0)); for (int i = 0; i < 4; i++) zs = min(zs, textureLod(uT, vUV + px * vec2(i & 1, i >> 1) , 0.).a); if (zs > 8000.) zs = 1e5;
  float t0 = 0., t1 = 2600.; if (uCam.y > T) { if (d.y >= -0.0005) { o = vec4(0.,0.,0.,1.); return; } t0 = (T - uCam.y) / d.y; } else if (d.y > 0.) t1 = min(t1, (T - uCam.y) / d.y); if (d.y < 0.) t1 = min(t1, (B - uCam.y) / d.y); t0 = max(t0, 8.); t1 = min(t1, zs);
  vec3 acc = vec3(0.); float Tr = 1.; if (t1 > t0) { float t = t0, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); float mu = max(dot(d, uSun), 0.); float ph = 0.75 + 0.9 * pow(mu, 6.) + 1.6 * pow(mu, 40.); t += j * (1.5 + t0 * 0.028);
    for (int i = 0; i < 90; i++){ float st = 1.5 + t * 0.028; if (t > t1 || Tr < 0.02) break; vec3 p = uCam + d * t; float gap = p.y - top(p.xz) - 10.; if (gap > 3.) { t += max(st, gap * 0.7); continue; } float q = dens(p, t > 900. ? 1. : 0.); if (q > 0.01) { float od = dens(p + uSun * 6., 0.) * 8. + dens(p + uSun * 18., 0.) * 16. + dens(p + uSun * 40., 1.) * 24.; float l = exp(-od * 0.24) + 0.10 * exp(-od * 0.02); float hh = exp(-max(top(p.xz) + 4. - p.y, 0.) * 0.075); vec3 c = uSunC * l * ph * 0.40 + mix(uAU * vec3(0.26,0.34,0.52), uAU * vec3(0.62,0.72,0.95), hh);
        float r = length(p.xz - VC); c += LAVA * 0.13 * exp(-max(r - 60., 0.) / 45.) * smoothstep(0.1, 0.9, uNight); vec3 hz = skyBase(normalize(vec3(d.x, 0.04, d.z))); c = mix(c, hz, 1. - exp(-t / 1900.)); float a = 1. - exp(-q * st * 0.13); acc += Tr * a * c; Tr *= 1. - a; } t += st; }
    if (zs > 9000.) { float k = smoothstep(0.012, -0.03, d.y); acc += Tr * k * mix(skyBase(normalize(vec3(d.x, 0.03, d.z))), uMid * 0.75, smoothstep(0., -0.25, d.y)); Tr *= 1. - k; } }
  o = vec4(acc, Tr); }`;
  const FS_CMIX = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; void main(){ vec4 c = vec4(0.); float w = 0.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){ float k = exp(-float(i*i + j*j) * 0.35); c += texture(uT, vUV + vec2(i, j) * uPx) * k; w += k; } o = c / w; }`;
  // occlusion ambiante (demi-résolution) : le contact des pattes, l'épaisseur de la foule
  const FS_AO = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uTan, uPx; vec3 P(vec2 uv){ float z = textureLod(uT, uv, 0.).a; vec3 d = normalize(vec3((uv*2.-1.)*uTan, -1.)); return d * z; }
void main(){ vec3 p = P(vUV); if (-p.z > 140.) { o = vec4(1., -p.z, 0., 1.); return; } vec3 a = P(vUV + vec2(uPx.x, 0.)) - p, b = p - P(vUV - vec2(uPx.x, 0.)), c = P(vUV + vec2(0., uPx.y)) - p, e = p - P(vUV - vec2(0., uPx.y)); vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(e.z) ? c : e));
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.283, s = 0.; float R = 0.85, rs = R / (-p.z) / uTan.y * 0.5; for (int i = 0; i < 14; i++){ float f = (float(i) + 0.5) / 14., q = float(i) * 2.39996 + g; vec2 uv = vUV + vec2(cos(q) * uTan.y / uTan.x, sin(q)) * rs * sqrt(f) * 1.1; vec3 v = P(uv) - p; float l = length(v); s += max(dot(v / (l + 1e-4), n) - 0.10, 0.) * smoothstep(R * 1.6, 0.2, l); } o = vec4(clamp(1. - s / 14. * 2.6, 0., 1.), -p.z, 0., 1.); }`;
  const FS_AOB = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; void main(){ vec2 c = texture(uT, vUV).rg; float s = 0., w = 0.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){ vec2 q = texture(uT, vUV + vec2(i, j) * uPx).rg; float k = exp(-abs(q.y - c.y) * 3.); s += q.x * k; w += k; } o = vec4(s / w, c.y, 0., 1.); }`;
  const FS_JOIN = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT, uAO, uCl; void main(){ vec4 c = textureLod(uT, vUV, 0.); float a = texture(uAO, vUV).r; if (c.a < 8000.) c.rgb *= mix(vec3(1.), pow(vec3(a), vec3(0.85, 1.0, 0.92)), 0.92); vec4 k = texture(uCl, vUV); c.rgb = c.rgb * k.a + k.rgb; o = c; }`;
  const VS_SP = COMMON + `layout(location=0) in vec2 aP; layout(location=5) in vec4 iP; layout(location=6) in vec4 iA; layout(location=7) in vec4 iC; uniform mat4 uVP; uniform vec3 uCR, uCU; out vec2 vQ; out vec4 vA, vC; out float vL, vS; void main(){ float c = cos(iA.w), s = sin(iA.w); vec2 q = mat2(c, s, -s, c) * aP; if (iA.x > 2.5) q.y *= 0.45 + 0.55 * sin(iA.w * 3.1); vec3 p = iP.xyz + (uCR * q.x + uCU * q.y) * iP.w; vQ = aP; vA = iA; vC = iC; vL = length(p - uCam); vS = (p.y - uLavaY) / max(iP.w, 0.2); gl_Position = uVP * vec4(p, 1.); if (iA.x < 1.5) { vec4 n = uVP * vec4(p + (uCam - p) / vL * min(iP.w, vL * 0.5), 1.); gl_Position.z = n.z / n.w * gl_Position.w; } }`; // lueurs et poussière : profondeur avancée de leur rayon, sinon le sol les coupe net
  const FS_SP = COMMON + `in vec2 vQ; in vec4 vA, vC; in float vL, vS; out vec4 o; void main(){ float r = length(vQ); float near = smoothstep(1., 5., vL) * smoothstep(0., 0.9, vS); // fondu au ras de la lave
  if (vA.x < 0.5) { if (r > 1.) discard; float a = exp(-r * r * 5.) * (1. - r); o = vec4(vC.rgb * a * vA.y * near, 0.); } // lueur
  else if (vA.x < 1.5) { if (r > 1.) discard; float n = fbm2(vQ * 1.6 + vA.z * 37., 4); float a = smoothstep(1., 0.2, r + (n - 0.45) * 1.3) * vA.y * near; vec3 c = vC.rgb * (uAU * 1.1 + uSunC * 0.35 * (0.6 + 0.4 * vQ.y)); o = vec4(c * a, a); } // poussière
  else { if (max(abs(vQ.x), abs(vQ.y) * 1.5) > 0.9) discard; vec3 c = vC.rgb * (uAU + uSunC * 0.5 + 0.35 * uNight); o = vec4(c, 1.) * min(vA.y * 3., 1.); } }`; // confettis
  const FS_FINAL = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT, uBloom, uRays; uniform vec3 uRC; uniform float uExp, uFlash, uNight; vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
void main(){ vec3 c = textureLod(uT, vUV, 0.).rgb + texture(uBloom, vUV).rgb * mix(0.030, 0.050, uNight) + texture(uRays, vUV).rgb * uRC; c = aces(c * uExp * 0.82); float l = dot(c, vec3(0.3,0.55,0.15)); c = max(mix(vec3(l), c, 1.16), 0.); c = pow(clamp(c, 0., 1.), vec3(1./2.2)); c = mix(c, c*c*(3.-2.*c), 0.28); l = dot(c, vec3(0.3,0.55,0.15)); c = mix(c * vec3(0.95,0.98,1.07), c * vec3(1.02,1.0,0.97), smoothstep(0.05, 0.6, l)); vec2 q = (vUV - 0.5) * vec2(1.0, 0.95); c *= 1. - 0.30 * smoothstep(0.36, 0.85, length(q)); c = mix(c, vec3(1.,0.97,0.90), uFlash); o = vec4(c, 1.); }`;
  window.SHADERS = { VS_DOG, FS_DOG, VS_TILE, FS_TILE, VS, FS, FS_SH, VQ, FS_SKY, FS_CLOUD, FS_CMIX, FS_AO, FS_AOB, FS_JOIN, VS_SP, FS_SP, FS_FINAL };
})();
