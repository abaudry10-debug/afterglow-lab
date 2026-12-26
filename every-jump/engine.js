// Le moteur des versions 6 à 20, écrit de zéro en WebGL2. Un seul programme de matières : chaque version ajoute une étape (`uV >= n`).
//   6 volumes sans lumière · 7 soleil · 8 ombres portées · 9 relief · 10 roche et sols · 11 eau (vagues, reflets, écume) · 12 arbres
//   13 herbe · 14 coucher de soleil (HDR, courbe filmique) · 15 nuages volumétriques · 16 brume, rayons, halo · 17 fleurs et pétales
//   18 îles volantes et cascades · 19 château, montgolfières, oiseaux · 20 caméra (ouverture, profondeur de champ, étalonnage)
// L'onde qui part des pattes compose deux versions : le monde d'avant dehors, celui d'après dedans.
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
  const DAY = norm([-0.62, 0.62, 0.42]), DUSK = norm([0.978, 0.150, 0.050]);

  const COMMON = `precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler2D;
uniform int uV; uniform vec3 uSun, uCam; uniform float uTime; uniform sampler2D uClouds;
const float PI = 3.14159265, WY = ${S.WY.toFixed(1)};
float h11(float n){ return fract(sin(n) * 43758.5453); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y), mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm2(vec2 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
float fbm3(vec3 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++){ s += a*n3(p); p = p*2.03 + 5.1; a *= .5; } return s; }
const vec3 DUSKC = vec3(3.3, 1.72, 0.80) * 1.5;
// le ciel (sans nuages) : plat, puis dégradé de jour, puis coucher de soleil
vec3 skyBase(vec3 d){
  float h = max(d.y, 0.0), mu = dot(d, uSun);
  if (uV < 9) return mix(vec3(0.66,0.85,0.95), vec3(0.10,0.30,0.80), smoothstep(-0.05, 0.62, d.y));
  if (uV < 14) return mix(vec3(0.62,0.80,0.93), vec3(0.09,0.27,0.72), pow(smoothstep(0.0, 0.8, h), 0.7));
  float az = clamp(dot(normalize(d.xz + 1e-5), normalize(uSun.xz)) * 0.5 + 0.5, 0., 1.);
  vec3 zen = vec3(0.035,0.085,0.30), mid = mix(vec3(0.13,0.17,0.43), vec3(0.52,0.30,0.42), az), hor = mix(vec3(0.62,0.33,0.36), vec3(1.22,0.47,0.16), pow(az, 2.5));
  vec3 c = mix(hor, mid, smoothstep(0.02, 0.27, h)); c = mix(c, zen, smoothstep(0.16, 0.80, h));
  float g = max(mu, 0.);
  c += vec3(1.5,0.60,0.20) * pow(g, 9.) * 0.26 + vec3(2.4,1.25,0.5) * pow(g, 160.) * 0.9;
  return c;
}
vec4 cloudsAt(vec3 d){ return textureLod(uClouds, vec2(atan(d.z, d.x) / (2.*PI) + 0.5 + uTime * 0.00035, sqrt(clamp(d.y, 0., 1.) / 0.94)), 0.); }
vec3 sky(vec3 d){
  vec3 c = skyBase(d); float mu = dot(d, uSun);
  if (uV >= 14) c += vec3(60.,36.,15.) * smoothstep(0.99945, 0.99975, mu);
  else if (uV >= 9) { c += vec3(0.5,0.45,0.35) * pow(max(mu,0.), 40.); float w = smoothstep(0.52, 0.72, fbm2(d.xz / (max(d.y,0.) + 0.25) * 2.2 + 4., 4)) * smoothstep(0.03, 0.2, d.y); c = mix(c, vec3(0.97), w * 0.8); }
  if (uV >= 15 && d.y > 0.) { vec4 k = cloudsAt(d); c = c * k.a + k.rgb; }
  return c;
}
// l'air : la distance bleuit, puis (16) une vraie brume, plus dense près de l'eau
vec3 air(vec3 col, vec3 p){
  if (uV < 9) return col;
  vec3 v = p - uCam; float L = length(v); vec3 d = v / L;
  vec3 hz = min(skyBase(normalize(vec3(d.x, 0.035, d.z))), vec3(1.35,0.58,0.26));
  if (uV < 14) return mix(col, hz, 1. - exp(-L / 2600.));
  float f = 1. - exp(-L / (uV >= 16 ? 1050. : 1300.));
  vec3 fc = hz * (uV >= 16 ? 0.80 : 0.72);
  col = mix(col, fc, f);
  if (uV >= 16) {
    float H = 7.5, a = uCam.y - WY, b = p.y - WY, dy = b - a; float dens = 0.0046 * (0.65 + 0.7 * n3(vec3(p.x * 0.02 - uTime * 0.12, p.y * 0.05, p.z * 0.02)));
    float od = dens * L * (abs(dy) < 0.01 ? exp(-a / H) : H * (exp(-a / H) - exp(-b / H)) / dy);
    float m = 1. - exp(-max(od, 0.)); float mu = max(dot(d, uSun), 0.);
    col = mix(col, hz * 0.72 + vec3(1.4,0.60,0.24) * (0.08 + 0.16 * pow(mu, 6.)), m * 0.92);
  }
  return col;
}
`;
  const VS = COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aM; layout(location=4) in vec4 iP; layout(location=5) in vec2 iR;
uniform mat4 uVP, uModel; uniform float uMirror, uInst; uniform vec4 uGust; uniform vec3 uDogP, uCR, uCU; uniform float uShadowPass;
out vec3 vW, vN, vC, vO; out vec2 vM; out float vR;
void main(){
  vec3 p = aP, n = aN; int m = int(aM.x + 0.5); vO = aP; vR = iR.y;
  if (uInst > 0.5) {
    float c = cos(iR.x), s = sin(iR.x);
    if (m == 11) p = vec3(aP.x * 0.026 * (0.8 + 0.5 * iR.y), aP.y * iP.w, 0.); else p *= iP.w;
    p = vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); n = vec3(c*n.x + s*n.z, n.y, -s*n.x + c*n.z);
    vec3 b = iP.xyz;
    if (m == 11 || m == 12) { // le vent, le souffle de l'atterrissage, Pixel qui passe
      float u = m == 11 ? aP.y * aP.y : min(aP.y, 1.) * min(aP.y, 1.); float hh = iP.w;
      float w = 0.55 * (n2(b.xz * 0.45 - vec2(uTime * 1.9, uTime * 0.4)) - 0.35) + 0.12 * sin(uTime * 5. + iR.y * 40. + b.x * 2.);
      vec2 lean = vec2(-1.0, 0.25) * w + (m == 11 ? 0.42 : 0.1) * vec2(cos(iR.y * 57.), sin(iR.y * 57.));
      vec2 g = b.xz - uGust.xy; float gr = length(g), rg = uGust.z * 9.; lean += normalize(g + 1e-4) * uGust.w * 1.5 * exp(-pow((gr - rg) * 1.1, 2.));
      vec2 q = b.xz - uDogP.xz; float dq = length(q * vec2(0.75, 1.3)); lean += normalize(q + 1e-4) * 1.1 * smoothstep(0.75, 0.1, dq) * step(abs(uDogP.y - b.y), 0.5);
      p.xz += lean * u * hh * 0.75; p.y *= 1. - 0.25 * min(dot(lean, lean), 1.6) * u;
      if (m == 11) n = normalize(vec3(-lean.x * 0.4, 1., -lean.y * 0.4) + 0.35 * vec3(s, 0., c));
    }
    p += b;
    if (m == 4 || m == 8) { float k = m == 4 ? 0.035 : 0.010 * (p.y - b.y); p.x += k * sin(uTime * 1.7 + p.x * 1.3 + p.y) ; p.z += k * cos(uTime * 1.3 + p.z * 1.7); }
  } else if (m == 14) { p = aP + (uCR * aN.x + uCU * aN.y) * aN.z * (0.9 + 0.12 * sin(uTime * 1.6 + aC.z * 20.)); n = vec3(0., 1., 0.); }
  else { p = (uModel * vec4(aP, 1.)).xyz; n = mat3(uModel) * aN; }
  if (uMirror > 0.5) { p.y = 2. * WY - p.y; }
  vW = p; vN = n; vC = aC; vM = aM;
  gl_Position = uVP * vec4(p, 1.);
}`;
  const FS = COMMON + `
