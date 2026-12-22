// Le moteur du clip « Your dog sees this game like THIS. » (WebGL2) : un seul monde, dessiné une fois par image, puis regardé par six paires d'yeux.
// Le rendu écrit deux images : la lumière visible, et « l'invisible » (ultraviolet renvoyé, chaleur des corps, verdure).
// La dernière étape (FS_EYES) traduit ces deux images selon l'animal, et dessine la transition en forme de pupille.
// Outils (matrices, programmes, halo, profondeur de champ, nuages) repris de hold-b/engine.js et every-jump/engine.js.
(function () {
  const S = window.WORLD, P0 = window.PLAN, { clamp, sm, lerp } = P0;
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
  const SUN = norm([0.40, 0.33, -0.86]), MP = S.MAP;
  const COMMON = `precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler2D;
uniform vec3 uSun, uCam; uniform float uTime; uniform sampler2D uClouds;
const float PI = 3.14159265, W0 = 0.2617994, WY = ${S.WY.toFixed(2)}; const vec3 SUNC = vec3(3.5, 2.08, 1.16) * 1.25; // W0 : tout ce qui oscille boucle en 24 s
float h11(float n){ return fract(sin(n) * 43758.5453); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y), mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm2(vec2 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
float fbm3(vec3 p, int o){ float s = 0., a = .5; for (int i = 0; i < o; i++){ s += a*n3(p); p = p*2.03 + 5.1; a *= .5; } return s; }
vec3 skyBase(vec3 d){
  float h = max(d.y, 0.), mu = max(dot(d, uSun), 0.), az = clamp(dot(normalize(d.xz + 1e-5), normalize(uSun.xz)) * 0.5 + 0.5, 0., 1.);
  vec3 zen = vec3(0.060,0.150,0.44), mid = mix(vec3(0.24,0.24,0.56), vec3(0.62,0.38,0.50), az), hor = mix(vec3(0.86,0.42,0.42), vec3(1.35,0.66,0.30), az * az);
  vec3 c = mix(hor, mid, smoothstep(0.01, 0.25, h)); c = mix(c, zen, smoothstep(0.14, 0.75, h));
  return c + vec3(1.5,0.72,0.30) * pow(mu, 9.) * 0.30 + vec3(2.4,1.4,0.6) * pow(mu, 200.);
}
vec3 sky(vec3 d){ vec3 c = skyBase(d) + vec3(50.,32.,16.) * smoothstep(0.9994, 0.9997, dot(d, uSun)); if (d.y > 0.) { vec4 k = textureLod(uClouds, vec2(atan(d.z, d.x) / (2.*PI) + 0.5, sqrt(clamp(d.y, 0., 1.) / 0.94)), 0.); c = c * k.a + k.rgb; } return c; }
vec3 air(vec3 col, vec3 p){ vec3 v = p - uCam; float L = length(v); vec3 d = v / L; vec3 hz = min(skyBase(normalize(vec3(d.x, 0.05, d.z))), vec3(1.1,0.62,0.50)) * 0.78;
  col = mix(col, hz, 1. - exp(-L / 1500.)); float a = uCam.y - WY, b = p.y - WY, dy = b - a, HH = 11.; float od = 0.0022 * L * (abs(dy) < 0.01 ? exp(-a / HH) : HH * (exp(-a / HH) - exp(-b / HH)) / dy); return mix(col, hz * 1.12, (1. - exp(-max(od, 0.))) * 0.85); }
`;
  const VS = COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aM; layout(location=4) in vec4 iP; layout(location=5) in vec2 iR;
uniform mat4 uVP, uModel; uniform float uInst, uWide; uniform vec3 uDogP; out vec3 vW, vN, vC, vO; out vec2 vM; out vec2 vR;
float gust(vec2 b, float t){ return n2(b * 0.4 - vec2(t * 1.5, t * 0.35)); }
void main(){ vec3 p = aP, n = aN; int m = int(aM.x + 0.5); vO = aP; vR = iR;
  if (uInst > 0.5) { float c = cos(iR.x), s = sin(iR.x); if (m == 11) p = vec3(aP.x * 0.024 * uWide * (0.8 + 0.5 * iR.y), aP.y * iP.w, 0.); else p *= iP.w; p = vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); n = vec3(c*n.x + s*n.z, n.y, -s*n.x + c*n.z); vec3 b = iP.xyz;
    if (m == 11 || m == 12) { float u = min(aP.y, 1.) * min(aP.y, 1.); float g = mix(gust(b.xz, uTime), gust(b.xz, uTime - 24.), smoothstep(20., 24., uTime)); float w = 0.6 * (g - 0.35) + 0.09 * sin(uTime * W0 * 17. + iR.y * 40. + b.x * 2.);
      vec2 lean = vec2(0.9, 0.35) * w + (m == 11 ? 0.42 : 0.16) * vec2(cos(iR.y * 57.), sin(iR.y * 57.)); vec2 q = b.xz - uDogP.xz; lean += normalize(q + 1e-4) * 1.1 * smoothstep(0.85, 0.1, length(q * vec2(0.75, 1.3))) * step(uDogP.y, 0.5);
      p.xz += lean * u * iP.w * 0.7; p.y *= 1. - 0.25 * min(dot(lean, lean), 1.6) * u; if (m == 11) n = normalize(vec3(-lean.x * 0.4, 1., -lean.y * 0.4) + 0.35 * vec3(s, 0., c)); }
    p += b; if (m == 4) { p.x += 0.035 * sin(uTime * W0 * 6. + p.x * 1.3 + p.y); p.z += 0.035 * cos(uTime * W0 * 5. + p.z * 1.7); } if (m == 8) p.x += 0.008 * (p.y - b.y) * sin(uTime * W0 * 6. + b.x);
  } else { p = (uModel * vec4(aP, 1.)).xyz; n = mat3(uModel) * aN; }
  vW = p; vN = n; vC = aC; vM = aM; gl_Position = uVP * vec4(p, 1.); }`;
  const FS = COMMON + `
in vec3 vW, vN, vC, vO; in vec2 vM; in vec2 vR; layout(location=0) out vec4 o; layout(location=1) out vec4 o1; uniform sampler2DShadow uShadow; uniform sampler2D uMap; uniform mat4 uLVP; uniform vec3 uTint, uTint2; uniform float uHeat, uBias;
float shadowAt(vec3 p, vec3 n){ vec4 l = uLVP * vec4(p + n * 0.03, 1.); vec3 s = l.xyz * 0.5 + 0.5; if (any(lessThan(s.xy, vec2(0.005))) || any(greaterThan(s.xy, vec2(0.995))) || s.z > 1.) return 1.; float r = 0., g = h21(gl_FragCoord.xy) * 6.283; mat2 R = mat2(cos(g), sin(g), -sin(g), cos(g)); for (int i = 0; i < 6; i++){ float f = float(i) + 0.5; r += texture(uShadow, vec3(s.xy + R * vec2(cos(f*2.4), sin(f*2.4)) * sqrt(f/6.) * 0.0012, s.z - uBias)); } float e = max(abs(s.x - 0.5), abs(s.y - 0.5)); return mix(r / 6., 1., smoothstep(0.42, 0.495, e)); }
void main(){
  int m = int(vM.x + 0.5); float ao = vM.y, gloss = 0., trans = 0., rough = 60.; vec3 V = normalize(uCam - vW), d = -V, N = normalize(vN), alb = vC; float dist = length(uCam - vW);
  float uv = 0.06, heat = 0.16, green = 0.; // ultraviolet renvoyé, chaleur (0 froid → 1 corps chaud), verdure
  if (m == 2) { vec2 q = (vW.xz - vec2(${MP.x0}., ${MP.z0}.)) / ${MP.w}.; float t = fbm2(vW.xz * 0.5, 4), f = dist < 120. ? fbm2(vW.xz * 7., 3) : 0.45; alb = mix(vec3(0.075,0.19,0.035), vec3(0.24,0.36,0.075), t) * (0.55 + 0.9 * f); green = 0.9; uv = 0.05;
    float pth = exp(-vW.z * vW.z * 1.6) * smoothstep(0.25, 0.5, t + 0.2) * step(abs(vW.x), 200.); alb = mix(alb, vec3(0.46,0.31,0.18) * (0.55 + 0.9 * f), pth * 0.9); green *= 1. - pth;
    if (all(greaterThan(q, vec2(0.))) && all(lessThan(q, vec2(1.)))) { vec4 k = texture(uMap, q); vec3 fc = k.rgb * k.rgb; float sat = max(fc.r, max(fc.g, fc.b)) - min(fc.r, min(fc.g, fc.b)); alb = mix(alb, fc * (0.7 + 0.6 * f), k.a); green = mix(green, 1. - smoothstep(0.12, 0.35, sat + 0.5 * (fc.b + fc.r - fc.g)), k.a); uv = mix(uv, 0.10 + 0.55 * fc.b + 0.22 * fc.g * step(0.35, fc.r) + 0.12 * fc.r, k.a); }
    float far = length((vW.xz - vec2(40., -20.)) * vec2(1., 1.15)); if (far > 320.) { float s = fbm3(vW * 0.02, 4), t3 = fbm3(vW * 0.1, 4), kk = smoothstep(320., 380., far); vec3 a = mix(vec3(0.27,0.21,0.22), vec3(0.52,0.42,0.40), t3); float wood = smoothstep(0.70, 0.84, N.y + (t3 - 0.5) * 0.2) * smoothstep(130., 70., vW.y + 40. * (t3 - 0.5)); a = mix(a, mix(vec3(0.10,0.18,0.05), vec3(0.42,0.20,0.06), smoothstep(0.42, 0.62, s)), wood); a = mix(a, vec3(0.90,0.90,0.96), smoothstep(0.52, 0.68, N.y + (t3 - 0.5) * 0.35) * smoothstep(95., 150., vW.y + 60. * (s - 0.5))); alb = mix(alb, a, kk); green = mix(green, wood, kk); uv = mix(uv, 0.25, kk); } }
  else if (m == 4) { float r = dot(vC.xy, vC.xy), a = atan(vC.y, vC.x); if (r > 0.55 + 0.4 * abs(sin(a * 2.5))) discard; float h = vR.y; vec3 A = h < 0.55 ? vec3(0.62,0.035,0.030) : h < 0.82 ? vec3(0.80,0.17,0.022) : vec3(0.90,0.44,0.035); alb = mix(A * 0.62, A * 1.15 + vec3(0.05,0.03,0.), vC.z); trans = 0.8; ao *= ao; heat = 0.13; uv = 0.05; }
  else if (m == 5) { alb *= 0.6 + 0.9 * fbm3(vO * vec3(9., 3., 9.), 3); heat = 0.17; }
  else if (m == 6) { gloss = 0.4; uv = 0.35; heat = 0.60 + 0.22 * smoothstep(0.35, 0.8, vO.y) - 0.28 * step(vO.y, 0.12); }
  else if (m == 7) { o = vec4(vec3(0.35,2.2,2.8) * 1.3, dist); o1 = vec4(1., 0.95, 0., 1.); return; }
  else if (m == 8) { float u = vC.x, k = vC.y; if (k < 4.) { float e = abs(k), f = fract(u * 15. - e * 1.6); if (e > 0.18 && f < 0.30 + 0.45 * e) discard; } vec3 A = vR.y < 0.62 ? vec3(0.055,0.15,0.055) : vR.y < 0.85 ? vec3(0.50,0.22,0.035) : vec3(0.46,0.09,0.035); alb = A * (0.5 + 0.8 * clamp(u, 0., 1.)); green = vR.y < 0.62 ? 1. : 0.2; uv = 0.04; }
  else if (m == 9) { float r = length(vO.xz); float star = smoothstep(0.02, 0., r - 0.10 - 0.045 * cos(atan(vO.z, vO.x) * 5.)); alb *= mix(0.62, 1.0, max(star, smoothstep(0.215, 0.235, r))); gloss = 0.9; uv = 0.45; heat = 0.2; }
  else if (m == 10) { float st = vC.x * 16., z = step(0.5, fract((st + 3. * abs(fract(vC.y * 3.) - 0.5)) * 0.5)); alb = mix(uTint, uTint2, z); alb = mix(alb, uTint * 0.6, step(vC.y, 0.16)); trans = 0.35; uv = 0.15 + 0.4 * z; heat = 0.45; }
  else if (m == 11) { alb = mix(vec3(0.045,0.135,0.022), vec3(0.24,0.44,0.075), vC.x * (0.75 + 0.5 * vR.y)); alb = mix(alb, vec3(0.62,0.50,0.17), smoothstep(0.86, 1., vR.y) * vC.x * 0.8); trans = 0.62; green = 1.; uv = 0.03; heat = 0.12 + 0.05 * vC.x; }
  else if (m == 12) { float r = vC.y; int k = int(vC.z + 0.5); trans = 0.75; heat = 0.14; if (vC.x < 0.5) { alb = vec3(0.07,0.20,0.035); green = 1.; }
    else if (k == 0) { alb = vC.x > 1.5 ? vec3(0.03,0.02,0.035) : mix(vec3(0.10,0.005,0.01), vec3(0.90,0.040,0.022), smoothstep(0.10, 0.34, r)) * (0.8 + 0.3 * vR.y); uv = vC.x > 1.5 ? 0.02 : 0.34 * smoothstep(0.15, 0.4, r); }
    else if (k == 1) { alb = vC.x > 1.5 ? vec3(0.55,0.22,0.02) * (0.5 + 0.8 * h21(floor(vO.xz * 70.))) : mix(vec3(0.95,0.56,0.02), vec3(1.0,0.76,0.05), r); uv = vC.x > 1.5 ? 0.02 : 1.0 * smoothstep(0.50, 0.60, r); }
    else { alb = vC.x > 1.5 ? vec3(0.22,0.10,0.36) : mix(vec3(0.20,0.13,0.62), vec3(0.23,0.26,0.98), r); uv = vC.x > 1.5 ? 0.05 : 0.55 * smoothstep(0.25, 0.45, r); } }
  else if (m == 13) { alb = mix(uTint, vec3(0.92,0.90,0.86), smoothstep(0.052, 0.044, abs(vO.y))); gloss = 0.8; rough = 70.; uv = 0.08; heat = 0.19; }
  else if (m == 14) { alb *= 0.85 + 0.3 * h31(floor(vO * 60.)); trans = 0.2; heat = uHeat + 0.07 * (h31(floor(vO * 20.)) - 0.5); uv = 0.22; }
  else uv = 0.2;
  float sh = shadowAt(vW, N), nl = dot(N, uSun); if (m == 4) nl = nl * 0.6 + 0.4; if (m == 12) nl = max(nl, 0.) * 0.7 + 0.3;
  vec3 amb = mix(vec3(0.34,0.24,0.20), vec3(0.50,0.52,0.86), 0.5 + 0.5 * N.y) * 0.72;
  vec3 c = alb * (SUNC * max(nl, 0.) * sh + amb * ao); c += alb * SUNC * trans * (0.20 + 0.75 * pow(max(dot(d, uSun), 0.), 3.)) * (0.2 + 0.8 * sh) * (0.25 + 0.75 * ao);
  float U = uv * (0.55 * max(nl, 0.) * sh + 0.75 * ao + 0.25 * trans);
  if (gloss > 0.) { vec3 R = reflect(d, N); float F = 0.04 + 0.96 * pow(1. - max(dot(N, V), 0.), 5.); c += (m == 9 ? alb * 0.9 : vec3(F * 0.6)) * skyBase(normalize(vec3(R.x, abs(R.y) + 0.02, R.z))) * gloss; c += (m == 9 ? alb : vec3(0.09)) * SUNC * pow(max(dot(N, normalize(uSun + V)), 0.), rough) * 4. * gloss * sh; }
  if (m == 6 || m == 14) c = c * 1.15 + alb * vec3(0.42,0.38,0.46) * max(dot(N, V), 0.) + SUNC * 0.06 * pow(1. - max(dot(N, V), 0.), 3.) * sh;
  float hz = 1. - exp(-dist / 900.); o = vec4(air(c, vW), dist); o1 = vec4(mix(U, 0.5, hz), heat * mix(0.93 + 0.14 * n3(vW * 3.), 1., hz), green * (1. - hz), 1.);
}`;
  const FS_WATER = COMMON + `
in vec3 vW, vN, vC, vO; in vec2 vM; in vec2 vR; layout(location=0) out vec4 o; layout(location=1) out vec4 o1;
float wav(vec2 p, float t){ return n2(p * 0.35 + vec2(t * 0.35, t * 0.12)) + n2(p * 0.9 - vec2(t * 0.42, -t * 0.25)) * 0.45 + n2(p * 2.3 + vec2(-t * 0.5, t * 0.7)) * 0.2; }
void main(){ vec3 v = vW - uCam; float L = length(v); vec3 d = v / L; float e = 0.08 + L * 0.002, k = 1. / (1. + L * 0.02); vec2 p = vW.xz; float h0 = wav(p, uTime); vec3 N = normalize(vec3(-(wav(p + vec2(e, 0.), uTime) - h0) / e * 0.16 * k, 1., -(wav(p + vec2(0., e), uTime) - h0) / e * 0.16 * k)); vec3 R = reflect(d, N); R.y = abs(R.y) + 0.01;
  float F = 0.05 + 0.95 * pow(1. - max(dot(N, -d), 0.), 5.); vec3 c = mix(vec3(0.05,0.17,0.24), sky(normalize(R)), clamp(F + 0.22, 0., 1.)); c += SUNC * pow(max(dot(N, normalize(uSun - d)), 0.), 300.) * 5.; o = vec4(air(c, vW), L); o1 = vec4(0.35, 0.05, 0., 1.); }`;
  const VQ = `layout(location=0) in vec2 aP; out vec2 vUV; void main(){ vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0., 1.); }`;
  const FS_SKY = COMMON + `in vec2 vUV; layout(location=0) out vec4 o; layout(location=1) out vec4 o1; uniform vec3 uCF, uCR, uCU; uniform vec2 uTan; void main(){ vec3 d = normalize(uCF + (vUV.x*2.-1.)*uTan.x*uCR + (vUV.y*2.-1.)*uTan.y*uCU); vec3 c = sky(d); o = vec4(c, 9000.); float cl = d.y > 0. ? 1. - textureLod(uClouds, vec2(atan(d.z, d.x) / (2.*PI) + 0.5, sqrt(clamp(d.y, 0., 1.) / 0.94)), 0.).a : 0.; o1 = vec4(mix(0.42, 0.85, smoothstep(0., 0.6, d.y)) * (1. - 0.35 * cl), 0.015 + 0.02 * cl, 0., 1.); }`;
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
      float l = exp(-od * 5.5) + 0.22 * exp(-od * 1.2); float h = (p.y - B) / (T - B); vec3 c = vec3(2.9,1.42,0.98) * l * ph * 1.0 + mix(vec3(0.34,0.24,0.42), vec3(0.22,0.26,0.50), h) * 0.9;
      float a = 1. - exp(-q * st * 13.); acc += Tr * a * c; Tr *= 1. - a; } }
  // au loin les nuages se fondent dans l'air de l'horizon ; quelques cirrus très hauts
  vec3 hz = skyBase(normalize(vec3(d.x, max(d.y, 0.03), d.z))); float f = exp(-t0 / 30.); acc = mix(hz * (1. - Tr), acc, f);
  vec2 cp = d.xz / (d.y + 0.12) * 1.1; float ci = smoothstep(0.45, 0.85, fbm2(cp * vec2(1.1, 3.2) + 0.8 * fbm2(cp * 1.7, 3), 5)) * smoothstep(0.08, 0.3, d.y) * 0.55; acc += Tr * ci * vec3(1.35,0.62,0.50) * (0.55 + 0.8 * pow(max(mu, 0.), 3.)); Tr *= 1. - ci * 0.5;
  o = vec4(acc, Tr);
}`;
  // le pollen doré dans l'air
  const VS_PT = COMMON + `layout(location=0) in vec4 aP; uniform mat4 uVP; uniform float uRS; out vec3 vK; out float vL;
void main(){ vec3 B = vec3(18., 5., 14.); vec3 q = aP.xyz * B + 0.6 * vec3(sin(uTime * W0 * 3. + aP.w * 40.), 0.5 * sin(uTime * W0 * 5. + aP.w * 70.), cos(uTime * W0 * 2. + aP.w * 55.)); vec3 c = uCam + vec3(7., 1., 1.); vec3 p = mod(q - c + B * 0.5, B) - B * 0.5 + c; gl_Position = uVP * vec4(p, 1.); float w = gl_Position.w; gl_PointSize = clamp(30. * (0.5 + aP.w) / max(w, 0.1), 1.5, 26.) * uRS; vK = aP.xyz; vL = (0.4 + 0.6 * sin(uTime * W0 * 8. + aP.w * 60.)) * smoothstep(1., 3., w) * smoothstep(12., 7., uCam.y); }`;
  const FS_PT = `precision highp float; in vec3 vK; in float vL; layout(location=0) out vec4 o; layout(location=1) out vec4 o1; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float a = exp(-dot(q, q) * 5.) * max(vL, 0.); o = vec4(vec3(3.0,2.0,1.0), a * 0.5); o1 = vec4(1., 0., 0., a * 0.25); }`;
  const FS_DOWN = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uThr;
