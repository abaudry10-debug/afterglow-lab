// Les programmes de la carte graphique : ciel, neige, glace, sapins, Pixel, bombe, boules de feu des débuts, mur de neige, finitions.
(function () {
  const S = window.WORLD;
  const COMMON = `precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler2D; precision highp sampler3D;
uniform int uV; uniform vec3 uCam; uniform float uTime; uniform sampler2D uN2, uRel, uClouds, uSunV; uniform sampler3D uN3;
uniform vec3 uSun, uSunC, uAmbU, uAmbD, uZ, uM, uH, uHS, uGl; uniform float uStar, uAur, uFogK;
uniform vec3 uFP[3], uFC[3]; uniform float uFR; uniform vec4 uShk; // uShk : centre x, z du souffle, son rayon, son épaisseur
const float PI = 3.14159265;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
vec4 N2(vec2 p){ return texture(uN2, p); } // bruit pavable, avec niveaux de détail
vec4 N3(vec3 p){ return textureLod(uN3, p, 0.); }
vec3 stars(vec3 d){ vec3 ad = abs(d); vec2 uv; float face; if (ad.x > ad.y && ad.x > ad.z) { uv = d.yz / ad.x; face = sign(d.x); } else if (ad.y > ad.z) { uv = d.xz / ad.y; face = 2. + sign(d.y); } else { uv = d.xy / ad.z; face = 4. + sign(d.z); }
  vec2 g = uv * 260., id = floor(g), f = fract(g); id += face * 1013.; float r = h21(id); vec3 nm = normalize(vec3(0.52,0.30,0.80)); float band = exp(-pow(dot(d, nm) / 0.22, 2.)); if (r < 0.955 - 0.035 * band) return vec3(0.); vec2 sp = vec2(h21(id + 3.1), h21(id + 7.7)) * 0.6 + 0.2; float m = pow(h21(id + 1.7), 7.); float q = length(f - sp); float tw = 0.8 + 0.2 * sin(uTime * (3. + 5. * r) + r * 90.);
  return mix(vec3(0.7,0.82,1.), vec3(1.,0.86,0.7), h21(id + 9.)) * (0.05 + 1.6 * m) * tw * exp(-q * q * mix(90., 34., m)); }
vec3 milky(vec3 d){ vec3 nm = normalize(vec3(0.52,0.30,0.80)); float b = dot(d, nm); vec2 q = vec2(atan(d.y, d.x), b); float n = N2(q * vec2(0.5,1.1)).x, k = N2(q * vec2(1.6,3.) + 0.3).y; return vec3(0.030,0.034,0.055) * exp(-pow(b / 0.17, 2.)) * smoothstep(0.25, 0.8, n) * (0.4 + 0.9 * k); }
float wav(float x, float k){ return 2.2 * (n2(vec2(x * 0.9 + k * 5.1, k * 2.3 + uTime * 0.03)) - 0.5) + 0.5 * (n2(vec2(x * 3.0 + k * 9.7, k * 4.1 + uTime * 0.06)) - 0.5); }
vec3 aurora(vec3 d){ // des rideaux de lumière ; ils s'étirent selon z, vus en regardant vers +x
  if (d.y < 0.01 || d.x < 0.05) return vec3(0.); vec3 acc = vec3(0.);
  for (int k = 0; k < 3; k++){ float fk = float(k), X0 = 2.6 + fk * 1.7, h = 1.5, z = 0.; for (int i = 0; i < 5; i++){ z = d.z * h / d.y + fk * 1.7; h = (X0 + wav(z, fk)) * d.y / d.x; } float y = h - 1.0 - 0.1 * n2(vec2(z * 0.9, fk)); if (y < -0.05 || y > 3.) continue;
    float prof = smoothstep(-0.05, 0.22, y) * exp(-max(y, 0.) * (1.15 + 0.3 * fk)) * smoothstep(3., 1.8, y); float st = n2(vec2(z * 26. + uTime * 0.25, fk * 13.)) * 0.6 + n2(vec2(z * 70. - uTime * 0.3, fk * 5.)) * 0.4; st = 0.50 + 0.70 * st * st; float on = smoothstep(0.28, 0.72, n2(vec2(z * 0.8 + fk * 3.3 + 1.3, 5. + fk + uTime * 0.05)));
    vec3 col = mix(vec3(0.08,1.,0.46), vec3(0.50,0.16,0.85), smoothstep(0.25, 1.2, y)); acc += col * prof * st * on * (1. - 0.25 * fk); }
  return acc * uAur * smoothstep(0.01, 0.07, d.y); }
vec3 skyBase(vec3 d){
  float h = max(d.y, 0.); if (uV < 9) return mix(vec3(0.62,0.80,0.96), vec3(0.16,0.42,0.86), smoothstep(-0.02, 0.6, d.y));
  float az = dot(normalize(d.xz + 1e-5), normalize(uSun.xz)) * 0.5 + 0.5; vec3 hor = mix(uH, uHS, pow(az, 3.)); vec3 c = mix(hor, uM, smoothstep(0., 0.26, h)); c = mix(c, uZ, smoothstep(0.12, 0.75, h));
  float g = max(dot(d, uSun), 0.); return c + uGl * (pow(g, 7.) * 0.22 + pow(g, 90.) * 0.8); }
vec4 cloudsAt(vec3 d){ return textureLod(uClouds, vec2(atan(d.z, d.x) / (2.*PI) + 0.5 + uTime * 0.0003, sqrt(clamp(d.y, 0., 1.) / 0.94)), 0.); }
vec3 sky(vec3 d){ vec3 c = skyBase(d); if (uV < 9) return c;
  if (uStar > 0.) c += (stars(d) * 1.0 + milky(d)) * uStar * smoothstep(0.0, 0.25, d.y); if (uAur > 0.) c += aurora(d);
  c += uGl * 9. * smoothstep(0.99955, 0.99985, dot(d, uSun)); if (d.y > 0.) { vec4 k = cloudsAt(d); vec3 fire = vec3(0.); float s = k.r; vec3 lit = uSunC * k.r + mix(uAmbD, uAmbU, 0.45 + 0.55 * k.g) * (0.35 + 0.65 * k.g); lit *= mix(1., 0.42, uStar);
    for (int i = 0; i < 3; i++) { vec3 L = normalize(uFP[i] - uCam); float q = max(dot(L, d), 0.); fire += uFC[i] * (0.10 * pow(q, 4.) + 0.03) * 3.2e-5; } c = c * k.a + (lit + fire * k.b * 1.0) * (1. - k.a); }
  return c; }
// l'air : bleuit les lointains
vec3 air(vec3 col, vec3 p){ if (uV < 9) return col; vec3 v = p - uCam; float L = length(v); vec3 d = v / L; vec3 hz = skyBase(normalize(vec3(d.x, 0.05, d.z))); return mix(col, hz, 1. - exp(-L * uFogK)); }
`;
  const VS = COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aM; layout(location=4) in vec4 iP; layout(location=5) in vec2 iR;
uniform mat4 uVP, uModel; uniform float uMirror, uInst; uniform vec3 uOff; out vec3 vW, vN, vC, vO; out vec2 vM; out float vR, vS;
void main(){
  vec3 p = aP, n = aN; int m = int(aM.x + 0.5); vO = aP; vR = iR.y; vS = 1.;
  if (uInst > 0.5) { float c = cos(iR.x), s = sin(iR.x); p *= iP.w; p = vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); n = vec3(c*n.x + s*n.z, n.y, -s*n.x + c*n.z);
    // le vent, puis le souffle : l'arbre plie et perd sa neige
    vec2 g = iP.xz - uShk.xy; float r = length(g); vec2 dir = g / max(r, 1.); float a = (uShk.z - r) / 26.; float hit = a > 0. ? exp(-a * 1.15) * smoothstep(0., 0.06, a) : 0.; float k = p.y * p.y * 0.0042; p.xz += dir * hit * k * (1. + 0.25 * sin(uTime * 21. + iR.y * 30.)) ; p.xz += 0.0010 * p.y * p.y * vec2(sin(uTime * 1.3 + iR.y * 20.), cos(uTime * 1.1 + iR.y * 31.)) * 0.35; vS = a > 0. ? 1. - smoothstep(0., 0.10, a) * 0.92 : 1.; p += iP.xyz; }
  else { p = (uModel * vec4(aP, 1.)).xyz + uOff; n = mat3(uModel) * aN; }
  if (uMirror > 0.5) p.y = -p.y;
  vW = p; vN = n; vC = aC; vM = aM; gl_Position = uVP * vec4(p, 1.);
}`;
  const LIGHT = `
uniform sampler2DShadow uShadow, uFShadow; uniform mat4 uLVP, uFVP; uniform float uFOn;
float pcf(sampler2DShadow S, vec4 l, float bias, float rad){ if (l.w <= 0.) return 1.; vec3 s = l.xyz / l.w * 0.5 + 0.5; if (any(lessThan(s.xy, vec2(0.004))) || any(greaterThan(s.xy, vec2(0.996))) || s.z > 1.) return 1.; float r = 0., g = h21(gl_FragCoord.xy) * 6.283; mat2 R = mat2(cos(g), sin(g), -sin(g), cos(g)); for (int i = 0; i < 8; i++){ float f = float(i) + 0.5; r += texture(S, vec3(s.xy + R * vec2(cos(f*2.4), sin(f*2.4)) * sqrt(f / 8.) * rad, s.z - bias)); } return r / 8.; }
float sunSh(vec3 p, vec3 n){ if (uV < 7) return 1.; return pcf(uShadow, uLVP * vec4(p + n * 0.05, 1.), 0.0008, 0.0011); }
vec3 soft(vec3 c){ return c / (1. + dot(c, vec3(0.3,0.55,0.15)) * 0.45); }
vec3 fireL(vec3 p, vec3 N, float wrap){ if (uFOn < 0.5) return vec3(0.); vec3 c = vec3(0.); for (int i = 0; i < 3; i++){ vec3 L = uFP[i] - p; float d2 = dot(L, L); L *= inversesqrt(d2); c += uFC[i] * max((dot(N, L) + wrap) / (1. + wrap), 0.) / (d2 + uFR * uFR); } return c; }
float fireSh(vec3 p, vec3 n){ return uFOn < 0.5 ? 1. : pcf(uFShadow, uFVP * vec4(p + n * 0.06, 1.), 0.00025, 0.0016); }
`;
  const FS = COMMON + LIGHT + `
in vec3 vW, vN, vC, vO; in vec2 vM; in float vR, vS; layout(location=0) out vec4 o; uniform float uMirror, uHeat; uniform vec3 uTint; uniform float uEmi, uRough;
void main(){
  int m = int(vM.x + 0.5); float ao = vM.y; vec3 W = vW; if (uMirror > 0.5) { if (W.y > 0.02) discard; W.y = -W.y; }
  vec3 V = normalize(uCam - vW), d = -V; float dist = length(uCam - vW); if (uMirror > 0.5) V.y = -V.y;
  vec3 N = normalize(vN), alb = vC; float gloss = 0., trans = 0., wrap = 0.05, sunv = 1., spark = 0.; vec3 emi = vec3(0.);
  if (m == 8) { alb = uTint; if (uV >= 9 && uRough > 0.) { float n = N3(vO * 0.42 + uTint.x * 3.).x; alb *= 0.65 + 0.7 * n; } if (uV < 7) { o = vec4(alb, dist); return; } if (uEmi > 0.) { float f = pow(clamp(dot(N, normalize(uCam - vW)), 0., 1.), 0.7); o = vec4(alb * mix(0.62, 1.12, f) * (uV >= 9 ? uEmi : 1.), dist); return; } wrap = 0.35; }
  else if (m == 9) { alb = uTint; }
  if (uV < 7) { alb *= mix(vec3(0.80), vec3(1.), step(0.3, N.y)); if (abs(N.x) > 0.55) alb *= 0.86; if (m == 5) alb = vec3(0.35,0.95,1.); o = vec4(alb, dist); return; } // 6 : des volumes, sans lumière
  if (m == 1) { // la neige, la roche là où la pente est trop forte
    vec2 q = (W.xz - vec2(${S.HX}., ${S.HZ}.)) / ${(S.HC * S.HN).toFixed(1)}; vec4 R = texture(uRel, q); float far = smoothstep(26., 60., length(W.xz)); vec3 Nr = normalize(vec3(-R.x, 1., -R.y)); vec4 a = N2(W.xz * 0.0043), b = N2(W.xz * 0.021 + 0.3), c = N2(W.xz * 0.11);
    vec3 det = vec3(b.x - 0.5, 0., b.y - 0.5) * 0.35 * smoothstep(1400., 200., dist) + vec3(c.x - 0.5, 0., c.y - 0.5) * 0.30 * smoothstep(180., 20., dist); N = normalize(mix(N, Nr, far) + det * mix(0.55, 1., far)); float slope = 1. - Nr.y; sunv = mix(1., texture(uSunV, q).r, far);
    alb = vec3(0.86,0.90,0.96); float rockM = smoothstep(0.33, 0.44, slope + (b.x - 0.5) * 0.30 + (a.y - 0.5) * 0.10 - clamp(R.w * 0.010, -0.08, 0.10)) * far; float st = N2(vec2(W.x * 0.004 + W.z * 0.003, W.y * 0.045 + b.x * 0.4)).x; vec3 rock = mix(vec3(0.085,0.080,0.085), vec3(0.26,0.235,0.225), st * 0.7 + 0.5 * c.x - 0.1); rock = mix(rock, vec3(0.80,0.85,0.93), smoothstep(0.50, 0.68, c.y * 0.35 + b.y * 0.85 + 0.2 * (0.45 - slope)) * 0.6);
    if (uV >= 11) { float fo = smoothstep(0.42, 0.55, a.x + 0.25 * b.x - W.y * 0.0011) * smoothstep(900., 1250., dist) * smoothstep(0.42, 0.28, slope); alb = mix(alb, vec3(0.055,0.080,0.085) * (0.5 + c.x), fo * 0.88); }
    alb = mix(alb, rock, rockM); ao = mix(1., clamp(1. - R.w * 0.022, 0.55, 1.1), far); wrap = mix(0.18, 0.02, rockM); trans = 0.18 * (1. - rockM); spark = (1. - rockM) * smoothstep(40., 6., dist); }
  else if (m == 2) { float u = vC.x, k = vC.y; if (k < 4.) { float e = abs(k), f = fract(u * 15. - e * 1.6); if (e > 0.18 && f < 0.30 + 0.45 * e) discard; } alb = mix(vec3(0.014,0.040,0.026), vec3(0.045,0.095,0.045), clamp(u * 0.8 + vR * 0.35, 0., 1.)); if (k > 4.) alb *= 0.5 + n2(W.xy * 2.) ; float sn = N2(W.xz * 0.23 + W.y * 0.05).x * 0.6 + N2(W.xy * 0.41).y * 0.4; float w = smoothstep(0.42, 0.28, sn - 0.16 * N.y - 0.16 * u) * vS * (k > 4. ? 0.85 : 1.); alb = mix(alb, vec3(0.84,0.89,0.96), w); trans = 0.12 + 0.2 * w; wrap = 0.25; ao = mix(ao, 1., w * 0.35); }
  else if (m == 3) { alb *= 0.6 + 0.9 * N2(vO.xy * vec2(1.3, 0.2)).y; }
  else if (m == 4) { gloss = uV >= 9 ? 0.40 : 0.; wrap = 0.15; }
  else if (m == 5) { o = vec4(uV >= 13 ? vec3(0.35,2.4,3.0) * (uV >= 18 ? 0.8 : 1.2) : uV >= 9 ? vec3(0.4,1.9,2.2) : vec3(0.35,0.95,1.), dist); return; }
  else if (m == 6) { gloss = uV >= 9 ? 1.2 : 0.25; }
  else if (m == 9 && uV >= 9) { alb *= 0.5 + 0.9 * N3(vO * 0.7 + uTint.y * 9.).x; if (uHeat > 0.) emi = vec3(6.,1.5,0.25) * uHeat * smoothstep(0.38, 0.80, N3(vO * 0.22 + 0.4).y); }
  float sh = m == 1 ? (length(W.xz) < 60. ? sunSh(W, normalize(vN)) : 1.) * sunv : sunSh(W, normalize(vN)); float nl = max((dot(N, uSun) + wrap) / (1. + wrap), 0.); vec3 c;
  if (uV < 9) { vec3 L = vec3(0.95,0.90,0.80) * max(dot(N, uSun), 0.) * sh + mix(vec3(0.34,0.36,0.44), vec3(0.42,0.50,0.64), 0.5 + 0.5 * N.y); c = alb * L; if (gloss > 0.) c += vec3(0.8) * pow(max(dot(N, normalize(uSun + V)), 0.), 40.) * gloss * sh; if (m == 8) c += alb * 0.10; o = vec4(c, dist); return; }
  vec3 amb = mix(uAmbD, uAmbU, 0.5 + 0.5 * N.y); c = alb * (uSunC * nl * sh + amb * ao);
  c += alb * uSunC * trans * pow(max(dot(d, uSun), 0.), 4.) * sh * 1.4;
  if (uFOn > 0.5) { float fs = fireSh(W, normalize(vN)); vec3 fl = fireL(W, N, wrap); c += alb * fl * fs * (0.35 + 0.65 * min(ao, 1.)); c += alb * fireL(W, -N, 0.6) * trans * 0.8 * fs; if (gloss > 0.) for (int i = 0; i < 3; i++){ vec3 L = uFP[i] - W; float d2 = dot(L, L); L *= inversesqrt(d2); float F = 0.04 + 0.96 * pow(1. - max(dot(N, V), 0.), 5.); c += uFC[i] / (d2 + uFR * uFR) * (pow(max(dot(N, normalize(L + V)), 0.), 24.) * 0.9 + 0.35 * F) * gloss * fs; } if (m == 4) c += fireL(W, normalize(uFP[1] - W), 0.) * pow(1. - max(dot(N, V), 0.), 3.) * 0.35 * alb; }
  if (gloss > 0.) { vec3 R = reflect(-V, N); float F = 0.05 + 0.95 * pow(1. - max(dot(N, V), 0.), 5.); c += skyBase(normalize(vec3(R.x, abs(R.y) + 0.02, R.z))) * F * 0.7 * gloss * ao + uSunC * pow(max(dot(N, normalize(uSun + V)), 0.), 60.) * 1.4 * gloss * sh; }
  if (spark > 0.) { vec2 g = W.xz * 95., id = floor(g), fg = fract(g) - 0.5; float r = h21(id) * step(dot(fg, fg), 0.10); vec3 gn = normalize(vec3(h21(id + 5.) - 0.5, 0.9, h21(id + 9.) - 0.5)); float s = r > 0.965 ? pow(max(dot(reflect(-V, gn), uSun), 0.), 60.) * 2.0 : 0.; c += uSunC * s * spark * sh; if (uFOn > 0.5 && r > 0.93) { vec3 L = normalize(uFP[1] - W); c += fireL(W, L, 0.) * pow(max(dot(reflect(-V, gn), L), 0.), 40.) * 3. * spark; } }
  if (m == 4 && uV >= 19) c += (alb + 0.035) * uAmbU * 2.2 * (0.6 + 0.4 * N.y); if (m == 4 && uV >= 13) c += alb * mix(vec3(0.05,0.07,0.12), vec3(0.10,0.10,0.14), 0.5 + 0.5 * N.y) * (uV >= 18 ? 0.5 : 1.);
  c += emi; o = vec4(air(c, vW), dist);
}`;
  // la glace : neige posée dessus jusqu'à la version 16 ; ensuite, un miroir fendu, avec des plaques de neige
  const FS_ICE = COMMON + LIGHT + `
in vec3 vW, vN, vC, vO; in vec2 vM; in float vR, vS; layout(location=0) out vec4 o; uniform sampler2D uRefl; uniform vec2 uRes; uniform vec4 uScar; uniform float uShW;
float ridg(vec2 p){ return abs(texture(uN2, p).x - 0.5); }
void main(){
  vec3 v = vW - uCam; float L = length(v); vec3 d = v / L, V = -d; vec2 p = vW.xz; vec4 b = N2(p * 0.021 + 0.3), c1 = N2(p * 0.11), e = N2(p * 0.0061 + 0.17);
  float snow = 1.; if (uV >= 17) { snow = smoothstep(0.545, 0.60, e.x * 0.62 + b.x * 0.30 + c1.x * 0.12 + 0.05); if (uShk.z > 0.) { float r = length(p - uShk.xy); snow *= 1. - 0.88 * smoothstep(uShk.z, uShk.z - uShW, r); } }
  // la glace noircie sous l'explosion
  float burn = uScar.w * exp(-pow(length(p - uScar.xy) / uScar.z, 2.)) * (0.6 + 0.8 * c1.x);
  vec3 N = vec3(0., 1., 0.), c;
  // neige
  vec3 Ns = normalize(vec3(b.x - 0.5, 1.6, b.y - 0.5) + vec3(c1.x - 0.5, 0., c1.y - 0.5) * 0.7 * smoothstep(160., 10., L)); vec3 al = mix(vec3(0.86,0.90,0.96), vec3(0.10,0.09,0.09), clamp(burn, 0., 0.9)); float sh = length(p) < 60. ? sunSh(vW, N) : 1.; float fs = fireSh(vW, N);
  vec3 cs = al * (uSunC * max((dot(Ns, uSun) + 0.18) / 1.18, 0.) * sh + mix(uAmbD, uAmbU, 0.95)) + al * fireL(vW, Ns, 0.18) * fs;
  { vec2 g = p * 95., id = floor(g), fg = fract(g) - 0.5; float r = h21(id) * step(dot(fg, fg), 0.10); vec3 gn = normalize(vec3(h21(id + 5.) - 0.5, 0.9, h21(id + 9.) - 0.5)); if (r > 0.965) cs += uSunC * pow(max(dot(reflect(d, gn), uSun), 0.), 60.) * 2. * smoothstep(40., 6., L) * sh; }
  c = cs;
  if (uV >= 17 && snow < 0.999) {
    float k = 1. / (1. + L * 0.03); vec3 Ni = normalize(vec3((c1.x - 0.5) * 0.055 + (b.x - 0.5) * 0.045, 1., (c1.y - 0.5) * 0.055 + (b.y - 0.5) * 0.045)); vec2 uv = gl_FragCoord.xy / uRes + Ni.xz * vec2(0.22, 0.42) * (0.25 + 0.75 * k); float bl = 0.0035 + 0.010 * c1.y; vec3 refl = vec3(0.); float tw = 0.; for (int i = -3; i <= 3; i++){ float w = exp(-float(i * i) * 0.18); refl += min(textureLod(uRefl, clamp(uv + vec2(0.0007 * float(i), bl * float(i)), 0.002, 0.998), 0.).rgb, vec3(30.)) * w; tw += w; } refl /= tw;
    float cv = max(dot(Ni, V), 0.), F = 0.025 + 0.975 * pow(1. - cv, 5.); F *= 1. - 0.45 * burn;
    // les fentes : dans l'épaisseur, décalées selon le regard
    vec3 rf = refract(d, Ni, 0.76); vec2 dp = rf.xz / max(-rf.y, 0.2); float cr = 0.; for (int i = 0; i < 3; i++){ float z = float(i) * 0.16 + 0.03; vec2 q = p + dp * z; float w1 = ridg(q * 0.037 + float(i) * 0.31), w2 = ridg(q * 0.092 + 0.7 + float(i) * 0.17); float aa = 0.004 + 0.0009 * L; cr += (smoothstep(0.012 + aa, 0.0, w1) + 0.7 * smoothstep(0.009 + aa * 2., 0., w2)) * (1. - 0.28 * float(i)); }
    float bub = smoothstep(0.80, 0.95, N2((p + dp * 0.3) * 0.9).y) * smoothstep(30., 5., L); vec3 inl = mix(uAmbU, uSunC * max(uSun.y, 0.) + uAmbU, 0.6) + fireL(vW, normalize(uFP[1] - vW), 0.) * 0.35 * fs;
    vec3 body = vec3(0.012,0.040,0.060) * inl * 1.6 + vec3(0.55,0.75,0.85) * inl * 0.18 * min(cr, 1.2) * smoothstep(110., 12., L) + vec3(0.5,0.7,0.8) * inl * 0.10 * bub;
    vec3 ci = mix(body, refl, F) + uSunC * pow(max(dot(Ni, normalize(uSun + V)), 0.), 500.) * 3. * sh; float dust = 0.10 * smoothstep(0.45, 0.75, c1.x) ; ci = mix(ci, cs, dust); c = mix(ci, cs, snow); }
  o = vec4(air(c, vW), L);
}`;
  const VQ = `layout(location=0) in vec2 aP; out vec2 vUV; void main(){ vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0., 1.); }`;
  const RAY = `uniform vec3 uCF, uCR, uCU; uniform vec2 uTan; vec3 ray(vec2 uv){ return normalize(uCF + (uv.x*2.-1.)*uTan.x*uCR + (uv.y*2.-1.)*uTan.y*uCU); }`;
  const FS_SKY = COMMON + RAY + `in vec2 vUV; out vec4 o; uniform float uMirror; void main(){ vec3 d = ray(vUV); if (uMirror > 0.5) d.y = -d.y; o = vec4(sky(d), 9000.); }`;
  // les nuages, cuits une fois dans un panorama : R = lumière du soleil reçue, V = altitude dans la couche, B = ventre du nuage (éclairé par le feu), A = transparence
  const FS_CLOUD = COMMON + `in vec2 vUV; out vec4 o; uniform float uCov; const float B = 1.1, T = 2.7;
