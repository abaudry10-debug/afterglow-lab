// Le moteur du clip « Holding B NEVER caught a Pokémon. » (WebGL2) : une nuit de pleine lune éclairée par 20 000 balles.
// Chaque balle capturée éclaire l'herbe autour d'elle : les halos sont additionnés dans une « carte de lumière » vue du dessus, relue par toutes les matières.
// Outils (matrices, programmes, halo, profondeur de champ) repris de every-jump/engine.js.
(function () {
  const S = window.WORLD, P0 = window.PLAN, { clamp, sm } = P0;
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const M4 = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
    ortho(l, r, b, t, n, f) { const o = new Float32Array(16); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
    look(e, c, up) { const f = norm(c.map((v, i) => v - e[i])), s = norm(cross(f, up)), u = cross(s, f), o = new Float32Array(16);
      for (let i = 0; i < 3; i++) { o[i * 4] = s[i]; o[i * 4 + 1] = u[i]; o[i * 4 + 2] = -f[i]; } o[12] = -(s[0] * e[0] + s[1] * e[1] + s[2] * e[2]); o[13] = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]); o[14] = f[0] * e[0] + f[1] * e[1] + f[2] * e[2]; o[15] = 1; return { m: o, f, s, u }; },
    trs(x, y, z, ry, rz, sx, sy, sz) { const c = Math.cos(ry), s = Math.sin(ry), d = Math.cos(rz), e = Math.sin(rz); return new Float32Array([c * d * sx, e * sx, -s * d * sx, 0, -c * e * sy, d * sy, s * e * sy, 0, s * sz, 0, c * sz, 0, x, y, z, 1]); },
  };
  const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const MOON = norm([0.42, 0.55, -0.62]), LM = { x0: -64, z0: -330, w: 128, h: 350 }; // la carte de lumière couvre 128 × 350 m
  const COMMON = `precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler2D;
uniform vec3 uSun, uCam; uniform float uTime; uniform sampler2D uLight; uniform vec4 uPL[3]; uniform vec3 uPC[3];
const float PI = 3.14159265; const vec3 MOONC = vec3(0.50,0.68,1.15) * 1.15;
float h11(float n){ return fract(sin(n) * 43758.5453); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y), mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm2(vec2 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
float fbm3(vec3 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++){ s += a*n3(p); p = p*2.03 + 5.1; a *= .5; } return s; }
vec3 sky(vec3 d){
  float h = max(d.y, 0.), mu = dot(d, uSun);
  vec3 c = mix(vec3(0.085,0.16,0.25), vec3(0.020,0.050,0.135), smoothstep(0.0, 0.30, h)); c = mix(c, vec3(0.007,0.014,0.050), smoothstep(0.25, 0.9, h));
  c += vec3(0.30,0.13,0.10) * exp(-h * 13.) * (0.55 + 0.45 * d.x) * smoothstep(0.2, -0.8, d.z);
  float band = exp(-pow((dot(d, normalize(vec3(0.72, 0.40, 0.30))) - 0.12) * 4.2, 2.)); float mw = fbm2(d.xy * 7. / (1.2 - d.z) + 3., 5); c += band * mix(vec3(0.10,0.10,0.22), vec3(0.24,0.17,0.24), mw) * smoothstep(0.30, 0.75, mw) * 0.9 * smoothstep(0.04, 0.3, h);
  for (int k = 0; k < 2; k++) { float s = k == 0 ? 95. : 210.; vec3 q = d * s, id = floor(q); float r = h31(id); if (r > (k == 0 ? 0.985 : 0.978 - 0.03 * band)) { vec3 f = fract(q) - 0.5; float st = exp(-dot(f, f) * (k == 0 ? 60. : 34.)); c += st * mix(vec3(0.75,0.85,1.3), vec3(1.3,1.0,0.75), h31(id + 7.)) * (0.7 + 0.3 * sin(uTime * (2. + 5. * h31(id + 3.)) + r * 900.)) * (k == 0 ? 2.2 : 0.8) * smoothstep(0.02, 0.15, h); } }
  vec3 md = normalize(vec3(0.158,0.158,-0.96)); float ma = acos(clamp(dot(d, md), -1., 1.)); // la lune, énorme et basse
  float disc = smoothstep(0.0545, 0.0525, ma); c += vec3(0.42,0.55,0.85) * (0.55 * exp(-ma * 9.) + 0.5 * exp(-ma * 34.)); vec3 mq = (d - md) * 26.; c = mix(c, vec3(1.55,1.50,1.32) * (0.62 + 0.55 * smoothstep(0.30, 0.62, fbm3(mq * 1.4 + 11., 5))) * (1. - 0.25 * smoothstep(0.02, 0.054, ma)), disc);
  float w = smoothstep(0.50, 0.80, fbm2(d.xz / (h + 0.22) * vec2(0.8, 2.0) + vec2(uTime * 0.008, 4.), 5)) * smoothstep(0.02, 0.2, h) * 0.55; c = mix(c, vec3(0.05,0.075,0.16) + vec3(0.55,0.62,0.8) * exp(-ma * 6.), w);
  return c;
}
vec3 air(vec3 col, vec3 p){ vec3 v = p - uCam; float L = length(v); vec3 d = v / L; float f = 1. - exp(-L / 620.); vec3 fc = mix(vec3(0.030,0.062,0.125), vec3(0.11,0.15,0.23), pow(max(dot(d, normalize(vec3(0.15,0.12,-0.96))), 0.), 14.));
  col = mix(col, fc, f); float a = uCam.y, dy = p.y - uCam.y; float od = 0.010 * L * (abs(dy) < 0.01 ? exp(-a / 5.) : 5. * (exp(-a / 5.) - exp(-(a + dy) / 5.)) / dy); return mix(col, fc * 1.25, (1. - exp(-max(od, 0.))) * 0.75); }
vec3 glowAt(vec3 p){ vec2 q = (p.xz - vec2(${LM.x0}., ${LM.z0}.)) / vec2(${LM.w}., ${LM.h}.); if (any(lessThan(q, vec2(0.))) || any(greaterThan(q, vec2(1.)))) return vec3(0.); return textureLod(uLight, q, 0.).rgb; }
`;
  const VS = COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aM; layout(location=4) in vec4 iP; layout(location=5) in vec2 iR;