void main(){ vec3 c = vec3(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += min(textureLod(uT, vUV + vec2(i, j) * uPx, 0.).rgb, vec3(24.)) * (i == 0 && j == 0 ? 4. : (i == 0 || j == 0 ? 2. : 1.)); c /= 16.; if (uThr > 0.) { float l = dot(c, vec3(0.3,0.5,0.2)); c *= smoothstep(uThr, uThr * 2.6, l); } o = vec4(c, 1.); }`;
  const FS_UP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT, uLow; uniform vec2 uPx; void main(){ vec3 c = vec3(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture(uLow, vUV + vec2(i, j) * uPx).rgb * (i == 0 && j == 0 ? 4. : (i == 0 || j == 0 ? 2. : 1.)); o = vec4(texture(uT, vUV).rgb + c / 16., 1.); }`;
  const FS_DOF = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uRes; uniform float uFoc, uK;
float coc(float z){ float a = z < uFoc ? 1.7 * (uFoc / z - 1.) : 0.30 * (1. - uFoc / z); return clamp(max(a - 0.06, 0.) * uK, 0., 1.) * 0.0105; }
void main(){ vec4 c0 = textureLod(uT, vUV, 0.); float r0 = coc(c0.a); vec3 s = c0.rgb; float w = 1.; float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) * 6.283;
  for (int i = 1; i <= 40; i++){ float f = float(i) / 40., r = sqrt(f) * 0.0105, a = float(i) * 2.39996 + g; vec4 c = textureLod(uT, vUV + vec2(cos(a), sin(a) * uRes.x / uRes.y) * r, 0.); float k = coc(c.a); if (c.a > c0.a + 0.5) k = min(k, r0 * 1.0); float q = smoothstep(r - 0.0009, r + 0.0009, k); s += min(c.rgb, vec3(14.)) * q; w += q; } o = vec4(s / w, c0.a); }`;
  // les yeux
  const FS_EYES = `precision highp float; precision highp int; in vec2 vUV; out vec4 o; uniform sampler2D uT, uInv, uBloom, uSoft, uInvS; uniform vec2 uRes, uEye; uniform int uA, uB, uShape; uniform float uK, uTime, uYou, uNight;
