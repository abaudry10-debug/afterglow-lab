// Le moteur de lumière : un lancer de rayons complet (rebonds, reflets, néons, brouillard, fumée), écrit pour la carte graphique (WebGPU). Aucune bibliothèque.
(function () {
  const CORE = `
struct Tile { o: vec2u, s0: u32, ns: u32 };
struct Fr { cp0: vec4f, cr0: vec4f, cu0: vec4f, cf0: vec4f, cp1: vec4f, cr1: vec4f, cu1: vec4f, cf1: vec4f, res: vec4u, opt: vec4u, lens: vec4f, sun: vec4f, sunC: vec4f, skyA: vec4f, skyB: vec4f, skyC: vec4f, skyD: vec4f, fog: vec4f, fogA: vec4f, wet: vec4f, vlo: vec4f, vhi: vec4f, q: array<vec4f, 8> };
struct Inst { a0: vec4f, a1: vec4f, a2: vec4f, b0: vec4f, b1: vec4f, b2: vec4f, lo: vec4f, hi: vec4f, x: vec4f };
struct Light { p: vec4f, u: vec4f, v: vec4f, e: vec4f };
struct Attr { n0: u32, n1: u32, n2: u32, x: u32, u0: u32, u1: u32, u2: u32, pad: u32 };
@group(0) @binding(0) var<uniform> F: Fr;
@group(0) @binding(1) var<storage, read> ND: array<vec4f>;
@group(0) @binding(2) var<storage, read> TR: array<vec4f>;
@group(0) @binding(3) var<storage, read> AT: array<Attr>;
@group(0) @binding(4) var<storage, read> IN: array<Inst>;
@group(0) @binding(5) var<storage, read> LI: array<Light>;
@group(0) @binding(6) var<storage, read_write> OUT: array<vec4f>;
@group(0) @binding(7) var ATL: texture_2d_array<f32>;
@group(0) @binding(8) var SM: sampler;
@group(0) @binding(9) var VOL: texture_3d<f32>;
@group(0) @binding(10) var SC: sampler;
@group(1) @binding(0) var<uniform> TL: Tile;

const PI = 3.14159265;
var<private> sd: u32;
fn rnd() -> f32 { sd = sd * 747796405u + 2891336453u; let w = ((sd >> ((sd >> 28u) + 4u)) ^ sd) * 277803737u; return f32((w >> 22u) ^ w) * 2.3283064e-10; }
fn hu(a: u32) -> u32 { var x = a; x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
fn h11(x: f32) -> f32 { return f32(hu(u32(i32(floor(x)) + 100000))) * 2.3283064e-10; }
fn h21(p: vec2f) -> f32 { let q = vec2i(floor(p)); return f32(hu((u32(q.x + 32768) * 73856093u) ^ (u32(q.y + 32768) * 19349663u))) * 2.3283064e-10; }
fn h31(p: vec3f) -> f32 { let q = vec3i(floor(p)); return f32(hu((u32(q.x + 32768) * 73856093u) ^ (u32(q.y + 32768) * 19349663u) ^ (u32(q.z + 32768) * 83492791u))) * 2.3283064e-10; }
fn vn2(p: vec2f) -> f32 { let i = floor(p); let f = p - i; let u = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2f(1., 0.)), u.x), mix(h21(i + vec2f(0., 1.)), h21(i + 1.), u.x), u.y); }
fn fb2(p0: vec2f, o: i32) -> f32 { var p = p0; var s = 0.; var a = .5; for (var i = 0; i < o; i++) { s += a * vn2(p); p = vec2f(1.62 * p.x + 1.18 * p.y, -1.18 * p.x + 1.62 * p.y) + 7.3; a *= .5; } return s; }
fn vn3(p: vec3f) -> f32 { let i = floor(p); let f = p - i; let u = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3f(1., 0., 0.)), u.x), mix(h31(i + vec3f(0., 1., 0.)), h31(i + vec3f(1., 1., 0.)), u.x), u.y), mix(mix(h31(i + vec3f(0., 0., 1.)), h31(i + vec3f(1., 0., 1.)), u.x), mix(h31(i + vec3f(0., 1., 1.)), h31(i + 1.), u.x), u.y), u.z); }
fn sat(x: f32) -> f32 { return clamp(x, 0., 1.); }
fn ss(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(.2126, .7152, .0722)); }
fn unoct(e: u32) -> vec3f { let f = vec2f(f32(e & 65535u), f32(e >> 16u)) / 32767.5 - 1.; var n = vec3f(f, 1. - abs(f.x) - abs(f.y)); let t = max(-n.z, 0.); n.x += select(t, -t, n.x >= 0.); n.y += select(t, -t, n.y >= 0.); return normalize(n); }
fn basis(n: vec3f) -> mat3x3f { let s = select(-1., 1., n.z >= 0.); let a = -1. / (s + n.z); let b = n.x * n.y * a; return mat3x3f(vec3f(1. + s * n.x * n.x * a, s * b, -s * n.x), vec3f(b, s + n.y * n.y * a, -n.y), n); }

// ── trouver le premier triangle touché ──
struct Hit { t: f32, u: f32, v: f32, tri: u32, ins: u32 };
var<private> stk: array<u32, 48>;
fn slab(lo: vec3f, hi: vec3f, o: vec3f, iv: vec3f, tm: f32) -> f32 { let a = (lo - o) * iv; let b = (hi - o) * iv; let n = min(a, b); let f = max(a, b); let t0 = max(max(n.x, n.y), max(n.z, 0.)); let t1 = min(min(f.x, f.y), min(f.z, tm)); return select(1e30, t0, t0 <= t1); }
fn toObj(I: u32, tm: f32, o: vec3f, d: vec3f, oo: ptr<function, vec3f>, od: ptr<function, vec3f>) {
  let r0 = mix(IN[I].a0, IN[I].b0, tm); let r1 = mix(IN[I].a1, IN[I].b1, tm); let r2 = mix(IN[I].a2, IN[I].b2, tm); var p = vec3f(dot(r0.xyz, o) + r0.w, dot(r1.xyz, o) + r1.w, dot(r2.xyz, o) + r2.w); var q = vec3f(dot(r0.xyz, d), dot(r1.xyz, d), dot(r2.xyz, d));
  let sp = IN[I].x.x; if (sp != 0.) { let a = IN[I].x.y + sp * tm; let c = cos(a); let s = sin(a); p = vec3f(c * p.x + s * p.y, -s * p.x + c * p.y, p.z); q = vec3f(c * q.x + s * q.y, -s * q.x + c * q.y, q.z); } *oo = p; *od = q; }
fn trav(root: u32, o: vec3f, d: vec3f, I: u32, h: ptr<function, Hit>, any0: bool, tmin: f32) -> bool {
  let iv = 1. / select(d, vec3f(1e-9), abs(d) < vec3f(1e-9)); var sp = 0; var cur = root;
  loop {
    if ((cur & 0x80000000u) != 0u) { let c = (cur >> 28u) & 7u; let f = cur & 0x0fffffffu;
      for (var i = f; i < f + c; i++) { let v0 = TR[i * 3u]; let e1 = TR[i * 3u + 1u].xyz; let e2 = TR[i * 3u + 2u].xyz; let P = cross(d, e2); let det = dot(e1, P); if (abs(det) < 1e-14) { continue; } let id = 1. / det; let T = o - v0.xyz; let u = dot(T, P) * id; if (u < 0. || u > 1.) { continue; } let Q = cross(T, e1); let v = dot(d, Q) * id; if (v < 0. || u + v > 1.) { continue; } let t = dot(e2, Q) * id;
        if (t > tmin && t < (*h).t) { if (any0) { let m = bitcast<u32>(v0.w); if (m == 3u || m == 30u) { continue; } return true; } (*h) = Hit(t, u, v, i, I); } }
      if (sp == 0) { break; } sp--; cur = stk[sp]; continue; }
    let a = ND[cur * 4u]; let b = ND[cur * 4u + 1u]; let tl = slab(a.xyz, b.xyz, o, iv, (*h).t); let tr = slab(ND[cur * 4u + 2u].xyz, ND[cur * 4u + 3u].xyz, o, iv, (*h).t); let L = bitcast<u32>(a.w); let R = bitcast<u32>(b.w);
    if (tl < 1e29 && tr < 1e29) { if (tl < tr) { stk[sp] = R; cur = L; } else { stk[sp] = L; cur = R; } sp++; } else if (tl < 1e29) { cur = L; } else if (tr < 1e29) { cur = R; } else { if (sp == 0) { break; } sp--; cur = stk[sp]; } }
  return false; }
fn shoot(o: vec3f, d: vec3f, tmax: f32, tm: f32, tmin: f32) -> Hit { var h = Hit(tmax, 0., 0., 0xffffffffu, 0u); let iv = 1. / select(d, vec3f(1e-9), abs(d) < vec3f(1e-9)); for (var I = 0u; I < F.opt.x; I++) { let t = slab(IN[I].lo.xyz, IN[I].hi.xyz, o, iv, h.t); if (t > 1e29) { continue; } var oo: vec3f; var od: vec3f; toObj(I, tm, o, d, &oo, &od); _ = trav(bitcast<u32>(IN[I].lo.w), oo, od, I, &h, false, max(tmin, IN[I].x.z * step(1e-3, tmin))); } return h; }
fn hid(o: vec3f, d: vec3f, tmax: f32, tm: f32) -> bool { var h = Hit(tmax, 0., 0., 0xffffffffu, 0u); let iv = 1. / select(d, vec3f(1e-9), abs(d) < vec3f(1e-9)); for (var I = 0u; I < F.opt.x; I++) { if ((bitcast<u32>(IN[I].hi.w) & 1u) != 0u) { continue; } let t = slab(IN[I].lo.xyz, IN[I].hi.xyz, o, iv, tmax); if (t > 1e29) { continue; } var oo: vec3f; var od: vec3f; toObj(I, tm, o, d, &oo, &od); if (trav(bitcast<u32>(IN[I].lo.w), oo, od, I, &h, true, 0.)) { return true; } } return false; }

struct Surf { base: vec3f, metal: f32, rough: f32, coat: f32, coatR: f32, spec: f32, em: vec3f, listed: bool, n: vec3f, glass: f32, tint: vec3f, thru: vec3f };
`;

  const BSDF = `
fn schl(f0: vec3f, c: f32) -> vec3f { let k = 1. - sat(c); let k2 = k * k; return f0 + (1. - f0) * k2 * k2 * k; }
fn sch1(f0: f32, c: f32) -> f32 { let k = 1. - sat(c); let k2 = k * k; return f0 + (1. - f0) * k2 * k2 * k; }
fn Dg(a2: f32, nh: f32) -> f32 { let d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }
fn Gv(a2: f32, nv: f32, nl: f32) -> f32 { return .5 / (nl * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(nl * nl * (1. - a2) + a2) + 1e-6); }
// rend f × cos ; « seulement mat » : les lobes brillants sont suivis par rebond, pas par les lampes
fn evalB(s: Surf, v: vec3f, l: vec3f, sunlike: bool) -> vec3f { let nl = dot(s.n, l); let nv = max(dot(s.n, v), 1e-3); if (nl <= 0.) { return s.thru * -nl / PI; } let h = normalize(l + v); let nh = sat(dot(s.n, h)); let vh = sat(dot(v, h)); let f0 = mix(vec3f(.04 * s.spec), s.base, s.metal); let Fr = schl(f0, vh); let kc = min(.95, s.coat * sch1(.04, nv));
  var r = s.base * (1. - s.metal) / PI * (1. - lum(Fr)); let g = s.rough; if (g > .32 || sunlike) { let a = max(g, .16); let a2 = a * a * a * a; r += Fr * Dg(a2, nh) * Gv(a2, nv, nl); } r *= 1. - kc; if (sunlike && s.coat > 0.) { let a2 = .0016; r += vec3f(s.coat * sch1(.04, vh) * min(Dg(a2, nh), 60.) * Gv(a2, nv, nl)); } return r * nl; }
fn vndf(v: vec3f, a: f32, r1: f32, r2: f32) -> vec3f { let V = normalize(vec3f(a * v.x, a * v.y, v.z)); let ph = 2. * PI * r1; let z = (1. - r2) * (1. + V.z) - V.z; let st = sqrt(clamp(1. - z * z, 0., 1.)); let c = vec3f(st * cos(ph), st * sin(ph), z) + V; return normalize(vec3f(a * c.x, a * c.y, max(1e-6, c.z))); }
`;

  const SKY = `
fn cloud(d: vec3f) -> f32 { let p = d.xz / (abs(d.y) + .12); return fb2(p * 1.3 + vec2f(3.1, F.wet.w * .01), 5); }
fn sky(d: vec3f) -> vec3f { let m = F.skyD.x; if (m < .5) { return F.skyA.xyz; }
  if (m < 1.5) { // studio : de grands panneaux lumineux
    var c = vec3f(.02, .022, .028) + vec3f(.05) * sat(d.y); let p = d / max(abs(d.y), 1e-3); if (d.y > 0.) { let a = ss(.9, .7, abs(p.z)) * ss(2.4, 2.2, abs(p.x)); c += vec3f(3.2) * a; } c += vec3f(1.6, 1.7, 2.) * ss(.25, .32, d.y) * ss(.62, .55, d.y) * ss(.35, .7, abs(d.z)); return c; }
  let u = sat(d.y); var c = mix(F.skyB.xyz, F.skyA.xyz, pow(u, F.skyD.y)); let gl = pow(sat(dot(normalize(vec3f(d.x, 0., d.z)), normalize(vec3f(F.sun.x, 0., F.sun.z)))), 3.) * exp(-u * 5.); c += F.skyC.xyz * gl; if (d.y > 0.) { let k = F.skyD.z; if (k > 0.) { let n = ss(.42, .75, cloud(d)) * ss(.0, .12, d.y); c = mix(c, mix(F.skyC.xyz, F.skyB.xyz, .5) * 1.1 + F.sunC.xyz * .05, n * k); } } else { c = F.skyB.xyz * .5; }
  let sd0 = dot(d, F.sun.xyz); c += F.sunC.xyz * .02 * pow(sat(sd0), 60.); return c; }
`;

  function carGLSL() { // les zones et les joints de la carrosserie, écrits en dur
    const C = window.CAR, f = (v) => v.toFixed(5), seg = (P, close) => { let s = ''; for (let i = close ? 0 : 1, j = close ? P.length - 1 : 0; i < P.length; j = i++) s += close ? `  { let e = vec2f(${f(P[j][0] - P[i][0])}, ${f(P[j][1] - P[i][1])}); let w = p - vec2f(${f(P[i][0])}, ${f(P[i][1])}); let b = w - e * clamp(dot(w, e) / ${f((P[j][0] - P[i][0]) ** 2 + (P[j][1] - P[i][1]) ** 2)}, 0., 1.); d = min(d, dot(b, b)); let c = p.y >= ${f(P[i][1])}; let g = p.y < ${f(P[j][1])}; let k = e.x * w.y > e.y * w.x; if ((c && g && k) || (!c && !g && !k)) { s = -s; } }\n` : `  { let e = vec2f(${f(P[j][0] - P[i][0])}, ${f(P[j][1] - P[i][1])}); let w = p - vec2f(${f(P[i][0])}, ${f(P[i][1])}); let b = w - e * clamp(dot(w, e) / ${f((P[j][0] - P[i][0]) ** 2 + (P[j][1] - P[i][1]) ** 2)}, 0., 1.); d = min(d, dot(b, b)); }\n`; return s; };
    let o = ''; C.ZONES.forEach((z, i) => { o += `fn zone${i}(p: vec2f) -> f32 { var d = 1e9; var s = 1.;\n${seg(z.p, true)}  return s * sqrt(d); }\n`; }); C.JOINTS.forEach((z, i) => { o += `fn joint${i}(p: vec2f) -> f32 { var d = 1e9;\n${seg(z.p, false)}  return sqrt(d); }\n`; });
    const vw = { xz: 'vec2f(p.x, z)', xy: 'vec2f(p.x, p.y)', zy: 'vec2f(z, p.y)' };
    o += `fn carZone(p: vec3f) -> i32 { let z = abs(p.z);\n${C.ZONES.map((q, i) => `  if (p.x > ${f(q.a[0])} && p.x < ${f(q.a[1])} && zone${i}(${vw[q.v]}) < .0035) { return ${q.m}; }`).join('\n')}\n  return 0; }\n`;
    o += `fn carJoint(p: vec3f, n: vec3f) -> f32 { let z = abs(p.z); var d = 1e9;\n${C.JOINTS.map((q, i) => `  if (${q.v === 'xy' ? 'abs(n.z) > .45' : 'n.y > .5'}) { d = min(d, joint${i}(${vw[q.v]})); }`).join('\n')}\n  return d; }\n`; return o; }

  const MAT = `
fn mesh2(p: vec2f, s: f32) -> f32 { let q = vec2f(p.x / s, p.y / (s * .866)); let r = floor(q.y); let c = vec2f(fract(q.x + .5 * (r - 2. * floor(r * .5))) - .5, (fract(q.y) - .5) * .866); return ss(.36, .42, length(c * vec2f(1., 1.))); }
fn carSurf(m: u32, po: vec3f, no: vec3f, uv: vec2f, s: ptr<function, Surf>, bump: ptr<function, vec3f>) {
  let L = F.q[0].x; // finesse de la voiture : 0 lisse, 1 détails, 2 peinture profonde
  let z = abs(po.z);
  if (m == 2u) { var k = 0; if (L > .5) { k = carZone(po); }
    let ra = length(po.xy - vec2f(${1.36}, .345)); let rb = length(po.xy - vec2f(-1.34, .362)); if ((ra < .3905 && z > .55) || (rb < .4065 && z > .5)) { k = 3; }
    if (po.x < -.60 && po.x > -1.02 && abs(po.y - .478) < .125 && z > .66 && no.z < .5 && no.x > -.6 && (no.x > .3 || abs(no.y) > .4 || no.z < -.2)) { k = 3; }
    if (po.y < .16 && no.y < .3) { k = select(k, 4, k == 0); } if (no.y < -.75 && po.y < .4) { k = 3; } if (no.y < -.2 && po.y > .4 && po.x > -.85 && po.x < 1.05 && z < .8) { k = 3; }
    if (k == 0) { (*s).base = F.q[1].xyz; (*s).rough = .42; (*s).metal = 0.; (*s).spec = 1.; if (L > 1.5) { (*s).metal = .55; (*s).rough = .36; (*s).coat = 1.; (*s).coatR = .03; } else if (L > .5) { (*s).coat = .35; (*s).coatR = .34; }
      if (L > .5) { let j = carJoint(po, no); if (j < .0045) { let w = ss(.0045, .0015, j); (*s).base *= 1. - .97 * w; (*s).coat *= 1. - w; (*s).metal *= 1. - w; } } }
    else if (k == 1) { (*s).base = vec3f(.012); (*s).rough = .25; (*s).coat = .8; (*s).coatR = .04; } else if (k == 2) { let c = select(vec2f(po.z, po.y), vec2f(po.x, po.y), abs(no.z) > .8); let g = mesh2(c, .026); (*s).base = vec3f(.004 + .03 * g); (*s).rough = .4; (*s).spec = g; } else if (k == 3) { (*s).base = vec3f(.008); (*s).rough = .75; (*s).spec = .4; } else { (*s).base = vec3f(.014); (*s).rough = .4; (*s).coat = .7; (*s).coatR = .06; }
    return; }
  if (m == 3u) { // la bulle : pare-brise, vitres, toit noir, capot moteur
    let side = no.z * sign(po.z); let xx = po.x + .30 * z * z; var gl = false; if (no.x > .22 && po.x > -.1) { gl = xx > .16 && xx < 1.2; if (side > .62) { gl = false; } } if (side > .55 || (side > .4 && no.x < .22 && po.y < 1.05)) { let e = abs(side - .60); gl = po.x < .86 - .0 && po.x > -.72 && po.y > .80 && po.y < 1.075 && abs(po.x + .33) > .022; void_(e); }
    let rr = po.x < -.66; let mid = z < .345 - .06 * (-.66 - po.x); if (rr && !gl) { if (mid) { let sl = fract((po.x + .66) / -.155); (*s).base = vec3f(.008); (*s).rough = .5; (*s).spec = .6; if (sl > .45 && po.x > -1.62) { (*s).base = vec3f(.012); (*s).coat = .8; (*s).coatR = .05; (*bump) = vec3f(-.35 * ss(.45, 1., sl), 0., 0.); } } else { (*s).base = F.q[1].xyz; (*s).rough = .42; if (L > 1.5) { (*s).metal = .55; (*s).rough = .36; (*s).coat = 1.; (*s).coatR = .03; } else if (L > .5) { (*s).coat = .35; (*s).coatR = .34; } if (abs(z - (.345 - .06 * (-.66 - po.x))) < .004) { (*s).base *= .05; } } return; }
    if (gl && L > .5) { (*s).glass = 1.; (*s).tint = vec3f(.42, .45, .47); (*s).base = vec3f(.02); return; }
    (*s).base = vec3f(.010, .010, .012); (*s).rough = .12; if (L > .5) { (*s).coat = 1.; (*s).coatR = .025; } return; }
  if (m == 4u) { let q = floor(vec2f(po.x + po.y, po.z) / .006); let w = fract((q.x + q.y) * .25) < .5; (*s).base = select(vec3f(.010), vec3f(.024), w); (*s).rough = .38; (*s).coat = .9; (*s).coatR = .05; return; }
  if (m == 5u) { (*s).base = vec3f(.016); (*s).rough = .62; (*s).spec = .8; let r = length(po.xy); if (r > .335 && abs(no.z) < .35) { let a = atan2(po.y, po.x); let g = fract(a * 11.5 + abs(po.z) * 9.); let c = abs(po.z); if (g < .13 || abs(c - .035) < .005 || abs(c - .085) < .004) { (*s).base = vec3f(.003); (*s).spec = .1; } } else { let q = r - .30; if (abs(q) < .0014) { (*s).base = vec3f(.10); } } return; }
  if (m == 6u) { (*s).base = vec3f(.42, .43, .46); (*s).metal = 1.; (*s).rough = .26; (*s).coat = .5; (*s).coatR = .05; return; }
  if (m == 7u) { (*s).base = vec3f(.45, .44, .43); (*s).metal = 1.; (*s).rough = .34; let r = length(po.xy); let a = atan2(po.y, po.x); let q = vec2f(fract(a * 5.73 + floor((r - .08) / .026) * .5) - .5, fract((r - .08) / .026) - .5); if (r > .09 && length(q * vec2f(r / 5.73 / .026, 1.)) < .17) { (*s).base = vec3f(.02); } return; }
  if (m == 8u) { (*s).em = vec3f(1., .96, .90) * F.q[0].y; (*s).listed = true; (*s).base = vec3f(.5); return; }
  if (m == 9u) { (*s).em = vec3f(1., .022, .012) * F.q[0].z; (*s).listed = true; (*s).base = vec3f(.25, .01, .01); (*s).coat = 1.; (*s).coatR = .05; return; }
  if (m == 109u) { (*s).base = F.q[1].xyz; (*s).rough = .3; (*s).metal = .5; return; }
  if (m == 10u) { (*s).base = vec3f(.010); (*s).rough = .3; (*s).coat = 1.; (*s).coatR = .03; return; }
  (*s).base = vec3f(.006); (*s).rough = .8; (*s).spec = .3; }
fn void_(x: f32) {}
//CITY//
fn surf(h: Hit, o: vec3f, d: vec3f, tm: f32, P: vec3f) -> Surf {
  var s: Surf; s.rough = .6; s.spec = 1.; let A = AT[h.tri]; let m = bitcast<u32>(TR[h.tri * 3u].w); let w = 1. - h.u - h.v; let I = h.ins; let no = normalize(unoct(A.n0) * w + unoct(A.n1) * h.u + unoct(A.n2) * h.v); let uv = unpack2x16float(A.u0) * w + unpack2x16float(A.u1) * h.u + unpack2x16float(A.u2) * h.v;
  var oo: vec3f; var od: vec3f; toObj(I, tm, P, d, &oo, &od); let po = oo; var bump = vec3f(0.);
  if (m == 1u) { let x = A.x; let c = vec3f(f32(x & 255u), f32((x >> 8u) & 255u), f32((x >> 16u) & 255u)) / 255.; s.base = c; s.rough = f32((x >> 24u) & 15u) / 15.; let f = x >> 28u; s.metal = f32(f & 1u); s.em = c * f32(f >> 1u) * F.q[0].w; } else if (m < 20u || m == 109u) { carSurf(m, po, no, uv, &s, &bump); } else { citySurf(m, A.x, po, no, uv, P, d, h.t, &s, &bump); }
  let r0 = mix(IN[I].a0.xyz, IN[I].b0.xyz, tm); let r1 = mix(IN[I].a1.xyz, IN[I].b1.xyz, tm); let r2 = mix(IN[I].a2.xyz, IN[I].b2.xyz, tm); var nn = no + bump; let sp = IN[I].x.x; if (sp != 0.) { let a = IN[I].x.y + sp * tm; let c = cos(a); let q = sin(a); nn = vec3f(c * nn.x - q * nn.y, q * nn.x + c * nn.y, nn.z); }
  s.n = normalize(r0 * nn.x + r1 * nn.y + r2 * nn.z); let e1 = TR[h.tri * 3u + 1u].xyz; let e2 = TR[h.tri * 3u + 2u].xyz; var ng = cross(e1, e2); if (dot(ng, od) > 0.) { ng = -ng; } if (dot(s.n, d) > 0.) { let back = dot(no, ng) < 0.; if (back) { s.n = -s.n; } if (dot(s.n, d) > -.01) { s.n = normalize(s.n - d * (dot(s.n, d) + .02)); } } return s; }
`;

  const TRACE = `
fn pickL(r: f32) -> u32 { var a = 0u; var b = F.opt.y - 1u; while (a < b) { let m = (a + b) >> 1u; if (LI[m].e.w < r) { a = m + 1u; } else { b = m; } } return a; }
struct LS { l: vec3f, d: f32, e: vec3f };
fn lightAt(i: u32, p: vec3f, a: f32, b: f32) -> LS { let L = LI[i]; let q = L.p.xyz + L.u.xyz * a + L.v.xyz * b; let v = q - p; let d2 = dot(v, v); let d = sqrt(d2); let l = v / d; let nx = cross(L.u.xyz, L.v.xyz); let ar = length(nx); var c = -dot(nx / ar, l); if (L.v.w > 0.) { c = abs(c); } if (c <= 0.) { return LS(l, d, vec3f(0.)); }
  var e = L.e.xyz; if (L.p.w == 1.) { let t = textureSampleLevel(ATL, SM, vec2f(a * .5 + .5, .5 - b * .5), i32(L.u.w), 0.); e *= t.xyz; } else if (L.p.w == 2.) { let u = -dot(normalize(nx), l); e *= pow(sat(u), 60.) + .16 * pow(sat(u), 12.) + .004; } return LS(l, d, e * c * 4. * ar / (d2 + .01)); }
// une lampe choisie parmi plusieurs candidates, puis un seul rayon d'ombre
fn neeS(s: Surf, p: vec3f, v: vec3f, tm: f32) -> vec3f { if (F.opt.y == 0u) { return vec3f(0.); } var ws = 0.; var be = vec3f(0.); var bl = LS(vec3f(0., 1., 0.), 1., vec3f(0.)); var bp = 0.; let M = 6;
  for (var k = 0; k < M; k++) { let i = pickL(rnd()); let pr = LI[i].e.w - select(0., LI[max(i, 1u) - 1u].e.w, i > 0u); let l = lightAt(i, p, rnd() * 2. - 1., rnd() * 2. - 1.); let c = evalB(s, v, l.l, false) * l.e; let t = lum(c); if (t <= 0.) { continue; } let w = t / pr; ws += w; if (rnd() * ws < w) { be = c; bl = l; bp = t; } }
  if (bp <= 0. || hid(p, bl.l, bl.d - .02, tm)) { return vec3f(0.); } return be * (ws / f32(M) / bp) * smokeT(p, bl.l, bl.d); }
fn neeV(p: vec3f, tm: f32, d: vec3f, g: f32) -> vec3f { if (F.opt.y == 0u) { return vec3f(0.); } var ws = 0.; var be = vec3f(0.); var bl = LS(vec3f(0., 1., 0.), 1., vec3f(0.)); var bp = 0.; let M = 4;
  for (var k = 0; k < M; k++) { let i = pickL(rnd()); let pr = LI[i].e.w - select(0., LI[max(i, 1u) - 1u].e.w, i > 0u); let l = lightAt(i, p, rnd() * 2. - 1., rnd() * 2. - 1.); let ct = dot(d, l.l); let ph = (1. - g * g) / (4. * PI * pow(1. + g * g - 2. * g * ct, 1.5)); let c = l.e * ph * (l.d * l.d / (l.d * l.d + .25)); let t = lum(c); if (t <= 0.) { continue; } let w = t / pr; ws += w; if (rnd() * ws < w) { be = c; bl = l; bp = t; } }
  if (bp <= 0. || hid(p, bl.l, bl.d - .02, tm)) { return vec3f(0.); } return be * (ws / f32(M) / bp) * smokeT(p, bl.l, bl.d); }
fn sunDir() -> vec3f { let B = basis(F.sun.xyz); let r = sqrt(rnd()) * F.sun.w; let a = rnd() * 6.2832; return normalize(B * vec3f(cos(a) * r, sin(a) * r, 1.)); }

// ── fumée et embruns : une densité dans une grille ──
fn dens(p: vec3f) -> f32 { let u = (p - F.vlo.xyz) / (F.vhi.xyz - F.vlo.xyz); if (any(u < vec3f(0.)) || any(u > vec3f(1.))) { return 0.; } let e = min(min(u.x, 1. - u.x), min(u.z, 1. - u.z)); return textureSampleLevel(VOL, SC, u, 0.).x * F.vlo.w * ss(0., .06, e); }
fn volSpan(o: vec3f, d: vec3f, tmax: f32) -> vec2f { if (F.vlo.w <= 0.) { return vec2f(1., 0.); } let iv = 1. / select(d, vec3f(1e-9), abs(d) < vec3f(1e-9)); let a = (F.vlo.xyz - o) * iv; let b = (F.vhi.xyz - o) * iv; let n = min(a, b); let f = max(a, b); return vec2f(max(max(n.x, n.y), max(n.z, 0.)), min(min(f.x, f.y), min(f.z, tmax))); }
fn smokeT(o: vec3f, d: vec3f, tmax: f32) -> f32 { let s = volSpan(o, d, tmax); if (s.x >= s.y) { return 1.; } let st = (s.y - s.x) / 10.; var od = 0.; let j = rnd(); for (var i = 0; i < 10; i++) { od += dens(o + d * (s.x + (f32(i) + j) * st)); } return exp(-od * st); }

struct Res { c: vec3f, a: vec3f, n: vec3f, z: f32 };
fn trace(ro: vec3f, rd: vec3f, tm: f32) -> Res {
  var o = ro; var d = rd; var th = vec3f(1.); var L = vec3f(0.); var spec = true; var R = Res(vec3f(0.), vec3f(0.), vec3f(0.), 1e4); var got = false; var tmin = F.lens.z; let md = F.opt.z; var bn = 0; var seen = 0.;
  for (var it = 0; it < 12; it++) {
    let h = shoot(o, d, 2000., tm, tmin); tmin = 0.; let hitd = h.tri != 0xffffffffu; if (it == 0) { R.z = h.t; }
    if (md >= 2u && bn < 3) { // l'air : fumée, puis brume
      let sp = volSpan(o, d, h.t); if (sp.x < sp.y) { let N = select(20, 44, bn == 0); let st = (sp.y - sp.x) / f32(N); var T = 1.; var W = 0.; var tp = 0.; let j = rnd(); for (var i = 0; i < N; i++) { let t = sp.x + (f32(i) + j) * st; let k = dens(o + d * t); if (k <= 0.) { continue; } let a = 1. - exp(-k * st); let w = T * a; W += w; if (rnd() * W < w) { tp = t; } T *= 1. - a; if (T < .01) { break; } }
        if (W > 1e-4) { let p = o + d * tp; var li = F.fogA.xyz * (1. + F.q[4].w); li += neeV(p, tm, d, .35); if (F.sunC.w > 0.) { let l = sunDir(); if (!hid(p, l, 300., tm)) { let ct = dot(d, l); li += F.sunC.xyz * smokeT(p, l, 30.) * (.6 * .28 / pow(1.36 - 1.2 * ct, 1.5) + .05) * .6; } } let al = .92; L += min(th * W * al * li, vec3f(F.lens.w)); th *= T; if (!got && W > .5) { got = true; R.a = vec3f(.8); R.n = -d; } } }
      if (F.fog.x > 0.) { let tf = min(h.t, F.fog.w); let t = rnd() * tf; let p = o + d * t; let s = F.fog.x * exp(-max(p.y, 0.) * F.fog.y); let T = exp(-F.fog.x * .7 * t); if (bn == 0 || rnd() < .5) { let k = select(2., 1., bn == 0); var li = neeV(p, tm, d, F.fog.z); if (F.sunC.w > 1.) { let l = sunDir(); if (!hid(p, l, 300., tm)) { li += F.sunC.xyz * .05; } } L += min(th * s * T * tf * k * li, vec3f(F.lens.w * .5)); } let T1 = exp(-F.fog.x * .7 * h.t); L += th * F.fogA.xyz * (1. - T1); th *= T1; } }
    if (!hitd) { let c = sky(d); if (!got) { got = true; R.a = min(c, vec3f(1.)); R.n = vec3f(0.); } if (md == 1u && bn > 0) { L += th * c * .5; } else { L += th * c; } break; }
    let P = o + d * h.t; let s = surf(h, o, d, tm, P); let v = -d; let nv = max(dot(s.n, v), 1e-3); if (!got && s.glass < .5) { got = true; R.a = min(s.base + s.em, vec3f(1.)); R.n = s.n; }
    if (md == 0u) { L += th * (s.base * (.62 + .38 * dot(s.n, normalize(vec3f(-.35, .85, .4)))) + s.em); break; }
    if (spec || !s.listed) { L += min(th * s.em, vec3f(select(F.lens.w, 400., bn == 0))); }
    if (s.glass > .5) { if (!got) { got = true; R.a = vec3f(.5); R.n = s.n; } let f = min(1., sch1(.04, nv) * 1.9); if (rnd() < f) { d = reflect(d, s.n); o = P + s.n * 1e-3; spec = true; bn++; } else { th *= s.tint; o = P + d * 2e-3; } if (bn > 5) { break; } continue; }
    let po = P + s.n * 2e-3;
    if (F.sunC.w > 0.) { let l = sunDir(); let nl = dot(s.n, l); if (nl > 0. || any(s.thru > vec3f(0.))) { let f = evalB(s, v, l, md > 1u || true); if (lum(f) > 0. && !hid(P + s.n * 4e-3 * sign(nl), l, 400., tm)) { L += min(th * f * F.sunC.xyz * smokeT(P, l, 30.), vec3f(select(F.lens.w, 60., bn == 0))); } } }
    if (md == 1u) { L += th * s.base * F.fogA.xyz * (.6 + .4 * s.n.y); if (F.q[0].x < 1.5 || s.coat < .1) { break; } }
    if (F.opt.y > 0u && (s.rough > .32 || s.metal < 1.)) { let n = neeS(s, po, v, tm); L += min(th * n, vec3f(select(F.lens.w, 200., bn == 0))); }
    bn++; if (bn > i32(F.res.w)) { break; }
    let kc = min(.95, s.coat * sch1(.04, nv)); let f0 = mix(vec3f(.04 * s.spec), s.base, s.metal); let Fr = schl(f0, nv); let ps = lum(Fr); let pd = lum(s.base) * (1. - s.metal); let r = rnd();
    let q = kc + (1. - kc) * 0.; var pc = clamp(kc * 1.6, 0., .75); if (s.coat <= 0.) { pc = 0.; }
    let B = basis(s.n); let vl = v * B;
    if (r < pc) { let a = max(s.coatR * s.coatR, 1e-4); let hh = vndf(vl, a, rnd(), rnd()); let l = reflect(-vl, hh); if (l.z <= 0.) { break; } let f = min(.95, s.coat * sch1(.04, dot(vl, hh))); th *= f / pc; d = B * l; o = po; spec = true; void_(q); }
    else { th *= (1. - kc) / (1. - pc); if (md == 1u) { break; } let p1 = clamp(ps / (ps + pd + 1e-4), .1, 1.) * select(1., 0., s.spec <= .02 && s.metal < .5); if (rnd() < p1) { let a = max(s.rough * s.rough, 1e-4); let hh = vndf(vl, a, rnd(), rnd()); let l = reflect(-vl, hh); if (l.z <= 0.) { break; } let a2 = a * a; let g2 = 2. * l.z * (Gv(a2, vl.z, l.z) * 2. * vl.z); let g1 = 2. * vl.z / (vl.z + sqrt(a2 + (1. - a2) * vl.z * vl.z)); th *= schl(f0, dot(vl, hh)) * (g2 / max(g1, 1e-4)) / p1; d = B * l; o = po; spec = s.rough <= .32; }
      else { let a = 6.2832 * rnd(); let q2 = rnd(); let rr = sqrt(q2); let l = vec3f(cos(a) * rr, sin(a) * rr, sqrt(max(0., 1. - q2))); th *= s.base * (1. - s.metal) / (1. - p1); d = B * l; o = po; spec = false; } }
    if (bn > 1) { let k = min(.95, max(th.x, max(th.y, th.z)) * 1.5); if (rnd() > k) { break; } th /= k; } }
  R.c = L; return R; }

@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let px = g.xy + TL.o; let W = F.res.x; let H = F.res.y; if (px.x >= W || px.y >= H) { return; } let id = px.x + W * px.y; var C = vec3f(0.); var A = vec3f(0.); var N = vec3f(0.); var Z = 0.; let h0 = hu(id * 3u + 1u + F.opt.w * 0u); let r1 = f32(h0 & 65535u) / 65536.; let r2 = f32(h0 >> 16u) / 65536.;
  for (var k = TL.s0; k < TL.s0 + TL.ns; k++) { sd = hu(id ^ hu(k * 7919u + F.opt.w * 104729u)); let f = f32(k); let jx = fract(r1 + f * .7548776662); let jy = fract(r2 + f * .5698402910); let tm = fract(r1 * 7.13 + f * .6180339887); let e = vec2f(jx - .5, jy - .5) * 1.15; let ux = (f32(px.x) + .5 + e.x) / f32(W) * 2. - 1.; let uy = 1. - (f32(px.y) + .5 + e.y) / f32(H) * 2.;
    let cp = mix(F.cp0.xyz, F.cp1.xyz, tm); let R = mix(F.cr0.xyz, F.cr1.xyz, tm); let U = mix(F.cu0.xyz, F.cu1.xyz, tm); let D = mix(F.cf0.xyz, F.cf1.xyz, tm); var d = D + R * ux + U * uy; var o = cp;
    if (F.lens.x > 0.) { let a = 6.2832 * rnd(); let r = sqrt(rnd()) * F.lens.x; let fp = o + d * F.lens.y; o += (normalize(R) * cos(a) + normalize(U) * sin(a)) * r; d = fp - o; } d = normalize(d);
    let q = trace(o, d, tm); var c = q.c; if (any(c != c)) { c = vec3f(0.); } C += min(c, vec3f(500.)); A += q.a; N += q.n; Z += min(q.z, 1e4); }
  let i = id * 3u; OUT[i] += vec4f(C, Z); OUT[i + 1u] += vec4f(A, 0.); OUT[i + 2u] += vec4f(N, 0.); }
`;
  const RESOLVE = `struct Fr { a: vec4f }; @group(0) @binding(0) var<uniform> K: vec4f; @group(0) @binding(1) var<storage, read> I: array<vec4f>; @group(0) @binding(2) var<storage, read_write> O: array<vec2u>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) { let n = u32(K.x); let i = g.x + g.y * 4194240u; if (i >= n) { return; } let k = K.y; let c = I[i * 3u] * k; let a = I[i * 3u + 1u] * k; let m = I[i * 3u + 2u] * k; O[i] = vec2u(pack2x16float(c.xy), pack2x16float(vec2f(c.z, c.w))); O[i + n] = vec2u(pack2x16float(a.xy), pack2x16float(vec2f(a.z, 1.))); O[i + 2u * n] = vec2u(pack2x16float(m.xy), pack2x16float(vec2f(m.z, 1.))); }`;

  async function create(o = {}) {
    const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), L = ad.limits, dev = await ad.requestDevice({ requiredFeatures: ['float32-filterable', 'timestamp-query'].filter((f) => ad.features.has(f)), requiredLimits: { maxBufferSize: L.maxBufferSize, maxStorageBufferBindingSize: L.maxStorageBufferBindingSize, maxStorageBuffersPerShaderStage: Math.min(10, L.maxStorageBuffersPerShaderStage), maxComputeInvocationsPerWorkgroup: 256 } });
    dev.addEventListener('uncapturederror', (e) => window.onGPUError?.(e.error.message)); dev.lost.then((i) => window.onGPUError?.('carte perdue ' + i.message));
    const S = GPUShaderStage.COMPUTE, B = GPUBufferUsage, src = CORE + BSDF + SKY + carGLSL() + MAT.replace('//CITY//', window.CITY_WGSL ?? 'fn citySurf(m: u32, x: u32, po: vec3f, no: vec3f, uv: vec2f, P: vec3f, d: vec3f, t: f32, s: ptr<function, Surf>, bump: ptr<function, vec3f>) { (*s).base = vec3f(.18); (*s).rough = .5; }') + TRACE;
    const mod = dev.createShaderModule({ code: src }), info = await mod.getCompilationInfo(); for (const m of info.messages) if (m.type === 'error') { const l = src.split('\n')[m.lineNum - 1]; window.onGPUError?.(`l.${m.lineNum}:${m.linePos} ${m.message} · ${l.slice(Math.max(0, m.linePos - 60), m.linePos + 60)}`); }
    const st = (t = 'read-only-storage') => ({ buffer: { type: t } }), g0 = dev.createBindGroupLayout({ entries: [{ buffer: { type: 'uniform' } }, st(), st(), st(), st(), st(), st('storage'), { texture: { viewDimension: '2d-array' } }, { sampler: {} }, { texture: { viewDimension: '3d' } }, { sampler: {} }, st()].map((e, i) => ({ binding: i, visibility: S, ...e })) }), g1 = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: S, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: 16 } }] });
    const pipe = await dev.createComputePipelineAsync({ layout: dev.createPipelineLayout({ bindGroupLayouts: [g0, g1] }), compute: { module: mod, entryPoint: 'main' } }), rmod = dev.createShaderModule({ code: RESOLVE }), rpipe = await dev.createComputePipelineAsync({ layout: 'auto', compute: { module: rmod, entryPoint: 'main' } });
    const buf = (d, u = B.STORAGE) => { const b = dev.createBuffer({ size: Math.max(64, (d.byteLength + 3) & ~3), usage: u | B.COPY_DST }); dev.queue.writeBuffer(b, 0, d); return b; };
    const fr = dev.createBuffer({ size: 1024, usage: B.UNIFORM | B.COPY_DST }), inst = dev.createBuffer({ size: 144 * 64, usage: B.STORAGE | B.COPY_DST }), light = dev.createBuffer({ size: 64 * 2048, usage: B.STORAGE | B.COPY_DST }), tl = dev.createBuffer({ size: 256 * 4096, usage: B.UNIFORM | B.COPY_DST }), path = dev.createBuffer({ size: 38400, usage: B.STORAGE | B.COPY_DST }), rk = dev.createBuffer({ size: 16, usage: B.UNIFORM | B.COPY_DST });
    const sm = dev.createSampler({ magFilter: 'linear', minFilter: 'linear' }), noA = dev.createTexture({ size: [1, 1, 1], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING }), noV = dev.createTexture({ size: [1, 1, 1], dimension: '3d', format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING });
    const G = { dev, W: 0, H: 0, geo: null, atlas: noA, vol: noV, buf };
    G.setGeo = (p) => { if (G.geo) for (const b of G.geo.b) b.destroy(); G.geo = { b: [buf(p.nodes), buf(p.tris), buf(p.attrs)], roots: p.roots, boxes: p.boxes }; };
    G.size = (w, h) => { if (G.W === w && G.H === h) return; G.W = w; G.H = h; G.out?.destroy(); G.half?.destroy(); G.read?.destroy(); G.out = dev.createBuffer({ size: w * h * 48, usage: B.STORAGE | B.COPY_DST }); G.half = dev.createBuffer({ size: w * h * 24, usage: B.STORAGE | B.COPY_SRC }); G.read = dev.createBuffer({ size: w * h * 24, usage: B.MAP_READ | B.COPY_DST }); };
    // f : { cam0, cam1, insts, lights, spp, … } ; rend trois plans (couleur + distance, teinte, normale) en demi-précision
    G.render = async (f) => {
      const W = G.W, H = G.H, U = new Float32Array(256), Ui = new Uint32Array(U.buffer); let k = 0; const v4 = (a) => { U.set(a, k); k += 4; };
      for (const c of [f.cam0, f.cam1 ?? f.cam0]) { v4([...c.pos, 0]); v4([...c.r, 0]); v4([...c.u, 0]); v4([...c.f, 0]); } Ui.set([W, H, 0, f.bounces ?? 5], k); k += 4; Ui.set([f.insts.length, f.lights?.length ?? 0, f.mode ?? 2, f.seed ?? 0], k); k += 4;
      v4([f.aperture ?? 0, f.focus ?? 8, f.near ?? 0, f.clamp ?? 12]); v4([...(f.sun ?? [0, 1, 0]), f.sunSize ?? 0.01]); v4([...(f.sunC ?? [0, 0, 0]), f.sunOn ?? 0]); v4([...(f.skyA ?? [0, 0, 0]), 0]); v4([...(f.skyB ?? [0, 0, 0]), 0]); v4([...(f.skyC ?? [0, 0, 0]), 0]); v4(f.skyD ?? [0, 0.5, 0, 0]); v4(f.fog ?? [0, 0, 0, 0]); v4([...(f.fogA ?? [0, 0, 0]), 0]); v4(f.wet ?? [0, 0, 0, 0]); v4([...(f.vlo ?? [0, 0, 0]), f.volK ?? 0]); v4([...(f.vhi ?? [1, 1, 1]), 0]); for (let i = 0; i < 8; i++) v4(f.q?.[i] ?? [0, 0, 0, 0]); dev.queue.writeBuffer(fr, 0, U);
      const I = new Float32Array(36 * Math.max(1, f.insts.length)), Iu = new Uint32Array(I.buffer); f.insts.forEach((q, i) => { const o = i * 36, m0 = q.m0, m1 = q.m1 ?? q.m0; I.set(m0, o); I.set(m1, o + 12); I.set([...q.lo, 0, ...q.hi, 0, q.spin ?? 0, q.a0 ?? 0, q.near ?? 0, q.id ?? i], o + 24); Iu[o + 27] = G.geo.roots[q.mesh]; Iu[o + 31] = q.noShadow ? 1 : 0; }); dev.queue.writeBuffer(inst, 0, I);
      if (f.lights?.length) { const A = new Float32Array(16 * f.lights.length); let tot = 0; for (const l of f.lights) tot += l.w; let c = 0; f.lights.forEach((l, i) => { c += l.w / tot; A.set([...l.p, l.type ?? 0, ...l.u, l.layer ?? 0, ...l.v, l.two ? 1 : 0, ...l.e, i === f.lights.length - 1 ? 1 : c], i * 16); }); dev.queue.writeBuffer(light, 0, A); }
      if (f.path) dev.queue.writeBuffer(path, 0, f.path); const spp = f.spp ?? 16, per = f.per ?? Math.max(1, Math.min(spp, 4)), th = f.tile ?? 320, tiles = []; for (let s = 0; s < spp; s += per) for (let y = 0; y < H; y += th) tiles.push([0, y, s, Math.min(per, spp - s)]); const T = new Uint32Array(64 * tiles.length); tiles.forEach((t, i) => T.set(t, i * 64)); dev.queue.writeBuffer(tl, 0, T);
      const bg = dev.createBindGroup({ layout: g0, entries: [fr, ...G.geo.b, inst, light, G.out].map((b, i) => ({ binding: i, resource: { buffer: b } })).concat([{ binding: 7, resource: G.atlas.createView({ dimension: '2d-array' }) }, { binding: 8, resource: sm }, { binding: 9, resource: G.vol.createView() }, { binding: 10, resource: sm }, { binding: 11, resource: { buffer: path } }]) }), bt = dev.createBindGroup({ layout: g1, entries: [{ binding: 0, resource: { buffer: tl, size: 16 } }] });
      { const e = dev.createCommandEncoder(); e.clearBuffer(G.out); dev.queue.submit([e.finish()]); } let fly = 0;
      for (let i = 0; i < tiles.length; i++) { const e = dev.createCommandEncoder(), p = e.beginComputePass(); p.setPipeline(pipe); p.setBindGroup(0, bg); p.setBindGroup(1, bt, [i * 256]); p.dispatchWorkgroups(Math.ceil(W / 8), Math.ceil(Math.min(th, H - tiles[i][1]) / 8)); p.end(); dev.queue.submit([e.finish()]); if (++fly % 6 === 0) await dev.queue.onSubmittedWorkDone(); } // de petits morceaux : l'écran du PC reste fluide
      dev.queue.writeBuffer(rk, 0, new Float32Array([W * H, 1 / spp, 0, 0])); { const e = dev.createCommandEncoder(), p = e.beginComputePass(), n = W * H; p.setPipeline(rpipe); p.setBindGroup(0, dev.createBindGroup({ layout: rpipe.getBindGroupLayout(0), entries: [rk, G.out, G.half].map((b, i) => ({ binding: i, resource: { buffer: b } })) })); const wg = Math.ceil(n / 64); p.dispatchWorkgroups(Math.min(65535, wg), Math.ceil(wg / 65535)); p.end(); e.copyBufferToBuffer(G.half, 0, G.read, 0, n * 24); dev.queue.submit([e.finish()]); }
      await G.read.mapAsync(GPUMapMode.READ); const r = new Float16Array(G.read.getMappedRange().slice(0)); G.read.unmap(); return r; };
    return G;
  }
  // ── matrices : une position et une orientation → de la scène vers l'objet (3 lignes) ; mir : l'autre moitié ──
  // l'objet est posé par : rotation autour de z (tangage), puis x (roulis), puis y (cap), puis déplacement
  function pose(p, yaw = 0, pitch = 0, roll = 0, mir = false) { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll), Y = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], X = [[1, 0, 0], [0, cr, -sr], [0, sr, cr]], Z = [[cp, -sp, 0], [sp, cp, 0], [0, 0, 1]], mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])); const R = mm(Y, mm(X, Z)); if (mir) for (const r of R) r[2] = -r[2]; return { R, p }; }
  const mulP = (A, B) => { const R = A.R.map((r) => [0, 1, 2].map((j) => r[0] * B.R[0][j] + r[1] * B.R[1][j] + r[2] * B.R[2][j])), p = A.R.map((r, i) => r[0] * B.p[0] + r[1] * B.p[1] + r[2] * B.p[2] + A.p[i]); return { R, p }; };
  const apply = (A, v) => A.R.map((r, i) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2] + A.p[i]), inv = (A) => { const o = []; for (let j = 0; j < 3; j++) { const c = [A.R[0][j], A.R[1][j], A.R[2][j]]; o.push(...c, -(c[0] * A.p[0] + c[1] * A.p[1] + c[2] * A.p[2])); } return o; };
  function instance(geo, mesh, A, B, o = {}) { B ??= A; const b = geo.boxes[mesh], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const P of [A, B]) { if (o.spin) { const r = Math.max(Math.abs(b[0]), Math.abs(b[1]), Math.abs(b[3]), Math.abs(b[4])), c = [Math.hypot(r, r), 0]; for (const x of [-c[0], c[0]]) for (const y of [-c[0], c[0]]) for (const z of [b[2], b[5]]) apply(P, [x * 0.71, y * 0.71, z]).forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); } else for (let t = 0; t < 8; t++) apply(P, [b[t & 1 ? 3 : 0], b[t & 2 ? 4 : 1], b[t & 4 ? 5 : 2]]).forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); } return { mesh, m0: inv(A), m1: inv(B), lo: lo.map((v) => v - 0.02), hi: hi.map((v) => v + 0.02), ...o }; }
  function camera(pos, tgt, fov, W, H, up = [0, 1, 0]) { const { norm, sub, cross, mul } = window.GEO, f = norm(sub(tgt, pos)), r = norm(cross(f, up)), u = cross(r, f), t = Math.tan(fov / 2); return { pos, f, r: mul(r, t * W / H), u: mul(u, t), fov }; }
  window.TRACE = { create, pose, mulP, apply, inv, instance, camera };
})();
