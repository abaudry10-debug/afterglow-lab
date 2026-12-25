// Le rendu du feu et de la fumée du clip « Every bomb » : lancer de rayons dans le nuage simulé (C++, aucune bibliothèque).
//   émission de corps noir de la suie chaude, absorption, lumière du feu diffusée dans la fumée et la neige (48 directions),
//   soleil ou lune avec ombre propre, ciel, détail plus fin que la grille.
// Compiler : g++ -O3 -march=native -ffast-math -fopenmp render.cpp -o render
// Lancer   : ./render <liste de travaux>  (une ligne par image, voir jobs.mjs)
#include <immintrin.h>
#include <omp.h>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cstdint>
#include <vector>
#include <string>
#include <algorithm>
#include <chrono>
#include <fstream>
#include <sstream>
#include <map>
#include <array>
using namespace std;
typedef __m512 V; typedef __m512i VI; typedef __mmask16 MK;
static double now() { return chrono::duration<double>(chrono::steady_clock::now().time_since_epoch()).count(); }
#define S1(x) _mm512_set1_ps(x)
static inline V vexp(V x) { x = _mm512_min_ps(_mm512_max_ps(x, S1(-80.f)), S1(80.f)); V t = x * S1(1.44269504f); V n = _mm512_roundscale_ps(t, 0); V f = t - n; // 2^f
  V p = S1(1.33335581e-3f); p = _mm512_fmadd_ps(p, f, S1(9.61812911e-3f)); p = _mm512_fmadd_ps(p, f, S1(5.55041087e-2f)); p = _mm512_fmadd_ps(p, f, S1(2.40226507e-1f)); p = _mm512_fmadd_ps(p, f, S1(6.93147182e-1f)); p = _mm512_fmadd_ps(p, f, S1(1.f)); return _mm512_scalef_ps(p, n); }
struct Vol { int nx = 0, ny = 0, nz = 0; float h; float t; vector<uint32_t> d; vector<int> ids; vector<uint8_t> dist; int cx, cy, cz; float top; } vol;
static bool load(const char *fn) {
  FILE *f = fopen(fn, "rb"); if (!f) return false; int hd[8]; if (fread(hd, 4, 8, f) != 8) return false; int n = hd[3];
  if (hd[0] != vol.nx || hd[1] != vol.ny || hd[2] != vol.nz) { vol.nx = hd[0]; vol.ny = hd[1]; vol.nz = hd[2]; vol.d.assign((size_t)vol.nx * vol.ny * vol.nz + 64, 0); vol.ids.clear(); }
  memcpy(&vol.h, &hd[5], 4); memcpy(&vol.t, &hd[6], 4); int nx = vol.nx, ny = vol.ny, nz = vol.nz, cx = nx / 8, cy = ny / 8, cz = nz / 8; vol.cx = cx; vol.cy = cy; vol.cz = cz;
  auto each = [&](int id, auto fn) { int i = id % cx, k = (id / cx) % cz, j = id / cx / cz; for (int y = 0; y < 8; y++) for (int z = 0; z < 8; z++) fn(&vol.d[(size_t)i * 8 + (size_t)nx * ((k * 8 + z) + (size_t)nz * (j * 8 + y))], y * 8 + z); };
#pragma omp parallel for
  for (size_t b = 0; b < vol.ids.size(); b++) each(vol.ids[b], [&](uint32_t *p, int) { memset(p, 0, 32); });
  vol.ids.resize(n); vector<uint32_t> buf((size_t)n * 512); size_t r = fread(vol.ids.data(), 4, n, f); r += fread(buf.data(), 2048, n, f); (void)r; fclose(f);
#pragma omp parallel for
  for (int b = 0; b < n; b++) each(vol.ids[b], [&](uint32_t *p, int r) { memcpy(p, &buf[(size_t)b * 512 + r * 8], 32); });
  // distance (en blocs) au bloc occupé le plus proche : pour sauter le vide
  vol.dist.assign(cx * cy * cz, 255); vector<int> q, q2; for (int id : vol.ids) { int i = id % cx, k = (id / cx) % cz, j = id / cx / cz; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) { int I = i + a, J = j + b, K = k + c; if (I < 0 || J < 0 || K < 0 || I >= cx || J >= cy || K >= cz) continue; auto &e = vol.dist[I + cx * (K + cz * J)]; if (e) { e = 0; q.push_back(I + cx * (K + cz * J)); } } }
  for (int d = 1; d < 40 && q.size(); d++) { q2.clear(); for (int id : q) { int i = id % cx, k = (id / cx) % cz, j = id / cx / cz; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) { int I = i + a, J = j + b, K = k + c; if (I < 0 || J < 0 || K < 0 || I >= cx || J >= cy || K >= cz) continue; int e = I + cx * (K + cz * J); if (vol.dist[e] == 255) { vol.dist[e] = d; q2.push_back(e); } } } swap(q, q2); }
  return true;
}
// ---------- couleur du feu ----------
struct Look { float expo = 1, ks = 1, kp = 1, alb = .35f, tmin = 850, tmax = 2250, gam = .62f, det = 1, detT = 1; float sun[3] = {0, 1, 0}, sunC[3] = {0, 0, 0}, skyC[3] = {.01f, .014f, .03f}, gndC[3] = {.01f, .01f, .02f}; float fireK = 1; } lk;
static float LUT[4][257]; // R, V, B de la suie chaude selon la température codée (0..255)
static void lut() { float w[3] = {.612f, .548f, .465f}; float ref = 0; for (int i = 0; i <= 256; i++) { float t = i / 255.f * 1.25f, K = lk.tmin + (lk.tmax - lk.tmin) * t; for (int c = 0; c < 3; c++) { float b = expf(-14388.f / (w[c] * K)) / powf(w[c], 5); LUT[c][i] = b; } if (i == 204) ref = LUT[0][i]; }
  for (int i = 0; i <= 256; i++) { float r = LUT[0][i] / ref, g = LUT[1][i] / ref, b = LUT[2][i] / ref; float k = powf(r, lk.gam) / max(r, 1e-20f); float on = min(1.f, max(0.f, (i / 255.f * 1.25f - .10f) / .18f)); on *= on; LUT[0][i] = r * k * on; LUT[1][i] = g * k * on; LUT[2][i] = b * k * on; } }
