// Le simulateur d'explosion du clip « Every bomb » : un fluide 3D écrit de zéro (C++, aucune bibliothèque).
//   air incompressible sur une grille décalée, advection MacCormack, pression par multigrille ;
//   carburant qui brûle, chaleur, dilatation, poussée d'Archimède, refroidissement par rayonnement, suie, neige soulevée.
//   Seule la boîte autour du nuage est calculée ; elle grandit avec lui.
// Compiler : g++ -O3 -march=native -ffast-math -fopenmp sim.cpp -o sim
// Lancer   : ./sim <preset> <dossier de sortie> [échelle de grille=1]
#include <immintrin.h>
#include <omp.h>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cstdint>
#include <vector>
#include <algorithm>
#include <string>
#include <chrono>
using namespace std;
typedef float F;
static double now() { return chrono::duration<double>(chrono::steady_clock::now().time_since_epoch()).count(); }

int nx, ny, nz; size_t N; long sy; // x le plus rapide, puis z, puis y (la hauteur) ; sy = pas d'un étage
float h;                           // taille d'une case, en mètres
static inline size_t ID(int i, int j, int k) { return (size_t)i + (size_t)nx * ((size_t)k + (size_t)nz * j); }
F *fld() { F *p = (F *)aligned_alloc(64, (N + 64) * sizeof(F)); 
#pragma omp parallel for
  for (size_t i = 0; i < N + 64; i++) p[i] = 0; return p; }
F *u, *v, *w, *T, *S, *Q, *P, *a1, *a2, *a3, *pr, *rhs; // vitesse, température, suie, carburant (Q), poudre de neige (P)

struct Box { int i0, i1, j0, j1, k0, k1; } B; // la boîte active (multiples de 32)

// ---------- bruit ----------
static inline uint32_t hs(int x, int y, int z) { uint32_t n = (uint32_t)x * 374761393u ^ (uint32_t)y * 668265263u ^ (uint32_t)z * 1274126177u; n = (n ^ (n >> 13)) * 1274126177u; return n ^ (n >> 16); }
static inline float hf(int x, int y, int z) { return hs(x, y, z) / 4294967296.f * 2 - 1; }
// bruit à gradients : sans l'effet « tissé » d'un bruit de valeurs aligné sur la grille
static inline float gdot(int i, int j, int k, float a, float b, float c) { uint32_t n = (uint32_t)i * 374761393u ^ (uint32_t)j * 668265263u ^ (uint32_t)k * 1274126177u; n = (n ^ (n >> 13)) * 1274126177u; n ^= n >> 16; float p = (n & 1023) / 511.5f - 1, q = ((n >> 10) & 1023) / 511.5f - 1, r = ((n >> 20) & 1023) / 511.5f - 1; return p * a + q * b + r * c; }
static float gnoise(float x, float y, float z, int per = 0, int sd = 0) { int i = floorf(x), j = floorf(y), k = floorf(z); float a = x - i, b = y - j, c = z - k; auto e = [](float t) { return t * t * t * (t * (t * 6 - 15) + 10); }; float A = e(a), B = e(b), C = e(c); auto w = [&](int v) { return per ? ((v % per) + per) % per : v; }; auto H = [&](int p, int q, int r) { return gdot(w(i + p) + sd * 97, w(j + q), w(k + r), a - p, b - q, c - r); }; auto l = [](float p, float q, float t) { return p + (q - p) * t; };
  return 1.15f * l(l(l(H(0, 0, 0), H(1, 0, 0), A), l(H(0, 1, 0), H(1, 1, 0), A), B), l(l(H(0, 0, 1), H(1, 0, 1), A), l(H(0, 1, 1), H(1, 1, 1), A), B), C); }
static float vn(float x, float y, float z) { return 1.5f * gnoise(x, y, z); }
static float fbm(float x, float y, float z, int o) { float s = 0, a = .55f; for (int i = 0; i < o; i++) { s += a * vn(x, y, z); float X = 1.62f * x + 1.22f * z + 7.1f, Z = -.96f * x + .94f * y + 1.50f * z + 1.7f; y = 2.f * (.36f * x + .88f * y - .30f * z) + 3.3f; x = X; z = Z; a *= .55f; } return s; }
static uint32_t rs = 12345; static float rnd() { rs = rs * 1664525u + 1013904223u; return (rs >> 8) / 16777216.f; }