float dens(vec3 p, float lod){ float h = (p.y - B) / (T - B); if (h < 0. || h > 1.) return 0.; float cov = textureLod(uN2, p.xz * 0.021 + vec2(0.37, 0.13), 0.).x; float th = 0.40 + 0.40 * h * h - (cov - 0.5) * 1.5 - uCov; vec4 a = N3(p * vec3(0.17,0.21,0.17)), b = N3(p * 0.53 + 0.2); float n = a.x * 0.60 + a.y * 0.24 + b.x * 0.16 + (lod < 0.5 ? (N3(p * 1.7).y - 0.5) * 0.12 : 0.); return smoothstep(0., 0.16, n - th) * smoothstep(0., 0.12, h); }
void main(){ float az = (vUV.x - 0.5) * 2. * PI, y = vUV.y * vUV.y * 0.94; vec3 d = vec3(cos(az) * sqrt(1. - y*y), y, sin(az) * sqrt(1. - y*y)); float yy = max(d.y, 0.012) + 0.02, t0 = B / yy, t1 = min(T / yy, t0 + 9.); vec3 dd = vec3(d.x, yy, d.z); vec3 acc = vec3(0.); float Tr = 1.; const int N = 64; float st = (t1 - t0) / float(N), j = h21(gl_FragCoord.xy); float mu = dot(d, uSun), ph = 0.45 + 0.9 * pow(max(mu, 0.), 5.) + 1.2 * pow(max(mu, 0.), 50.); vec3 sl = normalize(uSun + vec3(0., 0.06, 0.));
  if (t0 < 60.) for (int i = 0; i < N; i++){ if (Tr < 0.02) break; vec3 p = dd * (t0 + (float(i) + j) * st); float q = dens(p, 0.); if (q > 0.002) { float od = 0.; for (int k = 1; k <= 5; k++) od += dens(p + sl * 0.12 * float(k) * float(k) * 0.5, 1.) * 0.12 * float(k); float l = exp(-od * 5.) + 0.25 * exp(-od * 1.1), h = (p.y - B) / (T - B); float a = 1. - exp(-q * st * 12.); acc += Tr * a * vec3(l * ph, h, exp(-h * 3.)); Tr *= 1. - a; } }
  float f = exp(-t0 / 34.); float A = 1. - (1. - Tr) * f; vec3 c = acc / max(1. - Tr, 1e-3);
  vec2 cp = d.xz / (d.y + 0.12); float ci = smoothstep(0.50, 0.85, textureLod(uN2, cp * vec2(0.09, 0.26) + 0.12 * textureLod(uN2, cp * 0.2, 0.).xy, 0.).x) * smoothstep(0.08, 0.3, d.y) * 0.42; float w = A * ci; c = mix(vec3(0.55 + 0.9 * pow(max(mu, 0.), 3.), 0.9, 0.1), c, (1. - A) / max(1. - A + w, 1e-3)); A *= 1. - ci; o = vec4(c, A); }`;
  // l'ombre des montagnes sur la neige, cuite une fois par lumière
  const FS_SUNV = COMMON + `in vec2 vUV; out vec4 o; void main(){ float E = ${(S.HC * S.HN).toFixed(1)}; float h = textureLod(uRel, vUV, 0.).z + 2.; vec2 d = normalize(uSun.xz); float s = uSun.y / length(uSun.xz), v = 1.; for (int i = 1; i <= 90; i++){ float t = 6. * float(i) + 0.30 * float(i * i); vec2 q = vUV + d * t / E; if (any(lessThan(q, vec2(0.))) || any(greaterThan(q, vec2(1.)))) break; float g = textureLod(uRel, q, 0.).z; v = min(v, smoothstep(-0.035, 0.02, (h + s * t - g) / t)); if (v < 0.01) break; } o = vec4(v); }`;

  // ---------- 12 et 13 : la boule de feu calculée dans le pixel (du bruit, pas encore de physique) ----------
  const FS_BALL = COMMON + RAY + `in vec2 vUV; out vec4 o; uniform vec4 uBall; uniform float uAge, uSeed; uniform sampler2D uT; uniform float uMirror;
