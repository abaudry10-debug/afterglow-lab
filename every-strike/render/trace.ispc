// Le lanceur de rayons du clip « Every strike » (ISPC + Embree pour les intersections) : sol, herbe, arbre, eau, Pixel, montagnes, ciel et nuages.
// Compiler : voir build.sh. Tout ce qui varie d'une image à l'autre est dans Frame.
#include "embree4/rtcore.isph"


struct Mesh { int i0; int v0; int mat; int smooth; };
struct Inst { int mesh; float m[12]; float tint; float seed; }; // une ligne par géométrie du premier niveau
struct Frame {
  int W; int H; int spp; int ver; int seed;
  float cam[3]; float S[3]; float U[3]; float F[3]; float tx; float ty; float time;
  float sunD[3]; float sunC[3]; float ambU[3]; float ambD[3]; float sunR; int shadows; int ao;
  int nl; float LP[24]; float LC[24]; float LR;       // l'éclair : 8 lampes au plus (position, couleur)
  float z[3]; float m[3]; float h[3]; float hs[3]; float star; float glowAz; float glowW; // le ciel
  float fogK, fogC[3], flash[3];          // la brume et ce que l'éclair y ajoute
  float water, rain, wind, shockR, shockA, shockC[2], simT; // l'eau
  int SW, SH; float sext;                 // l'image des nuages (rgb déjà multiplié, transmittance)
  int BW; int BH; float bz;                   // l'image de l'éclair, pour les reflets
  float wet, snow, eye, dogM, gdry, moon[3], moonI, leafGlow, bez;
};
struct Clouds { // les nuages : forme et lumière
  int ns;
  float base, thick, amp, cover, dens, wall[2], R0, y0, rot, hole, far, extU[3], extD[3], glow[3], glowD[3], sunC[3], sunD[3], albedo, haze[3], hazeK, detail, mam;
  int nl; float LP[24]; float LC[24]; int superc;
};