static inline V lutv(int c, V t) { t = _mm512_min_ps(_mm512_max_ps(t, S1(0)), S1(255.f)); VI i = _mm512_cvttps_epi32(t); V f = t - _mm512_cvtepi32_ps(i); V a = _mm512_i32gather_ps(i, LUT[c], 4), b = _mm512_i32gather_ps(i, LUT[c] + 1, 4); return a + (b - a) * f; }
static float DS[257], DP[257];

// ---------- la lumière, sur une grille plus grossière (cases de Q) ----------
struct Low { int q = 4, nx, ny, nz; vector<float> s, p, e[3], fl[3], sun, amb; } lo;
static inline V smp(const float *f, V x, V y, V z, int nx, int ny, int nz) { // trilinéaire, grille basse
  x = _mm512_min_ps(_mm512_max_ps(x, S1(0)), S1(nx - 1.001f)); y = _mm512_min_ps(_mm512_max_ps(y, S1(0)), S1(ny - 1.001f)); z = _mm512_min_ps(_mm512_max_ps(z, S1(0)), S1(nz - 1.001f));
  VI i = _mm512_cvttps_epi32(x), j = _mm512_cvttps_epi32(y), k = _mm512_cvttps_epi32(z); V a = x - _mm512_cvtepi32_ps(i), b = y - _mm512_cvtepi32_ps(j), c = z - _mm512_cvtepi32_ps(k); int sy = nx * nz;
  VI q = _mm512_add_epi32(i, _mm512_mullo_epi32(_mm512_set1_epi32(nx), _mm512_add_epi32(k, _mm512_mullo_epi32(_mm512_set1_epi32(nz), j))));
  auto g = [&](int o) { return _mm512_i32gather_ps(q, f + o, 4); }; auto l = [](V p, V q, V t) { return p + (q - p) * t; };
  return l(l(l(g(0), g(1), a), l(g(nx), g(nx + 1), a), c), l(l(g(sy), g(sy + 1), a), l(g(sy + nx), g(sy + nx + 1), a), c), b); }