float dens(vec3 q, out float heat){ float r = length(q); vec3 s = q * 0.30 + vec3(0., -uAge * 0.35, uSeed); float n = N3(s).x * 0.55 + N3(s * 2.3 + 0.3).x * 0.28 + N3(s * 5.1).y * 0.17; float k = 1. - r + (n - 0.5) * 1.35; float fl = smoothstep(-0.95, -0.55, q.y); heat = clamp(1.35 - uAge * 1.25 + k * 0.9 + (n - 0.5) * 1.5, 0., 1.3); return smoothstep(0.0, 0.16, k) * fl; }
void main(){ vec3 d = ray(vUV); if (uMirror > 0.5) d.y = -d.y; vec4 sc = textureLod(uT, vUV, 0.); vec3 ro = uCam; if (uMirror > 0.5) ro.y = -ro.y; vec3 c0 = uBall.xyz; float R = uBall.w * 1.55; vec3 oc = ro - c0; float b = dot(oc, d), q = b * b - dot(oc, oc) + R * R; if (q < 0.) { o = vec4(0.); return; } q = sqrt(q); float t0 = max(-b - q, 0.), t1 = min(-b + q, sc.a); vec3 acc = vec3(0.); float Tr = 1.; const int N = 56; float st = (2. * R) / float(N), t = t0 + h21(gl_FragCoord.xy) * st;
  for (int i = 0; i < N; i++){ if (t > t1 || Tr < 0.02) break; vec3 p = (ro + d * t - c0) / uBall.w; float h; float k = dens(p, h); if (k > 0.) { float g; float s = dens(p + normalize(uSun + vec3(0., 0.4, 0.)) * 0.22, g); vec3 smoke = vec3(0.10,0.095,0.09) * (uSunC * exp(-s * 2.2) + uAmbU * 0.8); vec3 fire = vec3(1.) * vec3(pow(h, 2.) * 6., pow(h, 3.6) * 2.4, pow(h, 7.) * 0.7); float a = 1. - exp(-k * st / uBall.w * 9.); acc += Tr * a * (smoke + fire); Tr *= 1. - a; } t += st; }
  o = vec4(acc, 1. - Tr); }`;

  // ---------- particules : fumée et feu en sprites, éclats, étincelles, flocons (un rectangle par grain) ----------
  const VS_SP = COMMON + `layout(location=0) in vec2 aP; layout(location=1) in vec4 iA; layout(location=2) in vec4 iB; layout(location=3) in vec4 iC; layout(location=4) in vec4 iD; uniform mat4 uVP; uniform vec3 uCR, uCU, uCF; uniform float uMirror; out vec2 vQ; out vec4 vCo, vK; out vec3 vW;