// ---------- advection ----------
static __m512 X0, Xm, Y0, Ym, Z0, Zm; static __m512i NX, NXZ, I1;
struct Cor { __m512 c[8], wx, wy, wz; };
static inline void corners(const F *f, __m512 x, __m512 y, __m512 z, Cor &r) {
  x = _mm512_min_ps(_mm512_max_ps(x, X0), Xm); y = _mm512_min_ps(_mm512_max_ps(y, Y0), Ym); z = _mm512_min_ps(_mm512_max_ps(z, Z0), Zm);
  __m512i i = _mm512_cvttps_epi32(x), j = _mm512_cvttps_epi32(y), k = _mm512_cvttps_epi32(z);
  r.wx = _mm512_sub_ps(x, _mm512_cvtepi32_ps(i)); r.wy = _mm512_sub_ps(y, _mm512_cvtepi32_ps(j)); r.wz = _mm512_sub_ps(z, _mm512_cvtepi32_ps(k));
  __m512i q = _mm512_add_epi32(i, _mm512_mullo_epi32(NX, _mm512_add_epi32(k, _mm512_mullo_epi32(_mm512_set1_epi32(nz), j))));
  r.c[0] = _mm512_i32gather_ps(q, f, 4); r.c[1] = _mm512_i32gather_ps(q, f + 1, 4); r.c[2] = _mm512_i32gather_ps(q, f + nx, 4); r.c[3] = _mm512_i32gather_ps(q, f + nx + 1, 4);
  r.c[4] = _mm512_i32gather_ps(q, f + sy, 4); r.c[5] = _mm512_i32gather_ps(q, f + sy + 1, 4); r.c[6] = _mm512_i32gather_ps(q, f + sy + nx, 4); r.c[7] = _mm512_i32gather_ps(q, f + sy + nx + 1, 4);
}
static inline __m512 lp(__m512 a, __m512 b, __m512 t) { return _mm512_fmadd_ps(_mm512_sub_ps(b, a), t, a); }
static inline __m512 tri(const Cor &r) { return lp(lp(lp(r.c[0], r.c[1], r.wx), lp(r.c[2], r.c[3], r.wx), r.wz), lp(lp(r.c[4], r.c[5], r.wx), lp(r.c[6], r.c[7], r.wx), r.wz), r.wy); }
static inline __m512 L(const F *p) { return _mm512_loadu_ps(p); }
static inline __m512 av4(const F *a, long p, long q, long r, long s) { return _mm512_mul_ps(_mm512_set1_ps(.25f), _mm512_add_ps(_mm512_add_ps(L(a + p), L(a + q)), _mm512_add_ps(L(a + r), L(a + s)))); }
// la vitesse au point de stockage du champ : place 0 = centre, 1 = face x, 2 = face y, 3 = face z
static inline void velAt(int pl, size_t q, __m512 &U, __m512 &V, __m512 &W) {
  const __m512 hf = _mm512_set1_ps(.5f);
  if (pl == 0) { U = _mm512_mul_ps(hf, _mm512_add_ps(L(u + q), L(u + q + 1))); V = _mm512_mul_ps(hf, _mm512_add_ps(L(v + q), L(v + q + sy))); W = _mm512_mul_ps(hf, _mm512_add_ps(L(w + q), L(w + q + nx))); }
  else if (pl == 1) { U = L(u + q); V = av4(v + q, -1, 0, sy - 1, sy); W = av4(w + q, -1, 0, nx - 1, nx); }
  else if (pl == 2) { U = av4(u + q, -sy, -sy + 1, 0, 1); V = L(v + q); W = av4(w + q, -sy, -sy + nx, 0, nx); }
  else { U = av4(u + q, -nx, -nx + 1, 0, 1); V = av4(v + q, -nx, 0, sy - nx, sy); W = L(w + q); }
}
vector<uint8_t> live; int bx, by, bz; // blocs de 16³ où il y a quelque chose
static inline uint8_t &LV(int i, int j, int k) { return live[i + bx * (k + bz * j)]; }
void markLive(int grow) {
  vector<uint8_t> t(live.size(), 0);
#pragma omp parallel for collapse(2) schedule(dynamic, 4)
  for (int bj = B.j0 / 16; bj < B.j1 / 16; bj++) for (int bk = B.k0 / 16; bk < B.k1 / 16; bk++) for (int bi = B.i0 / 16; bi < B.i1 / 16; bi++) {
    float m = 0; for (int j = 0; j < 16; j++) for (int k = 0; k < 16; k++) { size_t q = ID(bi * 16, bj * 16 + j, bk * 16 + k); for (int i = 0; i < 16; i++) m = max(m, S[q + i] + T[q + i] * .3f + Q[q + i] + P[q + i]); }
    t[bi + bx * (bk + bz * bj)] = m > 0.003f;
  }
  fill(live.begin(), live.end(), 0);
  for (int j = 0; j < by; j++) for (int k = 0; k < bz; k++) for (int i = 0; i < bx; i++) if (t[i + bx * (k + bz * j)])
    for (int c = max(0, j - grow); c <= min(by - 1, j + grow); c++) for (int d = max(0, k - grow); d <= min(bz - 1, k + grow); d++) for (int e = max(0, i - grow); e <= min(bx - 1, i + grow); e++) LV(e, c, d) = 1;
}
template <class FN> void rows(FN f) { // parcourt la boîte par paquets de 16 cases
#pragma omp parallel for collapse(2) schedule(dynamic, 8)
  for (int j = B.j0; j < B.j1; j++) for (int k = B.k0; k < B.k1; k++) for (int i = B.i0; i < B.i1; i += 16) f(i, j, k, ID(i, j, k), LV(i / 16, j / 16, k / 16));
}
const __m512 RAMP = _mm512_set_ps(15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0);
void advect(int pl, F *f, F *out, F *tmp, float dt, bool scalar) {
  const __m512 c = _mm512_set1_ps(dt / h);
  rows([&](int i, int j, int k, size_t q, int lv) {
    if (scalar && !lv) { _mm512_store_ps(tmp + q, _mm512_setzero_ps()); return; }
    __m512 U, V, W; velAt(pl, q, U, V, W); __m512 x = _mm512_add_ps(_mm512_set1_ps(i), RAMP), y = _mm512_set1_ps(j), z = _mm512_set1_ps(k);
    Cor r; corners(f, _mm512_fnmadd_ps(U, c, x), _mm512_fnmadd_ps(V, c, y), _mm512_fnmadd_ps(W, c, z), r); _mm512_store_ps(tmp + q, tri(r));
  });
  rows([&](int i, int j, int k, size_t q, int lv) {
    if (!lv) { _mm512_store_ps(out + q, L(tmp + q)); return; }
    __m512 U, V, W; velAt(pl, q, U, V, W); __m512 x = _mm512_add_ps(_mm512_set1_ps(i), RAMP), y = _mm512_set1_ps(j), z = _mm512_set1_ps(k);
    Cor r, b; corners(tmp, _mm512_fmadd_ps(U, c, x), _mm512_fmadd_ps(V, c, y), _mm512_fmadd_ps(W, c, z), r);
    corners(f, _mm512_fnmadd_ps(U, c, x), _mm512_fnmadd_ps(V, c, y), _mm512_fnmadd_ps(W, c, z), b);
    __m512 lo = b.c[0], hi = b.c[0]; for (int e = 1; e < 8; e++) { lo = _mm512_min_ps(lo, b.c[e]); hi = _mm512_max_ps(hi, b.c[e]); }
    __m512 n = _mm512_add_ps(L(tmp + q), _mm512_mul_ps(_mm512_set1_ps(.5f), _mm512_sub_ps(L(f + q), tri(r))));
    _mm512_store_ps(out + q, _mm512_min_ps(_mm512_max_ps(n, lo), hi));
  });
}

