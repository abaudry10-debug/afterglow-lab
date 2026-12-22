// Le moteur du clip « What if light was SLOW? » (WebGL2) : chaque surface est éclairée avec le retard distance / vitesse de la lumière.
// - la lampe : une histoire (allumée, éteinte, rouge, vert, bleu…) lue à l'instant t − distance / C ; ses ombres sont dans un cube calculé une fois ;
// - l'air : la même histoire, intégrée le long du regard : on voit la lumière voyager ;
// - le soleil : un front plan qui balaie la baie ; - le miroir : le décor et Pixel tels qu'ils étaient une seconde plus tôt ;
// - la course : aberration exacte, sommet par sommet, puis effet Doppler et « phare » à l'image, adoucis pour rester lisibles.
// Outils (matrices, programmes, halo) repris de animal-eyes/engine.js.
(function () {
  const S = window.WORLD, P0 = window.PLAN, { clamp, sm, lerp, T: PT } = P0;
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
  const SUN = P0.SUN, NS = P0.SEG.length, f3 = (v) => `vec3(${v.map((x) => x.toFixed(5)).join(',')})`;
  const COMMON = `precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler2D; precision highp samplerCube;
uniform vec3 uCam, uB; uniform float uTime, uDay; // uB : (vitesse / C, gamma, 0) ; la course est toujours vers +x
const float PI = 3.14159265, W0 = 0.2617994, C = ${P0.C.toFixed(1)}, SUNRISE = 14.9, SUNSET = ${PT.dark.toFixed(2)}; const vec3 LAMP = ${f3(P0.LAMP)}, SUN = ${f3(SUN)}, SUNC = vec3(3.5,2.75,1.95) * 1.12;
const vec2 SEG[${NS}] = vec2[](${P0.SEG.map((s) => `vec2(${s[0].toFixed(3)},${s[1].toFixed(3)})`).join(',')}); const vec3 SEGC[${NS}] = vec3[](${P0.SEG.map((s) => f3(s[2])).join(',')});
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y), mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm2(vec2 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
float fbm3(vec3 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++){ s += a*n3(p); p = p*2.03 + 5.1; a *= .5; } return s; }
// ce que la lampe envoyait à l'instant s ; le bord d'attaque est un peu plus vif, pour qu'on voie le front
vec3 lampAt(float s, float rim){ vec3 c = vec3(0.); for (int i = 0; i < ${NS}; i++) { float a = s - SEG[i].x; c += SEGC[i] * smoothstep(0., 0.035, a) * smoothstep(0.035, 0., s - SEG[i].y) * (1. + rim * exp(-max(a, 0.) * 9.)); } return c; }
float sunUp(vec3 p){ float a = clamp(SUNRISE - dot(p, SUN) / C, 10.8, 16.2), b = SUNSET + clamp((30. - dot(p, SUN)) / C * 0.45, 0., 1.05); return smoothstep(0., 0.12, uTime - a) * smoothstep(0.06, 0., uTime - b); }
float sunRim(vec3 p){ float a = clamp(SUNRISE - dot(p, SUN) / C, 10.8, 16.2); return exp(-max(uTime - a, 0.) * 7.); }
// l'aberration : direction vue par quelqu'un d'immobile ↔ direction vue par le coureur
vec3 aber(vec3 d){ return normalize(vec3((d.x + uB.x), d.yz / uB.y) / (1. + uB.x * d.x)); }
vec3 unaber(vec3 d){ return normalize(vec3((d.x - uB.x), d.yz / uB.y) / (1. - uB.x * d.x)); }
vec3 horizon(vec3 d){ float mu = max(dot(normalize(vec3(d.x, 0.02, d.z)), normalize(vec3(SUN.x, 0., SUN.z))), 0.); return mix(vec3(0.0035,0.007,0.022), mix(vec3(0.62,0.74,0.92), vec3(1.5,1.02,0.68), mu * mu * mu), uDay); }
vec3 sky(vec3 d){ float h = max(d.y, 0.), mu = max(dot(d, SUN), 0.);
  vec3 day = mix(horizon(d), vec3(0.17,0.42,0.86), smoothstep(0., 0.30, h)); day = mix(day, vec3(0.05,0.17,0.56), smoothstep(0.25, 0.95, h)); day += vec3(1.5,0.8,0.3) * pow(mu, 14.) * 0.22 + vec3(2.4,1.5,0.7) * pow(mu, 260.) * 0.7 * step(uTime, SUNSET) + vec3(40.,30.,18.) * smoothstep(0.9994, 0.9997, mu) * step(uTime, SUNSET);
  if (uDay > 0.01) { vec2 q = d.xz / (h + 0.16) * 1.5; float c = smoothstep(0.50, 0.80, fbm2(q * vec2(0.9, 1.5) + 0.6 * fbm2(q * 2., 3) + 4., 6)) * smoothstep(0.02, 0.16, h); day = mix(day, vec3(1.25,1.02,0.90) * (0.75 + 1.1 * pow(mu, 5.)), c * 0.75); }
  vec3 ni = mix(vec3(0.0035,0.007,0.022), vec3(0.0012,0.0022,0.0085), smoothstep(0., 0.5, h));
  if (uDay < 0.99) { vec2 g = vec2(atan(d.z, d.x) * 95., asin(clamp(d.y, -1., 1.)) * 95.); vec2 w = g * vec2(max(cos(asin(clamp(d.y, -1., 1.))), 0.1), 1.); for (int k = 0; k < 2; k++) { vec2 p = w * (k == 0 ? 0.8 : 1.7) + float(k) * 31.7, id = floor(p); float r = h21(id); vec2 o = vec2(h21(id + 7.1), h21(id + 3.7)) * 0.6 + 0.2; float s = smoothstep(0.93, 1., r); ni += mix(vec3(0.7,0.85,1.2), vec3(1.2,0.9,0.7), h21(id + 1.3)) * s * s * exp(-dot(fract(p) - o, fract(p) - o) * 180.) * (0.75 + 0.25 * sin(uTime * W0 * 12. + r * 900.)) * (k == 0 ? 2.2 : 0.8); }
    float mw = exp(-pow(dot(d, normalize(vec3(0.75, -0.45, 0.42))) * 4., 2.)); ni += vec3(0.020,0.024,0.046) * mw * (0.35 + 1.3 * fbm2(w * 0.05, 5)) * smoothstep(0., 0.25, h); }
  return mix(ni, day, uTime > SUNSET ? uDay * 0.5 : uDay); }
vec3 haze(vec3 col, vec3 p){ vec3 v = p - uCam; float L = length(v); return mix(col, horizon(v / L), (1. - exp(-L / mix(1400., 900., uDay))) ); }
`;
  const VS = COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aM;
uniform mat4 uVP, uModel; uniform vec2 uFlip; uniform float uCo; out vec3 vW, vN, vC; out vec2 vM; // uFlip : (1, 0) reflet dans l'eau, (0, 1) reflet dans le miroir
void main(){ vec3 p = (uModel * vec4(aP, 1.)).xyz; vN = mat3(uModel) * aN; vC = aC; vM = aM; if (int(aM.x + 0.5) == 11) p.z += 0.07 * sin(uTime * W0 * 14. + p.x * 2.) * (1. - fract(p.y * 0.3)); vW = p;
  if (uFlip.x > 0.5) p.y = -p.y; if (uFlip.y > 0.5) p.x = 2. * ${P0.MIRROR.toFixed(2)} - p.x;
  if (uB.x > 0.0005 && uCo < 0.5) { vec3 v = p - uCam; float L = length(v); p = uCam + vec3(uB.y * (v.x + uB.x * L), v.yz); }
  gl_Position = uVP * vec4(p, 1.); }`;
  const LIGHT = `
uniform sampler2DShadow uShadow; uniform samplerCube uCube; uniform mat4 uLVP; uniform vec4 uDogA, uDogS; // uDogA : Pixel tel que la lampe le voit ; uDogS : tel que le soleil le voit (x, y, z, cap)
float blob(vec3 p, vec3 l, float far, vec4 d){ vec2 h = vec2(cos(d.w), -sin(d.w)); float o = 1.; for (int i = 0; i < 4; i++) { vec3 c = d.xyz + (i == 0 ? vec3(-0.22 * h.x, 0.40, -0.22 * h.y) : i == 1 ? vec3(0.16 * h.x, 0.40, 0.16 * h.y) : i == 2 ? vec3(0.36 * h.x, 0.80, 0.36 * h.y) : vec3(0., 0.12, 0.)); float r = i == 3 ? 0.20 : i == 2 ? 0.27 : 0.26; vec3 v = c - p; float b = dot(v, l); if (b < 0. || b > far) continue; float q = length(v - l * b); o *= smoothstep(r - 0.05, r + 0.03 + 0.03 * b, q); } return o; }
float lampSh(vec3 p, vec3 n){ vec3 v = p + n * 0.06 - LAMP; float L = length(v); vec3 d = v / L, a = normalize(cross(d, vec3(0.3,0.9,0.2))), b = cross(d, a); float s = 0., g = h21(gl_FragCoord.xy) * 6.283, k = 0.0022; for (int i = 0; i < 5; i++) { float f = float(i) * 2.399 + g, r = sqrt((float(i) + 0.5) / 5.) * k; s += step(L - 0.10 - L * 0.006, textureLod(uCube, d + (a * cos(f) + b * sin(f)) * r, 0.).r); } return s / 5.; }
float sunSh(vec3 p, vec3 n){ vec3 s = (uLVP * vec4(p + n * 0.09, 1.)).xyz * 0.5 + 0.5; if (any(lessThan(s.xy, vec2(0.002))) || any(greaterThan(s.xy, vec2(0.998)))) return 1.; float r = 0., g = h21(gl_FragCoord.xy) * 6.283; for (int i = 0; i < 6; i++) { float f = float(i) * 2.399 + g; r += texture(uShadow, vec3(s.xy + vec2(cos(f), sin(f)) * sqrt((float(i) + 0.5) / 6.) * 0.0005, s.z - 0.0006)); } return r / 6.; }
`;
  const FS = COMMON + LIGHT + `
in vec3 vW, vN, vC; in vec2 vM; out vec4 o; uniform vec2 uFlip, uRes; uniform float uCo; uniform sampler2D uMir;
void main(){
  int m = int(vM.x + 0.5); float ao = vM.y, gloss = 0., trans = 0.; if (uFlip.x > 0.5 && vW.y < -0.02) discard; if (uFlip.y > 0.5 && vW.x < ${(P0.MIRROR + 0.1).toFixed(2)}) discard;
  vec3 N = normalize(vN), alb = vC, eye = uCam; if (uFlip.x > 0.5) eye.y = -eye.y; if (uFlip.y > 0.5) eye.x = 2. * ${P0.MIRROR.toFixed(2)} - eye.x; vec3 V = normalize(eye - vW); float dist = length(eye - vW);
  if (m == 9) { vec2 q = gl_FragCoord.xy / uRes; if (uB.x > 0.0005) { vec3 R = reflect(-V, N); o = vec4(sky(normalize(vec3(R.x, abs(R.y) + 0.05, R.z))) * 0.6, dist); return; } o = vec4(texture(uMir, q).rgb * vec3(0.93,0.97,0.96), dist); return; }
  if (m == 2) { float t = fbm2(vW.xz * 0.35, 4), f = dist < 90. ? fbm3(vW * 2.2, 3) : 0.45, st = smoothstep(0.93, 0.75, N.y); vec3 g = mix(vec3(0.20,0.24,0.09), vec3(0.42,0.38,0.20), t), r = mix(vec3(0.42,0.36,0.29), vec3(0.72,0.65,0.55), f) * (0.72 + 0.4 * step(0.12, fract(vW.y * 1.6 + 0.4 * n2(vW.xz * 0.8)))); alb = mix(g * (0.6 + 0.8 * f), r, st); alb = mix(alb, vec3(0.75,0.66,0.48), smoothstep(1.3, 0.3, vW.y)); float far = length(vW.xz - vec2(30., 0.)); alb = mix(alb, mix(vec3(0.24,0.27,0.24), vec3(0.42,0.40,0.38), f), smoothstep(200., 330., far)); }
  else if (m == 3) { if (N.y > 0.5) { vec2 q = vW.xz * vec2(0.9, 1.1); float row = floor(q.y); q.x += 0.5 * mod(row, 2.) + 0.2 * h21(vec2(row, 3.)); vec2 id = floor(q), e = abs(fract(q) - 0.5); float gr = smoothstep(0.478, 0.455, max(e.x, e.y)), h = h21(id); alb *= mix(0.42, 0.72 + 0.42 * h, gr) * (0.85 + 0.3 * n2(vW.xz * 9.)); alb = mix(alb, alb * vec3(1.06,0.95,0.86), h21(id + 9.)); } else alb *= (0.6 + 0.5 * h21(floor(vec2((vW.x + vW.z) * 0.8 + 0.5 * mod(floor(vW.y * 2.2), 2.), vW.y * 2.2)))) * (vW.y < 0.25 ? 0.55 : 1.); gloss = 0.12; }
  else if (m == 1) alb *= 0.90 + 0.14 * fbm3(vW * 1.7, 3);
  else if (m == 4) trans = 0.5; else if (m == 5) alb *= 0.55 + 0.9 * fbm3(vW * vec3(5., 2.5, 5.), 2); else if (m == 11) trans = 0.7; else if (m == 6) gloss = 0.35; else if (m == 10) gloss = 0.8; else if (m == 12) gloss = 0.9;
  if (m == 7) { o = vec4(vec3(0.35,2.2,2.8) * 1.2, uCo > 0.5 ? -dist : dist); return; }
  vec3 lv = LAMP - vW; float d = length(lv); vec3 l = lv / d;
  if (m == 8) { vec3 e = lampAt(uTime, 0.6); o = vec4(vec3(0.05,0.06,0.09) * (0.2 + uDay * 3.) + e * mix(5.5, 1.3, uDay), dist); return; }
  // la lampe : même histoire, lue avec le retard d / C ; l'atténuation est plus douce que la vraie, pour voir le village au loin
  float s = uTime - d / C, at = 3.4 / (1. + pow(d / 10., 1.4)), nl = max(dot(N, l), 0.); if (trans > 0.) nl = mix(nl, 0.5 + 0.5 * abs(dot(N, l)), trans * 0.7);
  vec3 L1 = lampAt(s, 2.6), c = vec3(0.); float sh = 1.; if (dot(L1, vec3(1.)) > 0.003) { sh = lampSh(vW, N) * (uCo > 0.5 ? 1. : blob(vW, l, d, uDogA)); c += alb * L1 * at * nl * sh; if (gloss > 0.) c += L1 * at * pow(max(dot(N, normalize(l + V)), 0.), 60.) * gloss * sh; }
  c += alb * (lampAt(s - 0.14, 0.) + lampAt(s - 0.4, 0.) * 0.6) * at * 0.085 * ao * (0.7 + 0.3 * N.y); // la lumière renvoyée par les murs, encore plus en retard
  // la nuit, puis le jour
  float up = sunUp(vW); vec3 amb = mix(vec3(0.0045,0.0085,0.024), vec3(0.0060,0.0125,0.034), 0.5 + 0.5 * N.y); amb = mix(amb, mix(vec3(0.42,0.36,0.30), vec3(0.44,0.58,0.86), 0.5 + 0.5 * N.y) * 0.72, uDay * (0.10 + 0.90 * up)); c += alb * amb * ao;
  if (up > 0.) { float ns = max(dot(N, SUN), 0.); if (trans > 0.) ns = mix(ns, 0.5 + 0.5 * abs(dot(N, SUN)), trans * 0.7); float ss = sunSh(vW, N) * (uCo > 0.5 ? 1. : blob(vW, SUN, 60., uDogS)); c += alb * SUNC * ns * ss * up * (1. + 1.6 * sunRim(vW)); c += alb * vec3(0.30,0.24,0.17) * max(0.3 - 0.7 * N.y, 0.) * up; if (gloss > 0.) c += SUNC * pow(max(dot(N, normalize(SUN + V)), 0.), 80.) * gloss * ss * up; }
  if (gloss > 0.3) { vec3 R = reflect(-V, N); c += sky(normalize(vec3(R.x, abs(R.y) + 0.02, R.z))) * min(0.04 + 0.6 * pow(1. - max(dot(N, V), 0.), 5.), 0.5) * gloss * (uDay > 0.5 ? 0.6 : 1.); }
  if (m == 6) c = c * 1.1 + alb * (vec3(0.012,0.018,0.034) + 0.22 * uDay + lampAt(s, 0.) * at * (uFlip.y > 0.5 ? 0.55 : 0.30)) * max(dot(N, V), 0.);
  o = vec4(haze(c, vW), uCo > 0.5 ? -dist : dist);
}`;
  const FS_WATER = COMMON + LIGHT + `
in vec3 vW, vN, vC; in vec2 vM; out vec4 o; uniform sampler2D uRef; uniform vec2 uRes, uFlip; uniform float uRef1;
float wav(vec2 p){ float t = uTime * W0; return n2(p * 0.8 + vec2(sin(t) , cos(t)) * 1.6) + 0.5 * n2(p * 1.9 - vec2(cos(t * 2.), sin(t * 2.)) * 1.3) + 0.25 * n2(p * 4.3 + vec2(sin(t * 3.), cos(t * 3.)) * 1.2); }
void main(){ vec3 v = vW - uCam; float L = length(v); vec3 d = v / L; if (uFlip.y > 0.5 && vW.x < ${(P0.MIRROR + 0.1).toFixed(2)}) discard; float e = 0.06 + L * 0.004, k = 1. / (1. + L * 0.03); vec2 p = vW.xz; float h0 = wav(p); vec3 N = normalize(vec3(-(wav(p + vec2(e, 0.)) - h0) / e * 0.13 * k, 1., -(wav(p + vec2(0., e)) - h0) / e * 0.13 * k));
  float F = 0.03 + 0.97 * pow(1. - max(dot(N, -d), 0.), 5.); vec3 R = reflect(d, N); R.y = abs(R.y) + 0.01; vec3 rf = uRef1 > 0.5 ? textureLod(uRef, gl_FragCoord.xy / uRes + N.xz * vec2(0.16, 0.30), 0.).rgb : sky(normalize(R));
  vec3 lv = LAMP - vW; float dl = length(lv); vec3 l = lv / dl, L1 = lampAt(uTime - dl / C, 2.2); float at = 3.4 / (1. + pow(dl / 10., 1.4)), up = sunUp(vW), sh = dot(L1, vec3(1.)) > 0.003 ? lampSh(vW, vec3(0.,1.,0.)) : 0.; float deep = smoothstep(2., 26., L); 
  vec3 body = mix(vec3(0.030,0.20,0.21), vec3(0.012,0.095,0.17), deep), c = body * (L1 * at * max(l.y, 0.12) * sh * 0.75 + vec3(0.004,0.008,0.02)); float ss = up > 0. ? sunSh(vW, vec3(0.,1.,0.)) : 0.; c += body * (SUNC * 0.55 * ss + vec3(0.5,0.6,0.8)) * up * uDay * 1.25 + body * uDay * 0.06;
  c = mix(c, rf, clamp(F + 0.10, 0., 1.)); c += L1 * at * 1.6 * pow(max(dot(N, normalize(l - d)), 0.), 220.) * sh; if (up > 0.) c += SUNC * pow(max(dot(N, normalize(SUN - d)), 0.), 420.) * 4. * up * ss;
  o = vec4(haze(c, vW), L); }`;
  const VQ = `layout(location=0) in vec2 aP; out vec2 vUV; void main(){ vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0., 1.); }`;
  const RAY = `uniform vec3 uCF, uCR, uCU; uniform vec2 uTan; vec3 ray(vec2 uv){ return normalize(uCF + (uv.x*2.-1.)*uTan.x*uCR + (uv.y*2.-1.)*uTan.y*uCU); }`;
  const FS_SKY = COMMON + RAY + `in vec2 vUV; out vec4 o; uniform vec2 uFlip; void main(){ vec3 d = ray(vUV); if (uB.x > 0.0005) d = unaber(d); if (uFlip.x > 0.5) d.y = -d.y; if (uFlip.y > 0.5) d.x = -d.x; o = vec4(sky(d), 9000.); }`;
  // la distance à la lampe, face par face (décor fixe : une seule fois)
  const VS_CUBE = `precision highp float; layout(location=0) in vec3 aP; uniform mat4 uVP; out vec3 vP; void main(){ vP = aP; gl_Position = uVP * vec4(aP, 1.); }`;
  const FS_CUBE = `precision highp float; in vec3 vP; out vec4 o; void main(){ o = vec4(length(vP - ${f3(P0.LAMP)}), 0., 0., 1.); }`;
  // la lumière en voyage dans l'air : on avance le long du regard, à pas égaux vus de la lampe
  const FS_AIR = COMMON + RAY + `in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform samplerCube uCube; uniform float uK;
void main(){ vec3 d = ray(vUV); float z = min(abs(textureLod(uT, vUV, 0.).a), 160.); vec3 q = LAMP - uCam; float t0 = dot(q, d), h = max(length(q - d * t0), 0.05); float a = atan(-t0 / h), b = atan((z - t0) / h); vec3 s = vec3(0.); const int N = 120; float j = h21(gl_FragCoord.xy + 0.5);
  for (int i = 0; i < N; i++) { float u = (float(i) + j) / float(N), x = h * tan(mix(a, b, u)); vec3 p = uCam + d * (t0 + x); float r = length(p - LAMP); vec3 c = lampAt(uTime - r / C, 80.); if (dot(c, vec3(1.)) < 0.002) continue; float w = (h * h + x * x) / h * (b - a) / float(N); float sh = step(r - 0.4, textureLod(uCube, (p - LAMP) / r, 0.).r); s += c * w * (1. / (1. + pow(r / 5., 1.55))) * (0.25 + 0.75 * sh) * smoothstep(-0.5, 1., p.y + 0.5); }
  o = vec4(s * uK, 1.); }`;
  const FS_DOWN = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uThr;
void main(){ vec3 c = vec3(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += min(textureLod(uT, vUV + vec2(i, j) * uPx, 0.).rgb, vec3(24.)) * (i == 0 && j == 0 ? 4. : (i == 0 || j == 0 ? 2. : 1.)); c /= 16.; if (uThr > 0.) { float l = dot(c, vec3(0.3,0.5,0.2)); c *= smoothstep(uThr, uThr * 2.6, l); } o = vec4(c, 1.); }`;
  const FS_UP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT, uLow; uniform vec2 uPx; void main(){ vec3 c = vec3(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(uLow, vUV + vec2(i, j) * uPx).rgb * (i == 0 && j == 0 ? 4. : (i == 0 || j == 0 ? 2. : 1.)); o = vec4(texture(uT, vUV).rgb + c / 16., 1.); }`;
  // l'image finale : l'air, le décalage Doppler et l'effet « phare », le halo, la mise en couleur
  const FS_FIN = COMMON + RAY + `in vec2 vUV; out vec4 o; uniform sampler2D uT, uAir, uBloom; uniform vec2 uRes; uniform float uFlash, uExp;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
float spec(vec3 c, float l){ float w = dot(c, vec3(0.33)); float ir = 0.20 * w + 0.16 * c.r, uv = 0.05 * w; return l > 610. ? mix(c.r, ir, smoothstep(610., 730., l)) : l > 545. ? mix(c.g, c.r, (l - 545.) / 65.) : l > 455. ? mix(c.b, c.g, (l - 455.) / 90.) : mix(uv, c.b, smoothstep(362., 455., l)); }
vec3 shift(vec3 c, float D){ return vec3(spec(c, 610. * D), spec(c, 545. * D), spec(c, 455. * D)); }
void main(){ vec4 k = textureLod(uT, vUV, 0.); vec3 c = k.rgb;
  if (uB.x > 0.0005) { vec3 d = ray(vUV); float D = 1. / (uB.y * (1. - uB.x * d.x)); if (k.a > 0.) c = shift(c, clamp(pow(D, D < 1. ? 0.55 : 0.30), 0.70, 1.24)) * clamp(pow(D, D < 1. ? 0.7 : 0.5), 0.36, 1.25) * mix(1., 0.72, smoothstep(0.3, 0.9, uB.x)); }
  vec3 a = vec3(0.); vec2 px = 4. / uRes; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) a += texture(uAir, vUV + vec2(i, j) * px * 1.4).rgb; c += a / 25.;
  c += texture(uBloom, vUV).rgb * 0.055; c = aces(c * uExp); float l = dot(c, vec3(0.30,0.55,0.15)); c = clamp(mix(vec3(l), c, 1.10), 0., 1.); c = pow(c, vec3(1./2.2)); c = mix(c, c*c*(3.-2.*c), 0.22); vec2 z = (vUV - 0.5) * vec2(1.0, 0.9); c *= 1. - 0.32 * smoothstep(0.38, 0.85, length(z)); c = mix(c, vec3(1.0,0.985,0.95), clamp(uFlash, 0., 1.)); c += (h21(gl_FragCoord.xy) - 0.5) / 200.; o = vec4(c, 1.); }`;
  const FS_COMP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uSz; void main(){ vec2 p = 0.375 / uSz; o = vec4((texture(uT, vUV + p*vec2(-1,-1)).rgb + texture(uT, vUV + p*vec2(1,-1)).rgb + texture(uT, vUV + p*vec2(-1,1)).rgb + texture(uT, vUV + p*vec2(1,1)).rgb) * 0.25, 1.); }`;

  let gl, W, H, RS; const PR = {}, B = {}, T = {}, F = {};
  function prog(vs, fs) { const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }; const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; } return { p, u }; }
  function set(pr, o) { for (const k in o) { const e = pr.u[k]; if (!e) continue; const [l, t] = e, v = o[k]; if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.INT) gl.uniform1i(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); } }
  let unit = 0; function tex(pr, name, t) { if (!pr.u[name]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform1i(pr.u[name][0], unit++); }
  function use(pr) { gl.useProgram(pr.p); unit = 0; return pr; }
  function mkTex(w, h, int, fmt, type, fil, data = null, wrap) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, fmt, type, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fil); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fil); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ?? gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return { t, w, h }; }
  function fbo(t, depth, t2) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0); if (t2) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t2.t, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); } if (depth) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, t.w, t.h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); } return { f, w: t.w, h: t.h }; }
  const target = (f) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.f : null); gl.viewport(0, 0, f ? f.w : gl.canvas.width, f ? f.h : gl.canvas.height); };
  function geo(m, inst) { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 44, o); });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); const g = { vao, n: m.idx.length };
    if (inst) { g.all = inst; g.ibuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, g.ibuf); g.arr = new Float32Array(inst.length * 6); gl.bufferData(gl.ARRAY_BUFFER, g.arr.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(4, 1); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 2, gl.FLOAT, false, 24, 16); gl.vertexAttribDivisor(5, 1); g.count = 0; }
    gl.bindVertexArray(null); return g; }
  function fill(g, keep) { let n = 0; for (const e of g.all) if (keep(e)) g.arr.set(e, n++ * 6); g.count = n; gl.bindBuffer(gl.ARRAY_BUFFER, g.ibuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.arr.subarray(0, n * 6)); }
  const quad = () => { gl.bindVertexArray(B.quad); gl.drawArrays(gl.TRIANGLES, 0, 3); };



  const draw = (pr, g, o = {}) => { gl.bindVertexArray(g.vao); set(pr, { uModel: o.model ?? ID }); gl.drawElements(gl.TRIANGLES, o.n ?? g.n, gl.UNSIGNED_INT, (o.i0 ?? 0) * 4); };
  const SEXT = [30, 5, -14, 118]; // le centre et la demi-largeur de l'ombre du soleil
  async function init(canvas, scale = 1) {
    canvas.width = 1080; canvas.height = 1920; gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
    W = Math.round(1080 * scale); H = Math.round(1920 * scale); RS = scale;
    B.quad = gl.createVertexArray(); gl.bindVertexArray(B.quad); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    Object.assign(PR, { mesh: prog(VS, FS), water: prog(VS, FS_WATER), sky: prog(VQ, FS_SKY), cube: prog(VS_CUBE, FS_CUBE), air: prog(VQ, FS_AIR), down: prog(VQ, FS_DOWN), up: prog(VQ, FS_UP), fin: prog(VQ, FS_FIN), comp: prog(VQ, FS_COMP) });
    for (const k of ['terrain', 'town', 'water', 'glass', 'btn', 'dog']) B[k] = geo(S[k]);
    const HF = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], half = (d) => [Math.round(W / d), Math.round(H / d)];
    T.hdr = mkTex(W, H, ...HF, gl.LINEAR); F.hdr = fbo(T.hdr, true); T.mir = mkTex(W, H, ...HF, gl.LINEAR); F.mir = fbo(T.mir, true); T.ref = mkTex(...half(2), ...HF, gl.LINEAR); F.ref = fbo(T.ref, true); T.air = mkTex(...half(4), ...HF, gl.LINEAR); F.air = fbo(T.air);
    T.bl = [2, 4, 8, 16, 32, 64].map((d) => mkTex(...half(d), ...HF, gl.LINEAR)); F.bl = T.bl.map((t) => fbo(t)); T.bu = [2, 4, 8, 16, 32].map((d) => mkTex(...half(d), ...HF, gl.LINEAR)); F.bu = T.bu.map((t) => fbo(t)); T.out = mkTex(W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); F.out = fbo(T.out); T.none = mkTex(1, 1, ...HF, gl.NEAREST);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    { // l'ombre du soleil, une fois
      const N = 6144, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, N, N); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); T.sh = { t, w: N, h: N };
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.viewport(0, 0, N, N); gl.clear(gl.DEPTH_BUFFER_BIT);
      const c = SEXT.slice(0, 3), L = M4.look(c.map((x, i) => x + SUN[i] * 200), c, [0, 1, 0]); B.LVP = M4.mul(M4.ortho(-SEXT[3], SEXT[3], -70, 70, 20, 400), L.m); const p = use(PR.cube); set(p, { uVP: B.LVP }); draw(p, B.terrain); draw(p, B.town); }
    { // la distance à la lampe dans toutes les directions, une fois (le globe et le haut du mât sont trop près : ignorés)
      const N = 2048, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.R32F, N, N); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, p, gl.NEAREST); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, p, gl.CLAMP_TO_EDGE); T.cube = { t, cube: true };
      const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, N, N); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); const L = P0.LAMP;
      [[1, 0, 0, 0, -1, 0], [-1, 0, 0, 0, -1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1], [0, 0, 1, 0, -1, 0], [0, 0, -1, 0, -1, 0]].forEach((e, i) => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, t, 0); gl.viewport(0, 0, N, N); gl.clearBufferfv(gl.COLOR, 0, [9999, 0, 0, 1]); gl.clear(gl.DEPTH_BUFFER_BIT); const p = use(PR.cube); set(p, { uVP: M4.mul(M4.persp(Math.PI / 2, 1, 1.0, 2500), M4.look(L, [L[0] + e[0], L[1] + e[1], L[2] + e[2]], e.slice(3)).m) }); draw(p, B.terrain); draw(p, B.town); }); }
  }
  function camera(t) { const c = P0.cam(t), L = M4.look(c.pos, c.target, [0, 1, 0]), ty = Math.tan(c.fov / 2); return { ...c, L, VP: M4.mul(M4.persp(c.fov, W / H, 0.15, 40000), L.m), tan: [ty * W / H, ty] }; }
  const project = (VP, p) => { const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [((VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w * 0.5 + 0.5) * 1080, (0.5 - (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w * 0.5) * 1920, w]; };
  function dogDraw(pr, t) { // Pixel : le galop suit la distance parcourue
    const D = S.dog, vs = D.vs, d = P0.dog(t), a = d.stride * 2.6, ru = d.run ? 1 : 0, bob = 0.06 * Math.abs(Math.sin(a)) * ru;
    const base = M4.trs(d.x, d.y + bob, d.z, d.ry, d.air ? 0.24 * d.vy : 0.06 * Math.sin(a * 2) * ru, 1 + d.squash * 0.5, 1 - d.squash, 1 + d.squash * 0.5), seg = (n, m) => draw(pr, B.dog, { model: m, i0: D.parts[n][0], n: D.parts[n][1] });
    const piv = (x, y, rz, ry = 0) => M4.mul(M4.mul(base, M4.trs(x, y, 0, ry, rz, 1, 1, 1)), M4.trs(-x, -y, 0, 0, 0, 1, 1, 1));
    seg('body', base); seg('tail', piv(-5 * vs, 6 * vs, 0.15 + 0.15 * Math.sin(a) * ru, 0.55 * Math.sin(t * Math.PI * 4)));
    const L = d.air ? [0.75, 0.6, -0.75, -0.6] : ru ? [0.8 * Math.sin(a), 0.8 * Math.sin(a + 0.7), 0.8 * Math.sin(a + 3.0), 0.8 * Math.sin(a + 3.7)] : [0, 0, 0, 0]; ['fl', 'fr', 'bl', 'br'].forEach((n, i) => seg(n, piv((i < 2 ? 3.5 : -2.5) * vs, 3 * vs, L[i])));
  }
  const texC = (pr, name, t) => { if (!pr.u[name]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t.t); gl.uniform1i(pr.u[name][0], unit++); };
  function render(t) {
    const cam = camera(t), b = P0.warp(t), pos = cam.pos, day = t < 20 ? sm((t - 12.3) / 2.6) : 1 - sm((t - PT.dark - 0.02) / 0.35);
    const pd = (q) => { const d = P0.dog(q); return [d.x, d.y, d.z, d.ry]; }, U0 = { uCam: pos, uB: [b, 1 / Math.sqrt(1 - b * b), 0], uDay: day, uVP: cam.VP, uLVP: B.LVP, uCF: cam.L.f, uCR: cam.L.s, uCU: cam.L.u, uTan: cam.tan };
    // une vue complète du décor ; tt : l'instant montré ; flip : reflet
    const scene = (dst, tt, flip, ref) => {
      const U = { ...U0, uTime: tt, uFlip: flip, uRes: [dst.w, dst.h], uDogA: pd(tt - 0.3), uDogS: pd(tt), uRef1: ref ? 1 : 0, uCo: 0 }; target(dst);
      gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); let p = use(PR.sky); set(p, U); quad(); gl.enable(gl.DEPTH_TEST);
      p = use(PR.mesh); set(p, U); tex(p, 'uShadow', T.sh); texC(p, 'uCube', T.cube); tex(p, 'uMir', dst === F.mir ? T.none : T.mir); draw(p, B.terrain); draw(p, B.town); draw(p, B.btn, { model: M4.trs(P0.BTN[0], P0.BTN[1] + 0.2 - 0.13 * P0.dog(tt).press, P0.BTN[2], 0, 0, 1, 1, 1) }); if (flip[1] < 0.5) draw(p, B.glass); set(p, { uCo: 1 }); dogDraw(p, tt);
      if (flip[0] < 0.5) { p = use(PR.water); set(p, U); tex(p, 'uShadow', T.sh); texC(p, 'uCube', T.cube); tex(p, 'uRef', ref ? T.ref : T.none); draw(p, B.water); }
    };
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    if (t > 8.4 && t < 13.6) { // le miroir : seulement la partie de l'image où il se trouve
      const ps = [-2, 2].flatMap((z) => [1.2, 5.3].map((y) => project(cam.VP, [P0.MIRROR, y, P0.LANE + z]))); if (ps.every((q) => q[2] > 0.1)) { const xs = ps.map((q) => q[0] / 1080 * W), ys = ps.map((q) => (1 - q[1] / 1920) * H), x0 = clamp(Math.min(...xs) - 4, 0, W), y0 = clamp(Math.min(...ys) - 4, 0, H), x1 = clamp(Math.max(...xs) + 4, 0, W), y1 = clamp(Math.max(...ys) + 4, 0, H); if (x1 > x0 && y1 > y0) { gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, x1 - x0, y1 - y0); scene(F.mir, t - P0.LAG, [0, 1], false); gl.disable(gl.SCISSOR_TEST); } } }
    scene(F.ref, t, [1, 0], false); scene(F.hdr, t, [0, 0], true); gl.disable(gl.DEPTH_TEST);
    const UT = { ...U0, uTime: t, uRes: [W, H] }; target(F.air); let p = use(PR.air); tex(p, 'uT', T.hdr); texC(p, 'uCube', T.cube); set(p, { ...UT, uK: 0.0020 * (1 - 0.93 * day) * (1 - sm((t - 12.8) / 0.8) * (t < 20 ? 1 : 0)) }); quad();
    let sr = T.hdr; T.bl.forEach((q, i) => { target(F.bl[i]); p = use(PR.down); tex(p, 'uT', sr); set(p, { uPx: [1 / sr.w, 1 / sr.h], uThr: i ? 0 : 0.9 }); quad(); sr = q; }); let low = T.bl[5]; for (let i = 4; i >= 0; i--) { target(F.bu[i]); p = use(PR.up); tex(p, 'uT', T.bl[i]); tex(p, 'uLow', low); set(p, { uPx: [1 / low.w, 1 / low.h] }); quad(); low = T.bu[i]; }
    target(F.out); p = use(PR.fin); tex(p, 'uT', T.hdr); tex(p, 'uAir', T.air); tex(p, 'uBloom', T.bu[0]); set(p, { ...UT, uFlash: P0.flash(t), uExp: lerp(1.05, 0.80, day) }); quad();
    target(null); p = use(PR.comp); tex(p, 'uT', T.out); set(p, { uSz: [W, H] }); quad(); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const d = P0.dog(t); return { dog: project(cam.VP, [d.x, d.y + 0.6, d.z]), beta: b };
  }
  window.ENGINE = { init, render };
})();