uniform mat4 uVP, uModel; uniform float uInst; uniform vec4 uGust; uniform float uShort; out vec3 vW, vN, vC, vO; out vec2 vM; out vec2 vR;
void main(){ vec3 p = aP, n = aN; int m = int(aM.x + 0.5); vO = aP; vR = iR;
  if (uInst > 0.5) {
    if (m == 1) { float c = cos(iR.y), s = sin(iR.y); p.xy = mat2(c, s, -s, c) * p.xy; n.xy = mat2(c, s, -s, c) * n.xy; float e = iR.y * 1.7; c = cos(e); s = sin(e); p.xz = mat2(c, s, -s, c) * p.xz; n.xz = mat2(c, s, -s, c) * n.xz; p = p * iP.w + iP.xyz; }
    else { float c = cos(iR.x), s = sin(iR.x); if (m == 11) p = vec3(aP.x * 0.024 * (0.8 + 0.5 * iR.y), aP.y * iP.w, 0.); else p *= iP.w; p = vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); n = vec3(c*n.x + s*n.z, n.y, -s*n.x + c*n.z); vec3 b = iP.xyz; if (m == 11 || m == 12) p.y *= uShort;
      if (m == 11 || m == 12) { float u = min(aP.y, 1.) * min(aP.y, 1.); float w = 0.6 * (n2(b.xz * 0.4 - vec2(uTime * 1.3, uTime * 0.3)) - 0.35) + 0.08 * sin(uTime * 4. + iR.y * 40. + b.x * 2.); vec2 lean = vec2(-1., 0.25) * w + (m == 11 ? 0.45 : 0.1) * vec2(cos(iR.y * 57.), sin(iR.y * 57.)); vec2 g = b.xz - uGust.xy; float gr = length(g); lean += normalize(g + 1e-4) * uGust.w * 1.6 * exp(-pow((gr - uGust.z * 8.) * 1.1, 2.)); p.xz += lean * u * iP.w * 0.75; p.y *= 1. - 0.25 * min(dot(lean, lean), 1.6) * u; if (m == 11) n = normalize(vec3(-lean.x * 0.4, 1., -lean.y * 0.4) + 0.35 * vec3(s, 0., c)); }
      p += b; if (m == 8) p.x += 0.008 * (p.y - b.y) * sin(uTime * 1.5 + b.x); }
  } else { p = (uModel * vec4(aP, 1.)).xyz; n = mat3(uModel) * aN; }
  vW = p; vN = n; vC = aC; vM = aM; gl_Position = uVP * vec4(p, 1.); }`;
  const FS = COMMON + `