// ---------- pression : multigrille ----------
struct Lev { int nx, ny, nz; long sy; F *p, *b; }; vector<Lev> lev; // chaque niveau a une bordure d'une case (paquets de 16 en x : décalage 16)
static F *pool = nullptr; static size_t poolN = 0;
void mgSetup() {
  int X = B.i1 - B.i0, Y = B.j1 - B.j0, Z = B.k1 - B.k0; size_t need = 0; lev.clear();
  while (true) { Lev l; l.nx = X; l.ny = Y; l.nz = Z; long px = X + 32; l.sy = px * (Z + 2); need += 2 * (size_t)l.sy * (Y + 2) + 64; lev.push_back(l); if (min(X, min(Y, Z)) <= 4 || X % 2 || Y % 2 || Z % 2) break; X /= 2; Y /= 2; Z /= 2; }
  if (need > poolN) { free(pool); poolN = need * 1.25; pool = (F *)aligned_alloc(64, ((poolN + 63) / 64) * 64 * sizeof(F)); }
  size_t o = 0; for (auto &l : lev) { size_t n = (size_t)l.sy * (l.ny + 2); l.p = pool + o; o += n; l.b = pool + o; o += n; o = (o + 63) / 64 * 64; }
#pragma omp parallel for
  for (size_t i = 0; i < o; i++) pool[i] = 0;
}
static inline size_t LI(const Lev &l, int i, int j, int k) { return (size_t)(i + 16) + (size_t)(l.nx + 32) * (k + 1) + (size_t)l.sy * (j + 1); }
void bc(Lev &l) { // sol : la pression se prolonge (rien ne traverse) ; ailleurs : ouvert (pression nulle sur la face)
  long px = l.nx + 32; float g = B.j0 == 0 ? 1.f : -1.f;
#pragma omp parallel for schedule(static)
  for (int j = 0; j < l.ny; j++) { for (int k = 0; k < l.nz; k++) { F *p = l.p + LI(l, 0, j, k); p[-1] = -p[0]; p[l.nx] = -p[l.nx - 1]; }
    F *p = l.p + LI(l, 0, j, 0), *q = l.p + LI(l, 0, j, l.nz - 1); for (int i = -1; i <= l.nx; i++) { p[i - px] = -p[i]; q[i + px] = -q[i]; } }
#pragma omp parallel for schedule(static)
  for (int k = -1; k <= l.nz; k++) { F *p = l.p + LI(l, 0, 0, k), *q = l.p + LI(l, 0, l.ny - 1, k); for (int i = -1; i <= l.nx; i++) { p[i - l.sy] = g * p[i]; q[i + l.sy] = -q[i]; } }
}
void smooth(Lev &l, int col, float om_ = 1.12f) {
  bc(l); long px = l.nx + 32; const __m512 om = _mm512_set1_ps(om_), s6 = _mm512_set1_ps(1 / 6.f);
#pragma omp parallel for schedule(static)
  for (int j = 0; j < l.ny; j++) { for (int k = 0; k < l.nz; k++) {
    size_t q = LI(l, 0, j, k); __mmask16 m = ((j + k + col) & 1) ? 0xAAAA : 0x5555;
    for (int i = 0; i < l.nx; i += 16) { F *p = l.p + q + i; __mmask16 mm = m; if (l.nx - i < 16) mm &= (1u << (l.nx - i)) - 1;
      __m512 c = L(p), dn = L(p - l.sy); __m512 s = _mm512_add_ps(_mm512_add_ps(_mm512_add_ps(L(p - 1), L(p + 1)), _mm512_add_ps(L(p - px), L(p + px))), _mm512_add_ps(dn, L(p + l.sy)));
      __m512 n = _mm512_mul_ps(_mm512_sub_ps(s, L(l.b + q + i)), s6); _mm512_mask_storeu_ps(p, mm, _mm512_fmadd_ps(_mm512_sub_ps(n, c), om, c)); } } }
}
void vcycle(size_t d) {
  Lev &l = lev[d]; if (d + 1 == lev.size()) { for (int i = 0; i < 24; i++) { smooth(l, 0); smooth(l, 1); } return; }
  smooth(l, 0); smooth(l, 1); if (d) { smooth(l, 0); smooth(l, 1); }
  Lev &c = lev[d + 1]; long px = l.nx + 32; bc(l);
#pragma omp parallel for schedule(static)
  for (int j = 0; j < c.ny; j++) for (int k = 0; k < c.nz; k++) { size_t qc = LI(c, 0, j, k); for (int i = 0; i < c.nx; i++) { c.p[qc + i] = 0; c.b[qc + i] = 0; }
    for (int jj = 0; jj < 2; jj++) for (int kk = 0; kk < 2; kk++) { int J = 2 * j + jj, K = 2 * k + kk; F *p = l.p + LI(l, 0, J, K), *b = l.b + LI(l, 0, J, K); F *o = c.b + qc;
      #pragma omp simd
      for (int i = 0; i < c.nx; i++) { float s = 0; for (int e = 0; e < 2; e++) { long a = 2 * i + e; s += b[a] - (p[a - 1] + p[a + 1] + p[a - px] + p[a + px] + p[a - l.sy] + p[a + l.sy] - 6 * p[a]); } o[i] += s * .5f; } } } // moyenne × 4 (h double)
  vcycle(d + 1); bc(c);
#pragma omp parallel for schedule(static)
  for (int j = 0; j < l.ny; j++) for (int k = 0; k < l.nz; k++) { F *p = l.p + LI(l, 0, j, k); int J = j / 2, K = k / 2; long dj = (j & 1 ? 1 : -1), dk = (k & 1 ? 1 : -1); long pc = c.nx + 32; F *q = c.p + LI(c, 0, J, K);
    #pragma omp simd
    for (int i = 0; i < l.nx; i++) { int I = i >> 1; long di = (i & 1) ? 1 : -1; auto g = [&](long a, long b, long e) { return q[I + a + b * pc + e * c.sy]; };
      p[i] += (27 * g(0, 0, 0) + 9 * (g(di, 0, 0) + g(0, dk, 0) + g(0, 0, dj)) + 3 * (g(di, dk, 0) + g(di, 0, dj) + g(0, dk, dj)) + g(di, dk, dj)) * (1 / 64.f); } }
  smooth(l, 0); smooth(l, 1); if (d) { smooth(l, 0); smooth(l, 1); }
}
float project(int cycles, const F *D) { // D : divergence voulue (dilatation), en 1/s
  mgSetup(); Lev &l = lev[0];
#pragma omp parallel for
  for (int j = B.j0; j < B.j1; j++) { for (int k = B.k0; k < B.k1; k++) { size_t q = ID(B.i1, j, k); u[q] = u[q - 1]; } for (int i = B.i0; i < B.i1; i++) { size_t q = ID(i, j, B.k1); w[q] = w[q - nx]; } } // faces de sortie : prolongées
  for (int k = B.k0; k < B.k1; k++) for (int i = B.i0; i < B.i1; i++) { size_t q = ID(i, B.j1, k); v[q] = v[q - sy]; }
#pragma omp parallel for collapse(2)
  for (int j = 0; j < l.ny; j++) for (int k = 0; k < l.nz; k++) { size_t q = ID(B.i0, B.j0 + j, B.k0 + k), o = LI(l, 0, j, k); for (int i = 0; i < l.nx; i++, q++) { l.b[o + i] = (u[q + 1] - u[q] + v[q + sy] - v[q] + w[q + nx] - w[q]) - D[q] * h; l.p[o + i] = pr[q]; } }
  static int dbg = getenv("DBG") ? 1 : 0; static int calls = 0; calls++;
  auto res = [&]() { bc(l); double r = 0; long px = l.nx + 32;
#pragma omp parallel for reduction(+ : r)
    for (int j = 0; j < l.ny; j++) for (int k = 0; k < l.nz; k++) { size_t o = LI(l, 0, j, k); for (int i = 0; i < l.nx; i++) { F *p = l.p + o + i; float e = l.b[o + i] - (p[-1] + p[1] + p[-px] + p[px] + p[-l.sy] + p[l.sy] - 6 * p[0]); r += e * e; } } return sqrt(r); };
  bool pd = dbg && calls % 8 == 1; if (pd) printf("  appel %d : %.4g", calls, res());
  for (int c = 0; c < cycles; c++) { vcycle(0); if (c == cycles - 1) { smooth(l, 0, 1.f); smooth(l, 1, 1.f); } if (pd) printf(" -> %.4g", res()); } if (pd) printf("\n");
  bc(l); float mx = 0;
#pragma omp parallel for
  for (int j = 0; j < l.ny; j++) { for (int k = 0; k < l.nz; k++) { size_t q = ID(B.i1, B.j0 + j, B.k0 + k); F *p = l.p + LI(l, l.nx, j, k); u[q] -= p[0] - p[-1]; } long px = l.nx + 32; for (int i = 0; i < l.nx; i++) { size_t q = ID(B.i0 + i, B.j0 + j, B.k1); F *p = l.p + LI(l, i, j, l.nz); w[q] -= p[0] - p[-px]; } }
  for (int k = 0; k < l.nz; k++) for (int i = 0; i < l.nx; i++) { size_t q = ID(B.i0 + i, B.j1, B.k0 + k); F *p = l.p + LI(l, i, l.ny, k); v[q] -= p[0] - p[-l.sy]; }
#pragma omp parallel for collapse(2) reduction(max : mx)
  for (int j = 0; j < l.ny; j++) for (int k = 0; k < l.nz; k++) { size_t q = ID(B.i0, B.j0 + j, B.k0 + k), o = LI(l, 0, j, k); long px = l.nx + 32; bool gr = B.j0 + j == 0; for (int i = 0; i < l.nx; i++, q++) { F *p = l.p + o + i; u[q] -= p[0] - p[-1]; v[q] = gr ? 0 : v[q] - (p[0] - p[-l.sy]); w[q] -= p[0] - p[-px]; pr[q] = p[0]; mx = max(mx, max(fabsf(u[q]), max(fabsf(v[q]), fabsf(w[q])))); } }
  return mx;
}

