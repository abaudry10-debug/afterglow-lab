// Le relief du clip « Every bomb » : un lac gelé au creux de montagnes, creusées par des gouttes d'eau (érosion hydraulique).
// Compiler : g++ -O3 -march=native -ffast-math -fopenmp relief.cpp -o relief ; lancer : ./relief ../relief.bin
// Sortie : 2048 × 2048 hauteurs (uint16, 0 → 0 m, 65535 → 1000 m), 2,5 m par case, le chien est au point (0, 0).
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <vector>
#include <algorithm>
using namespace std;
static const int N = 2048; static const float C = 2.5f, OX = -1500, OZ = -3300; // coin de la carte dans le monde : la vue va de -z à +x
static inline uint32_t hs(int x, int y) { uint32_t n = (uint32_t)x * 374761393u ^ (uint32_t)y * 668265263u; n = (n ^ (n >> 13)) * 1274126177u; return n ^ (n >> 16); }
static float vn(float x, float y) { int i = floorf(x), j = floorf(y); float a = x - i, b = y - j; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); auto H = [](int i, int j) { return hs(i, j) / 4294967296.f; }; float p = H(i, j) + (H(i + 1, j) - H(i, j)) * a, q = H(i, j + 1) + (H(i + 1, j + 1) - H(i, j + 1)) * a; return p + (q - p) * b; }
static float fbm(float x, float y, int o) { float s = 0, a = .5f; for (int i = 0; i < o; i++) { s += a * vn(x, y); float X = 1.6f * x + 1.2f * y + 3.1f; y = -1.2f * x + 1.6f * y + 7.7f; x = X; a *= .5f; } return s; }
static float ridge(float x, float y, int o) { float s = 0, a = .5f, w = 1; for (int i = 0; i < o; i++) { float n = 1 - fabsf(2 * vn(x, y) - 1); n *= n * w; s += a * n; w = min(1.f, max(0.f, n * 1.9f)); float X = 1.62f * x + 1.2f * y + 3.1f; y = -1.2f * x + 1.62f * y + 7.7f; x = X; a *= .5f; } return s; }
static float sm(float v) { v = min(1.f, max(0.f, v)); return v * v * (3 - 2 * v); }
// distance signée au bord du lac (négative dedans) ; le rivage passe juste devant Pixel
float lake(float x, float z) { float dx = x - 152, dz = z + 60, a = atan2f(dz, dx), r = sqrtf(dx * dx + dz * dz * 1.0f); float R = 162 + 26 * sinf(a * 2 + .6f) + 15 * sinf(a * 3 + 2.1f) + 9 * sinf(a * 5 + 1.f) + 14 * (fbm(x * .02f + 9, z * .02f, 3) - .45f); 
  float a0 = atan2f(60, -152), R0 = 162 + 26 * sinf(a0 * 2 + .6f) + 15 * sinf(a0 * 3 + 2.1f) + 9 * sinf(a0 * 5 + 1.f), r0 = sqrtf(152 * 152 + 60 * 60.f); return r - R - (r0 - R0) * expf(-(x * x + z * z) / (90 * 90.f)) + 0; }