static inline V near1(const float *f, VI q) { return _mm512_i32gather_ps(q, f, 4); }
static float KS, KP; // extinction par mètre
static void light(int ND) {
  int Q = lo.q; lo.nx = vol.nx / Q; lo.ny = vol.ny / Q; lo.nz = vol.nz / Q; size_t n = (size_t)lo.nx * lo.ny * lo.nz; auto z0 = [&](vector<float> &v) { v.assign(n + 64, 0); }; z0(lo.s); z0(lo.p); z0(lo.sun); z0(lo.amb); for (int c = 0; c < 3; c++) { z0(lo.e[c]); z0(lo.fl[c]); }
  int m = 8 / Q;
#pragma omp parallel for schedule(dynamic, 64)
  for (size_t b = 0; b < vol.ids.size(); b++) { int id = vol.ids[b], i = id % vol.cx, k = (id / vol.cx) % vol.cz, j = id / vol.cx / vol.cz; for (int a = 0; a < m; a++) for (int c = 0; c < m; c++) for (int d = 0; d < m; d++) { float s = 0, p = 0, e[3] = {}; for (int y = 0; y < Q; y++) for (int z = 0; z < Q; z++) for (int x = 0; x < Q; x++) { uint32_t w = vol.d[(size_t)(i * 8 + d * Q + x) + (size_t)vol.nx * ((k * 8 + c * Q + z) + (size_t)vol.nz * (j * 8 + a * Q + y))]; float S = DS[w & 255]; s += S; p += DP[(w >> 16) & 255]; int t = (w >> 8) & 255; for (int o = 0; o < 3; o++) e[o] += S * LUT[o][t]; }
        size_t q = (size_t)(i * m + d) + (size_t)lo.nx * ((k * m + c) + (size_t)lo.nz * (j * m + a)); float w = 1.f / (Q * Q * Q); lo.s[q] = s * w; lo.p[q] = p * w; for (int o = 0; o < 3; o++) lo.e[o][q] = e[o] * w; } }
  vector<uint8_t> occ(n, 0); // cases utiles : le nuage et ses voisines
#pragma omp parallel for
  for (int j = 0; j < lo.ny; j++) for (int k = 0; k < lo.nz; k++) for (int i = 0; i < lo.nx; i++) { bool o = 0; for (int a = max(0, j - 1); a <= min(lo.ny - 1, j + 1) && !o; a++) for (int b = max(0, k - 1); b <= min(lo.nz - 1, k + 1) && !o; b++) for (int c = max(0, i - 1); c <= min(lo.nx - 1, i + 1); c++) { size_t q = c + (size_t)lo.nx * (b + (size_t)lo.nz * a); if (lo.s[q] + lo.p[q] > 1e-3f) { o = 1; break; } } occ[i + (size_t)lo.nx * (k + (size_t)lo.nz * j)] = o; }
  vector<array<float, 3>> D(ND); for (int i = 0; i < ND; i++) { float y = 1 - 2 * (i + .5f) / ND, r = sqrtf(1 - y * y), a = i * 2.39996323f; D[i] = {cosf(a) * r, y, sinf(a) * r}; }
  const V RAMP = _mm512_set_ps(15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0); const float hq = vol.h * Q; const int sy = lo.nx * lo.nz; const float *ls = lo.s.data(), *lp = lo.p.data();
#pragma omp parallel for collapse(2) schedule(dynamic, 8)
  for (int j = 0; j < lo.ny; j++) for (int k = 0; k < lo.nz; k++) for (int i = 0; i < lo.nx; i += 16) { size_t q = i + (size_t)lo.nx * (k + (size_t)lo.nz * j); bool any = 0; for (int e = 0; e < 16 && i + e < lo.nx; e++) any |= occ[q + e]; if (!any) continue;
    V px = S1(i) + RAMP, py = S1(j), pz = S1(k); V R = S1(0), G = S1(0), Bl = S1(0); uint32_t hsh = (uint32_t)(i * 73856093 ^ j * 19349663 ^ k * 83492791); float rot = (hsh % 1000) * .00628f, cr = cosf(rot), sr = sinf(rot), jt = ((hsh >> 10) % 997) / 997.f;
    for (int d = 0; d < ND; d++) { float dx = D[d][0] * cr - D[d][2] * sr, dz = D[d][0] * sr + D[d][2] * cr, dy = D[d][1]; V Tr = S1(1); float t = .45f + .5f * jt, st = 1;
      for (int s = 0; s < 34; s++) { V x = px + S1(dx * t + .5f), y = py + S1(dy * t + .5f), z = pz + S1(dz * t + .5f); MK in = _mm512_cmp_ps_mask(x, S1(0), _CMP_GE_OQ) & _mm512_cmp_ps_mask(x, S1(lo.nx), _CMP_LT_OQ) & _mm512_cmp_ps_mask(y, S1(0), _CMP_GE_OQ) & _mm512_cmp_ps_mask(y, S1(lo.ny), _CMP_LT_OQ) & _mm512_cmp_ps_mask(z, S1(0), _CMP_GE_OQ) & _mm512_cmp_ps_mask(z, S1(lo.nz), _CMP_LT_OQ); if (!in) break;
        VI id = _mm512_add_epi32(_mm512_cvttps_epi32(x), _mm512_mullo_epi32(_mm512_set1_epi32(lo.nx), _mm512_add_epi32(_mm512_cvttps_epi32(z), _mm512_mullo_epi32(_mm512_set1_epi32(lo.nz), _mm512_cvttps_epi32(y))))); id = _mm512_maskz_mov_epi32(in, id);
        auto g = [&](const float *f) { return _mm512_mask_i32gather_ps(S1(0), in, id, f, 4); }; V S = g(ls), Pp = g(lp); V k = (S * S1(KS) + Pp * S1(KP)) * S1(hq * st); V a = vexp(S1(0) - k);
        V em = Tr * S1(KS * hq * st); R = R + em * g(lo.e[0].data()); G = G + em * g(lo.e[1].data()); Bl = Bl + em * g(lo.e[2].data()); Tr = Tr * a; st = min(3.f, st * 1.10f); t += st; if (_mm512_reduce_max_ps(Tr) < .02f) break; } }
    float w = 1.f / ND; int c = min(16, lo.nx - i); MK m = c == 16 ? 0xffff : (1 << c) - 1; _mm512_mask_storeu_ps(&lo.fl[0][q], m, R * S1(w)); _mm512_mask_storeu_ps(&lo.fl[1][q], m, G * S1(w)); _mm512_mask_storeu_ps(&lo.fl[2][q], m, Bl * S1(w));
    // l'ombre propre : vers le soleil (ou la lune), et vers le ciel
    for (int e = 0; e < 2; e++) { float dx = e ? .15f : lk.sun[0], dy = e ? .97f : lk.sun[1], dz = e ? .1f : lk.sun[2]; V od = S1(0); float st = 1, t = .6f; for (int s = 0; s < 40; s++) { V x = px + S1(dx * t), y = py + S1(dy * t), z = pz + S1(dz * t); od = od + (smp(ls, x, y, z, lo.nx, lo.ny, lo.nz) * S1(KS) + smp(lp, x, y, z, lo.nx, lo.ny, lo.nz) * S1(KP * .6f)) * S1(hq * st); st = min(3.f, st * 1.06f); t += st; } _mm512_mask_storeu_ps(e ? &lo.amb[q] : &lo.sun[q], m, vexp(S1(0) - od * S1(e ? .45f : 1.f))); }
  }
  (void)sy;
}
// ---------- le détail fin : un bruit 3D qui se répète, quatre canaux ----------
static const int NN = 128; static vector<uint32_t> noiseT;
static void mkNoise() { // bruit à gradients (pas d'effet « tissé »), répété tous les 128 pas
  auto gd = [](int i, int j, int k, int s, float a, float b, float c) { uint32_t n = (uint32_t)i * 374761393u ^ (uint32_t)j * 668265263u ^ (uint32_t)k * 1274126177u ^ (uint32_t)s * 2246822519u; n = (n ^ (n >> 13)) * 1274126177u; n ^= n >> 16; return ((n & 1023) / 511.5f - 1) * a + (((n >> 10) & 1023) / 511.5f - 1) * b + (((n >> 20) & 1023) / 511.5f - 1) * c; };
  auto vn = [&](float x, float y, float z, int per, int s) { x += .37f + .21f * s; y += .61f; z += .23f; int i = floorf(x), j = floorf(y), k = floorf(z); float a = x - i, b = y - j, c = z - k; auto e = [](float t) { return t * t * t * (t * (t * 6 - 15) + 10); }; float A = e(a), B = e(b), C = e(c); auto w = [&](int v) { return ((v % per) + per) % per; }; auto H = [&](int p, int q, int r) { return gd(w(i + p), w(j + q), w(k + r), s, a - p, b - q, c - r); }; auto L = [](float p, float q, float t) { return p + (q - p) * t; }; return .5f + .85f * L(L(L(H(0, 0, 0), H(1, 0, 0), A), L(H(0, 1, 0), H(1, 1, 0), A), B), L(L(H(0, 0, 1), H(1, 0, 1), A), L(H(0, 1, 1), H(1, 1, 1), A), B), C); };
  noiseT.resize((size_t)NN * NN * NN);
#pragma omp parallel for
  for (int j = 0; j < NN; j++) for (int k = 0; k < NN; k++) for (int i = 0; i < NN; i++) { uint32_t o = 0; for (int c = 0; c < 4; c++) { float s = 0, a = .5f, tot = 0; for (int e = 0, p = 8; e < 4; e++, p *= 2) { float v = vn(i * p / (float)NN, j * p / (float)NN, k * p / (float)NN, p, c * 17 + e); if (c == 3) v = 1 - fabsf(2 * v - 1); s += a * v; tot += a; a *= .58f; } s /= tot; s = min(1.f, max(0.f, c == 3 ? (s - .25f) * 1.6f : (s - .5f) * 1.9f + .5f)); o |= (uint32_t)(s * 255) << (8 * c); } noiseT[i + NN * (k + (size_t)NN * j)] = o; } }