void main(){ vec3 A = iA.xyz, B = iB.xyz; float w = iA.w; vec3 p; vec2 q = aP; if (dot(A - B, A - B) < 1e-9) { float c = cos(iD.y), s = sin(iD.y); vec2 r = vec2(c * q.x - s * q.y, s * q.x + c * q.y); p = A + (uCR * r.x + uCU * r.y) * w; } else { vec3 M = (A + B) * 0.5, dir = B - A, sd = normalize(cross(dir, M - uCam)); float mw = max(w, length(M - uCam) * 0.00055); p = mix(A, B, q.y * 0.5 + 0.5) + sd * q.x * mw + normalize(dir) * q.y * mw; }
  if (uMirror > 0.5) p.y = -p.y; vW = p; vQ = q; vCo = iC; vK = vec4(iD.x, iD.z, iD.w, iB.w); gl_Position = uVP * vec4(p, 1.); }`;
  const FS_SP = COMMON + LIGHT + `in vec2 vQ; in vec4 vCo, vK; in vec3 vW; uniform float uMirror; out vec4 o; // vK.x : genre (0 lueur, 1 fumée, 2 trait, 3 neige soufflée, 4 flocon) ; vCo.a : opacité ; vK.y : graine
void main(){ if (uMirror > 0.5 && vW.y > 0.) discard; float r2 = dot(vQ, vQ); int k = int(vK.x + 0.5); float dist = length(vW - uCam);
  if (k == 0) { if (r2 > 1.) discard; float a = exp(-r2 * 5.) * (1. - r2); o = vec4(vCo.rgb * a * vCo.a, 0.); return; }
  if (k == 2) { float a = exp(-vQ.x * vQ.x * 3.) * smoothstep(1., 0.6, abs(vQ.y)); o = vec4(vCo.rgb * a * vCo.a, 0.); return; }
  if (k == 4) { if (r2 > 1.) discard; float a = smoothstep(1., 0.2, r2) * vCo.a; vec3 c = 0.85 * (uSunC * 0.35 + uAmbU * 1.1) + 0.8 * soft(fireL(vW, normalize(uFP[1] - vW), 0.)); o = vec4(c * a, a); return; }
  if (r2 > 1.) discard; float n = N3(vec3(vQ * 0.23 + vK.y * 7.1, vK.y * 3.7 + vK.z * 0.2)).x, n1 = N3(vec3(vQ * 0.55 + vK.y * 3.1, vK.y * 1.7 + vK.z * 0.33)).y; float s = 1. - sqrt(r2) + (n - 0.5) * 1.1 + (n1 - 0.5) * 0.4; float a = (k == 3 ? smoothstep(0.02, 1.05, s) : smoothstep(0.12, 0.62, s)) * smoothstep(1., 0.62, r2) * vCo.a * smoothstep(-0.02, 0.35, uMirror > 0.5 ? -vW.y : vW.y); vec3 N = normalize(vec3(vQ * 0.9 + vec2(n - 0.5, n1 - 0.5), 0.7)); vec3 c;
  if (k == 3) c = vCo.rgb * (uSunC * 0.55 + uAmbU * 0.9) + vCo.rgb * soft(fireL(vW, normalize(uFP[1] - vW), 0.)) * 0.7; else { float lt = 0.55 + 0.45 * N.y; c = vCo.rgb * (uV < 9 ? vec3(lt) : uSunC * (0.25 + 0.75 * max(N.y * 0.7 + 0.2 * N.x, 0.)) + uAmbU); if (vK.w > 0.) { float h = clamp(vK.w + (n - 0.5) * 1.2 + s * 0.4 - 0.2, 0., 1.3); c += uV < 9 ? vec3(0.) : vec3(pow(h, 1.8) * 5.0, pow(h, 3.4) * 2.1, pow(h, 6.) * 0.55); } } o = vec4(c * a, a); }`;

  // ---------- le mur de neige soulevé par le souffle, en volume (demi-définition) ----------
  const FS_WALL = COMMON + LIGHT + RAY + `in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec4 uWall; uniform float uWallH, uSplit, uSide; uniform vec2 uWC; // centre x, z ; rayon ; densité ; uSide 1 : derrière le feu, 2 : devant ; uWC : part du feu, part de la lune