// ---------- la physique ----------
// turbulence : un bruit de vitesse périodique (64³, trois composantes, trois échelles) poussé dans le feu
static vector<float> TN; static void mkTurb() { TN.resize(64 * 64 * 64 * 3); auto wn = [](float x, float y, float z, int per, int s) { return 1.6f * gnoise(x + .37f, y + .61f, z + .23f, per, s + 1); };
#pragma omp parallel for
  for (int c = 0; c < 3; c++) for (int j = 0; j < 64; j++) for (int k = 0; k < 64; k++) for (int i = 0; i < 64; i++) { float s = 0, a = 1; for (int e = 0, p = 3; e < 3; e++, p *= 2) { int per = p == 3 ? 4 : p == 6 ? 8 : 16; s += a * wn(i * per / 64.f, j * per / 64.f, k * per / 64.f, per, c * 7 + e); a *= .85f; } TN[(size_t)c * 262144 + i + 64 * (k + 64 * j)] = s; } }
static float turb = 0; static int tox = 0, toy = 0, toz = 0;
struct Par { float kb = 5, ign = .3f, heat = .9f, ys = 1.0f, alpha = 5, kc = 1.0f, kl = .15f, buoy = 14, wgt = 1.5f, conf = .25f, disS = .05f, drag = 0, turb = 55, tn = .35f; } par;
void react(float dt, F *D) {
  rows([&](int, int, int, size_t q, int lv) {
    #pragma omp simd
    for (int e = 0; e < 16; e++) { size_t c = q + e; if (!lv) { D[c] = 0; continue; }
      float f = Q[c], t = T[c]; float on = min(1.f, max(0.f, (t - par.ign) * 6)); float r = par.kb * f * (1.05f - .85f * f) * on; r = min(r, f / dt);
      Q[c] = f - r * dt; float t4 = t * t; t4 *= t4; t = t + par.heat * r * dt * (1.25f - min(t, 1.25f)) * 3 - (par.kc * t4 + par.kl * t) * dt; T[c] = max(0.f, t); S[c] = S[c] * (1 - par.disS * dt) + par.ys * r * dt; D[c] = par.alpha * r; P[c] *= (1 - .10f * dt); }
  });
}
void forces(float dt) {
  // confinement des tourbillons : tourbillon dans a1 (norme), puis force
  auto om = [&](size_t q, float &ox, float &oy, float &oz) { // au centre
    ox = .25f * ((w[q + sy] + w[q + sy + nx]) - (w[q - sy] + w[q - sy + nx]) - (v[q + nx] + v[q + nx + sy]) + (v[q - nx] + v[q - nx + sy]));
    oy = .25f * ((u[q + nx] + u[q + nx + 1]) - (u[q - nx] + u[q - nx + 1]) - (w[q + 1] + w[q + 1 + nx]) + (w[q - 1] + w[q - 1 + nx]));
    oz = .25f * ((v[q + 1] + v[q + 1 + sy]) - (v[q - 1] + v[q - 1 + sy]) - (u[q + sy] + u[q + sy + 1]) + (u[q - sy] + u[q - sy + 1])); };
  int J0 = max(B.j0, 1);
  rows([&](int, int j, int, size_t q, int lv) { if (!lv || j < J0) { for (int e = 0; e < 16; e++) a1[q + e] = 0; return; }
    #pragma omp simd
    for (int e = 0; e < 16; e++) { float x, y, z; om(q + e, x, y, z); a1[q + e] = sqrtf(x * x + y * y + z * z); } });
  float ce = par.conf; // sans dimension : force = conf · |tourbillon| · N
  rows([&](int, int j, int, size_t q, int lv) { if (!lv || j < J0 + 1) { for (int e = 0; e < 16; e++) a2[q + e] = a3[q + e] = rhs[q + e] = 0; return; }
    #pragma omp simd
    for (int e = 0; e < 16; e++) { size_t c = q + e; float gx = a1[c + 1] - a1[c - 1], gy = a1[c + sy] - a1[c - sy], gz = a1[c + nx] - a1[c - nx], l = 1 / (sqrtf(gx * gx + gy * gy + gz * gz) + 1e-4f); gx *= l; gy *= l; gz *= l; float x, y, z; om(c, x, y, z);
      float k = ce; a2[c] = k * (gy * z - gz * y); a3[c] = k * (gz * x - gx * z) + par.buoy * min(T[c], 1.2f) - par.wgt * S[c] - 3.0f * P[c]; rhs[c] = k * (gx * y - gy * x); } });
  if (turb > 0) rows([&](int i, int j, int k, size_t q, int lv) { if (!lv) return; const float *n = &TN[64 * (((k + toz) & 63) + 64 * ((j + toy) & 63))]; int i0 = (i + tox) & 63;
    for (int e = 0; e < 16; e++) { size_t c = q + e; int a = (i0 + e) & 63; float m = turb * min(1.f, 1.4f * T[c] + .3f * S[c]); a2[c] += m * n[a]; a3[c] += m * n[a + 262144]; rhs[c] += m * n[a + 524288]; } });
  rows([&](int, int j, int, size_t q, int lv) { if (!lv) return;
    #pragma omp simd
    for (int e = 0; e < 16; e++) { size_t c = q + e; u[c] += dt * .5f * (a2[c] + a2[c - 1]); w[c] += dt * .5f * (rhs[c] + rhs[c - nx]); if (j > 0) v[c] += dt * .5f * (a3[c] + a3[c - sy]); } });
}