in vec3 vW, vN, vC, vO; in vec2 vM; in vec2 vR; layout(location=0) out vec4 o; uniform sampler2DShadow uShadow; uniform mat4 uLVP; uniform sampler2D uSign; uniform float uInst, uGlowK, uOpenK; uniform vec3 uTint;
float shadowAt(vec3 p, vec3 n){ vec4 l = uLVP * vec4(p + n * 0.03, 1.); vec3 s = l.xyz * 0.5 + 0.5; if (any(lessThan(s.xy, vec2(0.005))) || any(greaterThan(s.xy, vec2(0.995))) || s.z > 1.) return 1.; float r = 0., g = h21(gl_FragCoord.xy) * 6.283; mat2 R = mat2(cos(g), sin(g), -sin(g), cos(g)); for (int i = 0; i < 7; i++){ float f = float(i) + 0.5; r += texture(uShadow, vec3(s.xy + R * vec2(cos(f*2.4), sin(f*2.4)) * sqrt(f/7.) * 0.0014, s.z - 0.0012)); } float e = max(abs(s.x - 0.5), abs(s.y - 0.5)); return mix(r / 7., 1., smoothstep(0.42, 0.495, e)); }
void main(){
  int m = int(vM.x + 0.5); float ao = vM.y, gloss = 0., trans = 0., rough = 60.; vec3 V = normalize(uCam - vW), d = -V, N = normalize(vN), alb = vC, emi = vec3(0.); float dist = length(uCam - vW);
  if (m == 1) { // la balle
    float y = vO.y; bool top = vC.x > 0.5; alb = top ? vec3(0.78,0.045,0.055) : vec3(0.86,0.82,0.74); float belt = smoothstep(0.058, 0.050, abs(y)); float az = atan(vO.x, vO.z), rib = top ? smoothstep(0.034, 0.026, abs(fract(az / 1.0471976 + 0.5) - 0.5) * 1.0471976 * length(vO.xz)) : 0.; float star = top ? smoothstep(0.02, 0.0, length(vO.xz) - 0.11 * (1. + 0.3 * cos(az * 5.))) : 0.;
    alb = mix(alb, vec3(0.95,0.52,0.10), max(max(belt, rib), star)); gloss = 1.; rough = 90.;
    float st = uInst > 0.5 ? vR.x : uGlowK; // 0 vide, 1 capturée, entre les deux : encore indécise
    if (uInst > 0.5) { if (st < -0.5) { alb *= 0.10; gloss = 0.12; } else if (st > 0.) { emi = uTint * st * (0.16 + 0.42 * max(N.y, 0.) + 0.5 * pow(1. - max(dot(N, V), 0.), 2.)) + vec3(1.0,0.8,0.5) * 0.25 * belt * st; if (uInst > 0.5 && st > 0.) emi *= 1. + 1.6 * smoothstep(12., 60., dist); } }
    else emi = vec3(1.6,1.15,0.5) * belt * st; }
  else if (m == 2) { float t = fbm2(vW.xz * 1.3, 4), f = dist < 90. ? fbm2(vW.xz * 9., 3) : 0.45; alb = mix(vec3(0.030,0.085,0.030), vec3(0.085,0.17,0.055), t) * (0.5 + f); }
  else if (m == 3) { float s = fbm3(vW * 0.02, 4), t = fbm3(vW * 0.1, 4); alb = mix(vec3(0.16,0.16,0.18), vec3(0.34,0.33,0.36), t); alb = mix(alb, vec3(0.05,0.10,0.05), smoothstep(0.72, 0.86, N.y) * smoothstep(110., 60., vW.y)); alb = mix(alb, vec3(0.82,0.88,0.98), smoothstep(0.52, 0.68, N.y + (t - 0.5) * 0.35) * smoothstep(70., 125., vW.y + 60. * (s - 0.5))); }
  else if (m == 8) { float u = vC.x, k = vC.y; if (k < 4.) { float e = abs(k), f = fract(u * 15. - e * 1.6); if (e > 0.18 && f < 0.30 + 0.45 * e) discard; } alb = mix(vec3(0.014,0.050,0.035), vec3(0.045,0.115,0.055), clamp(u * 0.8 + vR.y * 0.35, 0., 1.)); if (k > 4.) alb *= 0.45 + 1.1 * n3(vW * vec3(2.2, 1.1, 2.2)); }
  else if (m == 11) { alb = mix(vec3(0.020,0.075,0.022), vec3(0.13,0.32,0.085), vC.x * (0.75 + 0.5 * vR.y)); trans = 0.6; }
  else if (m == 12) { vec3 pc = vR.y < 0.45 ? vec3(0.95,0.93,0.98) : vR.y < 0.75 ? vec3(0.45,0.50,1.0) : vec3(0.95,0.55,0.85); alb = vC.x < 0.5 ? vec3(0.05,0.15,0.03) : vC.x < 1.5 ? pc * (0.62 + 0.38 * vC.y) : vec3(0.98,0.72,0.15); trans = 0.6; }
  else if (m == 5) alb *= 0.6 + 0.9 * fbm3(vO * vec3(9., 3., 9.), 3);
  else if (m == 6) gloss = 0.4;
  else if (m == 7) { o = vec4(vC.b > vC.r ? vec3(0.35,2.2,2.8) * 1.4 : vC, dist); return; }
  else if (m == 9) { if (uTint.x < 0.) alb = vec3(0.10,0.17,0.34); gloss = 1.; emi = alb * uGlowK; rough = 70.; }
  else if (m == 10) { vec4 s = texture(uSign, vec2(vC.x, 1. - vC.y)); alb = mix(vec3(0.035,0.03,0.07), pow(s.rgb, vec3(2.2)), s.a); emi = alb * s.a * (0.35 + uGlowK); }
  else if (m == 13) { gloss = 1.4; rough = 120.; }
  else if (m == 4) { trans = 0.35; gloss = 0.12; rough = 14.; }
  float sh = shadowAt(vW, N), nl = dot(N, uSun); if (m == 4) nl = nl * 0.7 + 0.3;
  vec3 amb = mix(vec3(0.045,0.060,0.075), vec3(0.075,0.125,0.25), 0.5 + 0.5 * N.y);
  vec3 g = glowAt(vW) * (m == 11 || m == 12 ? 0.5 + 0.8 * vC.x : 1.) * exp(-max(vW.y - 1.2, 0.) * 0.35);
  vec3 c = alb * (MOONC * max(nl, 0.) * sh + amb * ao + g * (0.65 + 0.35 * N.y));
  c += alb * MOONC * trans * 0.6 * pow(max(dot(d, uSun), 0.), 2.) * sh;
  for (int i = 0; i < 3; i++) { vec3 l = uPL[i].xyz - vW; float q = dot(l, l); l *= inversesqrt(q); float at = 1. / (0.25 + q) * smoothstep(uPL[i].w * uPL[i].w, 0., q); c += alb * uPC[i] * (max(dot(N, l), 0.) * 0.85 + 0.15 + trans * 0.3) * at; if (gloss > 0.) c += uPC[i] * pow(max(dot(N, normalize(l + V)), 0.), rough) * at * gloss * 0.9; }
  if (gloss > 0.) { vec3 R = reflect(d, N); float F = 0.04 + 0.96 * pow(1. - max(dot(N, V), 0.), 5.); c += (sky(normalize(vec3(R.x, abs(R.y), R.z))) * 1.6 + vec3(0.10,0.15,0.26)) * F * gloss; c += MOONC * pow(max(dot(N, normalize(uSun + V)), 0.), rough * 2.) * 3. * gloss * sh; vec3 kl = normalize(vec3(-0.5, 0.75, 0.6)); c += vec3(0.75,0.85,1.0) * pow(max(dot(N, normalize(kl + V)), 0.), rough) * 0.5 * min(gloss, 1.); }
  if (m == 4 || m == 6 || (m == 1 && !(uInst > 0.5 && vR.x < -0.5)) || m == 9) c += alb * vec3(0.26,0.30,0.42) * max(dot(N, normalize(vec3(-0.3, 0.45, 1.))), 0.) + MOONC * 0.22 * pow(1. - max(dot(N, V), 0.), 3.); // une lumière douce côté caméra, et le liseré de la lune
  o = vec4(air(c + emi, vW), dist);
}`;
  const VQ = `layout(location=0) in vec2 aP; out vec2 vUV; void main(){ vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0., 1.); }`;
  const FS_SKY = COMMON + `in vec2 vUV; out vec4 o; uniform vec3 uCF, uCR, uCU; uniform vec2 uTan; void main(){ vec3 d = normalize(uCF + (vUV.x*2.-1.)*uTan.x*uCR + (vUV.y*2.-1.)*uTan.y*uCU); o = vec4(sky(d), 9000.); }`;
  // la carte de lumière : un halo additif par balle capturée
  const VS_LM = `precision highp float; layout(location=4) in vec4 iP; layout(location=5) in vec2 iR; uniform vec4 uBox; uniform float uSz; out float vK; void main(){ vec2 q = (iP.xz - uBox.xy) / uBox.zw * 2. - 1.; gl_Position = vec4(q, 0., 1.); gl_PointSize = uSz; vK = max(iR.x, 0.); if (iR.x <= 0.) gl_Position = vec4(9.); }`;
  const FS_LM = `precision highp float; in float vK; out vec4 o; uniform vec3 uTint; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); o = vec4(uTint * vK * exp(-r * 5.) * max(1. - r, 0.), 1.); }`;
  // les étincelles : lucioles, éclats quand une balle s'ouvre, poussière d'or des captures
  const VS_PT = COMMON + `layout(location=0) in vec4 aP; uniform mat4 uVP; uniform float uRS, uKind, uAge; uniform vec3 uOrg; out vec3 vK; out float vL;