float dens(vec3 p){ vec2 g = p.xz - uWall.xy; float r = length(g), x = (r - uWall.z); if (x > 1.5) return 0.; vec3 q = vec3(p.x * 0.05 + uTime * 0.9, p.y * 0.07 - uTime * 0.10, p.z * 0.05); float n = N3(q).x * 0.55 + N3(q * 2.7 + 0.4).x * 0.30 + N3(q * 6.3).y * 0.15; float big = N3(vec3(p.x * 0.011, 0.3 + uTime * 0.02, p.z * 0.011)).x; float H = uWallH * (0.35 + 1.5 * big) * (0.45 + 0.55 * smoothstep(0., -16., x)); float pr = smoothstep(1.5, -3., x + (n - 0.5) * 7.) * exp(min(x, 0.) / 46.); float k = pr * exp(-p.y / H * 1.3) ; return max(0., k * (2.6 * n - 0.35) - 0.12) * uWall.w; }
void main(){ vec3 d = ray(vUV); float mx = min(textureLod(uT, vUV, 0.).a, 330.); float top = uWallH * 3.2; float t0 = 0., t1 = mx; if (d.y > 0.) t1 = min(t1, (top - uCam.y) / d.y); else if (uCam.y > top) t0 = (top - uCam.y) / d.y; vec2 oc = uCam.xz - uWall.xy; float R = uWall.z + 1.5, a = dot(d.xz, d.xz), b = dot(oc, d.xz), c = dot(oc, oc) - R * R, D = b * b - a * c; if (D < 0. || t1 < t0) { o = vec4(0.); return; } D = sqrt(D); t0 = max(t0, (-b - D) / a); t1 = min(t1, (-b + D) / a); if (uSide > 0.5) { float q = uSplit / sqrt(a); if (uSide < 1.5) t0 = max(t0, q); else t1 = min(t1, q); } if (t1 <= t0) { o = vec4(0.); return; }
  vec3 acc = vec3(0.); float Tr = 1.; const int N = 34; float jt = h21(gl_FragCoord.xy); for (int i = 0; i < N; i++){ float u = (float(i) + jt) / float(N), t = t0 + (t1 - t0) * u * u, st = (t1 - t0) * 2. * u / float(N); vec3 p = uCam + d * t; p.y = max(p.y, 0.); float k = dens(p); if (k > 0.001) { float al = 1. - exp(-k * st * 0.16); float r = length(p.xz - uWall.xy); vec3 tl = normalize(vec3(uWall.x - p.x, 6., uWall.y - p.z)); float thru = 0.10 + 0.90 * exp(-(dens(p + tl * 3.) + dens(p + tl * 8.)) * 1.5); vec3 fl = soft(fireL(p, normalize(uFP[1] - p), 0.)); float mu = max(dot(d, normalize(uFP[1] - p)), 0.); float sh = 0.35 + 0.65 * exp(-(dens(p + uSun * 3.) + dens(p + uSun * 9.)) * 1.3); vec3 cc = uWC.y * (uSunC * 0.55 * sh + uAmbU * 0.8) + 0.9 * uWC.x * fl * thru * (0.45 + 1.1 * pow(mu, 6.)); acc += Tr * al * cc; Tr *= 1. - al; if (Tr < 0.02) break; } } o = vec4(acc, 1. - Tr); }`;

  // ---------- assemblage : le nuage calculé à part, la lueur dans l'air, l'onde de choc qui plie l'image ----------
  const FS_MIX = COMMON + RAY + `in vec2 vUV; out vec4 o; uniform sampler2D uT, uL0, uD0, uW0, uW1, uB0; uniform vec4 uRect; uniform float uLOn, uWOn, uWF, uBOn, uAirK, uBub, uRefr; uniform float uMirror; uniform vec3 uE; uniform vec2 uRes; uniform float uFlash;