in vec3 vW, vN, vC, vO; in vec2 vM; in float vR; layout(location=0) out vec4 o;
uniform float uMirror, uDown; uniform sampler2DShadow uShadow; uniform mat4 uLVP; uniform sampler2D uRefl, uShore; uniform vec2 uRes; uniform vec3 uTint; uniform vec3 uDogP;
float shadowAt(vec3 p, vec3 n){
  if (uV < 8) return 1.;
  vec4 l = uLVP * vec4(p + n * 0.05, 1.); vec3 s = l.xyz * 0.5 + 0.5;
  if (any(lessThan(s.xy, vec2(0.005))) || any(greaterThan(s.xy, vec2(0.995))) || s.z > 1.) return 1.;
  float r = 0., g = h21(gl_FragCoord.xy) * 6.283; mat2 R = mat2(cos(g), sin(g), -sin(g), cos(g));
  for (int i = 0; i < 7; i++){ float f = float(i) + 0.5; r += texture(uShadow, vec3(s.xy + R * vec2(cos(f*2.4), sin(f*2.4)) * sqrt(f/7.) * 0.0011, s.z - 0.0009)); }
  float e = max(abs(s.x - 0.5), abs(s.y - 0.5)); return mix(r / 7., 1., smoothstep(0.42, 0.495, e));
}
vec3 bumpN(vec3 N, float h, float k){ vec3 dx = dFdx(vW), dy = dFdy(vW); vec3 r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * N - k * g); }
void main(){
  int m = int(vM.x + 0.5); float ao = vM.y;
  vec3 W = vW; if (uMirror > 0.5) { if (W.y > WY) discard; W.y = 2.*WY - W.y; }
  vec3 V = normalize(uCam - vW), d = -V; float dist = length(uCam - vW);
  vec3 N = normalize(vN), alb = vC; float gloss = 0., trans = 0., emi = 0.;
  if (m == 4) { if (uV < 9) discard; float r = dot(vC.xy, vC.xy), a = atan(vC.y, vC.x); if (r > 0.55 + 0.4 * abs(sin(a * 2.5))) discard; alb = mix(vec3(0.80,0.24,0.36), vec3(0.95,0.60,0.66), vC.z) * (0.85 + 0.3 * vR); alb = mix(alb, vec3(0.98,0.85,0.86), smoothstep(0.75, 1., vC.z)); trans = 0.75; ao = ao * ao; }
  else if (m == 8) { float u = vC.x, k = vC.y; if (k < 4.) { float edge = abs(k), f = fract(u * 15. - edge * 1.6); if (edge > 0.18 && (f < 0.30 + 0.45 * edge)) discard; } alb = mix(vec3(0.018,0.060,0.030), vec3(0.065,0.145,0.045), clamp(u * 0.8 + vR * 0.35, 0., 1.)); if (k > 4.) alb *= 0.45 + 1.1 * n3(W * vec3(2.2, 1.1, 2.2)); trans = 0.35; }
  else if (m == 11) { alb = mix(vec3(0.035,0.115,0.020), vec3(0.17,0.36,0.070), vC.x * (0.75 + 0.5 * vR)); alb = mix(alb, vec3(0.50,0.44,0.14), smoothstep(0.80, 1., vR) * vC.x * 0.8); trans = 0.62; }
  else if (m == 12) { vec3 pc = vR < 0.34 ? vec3(0.95,0.93,0.90) : vR < 0.58 ? vec3(0.62,0.20,0.72) : vR < 0.8 ? vec3(0.95,0.32,0.42) : vec3(0.98,0.62,0.10); alb = vC.x < 0.5 ? vec3(0.06,0.18,0.03) : vC.x < 1.5 ? pc * (0.62 + 0.38 * vC.y) : vec3(0.98,0.66,0.08); trans = 0.7; }
  else if (m == 1) { // la roche : des strates, des fissures, de la mousse en haut
    if (uV >= 10) { float s = fbm3(W * vec3(0.9, 2.6, 0.9), 4), t = fbm3(W * vec3(3.2, 5., 3.2) + 9., dist < 60. ? 4 : 2); float crack = smoothstep(0.10, 0.0, abs(fbm3(W * vec3(1.3, 0.5, 1.3) + 3., 3) - 0.45)) * smoothstep(0.35, 0.7, t); vec3 a = mix(vec3(0.17,0.125,0.10), vec3(0.46,0.36,0.28), s * 1.25 - 0.1); alb = a * (0.55 + 0.8 * t) * (1. - 0.45 * crack);
      float moss = smoothstep(0.62, 0.35, vC.x * 0.9 + (t - 0.5) * 1.1 + (s - 0.5) * 0.7); alb = mix(alb, vec3(0.085,0.17,0.035) * (0.6 + 0.9 * t), moss); float wet = smoothstep(1.3, 0.1, W.y - WY + (t - 0.5)); alb *= 1. - 0.6 * wet; gloss = wet * 0.6; N = bumpN(N, s * 0.24 + t * 0.10 - crack * 0.05, 1.); } else alb = vec3(0.32,0.17,0.09); }
  else if (m == 2) { float t = fbm2(W.xz * 2.6, 4), f = fbm2(W.xz * 14., 3); alb = mix(vec3(0.07,0.17,0.03), vec3(0.21,0.36,0.07), t) * (0.6 + 0.8 * f); float path = exp(-W.z * W.z * 4.5) * (uV >= 13 ? 0.75 : 0.9) * smoothstep(0.30, 0.55, t + 0.15); if (dist < 60.) alb = mix(alb, vec3(0.34,0.23,0.13) * (0.5 + 0.9 * f), path); N = bumpN(N, f * 0.05 + t * 0.05, 1.); }
  else if (m == 3) { // le relief : prairie, forêt, pierrier, neige selon l'altitude et la pente
    float sl = N.y; float s = fbm3(W * 0.022, 4), t = fbm3(W * vec3(0.12, 0.2, 0.12), uV >= 10 ? 5 : 2);
    vec3 meadow = mix(vec3(0.07,0.17,0.035), vec3(0.17,0.29,0.06), s), rock = mix(vec3(0.17,0.15,0.15), vec3(0.42,0.37,0.34), t);
    if (uV < 10) { alb = W.y > 95. + 40. * s ? vec3(0.88,0.92,0.98) : (sl < 0.74 ? vec3(0.34,0.36,0.42) : vec3(0.13,0.33,0.09)); if (W.y < WY + 1.2) alb = vec3(0.62,0.52,0.32); }
    else { alb = mix(rock, meadow * (0.5 + t), smoothstep(0.70, 0.84, sl + (t - 0.5) * 0.25) * smoothstep(125., 70., W.y + 40. * (t - 0.5))); alb = mix(alb, vec3(0.80,0.85,0.93), smoothstep(0.50, 0.68, sl + (t - 0.5) * 0.35) * smoothstep(85., 135., W.y + 70. * (s - 0.5) + 30. * (t - 0.5))); alb = mix(alb, vec3(0.30,0.25,0.17) * (0.6 + 0.7 * t), smoothstep(2.6, 0.8, W.y - WY + 2. * (t - 0.5))); N = bumpN(N, t * 3.2 + s * 6., smoothstep(1800., 200., dist)); } }
  else if (m == 5) { alb *= 0.6 + 0.9 * fbm3(vO * vec3(9., 3., 9.), 3); if (uV >= 10) N = bumpN(N, fbm3(vO * vec3(16., 4., 16.), 2) * 0.02, 1.); }
  else if (m == 6) { gloss = uV >= 10 ? 0.45 : 0.; }
  else if (m == 7) { o = vec4(uV >= 14 ? vec3(0.35, 2.4, 3.0) * 1.6 : pow(vC, vec3(0.8)), dist); return; }
  else if (m == 9) { float r = length(vO.xz); float star = smoothstep(0.02, 0., r - 0.10 - 0.045 * cos(atan(vO.z, vO.x) * 5.)); alb *= uV >= 7 ? mix(0.62, 1.0, max(star, smoothstep(0.215, 0.235, r))) : 1.; if (uV >= 14) alb *= vec3(0.80,0.62,0.55); gloss = uV >= 7 ? 0.7 : 0.; emi = uV >= 14 ? 0.08 : 0.45; }
  else if (m == 10) { float st = floor(vC.x * 16.); vec3 A = uTint, B = vec3(0.92,0.86,0.76); float z = step(0.5, fract((vC.x * 16. + 3. * abs(fract(vC.y * 3.) - 0.5)) * 0.5)); alb = mix(A, B, z); alb = mix(alb, A * 0.6, step(vC.y, 0.16)); trans = 0.5; emi = uV >= 14 ? 0.25 * smoothstep(0.6, 0.0, vC.y) : 0.; N = normalize(N + 0.25 * vec3(-sin(vC.x*6.283*1.), 0., 0.) * sin(vC.x * 16. * 6.283)); }
  else if (m == 15) { float b = step(0.08, fract(W.y * 1.1)) ; alb *= (0.75 + 0.4 * n3(W * vec3(2., 4., 2.))) * (0.8 + 0.2 * b); vec2 w = vec2(atan(N.z, N.x) * 2.2 + (abs(N.x) > 0.9 || abs(N.z) > 0.9 ? (W.x + W.z) * 0.45 : 0.), W.y * 0.32); vec2 f = fract(w) - 0.5; float win = step(abs(f.x), 0.13) * step(abs(f.y), 0.24) * step(0.35, h21(floor(w))) * step(abs(N.y), 0.3); if (win > 0.5) { o = vec4(air(vec3(4.2, 2.1, 0.7) * 0.9, vW), dist); return; } }
  if (m == 13) { // la cascade
    float u = vC.x, y = vC.y, k = vC.z; float s = n2(vec2(u * 7. + vM.y * 40., y * 1.1 - uTime * 4.2)) * 0.6 + n2(vec2(u * 17., y * 2.6 - uTime * 7.)) * 0.4; float a = smoothstep(1., 0.55, abs(u) + 0.35 * (s - 0.4) + 0.2 * k) * smoothstep(0.18, 0.55, s + 0.32 * (1. - k)); vec3 c = mix(vec3(0.36,0.42,0.56), vec3(1.5,1.12,0.92), s); o = vec4(air(c, vW), a * 0.92); return; }
  if (m == 14) { float r = length(vC.xy); float a = smoothstep(1., 0.1, r) * (0.35 + 0.5 * n2(vC.xy * 2.5 + vec2(vC.z * 30., -uTime * 0.6))); o = vec4(air(vec3(1.25,0.92,0.80), vW), a * 0.42); return; }
  if (uV < 7) { alb *= mix(vec3(0.80), vec3(1.), step(0.3, N.y)); if (abs(N.x) > 0.6) alb *= 0.86; o = vec4(alb, dist); return; } // 6 : des volumes, sans lumière
  if (!gl_FrontFacing && (m == 4 || m == 11 || m == 12 || m == 8)) { if (m == 12) N = N; }
  float sh = shadowAt(W, normalize(vN)); float nl = dot(N, uSun); if (m == 4) nl = nl * 0.6 + 0.4;
  vec3 c;
  if (uV < 14) { // le jour
    vec3 L = vec3(1.16,1.08,0.92) * max(nl, 0.) * sh + mix(vec3(0.13,0.15,0.15), vec3(0.20,0.27,0.40), 0.5 + 0.5 * N.y) * (uV >= 9 ? ao : 1.);
    c = alb * L + alb * trans * vec3(0.5,0.55,0.3) * max(-dot(d, uSun) * 0. + 0.25, 0.) * sh;
    if (gloss > 0.) c += vec3(0.9) * pow(max(dot(N, normalize(uSun + V)), 0.), 40.) * gloss * sh;
  } else { // le soir : soleil rasant, ciel violet, lumière qui traverse feuilles et pétales
    float lit = sh; if (m == 3) lit = smoothstep(-0.02, 0.16, dot(normalize(vN), uSun));
    vec3 amb = mix(vec3(0.30,0.19,0.17), vec3(0.36,0.36,0.62), 0.5 + 0.5 * N.y) * 0.86 + vec3(0.55,0.27,0.14) * max(N.x, 0.) * 0.55 + vec3(0.20,0.15,0.20) * max(N.z, 0.);
    c = alb * (DUSKC * max(nl, 0.) * lit + amb * ao);
    if (trans > 0.) c += alb * DUSKC * trans * (0.20 + 0.85 * pow(max(dot(d, uSun), 0.), 3.)) * (0.25 + 0.75 * sh) * (0.25 + 0.75 * ao) * (m == 8 ? 0.35 : 0.72);
    if (gloss > 0.) { vec3 R = reflect(d, N); float F = 0.05 + 0.95 * pow(1. - max(dot(N, V), 0.), 5.); c += (m == 9 ? alb * 1.1 : vec3(F * 0.8)) * skyBase(normalize(vec3(R.x, abs(R.y) + 0.02, R.z))) * gloss * ao; c += (m == 9 ? alb : vec3(0.06)) * DUSKC * pow(max(dot(N, normalize(uSun + V)), 0.), 60.) * 7. * gloss * sh; }
    // le contre-jour dessine un liseré sur Pixel
    if (m == 6) { c *= 1.25; c += DUSKC * 0.22 * pow(1. - max(dot(N, V), 0.), 2.5) * (0.4 + 0.6 * sh) + alb * vec3(0.5,0.45,0.6) * max(dot(N, V), 0.); }
  }
  c += alb * emi * (uV >= 14 ? vec3(2.4,1.7,0.9) : vec3(1.));
  o = vec4(air(c, vW), dist);
}`;
  const FS_WATER = COMMON + `