struct V4 { V a, b, c, d; };
static inline V4 tri8(const uint32_t *f, VI q, VI X, VI Z, VI Y, V a, V b, V c, int nch) { // 8 coins, octets séparés ; a : x, b : y, c : z
  const VI M = _mm512_set1_epi32(0x00ff00ff); __m512i g[8]; for (int e = 0; e < 8; e++) { VI o = q; if (e & 1) o = _mm512_add_epi32(o, X); if (e & 2) o = _mm512_add_epi32(o, Z); if (e & 4) o = _mm512_add_epi32(o, Y); g[e] = _mm512_i32gather_epi32(o, (const int *)f, 4); }
  V r[4]; for (int c0 = 0; c0 < nch; c0++) { V v[8]; for (int e = 0; e < 8; e++) v[e] = _mm512_cvtepi32_ps(_mm512_and_epi32(_mm512_srli_epi32(g[e], 8 * c0), _mm512_set1_epi32(255))); auto l = [](V p, V q, V t) { return p + (q - p) * t; }; r[c0] = l(l(l(v[0], v[1], a), l(v[2], v[3], a), c), l(l(v[4], v[5], a), l(v[6], v[7], a), c), b); } for (int c0 = nch; c0 < 4; c0++) r[c0] = S1(0); (void)M; return {r[0], r[1], r[2], r[3]}; }