vec4 cub(sampler2D t, vec2 uv){ return textureLod(t, uv, 0.); }
void main(){ vec2 uv = vUV; vec3 d = ray(uv), ro = uCam; if (uMirror > 0.5) { d.y = -d.y; ro.y = -ro.y; }
  // l'onde de choc : une sphère d'air comprimé, vue par la tranche
  vec3 oc = uE - ro; float tc = dot(oc, d), bb = sqrt(max(dot(oc, oc) - tc * tc, 0.)); float dc = length(oc), edge = 0.; if (uShk.z > 0. && uRefr > 0. && tc > 0. && uShk.z < dc) { float w = uShk.w; edge = exp(-pow((bb - uShk.z) / w, 2.)) * uRefr; vec3 dir = normalize(ro + d * tc - uE); vec2 s = vec2(dot(dir, uCR), dot(dir, uCU)); uv -= s * edge * vec2(0.030, 0.017); }
  vec4 sc = textureLod(uT, uv, 0.); vec3 c = sc.rgb; float dist = sc.a;
  if (uWOn > 0.5) { vec4 w = textureLod(uW0, uv, 0.);  c = c * (1. - w.a) + w.rgb; }
  if (uBOn > 0.5) { vec4 w = textureLod(uB0, uv, 0.); c = c * (1. - w.a) + w.rgb; }
  if (uLOn > 0.001) { vec2 q = (vec2(uv.x, 1. - uv.y) - uRect.xy) / uRect.zw; if (all(greaterThan(q, vec2(0.))) && all(lessThan(q, vec2(1.)))) { vec4 l = textureLod(uL0, q, 0.) * uLOn; float ld = textureLod(uD0, q, 0.).r; if (l.a > 0.0005) { float vis = smoothstep(-1.5, 0.5, dist - ld); c = c * (1. - l.a * vis) + l.rgb * vis; } } }
  if (uWF > 0.5) { vec4 w = textureLod(uW1, uv, 0.); c = c * (1. - w.a) + w.rgb; }
  // l'air qui s'illumine autour du feu (diffusion simple, forme exacte)
  if (uAirK > 0.) for (int i = 0; i < 3; i++){ vec3 L = uFP[i] - ro; float b = dot(L, d), h = sqrt(max(dot(L, L) - b * b, 1.) + uFR * uFR * 0.35), t = min(dist, 700.); c += uFC[i] * uAirK / h * (atan((t - b) / h) + atan(b / h)); }
  c += edge * (c * 0.55 + 0.03 * fract(uTime)*0.); 
  if (uBub > 0. && bb < uShk.z * 1.05) { float x = bb / uShk.z; vec3 dir = normalize(ro + d * max(tc - sqrt(max(uShk.z * uShk.z - bb * bb, 0.)), 0.) - uE); float n = N3(dir * 0.9 + 0.2).x * 0.6 + N3(dir * 2.6).x * 0.4; float a = uBub * (0.10 + 0.9 * pow(clamp(x, 0., 1.), 7.)) * smoothstep(1.04, 0.97, x) * smoothstep(0.25, 0.65, n) * smoothstep(-0.02, 0.10, dir.y); vec3 fl = vec3(0.); for (int i = 0; i < 3; i++) fl += uFC[i] / (uShk.z * uShk.z + uFR * uFR); c = mix(c, vec3(0.8) * (uAmbU + uSunC * 0.4) + 0.55 * fl, clamp(a, 0., 0.85)); }
  o = vec4(c, dist); }`;
  const FS_FINAL = `precision highp float; precision highp int; in vec2 vUV; out vec4 o; uniform int uV; uniform sampler2D uT, uBloom, uN2; uniform float uTime, uExp, uBloomK, uSat, uCon, uVig, uWhite, uGrain, uCA; uniform vec3 uFlash; uniform vec2 uRes;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