in vec3 vW, vN, vC, vO; in vec2 vM; in float vR; layout(location=0) out vec4 o;
uniform sampler2D uRefl, uShore; uniform vec2 uRes; uniform sampler2DShadow uShadow; uniform mat4 uLVP;
float wav(vec2 p){ float t = uTime; float a = n2(p * 0.55 + vec2(t * 0.35, t * 0.12)) * 1.0 + n2(p * 1.3 - vec2(t * 0.42, -t * 0.25)) * 0.45 + n2(p * 3.1 + vec2(-t * 0.5, t * 0.7)) * 0.17 + n2(p * 7. + vec2(t * 0.9, t * 0.4)) * 0.055; return a; }
void main(){
  vec3 v = vW - uCam; float L = length(v); vec3 d = v / L, V = -d;
  if (uV < 11) { o = vec4(air(vec3(0.10,0.36,0.72), vW), L); return; }
  float k = 1. / (1. + L * 0.018); float e = 0.06 + L * 0.0012; vec2 p = vW.xz; float h0 = wav(p);
  vec3 N = normalize(vec3(-(wav(p + vec2(e, 0.)) - h0) / e * 0.13 * k, 1., -(wav(p + vec2(0., e)) - h0) / e * 0.13 * k));
  vec2 uv = gl_FragCoord.xy / uRes + N.xz * vec2(0.20, 0.30) * (0.35 + 0.65 * k); uv = clamp(uv, 0.002, 0.998);
  vec3 refl = textureLod(uRefl, uv, 0.).rgb;
  float F = 0.03 + 0.97 * pow(1. - max(dot(N, V), 0.), 5.);
  vec2 q = (vW.xz - vec2(${S.SH.x0}., ${S.SH.z0}.)) / vec2(${S.SH.w * S.SH.s}., ${S.SH.h * S.SH.s}.); float shore = 1.; if (all(greaterThan(q, vec2(0.))) && all(lessThan(q, vec2(1.)))) shore = textureLod(uShore, q, 0.).r;
  vec3 deep = uV < 14 ? vec3(0.015,0.10,0.17) : vec3(0.030,0.050,0.095), shal = uV < 14 ? vec3(0.06,0.34,0.36) : vec3(0.075,0.13,0.15);
  vec3 body = mix(shal, deep, smoothstep(0., 0.55, shore)) * (0.8 + 0.4 * h0);
  vec3 c = mix(body, refl, F * (uV < 14 ? 0.85 : 0.97));
  float sp = pow(max(dot(N, normalize(uSun + V)), 0.), uV < 14 ? 300. : 420.); if (uV >= 14) c += DUSKC * sp * 5.5; else c += vec3(1.) * sp * 1.4;
  float dd = shore * 6.; float line = smoothstep(0.30, 0.02, abs(fract(dd * 0.75 - uTime * 0.28) - 0.5 + (h0 - 0.8) * 0.5)) * smoothstep(1.5, 0.1, dd) * smoothstep(0.42, 0.7, n2(p * 2.3 + uTime * 0.2)); float foam = max(line * 0.7, smoothstep(0.22, 0.02, dd + (h0 - 0.8) * 0.45));
  c = mix(c, uV < 14 ? vec3(0.92) : vec3(0.52,0.38,0.38), foam * 0.7 * (1. - smoothstep(60., 160., L)));
  o = vec4(air(c, vW), L);
}`;
  const VQ = `layout(location=0) in vec2 aP; out vec2 vUV; void main(){ vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0., 1.); }`;
  const FS_SKY = COMMON + `in vec2 vUV; out vec4 o; uniform vec3 uCF, uCR, uCU; uniform vec2 uTan; uniform float uMirror;