void main(){ vec3 p; float a = 1.; if (uKind < 0.5) { vec3 B = vec3(22., 4.5, 22.); p = (aP.xyz - vec3(0.5, 0., 0.62)) * B + vec3(0., 0.25, 0.) + 0.7 * vec3(sin(uTime * 0.7 + aP.w * 40.), 0.4 * sin(uTime * 1.1 + aP.w * 70.), cos(uTime * 0.6 + aP.w * 55.)); a = pow(0.5 + 0.5 * sin(uTime * (1.2 + 2. * aP.w) + aP.w * 90.), 2.); }
  else { float th = aP.x * 6.283, ph = aP.y; vec3 v = vec3(cos(th) * sqrt(1. - ph * ph), ph * 1.1 + 0.15, sin(th) * sqrt(1. - ph * ph)) * (1.5 + 5. * aP.z); float k = 1. - exp(-uAge * 3.2); p = uOrg + v * k * 0.42 - vec3(0., 1.1 * uAge * uAge, 0.); a = exp(-uAge * (2.2 + 2.5 * aP.w)); }
  gl_Position = uVP * vec4(p, 1.); float w = gl_Position.w; gl_PointSize = clamp((uKind < 0.5 ? 52. : 70.) * (0.5 + aP.w) / max(w, 0.1), 1.5, 60.) * uRS; vK = aP.xyz; vL = a * smoothstep(0.8, 2.5, w); }`;
  const FS_PT = `precision highp float; in vec3 vK; in float vL; uniform float uKind; out vec4 o; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); float a = exp(-r * 6.) * vL; o = vec4((uKind < 0.5 ? vec3(1.7,2.0,0.55) : mix(vec3(3.2,1.0,0.8), vec3(3.,2.6,1.6), vK.z)) , a); }`;
  const FS_DOWN = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uThr;
void main(){ vec3 c = vec3(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += min(textureLod(uT, vUV + vec2(i, j) * uPx, 0.).rgb, vec3(24.)) * (i == 0 && j == 0 ? 4. : (i == 0 || j == 0 ? 2. : 1.)); c /= 16.; if (uThr > 0.) { float l = dot(c, vec3(0.3,0.5,0.2)); c *= smoothstep(uThr, uThr * 2.6, l); } o = vec4(c, 1.); }`;
  const FS_UP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT, uLow; uniform vec2 uPx; void main(){ vec3 c = vec3(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(uLow, vUV + vec2(i, j) * uPx).rgb * (i == 0 && j == 0 ? 4. : (i == 0 || j == 0 ? 2. : 1.)); o = vec4(texture(uT, vUV).rgb + c / 16., 1.); }`;
  const FS_DOF = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uRes; uniform float uFoc, uK;
float coc(float z){ float a = z < uFoc ? 1.7 * (uFoc / z - 1.) : 0.30 * (1. - uFoc / z); return clamp(max(a - 0.06, 0.) * uK, 0., 1.) * 0.0105; }
void main(){ vec4 c0 = textureLod(uT, vUV, 0.); float r0 = coc(c0.a); vec3 s = c0.rgb; float w = 1.; float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) * 6.283;
  for (int i = 1; i <= 40; i++){ float f = float(i) / 40., r = sqrt(f) * 0.0105, a = float(i) * 2.39996 + g; vec4 c = textureLod(uT, vUV + vec2(cos(a), sin(a) * uRes.x / uRes.y) * r, 0.); float k = coc(c.a); if (c.a > c0.a + 0.5) k = min(k, r0 * 1.0); float q = smoothstep(r - 0.0009, r + 0.0009, k); s += min(c.rgb, vec3(14.)) * q; w += q; } o = vec4(s / w, c0.a); }`;
  const FS_FINAL = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT, uBloom; uniform vec2 uRes; uniform float uFlash;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
void main(){ vec3 c = textureLod(uT, vUV, 0.).rgb + texture(uBloom, vUV).rgb * 0.075; c = aces(c * 1.55) + uFlash * vec3(1.0,0.93,0.8); float l = dot(c, vec3(0.3,0.55,0.15)); c = mix(vec3(l), c, 1.16); c = pow(clamp(c, 0., 1.), vec3(1./2.2)); c = mix(c, c*c*(3.-2.*c), 0.30); vec2 q = (vUV - 0.5) * vec2(1.0, 0.9); c *= 1. - 0.42 * smoothstep(0.36, 0.85, length(q)); o = vec4(c, 1.); }`;
  const FS_COMP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uB; uniform vec2 uSz; void main(){ vec2 p = 0.375 / uSz; o = vec4((texture(uB, vUV + p*vec2(-1,-1)).rgb + texture(uB, vUV + p*vec2(1,-1)).rgb + texture(uB, vUV + p*vec2(-1,1)).rgb + texture(uB, vUV + p*vec2(1,1)).rgb) * 0.25, 1.); }`;

  let gl, W, H, RS; const PR = {}, B = {}, T = {}, F = {};
  function prog(vs, fs) { const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }; const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; } return { p, u }; }
  function set(pr, o) { for (const k in o) { const e = pr.u[k]; if (!e) continue; const [l, t] = e, v = o[k]; if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.INT) gl.uniform1i(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); } }
  let unit = 0; function tex(pr, name, t) { if (!pr.u[name]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform1i(pr.u[name][0], unit++); }
  function use(pr) { gl.useProgram(pr.p); unit = 0; return pr; }
  function mkTex(w, h, int, fmt, type, fil, data = null, wrap) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, fmt, type, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fil); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fil); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ?? gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return { t, w, h }; }
  function fbo(t, depth) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0); if (depth) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, t.w, t.h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); } return { f, w: t.w, h: t.h }; }
  const target = (f) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.f : null); gl.viewport(0, 0, f ? f.w : gl.canvas.width, f ? f.h : gl.canvas.height); };
  function geo(m, inst) { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 44, o); });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); const g = { vao, n: m.idx.length };
    if (inst) { g.all = inst; g.ibuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, g.ibuf); g.arr = new Float32Array(inst.length * 6); gl.bufferData(gl.ARRAY_BUFFER, g.arr.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(4, 1); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 2, gl.FLOAT, false, 24, 16); gl.vertexAttribDivisor(5, 1); g.count = 0; }
    gl.bindVertexArray(null); return g; }
  function fill(g, keep) { let n = 0; for (const e of g.all) if (keep(e)) g.arr.set(e, n++ * 6); g.count = n; gl.bindBuffer(gl.ARRAY_BUFFER, g.ibuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.arr.subarray(0, n * 6)); }
  const quad = () => { gl.bindVertexArray(B.quad); gl.drawArrays(gl.TRIANGLES, 0, 3); };


  async function init(canvas, scale = 1) {
    canvas.width = 1080; canvas.height = 1920; gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
    W = Math.round(1080 * scale); H = Math.round(1920 * scale); RS = scale;
    B.quad = gl.createVertexArray(); gl.bindVertexArray(B.quad); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    Object.assign(PR, { mesh: prog(VS, FS), sky: prog(VQ, FS_SKY), lm: prog(VS_LM, FS_LM), pt: prog(VS_PT, FS_PT), down: prog(VQ, FS_DOWN), up: prog(VQ, FS_UP), dof: prog(VQ, FS_DOF), final: prog(VQ, FS_FINAL), comp: prog(VQ, FS_COMP) });
    for (const k of ['terrain', 'dog', 'ballTop', 'ballBot', 'base', 'cap', 'sign', 'creature', 'crEyes']) B[k] = geo(S[k]);
    B.pineN = geo(S.PINE[0], S.pineN); B.pineF = geo(S.PINE[2], S.pineF); B.grass = geo(S.BLADE, S.grass); B.flower = geo(S.FLOWER, S.flowers); B.fL = geo(S.ballLo, S.FIELD[0]); B.fR = geo(S.ballLo, S.FIELD[1]); B.fLn = geo(S.ballMid, S.FIELD[0].slice(0, NEAR)); B.fRn = geo(S.ballMid, S.FIELD[1].slice(0, NEAR));
    { B.pts = gl.createVertexArray(); gl.bindVertexArray(B.pts); const a = new Float32Array(900 * 4); for (let i = 0; i < a.length; i++) a[i] = S.rnd(); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); }
    const HF = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], half = (d) => [Math.round(W / d), Math.round(H / d)], L8 = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    T.hdr = mkTex(W, H, ...HF, gl.LINEAR); F.hdr = fbo(T.hdr, true); T.dof = mkTex(W, H, ...HF, gl.LINEAR); F.dof = fbo(T.dof); T.lm = mkTex(LM.w * 4, LM.h * 4, ...HF, gl.LINEAR); F.lm = fbo(T.lm);
    T.bl = [2, 4, 8, 16, 32, 64].map((d) => mkTex(...half(d), ...HF, gl.LINEAR)); F.bl = T.bl.map((t) => fbo(t)); T.bu = [2, 4, 8, 16, 32].map((d) => mkTex(...half(d), ...HF, gl.LINEAR)); F.bu = T.bu.map((t) => fbo(t)); T.out = mkTex(W, H, ...L8, gl.LINEAR); F.out = fbo(T.out);
    T.signs = ['B', 'NO B'].map((s) => { const c = document.createElement('canvas'); c.width = 512; c.height = 230; const g = c.getContext('2d'); g.font = '900 210px "Inter Display"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = s === 'B' ? '#ff4f86' : '#6fc3ff'; g.fillText(s, 256, 122); const t = mkTex(512, 230, ...L8, gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); return t; });
    { const N = 2048, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, N, N); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); T.sh = { t, w: N, h: N }; const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); F.sh = { f, w: N, h: N };
      const e = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, e); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, 1, 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); T.shNo = { t: e }; }
    T.none = mkTex(1, 1, ...L8, gl.NEAREST);
  }
  function camera(t) { const c = P0.cam(t), L = M4.look(c.pos, c.target, [0, 1, 0]), pr = M4.persp(c.fov, W / H, 0.2, 9000), ty = Math.tan(c.fov / 2); return { ...c, L, VP: M4.mul(pr, L.m), tan: [ty * W / H, ty] }; }
  const project = (VP, p) => { const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [((VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w * 0.5 + 0.5) * 1080, (0.5 - (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w * 0.5) * 1920, w]; };
  const draw = (pr, g, o = {}) => { gl.bindVertexArray(g.vao); set(pr, { uModel: o.model ?? ID, uInst: g.all ? 1 : 0 }); if (g.all) { if (g.count) gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0, g.count); } else gl.drawElements(gl.TRIANGLES, o.n ?? g.n, gl.UNSIGNED_INT, (o.i0 ?? 0) * 4); };

  // Pixel : pose = { x, y, z, ry, squash, tilt, sit, tail, trem }
  function dogDraw(pr, t, o) {
    const base = M4.mul(M4.trs(o.x + (o.trem ?? 0) * 0.012 * Math.sin(t * 71), o.y, o.z, o.ry ?? 0, o.tilt ?? 0, 1 + (o.squash ?? 0) * 0.5, 1 - (o.squash ?? 0), 1 + (o.squash ?? 0) * 0.5), ID), D = S.dog, vs = D.vs, seg = (n, m) => draw(pr, B.dog, { model: m, i0: D.parts[n][0], n: D.parts[n][1] });
    const piv = (x, y, rz, ry = 0) => M4.mul(M4.mul(base, M4.trs(x, y, 0, ry, rz, 1, 1, 1)), M4.trs(-x, -y, 0, 0, 0, 1, 1, 1));
    seg('body', M4.mul(base, M4.trs(0, -0.04 - 0.1 * (o.sit ?? 0), 0, 0, 0, 1, 1, 1))); seg('tail', piv(-5 * vs, 6 * vs, 0.1, 0.55 * Math.sin(t * (o.tail ?? 6)))); const s = o.sit ?? 0, e = o.spread ?? 0;
    [['fl', 3.5, 0.30 * e - 0.2 * s], ['fr', 3.5, 0.30 * e - 0.2 * s], ['bl', -2.5, -0.30 * e + 0.7 * s], ['br', -2.5, -0.30 * e + 0.7 * s]].forEach(([n, x, a]) => seg(n, piv(x * vs, 3 * vs, a)));
  }
  const NEAR = 150; // les premières balles, vues de près, ont un maillage plus fin
  // les 20 000 balles : en vol, posées, allumées (capture) ou éteintes (raté)
  function field(t) {
    const T0 = P0.T, back = clamp((t - T0.rewind) / 0.95), n = P0.N; const G = [B.fL, B.fR], Gn = [B.fLn, B.fRn], R = [P0.SIM.b, P0.SIM.n];
    G.forEach((g, s) => { let k = 0, kn = 0; const gn = Gn[s], Fd = S.FIELD[s]; if (t > T0.test && back < 1) for (let i = 0; i < n; i++) {
        const l = P0.landT(i), dur = 0.62, u = (t - l + dur) / dur; if (u <= 0) break; const [x, y, z] = Fd[i]; let px = x, py = y + S.R * 0.92, pz = z, st = 0, a = i * 2.399;
        if (u < 1) { const w = 1 - u; py += w * (7 + 5 * ((i * 0.618) % 1)) + 1.0 * u * w; px += -s * 0 + (s ? 1 : -1) * w * 1.6; pz += w * 5; a += w * 7; }
        else { const d = t - l; py += 0.28 * Math.abs(Math.sin(d * 13)) * Math.exp(-d * 9); const q = clamp((d - 0.16) / 0.12); st = R[s][i] ? q * (1 + 1.6 * Math.exp(-(d - 0.16) * 5) * (q > 0 ? 1 : 0)) : (q > 0.5 ? -1 : 0); if (R[s][i]) a += Math.sin(d * 16) * 0.3 * Math.exp(-d * 4); }
        if (back > 0) { const w = Math.pow(clamp(back * 1.5 - 0.5 * ((i * 0.618) % 1)), 2.2); py += w * 60; st *= 1 - 0.3 * back; if (w >= 1) continue; }
        const A = i < NEAR ? gn.arr : g.arr, j = (i < NEAR ? kn++ : k++) * 6; A[j] = px; A[j + 1] = py; A[j + 2] = pz; A[j + 3] = 1; A[j + 4] = st; A[j + 5] = a; }
      for (const [o, c] of [[g, k], [gn, kn]]) { o.count = c; gl.bindBuffer(gl.ARRAY_BUFFER, o.ibuf); if (c) gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.arr.subarray(0, c * 6)); } });
  }
  function render(t) {
    const cam = camera(t), T0 = P0.T, h = P0.hero(t), pr1 = P0.press(t); const [fx, , fz] = cam.L.f; const near = cam.pos[1] < 16;
    if (!B.pineN.count) { fill(B.pineN, () => true); fill(B.pineF, () => true); fill(B.grass, () => true); fill(B.flower, () => true); }
    field(t);
    const c0 = [0, 0.8, 0], Ls = M4.look(c0.map((x, i) => x + MOON[i] * 60), c0, [0, 1, 0]), LVP = M4.mul(M4.ortho(-9, 9, -9, 9, 5, 120), Ls.m), BPx = P0.BP[0];
    const bpos = [BPx + h.b.x, S.groundH(BPx, 0) + S.R * 0.94 + h.b.y, h.b.z ?? 0], gu = [T0.burst, T0.flyEnd, T0.burst2, T0.land3].filter((x) => x <= t).pop() ?? -9;
    const btn = (0.9 + 0.35 * Math.sin(t * 9)) * pr1, inHero = t < T0.test + 0.6 || t > T0.back - 0.1;
    const U = { uSun: MOON, uCam: cam.pos, uTime: t, uVP: cam.VP, uLVP: LVP, uGust: [BPx, 0, t - gu, 1.1 * Math.exp(-(t - gu) * 3.2)], uCF: cam.L.f, uCR: cam.L.s, uCU: cam.L.u, uTan: cam.tan, uRS: RS, uTint: [1, 1, 1], uGlowK: 0, uShort: 1 - 0.97 * sm((cam.pos[1] - 5) / 10) };
    const PLv = new Float32Array([-2.45, 1.25, 0.95, 5, bpos[0], bpos[1] + 0.35, bpos[2] + 0.35, 9, 2.45, 1.3, 1.0, 5]), PCv = new Float32Array([0.75 * btn, 0.11 * btn, 0.26 * btn, 7 * h.light, 4.6 * h.light, 2.8 * h.light, 0.16, 0.42, 0.85]);
    const lights = (p) => { if (p.u['uPL[0]']) gl.uniform4fv(p.u['uPL[0]'][0], PLv); if (p.u['uPC[0]']) gl.uniform3fv(p.u['uPC[0]'][0], PCv); };
    // la carte de lumière
    target(F.lm); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); let p = use(PR.lm); set(p, { uBox: [LM.x0, LM.z0, LM.w, LM.h], uSz: 22 });
    const TB = [1.0, 0.16, 0.34], TN = [0.12, 0.50, 1.0], lk = 0.42 * (1 - clamp((t - T0.rewind) / 0.5)), pts = (g) => { if (!g.count) return; if (!g.pvao) { g.pvao = gl.createVertexArray(); gl.bindVertexArray(g.pvao); gl.bindBuffer(gl.ARRAY_BUFFER, g.ibuf); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 2, gl.FLOAT, false, 24, 16); } gl.bindVertexArray(g.pvao); gl.drawArrays(gl.POINTS, 0, g.count); };
    set(p, { uTint: TB.map((x) => x * lk) }); pts(B.fL); pts(B.fLn); set(p, { uTint: TN.map((x) => x * lk) }); pts(B.fR); pts(B.fRn); gl.disable(gl.BLEND);
    const scene = (p, sh) => {
      if (!sh) { draw(p, B.terrain); draw(p, B.pineF); } draw(p, B.pineN); if (near && !sh) { draw(p, B.grass); draw(p, B.flower); }
      if (!sh) { set(p, { uTint: [2.5, 0.30, 0.62] }); draw(p, B.fL); draw(p, B.fLn); set(p, { uTint: [0.22, 1.15, 2.7] }); draw(p, B.fR); draw(p, B.fRn); }
      // les deux boutons et les deux Pixel : à gauche il appuie de toutes ses forces, à droite il ne touche à rien
      for (const s of [0, 1]) { const x = s ? 2.45 : -2.45, gy = S.groundH(x, 0.1), on = s ? 0 : pr1, mm = M4.trs(x, gy, 0.1, s ? -0.12 : 0.12, 0, 1, 1, 1); draw(p, B.base, { model: mm }); set(p, { uGlowK: 0.15 + 1.1 * btn * (1 - s) }); if (!sh) { gl.activeTexture(gl.TEXTURE0 + 6); gl.bindTexture(gl.TEXTURE_2D, T.signs[s].t); if (p.u.uSign) gl.uniform1i(p.u.uSign[0], 6); draw(p, B.sign, { model: mm }); } set(p, { uGlowK: 0.10 + 0.5 * btn * (1 - s), uTint: [s ? -1 : 1, 1, 1] }); draw(p, B.cap, { model: M4.trs(x, gy - 0.13 * on, 0.1, 0, 0, 1, 1, 1) }); set(p, { uGlowK: 0, uTint: [1, 1, 1] }); }
      const gy = S.groundH(-2.45, 0.1), sad = h.sad, push = pr1, hop = !push ? 0 : 0;
      dogDraw(p, t, { x: -2.5, y: gy + 0.74 - 0.13 * push + hop, z: 0.1, ry: -0.18 - 0.25 * (1 - push), squash: push ? 0.10 + 0.03 * Math.sin(t * 19) : 0, trem: push && !sad ? 1 : 0, tilt: push ? -0.06 : 0.10, spread: push, tail: sad ? 2 : 11, sit: 0 });
      dogDraw(p, t + 3, { x: 3.55, y: S.groundH(3.55, 0.5) + 0.12, z: 0.7, ry: Math.PI + 0.35, sit: 1, tilt: 0.3, tail: 3 });
      // la balle du premier plan, la créature
      if (h.b.on) { const yaw = 0.16, mm = M4.trs(bpos[0], bpos[1], bpos[2], yaw, -h.b.roll - h.b.spin, 1, 1, 1); set(p, { uGlowK: 0.5 + 0.5 * Math.sin(t * 8) + 2 * h.light }); draw(p, B.ballBot, { model: mm }); draw(p, B.ballTop, { model: M4.mul(mm, M4.mul(M4.trs(0, 0, -S.R, 0, 0, 1, 1, 1), M4.mul(rotX(-h.b.open * 1.7), M4.trs(0, 0, S.R, 0, 0, 1, 1, 1)))) }); set(p, { uGlowK: 0 }); }
      if (h.c.s > 0.02) { const s = h.c.s * 0.92, x = BPx + h.c.x + 0.02, mm = M4.trs(x, S.groundH(x, 0) + h.c.hop, 0, 0.12 - (h.c.x > 0 ? -1.1 : 0), 0.05 * Math.sin(t * 6), s * (1 - 0.12 * h.c.hop), s * (1 + 0.2 * h.c.hop), s); draw(p, B.creature, { model: mm }); draw(p, B.crEyes, { model: mm }); }
    };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE);
    const bindAll = (p, no) => { tex(p, 'uLight', no ? T.none : T.lm); tex(p, 'uShadow', no ? T.shNo : T.sh); };
    target(F.sh); gl.clear(gl.DEPTH_BUFFER_BIT); p = use(PR.mesh); set(p, { ...U, uVP: LVP, uCam: c0 }); bindAll(p, true); lights(p); scene(p, true);
    target(F.hdr); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); p = use(PR.sky); set(p, U); bindAll(p); quad(); gl.enable(gl.DEPTH_TEST);
    p = use(PR.mesh); set(p, U); bindAll(p); lights(p); scene(p, false);
    p = use(PR.pt); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); bindAll(p); set(p, { ...U, uKind: 0 }); gl.bindVertexArray(B.pts); gl.drawArrays(gl.POINTS, 0, 160);
    for (const b of [T0.burst, T0.burst2]) if (t > b && t < b + 1.6) { set(p, { uKind: 1, uAge: t - b, uOrg: [BPx, 0.5, 0] }); gl.drawArrays(gl.POINTS, 200, 420); } gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    const foc = Math.hypot(cam.pos[0] - BPx, cam.pos[1] - 0.5, cam.pos[2]), kd = clamp(1.25 - foc / 14); let src = T.hdr;
    if (kd > 0.02) { target(F.dof); p = use(PR.dof); tex(p, 'uT', T.hdr); set(p, { uRes: [W, H], uFoc: foc, uK: 0.95 * kd }); quad(); src = T.dof; }
    let sr = src; T.bl.forEach((b, i) => { target(F.bl[i]); p = use(PR.down); tex(p, 'uT', sr); set(p, { uPx: [1 / sr.w, 1 / sr.h], uThr: i ? 0 : 0.7 }); quad(); sr = b; }); let low = T.bl[5]; for (let i = 4; i >= 0; i--) { target(F.bu[i]); p = use(PR.up); tex(p, 'uT', T.bl[i]); tex(p, 'uLow', low); set(p, { uPx: [1 / low.w, 1 / low.h] }); quad(); low = T.bu[i]; }
    target(F.out); p = use(PR.final); tex(p, 'uT', src); tex(p, 'uBloom', T.bu[0]); const fl = [T0.burst, T0.burst2].map((b) => (t >= b ? 0.32 * Math.exp(-(t - b) * 16) : 0)); set(p, { uRes: [W, H], uFlash: Math.max(...fl) }); quad();
    target(null); p = use(PR.comp); tex(p, 'uB', T.out); set(p, { uSz: [W, H] }); quad(); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return { project: (q) => project(cam.VP, q), ball: bpos };
  }
  const rotX = (a) => new Float32Array([1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1]);
  window.ENGINE = { init, render };
})();
