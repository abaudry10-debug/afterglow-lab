// Le jeu de 2026 : une rue de bord de mer au coucher du soleil, après la pluie. Façades pastel, palmiers, néons,
// sol mouillé qui reflète tout, et au bout de la rue un grand écran sur la façade : il passe un jeu de 2001.
// Calculé par lancer de rayons (gl.js). Caméra fixe, de face : l'écran tombe sur le rectangle S du plan (1920 × 1080).
glLayer('y2026', `
const float F = 1500.;
const vec3 CAM = vec3(0., 1.7, 0.);
const float PX0 = 960., PY0 = 600.;
// l'écran géant : S = centre (960, 470), 216 × 162 pixels, à la profondeur BZ
const float BZ = 41.6;
const vec2 BC = vec2(0., 1.7 + (PY0 - 470.) * BZ / F);
const vec2 BH = vec2(108. * BZ / F, 81. * BZ / F);
const float FZ = 42.2;  // la façade du fond
const vec3 SUN = normalize(vec3(-.25, .09, 1.)); // le soleil couchant, au bout de la rue (un peu à gauche)
#define M_GROUND 1.
#define M_WALK 2.
#define M_FACADE 3.
#define M_END 4.
#define M_BOARD 5.
#define M_PALM 6.
#define M_FROND 7.
#define M_POLE 8.
#define M_LAMP 9.
#define M_AWN 10.
#define M_NEON 11.
vec2 U(vec2 a, float d, float m) { return d < a.x ? vec2(d, m) : a; }

vec3 skyCol(vec3 rd) {
  float y = rd.y;
  vec3 c = mix(vec3(1., .5, .22), vec3(.85, .3, .42), smoothstep(.0, .08, y));
  c = mix(c, vec3(.32, .16, .42), smoothstep(.06, .2, y));
  c = mix(c, vec3(.07, .06, .2), smoothstep(.18, .45, y));
  float s = max(dot(rd, SUN), 0.);
  c += vec3(1., .5, .22) * pow(s, 16.) * .5 + vec3(1., .75, .45) * pow(s, 400.) * 2.;
  // nuages en bandes, éclairés par dessous
  vec2 cq = rd.xz / max(rd.y + .04, .02) * vec2(.35, .12);
  float drift = uT * TAU / uDur;
  float cl = fbm(cq * vec2(1., 3.) + vec2(cos(drift), sin(drift)) * .35);
  cl = smoothstep(.45, .78, cl) * smoothstep(.0, .05, y) * smoothstep(.45, .12, y);
  vec3 cc = mix(vec3(1., .55, .45), vec3(.45, .2, .4), smoothstep(.04, .3, y));
  c = mix(c, cc * (.8 + .5 * pow(s, 4.)), cl * .75);
  return c;
}
float palm(vec3 p, out float fr) {
  fr = 1e9;
  // palmiers le long des trottoirs
  float side = sign(p.x); float zc = clamp(floor((p.z - 6.) / 8.5 + .5), 0., 3.) * 8.5 + 10.;
  vec3 q = p - vec3(side * 6.4, 0., zc);
  if (length(q.xz) > 4.5) return length(q.xz) - 4.;
  float hh = 7.5 + 1.5 * hash1(zc + side * 9.);
  float lean = -side * .55;
  float sw = .08 * sin(uT * pw(.9) + zc);
  vec3 top = vec3(lean + sw, hh, 0.);
  float y = clamp(q.y / hh, 0., 1.);
  vec3 axis = vec3((lean + sw) * y * y, q.y, 0.);
  float trunk = length(q.xz - axis.xz) - mix(.2, .12, y);
  trunk = max(trunk, max(q.y - hh, -q.y));
  for (int i = 0; i < 9; i++) {
    float a = float(i) * TAU / 9. + zc;
    vec3 d = vec3(cos(a), 0., sin(a));
    float L = 2.6 + .4 * hash1(float(i) + zc);
    vec3 r = q - top;
    float along = clamp(dot(r, d), 0., L);
    float droop = -.12 * along * along * (1. + .3 * sin(uT * pw(1.3) + float(i)));
    vec3 c = d * along + vec3(0., droop + .25, 0.);
    float w = .32 * sin(PI * along / L) + .02;
    vec3 off = r - c;
    float side2 = abs(dot(off, cross(d, vec3(0., 1., 0.))));
    float f = max(abs(off.y + side2 * .35) - .05, side2 - w);
    f = max(f, -dot(r, d));
    fr = min(fr, f * .7);
  }
  return trunk;
}
vec2 map(vec3 p) {
  vec2 r = vec2(p.y, M_GROUND);
  // trottoirs
  r = U(r, max(p.y - .15, 5.2 - abs(p.x)), M_WALK);
  // façades des deux côtés (avec une rue qui croise à z 24–28)
  float bh = 9. + 9. * hash1(floor(p.z / 8.) * 3.7 + sign(p.x) * 11.);
  float fac = max(8. - abs(p.x), p.y - bh);
  float gap = sdBox(p - vec3(0., 50., 26.), vec3(20., 50., 2.2));
  r = U(r, max(fac, -gap), M_FACADE);
  // le fond
  r = U(r, max(max(FZ - p.z, abs(p.x) - 30.), p.y - 12.5 - 3. * step(abs(p.x), 3.) - 2. * step(abs(p.x), 1.2)), M_END);
  // auvents des boutiques
  vec3 aw = vec3(abs(p.x) - 7.35, p.y - 3.1, mod(p.z, 8.) - 4.);
  r = U(r, max(sdBox(aw, vec3(.65, .05, 2.6)), -gap), M_AWN);
  // l'écran géant et son cadre
  r = U(r, sdBox(p - vec3(BC, BZ + .3), vec3(BH + .22, .3)), M_BOARD);
  // néons : un cadre de tube autour de chaque vitrine
  vec3 nq = vec3(abs(p.x) - 7.92, p.y - 1.8, mod(p.z, 8.) - 4.);
  vec2 nd = abs(nq.zy) - vec2(2.1, 1.05);
  float o = abs(length(max(nd, 0.)) + min(max(nd.x, nd.y), 0.));
  float neon = length(vec2(o, nq.x)) - .045;
  neon = max(neon, -gap);
  r = U(r, neon, M_NEON);
  // lampadaires
  vec3 lq = vec3(abs(p.x) - 5.45, p.y, mod(p.z + 4., 12.) - 6.);
  r = U(r, sdCap(lq, vec3(0.), vec3(0., 5., 0.), .07), M_POLE);
  r = U(r, sdCap(lq, vec3(0., 5., 0.), vec3(-.9, 5.2, 0.), .05), M_POLE);
  r = U(r, sdEll(lq - vec3(-.95, 5.08, 0.), vec3(.28, .1, .2)), M_LAMP);
  float fr; float tr = palm(p, fr);
  r = U(r, tr, M_PALM);
  r = U(r, fr, M_FROND);
  return r;
}
vec3 normal(vec3 p, float t) {
  vec2 e = vec2(.001 * max(t, 1.), 0.);
  return normalize(vec3(map(p + e.xyy).x - map(p - e.xyy).x, map(p + e.yxy).x - map(p - e.yxy).x, map(p + e.yyx).x - map(p - e.yyx).x));
}
vec2 march(vec3 ro, vec3 rd, float tmax) {
  float t = .05; vec2 h;
  for (int i = 0; i < 200; i++) {
    h = map(ro + rd * t);
    if (abs(h.x) < .0006 * t) return vec2(t, h.y);
    t += h.x * .8;
    if (t > tmax) break;
  }
  return vec2(tmax, -1.);
}
// l'écran géant comme source de lumière (6 points, avec leur couleur)
vec3 boardLight(vec3 p, vec3 n) {
  vec3 s = vec3(0.);
  for (int j = 0; j < 2; j++) for (int i = 0; i < 3; i++) {
    vec2 uv = vec2((float(i) + .5) / 3., (float(j) + .5) / 2.);
    vec3 q = vec3(BC + (uv * 2. - 1.) * BH * vec2(1., -1.), BZ);
    vec3 c = pow(texture(uScreen, uv).rgb, vec3(2.2));
    vec3 l = q - p; float d2 = dot(l, l); l /= sqrt(d2);
    s += c * max(dot(n, l), 0.) * max(-l.z, 0.) / (d2 + 1.);
  }
  return s * (4. * BH.x * BH.y) / 6. * 1.6;
}
vec3 facadeAlb(vec3 p, out vec3 emit) {
  emit = vec3(0.);
  float z = p.z, side = sign(p.x);
  float bid = floor(z / 8.);
  float h = hash1(bid * 3.7 + side * 11.);
  vec3 pal[5] = vec3[5](vec3(.95, .72, .72), vec3(.62, .88, .8), vec3(.98, .82, .62), vec3(.78, .72, .92), vec3(.94, .92, .86));
  vec3 alb = pal[int(h * 5.)] * .75;
  float lz = mod(z, 8.) - 4.;
  // bandeaux art déco, fenêtres des étages
  if (p.y > 3.4) {
    float fl = floor((p.y - 3.4) / 2.6);
    vec2 w = vec2(mod(z, 2.) - 1., mod(p.y - 3.4, 2.6) - 1.4);
    float win = step(abs(w.x), .48) * step(abs(w.y), .75);
    float lit = step(.58, hash1(floor(z / 2.) * 7.1 + fl * 3.3 + side));
    alb = mix(alb, vec3(.05, .06, .08), win);
    emit += win * lit * vec3(1., .55, .22) * (.12 + .25 * hash1(floor(z / 2.) + fl));
    alb *= 1. - .25 * step(abs(mod(p.y - 3.4, 2.6) - .05), .08);
  } else {
    // vitrine éclairée au rez-de-chaussée
    float win = step(abs(lz), 2.05) * step(abs(p.y - 1.75), 1.0);
    vec3 shop = mix(vec3(1., .55, .3), vec3(.4, .7, 1.), step(.5, hash1(bid + side * 5.)));
    alb = mix(alb, vec3(.03), win);
    emit += win * shop * shop * (.16 + .14 * noise(vec2(lz * 2., p.y * 3.) + bid));
  }
  // haut des immeubles : la façade s'arrête (on voit le ciel au-dessus)
  return alb;
}
vec3 shade(vec3 p, vec3 rd, float m, float t, out float wet, out vec3 n) {
  n = normal(p, t);
  wet = 0.;
  vec3 alb = vec3(.5), emit = vec3(0.);
  if (m == M_GROUND) {
    alb = vec3(.07, .07, .075) * (.8 + .4 * noise(p.xz * 3.));
    // ligne centrale et passage piéton
    if (abs(p.x) < .1 && mod(p.z, 4.) < 2.) alb = vec3(.75, .62, .3);
    if (p.z > 7.5 && p.z < 10.5 && mod(p.x + .3, 1.2) < .6) alb = vec3(.6);
    float pud = smoothstep(.45, .6, fbm(p.xz * .35 + 3.));
    wet = mix(.22, .9, pud);
  } else if (m == M_WALK) { alb = vec3(.32, .3, .3) * (.85 + .3 * step(.5, fract(p.z * .8)) * .2); wet = .3; }
  else if (m == M_FACADE) { alb = facadeAlb(p, emit); }
  else if (m == M_END) {
    // le fond : une façade art déco en contre-jour, avec ses fenêtres
    alb = vec3(.78, .6, .62) * .55;
    vec2 w = vec2(mod(p.x, 2.4) - 1.2, mod(p.y, 2.8) - 1.4);
    float win = step(abs(w.x), .6) * step(abs(w.y), .8) * step(p.y, 13.) * (1. - step(abs(p.x - BC.x), BH.x + 1.) * step(abs(p.y - BC.y), BH.y + 1.));
    alb = mix(alb, vec3(.05), win);
    emit += win * step(.55, hash2(floor(vec2(p.x / 2.4, p.y / 2.8)))) * vec3(1., .65, .35) * .7;
  }
  else if (m == M_BOARD) { alb = vec3(.04); emit = vec3(.6, .3, .9) * smoothstep(.12, .0, abs(max(abs(p.x - BC.x) - BH.x, abs(p.y - BC.y) - BH.y) - .12)) * 1.5; }
  else if (m == M_PALM) alb = vec3(.25, .17, .12) * (.7 + .5 * step(.5, fract(p.y * 3.)));
  else if (m == M_FROND) alb = vec3(.1, .2, .08);
  else if (m == M_POLE) alb = vec3(.05);
  else if (m == M_LAMP) return vec3(3., 2., 1.1);
  else if (m == M_AWN) alb = mix(vec3(.85, .3, .35), vec3(.9), step(.5, fract(p.z * 1.2))) * .6;
  else if (m == M_NEON) { float hn = hash1(floor(p.z / 8.) + sign(p.x) * 2.); vec3 nc = hn > .5 ? vec3(1., .2, .65) : vec3(.2, .85, 1.); float fl = step(.04, fract(sin(floor(uT * 15.) * 13. + hn * 50.) * 43758.)) ; return nc * 4. * mix(1., fl, step(.8, hn)); }
  // lumière : ciel (hémisphère), soleil couchant rasant, l'écran géant, les lampadaires, les vitrines
  vec3 col = alb * mix(vec3(.05, .04, .12), vec3(.22, .14, .26), .5 + .5 * n.y) * .4;
  col += alb * vec3(1., .45, .2) * max(dot(n, SUN), 0.) * .8 * smoothstep(-2., 14., p.y);
  col += alb * boardLight(p, n) * 1.2;
  for (int k = 0; k < 4; k++) {
    float zl = 2. + float(k) * 12.;
    for (int s = -1; s <= 1; s += 2) {
      vec3 lp = vec3(float(s) * 4.5, 5., zl) - p; float d2 = dot(lp, lp);
      col += alb * vec3(1., .6, .3) * 2.5 * max(dot(n, lp) * inversesqrt(d2), 0.) / (d2 + 1.);
    }
  }
  // la lumière des vitrines sur le sol et le trottoir
  if (m == M_GROUND || m == M_WALK) col += alb * vec3(1., .45, .6) * 1.2 * exp(-(8. - abs(p.x)) * .9);
  return col + emit;
}
vec3 fogit(vec3 col, vec3 rd, float t) {
  float f = 1. - exp(-t * .0045);
  return mix(col, skyCol(vec3(rd.x, max(rd.y, .01), rd.z)) * .6, f);
}
vec3 trace(vec3 ro, vec3 rd, out float wet, out vec3 p, out vec3 n, out float hitT, out float mat) {
  vec2 h = march(ro, rd, 140.);
  hitT = h.x; mat = h.y; wet = 0.; n = vec3(0., 1., 0.);
  p = ro + rd * h.x;
  if (h.y < 0.) return skyCol(rd);
  // l'écran géant : sa face avant (vue en reflet)
  if (h.y == M_BOARD && p.z < BZ + .02 && abs(p.x - BC.x) < BH.x && abs(p.y - BC.y) < BH.y) {
    vec2 uv = vec2((p.x - BC.x) / BH.x * .5 + .5, .5 - (p.y - BC.y) / BH.y * .5);
    return pow(texture(uScreen, uv).rgb, vec3(2.2)) * 1.6;
  }
  vec3 c = shade(p, rd, h.y, h.x, wet, n);
  // au-dessus des toits : le ciel (les façades latérales s'arrêtent à des hauteurs différentes)
  return fogit(c, rd, h.x);
}
void main() {
  vec2 q = layerCoord();
  if (skipped(q)) { outColor = vec4(0, 0, 0, 1); return; }
  vec3 rd = normalize(vec3((q.x - PX0) / F, -(q.y - PY0) / F, 1.));
  float wet; vec3 p, n; float t, m;
  vec3 col = trace(CAM, rd, wet, p, n, t, m);
  if (wet > 0.) {
    // sol mouillé : reflet, troublé par les flaques et les gouttes qui tombent
    vec2 g = p.xz * 1.3; vec2 id = floor(g);
    float ph = fract(uT / uDur * floor(3. + 5. * hash2(id)) + hash2(id + 4.));
    float rr = length(fract(g) - .5 - (vec2(hash2(id + 1.), hash2(id + 2.)) - .5) * .4);
    float ring = sin((rr - ph * .5) * 60.) * exp(-ph * 4.) * smoothstep(.5 * ph + .05, .5 * ph, rr);
    vec3 nb = normalize(vec3((noise(p.xz * vec2(9., 3.)) - .5) * (1. - wet) * .06 + ring * .01, 1., (noise(p.xz * vec2(9., 3.) + 9.) - .5) * (1. - wet) * .06));
    vec3 r2 = reflect(rd, nb);
    float w2; vec3 p2, n2; float t2, m2;
    vec3 rc = trace(p + nb * .01, r2, w2, p2, n2, t2, m2);
    float fres = .05 + .95 * pow(1. - max(dot(-rd, nb), 0.), 5.);
    col = mix(col, rc * .9, clamp(wet * mix(.3, 1., fres), 0., 1.));
  }
  col = aces(col * .9);
  col = mix(vec3(dot(col, vec3(.3, .55, .15))), col, 1.18);
  col = pow(col, vec3(1. / 2.2));
  col += (hash2(gl_FragCoord.xy + fract(uT) * 91.) - .5) / 255.;
  outColor = vec4(col, 1.);
}
`, {
  screenOver(g, T, R) {
    // la lueur de l'écran géant sur l'air humide, qui s'efface quand on y entre
    const a = 0.35 * (1 - U.sm((R.w - 200) / 700));
    if (a <= 0) return;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(R.x + R.w / 2, R.y + R.h / 2, R.w * 0.45, R.x + R.w / 2, R.y + R.h / 2, R.w * 1.1);
    gr.addColorStop(0, `rgba(160,110,255,${a * 0.35})`); gr.addColorStop(1, 'rgba(160,110,255,0)');
    g.fillStyle = gr; g.fillRect(R.x - R.w, R.y - R.h, R.w * 3, R.h * 3); g.restore();
  },
});