void main(){ vec3 c = textureLod(uT, vUV, 0.).rgb; if (uCA > 0.) { vec2 q = (vUV - 0.5) * uCA; c.r = textureLod(uT, vUV + q, 0.).r; c.b = textureLod(uT, vUV - q, 0.).b; }
  if (uV >= 9) { c = min(c, vec3(60.)) + texture(uBloom, vUV).rgb * uBloomK + uFlash; c *= uExp; 
    // le feu garde sa couleur : la compression se fait surtout sur la luminance
    float l = dot(c, vec3(0.30,0.55,0.15)); vec3 a = aces(c), b = c / max(l, 1e-4) * aces(vec3(l)).g; b = mix(b, vec3(1.), smoothstep(1.0, 2.2, max(b.r, max(b.g, b.b)))); c = mix(a, clamp(b, 0., 1.), 0.30); float g = dot(c, vec3(0.3,0.55,0.15)); c = clamp(mix(vec3(g), c, uSat), 0., 1.); }
  c = pow(clamp(c, 0., 1.), vec3(1./2.2)); if (uV >= 9) { c = mix(c, c*c*(3.-2.*c), uCon); vec2 q = (vUV - 0.5) * vec2(1.05, 0.95); c *= 1. - uVig * smoothstep(0.30, 0.85, length(q)); }
  if (uWhite > 0.) { float n = texture(uN2, vUV * vec2(0.55, 0.95) + vec2(uTime * 0.10, -uTime * 0.22)).x * 0.6 + texture(uN2, vUV * vec2(1.5, 2.6) + vec2(uTime * 0.3, -uTime * 0.4)).x * 0.4; float w = smoothstep(0., 0.42, uWhite * 1.75 - 0.35 - n * 0.75 - 0.25 * vUV.y + 0.12); c = mix(c, mix(vec3(0.80,0.78,0.77) + (n - 0.5) * 0.12, vec3(0.7255), smoothstep(0.75, 1., uWhite)), w); }
  if (uGrain > 0.) { vec3 p = fract(vec3(gl_FragCoord.xyx + fract(uTime * 7.13) * 311.) * 0.1031); p += dot(p, p.yzx + 33.33); c += (fract((p.x + p.y) * p.z) - 0.5) * uGrain; }
  o = vec4(c, 1.); }`;
  // la composition de deux versions : une onde qui part de l'explosion, ou la nuit qui tombe
  const FS_COMP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uA, uB; uniform vec2 uC, uSz; uniform float uR, uOn, uG, uFade;
vec3 g4(sampler2D t, vec2 uv){ vec2 p = 0.375 / uSz; if (uSz.x < 1100.) return texture(t, uv).rgb; return (texture(t, uv + p*vec2(-1,-1)).rgb + texture(t, uv + p*vec2(1,-1)).rgb + texture(t, uv + p*vec2(-1,1)).rgb + texture(t, uv + p*vec2(1,1)).rgb) * 0.25; }
void main(){ vec2 q = (vUV - uC) * vec2(1080., 1920.); float d = length(q), e = d - uR; vec2 n = q / max(d, 1.); vec3 c; if (uFade > 0.) c = mix(g4(uA, vUV), g4(uB, vUV), smoothstep(0., 1., clamp(uFade * 1.5 - 0.5 * (1. - vUV.y), 0., 1.))); else if (uOn < 0.5) c = g4(uB, vUV); else { float b = exp(-e*e / 3600.) * uG; vec2 uv = vUV - n / vec2(1080., 1920.) * b * 34.; c = e < 0. ? g4(uB, uv) : g4(uA, uv); c += vec3(1.0,0.90,0.62) * uG * (exp(-abs(e) / 5.) + exp(-abs(e) / 42.) * 0.36 * (e < 0. ? 1. : 0.35)); } o = vec4(c, 1.); }`;
  window.SHADERS = { VS, FS, FS_ICE, VQ, FS_SKY, FS_CLOUD, FS_SUNV, FS_BALL, VS_SP, FS_SP, FS_WALL, FS_MIX, FS_FINAL, FS_COMP };
})();