static inline V4 nz(V x, V y, V z) { // x, y, z en cases de bruit
  V fx = _mm512_floor_ps(x), fy = _mm512_floor_ps(y), fz = _mm512_floor_ps(z); const VI m = _mm512_set1_epi32(NN - 1); VI i = _mm512_and_epi32(_mm512_cvtps_epi32(fx), m), j = _mm512_and_epi32(_mm512_cvtps_epi32(fy), m), k = _mm512_and_epi32(_mm512_cvtps_epi32(fz), m);
  VI one = _mm512_set1_epi32(1); VI X = _mm512_sub_epi32(_mm512_and_epi32(_mm512_add_epi32(i, one), m), i), Z = _mm512_slli_epi32(_mm512_sub_epi32(_mm512_and_epi32(_mm512_add_epi32(k, one), m), k), 7), Y = _mm512_slli_epi32(_mm512_sub_epi32(_mm512_and_epi32(_mm512_add_epi32(j, one), m), j), 14);
  VI q = _mm512_add_epi32(i, _mm512_add_epi32(_mm512_slli_epi32(k, 7), _mm512_slli_epi32(j, 14))); return tri8(noiseT.data(), q, X, Z, Y, x - fx, y - fy, z - fz, 4); }

struct Cam { float p[3], f[3], r[3], u[3], tx, ty; };
struct Img { int w, h; vector<float> c[5]; }; // R, V, B, alpha, distance × alpha
static void march(const Cam &cam, Img &im, int W, int Hh, int ss, float yaw, float mir, float seed, float ground, float scl) {
  // la caméra passe dans le repère du nuage : rotation (yaw), miroir, échelle
  auto X = [&](const float *v, float *o, bool pos) { float c = cosf(yaw), s = sinf(yaw), x = v[0] * mir, z = v[2]; o[0] = c * x - s * z; o[1] = v[1]; o[2] = s * x + c * z; if (pos) for (int e = 0; e < 3; e++) o[e] /= scl; };
  float P[3], Fw[3], Ri[3], Up[3]; X(cam.p, P, 1); X(cam.f, Fw, 0); X(cam.r, Ri, 0); X(cam.u, Up, 0);
  const float h = vol.h, ox = vol.nx * h / 2, oz = vol.nz * h / 2; const float bmx = vol.nx * h, bmy = vol.ny * h, bmz = vol.nz * h; P[0] += ox; P[2] += oz; P[1] -= ground / scl;
  im.w = W; im.h = Hh; for (auto &c : im.c) c.assign((size_t)W * Hh, 0); const int cx = vol.cx, cz = vol.cz; const uint32_t *D = vol.d.data(); const VI Xo = _mm512_set1_epi32(1), Zo = _mm512_set1_epi32(vol.nx), Yo = _mm512_set1_epi32(vol.nx * vol.nz);
  // le détail suit le nuage : il monte et s'étire avec lui
  float tm = vol.t, grow = 1.f; { grow = powf(max(.15f, vol.top / (bmy * .5f)), .75f); } float rise = vol.top * .52f; float nsc = NN / (bmx * .30f * grow); // cases de bruit par mètre
  const float amp = h * 1.9f * lk.det;
  vector<uint8_t> tmp;
#pragma omp parallel for schedule(dynamic, 2)
  for (int ty = 0; ty < (Hh + 3) / 4; ty++) for (int tx = 0; tx < (W + 3) / 4; tx++) { // paquets de 4 × 4 pixels
    V aR = S1(0), aG = S1(0), aB = S1(0), aA = S1(0), aD = S1(0);
    for (int s = 0; s < ss; s++) { float sx = (s + .5f) / ss, syy = fmodf(s * .618034f + .5f, 1.f); alignas(64) float ux[16], uy[16], jt[16]; for (int e = 0; e < 16; e++) { int x = tx * 4 + e % 4, y = ty * 4 + e / 4; ux[e] = ((x + sx) / W * 2 - 1) * cam.tx; uy[e] = (1 - (y + syy) / Hh * 2) * cam.ty; jt[e] = fmodf(52.9829189f * fmodf(.06711056f * x + .00583715f * y, 1.f) + s * .618034f + seed, 1.f); }
      V a = _mm512_load_ps(ux), b = _mm512_load_ps(uy); V dx = S1(Fw[0]) + a * S1(Ri[0]) + b * S1(Up[0]), dy = S1(Fw[1]) + a * S1(Ri[1]) + b * S1(Up[1]), dz = S1(Fw[2]) + a * S1(Ri[2]) + b * S1(Up[2]); V il = _mm512_rsqrt14_ps(dx * dx + dy * dy + dz * dz); dx = dx * il; dy = dy * il; dz = dz * il;
      auto inv = [](V v) { V s = _mm512_abs_ps(v); return _mm512_div_ps(S1(1), _mm512_mask_blend_ps(_mm512_cmp_ps_mask(s, S1(1e-6f), _CMP_LT_OQ), v, S1(1e-6f))); }; V ix = inv(dx), iy = inv(dy), iz = inv(dz);
      auto sl = [&](V i, float p, float lo, float hi, V &t0, V &t1) { V a = (S1(lo) - S1(p)) * i, b = (S1(hi) - S1(p)) * i; t0 = _mm512_max_ps(t0, _mm512_min_ps(a, b)); t1 = _mm512_min_ps(t1, _mm512_max_ps(a, b)); }; V t0 = S1(0), t1 = S1(1e9f); sl(ix, P[0], h * 2, bmx - h * 3, t0, t1); sl(iy, P[1], h * .5f, bmy - h * 3, t0, t1); sl(iz, P[2], h * 2, bmz - h * 3, t0, t1);
      MK on = _mm512_cmp_ps_mask(t0, t1, _CMP_LT_OQ); if (!on) continue; const float st0 = h * .9f; V t = t0 + _mm512_load_ps(jt) * S1(st0); V Tr = S1(1), R = S1(0), G = S1(0), Bl = S1(0), Dp = S1(0); V mu = dx * S1(lk.sun[0]) + dy * S1(lk.sun[1]) + dz * S1(lk.sun[2]); (void)mu;
      for (int it = 0; it < 4000 && on; it++) {
        V x = S1(P[0]) + dx * t, y = S1(P[1]) + dy * t, z = S1(P[2]) + dz * t; V gx = x * S1(1 / h) - S1(.5f), gy = y * S1(1 / h) - S1(.5f), gz = z * S1(1 / h) - S1(.5f);
        VI bi = _mm512_srli_epi32(_mm512_cvttps_epi32(x * S1(1 / h)), 3), bj = _mm512_srli_epi32(_mm512_cvttps_epi32(y * S1(1 / h)), 3), bk = _mm512_srli_epi32(_mm512_cvttps_epi32(z * S1(1 / h)), 3); VI bq = _mm512_maskz_add_epi32(on, bi, _mm512_mullo_epi32(_mm512_set1_epi32(cx), _mm512_add_epi32(bk, _mm512_mullo_epi32(_mm512_set1_epi32(cz), bj))));
        VI ds = _mm512_and_epi32(_mm512_i32gather_epi32(bq, (const int *)vol.dist.data(), 1), _mm512_set1_epi32(255)); MK oc = on & _mm512_cmpeq_epi32_mask(ds, _mm512_setzero_si512()); V stp = _mm512_mask_blend_ps(oc, _mm512_cvtepi32_ps(ds) * S1(8 * h) , S1(st0));
        if (oc) {
          // le détail : on déplace un peu le point de lecture
          V nx0 = (x - S1(ox)) * S1(nsc), ny0 = (y - S1(rise)) * S1(nsc), nz0 = (z - S1(oz)) * S1(nsc); V4 n = nz(nx0 * S1(.80f) + ny0 * S1(.36f) + nz0 * S1(.48f), nx0 * S1(-.42f) + ny0 * S1(.907f) + nz0 * S1(.02f), nx0 * S1(-.43f) + ny0 * S1(-.218f) + nz0 * S1(.877f)); const V hf = S1(127.5f), k = S1(amp / h / 127.5f); gx = gx + (n.a - hf) * k; gy = _mm512_max_ps(gy + (n.b - hf) * k, S1(0)); gz = gz + (n.c - hf) * k; gx = _mm512_min_ps(_mm512_max_ps(gx, S1(0)), S1(vol.nx - 2)); gz = _mm512_min_ps(_mm512_max_ps(gz, S1(0)), S1(vol.nz - 2)); gy = _mm512_min_ps(gy, S1(vol.ny - 2));
          VI i = _mm512_cvttps_epi32(gx), j = _mm512_cvttps_epi32(gy), kk = _mm512_cvttps_epi32(gz); VI q = _mm512_maskz_add_epi32(oc, i, _mm512_mullo_epi32(Zo, _mm512_add_epi32(kk, _mm512_mullo_epi32(_mm512_set1_epi32(vol.nz), j))));
          V4 c = tri8(D, q, Xo, Zo, Yo, gx - _mm512_cvtepi32_ps(i), gy - _mm512_cvtepi32_ps(j), gz - _mm512_cvtepi32_ps(kk), 3);
          V S = c.a * S1(1 / 255.f), Pw = c.c * S1(1 / 255.f); S = S * S * S1(4.f); Pw = Pw * Pw * S1(2.f); V bil = n.d * S1(1 / 255.f); // le bruit creuse les bords
          S = _mm512_max_ps(S1(0), S - S1(.10f * lk.detT) * (S1(1) - bil) * vexp(S * S1(-1.2f))); { V ex = _mm512_min_ps(x, S1(bmx) - x), ez = _mm512_min_ps(z, S1(bmz) - z); V ed = _mm512_min_ps(ex, ez) * S1(1.f / (bmx * .11f)) - S1(.85f); Pw = Pw * _mm512_min_ps(_mm512_max_ps(ed, S1(0)), S1(1)); } /* la neige s'efface avant le bord du calcul */ Pw = _mm512_max_ps(S1(0), Pw * (S1(.45f) + bil * S1(1.1f)) - S1(.02f)); V Tt = c.b * (S1(1.f - .14f * lk.detT) + bil * S1(.28f * lk.detT));
          V sa = S * S1(KS), sp = Pw * S1(KP), sg = sa + sp; MK hit = oc & _mm512_cmp_ps_mask(sg, S1(1e-4f), _CMP_GT_OQ);
          if (hit) { V od = sg * stp; V al = S1(1) - vexp(S1(0) - od); al = _mm512_maskz_mov_ps(hit, al); V isg = _mm512_div_ps(S1(1), _mm512_max_ps(sg, S1(1e-5f)));
            float qh = 1 / (h * lo.q); V lx = x * S1(qh) - S1(.5f), ly = y * S1(qh) - S1(.5f), lz = z * S1(qh) - S1(.5f); V sn = smp(lo.sun.data(), lx, ly, lz, lo.nx, lo.ny, lo.nz), am = smp(lo.amb.data(), lx, ly, lz, lo.nx, lo.ny, lo.nz); V sc = (sa * S1(lk.alb) + sp * S1(.96f)) * isg, ab = sa * isg; V up = _mm512_min_ps(y * S1(1.f / (vol.top + 1)), S1(1));
            auto ch = [&](int o) { V fire = smp(lo.fl[o].data(), lx, ly, lz, lo.nx, lo.ny, lo.nz); V e = lutv(o, Tt) * ab; V sk = S1(lk.sunC[o]) * sn + (S1(lk.skyC[o]) * up + S1(lk.gndC[o]) * (S1(1) - up)) * (S1(.25f) + S1(.75f) * am); return e * S1(lk.expo) + sc * (fire * S1(lk.fireK * lk.expo) + sk); };
            V w = Tr * al; R = R + w * ch(0); G = G + w * ch(1); Bl = Bl + w * ch(2); Dp = Dp + w * t; Tr = Tr * (S1(1) - al); } }
        t = _mm512_mask_add_ps(t, on, t, stp); on &= _mm512_cmp_ps_mask(t, t1, _CMP_LT_OQ) & _mm512_cmp_ps_mask(Tr, S1(.004f), _CMP_GT_OQ);
      }
      aR = aR + R; aG = aG + G; aB = aB + Bl; aA = aA + S1(1) - Tr; aD = aD + Dp * S1(scl);
    }
    alignas(64) float o[5][16]; _mm512_store_ps(o[0], aR); _mm512_store_ps(o[1], aG); _mm512_store_ps(o[2], aB); _mm512_store_ps(o[3], aA); _mm512_store_ps(o[4], aD);
    for (int e = 0; e < 16; e++) { int x = tx * 4 + e % 4, y = ty * 4 + e / 4; if (x >= W || y >= Hh) continue; for (int c = 0; c < 5; c++) im.c[c][x + (size_t)W * y] = o[c][e] / ss; }
  }
  (void)tm;
}
static void ppm(const Img &im, const char *fn, float bg[3]) { FILE *f = fopen(fn, "wb"); fprintf(f, "P6 %d %d 255\n", im.w, im.h); vector<uint8_t> o(im.w * im.h * 3); auto ac = [](float x) { x = max(0.f, x); return min(1.f, x * (2.51f * x + .03f) / (x * (2.43f * x + .59f) + .14f)); }; for (int i = 0; i < im.w * im.h; i++) for (int c = 0; c < 3; c++) o[i * 3 + c] = 255 * powf(ac(im.c[c][i] + bg[c] * (1 - im.c[3][i])), 1 / 2.2f); fwrite(o.data(), 1, o.size(), f); fclose(f); }
// sortie pour la page : demi-flottants RVBA + distance, recadrés à la partie utile ; en-tête : W, H, x0, y0, w, h
static void raw(const Img &im, const char *fn) { int x0 = im.w, x1 = 0, y0 = im.h, y1 = 0; for (int y = 0; y < im.h; y++) for (int x = 0; x < im.w; x++) if (im.c[3][x + (size_t)im.w * y] > .001f || im.c[0][x + (size_t)im.w * y] > .001f) { x0 = min(x0, x); x1 = max(x1, x + 1); y0 = min(y0, y); y1 = max(y1, y + 1); } if (x1 <= x0) { x0 = y0 = 0; x1 = y1 = 4; } int w = x1 - x0, hh = y1 - y0; w = (w + 1) / 2 * 2; if (x0 + w > im.w) x0 = im.w - w; vector<uint16_t> o((size_t)w * hh * 5); auto H = [](float v) { return (uint16_t)_cvtss_sh(v, 0); };
  for (int y = 0; y < hh; y++) for (int x = 0; x < w; x++) { size_t q = (x + x0) + (size_t)im.w * (y + y0), p = (size_t)(x + w * y); float a = im.c[3][q]; for (int c = 0; c < 4; c++) o[p * 4 + c] = H(im.c[c][q]); o[(size_t)w * hh * 4 + p] = H(a > 1e-4f ? im.c[4][q] / a : 9999.f); } FILE *f = fopen(fn, "wb"); int hd[8] = {im.w, im.h, x0, y0, w, hh, 0, 0}; fwrite(hd, 4, 8, f); fwrite(o.data(), 2, o.size(), f); fclose(f); }