void main(){ vec3 d = normalize(uCF + (vUV.x*2.-1.)*uTan.x*uCR + (vUV.y*2.-1.)*uTan.y*uCU); if (uMirror > 0.5) d.y = -d.y; o = vec4(sky(d), 9000.); }`;
  // les nuages : cuits une fois dans un panorama (marche dans une couche de bruit 3D, éclairée par le soleil rasant)
  const FS_CLOUD = COMMON + `in vec2 vUV; out vec4 o;
const float R0 = 60., B = 1.15, T = 2.9;
float dens(vec3 p, int oc){ float h = (p.y - B) / (T - B); if (h < 0. || h > 1.) return 0.; float cov = fbm2(p.xz * 0.17 + vec2(3.7, 1.3), 3); float th = 0.43 + 0.42 * h * h - (cov - 0.47) * 1.35 + 0.30 * smoothstep(0.90, 0.995, dot(normalize(p.xz), normalize(uSun.xz))) * smoothstep(26., 6., length(p.xz)) + 0.10 * smoothstep(0.90, 0.995, dot(normalize(p.xz), normalize(uSun.xz))); float n = fbm3(p * vec3(1.0, 1.25, 1.0) + 2., oc); return smoothstep(0., 0.13, n - th) * smoothstep(0., 0.10, h); }
void main(){
  float az = (vUV.x - 0.5) * 2. * PI, y = vUV.y * vUV.y * 0.94; vec3 d = vec3(cos(az) * sqrt(1. - y*y), y, sin(az) * sqrt(1. - y*y));
  float yy = max(d.y, 0.012); float t0 = B / (yy + 0.02), t1 = min(T / (yy + 0.02), t0 + 9.); // (+0,02 : la courbure rapproche l'horizon)
  vec3 dd = vec3(d.x, yy + 0.02, d.z); vec3 acc = vec3(0.); float Tr = 1.; const int N = 72; float st = (t1 - t0) / float(N); float j = h21(gl_FragCoord.xy);
  float mu = dot(d, uSun); float ph = 0.42 + 1.0 * pow(max(mu, 0.), 5.) + 1.2 * pow(max(mu, 0.), 60.);
  vec3 sl = normalize(uSun + vec3(0., 0.05, 0.));
  if (t0 < 60.) for (int i = 0; i < N; i++){ if (Tr < 0.02) break; vec3 p = dd * (t0 + (float(i) + j) * st); float q = dens(p, 6); if (q > 0.002) {
      float od = 0.; for (int k = 1; k <= 5; k++) od += dens(p + sl * 0.13 * float(k) * float(k) * 0.5, 3) * 0.13 * float(k);
      float l = exp(-od * 5.5) + 0.22 * exp(-od * 1.2); float h = (p.y - B) / (T - B); vec3 c = vec3(3.0,1.30,0.62) * l * ph * 1.0 + mix(vec3(0.27,0.17,0.30), vec3(0.15,0.17,0.38), h) * 0.8;
      float a = 1. - exp(-q * st * 13.); acc += Tr * a * c; Tr *= 1. - a; } }
  // au loin les nuages se fondent dans l'air de l'horizon ; quelques cirrus très hauts
  vec3 hz = skyBase(normalize(vec3(d.x, max(d.y, 0.03), d.z))); float f = exp(-t0 / 30.); acc = mix(hz * (1. - Tr), acc, f);
  vec2 cp = d.xz / (d.y + 0.12) * 1.1; float ci = smoothstep(0.45, 0.85, fbm2(cp * vec2(1.1, 3.2) + 0.8 * fbm2(cp * 1.7, 3), 5)) * smoothstep(0.08, 0.3, d.y) * 0.55; acc += Tr * ci * vec3(1.35,0.62,0.50) * (0.55 + 0.8 * pow(max(mu, 0.), 3.)); Tr *= 1. - ci * 0.5;
  o = vec4(acc, Tr);
}`;
  const VS_PT = COMMON + `layout(location=0) in vec4 aP; uniform mat4 uVP; uniform vec3 uDogP; uniform float uRS, uKind; out vec3 vK; out float vL;