// ---------- la boîte ----------
void growBox(int margin) { // la plus petite boîte (multiples de 32) qui contient le nuage + une marge
  int i0 = 1 << 30, i1 = 0, j0 = 0, j1 = 0, k0 = 1 << 30, k1 = 0;
  for (int j = 0; j < by; j++) for (int k = 0; k < bz; k++) for (int i = 0; i < bx; i++) if (LV(i, j, k)) { i0 = min(i0, i * 16); i1 = max(i1, i * 16 + 16); j1 = max(j1, j * 16 + 16); k0 = min(k0, k * 16); k1 = max(k1, k * 16 + 16); }
  auto dn = [](int a) { return a / 32 * 32; }; auto up = [](int a) { return (a + 31) / 32 * 32; };
  B = {max(32, dn(min(B.i0 + 0, i0 - margin))), min(nx - 32, up(max(B.i1, i1 + margin))), 0, min(ny - 32, up(max(B.j1, j1 + margin))), max(32, dn(min(B.k0, k0 - margin))), min(nz - 32, up(max(B.k1, k1 + margin)))};
  (void)j0;
}

// ---------- la sortie : blocs de 8³ × 4 octets (suie, température, neige, 0), seulement ceux qui ne sont pas vides ----------
void save(const char *dir, int f, float t) {
  int cx = nx / 8, cy = ny / 8, cz = nz / 8; vector<int> id;
  for (int j = B.j0 / 8; j < B.j1 / 8; j++) for (int k = B.k0 / 8; k < B.k1 / 8; k++) for (int i = B.i0 / 8; i < B.i1 / 8; i++) if (LV(i / 2, j / 2, k / 2)) id.push_back(i + cx * (k + cz * j));
  vector<uint8_t> d(id.size() * 2048), keep(id.size());
#pragma omp parallel for schedule(static)
  for (size_t b = 0; b < id.size(); b++) { int q = id[b], i = q % cx, k = (q / cx) % cz, j = q / cx / cz; uint8_t *o = &d[b * 2048]; int any = 0;
    for (int y = 0; y < 8; y++) for (int z = 0; z < 8; z++) for (int x = 0; x < 8; x++) { size_t c = ID(i * 8 + x, j * 8 + y, k * 8 + z); int s = min(255.f, 255 * sqrtf(max(0.f, S[c]) / 4.f) + .5f), t = min(255.f, 255 * max(0.f, T[c]) / 1.25f + .5f), p = min(255.f, 255 * sqrtf(max(0.f, P[c]) / 2.f) + .5f); *o++ = s; *o++ = t; *o++ = p; *o++ = 0; any |= s > 2 || p > 2 || t > 25; }
    keep[b] = any; }
  char nm[400]; snprintf(nm, 400, "%s/%04d.vol", dir, f); FILE *fp = fopen(nm, "wb"); int n = 0; for (auto e : keep) n += e; int hd[8] = {nx, ny, nz, n, f, 0, 0, 0}; memcpy(&hd[5], &h, 4); memcpy(&hd[6], &t, 4); fwrite(hd, 4, 8, fp);
  for (size_t b = 0; b < id.size(); b++) if (keep[b]) fwrite(&id[b], 4, 1, fp);
  for (size_t b = 0; b < id.size(); b++) if (keep[b]) fwrite(&d[b * 2048], 2048, 1, fp);
  fclose(fp);
}

