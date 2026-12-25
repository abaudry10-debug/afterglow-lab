// Vecteurs, bruits, hasard : la boîte à outils du moteur « Every wave ».
#pragma once
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <algorithm>
#include <functional>
#include <string>
#include <vector>
#include <omp.h>
using namespace std;
struct V3 { float x = 0, y = 0, z = 0; V3() {} V3(float a) : x(a), y(a), z(a) {} V3(float a, float b, float c) : x(a), y(b), z(c) {} float &operator[](int i) { return (&x)[i]; } float operator[](int i) const { return (&x)[i]; } };
static inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; } static inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; } static inline V3 operator*(V3 a, V3 b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline V3 operator*(V3 a, float s) { return {a.x * s, a.y * s, a.z * s}; } static inline V3 operator*(float s, V3 a) { return a * s; } static inline V3 operator-(V3 a) { return {-a.x, -a.y, -a.z}; } static inline V3 &operator+=(V3 &a, V3 b) { a = a + b; return a; } static inline V3 &operator*=(V3 &a, V3 b) { a = a * b; return a; }
static inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; } static inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; } static inline float len(V3 a) { return sqrtf(dot(a, a)); } static inline V3 norm(V3 a) { float l = len(a); return l > 1e-20f ? a * (1 / l) : V3(0, 1, 0); }
static inline float clampf(float v, float a = 0, float b = 1) { return v < a ? a : v > b ? b : v; } static inline float lerp(float a, float b, float u) { return a + (b - a) * u; } static inline V3 lerp(V3 a, V3 b, float u) { return a + (b - a) * u; }
static inline float ss(float a, float b, float v) { v = clampf((v - a) / (b - a)); return v * v * (3 - 2 * v); } static inline V3 expv(V3 a) { return {expf(a.x), expf(a.y), expf(a.z)}; } static inline float lum(V3 c) { return .2126f * c.x + .7152f * c.y + .0722f * c.z; }
static inline V3 hexc(uint32_t h) { auto f = [](int v) { return powf(v / 255.f, 2.2f); }; return {f(h >> 16 & 255), f(h >> 8 & 255), f(h & 255)}; }
static inline uint32_t hsh(uint32_t n) { n = (n ^ (n >> 16)) * 0x7feb352du; n = (n ^ (n >> 15)) * 0x846ca68bu; return n ^ (n >> 16); }
static inline uint32_t hs2(int x, int y) { return hsh((uint32_t)x * 374761393u + (uint32_t)y * 668265263u); } static inline uint32_t hs3(int x, int y, int z) { return hsh((uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)z * 2147483647u + 0x9e3779b9u * (uint32_t)z); }
static inline float u01(uint32_t h) { return (h >> 8) * (1.f / 16777216.f); } static inline float h1(int i, int s = 0) { return u01(hs2(i, s * 7919 + 13)); }
static inline int ifl(float x) { int i = (int)x; return i - (x < i); } static inline float q5(float t) { return t * t * t * (t * (t * 6 - 15) + 10); }
// bruit de gradient 2D et 3D, valeurs environ dans [-1, 1]
static inline float gr2(uint32_t h, float x, float y) { static const float G[16][2] = {{1, 0}, {.924f, .383f}, {.707f, .707f}, {.383f, .924f}, {0, 1}, {-.383f, .924f}, {-.707f, .707f}, {-.924f, .383f}, {-1, 0}, {-.924f, -.383f}, {-.707f, -.707f}, {-.383f, -.924f}, {0, -1}, {.383f, -.924f}, {.707f, -.707f}, {.924f, -.383f}}; h >>= 7; return G[h & 15][0] * x + G[h & 15][1] * y; }
static inline float n2(float x, float y) { int i = ifl(x), j = ifl(y); float a = x - i, b = y - j, u = q5(a), v = q5(b); return 1.5f * lerp(lerp(gr2(hs2(i, j), a, b), gr2(hs2(i + 1, j), a - 1, b), u), lerp(gr2(hs2(i, j + 1), a, b - 1), gr2(hs2(i + 1, j + 1), a - 1, b - 1), u), v); }
static inline float gr3(uint32_t h, float x, float y, float z) { h >>= 9; h &= 15; float u = h < 8 ? x : y, v = h < 4 ? y : (h == 12 || h == 14) ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); }
static inline float n3(float x, float y, float z) { int i = ifl(x), j = ifl(y), k = ifl(z); float a = x - i, b = y - j, c = z - k, u = q5(a), v = q5(b), w = q5(c); auto L = [&](int dk) { return lerp(lerp(gr3(hs3(i, j, k + dk), a, b, c - dk), gr3(hs3(i + 1, j, k + dk), a - 1, b, c - dk), u), lerp(gr3(hs3(i, j + 1, k + dk), a, b - 1, c - dk), gr3(hs3(i + 1, j + 1, k + dk), a - 1, b - 1, c - dk), u), v); }; return lerp(L(0), L(1), w); }
static inline float fbm2(float x, float y, int o, float g = .5f) { float s = 0, a = .5f; for (int i = 0; i < o; i++) { s += a * n2(x, y); float X = 1.62f * x + 1.18f * y + 3.1f; y = -1.18f * x + 1.62f * y + 7.7f; x = X; a *= g; } return s; }
static inline float fbm3(float x, float y, float z, int o, float g = .5f) { float s = 0, a = .5f; for (int i = 0; i < o; i++) { s += a * n3(x, y, z); float X = 1.62f * x + 1.18f * z + 3.1f, Z = -1.18f * x + 1.62f * z + 7.7f; y = y * 2.01f + 1.3f; x = X; z = Z; a *= g; } return s; }
// cellules de Voronoï : distance au bord entre les deux graines les plus proches
static inline float edge2(float x, float y, float *f1 = nullptr) { int i = ifl(x), j = ifl(y); float d1 = 9, d2 = 9; for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) { uint32_t h = hs2(i + a, j + b); float u = i + a + .5f + .86f * ((h & 1023) / 1023.f - .5f) - x, v = j + b + .5f + .86f * ((h >> 10 & 1023) / 1023.f - .5f) - y, d = u * u + v * v; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } d1 = sqrtf(d1); d2 = sqrtf(d2); if (f1) *f1 = d1; return d2 - d1; }
struct Rng { uint32_t s; int q = 0, nq = 1; float str() { return (q + (*this)()) / nq; } Rng(uint32_t a) : s(hsh(a * 2654435761u + 77)) {} float operator()() { s = s * 1664525u + 1013904223u; return u01(hsh(s)); } };
struct Img { int w = 0, h = 0; vector<V3> d; Img() {} Img(int a, int b) : w(a), h(b), d((size_t)a * b) {} V3 &at(int x, int y) { return d[(size_t)y * w + x]; } const V3 &at(int x, int y) const { return d[(size_t)y * w + x]; } V3 bil(float x, float y) const { x = clampf(x - .5f, 0, w - 1.001f); y = clampf(y - .5f, 0, h - 1.001f); int i = x, j = y; float a = x - i, b = y - j; return lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b); } };