void main(){ vec3 B = vec3(26., 9., 22.); vec3 v = uKind < 0.5 ? vec3(-1.7, -0.42, 0.35) : vec3(-0.25, 0.10, 0.1);
  vec3 q = aP.xyz * B + v * uTime + 0.55 * vec3(sin(uTime * 1.3 + aP.w * 40.), 0.5 * sin(uTime * 1.9 + aP.w * 70.), cos(uTime * 1.1 + aP.w * 55.)); vec3 c = uDogP + vec3(6., 2.0, -2.); vec3 p = mod(q - c + B * 0.5, B) - B * 0.5 + c;
  gl_Position = uVP * vec4(p, 1.); float w = gl_Position.w; gl_PointSize = clamp((uKind < 0.5 ? 95. : 46.) * (0.6 + 0.8 * aP.w) / max(w, 0.1), 1.5, 60.) * uRS; vK = vec3(aP.w, uTime * (2. + 3. * aP.w) + aP.w * 60., w); vL = smoothstep(1.2, 3.5, w) * smoothstep(WY + 0.2, WY + 1., p.y); }`;
  const FS_PT = COMMON + `in vec3 vK; in float vL; uniform float uKind; out vec4 o;
void main(){ vec2 q = gl_PointCoord * 2. - 1.; if (uKind < 0.5) { float c = cos(vK.y), s = sin(vK.y); q = mat2(c, s, -s, c) * q; q.y /= 0.35 + 0.65 * abs(sin(vK.y * 1.3)); float r = length(q * vec2(0.75, 1.)) + 0.25 * q.x; if (r > 0.62) discard; o = vec4(mix(vec3(1.5,0.62,0.70), vec3(2.0,1.15,1.05), vK.x) * 0.95, 0.95 * vL); }
  else { float r = dot(q, q); float a = exp(-r * 5.) * (0.5 + 0.5 * sin(vK.y)) * vL; o = vec4(vec3(3.2,1.9,0.7), a * 0.8); } }`;
  const FS_VOL = COMMON + `in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform sampler2DShadow uShadow; uniform mat4 uLVP; uniform vec3 uCF, uCR, uCU; uniform vec2 uTan;
void main(){ vec3 d = normalize(uCF + (vUV.x*2.-1.)*uTan.x*uCR + (vUV.y*2.-1.)*uTan.y*uCU); float L = min(textureLod(uT, vUV, 0.).a, 34.); float a = 0.; float j = h21(gl_FragCoord.xy); const int N = 30;
  for (int i = 0; i < N; i++){ float t = (float(i) + j) / float(N) * L; vec3 p = uCam + d * t; vec4 l = uLVP * vec4(p, 1.); vec3 s = l.xyz * 0.5 + 0.5; float v = (any(lessThan(s.xy, vec2(0.))) || any(greaterThan(s.xy, vec2(1.)))) ? 1. : texture(uShadow, s); a += v * exp(-max(p.y - WY, 0.) / 9.) * (0.5 + n3(p * 0.45 - vec3(uTime * 0.3, 0., 0.))); }
  float mu = max(dot(d, uSun), 0.); o = vec4(vec3(1.9,0.95,0.45) * a / float(N) * L * 0.0085 * (0.5 + 1.6 * pow(mu, 4.)), 1.); }`;
  const FS_RAYS = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uSunUV; uniform float uOn;
void main(){ vec2 d = uSunUV - vUV; float s = 0., w = 1., tw = 0.; float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5); for (int i = 0; i < 48; i++){ vec2 p = vUV + d * ((float(i) + j) / 48.); vec4 c = textureLod(uT, clamp(p, 0., 1.), 0.); vec2 q = (p - uSunUV) * vec2(0.5625, 1.); s += step(8000., c.a) * min(dot(c.rgb, vec3(0.3,0.5,0.2)), 6.) * exp(-dot(q, q) * 9.) * w; tw += w; w *= 0.972; } o = vec4(vec3(1.9,0.95,0.42) * s / tw * uOn, 1.); }`;
  const FS_DOWN = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uThr;
void main(){ vec3 c = vec3(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += min(textureLod(uT, vUV + vec2(i, j) * uPx, 0.).rgb, vec3(24.)) * (i == 0 && j == 0 ? 4. : (i == 0 || j == 0 ? 2. : 1.)); c /= 16.; if (uThr > 0.) { float l = dot(c, vec3(0.3,0.5,0.2)); c *= smoothstep(uThr, uThr * 2.6, l); } o = vec4(c, 1.); }`;
  const FS_UP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT, uLow; uniform vec2 uPx; void main(){ vec3 c = vec3(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(uLow, vUV + vec2(i, j) * uPx).rgb * (i == 0 && j == 0 ? 4. : (i == 0 || j == 0 ? 2. : 1.)); o = vec4(texture(uT, vUV).rgb + c / 16., 1.); }`;
  // profondeur de champ (20) : un disque de 40 échantillons, plus large loin du plan de netteté
  const FS_DOF = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uRes; uniform float uFoc, uK;
float coc(float z){ float a = z < uFoc ? 1.7 * (uFoc / z - 1.) : 0.30 * (1. - uFoc / z); return clamp(max(a - 0.06, 0.) * uK, 0., 1.) * 0.0105; }
void main(){ vec4 c0 = textureLod(uT, vUV, 0.); float r0 = coc(c0.a); vec3 s = c0.rgb; float w = 1.; float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) * 6.283;
  for (int i = 1; i <= 40; i++){ float f = float(i) / 40., r = sqrt(f) * 0.0105, a = float(i) * 2.39996 + g; vec4 c = textureLod(uT, vUV + vec2(cos(a), sin(a) * uRes.x / uRes.y) * r, 0.); float k = coc(c.a); if (c.a > c0.a + 0.5) k = min(k, r0 * 1.0); float q = smoothstep(r - 0.0009, r + 0.0009, k); s += min(c.rgb, vec3(14.)) * q; w += q; } o = vec4(s / w, c0.a); }`;
  const FS_FINAL = `precision highp float; precision highp int; in vec2 vUV; out vec4 o; uniform int uV; uniform sampler2D uT, uBloom, uVol, uRays; uniform float uTime, uExp; uniform vec2 uRes;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
