// La vague : le profil calculé par breaker.cpp, balayé le long de la crête. Chaque tranche en est à un instant différent (elle déferle de proche en proche).
#pragma once
#include "base.h"
struct Node { float X, Y, a, u, v; };
struct Prof {
  static const int M = 1024; int nt = 0; vector<float> T, tipJ; vector<Node> d; vector<Node> end; float tE = 0; static constexpr float J0 = 480, J1 = 770;
  const Node *at(int k) const { return &d[(size_t)k * M]; }
  void load(const char *p) { FILE *f = fopen(p, "rb"); if (!f) { fprintf(stderr, "%s manque\n", p); exit(1); } int h[2]; if (fread(h, 4, 2, f) != 2) exit(1); nt = h[0]; T.resize(nt); d.resize((size_t)nt * M); for (int k = 0; k < nt; k++) if (fread(&T[k], 4, 1, f) != 1 || fread(&d[(size_t)k * M], sizeof(Node), M, f) != (size_t)M) exit(1); fclose(f); nt -= 2; tE = T[nt - 1]; // les deux derniers instants (contact) sont bruités
    end.assign(at(nt - 1), at(nt - 1) + M); const Node *q = at(nt - 6); for (int j = 0; j < M; j++) { end[j].u = q[j].u; end[j].v = q[j].v; }
    tipJ.resize(nt); for (int k = 0; k < nt; k++) { const Node *p = at(k); int t = -1; for (int j = 300; j < M - 1; j++) if (p[j + 1].X < p[j].X) { t = j; break; } tipJ[k] = t; } int first = 0; while (tipJ[first] < 0) first++; for (int k = 0; k < first; k++) tipJ[k] = tipJ[first]; for (int q = 0; q < 12; q++) { auto g = tipJ; for (int k = 1; k < nt - 1; k++) g[k] = .25f * (tipJ[k - 1] + 2 * tipJ[k] + tipJ[k + 1]); tipJ = g; } }
  int find(float t, float &f) const { int a = 0, b = nt - 1; while (b - a > 1) { int m = (a + b) / 2; (T[m] <= t ? a : b) = m; } f = clampf((t - T[a]) / (T[b] - T[a])); return a; }
  float tip(float t) const { float f; int k = find(min(t, tE), f); return lerp(tipJ[k], tipJ[k + 1], f); }
  // une tranche complète à l'instant tau ; après le contact, le jet retombe en chute libre, puis tout devient un rouleau d'écume
  void column(float tau, Node *o) const { float f; int k = find(min(tau, tE), f); const Node *p = at(k), *q = at(k + 1); if (tau <= tE) { for (int j = 0; j < M; j++) { o[j].X = lerp(p[j].X, q[j].X, f); o[j].Y = lerp(p[j].Y, q[j].Y, f); o[j].a = lerp(p[j].a, q[j].a, f); o[j].u = lerp(p[j].u, q[j].u, f); o[j].v = lerp(p[j].v, q[j].v, f); } return; }
    float e = tau - tE, m = ss(.10f, .95f, e), Xf = 4.55f + 1.28f * e, hb = .40f * expf(-e * .30f), X4 = end[(int)J0].X + 1.1f * e; for (int j = 0; j < M; j++) { Node n = end[j]; float w = ss(500, 540, j) * (1 - ss(660, 730, j)), ee = min(e, .75f); n.X += n.u * (j > 380 ? ee : ee * ss(150, 380, j)); n.Y += w * (n.v * ee - .5f * ee * ee); n.Y = max(n.Y, -.10f * w); float B, Yb; if (j <= J0) B = n.X; else if (j <= J1) B = lerp(X4, Xf + .20f, powf((j - J0) / (J1 - J0), .8f)); else B = max(n.X, Xf + .20f + (j - J1) * .004f); float s = Xf - B; Yb = s < 0 ? .01f * expf(s * 6) : hb * (1 - expf(-s / .13f)) * (.35f + .65f * expf(-s * .55f)); if (j <= J0) Yb = lerp(n.Y, Yb, ss(200, J0, j)); n.X = lerp(n.X, B, m); n.Y = lerp(n.Y, Yb, m); n.a = n.a - .0f * m; o[j] = n; } }
  // hauteur et pente de l'eau devant le tube, à l'abscisse X (la nappe du bas)
  static bool lower(const Node *c, float X, float &Y, float &sl) { for (int j = M - 2; j > 0; j--) if (c[j].X <= X) { float w = (X - c[j].X) / max(1e-6f, c[j + 1].X - c[j].X); Y = lerp(c[j].Y, c[j + 1].Y, w); sl = (c[j + 1].Y - c[j].Y) / max(1e-6f, c[j + 1].X - c[j].X); return true; } return false; }
};
static inline float cat(float a, float b, float c, float d, float t) { return b + .5f * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }
