// La chambre, 2026 (la vraie vie) : un salon la nuit, une grande baie vitrée sous la pluie, la ville floue derrière,
// la télé sur un meuble bas, quelqu'un sur le canapé, de dos. Calculé par lancer de rayons (gl.js).
// Caméra fixe, de face : l'écran de la télé tombe exactement sur le rectangle S du plan (coordonnées image 1080 × 1920).
glLayer('room', `
const float F = 1000.;              // focale (pixels)
const vec3 CAM = vec3(0., 1.35, 0.);
const float TVZ = 3.0;              // plan de l'écran
// l'écran : S = (240, 731.25) – (840, 1068.75) en pixels, projeté à TVZ
const float PY0 = 760.;            // point principal décalé (objectif à décentrement : les verticales restent droites)
const vec2 TVC = vec2(0., 1.35 + (PY0 - 900.) * TVZ / F);
const vec2 TVH = vec2(300. * TVZ / F, 168.75 * TVZ / F);
const float GLASS = 3.45;
// matériaux
#define M_WALL 1.
#define M_FLOOR 2.
#define M_CEIL 3.
#define M_TV 4.
#define M_CONSOLE 5.
#define M_COUCH 6.
#define M_PERSON 7.
#define M_GLASS 8.
#define M_FRAME 9.
#define M_CURTAIN 10.
#define M_PLANT 11.
#define M_LAMP 12.
#define M_POT 13.
#define M_RUG 14.

vec2 U(vec2 a, float d, float m) { return d < a.x ? vec2(d, m) : a; }
float curtain(vec3 p, float side) {
  vec3 q = p - vec3(side * 1.5, 1.3, 3.28);
  float fold = .035 * sin(q.x * 38. + side) + .012 * sin(q.x * 91.);
  float sway = .015 * sin(uT * pw(1.1) + q.y * 2.);
  return sdBox(q - vec3(0., 0., fold + sway), vec3(.3, 1.3, .03)) - .01;
}
float plant(vec3 p) {
  vec3 q = p - vec3(1.22, 0., 2.95);
  float d = sdCap(q, vec3(0., .4, 0.), vec3(0., .75, 0.), .015);
  for (int i = 0; i < 9; i++) {
    float fi = float(i), a = fi * 2.399, h = .55 + .5 * hash1(fi * 3.1);
    float sw = .025 * sin(uT * pw(.7) + fi);
    vec3 tip = vec3(cos(a) * .28 * h + sw, .4 + h, sin(a) * .2 * h);
    d = min(d, sdCap(q, vec3(0., .42, 0.), tip, .008));
    // la feuille : un disque ovale incliné, tourné vers l'avant
    vec3 lq = q - tip;
    float ang = cos(a) * .9;
    lq.xy = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * lq.xy;
    d = min(d, sdEll(lq, vec3(.16, .11, .02)));
  }
  return d;
}
vec2 map(vec3 p) {
  vec2 r = vec2(p.y, M_FLOOR);
  r = U(r, 2.62 - p.y, M_CEIL);
  // le mur du fond : une baie vitrée de 0,12 à 2,72 m
  float wall = GLASS + .12 - p.z;
  r = U(r, max(wall, -sdBox(p - vec3(0., 1.3, GLASS), vec3(2.6, 1.18, .5))), M_WALL);
  r = U(r, sdBox(p - vec3(0., 1.3, GLASS + .02), vec3(3., 1.18, .005)), M_GLASS);
  // montants de la baie
  float fr = sdBox(p - vec3(0., 1.3, GLASS - .02), vec3(3., 1.18, .03));
  float holes = 1e9;
  for (int i = -2; i <= 1; i++) holes = min(holes, sdBox(p - vec3(float(i) * 1.18 + .59, 1.3, GLASS - .02), vec3(.565, 1.15, .1)));
  r = U(r, max(fr, -holes), M_FRAME);
  r = U(r, min(curtain(p, -1.), curtain(p, 1.)), M_CURTAIN);
  // la télé : écran à TVZ, coque derrière, pied central
  r = U(r, sdRBox(p - vec3(TVC, TVZ + .03), vec3(TVH + .012, .028), .006), M_TV);
  r = U(r, min(sdBox(p - vec3(0., .4, TVZ + .06), vec3(.04, .08, .02)), sdBox(p - vec3(0., .345, TVZ + .02), vec3(.26, .008, .12))), M_TV);
  // le meuble bas
  r = U(r, sdRBox(p - vec3(0., .17, 3.02), vec3(1.2, .17, .2), .01), M_CONSOLE);
  // le canapé (de dos), à gauche, et quelqu'un dessus
  vec3 c = p - vec3(-.75, 0., 2.3);
  float couch = sdRBox(c - vec3(0., .2, .12), vec3(.6, .2, .34), .06);
  couch = min(couch, sdRBox(c - vec3(0., .45, -.18), vec3(.62, .24, .1), .08));
  couch = min(couch, sdRBox(vec3(abs(c.x) - .56, c.y - .34, c.z - .08), vec3(.08, .15, .36), .06));
  r = U(r, couch, M_COUCH);
  vec3 h = p - vec3(-.98, -.06, 2.42);
  float body = sdCap(h, vec3(0., .55, 0.), vec3(0., .86, 0.), .15);
  body = smin(body, sdEll(h - vec3(0., .9, 0.), vec3(.2, .075, .1)), .07);
  body = smin(body, sdCap(h, vec3(0., .92, 0.), vec3(0., 1.02, .02), .05), .04);
  body = smin(body, sdEll(h - vec3(0., 1.1, .03), vec3(.085, .1, .095)), .03);
  r = U(r, body, M_PERSON);
  // plante, pot, lampe
  r = U(r, plant(p), M_PLANT);
  r = U(r, sdCap(p, vec3(1.22, 0., 2.95), vec3(1.22, .42, 2.95), .15), M_POT);
  vec3 l = p - vec3(-1.3, 0., 2.95);
  r = U(r, min(sdCap(l, vec3(0.), vec3(0., 1.45, 0.), .012), sdBox(l - vec3(0., .01, 0.), vec3(.14, .01, .14))), M_FRAME);
  r = U(r, sdCap(l, vec3(0., 1.42, 0.), vec3(0., 1.6, 0.), .1), M_LAMP);
  // tapis
  r = U(r, sdRBox(p - vec3(.2, 0., 2.0), vec3(.9, .006, .45), .004), M_RUG);
  return r;
}
vec3 normal(vec3 p) {
  vec2 e = vec2(.0015, 0.);
  return normalize(vec3(map(p + e.xyy).x - map(p - e.xyy).x, map(p + e.yxy).x - map(p - e.yxy).x, map(p + e.yyx).x - map(p - e.yyx).x));
}
vec2 march(vec3 ro, vec3 rd, float tmax) {
  float t = .01; vec2 h;
  for (int i = 0; i < 170; i++) {
    h = map(ro + rd * t);
    if (abs(h.x) < .0008 * t) return vec2(t, h.y);
    t += h.x * .72;
    if (t > tmax) break;
  }
  return vec2(tmax, -1.);
}
// la ville sous la pluie, floue (bokeh), vue à travers la vitre
vec3 city(vec2 q) {
  vec3 col = mix(vec3(.004, .007, .02), vec3(.03, .02, .06), smoothstep(2.6, .4, q.y));
  col += vec3(.12, .04, .12) * exp(-abs(q.y - .45) * 2.2) * .5;
  // tours floues avec leurs fenêtres allumées
  for (int b = 0; b < 2; b++) {
    float sx = q.x * (1.6 + float(b)) + float(b) * 4.1;
    float bid = floor(sx);
    float top = .9 + 1.1 * hash1(bid * 7.3 + float(b)) - float(b) * .3;
    float inB = smoothstep(top + .02, top - .02, q.y) * smoothstep(.0, .08, fract(sx)) * smoothstep(1., .92, fract(sx));
    vec2 wg = vec2(fract(sx) * 7., q.y * 14. * (1.6 + float(b)) / 1.6);
    float lit = step(.62, hash2(floor(wg) + bid * 3.));
    float win = smoothstep(.5, .2, length(fract(wg) - .5));
    col = mix(col, vec3(.01, .012, .025) * (1. + float(b)), inB * .8);
    col += inB * lit * win * vec3(1., .7, .4) * .05 / (1. + float(b));
  }
  for (int k = 0; k < 3; k++) {
    float s = .09 + float(k) * .06;
    vec2 g = q / s + vec2(float(k) * 7.3, float(k) * 3.1);
    vec2 id = floor(g), f = fract(g) - .5;
    float h = hash2(id + float(k) * 13.);
    if (h > .45 && id.y * s < 1.9 - float(k) * .3) {
      vec2 o = vec2(hash2(id + 1.7), hash2(id + 5.3)) - .5;
      float rad = .12 + .16 * hash2(id + 9.1);
      float d = length(f - o * .5);
      vec3 c = h > .86 ? vec3(1., .15, .55) : h > .74 ? vec3(.1, .65, 1.) : h > .6 ? vec3(1., .45, .12) : vec3(1., .78, .45);
      float flick = .85 + .15 * sin(uT * pw(2. + 3. * h) + h * 40.);
      float disk = smoothstep(rad, rad - .04, d) * (.75 + .25 * smoothstep(rad * .5, rad, d));
      col += c * disk * (.05 + .22 * pow(hash2(id + 2.2), 2.)) * flick;
    }
  }
  return col;
}
// gouttes sur la vitre : petites gouttes fixes et quelques coulures qui descendent
vec2 drops(vec2 q) {
  vec2 off = vec2(0.);
  vec2 g = q * vec2(26., 26.);
  vec2 id = floor(g), f = fract(g) - .5;
  float h = hash2(id);
  vec2 o = vec2(hash2(id + 3.1), hash2(id + 7.7)) - .5;
  float d = length(f - o * .6);
  float r = .12 + .14 * h;
  if (d < r && h > .35) off += (f - o * .6) * .06;
  // coulures
  float col = floor(q.x * 9.);
  float hc = hash1(col * 3.7);
  float sp = pw(.25 + .2 * hc) / TAU * uDur;
  float y = fract(-(uT / uDur) * floor(1. + 3. * hc) + hc) * 3.4 - .4;
  float xc = (col + .5 + (hc - .5) * .6) / 9.;
  vec2 dq = (q - vec2(xc, y)) * vec2(9., 4.5);
  float dd = length(dq);
  if (hc > .3 && dd < .5) off += dq * .05;
  if (hc > .3 && abs(q.x - xc) < .006 && q.y > y && q.y < y + .5) off.x += .01;
  return off;
}
// la lumière de la télé : 6 points de l'écran, avec leur couleur
vec3 tvLight(vec3 p, vec3 n) {
  vec3 s = vec3(0.);
  for (int j = 0; j < 2; j++) for (int i = 0; i < 3; i++) {
    vec2 uv = vec2((float(i) + .5) / 3., (float(j) + .5) / 2.);
    vec3 q = vec3(TVC + (uv * 2. - 1.) * TVH * vec2(1., -1.), TVZ);
    vec3 c = pow(texture(uScreen, uv).rgb, vec3(2.2));
    vec3 l = q - p; float d2 = dot(l, l); l /= sqrt(d2);
    s += c * max(dot(n, l), 0.) * max(-l.z, 0.) / (d2 + .05);
  }
  return s * (4. * TVH.x * TVH.y) / 6. * 1.9;
}
float ao(vec3 p, vec3 n) { float o = 0., w = 1.; for (int i = 1; i <= 4; i++) { float h = .04 * float(i); o += w * (h - map(p + n * h).x); w *= .6; } return clamp(1. - 2.2 * o, 0., 1.); }
vec3 shade(vec3 p, vec3 rd, float m, out float refl) {
  vec3 n = normal(p);
  refl = 0.;
  vec3 alb = vec3(.5);
  if (m == M_GLASS) {
    vec2 q = p.xy + drops(p.xy * .35) * 2.;
    return city(q);
  }
  if (m == M_TV) { alb = vec3(.02); }
  else if (m == M_FLOOR) {
    float plank = floor(p.x * 5.);
    float grain = fbm(vec2(p.x * 40., p.z * 3. + plank * 7.));
    alb = vec3(.16, .095, .06) * (.75 + .5 * grain) * (.8 + .4 * hash1(plank));
    refl = .55;
  }
  else if (m == M_WALL) alb = vec3(.12, .12, .14);
  else if (m == M_CEIL) alb = vec3(.1);
  else if (m == M_CONSOLE) { alb = vec3(.09, .06, .045) * (.8 + .4 * fbm(p.xy * vec2(30., 3.))); refl = .15; }
  else if (m == M_COUCH) alb = vec3(.16, .15, .17) * (.85 + .3 * noise(p.xz * 40.));
  else if (m == M_PERSON) alb = p.y > 1.07 ? vec3(.04, .03, .03) * (.7 + .6 * noise(p.xy * vec2(200., 30.))) : vec3(.07, .07, .09);
  else if (m == M_FRAME) alb = vec3(.03);
  else if (m == M_CURTAIN) alb = vec3(.32, .3, .36);
  else if (m == M_PLANT) alb = vec3(.05, .13, .06) * (.8 + .4 * noise(p.xy * 40.));
  else if (m == M_POT) alb = vec3(.5, .45, .4);
  else if (m == M_RUG) alb = vec3(.12, .1, .1) * (.8 + .3 * noise(p.xz * 60.));
  else if (m == M_LAMP) return vec3(.55, .3, .12) * (.75 + .25 * n.y);
  float a = ao(p, n);
  vec3 col = alb * tvLight(p, n) * (.4 + .6 * a);
  // la lampe (chaude), la ville (froide, par la baie), la lumière LED sous le meuble
  vec3 lp = vec3(-1.3, 1.5, 2.95) - p; float ld = length(lp);
  col += alb * vec3(1., .6, .3) * .55 * max(dot(n, lp / ld), 0.) / (ld * ld + .3) * a;
  col += alb * vec3(.25, .3, .6) * .25 * max(n.z * -1. * -1., 0.) * smoothstep(1.5, 3.4, p.z) * a;
  col += alb * vec3(.18, .2, .35) * .12 * (.5 + .5 * n.y) * a;
  float led = exp(-max(p.y, 0.) * 9.) * exp(-pow(max(abs(p.x) - 1.1, 0.) * 2.5, 2.)) * exp(-pow(max(p.z - 2.6, 0.) * 0. + max(2.75 - p.z, 0.) * 2.2, 2.));
  col += alb * vec3(.4, .2, 1.) * led * 1.1 * (m == M_FLOOR || m == M_RUG ? 1. : .3);
  // contre-jour de la télé sur la silhouette (le bord éclairé)
  if (m == M_PERSON || m == M_COUCH) col += (uScreenAvg + .02) * pow(1. - max(dot(n, -rd), 0.), 3.) * 2.2 * smoothstep(-.2, .6, n.x + .3);
  return col;
}
void main() {
  vec2 q = layerCoord();
  if (skipped(q)) { outColor = vec4(0, 0, 0, 1); return; }
  vec3 rd = normalize(vec3((q.x - 540.) / F, -(q.y - PY0) / F, 1.));
  vec3 ro = CAM;
  vec2 h = march(ro, rd, 12.);
  vec3 col = vec3(0.);
  if (h.y > 0.) {
    vec3 p = ro + rd * h.x; float refl;
    col = shade(p, rd, h.y, refl);
    if (refl > 0.) {
      vec3 n = normal(p);
      vec3 bump = vec3(noise(p.xz * vec2(60., 8.)) - .5, 0., noise(p.xz * vec2(60., 8.) + 7.) - .5) * .012;
      vec3 r2 = reflect(rd, normalize(n + bump));
      vec3 ro2 = p + n * .004;
      vec2 h2 = march(ro2, r2, 8.);
      vec3 rc = vec3(0.);
      if (h2.y > 0.) {
        vec3 p2 = ro2 + r2 * h2.x;
        if (h2.y == M_TV && p2.z < TVZ + .004 && abs(p2.x - TVC.x) < TVH.x && abs(p2.y - TVC.y) < TVH.y) {
          vec2 uv = vec2((p2.x - TVC.x) / TVH.x * .5 + .5, .5 - (p2.y - TVC.y) / TVH.y * .5);
          rc = pow(texture(uScreen, uv).rgb, vec3(2.2)) * 1.3;
        } else { float rr; rc = shade(p2, r2, h2.y, rr); }
      }
      float fres = .04 + .96 * pow(1. - max(dot(-rd, n), 0.), 5.);
      col += rc * refl * mix(.25, 1., fres);
    }
    // la télé : l'écran lui-même (vu de biais seulement dans les reflets ; ici, le liseré autour du jeu)
    if (h.y == M_TV && p.z < TVZ + .004 && abs(p.x - TVC.x) < TVH.x && abs(p.y - TVC.y) < TVH.y) col = uScreenAvg;
    // brume légère éclairée par la télé
    float fogT = min(h.x, TVZ);
    col += uScreenAvg * .035 * fogT * exp(-length((ro + rd * min(h.x, 2.8)).xy - TVC) * 1.2);
  }
  col = aces(col * 1.6);
  col = pow(col, vec3(1. / 2.2));
  col += (hash2(gl_FragCoord.xy + fract(uT) * 91.) - .5) / 255.;
  outColor = vec4(col, 1.);
}
`, {
  screenOver(g, T, R) {
    // le verre de la télé : un reflet très léger, qui disparaît quand l'écran remplit l'image
    const a = 0.10 * (1 - U.sm((R.w - 300) / 900));
    if (a <= 0) return;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    const gr = g.createLinearGradient(R.x, R.y, R.x + R.w * 0.6, R.y + R.h);
    gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.45, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(R.x, R.y, R.w, R.h); g.restore();
  },
});