void main(){ vec3 c = textureLod(uT, vUV, 0.).rgb;
  if (uV >= 16) c += texture(uVol, vUV).rgb + texture(uRays, vUV).rgb * 0.16 + texture(uBloom, vUV).rgb * 0.055;
  if (uV >= 14) { c = aces(c * uExp); float l = dot(c, vec3(0.3,0.55,0.15)); c = mix(vec3(l), c, uV >= 20 ? 1.20 : 1.12); }
  c = pow(clamp(c, 0., 1.), vec3(1./2.2));
  if (uV >= 14 && uV < 20) c = mix(c, c*c*(3.-2.*c), 0.28);
  if (uV >= 20) { c = mix(c, c*c*(3.-2.*c), 0.45); float l = dot(c, vec3(0.3,0.55,0.15)); c = mix(c * vec3(0.95,0.985,1.07), c * vec3(1.035,1.0,0.95), smoothstep(0.15, 0.7, l)); vec2 q = (vUV - 0.5) * vec2(1.05, 0.95); c *= 1. - 0.5 * smoothstep(0.32, 0.85, length(q)); }
  o = vec4(c, 1.); }`;
  // la composition : dehors la version d'avant, dedans celle d'après ; le front de l'onde plie l'image et brille
  const FS_COMP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uA, uB; uniform vec2 uC, uSz; uniform float uR, uOn, uG, uTime, uLow;
vec3 g4(sampler2D t, vec2 uv){ vec2 p = 0.375 / uSz; if (uSz.x < 1100.) return texture(t, uv).rgb; return (texture(t, uv + p*vec2(-1,-1)).rgb + texture(t, uv + p*vec2(1,-1)).rgb + texture(t, uv + p*vec2(-1,1)).rgb + texture(t, uv + p*vec2(1,1)).rgb) * 0.25; }
void main(){ vec2 q = (vUV - uC) * vec2(1080., 1920.); float d = length(q), e = d - uR; vec2 n = q / max(d, 1.); vec3 c;
  if (uOn < 0.5) c = g4(uB, vUV); else { float b = exp(-e*e / 3600.) * uG; vec2 uv = vUV - n / vec2(1080., 1920.) * b * 34.; c = e < 0. ? g4(uB, uv) : g4(uA, uv); vec3 gl = vec3(1.0, 0.90, 0.62); c += gl * uG * (exp(-abs(e) / 5.) * 1.0 + exp(-abs(e) / 42.) * 0.36 * (e < 0. ? 1. : 0.35)); }
  o = vec4(c, 1.); }`;

  let gl, W, H, RS, cv2, c2; const PR = {}, B = {}, T = {}, F = {};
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
    canvas.width = 1080; canvas.height = 1920; gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
    W = Math.round(1080 * scale); H = Math.round(1920 * scale); RS = scale; cv2 = document.createElement('canvas'); cv2.width = 1080; cv2.height = 1920; c2 = cv2.getContext('2d', { willReadFrequently: true });
    B.quad = gl.createVertexArray(); gl.bindVertexArray(B.quad); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    Object.assign(PR, { mesh: prog(VS, FS), water: prog(VS, FS_WATER), sky: prog(VQ, FS_SKY), cloud: prog(VQ, FS_CLOUD), pt: prog(VS_PT, FS_PT), vol: prog(VQ, FS_VOL), rays: prog(VQ, FS_RAYS), down: prog(VQ, FS_DOWN), up: prog(VQ, FS_UP), dof: prog(VQ, FS_DOF), final: prog(VQ, FS_FINAL), comp: prog(VQ, FS_COMP) });
    for (const k of ['boxes', 'toy', 'terrain', 'rocks', 'isles', 'falls', 'life', 'balloon', 'dog', 'coin', 'water']) B[k] = geo(S[k]);
    B.pineN = geo(S.PINE[0], S.pineInst); B.pineI = geo(S.PINE[1], S.islesPine); B.pineF = geo(S.PINE[2], S.pineFar); B.cherry = geo(S.CHERRY, S.cherryInst); B.cherryI = geo(S.CHERRY, S.islesCherry); B.grass = geo(S.BLADE, S.grass); B.flower = geo(S.FLOWER, S.flowers);
    { B.pts = gl.createVertexArray(); gl.bindVertexArray(B.pts); const a = new Float32Array(1600 * 4); for (let i = 0; i < a.length; i++) a[i] = S.rnd(); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); }
    const HF = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], half = (d) => [Math.round(W / d), Math.round(H / d)], L8 = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    T.hdr = mkTex(W, H, ...HF, gl.LINEAR); F.hdr = fbo(T.hdr, true); T.dof = mkTex(W, H, ...HF, gl.LINEAR); F.dof = fbo(T.dof); T.refl = mkTex(...half(2), ...HF, gl.LINEAR); F.refl = fbo(T.refl, true);
    T.vol = mkTex(...half(3), ...HF, gl.LINEAR); F.vol = fbo(T.vol); T.vol2 = mkTex(...half(3), ...HF, gl.LINEAR); F.vol2 = fbo(T.vol2); T.rays = mkTex(...half(4), ...HF, gl.LINEAR); F.rays = fbo(T.rays);
    T.bl = [2, 4, 8, 16, 32, 64].map((d) => mkTex(...half(d), ...HF, gl.LINEAR)); F.bl = T.bl.map((t) => fbo(t)); T.bu = [2, 4, 8, 16, 32].map((d) => mkTex(...half(d), ...HF, gl.LINEAR)); F.bu = T.bu.map((t) => fbo(t));
    T.out = [0, 1].map(() => mkTex(W, H, ...L8, gl.LINEAR)); F.out = T.out.map((t) => fbo(t)); T.flat = [0, 1].map(() => mkTex(1080, 1920, ...L8, gl.LINEAR));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); T.shore = mkTex(S.SH.w, S.SH.h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.LINEAR, S.SH.data);
    { const N = 3072, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, N, N); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); T.sh = { t, w: N, h: N }; const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); F.sh = { f, w: N, h: N };
      const e = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, e); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, 1, 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); T.shNo = { t: e }; }
    T.none = mkTex(1, 1, ...L8, gl.NEAREST);
    // la cuisson des nuages, par tuiles
    { const w = 4096, h = 640; T.clouds = mkTex(w, h, ...HF, gl.LINEAR, null, gl.REPEAT); const f = fbo(T.clouds); target(f); const p = use(PR.cloud); set(p, { uV: 15, uSun: DUSK, uCam: [0, 0, 0], uTime: 0 }); tex(p, 'uClouds', T.none); gl.disable(gl.DEPTH_TEST); gl.enable(gl.SCISSOR_TEST); const px = new Float32Array(4); if (!window.NOCLOUD) for (let x = 0; x < w; x += 512) { gl.scissor(x, 0, 512, h); quad(); gl.readPixels(x, 0, 1, 1, gl.RGBA, gl.FLOAT, px); await new Promise((r) => setTimeout(r)); } gl.disable(gl.SCISSOR_TEST); }
  }

  function camera(t) { const c = P0.cam(t), L = M4.look(c.pos, c.target, [0, 1, 0]), pr = M4.persp(c.fov, W / H, 0.25, 9000), ty = Math.tan(c.fov / 2); return { ...c, L, VP: M4.mul(pr, L.m), tan: [ty * W / H, ty] }; }
  const project = (VP, p) => { const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [(VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w * 0.5 + 0.5, (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w * 0.5 + 0.5, w]; };
  const draw = (pr, g, o = {}) => { gl.bindVertexArray(g.vao); set(pr, { uModel: o.model ?? ID, uInst: g.all ? 1 : 0 }); if (g.all) { if (g.count) gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0, g.count); } else gl.drawElements(gl.TRIANGLES, o.n ?? g.n, gl.UNSIGNED_INT, (o.i0 ?? 0) * 4); };

  function dogDraw(pr, t) {
    const d = P0.dog(t), sx = 1 + d.squash * 0.5, sy = 1 - d.squash, ph = d.stride * Math.PI, bob = d.air ? 0 : Math.abs(Math.sin(ph)) * 0.07 * d.run + 0.008 * Math.sin(t * 6) * (1 - d.run), tilt = d.air ? d.vy * 0.26 : 0.05 * Math.sin(ph * 2) * d.run + 0.34 * d.sit;
    const base = M4.mul(M4.trs(d.x, d.y + bob + 0.02 + 0.13 * d.sit, 0, -0.62 * d.sit - (d.turn ?? 0), tilt, sx, sy, sx), ID), D = S.dog, vs = D.vs, seg = (n, m) => draw(pr, B.dog, { model: m, i0: D.parts[n][0], n: D.parts[n][1] });
    seg('body', M4.mul(base, M4.trs(0, -0.02 - 0.12 * d.sit, 0, 0, 0, 1, 1, 1)));
    const piv = (x, y, rz, ry = 0) => M4.mul(M4.mul(base, M4.trs(x, y, 0, ry, rz, 1, 1, 1)), M4.trs(-x, -y, 0, 0, 0, 1, 1, 1));
    seg('tail', piv(-5 * vs, 6 * vs, 0.25 * Math.sin(ph * 2) * d.run, 0.6 * Math.sin(t * 13) * (1 - d.run)));
    [['fl', 3.5, 0], ['fr', 3.5, 0.35], ['bl', -2.5, Math.PI], ['br', -2.5, Math.PI + 0.35]].forEach(([n, x, o]) => { const f = n[0] === 'f'; const a = d.air ? (f ? 0.95 : -0.95) * (0.55 + 0.45 * d.vy) : Math.sin(ph * 1 + o) * 0.85 * d.run + (f ? -0.34 : 0.75) * d.sit; seg(n, piv(x * vs, 3 * vs, a)); });
  }
  function movers(pr, v, t) {
    P0.COINS.forEach((c, k) => { if (t < c.t) draw(pr, B.coin, { model: M4.mul(M4.trs(c.x, c.y + 0.06 * Math.sin(t * 4 + k), c.z, t * 4 + k, 0, 1, 1, 1), new Float32Array([1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1])) }); });
    dogDraw(pr, t);
  }
  function scene(pr, v, t, pass) { // pass : 'main' | 'refl' | 'shadow'
    const sh = pass === 'shadow';
    if (v < 10) draw(pr, B.boxes); else draw(pr, B.rocks);
    if (v < 9) draw(pr, B.toy); else if (!sh) draw(pr, B.terrain);
    if (v >= 12) { draw(pr, B.pineN); if (!sh) draw(pr, B.pineF); draw(pr, B.cherry); }
    if (v >= 13 && pass === 'main') draw(pr, B.grass); if (v >= 17 && pass === 'main') draw(pr, B.flower);
    if (v >= 18 && !sh) { draw(pr, B.isles); draw(pr, B.pineI); draw(pr, B.cherryI); }
    if (v >= 19 && !sh) {
      draw(pr, B.life); const C = [[0.62, 0.07, 0.08], [0.80, 0.36, 0.05], [0.10, 0.22, 0.50], [0.42, 0.10, 0.42]];
      S.BALLOONS.forEach(([x, y, z, r, c], i) => { set(pr, { uTint: C[c] }); draw(pr, B.balloon, { model: M4.trs(x + 0.4 * t * 0.5, y + 0.6 * Math.sin(t * 0.5 + i * 2), z, i + t * 0.05, 0.02 * Math.sin(t * 0.7 + i), r, r, r) }); });
      S.BIRDS.forEach((b) => { const s = t - 17, f = b.f ? [96 + s * 6.5, 11, -16 + s * 1.2] : [104 + s * 5, 9.5 + s * 0.35, 9 - s * 0.9]; const p = [f[0] + b.x, f[1] + b.y + 0.2 * Math.sin(t * 2 + b.ph), f[2] + b.z], w = Math.sin(t * 9 + b.ph) * 0.65 + 0.15; for (const e of [1, -1]) draw(pr, B.wing, { model: M4.mul(M4.trs(p[0], p[1], p[2], 0, 0, 1, 1, e), rotX(-w)) }); });
    }
    movers(pr, v, t);
  }
  const rotX = (a) => new Float32Array([1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1]);

  function world(t, v, slot) {
    if (!B.wing) { const m = { verts: [], idx: new Uint32Array([0, 1, 2, 2, 1, 3]) }; [[0.16, 0, 0], [-0.16, 0, 0], [0.04, 0.02, 0.5], [-0.14, 0, 0.42]].forEach((p) => m.verts.push(...p, 0, 1, 0, 0.03, 0.025, 0.035, 0, 1)); m.verts = new Float32Array(m.verts); B.wing = geo(m); }
    const cam = camera(t), sun = v >= 14 ? DUSK : DAY, d = P0.dog(t), k = P0.ver(t).k, since = k >= 0 ? t - P0.L[k] : 9, land = P0.L.filter((l) => l <= t).pop() ?? -9;
    const near = (r) => (e) => Math.abs(e[0] - cam.pos[0] - 4) < r; const [fx, , fz] = cam.L.f, vis = (r, e) => { const x = e[0] - cam.pos[0], z = e[2] - cam.pos[2], L = Math.hypot(x, z); return L < r || (x * fx + z * fz) / Math.hypot(fx, fz) > L * 0.86; };
    if (v >= 12) { fill(B.pineN, () => true); fill(B.cherry, near(60)); fill(B.pineF, (e) => vis(30, e)); } if (v >= 13) fill(B.grass, (e) => Math.abs(e[0] - d.x - 4) < 16 && vis(4, e)); if (v >= 17) fill(B.flower, (e) => Math.abs(e[0] - d.x - 4) < 16); if (v >= 18) { fill(B.pineI, () => true); fill(B.cherryI, () => true); }
    const c0 = [d.x + 3, 1.5, v < 9 ? -6 : 0], Ls = M4.look(c0.map((x, i) => x + sun[i] * 90), c0, [0, 1, 0]), R = 19, LVP = M4.mul(M4.ortho(-R, R, -12, 14, 10, 200), Ls.m);
    const U = { uV: v, uSun: sun, uCam: cam.pos, uTime: t, uVP: cam.VP, uLVP: LVP, uMirror: 0, uRes: [W, H], uGust: [land * P0.V, 0, since < 9 ? t - land : 9, Math.exp(-(t - land) * 3)], uDogP: [d.x, d.y, 0], uCR: cam.L.s, uCU: cam.L.u, uCF: cam.L.f, uTan: cam.tan, uRS: RS };
    const bindAll = (p, noShadow) => { tex(p, 'uClouds', T.clouds); tex(p, 'uShadow', noShadow ? T.shNo : T.sh); tex(p, 'uShore', T.shore); };
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    let p;
    if (v >= 8) { target(F.sh); gl.clear(gl.DEPTH_BUFFER_BIT); p = use(PR.mesh); set(p, { ...U, uV: Math.min(v, 6) + (v >= 9 ? 3 : 0), uVP: LVP, uCam: c0 }); bindAll(p, true); tex(p, 'uRefl', T.none); scene(p, v, t, 'shadow'); }
    const skyPass = (f, mir) => { target(f); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); p = use(PR.sky); set(p, { ...U, uMirror: mir }); bindAll(p); quad(); gl.enable(gl.DEPTH_TEST); };
    const falls = (f, mir) => { if (v < 18) return; p = use(PR.mesh); set(p, { ...U, uMirror: mir }); bindAll(p); tex(p, 'uRefl', T.none); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); draw(p, B.falls); gl.depthMask(true); gl.disable(gl.BLEND); };
    if (v >= 11) { // le monde vu dans l'eau : redessiné la tête en bas
      skyPass(F.refl, 1); // le ciel du reflet : même rayon, retourné
      p = use(PR.mesh); set(p, { ...U, uMirror: 1 }); bindAll(p); tex(p, 'uRefl', T.none); scene(p, v, t, 'refl'); falls(F.refl, 1);
    }
    skyPass(F.hdr, 0);
    p = use(PR.mesh); set(p, U); bindAll(p); tex(p, 'uRefl', T.none); scene(p, v, t, 'main');
    if (v >= 9) { p = use(PR.water); set(p, U); bindAll(p); tex(p, 'uRefl', T.refl); draw(p, B.water); }
    falls(F.hdr, 0);
    if (v >= 17) { p = use(PR.pt); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); bindAll(p); set(p, { ...U, uKind: 0 }); gl.bindVertexArray(B.pts); gl.drawArrays(gl.POINTS, 0, 420); if (v >= 19) { gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE); set(p, { uKind: 1 }); gl.drawArrays(gl.POINTS, 420, 500); } gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.disable(gl.DEPTH_TEST);
    let src = T.hdr;
    if (v >= 20) { const o = P0.cam(t).open; target(F.dof); p = use(PR.dof); tex(p, 'uT', T.hdr); const fw = [d.x - cam.pos[0], d.y + 0.5 - cam.pos[1], -cam.pos[2]]; set(p, { uRes: [W, H], uFoc: Math.hypot(...fw), uK: 0.55 + 0.1 * o }); quad(); src = T.dof; }
    if (v >= 16) {
      target(F.vol); p = use(PR.vol); set(p, U); bindAll(p); tex(p, 'uT', T.hdr); quad(); target(F.vol2); p = use(PR.down); tex(p, 'uT', T.vol); set(p, { uPx: [1.5 / T.vol.w, 1.5 / T.vol.h], uThr: 0 }); quad();
      const s = project(cam.VP, cam.pos.map((c, i) => c + sun[i] * 1000)); target(F.rays); p = use(PR.rays); tex(p, 'uT', T.hdr); set(p, { uSunUV: [s[0], s[1]], uOn: s[2] > 0 ? clamp(1.6 - Math.abs(s[0] - 0.5) * 1.6) : 0 }); quad();
      let sr = src; T.bl.forEach((b, i) => { target(F.bl[i]); p = use(PR.down); tex(p, 'uT', sr); set(p, { uPx: [1 / sr.w, 1 / sr.h], uThr: i ? 0 : 1.1 }); quad(); sr = b; }); let low = T.bl[5]; for (let i = 4; i >= 0; i--) { target(F.bu[i]); p = use(PR.up); tex(p, 'uT', T.bl[i]); tex(p, 'uLow', low); set(p, { uPx: [1 / low.w, 1 / low.h] }); quad(); low = T.bu[i]; }
    }
    target(F.out[slot]); p = use(PR.final); tex(p, 'uT', src); tex(p, 'uBloom', T.bu[0]); tex(p, 'uVol', T.vol2); tex(p, 'uRays', T.rays); set(p, { uV: v, uTime: t, uRes: [W, H], uExp: 0.86 - (v >= (P0.EXPV ?? 20) ? 0.43 * cam.open : 0) }); quad();
    return T.out[slot];
  }
  function one(t, v, slot) { if (v > 5) return world(t, v, slot); FLAT.draw(c2, t, v); gl.bindTexture(gl.TEXTURE_2D, T.flat[slot].t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv2); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); return T.flat[slot]; }
  function render(t, v) {
    const b = one(t, v.b, 1), a = v.a !== v.b ? one(t, v.a, 0) : b;
    let c = [0.5, 0.5]; if (v.a !== v.b) { const s = project(camera(t).VP, [P0.V * P0.L[v.k], P0.HT[v.k], 0]); c = [s[0], s[1]]; }
    target(null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const p = use(PR.comp); tex(p, 'uA', a); tex(p, 'uB', b); const u = v.u;
    set(p, { uC: c, uSz: [W, H], uR: 1950 * (0.06 * u + 0.94 * Math.pow(u, 1.55)), uOn: v.a !== v.b ? 1 : 0, uG: 1 - 0.65 * u, uTime: t }); quad();
    const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }
  window.ENGINE = { init, render };
})();
