// Le moteur de lumière : un lancer de rayons complet (rebonds, reflets, ombres), avec des explosions en volume, des lasers, des ondes de choc et une planète. Écrit pour la carte graphique (WebGPU). Aucune bibliothèque.
// Repris de every-drift/trace.js, refait pour l'espace : des milliers d'objets par image, du feu qui éclaire les coques, le feu et le ciel gardés dans un calque net (jamais débruité).
(function () {
  const NOISE = `
const PI = 3.14159265;
fn hu(a: u32) -> u32 { var x = a; x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
fn hi3(q: vec3i) -> u32 { return hu((u32(q.x + 32768) * 73856093u) ^ (u32(q.y + 32768) * 19349663u) ^ (u32(q.z + 32768) * 83492791u)); }
fn h11(x: f32) -> f32 { return f32(hu(u32(i32(floor(x)) + 100000))) * 2.3283064e-10; }
fn h21(p: vec2f) -> f32 { return f32(hi3(vec3i(vec2i(floor(p)), 7))) * 2.3283064e-10; }
fn h31(p: vec3f) -> f32 { return f32(hi3(vec3i(floor(p)))) * 2.3283064e-10; }
fn vn3(p: vec3f) -> f32 { let i = floor(p); let f = p - i; let u = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3f(1., 0., 0.)), u.x), mix(h31(i + vec3f(0., 1., 0.)), h31(i + vec3f(1., 1., 0.)), u.x), u.y), mix(mix(h31(i + vec3f(0., 0., 1.)), h31(i + vec3f(1., 0., 1.)), u.x), mix(h31(i + vec3f(0., 1., 1.)), h31(i + 1.), u.x), u.y), u.z); }
fn vn2(p: vec2f) -> f32 { let i = floor(p); let f = p - i; let u = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2f(1., 0.)), u.x), mix(h21(i + vec2f(0., 1.)), h21(i + 1.), u.x), u.y); }
fn gr3(i: vec3f, f: vec3f) -> f32 { let h = hi3(vec3i(i)); let g = vec3f(f32(h & 1023u), f32((h >> 10u) & 1023u), f32((h >> 20u) & 1023u)) / 511.5 - 1.; return dot(g, f); }
fn gn3(p: vec3f) -> f32 { let i = floor(p); let f = p - i; let u = f * f * f * (f * (f * 6. - 15.) + 10.); let e = vec2f(0., 1.); return mix(mix(mix(gr3(i, f), gr3(i + e.yxx, f - e.yxx), u.x), mix(gr3(i + e.xyx, f - e.xyx), gr3(i + e.yyx, f - e.yyx), u.x), u.y), mix(mix(gr3(i + e.xxy, f - e.xxy), gr3(i + e.yxy, f - e.yxy), u.x), mix(gr3(i + e.xyy, f - e.xyy), gr3(i + e.yyy, f - e.yyy), u.x), u.y), u.z); }
fn fb3(p0: vec3f, o: i32) -> f32 { var p = p0; var s = 0.; var a = .5; for (var i = 0; i < o; i++) { s += a * gn3(p); p = vec3f(1.6 * p.y + 1.2 * p.z, -1.6 * p.x + .72 * p.y - .96 * p.z, -1.2 * p.x - .96 * p.y + 1.28 * p.z) + 7.31; a *= .5; } return s; }
fn sat(x: f32) -> f32 { return clamp(x, 0., 1.); }
fn ss(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(.2126, .7152, .0722)); }
`;
  const CORE = `
struct Vol { lo: vec4f, hi: vec4f, r: vec4f, f: vec4f };
struct Ring { c: vec4f, n: vec4f, e: vec4f, k: vec4f };
struct Fr { cam0: array<vec4f, 4>, cam1: array<vec4f, 4>, res: vec4u, opt: vec4u, lens: vec4f, sun: vec4f, sunC: vec4f, skyA: vec4f, skyB: vec4f, skyD: vec4f, amb: vec4f, pl0: vec4f, pl1: vec4f, pl2: vec4f, q: array<vec4f, 6>, nv: vec4u, vol: array<Vol, 16>, ring: array<Ring, 6> };
struct Inst { a0: vec4f, a1: vec4f, a2: vec4f, b0: vec4f, b1: vec4f, b2: vec4f, x: vec4f, y: vec4u };
struct Light { p: vec4f, u: vec4f, e: vec4f };
struct Glow { a: vec4f, b: vec4f, c: vec4f };
struct Attr { n0: u32, n1: u32, n2: u32, x: u32 };
@group(0) @binding(0) var<uniform> F: Fr;
@group(0) @binding(1) var<storage, read> ND: array<vec4f>;
@group(0) @binding(2) var<storage, read> TR: array<vec4f>;
@group(0) @binding(3) var<storage, read> AT: array<Attr>;
@group(0) @binding(4) var<storage, read> IN: array<Inst>;
@group(0) @binding(5) var<storage, read> LI: array<Light>;
@group(0) @binding(6) var<storage, read_write> OUT: array<vec4f>;
@group(0) @binding(7) var<storage, read> TL: array<vec4f>;
@group(0) @binding(8) var<storage, read> GLO: array<Glow>;
@group(0) @binding(9) var SM: sampler;
@group(0) @binding(10) var VA: texture_3d<f32>;
@group(0) @binding(11) var LA: texture_3d<f32>;
@group(0) @binding(12) var VB: texture_3d<f32>;
@group(0) @binding(13) var LB: texture_3d<f32>;
@group(0) @binding(14) var VC: texture_3d<f32>;
@group(0) @binding(15) var P0: texture_2d<f32>;
@group(0) @binding(16) var P1: texture_2d<f32>;
@group(0) @binding(17) var NEB: texture_2d<f32>;
@group(0) @binding(18) var SR: sampler;
struct Tile { o: vec2u, s0: u32, ns: u32 };
@group(1) @binding(0) var<uniform> TI: Tile;
var<private> sd: u32;
fn rnd() -> f32 { sd = sd * 747796405u + 2891336453u; let w = ((sd >> ((sd >> 28u) + 4u)) ^ sd) * 277803737u; return f32((w >> 22u) ^ w) * 2.3283064e-10; }
fn unoct(e: u32) -> vec3f { let f = vec2f(f32(e & 65535u), f32(e >> 16u)) / 32767.5 - 1.; var n = vec3f(f, 1. - abs(f.x) - abs(f.y)); let t = max(-n.z, 0.); n.x += select(t, -t, n.x >= 0.); n.y += select(t, -t, n.y >= 0.); return normalize(n); }
fn basis(n: vec3f) -> mat3x3f { let s = select(-1., 1., n.z >= 0.); let a = -1. / (s + n.z); let b = n.x * n.y * a; return mat3x3f(vec3f(1. + s * n.x * n.x * a, s * b, -s * n.x), vec3f(b, s + n.y * n.y * a, -n.y), n); }

// ── trouver le premier triangle touché : un arbre d'objets, puis un arbre de triangles par objet ──
struct Hit { t: f32, u: f32, v: f32, tri: u32, ins: u32 };
var<private> stk: array<u32, 40>;
var<private> stt: array<u32, 28>;
fn slab(lo: vec3f, hi: vec3f, o: vec3f, iv: vec3f, tm: f32) -> f32 { let a = (lo - o) * iv; let b = (hi - o) * iv; let n = min(a, b); let f = max(a, b); let t0 = max(max(n.x, n.y), max(n.z, 0.)); let t1 = min(min(f.x, f.y), min(f.z, tm)); return select(1e30, t0, t0 <= t1); }
fn inv3(d: vec3f) -> vec3f { return 1. / select(d, vec3f(1e-9), abs(d) < vec3f(1e-9)); }
fn trav(root: u32, o: vec3f, d: vec3f, I: u32, h: ptr<function, Hit>, any0: bool, tmin: f32) -> bool {
  let iv = inv3(d); var sp = 0; var cur = root;
  loop {
    if ((cur & 0x80000000u) != 0u) { let c = (cur >> 28u) & 7u; let f = cur & 0x0fffffffu;
      for (var i = f; i < f + c; i++) { let v0 = TR[i * 3u]; let e1 = TR[i * 3u + 1u].xyz; let e2 = TR[i * 3u + 2u].xyz; let P = cross(d, e2); let det = dot(e1, P); if (abs(det) < 1e-14) { continue; } let id = 1. / det; let T = o - v0.xyz; let u = dot(T, P) * id; if (u < 0. || u > 1.) { continue; } let Q = cross(T, e1); let v = dot(d, Q) * id; if (v < 0. || u + v > 1.) { continue; } let t = dot(e2, Q) * id;
        if (t > tmin && t < (*h).t) { if (any0) { return true; } (*h) = Hit(t, u, v, i, I); } }
      if (sp == 0) { break; } sp--; cur = stk[sp]; continue; }
    let a = ND[cur * 4u]; let b = ND[cur * 4u + 1u]; let tl = slab(a.xyz, b.xyz, o, iv, (*h).t); let tr = slab(ND[cur * 4u + 2u].xyz, ND[cur * 4u + 3u].xyz, o, iv, (*h).t); let L = bitcast<u32>(a.w); let R = bitcast<u32>(b.w);
    if (tl < 1e29 && tr < 1e29) { if (tl < tr) { stk[sp] = R; cur = L; } else { stk[sp] = L; cur = R; } sp++; } else if (tl < 1e29) { cur = L; } else if (tr < 1e29) { cur = R; } else { if (sp == 0) { break; } sp--; cur = stk[sp]; } }
  return false; }
fn shoot(o: vec3f, d: vec3f, tmax: f32, tm: f32, tmin: f32, any0: bool) -> Hit {
  var h = Hit(tmax, 0., 0., 0xffffffffu, 0u); if (F.res.z == 0u) { return h; } let iv = inv3(d); var sp = 0; var cur = 0u;
  loop {
    if ((cur & 0x80000000u) != 0u) { let I = cur & 0x0fffffffu; let fl = IN[I].y.y;
      if (!((any0 && (fl & 1u) != 0u) || (tmin > 0. && (fl & 2u) != 0u))) { let r0 = mix(IN[I].a0, IN[I].b0, tm); let r1 = mix(IN[I].a1, IN[I].b1, tm); let r2 = mix(IN[I].a2, IN[I].b2, tm); let oo = vec3f(dot(r0.xyz, o) + r0.w, dot(r1.xyz, o) + r1.w, dot(r2.xyz, o) + r2.w); let od = vec3f(dot(r0.xyz, d), dot(r1.xyz, d), dot(r2.xyz, d));
        if (trav(IN[I].y.x, oo, od, I, &h, any0, tmin)) { h.tri = 0u; return h; } }
      if (sp == 0) { break; } sp--; cur = stt[sp]; continue; }
    let a = TL[cur * 4u]; let b = TL[cur * 4u + 1u]; let tl = slab(a.xyz, b.xyz, o, iv, h.t); let tr = slab(TL[cur * 4u + 2u].xyz, TL[cur * 4u + 3u].xyz, o, iv, h.t); let L = bitcast<u32>(a.w); let R = bitcast<u32>(b.w);
    if (tl < 1e29 && tr < 1e29) { if (tl < tr) { stt[sp] = R; cur = L; } else { stt[sp] = L; cur = R; } sp++; } else if (tl < 1e29) { cur = L; } else if (tr < 1e29) { cur = R; } else { if (sp == 0) { break; } sp--; cur = stt[sp]; } }
  return h; }
fn hid(o: vec3f, d: vec3f, tmax: f32, tm: f32) -> bool { return shoot(o, d, tmax, tm, 0., true).tri != 0xffffffffu; }
struct Surf { base: vec3f, metal: f32, rough: f32, coat: f32, coatR: f32, spec: f32, em: vec3f, n: vec3f };
fn schl(f0: vec3f, c: f32) -> vec3f { let k = 1. - sat(c); let k2 = k * k; return f0 + (1. - f0) * k2 * k2 * k; }
fn sch1(f0: f32, c: f32) -> f32 { let k = 1. - sat(c); let k2 = k * k; return f0 + (1. - f0) * k2 * k2 * k; }
fn Dg(a2: f32, nh: f32) -> f32 { let d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }
fn Gv(a2: f32, nv: f32, nl: f32) -> f32 { return .5 / (nl * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(nl * nl * (1. - a2) + a2) + 1e-6); }
fn evalB(s: Surf, v: vec3f, l: vec3f) -> vec3f { let nl = dot(s.n, l); let nv = max(dot(s.n, v), 1e-3); if (nl <= 0.) { return vec3f(0.); } let h = normalize(l + v); let nh = sat(dot(s.n, h)); let vh = sat(dot(v, h)); let f0 = mix(vec3f(.04 * s.spec), s.base, s.metal); let Fr = schl(f0, vh); let kc = min(.95, s.coat * sch1(.04, nv));
  var r = s.base * (1. - s.metal) / PI * (1. - lum(Fr)); let a = max(s.rough, .16); let a2 = a * a * a * a; r += Fr * Dg(a2, nh) * Gv(a2, nv, nl); r *= 1. - kc; if (s.coat > 0.) { let b2 = .0016; r += vec3f(s.coat * sch1(.04, vh) * min(Dg(b2, nh), 60.) * Gv(b2, nv, nl)); } return r * nl; }
fn vndf(v: vec3f, a: f32, r1: f32, r2: f32) -> vec3f { let V = normalize(vec3f(a * v.x, a * v.y, v.z)); let ph = 2. * PI * r1; let z = (1. - r2) * (1. + V.z) - V.z; let st = sqrt(clamp(1. - z * z, 0., 1.)); let c = vec3f(st * cos(ph), st * sin(ph), z) + V; return normalize(vec3f(a * c.x, a * c.y, max(1e-6, c.z))); }
`;

  // ── le ciel : étoiles, nébuleuse, soleil, planète et son atmosphère ──
  const SKY = `
fn eq(d: vec3f) -> vec2f { return vec2f(atan2(d.z, d.x) / (2. * PI) + .5, acos(clamp(d.y, -1., 1.)) / PI); }
fn stars(d: vec3f, s: f32, seed: f32, dens: f32, r: f32) -> vec3f { let a = abs(d); var uv: vec2f; var fc = 0.; if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; fc = select(1., 2., d.x > 0.); } else if (a.y >= a.z) { uv = d.xz / a.y; fc = select(3., 4., d.y > 0.); } else { uv = d.xy / a.z; fc = select(5., 6., d.z > 0.); }
  let g = uv * s; let c = floor(g); let k = vec3f(c, fc * 17. + seed); let h = h31(k); if (h > dens) { return vec3f(0.); } let p = c + .2 + .6 * vec2f(h31(k + 101.), h31(k + 203.)); let q = (g - p) / s; let b = pow(h31(k + 307.), 12.) * 34. + pow(h31(k + 307.), 2.) * .9 + .05; let t = h31(k + 409.); let col = mix(mix(vec3f(1., .72, .48), vec3f(1., .96, .9), ss(0., .4, t)), vec3f(.62, .78, 1.), ss(.55, 1., t)); return col * b * exp(-dot(q, q) / (r * r)); }
// l'atmosphère : lumière diffusée le long du rayon (planète de rayon 1)
fn chap(c: f32, H: f32) -> f32 { return 1. / (c + .0714 * exp(-c * 8.)); }
fn sunOD(r: f32, c: f32, H: f32) -> f32 { if (c >= 0.) { return exp(-(r - 1.) / H) * H * chap(c, H); } let dm = r * sqrt(max(0., 1. - c * c)); return min(40., 2. * exp(min(-(dm - 1.) / H, 8.)) * H * 14. - exp(-(r - 1.) / H) * H * chap(-c, H)); }
const bRa = vec3f(5.8, 13.5, 33.1) * 1.05;
fn atmo(o: vec3f, d: vec3f, t0: f32, t1: f32, N: i32, T: ptr<function, vec3f>) -> vec3f { let S = F.sun.xyz; let H = .0085; let bM = F.pl2.y; var L = vec3f(0.); var od = 0.; let st = (t1 - t0) / f32(N); let mu = dot(d, S); let pR = .0597 * (1. + mu * mu); let g = .76; let pM = .0796 * (1. - g * g) / pow(1. + g * g - 2. * g * mu, 1.5);
  for (var i = 0; i < N; i++) { let p = o + d * (t0 + (f32(i) + .5) * st); let r = length(p); let ds = exp(-max(r - 1., 0.) / H) * st; let ol = sunOD(max(r, 1.), dot(p, S) / r, H); let tt = exp(-(bRa + bM * 1.1) * (od + ds * .5 + ol)); od += ds; L += tt * (bRa * pR + bM * pM) * ds; }
  (*T) = exp(-(bRa + bM) * od); return L * F.sunC.xyz * F.pl2.x; }
fn pr(n: vec3f, a: f32) -> vec3f { let c = cos(F.pl2.z); let s = sin(F.pl2.z); let m = vec3f(n.x * c - n.y * s, n.x * s + n.y * c, n.z); return vec3f(m.x * cos(a) - m.z * sin(a), m.y, m.x * sin(a) + m.z * cos(a)); }
fn planet(d: vec3f, hq: bool, T: ptr<function, vec3f>) -> vec3f { // renvoie la lumière de la planète et ce qui passe du ciel derrière
  let o = -F.pl0.xyz * F.pl0.w; let b = dot(o, d); let RA = 1.055; let c = dot(o, o); let q = b * b - c + RA * RA; if (q <= 0. || b > 0.) { return vec3f(0.); } let tA = -b - sqrt(q); let tB = -b + sqrt(q); let g = b * b - c + 1.; let S = F.sun.xyz; let kind = F.pl1.x;
  if (kind < 1.5) { // planète simple : 0 deux tons, 1 éclairée
    if (g <= 0.) { return vec3f(0.); } let n = normalize(o + d * (-b - sqrt(g))); *T = vec3f(0.); let w = fb3(n * 2.6 + 3., 3); let land = select(vec3f(.07, .22, .55), vec3f(.16, .42, .30), w > .06); let cl = ss(.10, .16, fb3(n * vec3f(3., 7., 3.) + 9., 4)); let al = mix(land, vec3f(.80, .86, .94), cl * F.pl1.y); let nl = dot(n, S); if (kind < .5) { return al * select(.45, 1.15, nl > .15); } let rim = pow(1. - sat(-dot(n, d)), 3.); return al * (.05 + 1.25 * sat(nl)) + vec3f(.15, .4, .95) * rim * ss(-.2, .5, nl) * .9; }
  let N = select(6, 20, hq); var L = vec3f(0.); var Ta = vec3f(1.);
  if (g > 0.) { let t = -b - sqrt(g); let p = o + d * t; let n = normalize(p); let cs = F.pl1.z; let nr = pr(n, cs); let u = eq(nr); let lod = select(3., 0., hq); let m = textureSampleLevel(P0, SR, u, lod); let x = textureSampleLevel(P1, SR, u, lod); let nl = dot(n, S);
    // l'ombre des nuages : la même carte, décalée vers le soleil ; leur relief : la pente vers le soleil
    let tl = normalize(S - n * nl); let sl = pr(tl, cs); let c1 = textureSampleLevel(P0, SR, eq(normalize(nr + sl * .006)), lod).w; let c2 = textureSampleLevel(P0, SR, eq(normalize(nr + sl * .014)), lod).w; let cd = m.w; let day = max(nl, 0.) + .012 * ss(-.12, .05, nl); let warm = exp(-(bRa + 1.) * sunOD(1.0005, nl, .0085));
    var gc = pow(m.xyz, vec3f(2.2)) * 1.25 * (1. - .62 * sat(c1 * 1.1)); let hv = normalize(S - d); let sp = x.x * (pow(sat(dot(n, hv)), 260.) * 5. + pow(sat(dot(n, hv)), 40.) * .28) * (1. - cd) * (1. - F.pl2.w); L = (gc / PI + sp) * F.sunC.xyz * warm * day; let sd1 = sat(1. - 1.05 * max(c1 - cd * .55, 0.) - .55 * max(c2 - cd * .6, 0.)); let cc = vec3f(.94, .96, 1.) * (.42 + .75 * sd1) * F.sunC.xyz * warm * day / PI; L = mix(L, cc, sat(cd * 1.15)); L += vec3f(1., .62, .26) * x.y * ss(.04, -.12, nl) * (1. - .85 * cd) * F.pl1.w;
    let a = atmo(o, d, tA, t, N, &Ta); L = L * Ta + a; *T = vec3f(0.); }
  else { L = atmo(o, d, tA, tB, N, &Ta); *T = Ta; }
  return L * F.pl1.y * mix(vec3f(1.), vec3f(.50, .84, 1.50), F.pl2.w); }
fn skyBack(d: vec3f, hq: bool) -> vec3f { let m = F.skyD.x; if (m < .5) { return F.skyA.xyz; }
  if (m < 1.5) { var c = mix(F.skyB.xyz, F.skyA.xyz, sat(abs(d.y) * 1.6)); if (hq) { c += stars(d, 24., 3., .30 * F.skyD.y, .0016) * .16 + stars(d, 60., 5., .30 * F.skyD.y, .0009) * .10; } return c; }
  var c = textureSampleLevel(NEB, SR, eq(d), select(3., 0., hq)).xyz * F.skyD.z; if (hq) { c += (stars(d, 34., 1., .30, .00052) * 1.0 + stars(d, 95., 2., .30, .00038) * .34 + stars(d, 230., 3., .32, .00032) * .13) * F.skyD.y; } return c; }
fn sky(d: vec3f, hq: bool) -> vec3f { var T = vec3f(1.); var P = vec3f(0.); if (F.pl1.x >= 0.) { P = planet(d, hq, &T); } if (T.x + T.y + T.z <= 0.) { return P; } var c = skyBack(d, hq);
  if (F.skyD.w > 0.) { let k = dot(d, F.sun.xyz); let a = acos(clamp(k, -1., 1.)); if (hq) { c += F.sunC.xyz * F.skyD.w * (ss(F.sun.w * 1.15, F.sun.w * .9, a) * 260. + .20 * exp(-a * 42.) + .022 * exp(-a * 9.)); } else { c += F.sunC.xyz * F.skyD.w * .02 * exp(-a * 9.); } }
  return P + c * T; }
`;

  // ── les matières ──
  const MAT = `
fn unc(x: u32) -> vec3f { return vec3f(f32(x & 255u), f32((x >> 8u) & 255u), f32((x >> 16u) & 255u)) / 255.; }
// les plaques de coque : des rectangles imbriqués ; rend (distance au joint, hasard, hasard 2)
fn plates(uv: vec2f, S: f32, k: f32) -> vec3f { var c = uv / S; var id = floor(c); var f = c - id; var s = vec2f(1.); var h = h31(vec3f(id, k)); for (var i = 0; i < 3; i++) { let r = h31(vec3f(id * 7.3 + f32(i) * 13.1, k + h * 91.)); if (r < .16) { break; } let ax = select(0, 1, h31(vec3f(id, k + 31. + f32(i) + h * 57.)) < .5); let cut = select(.5, select(.34, .66, r > .6), r > .45); if (ax == 0) { if (f.x < cut) { f.x /= cut; s.x *= cut; h = fract(h * 7.13 + .31); } else { f.x = (f.x - cut) / (1. - cut); s.x *= 1. - cut; h = fract(h * 5.77 + .73); } } else { if (f.y < cut) { f.y /= cut; s.y *= cut; h = fract(h * 6.31 + .17); } else { f.y = (f.y - cut) / (1. - cut); s.y *= 1. - cut; h = fract(h * 4.19 + .57); } } }
  let e = min(f, 1. - f) * s * S; return vec3f(min(e.x, e.y), h, fract(h * 37.7)); }
fn heatC(h: f32) -> vec3f { return vec3f(1., .30 + .32 * sat(h - .6), .05 + .25 * sat(h - 1.1)) * h * h * 9.; }
fn surf(h: Hit, d: vec3f, tm: f32, P: vec3f) -> Surf {
  var s: Surf; s.rough = .6; s.spec = 1.; let A = AT[h.tri]; let m = bitcast<u32>(TR[h.tri * 3u].w); let w = 1. - h.u - h.v; let I = h.ins; let no = normalize(unoct(A.n0) * w + unoct(A.n1) * h.u + unoct(A.n2) * h.v); let X = IN[I].x; let r0 = mix(IN[I].a0, IN[I].b0, tm); let r1 = mix(IN[I].a1, IN[I].b1, tm); let r2 = mix(IN[I].a2, IN[I].b2, tm); let po = vec3f(dot(r0.xyz, P) + r0.w, dot(r1.xyz, P) + r1.w, dot(r2.xyz, P) + r2.w); let od = vec3f(dot(r0.xyz, d), dot(r1.xyz, d), dot(r2.xyz, d)); var bump = vec3f(0.); let x = A.x; let D = F.q[0].x; // D : la finesse des coques
  s.base = unc(x); s.rough = f32((x >> 24u) & 15u) / 15.; let fl = x >> 28u;
  if (m == 1u) { if (X.z > 0.) { s.base = unc(u32(X.z)); } s.metal = f32(fl & 1u); s.em = s.base * f32(fl >> 1u) * X.y; }
  else if (m == 20u || m == 24u) { // coque peinte ; 24 : avec des hublots
    let sc = array<f32, 4>(1.1, 3.2, 9., 26.)[fl & 3u]; let an = abs(no); var uv = po.xz; var k = 1.; if (an.y < max(an.x, an.z)) { if (an.x > an.z) { uv = po.zy; k = 2.; } else { uv = po.xy; k = 3.; } } k += select(0., 10., no.x + no.y + no.z < 0.);
    if (D > .5) { let g = plates(uv, sc, k); let g2 = plates(uv + 31.7, sc * .27, k + 5.); let lw = sc * .0065 + .004; let ln = ss(lw, lw * .35, g.x); let l2 = ss(lw * .5, lw * .15, g2.x) * step(.55, g.z); s.base *= mix(1., .80 + .34 * g.y, .85); if (g.z > .90) { s.base *= .48; } let pn = (g.y - .5) * .02; bump += vec3f(pn, pn * .7, -pn);
      if (D > 1.5) { let dn = fb3(po * vec3f(.55, 1.5, 1.5) / sc * 2.2 + 5., 4); let st = vn3(vec3f(po.x * .5 / sc, uv.y * 9. / sc, k) ) * vn3(po * 1.7 / sc + 9.); let gr = sat(.55 * dn + .9 * st - .10); s.base *= 1. - .55 * gr; s.rough = clamp(s.rough + .30 * (g.y - .5) + .35 * gr, .12, .95); s.metal = select(.35, .85, g.z > .72); s.spec = 1.; let wr = fb3(po * 6. / sc, 3) + ss(lw * 5., 0., g.x) * .22; if (wr > .30) { s.base = mix(s.base, vec3f(.55, .54, .52), .7 * ss(.30, .40, wr)); s.metal = .9; } s.base *= 1. - .35 * l2; }
      s.base *= 1. - .82 * ln; s.rough = mix(s.rough, .9, ln); }
    if (m == 24u && F.q[1].w > 0.) { let cw = vec2f(sc * .115, sc * .215); let c = floor(uv / cw); let f = uv / cw - c; let row = h31(vec3f(c.y, floor(uv.x / (sc * 2.6)), k)); let on = h31(vec3f(c, k + 3.)); if (an.y < .8 && row < .30 && abs(f.x - .5) < .27 && abs(f.y - .5) < .15) { let sec = select(select(F.q[1].z, F.q[1].y, po.x < 70.), F.q[1].x, po.x < -70.); let col = mix(vec3f(1., .74, .42), vec3f(.62, .84, 1.), step(.74, h31(vec3f(c, k + 8.)))); s.base = vec3f(.02); s.em = col * step(on, .62) * (.4 + .9 * h31(vec3f(c, k + 5.))) * F.q[1].w * sec * X.y; } }
  }
  else if (m == 21u) { // mécanique sombre
    s.metal = .75; if (D > .5) { let g = plates(po.xz + po.y * vec2f(.7, 1.3), .55, 3.); s.base *= .7 + .6 * g.y; s.rough = clamp(.28 + .4 * g.z, 0., 1.); s.base *= 1. - .7 * ss(.012, .004, g.x); let q = (g.y - .5) * .05; bump += vec3f(q, -q, q); } }
  else if (m == 22u) { s.base = vec3f(.006, .009, .014); s.rough = .10; s.coat = 1.; s.coatR = .02; if (D < .5) { s.base = vec3f(.05, .16, .30); s.coat = .3; } }
  else if (m == 23u) { s.em = s.base * X.y * F.q[0].y; }
  else if (m == 25u) { let k = select(1., X.z, X.z > 0.); let dk = ss(.10, .16, abs(fract(po.y * .8 * k) - .5)); let n = (fb3(po * 1.4 * k + X.w, 5) * 1.25 + .16) * (.35 + .65 * dk); let st = step(.5, fract(po.y * .9 + po.z * .3)) * .3; s.base = vec3f(.05, .045, .042) * (1. + st); s.metal = .6; s.rough = .7; s.em = heatC(max(0., X.x * (.55 + 1.3 * n))); }
  else if (m == 26u) { let q = po * 1.; let n = fb3(q * 1.3, 6); let e = .06; let nx = fb3((q + vec3f(e, 0., 0.)) * 1.3, 6) - n; let ny = fb3((q + vec3f(0., e, 0.)) * 1.3, 6) - n; let nz = fb3((q + vec3f(0., 0., e)) * 1.3, 6) - n; bump = -vec3f(nx, ny, nz) * 9. * step(1.5, D); s.base = mix(vec3f(.11, .095, .085), vec3f(.30, .26, .22), sat(n * 1.3 + .5)); s.rough = .92; s.spec = .5; if (D < 1.5) { s.base = vec3f(.30, .27, .27); } }
  if (X.x > 0. && m != 25u) { let n = fb3(po * 1.1 + X.w * 3., 4); s.em += heatC(sat(X.x * .8) * ss(.18, .42, n)) * .5; s.base *= 1. - .75 * sat(X.x) * ss(-.25, .25, n); }
  let nn = no + bump; s.n = normalize(r0.xyz * nn.x + r1.xyz * nn.y + r2.xyz * nn.z);
  var ng = cross(TR[h.tri * 3u + 1u].xyz, TR[h.tri * 3u + 2u].xyz); if (dot(ng, od) > 0.) { ng = -ng; } let gw = normalize(r0.xyz * ng.x + r1.xyz * ng.y + r2.xyz * ng.z); if (dot(s.n, gw) < 0.) { s.n = -s.n; } if (dot(s.n, d) > -.02) { s.n = normalize(s.n - d * (dot(s.n, d) + .03)); } return s; }
`;

  // ── les explosions : densité de suie, température ; la lumière du feu dans la fumée est calculée d'avance (fire.js) ──
  const VOL = `
fn vsp(i: u32, o: vec3f, d: vec3f, tm: f32) -> vec2f { let iv = inv3(d); let a = (F.vol[i].lo.xyz - o) * iv; let b = (F.vol[i].hi.xyz - o) * iv; let n = min(a, b); let f = max(a, b); return vec2f(max(max(n.x, n.y), max(n.z, 0.)), min(min(f.x, f.y), min(f.z, tm))); }
fn vuv(i: u32, p: vec3f) -> vec3f { let V = F.vol[i]; var u = (p - V.lo.xyz) / (V.hi.xyz - V.lo.xyz); if (V.r.w > 1.5) { u -= .5; u = vec3f(u.x * V.r.x - u.z * V.r.y, u.y, u.x * V.r.y + u.z * V.r.x) * V.f.xyz + .5; } return u; }
fn at1(u: vec3f, s: f32) -> vec4f { let k = clamp(s, 0., 23.); let i = floor(k); let q = clamp(u, vec3f(.008), vec3f(.992)); let c0 = vec3f(i % 4., floor(i / 4.) % 3., floor(i / 12.)); return textureSampleLevel(VC, SM, (q + c0) / vec3f(4., 3., 2.), 0.); }
fn vtx(i: u32, u: vec3f) -> vec4f { let k = F.vol[i].r.w; if (k < .5) { return textureSampleLevel(VA, SM, u, 0.); } if (k < 1.5) { return textureSampleLevel(VB, SM, u, 0.); } if (any(u < vec3f(0.)) || any(u > vec3f(1.))) { return vec4f(0.); } let s = F.vol[i].r.z; let a = at1(u, s); let b = at1(u, s + 1.); return mix(a, b, fract(s)); }
fn vlt(i: u32, u: vec3f) -> vec4f { let k = F.vol[i].r.w; if (k < .5) { return textureSampleLevel(LA, SM, u, 0.); } if (k < 1.5) { return textureSampleLevel(LB, SM, u, 0.); } return vec4f(.10, .035, .008, .5 * F.vol[i].f.w) * F.vol[i].hi.w; }
fn fireC(T: f32) -> vec3f { let t = max(T, 0.); let t2 = t * t; return vec3f(t2 * 1.0, t2 * t * .46 + t2 * t2 * .10, t2 * t2 * .10 + t2 * t2 * t2 * .055) * 13. * ss(.10, .42, t); } // la couleur du feu selon sa chaleur
struct VR { L: vec3f, T: f32 };
fn march(i: u32, o: vec3f, d: vec3f, tmax: f32, N0: i32) -> VR { var R = VR(vec3f(0.), 1.); let sp = vsp(i, o, d, tmax); if (sp.x >= sp.y) { return R; } let V = F.vol[i]; let dg = length(V.hi.xyz - V.lo.xyz); let N = max(4, i32(f32(N0) * (sp.y - sp.x) / dg)); let st = (sp.y - sp.x) / f32(N); let j = rnd(); let ct = dot(d, F.sun.xyz); let ph = .5 * (.55 / pow(1.30 - 1.09 * ct, 1.5) * .7 + .5); let sn = F.sunC.xyz * F.sunC.w * ph;
  for (var k = 0; k < N; k++) { let u = vuv(i, o + d * (sp.x + (f32(k) + j) * st)); let c = vtx(i, u); var sg = (c.x + .35 * c.z) * V.lo.w; if (sg < 1e-4) { continue; } if (i == 0 && F.pl2.w > .5) { let eb = min(u, 1. - u); sg *= ss(.004, .085, min(eb.x, min(eb.y, eb.z))); } let l = vlt(i, u); let a = 1. - exp(-sg * st); let em = fireC(c.y) * V.hi.w; let sc = 1.; let al = .30; let S = em + al * sc * (l.xyz + sn * l.w * .25 + F.amb.xyz); R.L += R.T * a * S; R.T *= 1. - a; if (R.T < .004) { R.T = 0.; break; } }
  return R; }
fn volAll(o: vec3f, d: vec3f, tmax: f32, N: i32) -> VR { var R = VR(vec3f(0.), 1.); let n = F.nv.x; if (n == 0u) { return R; } var last = -1.; for (var q = 0u; q < n; q++) { var best = 1e9; var bi = 99u; for (var i = 0u; i < n; i++) { let s = vsp(i, o, d, tmax); if (s.x >= s.y) { continue; } let e = s.x + f32(i) * 1e-3 + .001; if (e > last && e < best) { best = e; bi = i; } } if (bi == 99u) { break; } last = best; let r = march(bi, o, d, tmax, select(N, N / 4, F.vol[bi].r.w > 1.5)); R.L += R.T * r.L; R.T *= r.T; if (R.T <= 0.) { break; } } return R; }
fn volT(o: vec3f, d: vec3f, tmax: f32) -> f32 { var od = 0.; let n = min(F.nv.x, F.nv.y); for (var i = 0u; i < n; i++) { let sp = vsp(i, o, d, tmax); if (sp.x >= sp.y) { continue; } let st = (sp.y - sp.x) / 14.; let j = rnd(); for (var k = 0; k < 14; k++) { let c = vtx(i, vuv(i, o + d * (sp.x + (f32(k) + j) * st))); od += c.x * F.vol[i].lo.w * st; } } return exp(-od); }
// lasers et réacteurs : des traits de lumière ; ondes de choc : anneaux et bulles
fn glows(o: vec3f, d: vec3f, tmax: f32, vt: f32, tm: f32) -> vec3f { var L = vec3f(0.); for (var i = 0u; i < F.opt.w; i++) { let G = GLO[i]; let ab = G.b.xyz - G.a.xyz; let w0 = o - G.a.xyz; let b = dot(d, ab); let c = dot(ab, ab); let dd = dot(d, w0); let e = dot(ab, w0); let den = c - b * b; var s = sat(select((e - b * dd) / den, 0., den < 1e-6)); let t = max(b * s - dd, 0.); s = sat((dot(o + d * t - G.a.xyz, ab)) / c); if (t > tmax) { continue; } let r = mix(G.a.w, G.b.w, s); let x = length(o + d * t - G.a.xyz - ab * s) / r; if (x > 9.) { continue; } let k = G.c.w; if (k < 0.) { L += G.c.xyz * (exp(-x * x * 2.2) + .05 * exp(-x * .8)) * ss(9., 5., x); continue; } if (k < .5) { L += (G.c.xyz * .26 * exp(-x * x * 1.1) + vec3f(1.) * lum(G.c.xyz) * .85 * exp(-x * x * 9.) + G.c.xyz * .020 / (1. + x * x * 2.)) * ss(9., 5., x); } else { let f = pow(1. - s, k); L += G.c.xyz * f * exp(-x * x * 2.2); } } return L * vt; }
fn rings(o: vec3f, d: vec3f, tmax: f32) -> vec3f { var L = vec3f(0.); for (var i = 0u; i < F.nv.z; i++) { let R = F.ring[i]; let c = R.c.xyz - o; let rr = R.c.w; let w = R.n.w; if (R.k.x < .5) { let dn = dot(d, R.n.xyz); let t = dot(c, R.n.xyz) / select(dn, 1e-4, abs(dn) < 1e-4); if (t > 0. && t < tmax) { let p = d * t - c; let r = length(p); let x = (rr - r) / w; if (x > -.25 && x < 7.) { let B = basis(R.n.xyz); let q = p * B; let a = atan2(q.y, q.x); let ns = .45 + .9 * vn2(vec2f((a + 4.) * 21., r / w * .35 + R.k.y)) * vn2(vec2f((a + 4.) * 67., R.k.y)); let pr = ss(-.25, 0.05, x) * (exp(-x * 1.1) + .16 * exp(-x * .35)); L += R.e.xyz * pr * ns * 1.6 / (.30 + abs(dn)); } } }
    else { let b = dot(c, d); if (b > 0.) { let h2 = dot(c, c) - b * b; let o2 = rr * rr - h2; if (o2 > 0.) { let a = sqrt(o2); let ri = rr - w; let i2 = ri * ri - h2; let l = a - sqrt(max(i2, 0.)); if (b - a < tmax) { let g = l / (2. * sqrt(2. * rr * w)); let g2 = g * g * (.25 + .75 * g); L += R.e.xyz * g2 * 2.4; } if (b + a < tmax) { let g = l / (2. * sqrt(2. * rr * w)); L += R.e.xyz * g * g * .5; } } } } } return L; }
`;

  const TRACE = `
fn pickL(r: f32) -> u32 { var a = 0u; var b = F.opt.x - 1u; while (a < b) { let m = (a + b) >> 1u; if (LI[m].e.w < r) { a = m + 1u; } else { b = m; } } return a; }
struct LS { l: vec3f, d: f32, e: vec3f };
fn lightAt(i: u32, p: vec3f) -> LS { let L = LI[i]; let z = rnd() * 2. - 1.; let a = rnd() * 6.2832; let r = sqrt(max(0., 1. - z * z)); let q = L.p.xyz + vec3f(r * cos(a), r * sin(a), z) * L.p.w * .8; let v = q - p; let d2 = max(dot(v, v), 1e-4); let d = sqrt(d2); var e = L.e.xyz; if (L.u.w > 0.) { e *= pow(sat(dot(-v / d, L.u.xyz)), L.u.w); } return LS(v / d, d, e / (d2 + L.p.w * L.p.w * .35)); }
fn neeS(s: Surf, p: vec3f, v: vec3f, tm: f32) -> vec3f { if (F.opt.x == 0u) { return vec3f(0.); } var ws = 0.; var be = vec3f(0.); var bl = LS(vec3f(0., 1., 0.), 1., vec3f(0.)); var bp = 0.; let M = 8;
  for (var k = 0; k < M; k++) { let i = pickL(rnd()); let pr = LI[i].e.w - select(0., LI[max(i, 1u) - 1u].e.w, i > 0u); let l = lightAt(i, p); let c = evalB(s, v, l.l) * l.e; let t = lum(c); if (t <= 0.) { continue; } let w = t / pr; ws += w; if (rnd() * ws < w) { be = c; bl = l; bp = t; } }
  if (bp <= 0. || hid(p, bl.l, bl.d * .995, tm)) { return vec3f(0.); } return be * (ws / f32(M) / bp); }
fn sunDir() -> vec3f { let B = basis(F.sun.xyz); let r = sqrt(rnd()) * F.sun.w; let a = rnd() * 6.2832; return normalize(B * vec3f(cos(a) * r, sin(a) * r, 1.)); }
struct Res { c: vec3f, a: vec3f, n: vec3f, e: vec3f, z: f32 };
fn trace(ro: vec3f, rd: vec3f, tm: f32) -> Res {
  var o = ro; var d = rd; var th = vec3f(1.); var L = vec3f(0.); var R = Res(vec3f(0.), vec3f(0.), vec3f(0.), vec3f(0.), 1e4); let md = F.opt.y; var bn = 0; var tmin = F.lens.z;
  for (var it = 0; it < 8; it++) {
    let h = shoot(o, d, 1e5, tm, tmin, false); tmin = 0.; let hit = h.tri != 0xffffffffu; if (it == 0) { R.z = min(h.t, 1e4); }
    let vr = volAll(o, d, h.t, select(26, i32(F.nv.w), it == 0)); let ad = vr.L + rings(o, d, h.t) * (.5 + .5 * vr.T) + glows(o, d, h.t, select(1., .25 + .75 * vr.T, vr.T < 1.), tm);
    if (it == 0) { R.e = ad; } else { L += min(th * ad, vec3f(F.lens.w)); } th *= vr.T; if (vr.T <= 0.) { break; }
    if (!hit) { let c = sky(d, it == 0); if (it == 0) { R.e += th * c; } else { L += min(th * c * select(1., F.amb.w, md == 1u), vec3f(F.lens.w)); } break; }
    let P = o + d * h.t; let s = surf(h, d, tm, P); let v = -d; let nv = max(dot(s.n, v), 1e-3); if (it == 0) { R.a = min(s.base, vec3f(1.)) * vr.T; R.n = s.n * vr.T; }
    if (md == 0u) { L += th * (s.base * (.66 + .34 * dot(s.n, normalize(vec3f(-.35, .85, .4)))) + s.em); break; }
    if (it == 0) { R.e += th * s.em; } else { L += min(th * s.em, vec3f(F.lens.w)); }
    let po = P + s.n * (1e-3 + h.t * 2e-5);
    if (F.sunC.w > 0.) { let l = sunDir(); if (dot(s.n, l) > 0.) { let f = evalB(s, v, l); if (lum(f) > 0. && !hid(P + s.n * (4e-3 + h.t * 4e-5), l, 4000., tm)) { L += min(th * f * F.sunC.xyz * volT(P, l, 300.), vec3f(select(F.lens.w, 80., bn == 0))); } } }
    { let n = neeS(s, po, v, tm); L += min(th * n, vec3f(select(F.lens.w, 200., bn == 0))); }
    if (md == 1u) { L += th * s.base * F.amb.xyz * (.65 + .35 * s.n.y); break; }
    bn++; if (bn > i32(F.res.w)) { break; }
    let kc = min(.95, s.coat * sch1(.04, nv)); let f0 = mix(vec3f(.04 * s.spec), s.base, s.metal); let Fr = schl(f0, nv); let ps = lum(Fr); let pd = lum(s.base) * (1. - s.metal); let r = rnd(); var pc = clamp(kc * 1.6, 0., .75); if (s.coat <= 0.) { pc = 0.; } let B = basis(s.n); let vl = v * B;
    if (r < pc) { let a = max(s.coatR * s.coatR, 1e-4); let hh = vndf(vl, a, rnd(), rnd()); let l = reflect(-vl, hh); if (l.z <= 0.) { break; } let f = min(.95, s.coat * sch1(.04, dot(vl, hh))); th *= f / pc; d = B * l; o = po; }
    else { th *= (1. - kc) / (1. - pc); let p1 = clamp(ps / (ps + pd + 1e-4), .1, 1.); if (rnd() < p1) { let a = max(s.rough * s.rough, 1e-4); let hh = vndf(vl, a, rnd(), rnd()); let l = reflect(-vl, hh); if (l.z <= 0.) { break; } let a2 = a * a; let g2 = 2. * l.z * (Gv(a2, vl.z, l.z) * 2. * vl.z); let g1 = 2. * vl.z / (vl.z + sqrt(a2 + (1. - a2) * vl.z * vl.z)); th *= schl(f0, dot(vl, hh)) * (g2 / max(g1, 1e-4)) / p1; d = B * l; o = po; }
      else { let a = 6.2832 * rnd(); let q2 = rnd(); let rr = sqrt(q2); let l = vec3f(cos(a) * rr, sin(a) * rr, sqrt(max(0., 1. - q2))); th *= s.base * (1. - s.metal) / (1. - p1); d = B * l; o = po; } }
    if (bn > 1) { let k = min(.95, max(th.x, max(th.y, th.z)) * 1.5); if (rnd() > k) { break; } th /= k; } }
  R.c = L; return R; }

@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let px = g.xy + TI.o; let W = F.res.x; let H = F.res.y; if (px.x >= W || px.y >= H) { return; } let id = px.x + W * px.y; var C = vec3f(0.); var A = vec3f(0.); var N = vec3f(0.); var E = vec3f(0.); var Z = 0.; let h0 = hu(id * 3u + 1u); let r1 = f32(h0 & 65535u) / 65536.; let r2 = f32(h0 >> 16u) / 65536.;
  for (var k = TI.s0; k < TI.s0 + TI.ns; k++) { sd = hu(id ^ hu(k * 7919u + F.opt.z * 104729u)); let f = f32(k); let jx = fract(r1 + f * .7548776662); let jy = fract(r2 + f * .5698402910); let tm = fract(r1 * 7.13 + f * .6180339887); let e = vec2f(jx - .5, jy - .5) * 1.25; let ux = (f32(px.x) + .5 + e.x) / f32(W) * 2. - 1.; let uy = 1. - (f32(px.y) + .5 + e.y) / f32(H) * 2.;
    let cp = mix(F.cam0[0].xyz, F.cam1[0].xyz, tm); let R = mix(F.cam0[1].xyz, F.cam1[1].xyz, tm); let U = mix(F.cam0[2].xyz, F.cam1[2].xyz, tm); let D = mix(F.cam0[3].xyz, F.cam1[3].xyz, tm); var d = D + R * ux + U * uy; var o = cp;
    if (F.lens.x > 0.) { let a = 6.2832 * rnd(); let r = sqrt(rnd()) * F.lens.x; let fp = o + d * F.lens.y; o += (normalize(R) * cos(a) + normalize(U) * sin(a)) * r; d = fp - o; } d = normalize(d);
    let q = trace(o, d, tm); var c = q.c; if (any(c != c)) { c = vec3f(0.); } var ee = q.e; if (any(ee != ee)) { ee = vec3f(0.); } C += min(c, vec3f(500.)); E += min(ee, vec3f(900.)); A += q.a; N += q.n; Z += q.z; }
  let i = id * 4u; OUT[i] += vec4f(C, Z); OUT[i + 1u] += vec4f(A, 0.); OUT[i + 2u] += vec4f(N, 0.); OUT[i + 3u] += vec4f(E, 0.); }
`;
  const RESOLVE = `@group(0) @binding(0) var<uniform> K: vec4f; @group(0) @binding(1) var<storage, read> I: array<vec4f>; @group(0) @binding(2) var<storage, read_write> O: array<vec2u>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) { let n = u32(K.x); let i = g.x + g.y * 4194240u; if (i >= n) { return; } let k = K.y; for (var j = 0u; j < 4u; j++) { let c = I[i * 4u + j] * k; O[i + j * n] = vec2u(pack2x16float(c.xy), pack2x16float(vec2f(c.z, select(1., c.w, j == 0u)))); } }`;

  // l'arbre des objets de l'image (des boîtes), refait à chaque image
  function tlas(L) { const n = L.length, C = L.map((q) => [q.lo[0] + q.hi[0], q.lo[1] + q.hi[1], q.lo[2] + q.hi[2]]), I = [...Array(n).keys()], out = [], box = (a, b) => { const o = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30]; for (let i = a; i < b; i++) { const q = L[I[i]]; for (let k = 0; k < 3; k++) { if (q.lo[k] < o[k]) o[k] = q.lo[k]; if (q.hi[k] > o[3 + k]) o[3 + k] = q.hi[k]; } } return o; };
    const mk = (a, b) => { if (b - a === 1) return (0x80000000 | I[a]) >>> 0; const id = out.length; out.push(null); const l = [1e30, 1e30, 1e30], h = [-1e30, -1e30, -1e30]; for (let i = a; i < b; i++) for (let k = 0; k < 3; k++) { const v = C[I[i]][k]; if (v < l[k]) l[k] = v; if (v > h[k]) h[k] = v; } let ax = 0; for (let k = 1; k < 3; k++) if (h[k] - l[k] > h[ax] - l[ax]) ax = k; const mid = (l[ax] + h[ax]) / 2; let i = a, j = b - 1; while (i <= j) { if (C[I[i]][ax] < mid) i++; else { const t = I[i]; I[i] = I[j]; I[j] = t; j--; } } let m = i; if (m === a || m === b) { const s = I.slice(a, b).sort((x, y) => C[x][ax] - C[y][ax]); for (let q = a; q < b; q++) I[q] = s[q - a]; m = (a + b) >> 1; } const A = box(a, m), B = box(m, b); out[id] = [A, B, mk(a, m), mk(m, b)]; return id; };
    if (n === 1) { const b = box(0, 1); out.push([b, [1e30, 1e30, 1e30, 1e30, 1e30, 1e30], 0x80000000, 0x80000000]); } else if (n) mk(0, n); const F = new Float32Array(Math.max(1, out.length) * 16), U = new Uint32Array(F.buffer); out.forEach(([A, B, l, r], i) => { const o = i * 16; F.set([A[0], A[1], A[2]], o); F.set([A[3], A[4], A[5]], o + 4); F.set([B[0], B[1], B[2]], o + 8); F.set([B[3], B[4], B[5]], o + 12); U[o + 3] = l; U[o + 7] = r; }); return F; }

  async function create() {
    const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), L = ad.limits, dev = await ad.requestDevice({ requiredFeatures: ['float32-filterable'].filter((f) => ad.features.has(f)), requiredLimits: { maxBufferSize: L.maxBufferSize, maxStorageBufferBindingSize: L.maxStorageBufferBindingSize, maxStorageBuffersPerShaderStage: Math.min(10, L.maxStorageBuffersPerShaderStage), maxComputeInvocationsPerWorkgroup: 512, maxTextureDimension3D: L.maxTextureDimension3D } });
    dev.addEventListener('uncapturederror', (e) => window.onGPUError?.(e.error.message)); dev.lost.then((i) => window.onGPUError?.('carte perdue ' + i.message));
    const S = GPUShaderStage.COMPUTE, B = GPUBufferUsage, TU = GPUTextureUsage, src = NOISE + CORE + SKY + MAT + VOL + TRACE, check = async (m, code, nom) => { for (const e of (await m.getCompilationInfo()).messages) if (e.type === 'error') { const l = code.split('\n')[e.lineNum - 1] ?? ''; window.onGPUError?.(`${nom} l.${e.lineNum}:${e.linePos} ${e.message} · ${l.slice(Math.max(0, e.linePos - 80), e.linePos + 60)}`); } };
    const mod = dev.createShaderModule({ code: src }); await check(mod, src, 'rayons');
    const st = (t = 'read-only-storage') => ({ buffer: { type: t } }), t3 = { texture: { viewDimension: '3d' } }, t2 = { texture: {} }, g0 = dev.createBindGroupLayout({ entries: [{ buffer: { type: 'uniform' } }, st(), st(), st(), st(), st(), st('storage'), st(), st(), { sampler: {} }, t3, t3, t3, t3, t3, t2, t2, t2, { sampler: {} }].map((e, i) => ({ binding: i, visibility: S, ...e })) }), g1 = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: S, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: 16 } }] });
    const pipe = await dev.createComputePipelineAsync({ layout: dev.createPipelineLayout({ bindGroupLayouts: [g0, g1] }), compute: { module: mod, entryPoint: 'main' } }), rpipe = await dev.createComputePipelineAsync({ layout: 'auto', compute: { module: dev.createShaderModule({ code: RESOLVE }), entryPoint: 'main' } });
    const buf = (d, u = B.STORAGE) => { const b = dev.createBuffer({ size: Math.max(64, (d.byteLength + 3) & ~3), usage: u | B.COPY_DST }); for (let o = 0; o < d.byteLength; o += 2 ** 28) dev.queue.writeBuffer(b, o, d.buffer, d.byteOffset + o, Math.min(2 ** 28, d.byteLength - o)); return b; }, mk = (n, u = B.STORAGE) => dev.createBuffer({ size: n, usage: u | B.COPY_DST });
    const NI = 6000, fr = mk(4096, B.UNIFORM), inst = mk(128 * NI), light = mk(48 * 4096), glo = mk(48 * 512), tb = mk(64 * NI), tl = mk(256 * 8192, B.UNIFORM), rk = mk(16, B.UNIFORM), sm = dev.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' }), smr = dev.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'repeat' }), n3 = dev.createTexture({ size: [1, 1, 1], dimension: '3d', format: 'rgba16float', usage: TU.TEXTURE_BINDING }), n2 = dev.createTexture({ size: [1, 1], format: 'rgba16float', usage: TU.TEXTURE_BINDING });
    const G = { dev, W: 0, H: 0, geo: null, buf, check, NOISE, vol: { A: n3, LA: n3, B: n3, LB: n3, C: n3 }, tex: { P0: n2, P1: n2, NEB: n2 } };
    G.setGeo = (p) => { if (G.geo) for (const b of G.geo.b) b.destroy(); G.geo = { b: [buf(p.nodes), buf(p.tris), buf(p.attrs)], roots: p.roots, boxes: p.boxes }; };
    G.size = (w, h) => { if (G.W === w && G.H === h) return; G.W = w; G.H = h; for (const k of ['out', 'half', 'read']) G[k]?.destroy(); G.out = mk(w * h * 64); G.half = dev.createBuffer({ size: w * h * 32, usage: B.STORAGE | B.COPY_SRC }); G.read = dev.createBuffer({ size: w * h * 32, usage: B.MAP_READ | B.COPY_DST }); };
    // rend quatre plans en demi-précision : lumière des surfaces + distance, teinte, normale, et le calque net (feu, lasers, ciel)
    G.render = async (f) => {
      const W = G.W, H = G.H, U = new Float32Array(1024), Ui = new Uint32Array(U.buffer); let k = 0; const v4 = (a) => { U.set(a, k); k += 4; }, z3 = [0, 0, 0], nI = f.insts.length; if (nI > NI) throw new Error('trop d’objets : ' + nI);
      for (const c of [f.cam0, f.cam1 ?? f.cam0]) { v4([...c.pos, 0]); v4([...c.r, 0]); v4([...c.u, 0]); v4([...c.f, 0]); } Ui.set([W, H, nI, f.bounces ?? 4], k); k += 4; Ui.set([Math.min(4096, f.lights?.length ?? 0), f.mode ?? 2, f.seed ?? 0, Math.min(512, f.glows?.length ?? 0)], k); k += 4;
      v4([f.aperture ?? 0, f.focus ?? 30, f.near ?? 0, f.clamp ?? 12]); v4([...(f.sun ?? [0, 1, 0]), f.sunSize ?? 0.01]); v4([...(f.sunC ?? z3), f.sunOn ?? 1]); v4([...(f.skyA ?? z3), 0]); v4([...(f.skyB ?? z3), 0]); v4(f.skyD ?? [0, 0, 0, 0]); v4([...(f.amb ?? z3), f.skyK ?? 1]); v4(f.pl0 ?? [0, -1, 0, 1.5]); v4(f.pl1 ?? [-1, 0, 0, 0]); v4(f.pl2 ?? [0, 0, 0, 0]); for (let i = 0; i < 6; i++) v4(f.q?.[i] ?? [0, 0, 0, 0]);
      const V = f.vols ?? [], R = f.rings ?? []; Ui.set([Math.min(16, V.length), V.filter((v) => v.tex < 2).length, Math.min(6, R.length), f.steps ?? 200], k); k += 4; for (let i = 0; i < 16; i++) { const v = V[i]; if (v) { v4([...v.lo, v.dens ?? 1]); v4([...v.hi, v.em ?? 1]); v4([Math.cos(v.rot ?? 0), Math.sin(v.rot ?? 0), v.slice ?? 0, v.tex]); v4([...(v.flip ?? [1, 1, 1]), v.sun ?? 0.5]); } else k += 16; } for (let i = 0; i < 6; i++) { const r = R[i]; if (r) { v4([...r.c, r.r]); v4([...r.n, r.w]); v4([...r.e, 0]); v4([r.ball ? 1 : 0, r.seed ?? 0, 0, 0]); } else k += 16; } dev.queue.writeBuffer(fr, 0, U);
      if (nI) { const I = new Float32Array(32 * nI), Iu = new Uint32Array(I.buffer); f.insts.forEach((q, i) => { const o = i * 32; I.set(q.m0, o); I.set(q.m1 ?? q.m0, o + 12); I.set([q.heat ?? 0, q.glow ?? 1, q.tint ?? 0, q.id ?? i], o + 24); Iu[o + 28] = G.geo.roots[q.mesh]; Iu[o + 29] = (q.noShadow ? 1 : 0) | (q.far ? 2 : 0); }); dev.queue.writeBuffer(inst, 0, I); dev.queue.writeBuffer(tb, 0, tlas(f.insts)); }
      if (f.lights?.length) { const Ls = f.lights.slice(0, 4096), A = new Float32Array(12 * Ls.length); let tot = 0; for (const l of Ls) tot += l.w; let c = 0; Ls.forEach((l, i) => { c += l.w / tot; A.set([...l.p, l.r ?? 0.3, ...(l.dir ?? z3), l.pow ?? 0, ...l.e, i === Ls.length - 1 ? 1 : c], i * 12); }); dev.queue.writeBuffer(light, 0, A); }
      if (f.glows?.length) { const A = new Float32Array(12 * Math.min(512, f.glows.length)); f.glows.slice(0, 512).forEach((g, i) => A.set([...g.a, g.ra, ...g.b, g.rb ?? g.ra, ...g.c, g.k ?? 0], i * 12)); dev.queue.writeBuffer(glo, 0, A); }
      const spp = f.spp ?? 16, per = f.per ?? 1, th = f.tile ?? 240, tiles = []; for (let s = 0; s < spp; s += per) for (let y = 0; y < H; y += th) tiles.push([0, y, s, Math.min(per, spp - s)]); const T = new Uint32Array(64 * tiles.length); tiles.forEach((t, i) => T.set(t, i * 64)); dev.queue.writeBuffer(tl, 0, T);
      const bs = [fr, ...(G.geo ? G.geo.b : [light, light, light]), inst, light, G.out, tb, glo].map((b) => ({ buffer: b })), bg = dev.createBindGroup({ layout: g0, entries: [...bs, sm, ...['A', 'LA', 'B', 'LB', 'C'].map((n) => G.vol[n].createView()), ...['P0', 'P1', 'NEB'].map((n) => G.tex[n].createView()), smr].map((r, i) => ({ binding: i, resource: r })) }), bt = dev.createBindGroup({ layout: g1, entries: [{ binding: 0, resource: { buffer: tl, size: 16 } }] });
      { const e = dev.createCommandEncoder(); e.clearBuffer(G.out); dev.queue.submit([e.finish()]); } let fly = 0;
      for (let i = 0; i < tiles.length; i++) { const e = dev.createCommandEncoder(), p = e.beginComputePass(); p.setPipeline(pipe); p.setBindGroup(0, bg); p.setBindGroup(1, bt, [i * 256]); p.dispatchWorkgroups(Math.ceil(W / 8), Math.ceil(Math.min(th, H - tiles[i][1]) / 8)); p.end(); dev.queue.submit([e.finish()]); if (++fly % 6 === 0) await dev.queue.onSubmittedWorkDone(); } // de petits morceaux : l'écran du PC reste fluide
      dev.queue.writeBuffer(rk, 0, new Float32Array([W * H, 1 / spp, 0, 0])); { const e = dev.createCommandEncoder(), p = e.beginComputePass(), n = W * H; p.setPipeline(rpipe); p.setBindGroup(0, dev.createBindGroup({ layout: rpipe.getBindGroupLayout(0), entries: [rk, G.out, G.half].map((b, i) => ({ binding: i, resource: { buffer: b } })) })); const wg = Math.ceil(n / 64); p.dispatchWorkgroups(Math.min(65535, wg), Math.ceil(wg / 65535)); p.end(); e.copyBufferToBuffer(G.half, 0, G.read, 0, n * 32); dev.queue.submit([e.finish()]); }
      await G.read.mapAsync(GPUMapMode.READ); const r = new Float16Array(G.read.getMappedRange().slice(0)); G.read.unmap(); return r; };
    return G;
  }

  // ── positions : une matrice de rotation R et un déplacement p ; échelle uniforme possible ──
  // rotation autour de z (tangage), puis x (roulis), puis y (cap)
  function pose(p, yaw = 0, pitch = 0, roll = 0, s = 1) { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll), Y = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], X = [[1, 0, 0], [0, cr, -sr], [0, sr, cr]], Z = [[cp, -sp, 0], [sp, cp, 0], [0, 0, 1]], mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), R = mm(Y, mm(Z, X)); return { R: R.map((r) => r.map((x) => x * s)), p }; }
  function axis(p, a, th, s = 1) { const c = Math.cos(th), q = Math.sin(th), k = 1 - c, [x, y, z] = a; return { R: [[c + x * x * k, x * y * k - z * q, x * z * k + y * q], [y * x * k + z * q, c + y * y * k, y * z * k - x * q], [z * x * k - y * q, z * y * k + x * q, c + z * z * k]].map((r) => r.map((v) => v * s)), p }; }
  const mulP = (A, B) => { const R = A.R.map((r) => [0, 1, 2].map((j) => r[0] * B.R[0][j] + r[1] * B.R[1][j] + r[2] * B.R[2][j])), p = A.R.map((r, i) => r[0] * B.p[0] + r[1] * B.p[1] + r[2] * B.p[2] + A.p[i]); return { R, p }; };
  const apply = (A, v) => A.R.map((r, i) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2] + A.p[i]), rot = (A, v) => A.R.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
  const inv = (A) => { const s2 = A.R[0][0] ** 2 + A.R[1][0] ** 2 + A.R[2][0] ** 2, o = []; for (let j = 0; j < 3; j++) { const c = [A.R[0][j] / s2, A.R[1][j] / s2, A.R[2][j] / s2]; o.push(...c, -(c[0] * A.p[0] + c[1] * A.p[1] + c[2] * A.p[2])); } return o; };
  function instance(boxes, mesh, A, B, o = {}) { B ??= A; const b = boxes[mesh], c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], e = [(b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const P of [A, B]) for (let i = 0; i < 3; i++) { const r = P.R[i], m = r[0] * c[0] + r[1] * c[1] + r[2] * c[2] + P.p[i], h = Math.abs(r[0]) * e[0] + Math.abs(r[1]) * e[1] + Math.abs(r[2]) * e[2]; lo[i] = Math.min(lo[i], m - h - 0.01); hi[i] = Math.max(hi[i], m + h + 0.01); } return { mesh, m0: inv(A), m1: inv(B), lo, hi, ...o }; }
  function camera(pos, tgt, fov, W, H, up = [0, 1, 0]) { const { norm, sub, cross, mul } = window.GEO, f = norm(sub(tgt, pos)), r = norm(cross(f, up)), u = cross(r, f), t = Math.tan(fov / 2); return { pos, f, r: mul(r, t * W / H), u: mul(u, t), fov }; }
  window.TRACE = { create, pose, axis, mulP, apply, rot, inv, instance, camera };
})();