int main(int ac, char **av) {
  vector<float> h((size_t)N * N);
#pragma omp parallel for
  for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) { float x = OX + i * C, z = OZ + j * C, d = lake(x, z); float wx = 160 * (fbm(x * .0012f + 4, z * .0012f, 3) - .5f), wz = 160 * (fbm(x * .0012f, z * .0012f + 8, 3) - .5f);
    float e = max(0.f, d); float shore = sm(e / 30) * 1.6f + e * .035f + 9 * sm((e - 20) / 260) * fbm(x * .012f, z * .012f, 4); float az = atan2f(z + 60, x - 152); // vers la caméra finale (+x) un col plus bas laisse voir le ciel
    float gate = 1 - .45f * expf(-powf((az - .0f) / .34f, 2)); float m = sm((e - 170) / 1150); float r = ridge((x + wx) * .00118f + 1.7f, (z + wz) * .00118f + 5.2f, 9); float b = fbm(x * .0009f + 2, z * .0009f + 6, 3);
    h[i + (size_t)N * j] = d < 0 ? -2 : shore + m * gate * (60 + 760 * powf(r, 1.35f) * (.55f + .9f * b)); }
  // érosion : des gouttes descendent, creusent et déposent
  uint32_t rs = 4242; auto rnd = [&]() { rs = rs * 1664525u + 1013904223u; return (rs >> 8) / 16777216.f; };
  const int DR = 2600000; const float inert = .05f, cap = 5.f, dep = .3f, ero = .32f, evap = .012f;
  for (int n = 0; n < DR; n++) { float x = 3 + rnd() * (N - 7), y = 3 + rnd() * (N - 7), dx = 0, dy = 0, sp = 1, w = 1, sed = 0; if (h[(int)x + (size_t)N * (int)y] < 12) continue;
    for (int l = 0; l < 70; l++) { int i = x, j = y; float u = x - i, v = y - j; float *p = &h[i + (size_t)N * j]; float a = p[0], b = p[1], c = p[N], d = p[N + 1]; float gx = ((b - a) * (1 - v) + (d - c) * v) / C, gy = ((c - a) * (1 - u) + (d - b) * u) / C, H = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
      dx = dx * inert - gx * (1 - inert); dy = dy * inert - gy * (1 - inert); float L = sqrtf(dx * dx + dy * dy); if (L < 1e-5f) break; dx /= L; dy /= L; float X = x + dx, Y = y + dy; if (X < 2 || Y < 2 || X > N - 4 || Y > N - 4) break; int I = X, J = Y; float U = X - I, V = Y - J; float *q = &h[I + (size_t)N * J]; float H2 = q[0] * (1 - U) * (1 - V) + q[1] * U * (1 - V) + q[N] * (1 - U) * V + q[N + 1] * U * V; float dh = H2 - H; if (H2 < 6) break;
      float cc = max(-dh / C, .01f) * sp * w * cap; if (sed > cc || dh > 0) { float s = dh > 0 ? min(dh, sed) : (sed - cc) * dep; sed -= s; p[0] += s * (1 - u) * (1 - v); p[1] += s * u * (1 - v); p[N] += s * (1 - u) * v; p[N + 1] += s * u * v; }
      else { float s = min((cc - sed) * ero, -dh); sed += s; float tw = 0, W[25]; for (int b2 = -2; b2 <= 2; b2++) for (int a2 = -2; a2 <= 2; a2++) { float t = max(0.f, 2.3f - hypotf(a2 - u, b2 - v)); W[(b2 + 2) * 5 + a2 + 2] = t; tw += t; } for (int b2 = -2; b2 <= 2; b2++) for (int a2 = -2; a2 <= 2; a2++) p[a2 + (long)N * b2] -= s * W[(b2 + 2) * 5 + a2 + 2] / tw; }
      sp = sqrtf(max(.0f, sp * sp - dh * .35f)); w *= 1 - evap; x = X; y = Y; } }
  // les éboulis : on adoucit au-delà d'une pente donnée
  for (int it = 0; it < 6; it++) { vector<float> g = h;
#pragma omp parallel for
    for (int j = 1; j < N - 1; j++) for (int i = 1; i < N - 1; i++) { size_t q = i + (size_t)N * j; if (g[q] < 8) continue; float s = 0; for (int o : {1, -1, N, -N}) { float d = g[q + o] - g[q], m = 1.35f * C; if (d > m) s += (d - m) * .18f; else if (d < -m) s += (d + m) * .18f; } h[q] = g[q] + s; } }
  vector<uint16_t> o((size_t)N * N); float mx = 0; for (size_t i = 0; i < o.size(); i++) { mx = max(mx, h[i]); o[i] = min(65535.f, max(0.f, (h[i] + 5) / 1000 * 65535)); } printf("plus haut : %.0f m\n", mx);
  FILE *f = fopen(ac > 1 ? av[1] : "relief.bin", "wb"); fwrite(o.data(), 2, o.size(), f); fclose(f);
  // aperçu ombré
  f = fopen("/tmp/relief.pgm", "wb"); fprintf(f, "P5 %d %d 255\n", N / 2, N / 2); for (int j = 0; j < N; j += 2) for (int i = 0; i < N; i += 2) { size_t q = i + (size_t)N * j; float gx = i && i < N - 1 ? (h[q + 1] - h[q - 1]) / (2 * C) : 0, gy = j && j < N - 1 ? (h[q + N] - h[q - N]) / (2 * C) : 0; float l = (gx * .6f + gy * .5f + .62f) / sqrtf(1 + gx * gx + gy * gy); fputc(h[q] < 0 ? 30 : (int)min(255.f, max(0.f, l * 255)), f); } fclose(f);
}
