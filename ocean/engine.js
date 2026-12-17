// Le moteur du clip « This ocean starts as a FLAT sheet. », écrit de zéro en WebGL2.
// L'océan est ce que font les jeux : une grille plate d'environ un million de triangles, que le shader soulève avec des vagues.
// Chaque technique se règle à part (le plan les allume une à une) :
//   amp1   : une seule vague (la houle) ; ampN : les 39 autres ; detail : les rides
//   chop   : vagues de Gerstner (les points roulent en cercles : crêtes pointues, creux larges)
//   fres   : Fresnel (reflet du ciel à l'horizon, eau profonde sous nos pieds) ; avant : une eau « peinte » en bleu
//   sss    : la lumière du soleil qui traverse les crêtes fines
//   foam   : l'écume, là où la surface se resserre (jacobien des vagues de Gerstner)
//   wire   : les arêtes de la grille
// Autour : ciel du soir calculé au pixel (nuages éclairés par en dessous), la barque de Pixel qui flotte sur les mêmes vagues,
// le phare et son faisceau dans l'air, reflets des objets dans l'eau, halo, rayons du soleil, étalonnage.
(function () {
  const S = window.SCENE, WV = window.WAVES;
  const M4 = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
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
  const SUN = norm(window.SUNDIR || [0.11, 0.058, -1]);
  const NA = 384, NR = 1280, R0 = 0.4, RMAX = 4500, A0 = -1.36, A1 = 1.36; // la grille : un éventail de 384 × 1 280 cases devant la caméra
  const NW = WV.NW;

  const COMMON = `
precision highp float; precision highp int;
uniform vec3 uSun, uCam; uniform float uTime, uLoop;
const float PI = 3.14159265;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 6; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
float fbm3(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 3; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
// le ciel du soir : dégradé, soleil bas, halo, nuages éclairés par en dessous
vec3 skyGrad(vec3 d){
  float h = max(d.y, 0.0), mu = dot(d, uSun);
  float az = dot(normalize(vec2(d.x, d.z) + 1e-5), normalize(uSun.xz)) * 0.5 + 0.5; // 1 côté soleil, 0 dos au soleil
  vec3 zen = vec3(0.018, 0.03, 0.10), mid = vec3(0.13, 0.075, 0.22);
  vec3 low = mix(vec3(0.22, 0.09, 0.2), vec3(0.62, 0.17, 0.14), pow(az, 4.0));
  vec3 hor = mix(vec3(0.42, 0.16, 0.22), vec3(1.1, 0.36, 0.12), pow(az, 6.0));
  vec3 c = mix(hor, low, smoothstep(0.0, 0.06, h));
  c = mix(c, mid, smoothstep(0.04, 0.26, h));
  c = mix(c, zen, smoothstep(0.2, 0.9, h));
  float sw = max(mu, 0.0);
  c += vec3(1.3, 0.38, 0.07) * pow(sw, 40.0) * 0.9 * (1.0 - smoothstep(0.0, 0.3, h));
  c += vec3(2.6, 1.05, 0.3) * pow(sw, 300.0) * 1.2;
  c += vec3(4.0, 2.2, 0.8) * pow(sw, 2500.0) * 2.0;
  return c;
}
vec2 cloudUV(vec3 d){ float t = 1500.0 / max(d.y, 0.004); vec2 p = (uCam.xz + d.xz * t) * 0.00055; float a = 2.0 * PI * uTime / uLoop; return p + 0.09 * vec2(cos(a), sin(a)); }
vec4 clouds(vec3 d){ // rgb = couleur du nuage, a = couverture
  if (d.y < 0.0) return vec4(0.0);
  vec2 p = cloudUV(d);
  float n = fbm(p * vec2(1.0, 2.2) + 2.0);
  float cov = smoothstep(0.47, 0.72, n) * smoothstep(0.0, 0.05, d.y) * (1.0 - 0.6 * smoothstep(0.25, 0.7, d.y));
  float thick = smoothstep(0.5, 0.9, n);
  float mu = max(dot(d, uSun), 0.0);
  vec3 lit = mix(vec3(0.36, 0.12, 0.2), vec3(2.2, 0.75, 0.22), pow(mu, 30.0));
  vec3 dark = vec3(0.07, 0.04, 0.09);
  vec3 col = mix(lit, dark, thick * 0.8) + vec3(3.5, 1.4, 0.35) * pow(mu, 200.0) * (1.0 - thick) * 1.6;
  // un banc de nuages sur l'horizon
  float bank = smoothstep(0.035, 0.0, d.y - 0.02 * fbm3(d.xz / max(d.y, 0.01) * 0.0 + vec2(atan(d.x, -d.z) * 14.0, 0.0)));
  cov = max(cov, bank * 0.0);
  return vec4(col, cov);
}
vec3 skyFull(vec3 d){
  vec3 c = skyGrad(d);
  float mu = dot(d, uSun);
  c += vec3(60., 30., 9.) * smoothstep(0.99975, 0.99985, mu);
  vec4 cl = clouds(d);
  c = mix(c, cl.rgb, cl.a * 0.92);
  return c;
}
`;

  // ---------- les vagues (communes à la grille et au calcul au pixel) ----------
  const WAVE = `
uniform vec4 uWD[${NW}]; // dx, dz, k, w
uniform vec4 uWA[${NW}]; // A, Q, phase, lambda
uniform float uAmp1, uAmpN, uChop;
float ampOf(int i){ return uWA[i].x * (i == 0 ? uAmp1 : uAmpN); }
`;

  const VS_WATER = COMMON + WAVE + `
in vec2 aG; uniform mat4 uVP; uniform vec3 uGridC;
out vec3 vW; out vec2 vB; out vec2 vG; out float vH;
void main(){
  float r = ${R0.toFixed(2)} * exp(aG.y * ${(Math.log(RMAX / R0) / NR).toFixed(8)});
  float an = ${A0.toFixed(4)} + aG.x * ${((A1 - A0) / NA).toFixed(8)};
  vec2 b = uGridC.xz + vec2(sin(an), -cos(an)) * r;
  float sp = r * ${(((A1 - A0) / NA) * 1.0).toFixed(6)}; // l'écart entre deux points de la grille ici
  vec3 p = vec3(b.x, 0.0, b.y);
  for (int i = 0; i < ${NW}; i++){
    float A = ampOf(i); if (A == 0.0) continue;
    float lam = uWA[i].w; A *= clamp((lam / sp - 4.0) / 6.0, 0.0, 1.0);
    vec2 D = uWD[i].xy; float th = uWD[i].z * dot(D, b) - uWD[i].w * uTime + uWA[i].z;
    float Q = uWA[i].y * uChop;
    p.x += Q * A * D.x * cos(th); p.z += Q * A * D.y * cos(th); p.y += A * sin(th);
  }
  vW = p; vB = b; vG = aG; vH = p.y;
  gl_Position = uVP * vec4(p, 1.0);
}`;

  const FS_WATER = COMMON + WAVE + `
in vec3 vW; in vec2 vB; in vec2 vG; in float vH;
uniform float uFres, uSSS, uFoam, uWire, uDetail, uFoot; uniform vec2 uRes;
uniform sampler2D uRefl; uniform mat4 uBoatInv; uniform vec3 uLantern, uBeacon; uniform float uBeaconA;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oM;
void main(){
  // pas d'eau dans la barque
  vec3 lb = (uBoatInv * vec4(vW, 1.0)).xyz;
  float u = lb.z / 1.75; float hw = 0.66 * pow(max(0.0, 1.0 - pow(abs(u), 2.2)), 0.55) * (u > 0.0 ? 1.0 - 0.25 * u : 1.0);
  if (abs(u) < 1.0 && abs(lb.x) < hw - 0.02 && lb.y < 0.5) discard;
  float dist = length(vW - uCam);
  float foot = dist * uFoot;
  vec3 V = (uCam - vW) / dist, d = -V;
  // la normale, la hauteur et le jacobien, au pixel (au point de repos)
  float nx = 0.0, nz = 0.0, ny = 1.0, jxx = 1.0, jzz = 1.0, jxz = 0.0;
  for (int i = 0; i < ${NW}; i++){
    float A = ampOf(i); if (A == 0.0) continue;
    float lam = uWA[i].w; A *= clamp((lam / foot - 3.0) / 6.0, 0.0, 1.0); if (A == 0.0) continue;
    vec2 D = uWD[i].xy; float k = uWD[i].z; float th = k * dot(D, vB) - uWD[i].w * uTime + uWA[i].z;
    float C = cos(th), Sn = sin(th), WA = k * A, Q = uWA[i].y * uChop;
    nx -= D.x * WA * C; nz -= D.y * WA * C; ny -= Q * WA * Sn;
    jxx -= Q * WA * D.x * D.x * Sn; jzz -= Q * WA * D.y * D.y * Sn; jxz -= Q * WA * D.x * D.y * Sn;
  }
  vec3 N = normalize(vec3(nx, ny, nz));
  // les rides : un bruit qui glisse (en boucle), d'autant plus fin qu'on est près
  float a = 2.0 * PI * uTime / uLoop;
  if (uDetail > 0.0) {
    vec2 q = vB * 3.2 + 0.6 * vec2(cos(a), sin(a));
    float e = 0.05;
    float h0 = fbm3(q), hx = fbm3(q + vec2(e, 0.0)), hz = fbm3(q + vec2(0.0, e));
    vec2 q2 = vB * 8.0 - 0.8 * vec2(sin(a * 2.0), cos(a * 2.0));
    float g0 = n2(q2), gx = n2(q2 + vec2(e, 0.0)), gz = n2(q2 + vec2(0.0, e));
    float fade = uDetail * clamp(1.4 - foot * 30.0, 0.0, 1.0);
    N = normalize(N + fade * (vec3(-(hx - h0), 0.0, -(hz - h0)) * 1.3 + vec3(-(gx - g0), 0.0, -(gz - g0)) * 0.7));
  }
  float J = jxx * jzz - jxz * jxz;
  float nv = max(dot(N, V), 0.0);
  // l'eau « peinte » (avant Fresnel) : du bleu éclairé par le soleil, comme du plastique
  float ndl = max(dot(N, normalize(vec3(uSun.x, 0.45, uSun.z))), 0.0); ndl = ndl * ndl * 1.3; // une lumière plus haute : le relief se lit
  vec3 Hh = normalize(uSun + V);
  vec3 painted = vec3(0.012, 0.075, 0.27) * (0.15 + 1.5 * ndl) + vec3(0.008, 0.015, 0.04) + vec3(2.5, 1.6, 0.8) * pow(max(dot(N, Hh), 0.0), 60.0) * 0.25;
  // l'eau « physique » : reflet (Fresnel), profondeur, soleil
  vec3 R = reflect(d, N); if (R.y < 0.0) R.y = -R.y * 0.5; R = normalize(R);
  float F = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
  vec3 refl = skyFull(R);
  vec2 suv = gl_FragCoord.xy / uRes + N.xz * vec2(0.6, 0.6) * 0.06 / (1.0 + dist * 0.02);
  vec4 ro = texture(uRefl, suv);
  refl = mix(refl, ro.rgb, ro.a);
  vec3 deep = vec3(0.004, 0.022, 0.04) + vec3(0.02, 0.07, 0.09) * (0.3 + 0.7 * max(uSun.y * 4.0, 0.0));
  float rough = 0.055 + 0.02 * clamp(dist / 200.0, 0.0, 1.0);
  float nh = max(dot(N, Hh), 0.0), a2 = rough * rough; float dd = nh * nh * (a2 - 1.0) + 1.0; float D_ = a2 / (PI * dd * dd);
  vec3 sunSpec = vec3(10.0, 6.0, 3.0) * D_ * F * 0.25 * max(dot(N, uSun), 0.0) / max(nv, 0.05);
  vec3 phys = mix(deep, refl, F) + sunSpec;
  vec3 c = mix(painted, phys, uFres);
  // la lumière qui traverse les crêtes : plus la crête est haute et fine, plus elle s'allume, face au soleil
  float crest = smoothstep(0.25, 1.1, vH);
  float tr = pow(clamp(dot(d, normalize(uSun - N * 0.45)), 0.0, 1.0), 5.0);
  vec3 sss = vec3(0.02, 0.26, 0.16) * (tr * 2.5 + 0.06) * crest * (1.0 - F) * smoothstep(0.02, 0.25, 1.0 - N.y);
  c += sss * uSSS * 0.75;
  // l'écume : là où la surface se resserre (J petit) et en haut des crêtes, avec une texture qui glisse
  vec2 fq = vB + vec2(cos(a), sin(a)) * 0.35;
  float lace = 1.0 - abs(n2(fq * 5.0) * 2.0 - 1.0); lace = lace * lace;
  float lace2 = 1.0 - abs(n2(fq * 13.0 + 7.0) * 2.0 - 1.0);
  float fn = fbm3(fq * 0.9) * 0.45 + lace * 0.4 + lace2 * lace2 * 0.25;
  float fm = smoothstep(0.9, 0.62, J) * smoothstep(0.5, 0.78, fn + (0.82 - J) * 1.1);
  fm *= smoothstep(-0.2, 0.3, vH); // l'écume reste sur les crêtes
  vec3 foamC = vec3(0.9, 0.85, 0.9) * (vec3(0.42, 0.3, 0.42) + vec3(1.6, 0.9, 0.45) * (0.25 + 0.75 * max(dot(N, uSun), 0.0)) + vec3(2.2, 1.2, 0.5) * tr * 0.8);
  c = mix(c, foamC, clamp(fm * uFoam, 0.0, 1.0) * 0.92);
  // la lanterne et le phare se reflètent aussi (petites lumières)
  vec3 lv = uLantern - vW; float l2 = dot(lv, lv);
  c += vec3(2.4, 1.2, 0.4) * pow(max(dot(reflect(d, N), normalize(lv)), 0.0), 220.0) * 6.0 * uFres / (1.0 + l2 * 0.02);
  c += vec3(2.0, 1.6, 0.9) * 0.15 * max(dot(N, normalize(lv)), 0.0) / (1.0 + l2 * 0.6);
  // les arêtes de la grille (les vrais triangles)
  if (uWire > 0.0) {
    vec2 g = vG; vec2 fw = fwidth(g);
    vec2 ln = abs(fract(g + 0.5) - 0.5) / max(fw, 1e-4);
    float dg = abs(fract(g.x - g.y + 0.5) - 0.5) / max(fwidth(g.x - g.y), 1e-4);
    float line = 1.0 - smoothstep(0.0, 0.9, min(min(ln.x, ln.y), dg));
    float dens = clamp(1.25 - max(fw.x, fw.y) * 3.0, 0.0, 1.0);
    c = mix(c, vec3(0.35, 0.9, 1.0) * 1.5, mix(0.14, line, dens) * uWire * 0.6); // trop serrées pour être vues une à une : leur teinte moyenne
  }
  // la brume du large
  float fog = 1.0 - exp(-dist * 0.00042);
  vec3 hz = skyGrad(normalize(vec3(d.x, 0.012, d.z)));
  c = mix(c, hz, fog * 0.85);
  o = vec4(c, 1.0); oM = vec4(0.0, dist, 0.0, 1.0);
}`;

  // ---------- les objets : la barque, Pixel, le phare, les îles ----------
  const VS_OBJ = COMMON + `
in vec3 aP, aN, aC; in float aM; uniform mat4 uVP, uModel; uniform float uMirror;
out vec3 vW, vN, vC; out float vM;
void main(){
  vec4 w = uModel * vec4(aP, 1.0);
  vec3 n = mat3(uModel) * aN;
  if (uMirror > 0.5) { w.y = -w.y; n.y = -n.y; }
  vW = w.xyz; vN = n; vC = aC; vM = aM;
  gl_Position = uVP * w;
}`;
  const FS_OBJ = COMMON + `
in vec3 vW, vN, vC; in float vM; uniform float uMirror, uBeaconA; uniform vec3 uLantern;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oM;
void main(){
  int m = int(vM + 0.5);
  if (uMirror > 0.5 && vW.y > 0.05) discard; // le reflet : seulement ce qui est au-dessus de l'eau
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCam - vW), d = -V;
  float dist = length(uCam - vW);
  vec3 c;
  if (m == 3) c = vec3(0.4, 2.4, 2.8) * 2.0;
  else if (m == 4) c = vec3(5.0, 2.6, 0.9) * 2.4;
  else if (m == 9) c = vec3(6.0, 4.6, 2.6) * (1.5 + 2.0 * uBeaconA);
  else if (m == 10) c = vec3(1.4, 1.0, 0.55) * (0.6 + 0.6 * uBeaconA);
  else {
    vec3 alb = vC;
    float ndl = max(dot(N, uSun), 0.0);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * max(dot(d, uSun), 0.0);
    vec3 sky = mix(vec3(0.10, 0.08, 0.16), vec3(0.20, 0.17, 0.32), N.y * 0.5 + 0.5);
    vec3 sea = vec3(0.10, 0.07, 0.06) * max(-N.y, 0.0);
    c = alb * (vec3(3.2, 1.8, 0.8) * 1.8 * ndl + sky + sea) + vec3(2.5, 1.3, 0.55) * rim * 0.9 * (m == 8 || m == 11 ? 0.3 : 1.0) * (1.0 - uMirror);
    if (uMirror > 0.5) c *= 0.6;
    // la lanterne éclaire la barque et Pixel
    vec3 lv = uLantern - vW; float l2 = dot(lv, lv);
    c += alb * vec3(2.6, 1.3, 0.45) * max(dot(N, lv * inversesqrt(l2)), 0.0) * 1.6 / (l2 + 0.08) * step(dist, 120.0);
    if (m == 11) c = mix(c, skyGrad(normalize(vec3(d.x, 0.03, d.z))) * 0.55, 0.55);
  }
  float fog = 1.0 - exp(-dist * 0.00042);
  c = mix(c, skyGrad(normalize(vec3(d.x, 0.015, d.z))), fog * 0.85);
  o = vec4(c, 1.0); oM = vec4(0.0, dist, 0.0, 1.0);
}`;
  const FS_OBJREFL = FS_OBJ;

  const VS_QUAD = `in vec3 aP; out vec2 vUV; void main(){ vUV = aP.xy * 0.5 + 0.5; gl_Position = vec4(aP.xy, 0.9999, 1.0); }`;
  // le ciel, au fond
  const FS_SKY = COMMON + `
in vec2 vUV; uniform vec3 uCF, uCR, uCU; uniform vec2 uTan;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oM;
void main(){
  vec3 d = normalize(uCF + (vUV.x * 2.0 - 1.0) * uTan.x * uCR + (vUV.y * 2.0 - 1.0) * uTan.y * uCU);
  vec3 c;
  if (d.y >= 0.0) c = skyFull(d);
  else { vec3 r = vec3(d.x, -d.y, d.z); c = skyGrad(r) * 0.85; }
  o = vec4(c, 1.0); oM = vec4(d.y > 0.0 ? 1.0 : 0.0, 9000.0, 0.0, 1.0);
}`;
  // le faisceau du phare : deux pinceaux de lumière qui tournent, éclairant la brume
  const FS_BEAM = COMMON + `
in vec2 vUV; out vec4 o; uniform sampler2D uMask; uniform vec3 uCF, uCR, uCU, uBeacon, uBeamDir; uniform vec2 uTan; uniform float uBeaconA;
void main(){
  vec3 d = normalize(uCF + (vUV.x * 2.0 - 1.0) * uTan.x * uCR + (vUV.y * 2.0 - 1.0) * uTan.y * uCU);
  float maxT = texture(uMask, vUV).g;
  vec3 acc = vec3(0.0);
  for (int b = 0; b < 2; b++){
    vec3 ax = b == 0 ? uBeamDir : -uBeamDir;
    // le point du rayon de vue le plus proche de l'axe du faisceau
    vec3 w0 = uCam - uBeacon; float A = dot(d, d), B = dot(d, ax), C = dot(ax, ax), D = dot(d, w0), E = dot(ax, w0);
    float den = A * C - B * B; if (abs(den) < 1e-6) continue;
    float sc = (B * E - C * D) / den, tc = (A * E - B * D) / den;
    if (tc < 0.0 || sc < 0.0 || sc > maxT) continue;
    vec3 pc = uCam + d * sc, pa = uBeacon + ax * tc;
    float r = length(pc - pa), wdt = 0.7 + tc * 0.035;
    acc += vec3(1.6, 1.25, 0.8) * exp(-r * r / (wdt * wdt)) * exp(-tc * 0.006) * 0.2;
  }
  // le halo autour de la lanterne du phare
  o = vec4(acc * uBeaconA, 1.0);
}`;
  // rayons du soleil : le ciel lumineux près du soleil, étiré vers le soleil
  const FS_RAYS = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uMask, uHdr; uniform vec2 uSunUV; uniform float uAsp;
void main(){
  vec2 d = (uSunUV - vUV); float s = 0.0, w = 1.0, tw = 0.0;
  for (int i = 0; i < 48; i++){
    vec2 p = vUV + d * (float(i) / 48.0);
    float m = texture(uMask, p).r;
    vec3 h = texture(uHdr, p).rgb;
    float b = m * min(max(dot(h, vec3(0.3, 0.5, 0.2)) - 2.0, 0.0), 8.0);
    vec2 dd = (p - uSunUV) * vec2(uAsp, 1.0);
    b *= exp(-dot(dd, dd) * 5.0);
    s += b * w; tw += w; w *= 0.97;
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
  const FS_FINAL = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uHdr, uBloom, uRays, uBeam;
uniform float uTime, uGrain, uBloomK, uRaysK, uExpo, uCurve, uSat; uniform vec2 uRes;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec2 px = 1.0 / uRes;
  vec3 c = texture(uHdr, vUV).rgb;
  c += texture(uBeam, vUV).rgb;
  c += texture(uBloom, vUV).rgb * uBloomK;
  c += texture(uRays, vUV).r * vec3(2.0, 1.1, 0.5) * uRaysK;
  c *= uExpo;
  c = aces(c);
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(c * vec3(0.93, 0.98, 1.07), c * vec3(1.05, 1.0, 0.93), smoothstep(0.1, 0.7, l));
  c = mix(vec3(l), c, uSat);
  c = mix(c, c * c * (3.0 - 2.0 * c), uCurve);
  vec2 q = vUV - 0.5; q.x *= uRes.x / uRes.y;
  c *= 1.0 - 0.36 * smoothstep(0.35, 0.95, length(q * vec2(1.15, 0.9)));
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c += (h21(gl_FragCoord.xy + fract(uTime * 7.31) * 913.0) - 0.5) * uGrain;
  o = vec4(c, 1.0);
}`;
  // réduction finale (anticrénelage) vers la toile
  const FS_COPY = `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx;
void main(){ vec3 c = texture(uT, vUV + vec2(-0.25, -0.25) * uPx).rgb + texture(uT, vUV + vec2(0.25, -0.25) * uPx).rgb + texture(uT, vUV + vec2(-0.25, 0.25) * uPx).rgb + texture(uT, vUV + vec2(0.25, 0.25) * uPx).rgb; o = vec4(c * 0.25, 1.0); }`;

  // ---------- WebGL ----------
  let gl, W, H, RS;
  const P = {}, R = {}, buf = {};
  function compile(vs, fs, name) {
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(o); const ln = +(log.match(/ERROR: \d+:(\d+)/) || [])[1]; throw new Error(name + ': ' + log + '\n' + s.split('\n').map((l, i) => (i + 1) + ' ' + l).filter((l, i) => Math.abs(i + 1 - ln) < 3).join('\n')); } return o; };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, '#version 300 es\n' + vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, '#version 300 es\n' + fs));
    ['aP', 'aN', 'aC', 'aM', 'aG'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' link: ' + gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function tex(w, h, fmt = gl.RGBA16F, filter = gl.LINEAR) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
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
  function meshVAO(m) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: m.idx.length };
  }

  function init(canvas, scale = 1) {
    RS = scale;
    gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false });
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float manquant');
    gl.getExtension('OES_texture_float_linear');
    W = Math.round(canvas.width * RS); H = Math.round(canvas.height * RS);
    P.water = compile(VS_WATER, FS_WATER, 'water');
    P.obj = compile(VS_OBJ, FS_OBJ, 'obj');
    P.sky = compile(VS_QUAD, FS_SKY, 'sky');
    P.beam = compile(VS_QUAD, FS_BEAM, 'beam');
    P.rays = compile(VS_QUAD, FS_RAYS, 'rays');
    P.down = compile(VS_QUAD, FS_DOWN, 'down');
    P.up = compile(VS_QUAD, FS_UP, 'up');
    P.final = compile(VS_QUAD, FS_FINAL, 'final');
    P.copy = compile(VS_QUAD, FS_COPY, 'copy');
    // la grille de l'océan
    {
      const g = new Float32Array((NA + 1) * (NR + 1) * 2); let k = 0;
      for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { g[k++] = i; g[k++] = j; }
      const idx = new Uint32Array(NA * NR * 6); k = 0;
      for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, g, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 0, 0);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      buf.water = { vao, n: idx.length };
      gl.bindVertexArray(null);
    }
    buf.boat = meshVAO(S.boat); buf.env = meshVAO(S.env);
    const qv = gl.createVertexArray(); gl.bindVertexArray(qv);
    const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    buf.quad = qv; gl.bindVertexArray(null);
    // les vagues, en uniformes
    R.WD = new Float32Array(NW * 4); R.WA = new Float32Array(NW * 4);
    WV.list.forEach((v, i) => { R.WD.set([v.dx, v.dz, v.k, v.w], i * 4); R.WA.set([v.A, v.Q, v.ph, v.lambda], i * 4); });
    // les cibles
    const T = {};
    T.hdr = tex(W, H); T.mask = tex(W, H, gl.RGBA16F, gl.NEAREST); T.depth = tex(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST);
    T.refl = tex(W >> 1, H >> 1); T.reflD = tex(W >> 1, H >> 1, gl.DEPTH_COMPONENT24, gl.NEAREST); T.reflM = tex(W >> 1, H >> 1, gl.RGBA16F, gl.NEAREST);
    T.beam = tex(W >> 1, H >> 1);
    T.rays = tex(W >> 2, H >> 2);
    T.bloom = []; { let w = W >> 1, h = H >> 1; for (let i = 0; i < 6; i++) { T.bloom.push(tex(w, h)); w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); } }
    T.bloomUp = T.bloom.map((b) => tex(b.w, b.h));
    T.ldr = tex(W, H, gl.RGBA8);
    const F = {};
    F.hdr = fbo([T.hdr, T.mask], T.depth);
    F.refl = fbo([T.refl, T.reflM], T.reflD);
    F.beam = fbo([T.beam]); F.rays = fbo([T.rays]);
    F.bloom = T.bloom.map((b) => fbo([b])); F.bloomUp = T.bloomUp.map((b) => fbo([b]));
    F.ldr = fbo([T.ldr]);
    R.T = T; R.F = F;
    return { triangles: NA * NR * 2, objects: (S.boat.idx.length + S.env.idx.length) / 3 };
  }

  function project(VP, p) { const x = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12], y = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13], w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [(x / w * 0.5 + 0.5), (y / w * 0.5 + 0.5), w]; }
  function invRigid(m) { // inverse d'une matrice rotation + translation
    const o = new Float32Array(16);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[c * 4 + r] = m[r * 4 + c];
    for (let r = 0; r < 3; r++) o[12 + r] = -(o[r] * m[12] + o[4 + r] * m[13] + o[8 + r] * m[14]);
    o[15] = 1; return o;
  }

  // st = { t, loop, cam: { pos, target, fov }, w: { amp1, ampN, chop, fres, sss, foam, wire, detail }, boat: matrice 4×4, beam: angle, grain, tune }
  function render(st) {
    const T = R.T, F = R.F, K = Object.assign({ bloom: 0.02, rays: 0.08, expo: 0.95, curve: 0.45, sat: 1.08 }, st.tune || {});
    const c = st.cam, L = M4.look(c.pos, c.target, [0, 1, 0]);
    const proj = M4.persp(c.fov, W / H, 0.1, 9000), VP = M4.mul(proj, L.m);
    const ty = Math.tan(c.fov / 2), tx = ty * W / H;
    const w = st.w;
    const boatM = st.boat, boatInv = invRigid(boatM);
    const lan = S.boat.lantern, LAN = [boatM[0] * lan[0] + boatM[4] * lan[1] + boatM[8] * lan[2] + boatM[12], boatM[1] * lan[0] + boatM[5] * lan[1] + boatM[9] * lan[2] + boatM[13], boatM[2] * lan[0] + boatM[6] * lan[1] + boatM[10] * lan[2] + boatM[14]];
    const ident = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const beaconA = 1;
    const common = (pr) => {
      const u = pr.u; gl.useProgram(pr.p);
      if (u.uSun) gl.uniform3fv(u.uSun, SUN); if (u.uCam) gl.uniform3fv(u.uCam, c.pos);
      if (u.uTime) gl.uniform1f(u.uTime, st.t); if (u.uLoop) gl.uniform1f(u.uLoop, st.loop);
      if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, VP);
      if (u.uCF) { gl.uniform3fv(u.uCF, L.f); gl.uniform3fv(u.uCR, L.s); gl.uniform3fv(u.uCU, L.u); gl.uniform2f(u.uTan, tx, ty); }
      if (u.uLantern) gl.uniform3fv(u.uLantern, LAN);
      if (u.uBeaconA) gl.uniform1f(u.uBeaconA, beaconA);
    };
    const drawObjs = (mirror) => {
      const pr = P.obj; common(pr); gl.uniform1f(pr.u.uMirror, mirror ? 1 : 0);
      gl.uniformMatrix4fv(pr.u.uModel, false, ident); gl.bindVertexArray(buf.env.vao); gl.drawElements(gl.TRIANGLES, buf.env.n, gl.UNSIGNED_INT, 0);
      gl.uniformMatrix4fv(pr.u.uModel, false, boatM); gl.bindVertexArray(buf.boat.vao); gl.drawElements(gl.TRIANGLES, buf.boat.n, gl.UNSIGNED_INT, 0);
    };
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    // 1. le reflet des objets (barque, phare) dans l'eau : redessinés à l'envers
    target(F.refl); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    drawObjs(true);
    // 2. la scène : ciel, objets, océan
    target(F.hdr); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); common(P.sky); quad(); gl.enable(gl.DEPTH_TEST);
    drawObjs(false);
    {
      const pr = P.water; common(pr); const u = pr.u;
      gl.uniform4fv(u.uWD, R.WD); gl.uniform4fv(u.uWA, R.WA);
      gl.uniform1f(u.uAmp1, w.amp1); gl.uniform1f(u.uAmpN, w.ampN); gl.uniform1f(u.uChop, w.chop);
      gl.uniform1f(u.uFres, w.fres); gl.uniform1f(u.uSSS, w.sss); gl.uniform1f(u.uFoam, w.foam); gl.uniform1f(u.uWire, w.wire); gl.uniform1f(u.uDetail, w.detail);
      gl.uniform1f(u.uFoot, (2 * ty) / H);
      gl.uniform2f(u.uRes, W, H);
      gl.uniform3fv(u.uGridC, st.gridC || [0, 0, 16]);
      gl.uniformMatrix4fv(u.uBoatInv, false, boatInv);
      bind2(pr, 'uRefl', T.refl, 0);
      gl.bindVertexArray(buf.water.vao); gl.drawElements(gl.TRIANGLES, buf.water.n, gl.UNSIGNED_INT, 0);
    }
    gl.disable(gl.DEPTH_TEST);
    // 3. le faisceau du phare dans l'air
    {
      const pr = P.beam; target(F.beam); common(pr);
      const a = st.beam ?? 0; gl.uniform3fv(pr.u.uBeamDir, [Math.cos(a), -0.012, Math.sin(a)]); gl.uniform3fv(pr.u.uBeacon, S.beacon);
      bind2(pr, 'uMask', T.mask, 0); quad();
    }
    // 4. les rayons du soleil
    const sp = project(VP, [c.pos[0] + SUN[0] * 5000, c.pos[1] + SUN[1] * 5000, c.pos[2] + SUN[2] * 5000]);
    target(F.rays); gl.useProgram(P.rays.p); bind2(P.rays, 'uMask', T.mask, 0); bind2(P.rays, 'uHdr', T.hdr, 1);
    gl.uniform2f(P.rays.u.uSunUV, sp[0], sp[1]); gl.uniform1f(P.rays.u.uAsp, W / H); quad();
    // 5. le halo
    let src = T.hdr;
    T.bloom.forEach((b, i) => { target(F.bloom[i]); gl.useProgram(P.down.p); bind2(P.down, 'uT', src, 0); gl.uniform2f(P.down.u.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(P.down.u.uThr, i === 0 ? 1.6 : 0); quad(); src = b; });
    let low = T.bloom[T.bloom.length - 1];
    for (let i = T.bloom.length - 2; i >= 0; i--) { target(F.bloomUp[i]); gl.useProgram(P.up.p); bind2(P.up, 'uT', T.bloom[i], 0); bind2(P.up, 'uLow', low, 1); gl.uniform2f(P.up.u.uPx, 1 / low.w, 1 / low.h); quad(); low = T.bloomUp[i]; }
    // 6. l'image finale, puis réduite vers la toile
    target(F.ldr); const pf = P.final; gl.useProgram(pf.p);
    bind2(pf, 'uHdr', T.hdr, 0); bind2(pf, 'uBloom', T.bloomUp[0], 1); bind2(pf, 'uRays', T.rays, 2); bind2(pf, 'uBeam', T.beam, 3);
    gl.uniform1f(pf.u.uTime, st.t); gl.uniform1f(pf.u.uGrain, st.grain ?? 0.016); gl.uniform2f(pf.u.uRes, W, H);
    gl.uniform1f(pf.u.uBloomK, K.bloom); gl.uniform1f(pf.u.uRaysK, K.rays); gl.uniform1f(pf.u.uExpo, K.expo); gl.uniform1f(pf.u.uCurve, K.curve); gl.uniform1f(pf.u.uSat, K.sat);
    quad();
    target(null, gl.canvas.width, gl.canvas.height); gl.useProgram(P.copy.p); bind2(P.copy, 'uT', T.ldr, 0); gl.uniform2f(P.copy.u.uPx, 1 / gl.canvas.width, 1 / gl.canvas.height); quad();
    return { sun: [sp[0], 1 - sp[1]], VP, project: (p) => { const q = project(VP, p); return [q[0], 1 - q[1], q[2]]; } };
  }
  function sync() { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  window.ENGINE = { init, render, sync, SUN };
})();