const float PI = 3.14159265;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
float lum(vec3 c){ return dot(c, vec3(0.30,0.55,0.15)); }
vec3 hsv(vec3 c){ float M = max(c.r, max(c.g, c.b)), m = min(c.r, min(c.g, c.b)), d = M - m, h = d < 1e-4 ? 0. : M == c.r ? mod((c.g - c.b) / d, 6.) : M == c.g ? (c.b - c.r) / d + 2. : (c.r - c.g) / d + 4.; return vec3(h / 6., M > 0. ? d / M : 0., M); }
vec3 rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(0., 2./3., 1./3.)) * 6. - 3.); return c.z * mix(vec3(1.), clamp(p - 1., 0., 1.), c.y); }
vec3 soft(sampler2D t, vec2 uv, float r){ vec3 s = vec3(0.); float w = 0.; for (int i = 0; i < 20; i++) { float f = (float(i) + 0.5) / 20., a = float(i) * 2.39996; float k = 1. - 0.6 * f; s += textureLod(t, uv + vec2(cos(a), sin(a) * uRes.x / uRes.y) * sqrt(f) * r, 0.).rgb * k; w += k; } return s / w; }
vec3 seen(vec2 uv){ vec3 c = textureLod(uT, uv, 0.).rgb; if (uYou > 0.01) c = mix(c, soft(uSoft, uv, 0.011), uYou); c += texture(uBloom, uv).rgb * 0.06; c = aces(c * 0.86); float l = lum(c); return clamp(mix(vec3(l), c, 1.07), 0., 1.); }
// 3 : l'abeille — l'ultraviolet devient bleu, le bleu devient vert, le vert devient rouge ; le rouge disparaît, la verdure s'éteint
vec3 bee(vec2 uv){ vec3 c = seen(uv); vec3 g = textureLod(uInv, uv, 0.).rgb; float gr = clamp(g.b, 0., 1.), u = g.r; float G = c.g * c.g * 0.9 + c.g * 0.2; vec3 b = vec3(G * 0.95 + 0.42 * u * u, c.b * 0.62 + 0.16 * u, u * 1.05 + 0.10 * c.b); vec3 v = vec3(0.028,0.105,0.120) * (0.35 + 2.4 * lum(c)); b = mix(b, v, gr * 0.93); return clamp(b, 0., 1.); }
// 5 : le serpent — la chaleur, floue, dans le noir
vec3 fire(float x){ x = clamp(x, 0., 1.); vec3 c = mix(vec3(0.004,0.004,0.022), vec3(0.075,0.012,0.20), smoothstep(0.04, 0.22, x)); c = mix(c, vec3(0.52,0.02,0.30), smoothstep(0.22, 0.42, x)); c = mix(c, vec3(1.0,0.22,0.03), smoothstep(0.40, 0.62, x)); c = mix(c, vec3(1.0,0.72,0.08), smoothstep(0.60, 0.80, x)); return mix(c, vec3(1.0,0.98,0.82), smoothstep(0.80, 0.98, x)); }
vec3 dark(vec2 uv){ return seen(uv) * vec3(0.014,0.024,0.060) * 0.9 + vec3(0.0015,0.002,0.006); }
// 7 : la crevette-mante — douze couleurs, pas de nuances entre elles (interprétation de « reconnaît, mais compare mal »)
const vec3 P12[12] = vec3[12](vec3(0.86,0.055,0.03), vec3(1.0,0.62,0.04), vec3(0.93,0.90,0.10), vec3(0.30,0.72,0.08), vec3(0.03,0.42,0.13), vec3(0.03,0.62,0.50), vec3(0.06,0.55,0.93), vec3(0.05,0.17,0.80), vec3(0.26,0.09,0.72), vec3(0.62,0.12,0.72), vec3(0.95,0.25,0.52), vec3(1.0,0.93,0.82));
vec3 twelve(vec2 uv){ vec3 c = aces(soft(uSoft, uv, 0.0022) * 0.92); c = mix(vec3(lum(c)), c, 1.25); vec3 h = hsv(clamp(c, 0., 1.)); float x = fract(h.x + 0.045); int i = x < 0.115 ? 0 : x < 0.165 ? 1 : x < 0.215 ? 2 : x < 0.30 ? 3 : x < 0.43 ? 4 : x < 0.55 ? 5 : x < 0.655 ? 6 : x < 0.73 ? 7 : x < 0.79 ? 8 : x < 0.88 ? 9 : 10; if (h.y < 0.40 && h.z > 0.42) i = h.x > 0.5 && h.x < 0.74 && h.y > 0.14 ? 6 : 11; float v = h.z < 0.10 ? 0.14 : h.z < 0.26 ? 0.36 : h.z < 0.55 ? 0.66 : 1.; return P12[i] * v; }
vec3 eye(int m, vec2 uv){
  if (m == 1) { vec3 c = mix(seen(uv), aces(soft(uSoft, uv, 0.0032) * 0.92), 0.55); vec3 a = vec3(dot(c, vec3(0.26,0.96,-0.22)), dot(c, vec3(0.20,0.73,0.07)), dot(c, vec3(-0.01,0.0,1.01))); return clamp(mix(vec3(lum(a)), a, 0.92), 0., 1.); }
  if (m == 2) { vec2 p = 1.3 / uRes; vec3 c = seen(uv); float l = lum(c), b = (lum(seen(uv + vec2(p.x, 0.))) + lum(seen(uv - vec2(p.x, 0.))) + lum(seen(uv + vec2(0., p.y))) + lum(seen(uv - vec2(0., p.y)))) * 0.25; c = c * (1. + 0.5 * (1. - uYou) * clamp((l - b) / max(l, 0.05), -0.6, 0.6)); return clamp(mix(vec3(lum(c)), c, 1.12), 0., 1.); }
  if (m == 3) return bee(uv);
  if (m == 4) return dark(uv);
  if (m == 5) { float h = soft(uInvS, uv, 0.0105).g * 0.82 + textureLod(uInvS, uv, 0.).g * 0.18; h = pow(max(h - 0.03, 0.) * 1.06, 1.12); return fire(h) + dark(uv) * 0.6 + 0.016 * (h21(floor(uv * uRes / 3.) + floor(uTime * 15.)) - 0.5) * h; }
  if (m == 6) { vec3 c = seen(uv); vec3 h = hsv(c); float w = 0.05 * sin(uv.y * 14. + uTime * 2.) + 0.05 * sin(uv.x * 11. - uTime * 1.5); vec3 k = rgb(vec3(h.x * 1.6 + 0.95 * uv.y + 0.40 * uv.x + 0.30 * h.z + w - uTime * 0.06, clamp(h.y * 0.7 + 0.42, 0., 0.92), pow(h.z, 0.80) * 1.10)); return clamp(k, 0., 1.); }
  if (m == 7) return twelve(uv);
  return seen(uv);
}
void main(){
  vec2 px = vec2(vUV.x * 1080., vUV.y * 1920.), c = vec2(uEye.x * 1080., uEye.y * 1920.), q = px - c; float s = 1., e = 1e4, ring = 0.; vec3 ringC = vec3(1.0,0.72,0.25); vec2 uv = vUV; // s : 1 = nouvel œil ; e : distance au bord
  if (uShape == 1) { e = abs(px.x - uK * 1080.); s = step(uK * 1080., px.x); ringC = vec3(1.); }
  else if (uShape == 2) { float R = 30. + 2150. * uK * uK, d = length(q); e = abs(d - R); s = step(d, R); ring = smoothstep(150., 0., d - R) * step(R, d) * (0.55 + 0.45 * sin(atan(q.y, q.x) * 60. + sin(d * 0.1))); }
  else if (uShape == 3) { vec2 r = vec2(1., 1.7320508), g = px / 46., a = mod(g, r) - r * 0.5, b = mod(g - r * 0.5, r) - r * 0.5, w = dot(a, a) < dot(b, b) ? a : b; vec2 id = g - w; float d = length(id * 46. - c) / 1500., k = clamp((uK * 1.9 - d * 0.9 - 0.15 * h21(id)) * 3.2, 0., 1.); vec2 aw = abs(w); float hx = max(dot(aw, normalize(r)), aw.x); s = step(hx, 0.5 * k); e = abs(hx - 0.5 * k) * 46.; if (k <= 0. || k >= 1.) e = 1e4; ringC = vec3(1.0,0.8,0.3); }
  else if (uShape == 4) s = uK;
  else if (uShape == 5) { float hh = 1500. * smoothstep(0., 0.35, uK) , ww = 26. * smoothstep(0., 0.2, uK) + 1500. * pow(uK, 3.2); float y = clamp(abs(q.y) / hh, 0., 1.), W = ww * (1. - pow(y, 2.2)); e = abs(abs(q.x) - W); s = step(abs(q.x), W); if (y >= 1.) { s = 0.; e = 1e4; } ringC = vec3(0.55,1.0,0.15); ring = smoothstep(110., 0., abs(q.x) - W) * (1. - s) * (1. - y) * 0.8; }
  else if (uShape == 6) { float i = floor(px.x / 90.), k = clamp(uK * 1.9 - 0.075 * i, 0., 1.); k = k * k * (3. - 2. * k); float Y = 1920. * (mod(i, 2.) < 0.5 ? 1. - k : k); s = mod(i, 2.) < 0.5 ? step(Y, px.y) : step(px.y, Y); e = k <= 0. || k >= 1. ? 1e4 : abs(px.y - Y); ringC = 0.5 + 0.5 * cos(6.283 * (i / 12. + vec3(0., 0.67, 0.33))); }
  else if (uShape == 7) { float k = uK * uK * (3. - 2. * uK), W = 200. + 2600. * k, Hh = 1900. * k; float y = Hh * (1. - pow(min(abs(q.x) / W, 1.), 2.)); e = abs(abs(q.y) - y); s = step(abs(q.y), y); ringC = vec3(1.0,0.92,0.8); }
  vec3 col; if (uShape == 4) col = mix(eye(uA, uv), eye(uB, uv), s); else col = eye(s > 0.5 ? uB : uA, uv);
  col = pow(col, vec3(1./2.2)); col = mix(col, col*col*(3.-2.*col), 0.30); vec2 z = (vUV - 0.5) * vec2(1.0, 0.9); col *= 1. - 0.34 * smoothstep(0.38, 0.85, length(z));
  if (uShape == 2) col = mix(col, ringC * (0.35 + 0.65 * ring), ring * 0.85 * (1. - uK));
  if (uShape == 5) col = mix(col, ringC * ring, ring * 0.8 * (1. - uK));
  float gl = uShape == 1 ? smoothstep(5., 3.5, e) : (exp(-e / 5.) + exp(-e / 40.) * 0.35) * (uShape == 0 || uShape == 4 ? 0. : 1. - 0.6 * uK); col = mix(col, ringC, clamp(gl, 0., 1.));
  o = vec4(col, 1.); }`;
  const FS_COMP = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uB; uniform vec2 uSz; void main(){ vec2 p = 0.375 / uSz; o = vec4((texture(uB, vUV + p*vec2(-1,-1)).rgb + texture(uB, vUV + p*vec2(1,-1)).rgb + texture(uB, vUV + p*vec2(-1,1)).rgb + texture(uB, vUV + p*vec2(1,1)).rgb) * 0.25, 1.); }`;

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


  async function init(canvas, scale = 1) {
    canvas.width = 1080; canvas.height = 1920; gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('EXT_float_blend');
    W = Math.round(1080 * scale); H = Math.round(1920 * scale); RS = scale;
    B.quad = gl.createVertexArray(); gl.bindVertexArray(B.quad); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    Object.assign(PR, { mesh: prog(VS, FS), water: prog(VS, FS_WATER), sky: prog(VQ, FS_SKY), cloud: prog(VQ, FS_CLOUD), pt: prog(VS_PT, FS_PT), down: prog(VQ, FS_DOWN), up: prog(VQ, FS_UP), dof: prog(VQ, FS_DOF), eyes: prog(VQ, FS_EYES), comp: prog(VQ, FS_COMP) });
    for (const k of ['terrain', 'water', 'dog', 'rab', 'ears', 'ball', 'coin', 'log', 'town', 'sails', 'balloon']) B[k] = geo(S[k]);
    B.mapleN = geo(S.MAPLE, S.mapleN); B.mapleM = geo(S.MAPLE_F, S.mapleN); B.mapleF = geo(S.MAPLE_F, S.mapleF); B.pineF = geo(S.PINE[2], S.pineF); B.grass = geo(S.BLADE, S.grass); B.fl = S.FLOWERS.map((f, i) => geo(f, S.FL[i])); fill(B.mapleF, () => true); fill(B.pineF, () => true);
    { B.pts = gl.createVertexArray(); gl.bindVertexArray(B.pts); const a = new Float32Array(260 * 4); for (let i = 0; i < a.length; i++) a[i] = S.rnd(); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); }
    const HF = [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], half = (d) => [Math.round(W / d), Math.round(H / d)], L8 = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    T.hdr = mkTex(W, H, ...HF, gl.LINEAR); T.inv = mkTex(W, H, ...HF, gl.LINEAR); F.hdr = fbo(T.hdr, true, T.inv); T.dof = mkTex(W, H, ...HF, gl.LINEAR); F.dof = fbo(T.dof); T.invS = mkTex(...half(4), ...HF, gl.LINEAR); F.invS = fbo(T.invS); T.soft = mkTex(...half(2), ...HF, gl.LINEAR); F.soft = fbo(T.soft);
    T.bl = [2, 4, 8, 16, 32, 64].map((d) => mkTex(...half(d), ...HF, gl.LINEAR)); F.bl = T.bl.map((t) => fbo(t)); T.bu = [2, 4, 8, 16, 32].map((d) => mkTex(...half(d), ...HF, gl.LINEAR)); F.bu = T.bu.map((t) => fbo(t)); T.out = mkTex(W, H, ...L8, gl.LINEAR); F.out = fbo(T.out);
    { const N = 2048, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, N, N); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); T.sh = { t, w: N, h: N }; const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); F.sh = { f, w: N, h: N };
      const e = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, e); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, 1, 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); T.shNo = { t: e }; }
    T.none = mkTex(1, 1, ...L8, gl.NEAREST); T.map = mkTex(MP.n, MP.n, ...L8, gl.LINEAR, MP.data); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    { const w = 3072, h = 560; T.clouds = mkTex(w, h, ...HF, gl.LINEAR, null, gl.REPEAT); const f = fbo(T.clouds); gl.disable(gl.DEPTH_TEST); target(f); const p = use(PR.cloud); set(p, { uSun: SUN, uCam: [0, 0, 0], uTime: 0 }); tex(p, 'uClouds', T.none); quad(); }
  }
  function camera(t) { const c = P0.cam(t), L = M4.look(c.pos, c.target, [0, 1, 0]), pr = M4.persp(c.fov, W / H, 0.2, 9000), ty = Math.tan(c.fov / 2); return { ...c, L, VP: M4.mul(pr, L.m), tan: [ty * W / H, ty] }; }
  const project = (VP, p) => { const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [((VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w * 0.5 + 0.5) * 1080, (0.5 - (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w * 0.5) * 1920, w]; };
  const draw = (pr, g, o = {}) => { gl.bindVertexArray(g.vao); set(pr, { uModel: o.model ?? ID, uInst: g.all ? 1 : 0 }); if (g.all) { if (g.count) gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0, g.count); } else gl.drawElements(gl.TRIANGLES, o.n ?? g.n, gl.UNSIGNED_INT, (o.i0 ?? 0) * 4); };
  const rotX = (a) => new Float32Array([1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1]);

  function dogDraw(pr, t) { // Pixel : le galop suit la distance parcourue
    const D = S.dog, vs = D.vs, d = P0.dog(t), gy = S.groundH(d.x, 0), a = d.stride * 2.6, ru = d.air ? 0 : 1, bob = 0.05 * Math.abs(Math.sin(a)) * ru;
    const base = M4.trs(d.x, gy + d.y + bob, 0, 0, d.air ? 0.28 * d.vy : 0.05 * Math.sin(a * 2), 1 + d.squash * 0.5, 1 - d.squash, 1 + d.squash * 0.5), seg = (n, m) => draw(pr, B.dog, { model: m, i0: D.parts[n][0], n: D.parts[n][1] });
    const piv = (x, y, rz, ry = 0) => M4.mul(M4.mul(base, M4.trs(x, y, 0, ry, rz, 1, 1, 1)), M4.trs(-x, -y, 0, 0, 0, 1, 1, 1));
    seg('body', base); seg('tail', piv(-5 * vs, 6 * vs, 0.15 + 0.15 * Math.sin(a), 0.5 * Math.sin(t * Math.PI * 4)));
    const L = d.air ? [0.75, 0.6, -0.75, -0.6] : [0.75 * Math.sin(a), 0.75 * Math.sin(a + 0.7), 0.75 * Math.sin(a + 3.0), 0.75 * Math.sin(a + 3.7)]; ['fl', 'fr', 'bl', 'br'].forEach((n, i) => seg(n, piv((i < 2 ? 3.5 : -2.5) * vs, 3 * vs, L[i]))); return [d.x, d.y, 0];
  }
  const RED = [0.86, 0.022, 0.022], ORANGE = [0.98, 0.20, 0.012], CL = [[0.80, 0.045, 0.045], [0.93, 0.50, 0.05], [0.72, 0.06, 0.16], [0.86, 0.20, 0.04]], CL2 = [[0.95, 0.88, 0.76], [0.80, 0.10, 0.06], [0.95, 0.80, 0.40], [0.95, 0.88, 0.76]];
  function render(t) {
    const cam = camera(t), v = P0.view(t), dg = P0.dog(t), pos = cam.pos, f = cam.L.f, zoom = cam.fov / 0.95, high = pos[1] > 14;
    // l'herbe et les fleurs : seulement dans le champ, et plus rares (mais plus larges) au loin
    const s = cam.L.s, u = cam.L.u, tx = cam.tan[0], ty = cam.tan[1], see = (e, far, soft) => { const x = e[0] - pos[0], y = e[1] - pos[1], z = e[2] - pos[2], w = x * f[0] + y * f[1] + z * f[2]; if (w < -0.5) return false; const g = w * zoom; if (g > far) return false; if (g > soft && e[5] * 7.13 % 1 > (far - g) / (far - soft) * 0.85 + 0.15) return false; const m = 0.9; return Math.abs(x * s[0] + y * s[1] + z * s[2]) < w * tx + m && Math.abs(x * u[0] + y * u[1] + z * u[2]) < w * ty + m; };
    fill(B.grass, (e) => see(e, 30, 9)); B.fl.forEach((g, i) => fill(g, (e) => see(e, i ? 75 : 95, 30))); const nearT = (e) => Math.hypot(e[0] - pos[0], e[2] - pos[2]) < 17 && !high; fill(B.mapleN, nearT); fill(B.mapleM, (e) => !nearT(e));
    // le soleil éclaire autour de ce qu'on regarde
    const wide = high ? clamp((cam.fov - 0.05) / 0.5) : 0, foc3 = t > 7.5 && t < 17 ? [P0.RAB[0] - 1.5, 0.3, P0.RAB[1] - 0.8] : [high ? -20 : pos[0] + 6, 0.5, high ? 0 : pos[2] * 0.4], ext = lerp(high ? 6 : t > 10.3 && t < 16.4 ? 8 : 12, 190, sm(wide));
    const Ls = M4.look(foc3.map((x, i) => x + SUN[i] * 400), foc3, [0, 1, 0]), LVP = M4.mul(M4.ortho(-ext, ext, -ext, ext, 40, 800), Ls.m);
    const U = { uSun: SUN, uCam: pos, uTime: t, uVP: cam.VP, uLVP: LVP, uCF: f, uCR: s, uCU: u, uTan: cam.tan, uRS: RS, uTint: [1, 1, 1], uTint2: [1, 1, 1], uWide: high ? 1.6 : 1.15, uDogP: [dg.x, dg.y, 0], uHeat: 0.9, uBias: 0.0004 + ext * 0.000012 };
    const scene = (p, sh) => {
      if (!sh) { draw(p, B.terrain); draw(p, B.pineF); } if (!sh || ext > 40) { draw(p, B.mapleF); draw(p, B.town); } draw(p, B.mapleN); draw(p, B.mapleM); if (!sh) draw(p, B.grass); if (!sh || !high) B.fl.forEach((g) => draw(p, g));
      draw(p, B.sails, { model: M4.mul(M4.trs(S.MILL[0] - 3.1, S.MILL[2], S.MILL[1], 0, 0, 1, 1, 1), rotX(t / 24 * Math.PI * 2 * 3)) });
      if (!sh) S.BALLOONS.forEach(([x, y, z, r, c], i) => { set(p, { uTint: CL[c], uTint2: CL2[c] }); draw(p, B.balloon, { model: M4.trs(x + 1.5 * Math.sin(t / 24 * Math.PI * 2 + i), y + 0.8 * Math.sin(t / 24 * Math.PI * 4 + i * 2), z, i + t / 24 * Math.PI * 2 / 16 * 2, 0, r, r, r) }); });
      const x0 = dg.x; for (let k = Math.floor((x0 - 16) / 10); k < (x0 + 90) / 10; k++) { const x = k * 10 + 5; draw(p, B.log, { model: M4.trs(x, S.groundH(x, 0), 0, 0, 0, 1, 1, 1) }); }
      for (let k = Math.ceil((x0 + 0.35) / 2.5); k < (x0 + 60) / 2.5; k++) { const x = k * 2.5, lg = ((k % 4) + 4) % 4 === 2; draw(p, B.coin, { model: M4.mul(M4.trs(x, S.groundH(x, 0) + (lg ? 2.05 : 0.8) + 0.06 * Math.sin(t * Math.PI * 2 + k), 0, t * Math.PI / 1.5 + k * 0.6, 0, 1, 1, 1), rotX(Math.PI / 2)) }); }
      dogDraw(p, t);
      const b = P0.ball(t), b2 = P0.ball2(t), bd = (q, c) => { const r = 0.40, sq = Math.max(0, 0.16 - q.y) * 1.2; set(p, { uTint: c }); draw(p, B.ball, { model: M4.trs(q.x, S.groundH(q.x, q.z) + r * (1 - sq) + q.y, q.z, 0.5, -q.x / r * 0.55, 1 + sq * 0.5, 1 - sq, 1 + sq * 0.5) }); }; bd(b, RED); if (b2.on) bd(b2, ORANGE);
      if (t > 6.5 && t < 20.5) for (const r of P0.RABBITS) { const q = P0.rabbit(r, t), mm = M4.trs(q.x, S.groundH(q.x, q.z) + q.y, q.z, q.ry, -q.nod, r.s, r.s, r.s); set(p, { uHeat: 0.93 }); draw(p, B.rab, { model: mm }); set(p, { uHeat: 0.74 }); draw(p, B.ears, { model: M4.mul(mm, M4.mul(M4.trs(0.1, 0.47, 0, 0, -q.ear + 0.22, 1, 1, 1), M4.trs(-0.1, -0.47, 0, 0, 0, 1, 1, 1))) }); }
    };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const bindAll = (p, no) => { tex(p, 'uClouds', T.clouds); tex(p, 'uMap', T.map); tex(p, 'uShadow', no ? T.shNo : T.sh); };
    target(F.sh); gl.clear(gl.DEPTH_BUFFER_BIT); let p = use(PR.mesh); set(p, { ...U, uVP: LVP }); bindAll(p, true); scene(p, true);
    target(F.hdr); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); p = use(PR.sky); set(p, U); bindAll(p); quad(); gl.enable(gl.DEPTH_TEST);
    p = use(PR.mesh); set(p, U); bindAll(p); scene(p, false); p = use(PR.water); set(p, U); bindAll(p); draw(p, B.water);
    if (!high) { p = use(PR.pt); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); set(p, U); bindAll(p); gl.bindVertexArray(B.pts); gl.drawArrays(gl.POINTS, 0, 260); gl.depthMask(true); gl.disable(gl.BLEND); } gl.disable(gl.DEPTH_TEST);
    // la mise au point : Pixel, puis les fleurs, puis les lapins
    const D3 = (q) => (q[0] - pos[0]) * f[0] + (q[1] - pos[1]) * f[1] + (q[2] - pos[2]) * f[2], fd = Math.max(1, D3([dg.x + 1, 0.6, 0])), ff = 1.75, fr = Math.max(1, D3([P0.RAB[0], 0.3, P0.RAB[1]])), a1 = sm((t - 12.7) / 0.9), a2 = sm((t - 16.6) / 0.8), foc = t < 6 || t > 17.4 ? fd : lerp(lerp(ff, fr, a1), fd, a2), kd = high ? 0 : t > 10 && t < 13 ? 0.75 : 0.5; let src = T.hdr;
    if (kd > 0.02) { target(F.dof); p = use(PR.dof); tex(p, 'uT', T.hdr); set(p, { uRes: [W, H], uFoc: foc, uK: kd }); quad(); src = T.dof; }
    target(F.invS); p = use(PR.down); tex(p, 'uT', T.inv); set(p, { uPx: [1.5 / W, 1.5 / H], uThr: 0 }); quad(); target(F.soft); tex(use(PR.down), 'uT', src); set(p, { uPx: [1 / W, 1 / H], uThr: 0 }); quad();
    let sr = src; T.bl.forEach((b, i) => { target(F.bl[i]); p = use(PR.down); tex(p, 'uT', sr); set(p, { uPx: [1 / sr.w, 1 / sr.h], uThr: i ? 0 : 0.9 }); quad(); sr = b; }); let low = T.bl[5]; for (let i = 4; i >= 0; i--) { target(F.bu[i]); p = use(PR.up); tex(p, 'uT', T.bl[i]); tex(p, 'uLow', low); set(p, { uPx: [1 / low.w, 1 / low.h] }); quad(); low = T.bu[i]; }
    const at = project(cam.VP, v.shape === 2 ? [dg.x + 1, 1, 0] : v.shape === 3 ? [P0.RAB[0], 0.3, P0.RAB[1]] : v.shape === 5 ? [P0.RAB[0], 0.4, P0.RAB[1]] : [dg.x + 2, 0.8, 0]), eye = at[2] > 0 ? [clamp(at[0] / 1080, 0.15, 0.85), clamp(1 - at[1] / 1920, 0.2, 0.8)] : [0.5, 0.5];
    target(F.out); p = use(PR.eyes); tex(p, 'uT', src); tex(p, 'uInv', T.inv); tex(p, 'uInvS', T.invS); tex(p, 'uSoft', T.soft); tex(p, 'uBloom', T.bu[0]); set(p, { uRes: [W, H], uEye: eye, uA: v.a, uB: v.b, uShape: v.shape, uK: v.k, uTime: t, uYou: P0.youBlur(t) }); quad();
    target(null); p = use(PR.comp); tex(p, 'uB', T.out); set(p, { uSz: [W, H] }); quad(); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const gp = (q, r = 0.4) => project(cam.VP, [q.x, S.groundH(q.x, q.z) + r + q.y, q.z]); return { ball: gp(P0.ball(t)), ball2: gp(P0.ball2(t)), rab: project(cam.VP, [P0.RAB[0], 0.3, P0.RAB[1]]), v };
  }
  window.ENGINE = { init, render };
})();