static inline float sat(float x) { return clamp(x, 0.0f, 1.0f); }
static inline float smst(float a, float b, float x) { float t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }
static inline float lerpf(float a, float b, float t) { return a + (b - a) * t; }
static inline float<3> v3(float x, float y, float z) { float<3> r = {x, y, z}; return r; }
static inline float<3> u3(const uniform float a[]) { float<3> r = {a[0], a[1], a[2]}; return r; }
static inline float dot(float<3> a, float<3> b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline float<3> norm(float<3> a) { return a * rcp(sqrt(max(dot(a, a), 1e-12f))); }
static inline float<3> cross(float<3> a, float<3> b) { return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline float<3> mix3(float<3> a, float<3> b, float t) { return a + (b - a) * t; }
static inline unsigned int hash(unsigned int x) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
static inline float hf(int x, int y) { unsigned int n = (unsigned int)x * 374761393U ^ (unsigned int)y * 668265263U; n = (n ^ (n >> 13)) * 1274126177U; n ^= n >> 16; return (float)(n >> 8) * (1.0f / 16777216.0f); }
static inline float rnd(varying unsigned int &s) { s = s * 1664525U + 1013904223U; unsigned int x = s; x ^= x >> 15; x *= 0x2c1b3c6dU; x ^= x >> 12; return (float)(x >> 8) * (1.0f / 16777216.0f); }
// bruit de gradient 2D
static inline float gd(int i, int j, float a, float b) { float h = hf(i, j) * 6.2831853f; return cos(h) * a + sin(h) * b; }
static float gn(float x, float y) { float fi = floor(x); float fj = floor(y); int i = (int)fi; int j = (int)fj; float a = x - fi; float b = y - fj; float u = a * a * a * (a * (a * 6 - 15) + 10); float v = b * b * b * (b * (b * 6 - 15) + 10); return 1.4f * lerpf(lerpf(gd(i, j, a, b), gd(i + 1, j, a - 1, b), u), lerpf(gd(i, j + 1, a, b - 1), gd(i + 1, j + 1, a - 1, b - 1), u), v); }
static float fbm2(float x, float y, uniform int o) { float s = 0; float a = 0.5f; for (uniform int i = 0; i < o; i++) { s += a * gn(x, y); float X = 1.6f * x + 1.2f * y + 3.1f; y = -1.2f * x + 1.6f * y + 7.7f; x = X; a *= 0.5f; } return s; }
// bruit 3D pavable (128³, quatre canaux sur 8 bits)
static float<4> tex3(const uniform unsigned int T[], float x, float y, float z) {
  x *= 128; y *= 128; z *= 128; float fx = floor(x); float fy = floor(y); float fz = floor(z); int i = (int)fx & 127; int j = (int)fy & 127; int k = (int)fz & 127; int i1 = (i + 1) & 127; int j1 = (j + 1) & 127; int k1 = (k + 1) & 127; float a = x - fx; float b = y - fy; float c = z - fz; float<4> r = {0, 0, 0, 0};
  int J = j << 7; int J1 = j1 << 7; int K = k << 14; int K1 = k1 << 14; int A[8] = {i + J + K, i1 + J + K, i + J1 + K, i1 + J1 + K, i + J + K1, i1 + J + K1, i + J1 + K1, i1 + J1 + K1}; float w[8] = {(1 - a) * (1 - b) * (1 - c), a * (1 - b) * (1 - c), (1 - a) * b * (1 - c), a * b * (1 - c), (1 - a) * (1 - b) * c, a * (1 - b) * c, (1 - a) * b * c, a * b * c};
  #pragma unroll
  for (uniform int q = 0; q < 8; q++) {
    #pragma ignore warning(perf)
    unsigned int v = T[A[q]]; float g = w[q] * (1.0f / 255); r.x += g * (float)(int)(v & 255); r.y += g * (float)(int)((v >> 8) & 255); r.z += g * (float)(int)((v >> 16) & 255); r.w += g * (float)(int)(v >> 24); }
  return r;
}

// ───────────────────────── les nuages ─────────────────────────
// la densité en un point : une nappe d'orage au ventre bosselé, et pour la fin une supercellule qui tourne
static float cloud(const uniform Clouds &C, const uniform unsigned int T[], float<3> p, float lod) {
  float dx = p.x - C.wall[0]; float dz = p.z - C.wall[1]; float rc = sqrt(dx * dx + dz * dz); float R = sqrt(p.x * p.x + p.z * p.z);
  float<4> lo = tex3(T, p.x * 0.00061f + 0.13f, 0.37f, p.z * 0.00061f + 0.71f);
  float warp = lo.x - 0.5f;
  // le ventre de la nappe
  float B = C.base + C.amp * 2.6f * warp + C.hole * (1 - smst(260, 900, rc + 260 * warp));
  float<4> q = tex3(T, p.x * 0.0031f + 0.4f * warp, p.y * 0.0040f, p.z * 0.0031f);
  float h = (p.y - B) / C.thick; float edge = 1 - smst(C.far * 0.72f, C.far, R + 900 * warp);
  float d = 0;
  cif (h > -0.25f && h < 1.05f && edge > 0) {
    float mam = C.mam * (1 - abs(2 * q.y - 1));
    float body = smst(-0.06f, 0.16f, h + 0.16f * mam) * (1 - smst(0.72f, 1.0f, h));
    d = sat((q.x * 0.72f + q.y * 0.34f + body * 0.95f - (1.30f - C.cover)) * 1.9f) * body * edge;
    cif (d > 0.002f && lod < 1.5f) { float<4> e = tex3(T, p.x * 0.0127f + 0.3f, p.y * 0.0150f + warp, p.z * 0.0127f); float er = (e.y * 0.6f + e.z * 0.4f); d = sat(d - (1 - d) * er * C.detail); }
  }
  if (C.superc) { // la supercellule : des plateaux empilés en vis, un mur plus bas au centre
    float y = p.y - C.y0; cif (y > -70 && y < 330 && rc < 560) {
      float th = atan2(dz, dx) + C.rot * (1.0f + 0.9f * exp(-rc / 90)); float cs = cos(th); float sn = sin(th);
      float<4> a = tex3(T, cs * rc * 0.0026f + 0.21f, y * 0.0030f, sn * rc * 0.0026f + 0.57f);
      // le bruit étiré le long de la rotation : des stries lisses
      float<4> s = tex3(T, th * 0.3183f * 0.5f + 0.1f, y * 0.0125f + 0.05f * th, rc * 0.0032f);
      float<4> s2 = tex3(T, th * 0.3183f * 1.5f + 0.4f, y * 0.041f + 0.10f * th, rc * 0.0060f + 0.3f);
      float sp = y / 38.0f - th * 0.159155f + 0.5f * (a.x - 0.5f); float fr = sp - floor(sp); float lip = fr < 0.13f ? smst(0.0f, 0.13f, fr) : 1 - 0.95f * pow((fr - 0.13f) / 0.87f, 0.62f);
      float yy = max(y, 0.0f) / 100; float Rr = C.R0 * (0.90f + 0.50f * yy + 0.27f * yy * yy) + (34 + 20 * yy) * lip + 22 * (a.x - 0.5f) + 16 * (s.x - 0.5f) + 8 * (s2.y - 0.5f);
      float cone = smst(0, 1, (Rr - rc) / 9.0f) * smst(-9, 6, y - 16 * (a.y - 0.5f) + 9 * (s.y - 0.5f));
      float wr = C.R0 * 0.50f + 22 * (a.y - 0.5f) + y * 0.30f + 9 * (s2.x - 0.5f); float wall = smst(0, 1, (wr - rc) / 8.0f) * smst(-46, -34, y - 14 * (a.z - 0.5f) + 0.20f * dz - 10 * (s2.z - 0.5f)); // le mur, déchiqueté
      float g = max(cone, wall * (1 - smst(0, 14, y)));
      cif (g > 0.002f) { float<4> e = tex3(T, cs * rc * 0.0115f, y * 0.0150f, sn * rc * 0.0115f); float er = e.y * 0.50f + s.z * 0.25f + s2.z * 0.25f; g = sat(g - (1 - g) * er * 1.35f); if (lod < 1) { float<4> f = tex3(T, cs * rc * 0.034f, y * 0.046f + 0.3f, sn * rc * 0.034f); g = sat(g - (1 - g) * (f.z * 0.6f + f.y * 0.25f) * 0.95f); } d = max(d, g * 2.2f); }
    }
  }
  return d * C.dens;
}
// la grille de lumière : azimut, hauteur, distance (logarithmique) ; un canal par source
struct Grid { int A; int Y; int D; int N; float a0; float a1; float y0; float y1; float r0; float r1; };
static inline float<3> gridP(const uniform Grid &G, float ia, float iy, float id) { float a = lerpf(G.a0, G.a1, ia / (G.A - 1)); float r = G.r0 * pow(G.r1 / G.r0, id / (G.D - 1)); return v3(sin(a) * r, lerpf(G.y0, G.y1, iy / (G.Y - 1)), -cos(a) * r); }
export void light_row(const uniform Clouds &C, const uniform Grid &G, const uniform unsigned int T[], uniform int y, uniform int d, uniform float out[]) {
  foreach (a = 0 ... G.A) {
    float<3> p = gridP(G, a, y, d); uniform int k = 0; float o = (float)a * 0.37f; o = o - floor(o);
    // vers le ciel, vers le bas (la lueur de l'horizon), vers le soleil : épaisseur optique
    for (uniform int s = 0; s < 3; s++) { float<3> D = s == 0 ? v3(0, 1, 0) : s == 1 ? norm(v3(C.glowD[0], C.glowD[1], C.glowD[2])) : v3(C.sunD[0], C.sunD[1], C.sunD[2]); float t = 0; float od = 0; uniform float st = 7; for (uniform int i = 0; i < 12; i++) { od += cloud(C, T, p + D * (t + st * 0.5f), 2) * st; t += st; st *= 1.33f; } out[(a + G.A * (y + G.Y * d)) * G.N + k] = od; k++; }
    for (uniform int l = 0; l < C.nl; l++) { float<3> L = v3(C.LP[l * 3], C.LP[l * 3 + 1], C.LP[l * 3 + 2]) - p; float dist = sqrt(dot(L, L)); float<3> D = L / max(dist, 1e-3f); float od = 0; uniform const int NS = 18; float st = dist / NS; for (uniform int i = 0; i < NS; i++) od += cloud(C, T, p + D * (st * (i + 0.5f)), 2) * st; out[(a + G.A * (y + G.Y * d)) * G.N + k] = od; k++; }
  }
}
static inline float gfetch(const uniform float g[], int i) {
  #pragma ignore warning(perf)
  return g[i]; }
// une bande de l'image des nuages
export void sky_rows(const uniform Frame &F, const uniform Clouds &C, const uniform Grid &G, const uniform unsigned int T[], const uniform float g[], uniform int y0, uniform int y1, uniform float out[]) {
  foreach (y = y0 ... y1, x = 0 ... F.SW) { int idx = (x + F.SW * y) * 4; float<3> LS = v3(0, 0, 0); float TS = 0; uniform const float iv = 1.0f / C.ns;
   for (uniform int q = 0; q < C.ns; q++) { // plusieurs départs par pixel : les bords restent lisses
    float u = ((x + 0.5f + (q * 0.618f - floor(q * 0.618f) - 0.3f) * (C.ns > 1 ? 0.8f : 0)) / F.SW * 2 - 1) * F.tx * F.sext; float v = (1 - (y + 0.5f + ((q + 0.5f) * iv - 0.5f) * 0.8f) / F.SH * 2) * F.ty * F.sext; float<3> d = norm(u3(F.F) + u3(F.S) * u + u3(F.U) * v); float<3> o = u3(F.cam);
    float<3> L = v3(0, 0, 0); float Tr = 1;
    cif (d.y > 0.004f) {
      uniform float ymin = C.base - C.amp * 2.2f - 30; uniform float ymax = C.base + C.amp * 1.8f + C.thick + C.hole; if (C.superc) { ymin = C.y0 - 60; ymax = max(ymax, C.y0 + 330); }
      float t0 = max((ymin - o.y) / d.y, 20.0f); float t1 = min((ymax - o.y) / d.y, C.far * 1.25f); float ign = 52.9829189f * ((0.06711056f * x + 0.00583715f * y) - floor(0.06711056f * x + 0.00583715f * y)); ign += q * iv; ign -= floor(ign);
      float t = t0; float dt = max(2.6f, 0.0115f * t0); t += dt * ign; int miss = 0;
      float mu = d.x * C.sunD[0] + d.y * C.sunD[1] + d.z * C.sunD[2]; float ph = 0.45f + 1.1f * pow(sat(mu * 0.5f + 0.5f), 6);
      for (uniform int i = 0; i < 230; i++) { if (t > t1 || Tr < 0.012f) break;
        float<3> p = o + d * t; float R = sqrt(p.x * p.x + p.z * p.z); float lod = t * 0.0011f; float fine = max(2.2f, 0.0085f * t); bool big = miss > 3; dt = big ? fine * 2.6f : fine;
        float ds = cloud(C, T, p, lod);
        cif (ds > 1e-4f) { if (big) { t -= dt; miss = 0; continue; } miss = 0;
          float a = atan2(p.x, -p.z); float fa = clamp((a - G.a0) / (G.a1 - G.a0), 0.0f, 0.9999f) * (G.A - 1); float fy = clamp((p.y - G.y0) / (G.y1 - G.y0), 0.0f, 0.9999f) * (G.Y - 1); float fd = clamp(log(max(R, 1.0f) / G.r0) / log(G.r1 / G.r0), 0.0f, 0.9999f) * (G.D - 1);
          int ia = (int)fa; int iy = (int)fy; int id = (int)fd; float wa = fa - ia; float wy = fy - iy; float wd = fd - id; int b0 = (ia + G.A * (iy + G.Y * id)) * G.N; uniform int dy = G.A * G.N; uniform int dd = G.A * G.Y * G.N;
          float<3> S = v3(0, 0, 0);
          for (uniform int l = 0; l < 3 + C.nl; l++) { if (l >= 3 && C.LC[(l - 3) * 3 + 1] <= 0) continue; int b = b0 + l;
            float od = lerpf(lerpf(lerpf(gfetch(g, b), gfetch(g, b + G.N), wa), lerpf(gfetch(g, b + dy), gfetch(g, b + dy + G.N), wa), wy), lerpf(lerpf(gfetch(g, b + dd), gfetch(g, b + dd + G.N), wa), lerpf(gfetch(g, b + dd + dy), gfetch(g, b + dd + dy + G.N), wa), wy), wd);
            float ms = 0.62f * exp(-od) + 0.30f * exp(-od * 0.28f) + 0.12f * exp(-od * 0.07f);
            if (l == 0) S = S + u3(C.extU) * ms; else if (l == 1) S = S + u3(C.glow) * ms; else if (l == 2) S = S + u3(C.sunC) * (ms * ph); else { uniform int j = l - 3; float<3> q = v3(C.LP[j * 3], C.LP[j * 3 + 1], C.LP[j * 3 + 2]) - p; float r2 = dot(q, q); S = S + v3(C.LC[j * 3], C.LC[j * 3 + 1], C.LC[j * 3 + 2]) * (ms / (r2 + 260.0f)); } }
          S = (S + u3(C.extD)) * C.albedo; float e = exp(-ds * dt); float hz = 1 - exp(-t * C.hazeK); S = mix3(S, u3(C.haze), hz); L = L + S * (Tr * (1 - e)); Tr *= e; } else miss++;
        t += dt; }
    }
    LS = LS + L * iv; TS += Tr * iv; }
    float<3> L = LS; float Tr = TS;
    out[idx] = L.x; out[idx + 1] = L.y; out[idx + 2] = L.z; out[idx + 3] = Tr < 0.014f ? 0 : Tr;
  }
}

// ───────────────────────── la scène ─────────────────────────
struct Ctx { RTCScene top; const uniform Mesh *uniform mesh; const uniform Inst *uniform inst; const uniform float *uniform P; const uniform float *uniform N; const uniform float *uniform Col; const uniform int *uniform I; const uniform float *uniform sky; const uniform float *uniform bolt; const uniform unsigned int *uniform T; };
#define G1(a, i) gat(a, i)
static inline float gat(const uniform float *uniform a, int i) {
  #pragma ignore warning(perf)
  return a[i]; }
static inline int gati(const uniform int *uniform a, int i) {
  #pragma ignore warning(perf)
  return a[i]; }
static bool occl(const uniform Ctx &C, float<3> o, float<3> d, float tf) { RTCRay r; r.org_x = o.x; r.org_y = o.y; r.org_z = o.z; r.dir_x = d.x; r.dir_y = d.y; r.dir_z = d.z; r.tnear = 0.002f; r.tfar = tf; r.time = 0; r.mask = -1; r.flags = 0; uniform RTCOccludedArguments a; rtcInitOccludedArguments(&a); a.flags = RTC_RAY_QUERY_FLAG_INCOHERENT; rtcOccludedV(C.top, &r, &a); return r.tfar < 0; }

// le ciel sans nuages : dégradé, lueur de l'horizon, étoiles, lune
static float<3> skyc(const uniform Frame &F, float<3> d, uniform bool prim) {
  float y = max(d.y, 0.0f); float<3> c = mix3(u3(F.h), mix3(u3(F.m), u3(F.z), smst(0.12f, 0.75f, y)), smst(-0.02f, 0.24f, y)); float az = atan2(d.x, -d.z) - F.glowAz; float g = exp(-az * az / (F.glowW * F.glowW)) * exp(-y * 9.0f); c = c + u3(F.hs) * g;
  if (F.star > 0) cif (prim && d.y > 0.03f) { float a = atan2(d.x, -d.z) * 190; float b = asin(d.y) * 190; int i = (int)floor(a); int j = (int)floor(b); float h = hf(i, j); cif (h > 0.985f) { float dx = a - i - 0.2f - 0.6f * hf(i + 7, j); float dy = b - j - 0.2f - 0.6f * hf(i, j + 9); c = c + v3(0.8f, 0.9f, 1.1f) * (F.star * (h - 0.985f) * 60 * exp(-(dx * dx + dy * dy) * 70)); } }
  if (F.moonI > 0) { float m = dot(d, u3(F.moon)); c = c + v3(1.0f, 0.96f, 0.86f) * (F.moonI * (8 * smst(0.99972f, 0.99980f, m) + 0.35f * exp((m - 1) * 900) + 0.10f * exp((m - 1) * 60))); }
  return c;
}
static float<4> img(const uniform float *uniform a, uniform int W, uniform int H, float x, float y) { x = clamp(x - 0.5f, 0.0f, W - 1.001f); y = clamp(y - 0.5f, 0.0f, H - 1.001f); int i = (int)x; int j = (int)y; float u = x - i; float v = y - j; int k = (i + W * j) * 4; float<4> r; float w0 = (1 - u) * (1 - v); float w1 = u * (1 - v); float w2 = (1 - u) * v; float w3 = u * v; uniform int s = W * 4;
  r.x = G1(a, k) * w0 + G1(a, k + 4) * w1 + G1(a, k + s) * w2 + G1(a, k + s + 4) * w3; r.y = G1(a, k + 1) * w0 + G1(a, k + 5) * w1 + G1(a, k + s + 1) * w2 + G1(a, k + s + 5) * w3; r.z = G1(a, k + 2) * w0 + G1(a, k + 6) * w1 + G1(a, k + s + 2) * w2 + G1(a, k + s + 6) * w3; r.w = G1(a, k + 3) * w0 + G1(a, k + 7) * w1 + G1(a, k + s + 3) * w2 + G1(a, k + s + 7) * w3; return r; }
static inline bool proj(const uniform Frame &F, float<3> d, varying float &x, varying float &y, uniform float ext) { float z = dot(d, u3(F.F)); x = 0.5f + 0.5f * dot(d, u3(F.S)) / (z * F.tx * ext); y = 0.5f - 0.5f * dot(d, u3(F.U)) / (z * F.ty * ext); return z > 0.05f; }
static float<3> withClouds(const uniform Frame &F, const uniform Ctx &C, float<3> d, float<3> bg) { if (F.SW <= 0) return bg; float x; float y; bool ok = proj(F, d, x, y, F.sext); cif (ok) { float<4> c = img(C.sky, F.SW, F.SH, clamp(x, 0.0f, 1.0f) * F.SW, clamp(y, 0.0f, 1.0f) * F.SH); bg = bg * c.w + v3(c.x, c.y, c.z); } return bg; }

// la surface de l'eau : le vent, les ronds de la pluie, l'onde du tonnerre
static float<3> waterN(const uniform Frame &F, float<3> p, float dist) {
  float nx = 0; float nz = 0; float k = 1 / (1 + dist * 0.035f); uniform float t = F.simT; uniform float w = F.wind;
  { float a = gn(p.x * 0.9f + t * 0.7f, p.z * 0.9f); float b = gn(p.x * 0.9f + 31.7f, p.z * 0.9f - t * 0.6f); nx += 0.020f * w * a; nz += 0.020f * w * b; }
  { float a = gn(p.x * 3.1f - t * 1.3f, p.z * 3.1f + 9); float b = gn(p.x * 3.1f + 5, p.z * 3.1f + t * 1.1f); nx += 0.022f * w * k * a; nz += 0.022f * w * k * b; }
  if (F.rain > 0) cif (dist < 26) { for (uniform int l = 0; l < 3; l++) { uniform float s = 1.35f - 0.35f * l; uniform float per = 0.75f + 0.12f * l; float X = p.x * s + l * 7.3f; float Z = p.z * s + l * 3.1f; int i = (int)floor(X); int j = (int)floor(Z); float h = hf(i + l * 57, j); float tt = t / per + h; float ft = floor(tt); int c = (int)ft; float u = tt - ft; if (hf(i + c * 13, j + l * 91) < F.rain) { float cx = 0.3f + 0.4f * hf(i + c * 17, j + 3); float cz = 0.3f + 0.4f * hf(i + 5, j + c * 29); float ex = X - i - cx; float ez = Z - j - cz; float r = sqrt(ex * ex + ez * ez) + 1e-4f; float fr = u * 0.42f; float x = (r - fr) * 26; float amp = 0.34f * (1 - u) * (1 - u) * exp(-x * x * 0.35f) * sin(x * 2.2f) * smst(0.5f, 0.38f, r) * (1 - smst(12, 26, dist)); nx += amp * ex / r; nz += amp * ez / r; } } }
  if (F.shockA > 0) { float ex = p.x - F.shockC[0]; float ez = p.z - F.shockC[1]; float r = sqrt(ex * ex + ez * ez); float x = (r - F.shockR) * 1.5f; float amp = F.shockA * exp(-x * x * 0.10f) * cos(x * 2.0f); nx += amp * ex / r; nz += amp * ez / r; }
  return norm(v3(nx, 1, nz));
}
static float<3> lights(const uniform Frame &F, const uniform Ctx &C, float<3> p, float<3> n, float trans, uniform int s, float off, bool shadow) { // l'éclair : une lampe par échantillon, à tour de rôle
  float<3> r = v3(0, 0, 0); if (F.nl <= 0) return r; uniform int l = s % F.nl; float<3> q = v3(F.LP[l * 3], F.LP[l * 3 + 1], F.LP[l * 3 + 2]) - p; float d2 = dot(q, q); float d = sqrt(d2); q = q / d; float c = dot(n, q); float w = max(c, 0.0f) + trans * max(-c, 0.0f);
  cif (w > 0) { float vis = 1; cif (shadow && F.shadows) { if (occl(C, p + n * (c > 0 ? off : -off), q, d * 0.985f)) vis = 0; } r = v3(F.LC[l * 3], F.LC[l * 3 + 1], F.LC[l * 3 + 2]) * (w * vis * F.nl / (d2 + F.LR)); } return r;
}

static float<3> shade(const uniform Frame &F, const uniform Ctx &C, float<3> org, float<3> d, RTCRayHit &h, uniform int s, varying unsigned int &rs, float tw, uniform bool prim) {
  int e = h.hit.instID[0] != RTC_INVALID_GEOMETRY_ID ? (int)h.hit.instID[0] : (int)h.hit.geomID;
  #pragma ignore warning(perf)
  Inst I = C.inst[e];
  #pragma ignore warning(perf)
  Mesh M = C.mesh[I.mesh];
  int k = M.i0 + 3 * (int)h.hit.primID; int a = M.v0 + gati(C.I, k); int b = M.v0 + gati(C.I, k + 1); int c = M.v0 + gati(C.I, k + 2); float u = h.hit.u; float v = h.hit.v; float w = 1 - u - v;
  float<3> p = org + d * h.ray.tfar; float<3> ng = v3(h.hit.Ng_x, h.hit.Ng_y, h.hit.Ng_z); float<3> no = M.smooth ? v3(G1(C.N, a * 3) * w + G1(C.N, b * 3) * u + G1(C.N, c * 3) * v, G1(C.N, a * 3 + 1) * w + G1(C.N, b * 3 + 1) * u + G1(C.N, c * 3 + 1) * v, G1(C.N, a * 3 + 2) * w + G1(C.N, b * 3 + 2) * u + G1(C.N, c * 3 + 2) * v) : ng;
  float<4> col = {G1(C.Col, a * 4) * w + G1(C.Col, b * 4) * u + G1(C.Col, c * 4) * v, G1(C.Col, a * 4 + 1) * w + G1(C.Col, b * 4 + 1) * u + G1(C.Col, c * 4 + 1) * v, G1(C.Col, a * 4 + 2) * w + G1(C.Col, b * 4 + 2) * u + G1(C.Col, c * 4 + 2) * v, G1(C.Col, a * 4 + 3) * w + G1(C.Col, b * 4 + 3) * u + G1(C.Col, c * 4 + 3) * v};
  // les instances ne sont que tournées et agrandies d'un même facteur : la normale suit la même matrice
  float<3> n = norm(v3(I.m[0] * no.x + I.m[3] * no.y + I.m[6] * no.z, I.m[1] * no.x + I.m[4] * no.y + I.m[7] * no.z, I.m[2] * no.x + I.m[5] * no.y + I.m[8] * no.z)); if (dot(n, d) > 0 && M.mat != 1) n = n * -1.0f;
  float<3> al = v3(col.x, col.y, col.z); int m = M.mat; float dist = h.ray.tfar + tw; float trans = 0; float spec = 0; float gloss = 40; float ao = 1; float off = 0.004f + dist * 0.0006f; float<3> emi = v3(0, 0, 0);
  if (m == 9) return al * v3(1.0f, 0.72f, 0.045f); // l'éclair en volume des premières versions 3D
  if (m == 8) return al * F.eye;
  if (F.ver < 7 && m == 0 || F.ver < 7 && m == 5) { float f = 0.80f + 0.13f * n.y + 0.07f * n.x; return al * f; } // 6 : pas de lumière, à peine un relief
  if (m == 1) { // le sol et les montagnes
    float R = sqrt(p.x * p.x + p.z * p.z); float far = smst(600, 1500, R); float g1 = fbm2(p.x * 0.45f, p.z * 0.45f, 4); float g2 = fbm2(p.x * 3.7f + 9, p.z * 3.7f, 3); float g3 = gn(p.x * 23, p.z * 23);
    float<3> gr = mix3(v3(0.105f, 0.120f, 0.030f), v3(0.20f, 0.155f, 0.050f), sat(0.5f + g1 * 1.4f + F.gdry * 0.35f)); float<3> dirt = v3(0.085f, 0.058f, 0.036f); float dm = smst(0.10f, 0.42f, g1 * 0.6f + g2 * 0.7f); al = mix3(gr, dirt, dm * 0.75f) * (1 + 0.55f * g2 + 0.30f * g3);
    cif (far < 1) { float e2 = 0.02f; float b0 = gn(p.x * 9, p.z * 9); float bx = gn((p.x + e2) * 9, p.z * 9); float bz = gn(p.x * 9, (p.z + e2) * 9); n = norm(n + v3(b0 - bx, 0, b0 - bz) * (0.9f / (1 + dist * 0.05f))); }
    cif (far > 0) { float y = p.y; float rk = fbm2(p.x * 0.011f, p.z * 0.011f + y * 0.02f, 5); float rf = fbm2(p.x * 0.055f + y * 0.03f, p.z * 0.055f - y * 0.05f, 4); float st = gn((p.x + p.z) * 0.002f, y * 0.075f + 2.2f * rk); float steep = 1 - n.y;
      float<3> rock = mix3(v3(0.075f, 0.070f, 0.074f), v3(0.175f, 0.150f, 0.130f), sat(0.5f + 0.9f * rk + 0.55f * st)) * (1 + 0.9f * rf); float<3> low = mix3(v3(0.036f, 0.050f, 0.022f), v3(0.085f, 0.075f, 0.030f), sat(0.5f + 1.4f * rk)) * (1 + 0.8f * rf); float<3> mt = mix3(low, rock, smst(60, 260, y + 130 * rk + 420 * (steep - 0.22f)));
      float sn = smst(260, 440, y + 170 * rk + 50 * rf) * smst(0.46f, 0.30f, steep + 0.14f * rf + 0.05f * st); mt = mix3(mt, v3(0.74f, 0.80f, 0.90f), sn * F.snow); al = mix3(al, mt, far); n = norm(n + v3(rf, 0, st * 0.4f + rk) * (0.30f * far * (1 - 0.8f * sn))); }
    float wt = F.wet * (1 - far); al = al * (1 - 0.45f * wt); spec = 0.025f * wt; gloss = 12; if (F.water > -5) { float sh = smst(F.water + 0.10f, F.water, p.y); al = al * (1 - 0.45f * sh); spec += 0.03f * sh; }
  } else if (m == 2) { // l'herbe
    float t = col.w; float<3> gA = v3(0.050f, 0.085f, 0.014f); float<3> gB = v3(0.30f, 0.27f, 0.070f); float<3> gC = v3(0.42f, 0.27f, 0.085f); float q = sat(I.tint * 0.7f + F.gdry * 0.3f + (col.x - 0.5f) * 0.9f); al = mix3(gA, mix3(gB, gC, q), t * (0.45f + 0.55f * q)) * (0.55f + 0.75f * t); ao = 0.22f + 0.78f * t; trans = 0.75f; spec = 0.035f + 0.035f * F.wet; gloss = 14; off = 0.012f; n = norm(n + v3(0, 0.55f, 0));
  } else if (m == 3) { // l'écorce
    float an = atan2(n.x, n.z); float rg = fbm2(an * 3.2f + p.y * 0.3f, p.y * 1.5f + 3, 4); float cr = abs(gn(an * 6 + 0.8f * gn(p.y * 2, 1), p.y * 1.2f)); al = v3(0.115f, 0.082f, 0.058f) * (0.65f + 1.3f * smst(0.02f, 0.30f, cr) + 0.7f * rg) * (1 - 0.45f * F.wet); n = norm(n + v3(rg, 0.3f * cr, -rg) * 0.55f); spec = 0.02f + 0.12f * F.wet; gloss = 26; ao = col.w;
  } else if (m == 4) { // les feuilles
    float q = I.tint, q2 = col.x; float<3> A = v3(0.62f, 0.155f, 0.016f); float<3> B = v3(0.78f, 0.33f, 0.028f); float<3> D = v3(0.40f, 0.055f, 0.014f); al = mix3(mix3(D, A, smst(0.0f, 0.45f, q)), B, smst(0.45f, 1.0f, q)) * (0.62f + 0.62f * q2); trans = 0.9f; spec = 0.04f + 0.10f * F.wet; gloss = 26; ao = 0.35f + 0.65f * I.seed; off = 0.02f; emi = al * F.leafGlow * smst(0.35f, 1.0f, I.seed * 0.5f + 0.5f * q2);
  } else if (m == 5) { spec = F.ver < 9 ? 0 : F.dogM; gloss = 60; off = 0.006f; }
  else if (m == 0) { al = al * 1.0f; }
  // la lumière du ciel : une sonde par échantillon (plus pour Pixel)
  float<3> L; float occ = 1;
  if (F.ao > 0 && F.ver >= 7) { float o2 = 0; uniform int na = prim ? F.ao : 1; int nn = m == 5 && prim ? na * 3 : (dist < 60 && m != 2 ? na : 0); for (int i = 0; i < nn; i++) { float r1 = rnd(rs); float r2 = rnd(rs) * 2 * PI; float r = sqrt(r1); float<3> t1 = norm(cross(abs(n.y) < 0.9f ? v3(0, 1, 0) : v3(1, 0, 0), n)); float<3> t2 = cross(n, t1); float<3> q = norm(t1 * (r * cos(r2)) + t2 * (r * sin(r2)) + n * sqrt(max(0.0f, 1 - r1))); if (!occl(C, p + n * off, q, m == 4 || m == 3 ? 1.6f : 5.0f)) o2 += 1; } if (nn > 0) occ = 0.12f + 0.88f * o2 / nn; }
  float<3> amb = mix3(u3(F.ambD), u3(F.ambU), 0.5f + 0.5f * n.y); if (trans > 0) amb = mix3(amb, mix3(u3(F.ambD), u3(F.ambU), 0.5f - 0.5f * n.y), 0.30f); L = amb * (ao * occ);
  // le soleil
  float<3> sd = u3(F.sunD); cif (F.sunC[0] + F.sunC[2] > 0.001f) { float cs = dot(n, sd); float ws = max(cs, 0.0f) + trans * 0.8f * max(-cs, 0.0f); cif (ws > 0) { float vis = 1; if (F.shadows) { float a1 = rnd(rs) * 2 * PI; float a2 = sqrt(rnd(rs)) * F.sunR; float<3> q = norm(sd + v3(cos(a1), 0, sin(a1)) * a2); if (occl(C, p + n * (cs > 0 ? off : -off), q, 4000)) vis = 0; } float<3> hv = norm(sd - d); L = L + u3(F.sunC) * (ws * vis * (ao * 0.4f + 0.6f)); emi = emi + u3(F.sunC) * (vis * spec * pow(sat(dot(n, hv)), gloss) * gloss * 0.06f); } }
  // l'éclair
  { float<3> q = lights(F, C, p, n, trans, s, off, dist < 700); L = L + q * (ao * 0.5f + 0.5f); if (F.nl > 0 && spec > 0) { uniform int l = s % F.nl; float<3> qd = norm(v3(F.LP[l * 3], F.LP[l * 3 + 1], F.LP[l * 3 + 2]) - p); float<3> hv = norm(qd - d); emi = emi + q * (spec * pow(sat(dot(n, hv)), gloss) * gloss * 0.30f); } }
  float<3> r = al * L + emi;
  // un reflet du ciel sur le mouillé et sur Pixel
  if (spec > 0.03f && F.ver >= 9) { float f = spec * 0.5f + 0.5f * spec * pow(1 - sat(-dot(n, d)), 4); r = r + mix3(u3(F.h), u3(F.ambU), 0.5f) * (f * 1.5f * occ); }
  return r;
}
static float<3> fog(const uniform Frame &F, float<3> c, float<3> d, float dist, float y) { float k = 1 - exp(-F.fogK * dist * (0.35f + 0.65f * exp(-max(y, 0.0f) * 0.02f))); float az = atan2(d.x, -d.z) - F.glowAz; float g = exp(-az * az / (F.glowW * F.glowW)); return mix3(c, u3(F.fogC) + u3(F.hs) * (0.30f * g) + u3(F.flash), k); }

export void trace_tile(const uniform Frame &F, const uniform Ctx &C, uniform int x0, uniform int y0, uniform int x1, uniform int y1, uniform float out[], uniform float cov[]) {
  foreach_tiled (y = y0 ... y1, x = x0 ... x1) {
    float<3> acc = v3(0, 0, 0); float cv = 0; float zmin = 1e9f; unsigned int rs = hash((unsigned int)(x + y * F.W) * 9781U + (unsigned int)F.seed * 6271U); float jx = rnd(rs); float jy = rnd(rs);
    for (uniform int s = 0; s < F.spp; s++) {
      float sx = jx + s * 0.7548777f; float sy = jy + s * 0.5698403f; sx -= floor(sx); sy -= floor(sy); float u = ((x + sx) / F.W * 2 - 1) * F.tx; float v = (1 - (y + sy) / F.H * 2) * F.ty; float<3> d = norm(u3(F.F) + u3(F.S) * u + u3(F.U) * v); float<3> o = u3(F.cam); float<3> thr = v3(1, 1, 1); float<3> L = v3(0, 0, 0); float tw = 0;
      for (uniform int b = 0; b < 2; b++) {
        RTCRayHit h; h.ray.org_x = o.x; h.ray.org_y = o.y; h.ray.org_z = o.z; h.ray.dir_x = d.x; h.ray.dir_y = d.y; h.ray.dir_z = d.z; h.ray.tnear = 0.01f; h.ray.tfar = 1e6f; h.ray.time = 0; h.ray.mask = -1; h.ray.flags = 0; h.hit.geomID = RTC_INVALID_GEOMETRY_ID; h.hit.instID[0] = RTC_INVALID_GEOMETRY_ID;
        uniform RTCIntersectArguments a; rtcInitIntersectArguments(&a); a.flags = b == 0 ? RTC_RAY_QUERY_FLAG_COHERENT : RTC_RAY_QUERY_FLAG_INCOHERENT; rtcIntersectV(C.top, &h, &a);
        bool hit = h.hit.geomID != RTC_INVALID_GEOMETRY_ID; float t = hit ? h.ray.tfar : 1e6f; float tW = d.y < -1e-4f && F.water > -5 ? (F.water - o.y) / d.y : 1e7f; bool wat = b == 0 && tW > 0 && tW < t && tW < 5000;
        if (b == 0) { float z = min(t, tW) * dot(d, u3(F.F)); if (!hit && !wat || z > F.bz) cv += 1; zmin = min(zmin, z); }
        cif (wat) { float<3> p = o + d * tW; float<3> n = waterN(F, p, tW); float cs = sat(-dot(n, d)); float fr = 0.02f + 0.98f * pow(1 - cs, 5); fr = min(1.0f, fr * 1.0f + 0.02f); float<3> body = v3(0.020f, 0.021f, 0.017f) * 1.0f; body = body * (u3(F.ambU) * 1.2f) + lights(F, C, p, v3(0, 1, 0), 0, s, 0.02f, true) * v3(0.030f, 0.030f, 0.026f);
          float fgk = 1 - exp(-F.fogK * tW * 0.8f); float az = atan2(d.x, -d.z) - F.glowAz; L = L + thr * (body * (1 - fr)) * (1 - fgk) + thr * (u3(F.fogC) + u3(F.hs) * (0.30f * exp(-az * az / (F.glowW * F.glowW))) + u3(F.flash)) * fgk; thr = thr * (fr * (1 - fgk)); d = d - n * (2 * dot(n, d)); if (d.y < 0.002f) d.y = 0.002f; d = norm(d); o = p; tw += tW; }
        else { float<3> c; cif (hit) { c = shade(F, C, o, d, h, s, rs, tw, b == 0); float dist = h.ray.tfar; c = fog(F, c, d, dist, o.y + d.y * dist * 0.5f); if (F.SW > 0) cif (dist > 1200) c = withClouds(F, C, d, c); }
          else { c = skyc(F, d, b == 0); c = withClouds(F, C, d, c); }
          if (b == 1 && F.BW > 0) cif (!hit || h.ray.tfar * dot(d, u3(F.F)) + tw > F.bz) { float<3> r0 = o - u3(F.cam); float ta = (F.bz - dot(r0, u3(F.F))) / max(dot(d, u3(F.F)), 0.02f); float<3> P = r0 + d * ta; float X; float Y; if (ta > 0 && proj(F, P, X, Y, 1.0f)) cif (X > 0 && X < 1 && Y > 0 && Y < 1) { float<4> q = img(C.bolt, F.BW, F.BH, X * F.BW, Y * F.BH); c = c + v3(q.x, q.y, q.z); } }
          L = L + thr * c; break; }
      }
      acc = acc + v3(min(L.x, 60.0f), min(L.y, 60.0f), min(L.z, 60.0f));
    }
    int k = (x + y * F.W); uniform float is = 1.0f / F.spp;
    #pragma ignore warning(perf)
    out[k * 4] = acc.x * is;
    #pragma ignore warning(perf)
    out[k * 4 + 1] = acc.y * is;
    #pragma ignore warning(perf)
    out[k * 4 + 2] = acc.z * is;
    #pragma ignore warning(perf)
    out[k * 4 + 3] = zmin;
    #pragma ignore warning(perf)
    cov[k] = cv * is;
  }
}
