#pragma once
#include "world.h"
#include <map>
#include <array>
static void flatDraw(Img &o, const float *s, const float *f, int v, float t) { for (auto &c : o.d) c = V3(.5f); }
static void wipe(const float *f, int W, int H, vector<uint8_t> &m, vector<float> &e) { float k = W / 1080.f, R = 2300 * powf(f[9], 1.35f) * k; e.assign(m.size(), 0.f); for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { float d = hypotf(x - f[10] * k, y - f[11] * k) - R; m[(size_t)y * W + x] = d < 0; e[(size_t)y * W + x] = d / k; } }
static void wipeMix(const float *f, int W, int H, const vector<uint8_t> &m, const vector<float> &e, const Img &A, Img &B) { for (size_t i = 0; i < m.size(); i++) if (!m[i]) B.d[i] = A.d[i]; }