// une ligne : clé=valeur séparées par des espaces ; les tableaux avec des virgules
int main(int ac, char **av) {
  setvbuf(stdout, 0, _IOLBF, 0); mkNoise(); ifstream in(av[1]); string ln, cur; double T0 = now(); int n = 0; string lastL;
  while (getline(in, ln)) { if (ln.empty() || ln[0] == '#') continue; map<string, string> m; stringstream ss(ln); string kv; while (ss >> kv) { size_t e = kv.find('='); m[kv.substr(0, e)] = kv.substr(e + 1); }
    auto f = [&](const char *k, float d) { return m.count(k) ? strtof(m[k].c_str(), 0) : d; }; auto arr = [&](const char *k, float *o, int n) { if (!m.count(k)) return; stringstream s(m[k]); string x; for (int i = 0; i < n && getline(s, x, ','); i++) o[i] = strtof(x.c_str(), 0); };
    if (FILE *t = fopen(m["out"].c_str(), "rb")) { fclose(t); if (!m.count("force")) continue; }
    lk = Look(); lk.expo = f("expo", 1); lk.ks = f("ks", 1); lk.kp = f("kp", 1); lk.alb = f("alb", lk.alb); lk.tmin = f("tmin", lk.tmin); lk.tmax = f("tmax", lk.tmax); lk.gam = f("gam", lk.gam); lk.det = f("det", 1); lk.detT = f("detT", 1); lk.fireK = f("fireK", 1); arr("sun", lk.sun, 3); arr("sunC", lk.sunC, 3); arr("skyC", lk.skyC, 3); arr("gndC", lk.gndC, 3);
    float scl = f("scl", 1); // les couleurs sont données dans l'espace du monde : on tourne le soleil comme la caméra
    float yaw = f("yaw", 0), mir = f("mir", 1); { float c = cosf(yaw), s = sinf(yaw), x = lk.sun[0] * mir, z = lk.sun[2]; lk.sun[0] = c * x - s * z; lk.sun[2] = s * x + c * z; }
    lut(); for (int i = 0; i < 257; i++) { DS[i] = i * i / 65025.f * 4; DP[i] = i * i / 65025.f * 2; }
    double t0 = now(); if (m["vol"] != cur) { if (!load(m["vol"].c_str())) { printf("absent : %s\n", m["vol"].c_str()); continue; } cur = m["vol"]; lastL = ""; vol.top = 0; for (int id : vol.ids) vol.top = max(vol.top, (id / vol.cx / vol.cz + 1) * 8 * vol.h); }
    KS = lk.ks * f("dens", 1.6f); KP = lk.kp * f("densP", .6f); double t1 = now(); string lkey = m["vol"] + m["yaw"] + m["mir"] + m["ks"] + m["gam"]; if (lkey != lastL) { light((int)f("nd", 48)); lastL = lkey; } double t2 = now();
    Cam c; arr("pos", c.p, 3); arr("fwd", c.f, 3); arr("right", c.r, 3); arr("up", c.u, 3); float wh[2] = {1080, 1920}, tn[2]; arr("wh", wh, 2); arr("tan", tn, 2); c.tx = tn[0]; c.ty = tn[1]; float at[3] = {0, 0, 0}; arr("at", at, 3); for (int e = 0; e < 3; e++) if (e != 1) c.p[e] -= at[e];
    Img im; march(c, im, wh[0], wh[1], (int)f("ss", 4), yaw, mir, f("seed", 0), at[1], scl); double t3 = now(); string out = m["out"]; if (out.size() > 4 && out.substr(out.size() - 4) == ".ppm") { float bg[3] = {.01f, .015f, .03f}; arr("bg", bg, 3); ppm(im, out.c_str(), bg); } else { raw(im, (out + ".tmp").c_str()); rename((out + ".tmp").c_str(), out.c_str()); }
    n++; if (n < 4 || n % 20 == 0) printf("%s : lecture %.2f, lumière %.2f, rayons %.2f s ; %d images en %.0f s\n", out.c_str(), t1 - t0, t2 - t1, t3 - t2, n, now() - T0); }
}