// ---------- les explosions ----------
struct Blob { float x, y, z, r, vx, vy, vz, f; };
struct Trail { float x, y, z, vx, vy, vz, r, life; };
int main(int ac, char **av) {
  setvbuf(stdout, 0, _IOLBF, 0);
  string pre = ac > 1 ? av[1] : "final"; const char *dir = ac > 2 ? av[2] : "/tmp/vol"; float sc = ac > 3 ? atof(av[3]) : 1; int maxF = ac > 4 ? atoi(av[4]) : 9999;
  float W0, H0; int frames, NXb, NYb; float R0, spd, dtA, dtB; int nb, nt; float burst; float snow = 1, bf = 3;
  // tailles en mètres ; dtA → dtB : temps simulé par image au début puis à la fin (le ralenti)
  if (pre == "final") { NXb = 448; NYb = 640; W0 = 76; H0 = 0; frames = 178; R0 = 5.2; spd = 40; nb = 26; nt = 30; dtA = .0125; dtB = .0235; burst = 13; par.kb = 1.5; par.alpha = 2.6; par.kc = .55; par.kl = .10; par.buoy = 15; par.conf = .32; par.ys = 1.1; rs = 777; }
  else { // les explosions de près : ~9 m de large, une seconde
    int s = pre.back() - '0'; NXb = 288; NYb = 384; W0 = 15; H0 = 0; frames = 50; R0 = .85; spd = 15; nb = 16; nt = 16; dtA = .018; dtB = .034; burst = 20; par.kb = 3.4; par.alpha = 2.7; par.kc = 1.3; par.kl = .25; par.buoy = 16; par.conf = .32; par.ys = 1.0; rs = 101 + 977 * s; }
  (void)H0; for (int i = 5; i < ac; i++) { string a = av[i]; size_t e = a.find('='); string k = a.substr(0, e); float x = atof(a.c_str() + e + 1); // réglages en ligne : conf=2 buoy=12 …
    if (k == "conf") par.conf = x; if (k == "kb") par.kb = x; if (k == "alpha") par.alpha = x; if (k == "kc") par.kc = x; if (k == "kl") par.kl = x; if (k == "buoy") par.buoy = x; if (k == "ys") par.ys = x; if (k == "burst") burst = x; if (k == "spd") spd = x; if (k == "R0") R0 = x; if (k == "nb") nb = x; if (k == "nt") nt = x; if (k == "snow") snow = x; if (k == "wgt") par.wgt = x; if (k == "turb") par.turb = x; if (k == "tn") par.tn = x; if (k == "bf") bf = x; if (k == "frames") frames = x; if (k == "dtB") dtB = x; if (k == "seed") rs = (unsigned)x; }
  nx = nz = max(64, (int)lroundf(NXb * sc / 32) * 32); ny = max(64, (int)lroundf(NYb * sc / 32) * 32); h = W0 / nx; N = (size_t)nx * ny * nz; sy = (long)nx * nz; bx = nx / 16; by = ny / 16; bz = nz / 16; live.assign(bx * by * bz, 0);
  u = fld(); v = fld(); w = fld(); T = fld(); S = fld(); Q = fld(); P = fld(); a1 = fld(); a2 = fld(); a3 = fld(); pr = fld(); rhs = fld(); F *D = fld();
  X0 = Y0 = Z0 = _mm512_set1_ps(1.f); Xm = _mm512_set1_ps(nx - 2.01f); Ym = _mm512_set1_ps(ny - 2.01f); Zm = _mm512_set1_ps(nz - 2.01f); NX = _mm512_set1_epi32(nx); Y0 = _mm512_set1_ps(0.f);
  printf("%s : %d x %d x %d = %.0f M cases, h = %.3f m\n", pre.c_str(), nx, ny, nz, N / 1e6, h);
  const float cx = nx * h / 2, cz = nz * h / 2;
  vector<Blob> bl; bl.push_back({0, R0 * .55f, 0, R0, 0, spd * .12f, 0, 1});
  for (int i = 0; i < nb; i++) { float a = (i + .7f * rnd()) * 2.39996f, e = asinf(.08f + .90f * powf((i + .5f) / nb, .8f)), c = cosf(e), s = sinf(e), r = R0 * (.25f + .30f * rnd()), d = R0 * (.75f + .35f * rnd()), V = spd * (.45f + .85f * rnd()) * (.75f + .45f * s); bl.push_back({cosf(a) * c * d, R0 * .45f + s * d, sinf(a) * c * d, r, cosf(a) * c * V, s * V + spd * .1f, sinf(a) * c * V, .75f + .25f * rnd()}); }
  vector<Trail> tr; for (int i = 0; i < nt; i++) { float a = i * 2.39996f + rnd(), e = .25f + 1.15f * powf(rnd(), .8f), V = spd * (1.0f + .95f * rnd()); tr.push_back({cosf(a) * cosf(e) * R0, R0 * .5f + sinf(e) * R0, sinf(a) * cosf(e) * R0, cosf(a) * cosf(e) * V, sinf(e) * V, sinf(a) * cosf(e) * V, R0 * (.045f + .05f * rnd()), .5f + 1.2f * rnd()}); }
  float ns = 1 / R0;
#pragma omp parallel for collapse(2)
  for (int j = 0; j < ny; j++) for (int k = 0; k < nz; k++) for (int i = 0; i < nx; i++) {
    float x = (i + .5f) * h - cx, y = (j + .5f) * h, z = (k + .5f) * h - cz; if (x * x + y * y + z * z > 9 * R0 * R0) continue; size_t q = ID(i, j, k);
    float n = fbm(x * ns * 2.2f + 3, y * ns * 2.2f, z * ns * 2.2f + 9, 5), best = 0; for (auto &b : bl) { float dx = x - b.x, dy = y - b.y, dz = z - b.z, d = sqrtf(dx * dx + dy * dy + dz * dz) / b.r; float m = min(1.f, max(0.f, (1 + .75f * n - d) * b.r / (2.5f * h))); if (m > 0) { float g = m * (b.f); if (g > best) best = g; float f = m * min(1.f, .4f + d * .6f); u[q] = u[q] * (1 - m) + b.vx * f; v[q] = v[q] * (1 - m) + b.vy * f; w[q] = w[q] * (1 - m) + b.vz * f; } }
    if (best > 0) { Q[q] = best * (.8f + .35f * n); T[q] = best * (1.0f - par.tn * (.5f + .5f * fbm(x * ns * 4 + 11, y * ns * 4, z * ns * 4, 4))); S[q] = .10f * best; } }
  B = {nx / 2 - 32, nx / 2 + 32, 0, 64, nz / 2 - 32, nz / 2 + 32}; B.i0 = B.i0 / 32 * 32; B.k0 = B.k0 / 32 * 32; { Box C = B; B = {0, nx, 0, ny, 0, nz}; markLive(1); B = C; growBox(24); }
  mkTurb(); float t = 0, mx = spd; double T0 = now(); vector<float> st;
  char nm[400]; snprintf(nm, 400, "%s/stats.json", dir); FILE *fs = fopen(nm, "w"); fprintf(fs, "[");
  for (int f = 0; f < frames && f < maxF; f++) {
    float ft = dtA + (dtB - dtA) * min(1.f, f / 40.f); int sub = max(1, min(8, (int)ceilf(mx * ft / h / 3.6f))); float dt = ft / sub;
    if (f) for (int s = 0; s < sub; s++) {
      markLive(1); growBox((int)(16 + min(32.f, mx * dt / h)));
      advect(1, u, a1, rhs, dt, 0); advect(2, v, a2, rhs, dt, 0); advect(3, w, a3, rhs, dt, 0); // les vitesses d'abord calculées à part
      advect(0, T, D, rhs, dt, 1); swap(T, D); advect(0, S, D, rhs, dt, 1); swap(S, D); advect(0, Q, D, rhs, dt, 1); swap(Q, D); advect(0, P, D, rhs, dt, 1); swap(P, D);
      swap(u, a1); swap(v, a2); swap(w, a3);
      // traînées : des morceaux brûlants qui retombent
      for (auto &p : tr) { if (p.life <= 0) continue; for (int e = 0; e < 3; e++) { float d = dt / 3; p.life -= d; p.vy -= 9.8f * d; float dr = 1 - .5f * d; p.vx *= dr; p.vy *= dr; p.vz *= dr; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; float r = p.r * (.5f + .5f * min(1.f, p.life * 2)); int c = (int)(r / h) + 1; int I = (p.x + cx) / h, J = p.y / h, K = (p.z + cz) / h; if (I < 40 || J < 1 || K < 40 || I > nx - 40 || J > ny - 40 || K > nz - 40) { p.life = 0; break; }
          for (int j = -c; j <= c; j++) for (int k = -c; k <= c; k++) for (int i = -c; i <= c; i++) { if (J + j < 0) continue; float q2 = (i * i + j * j + k * k) * h * h / (r * r); if (q2 > 1) continue; size_t q = ID(I + i, J + j, K + k); float m = 1 - q2; T[q] = max(T[q], .95f * m + .1f); Q[q] = max(Q[q], .55f * m); S[q] = max(S[q], .35f * m); u[q] += (p.vx * .35f - u[q]) * m * .5f; v[q] += (p.vy * .35f - v[q]) * m * .5f; w[q] += (p.vz * .35f - w[q]) * m * .5f; LV((I + i) / 16, (J + j) / 16, (K + k) / 16) = 1; } } }
      // la neige arrachée du sol par le souffle
      if (snow > 0) { int hs = max(2, (int)(.09f * R0 / h));
#pragma omp parallel for
        for (int k = B.k0; k < B.k1; k++) for (int j = 0; j < hs; j++) for (int i = B.i0; i < B.i1; i++) { size_t q = ID(i, j, k); float s = sqrtf(u[q] * u[q] + w[q] * w[q]) / (spd * .10f) - 1; if (s <= 0) continue; float x = (i * h - cx) / R0, z = (k * h - cz) / R0; float n = vn(x * 3.1f, 4.4f, z * 3.1f) + .6f * vn(x * 9, 1.4f, z * 9); float a = min(1.f, s) * max(0.f, .55f + .9f * n) * expf(-t * 1.5f / (R0 / 5.2f)); P[q] = min(1.6f, P[q] + a * dt * 26 * (5.2f / R0 * .4f + .6f)); v[q + sy] += a * dt * spd * 1.1f; } }
      react(dt, D); if (t < .12f * R0 / 5.2f + .02f) { float bs = burst;
#pragma omp parallel for collapse(2)
        for (int j = B.j0; j < B.j1; j++) for (int k = B.k0; k < B.k1; k++) for (int i = B.i0; i < B.i1; i++) { size_t q = ID(i, j, k); if (Q[q] > .02f) { float x = i * h / R0, y = j * h / R0, z = k * h / R0; D[q] += bs * min(1.f, Q[q] * 1.5f) * max(0.f, 1 + 1.9f * fbm(x * bf + 5, y * bf, z * bf, 4)); } } }
      turb = par.turb * (t < .5f * R0 / 5.2f ? 1.f : .35f + .65f * expf(-(t / (R0 / 5.2f) - .5f) * 1.6f)); { static float next = 0; if (t >= next) { tox = (int)(rnd() * 64); toy = (int)(rnd() * 64); toz = (int)(rnd() * 64); next = t + .07f * powf(R0 / 5.2f, .6f); } }
      forces(dt); mx = project(f < 4 ? 4 : f < 30 ? 3 : 2, D); mx = min(mx, 160.f); t += dt; if (getenv("DBG") && s == 0 && f % 4 == 1) { double r = 0, r0 = 0; for (int j = B.j0; j < B.j1; j++) for (int k = B.k0; k < B.k1; k++) for (int i = B.i0; i < B.i1; i++) { size_t q = ID(i, j, k); float e = (u[q + 1] - u[q] + v[q + sy] - v[q] + w[q + nx] - w[q]) - D[q] * h; bool in = i > B.i0 && j > B.j0 && k > B.k0 && i < B.i1 - 1 && j < B.j1 - 1 && k < B.k1 - 1; if (in) r += e * e; r0 += D[q] * h * D[q] * h; } printf("  f%d div restante %.3g / voulue %.3g, vmax %.1f\n", f, sqrt(r), sqrt(r0), mx); }
    }
    // bilan de l'image pour la lumière du décor : puissance et position du feu, en trois tranches de hauteur
    double e[4][3] = {}; double ss = 0; int top = 0; float topY = 0, rad = 0;
#pragma omp parallel for schedule(dynamic, 2) reduction(+ : e, ss) reduction(max : top, rad)
    for (int j = B.j0; j < B.j1; j += 2) for (int k = B.k0; k < B.k1; k += 2) for (int i = B.i0; i < B.i1; i += 2) { size_t q = ID(i, j, k); ss += S[q]; if (T[q] > .3f || S[q] > .05f) { top = max(top, j); float x = i * h - cx, z = k * h - cz; rad = max(rad, x * x + z * z); } if (T[q] < .25f) continue; float k4 = T[q] * T[q]; k4 *= k4 * T[q]; float p = k4 * min(S[q], 1.f); int s = min(2, (int)(3 * j / (ny * .8f))); e[0][s] += p; e[1][s] += p * (i * h - cx); e[2][s] += p * j * h; e[3][s] += p * (k * h - cz); }
    topY = top * h; double c3 = 8 * h * h * h; fprintf(fs, "%s{\"t\":%.4f,\"top\":%.2f,\"rad\":%.2f,\"L\":[", f ? ",\n" : "", t, topY, sqrtf(rad)); for (int s = 0; s < 3; s++) { double p = e[0][s] + 1e-9; fprintf(fs, "%s[%.4g,%.3g,%.3g,%.3g]", s ? "," : "", e[0][s] * c3, e[1][s] / p, e[2][s] / p, e[3][s] / p); } fprintf(fs, "]}"); fflush(fs);
    markLive(0); save(dir, f, t); markLive(1);
    if (f < 5 || f % 10 == 9) { size_t nl = 0; for (auto e : live) nl += e; printf("image %d t=%.2f s, %d pas, vmax %.0f m/s, boite %dx%dx%d, blocs %zu, haut %.0f m, puissance %.0f, %.0f s\n", f, t, sub, mx, B.i1 - B.i0, B.j1 - B.j0, B.k1 - B.k0, nl, topY, (e[0][0] + e[0][1] + e[0][2]) * c3, now() - T0); }
  }
  fprintf(fs, "]\n"); fclose(fs);
}
