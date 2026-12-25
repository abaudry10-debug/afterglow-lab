// L'éclair, calculé par un champ électrique (rupture diélectrique) : à chaque pas, le canal avance là où le champ est le plus fort.
// Chaque point déjà chargé repousse les suivants : c'est ce qui fait les fourches et les vides entre les branches.
// Repère local : l'éclair part de (0, 1, 0) et vise (0, 0, 0). Méthode hors grille : des candidats tirés autour de chaque point, choisis avec une probabilité champ^eta.
#pragma once
#include <vector>
#include <cmath>
#include <random>
#include <algorithm>
struct Node { float p[3]; int par; float birth; float ch; int main; int kids; int lvl; };
struct Bolt { std::vector<Node> n; int hit = -1; };
struct BoltOpt { int kind = 0; int N = 2600; float h = 1 / 95.f, eta = 5, down = 1.0f, spread = 1.0f, zs = 0.35f, jag = 0.5f; }; // kind 0 : vers le sol ; 1 : rampant sous les nuages ; 2 : vers le haut (un traceur ascendant)
inline Bolt growBolt(unsigned seed, BoltOpt o) {
  std::mt19937 R(seed); auto U = [&] { return std::uniform_real_distribution<float>(0, 1)(R); }; auto G = [&] { return std::normal_distribution<float>(0, 1)(R); };
  Bolt B; struct Cand { float p[3]; int par; double phi; }; std::vector<Cand> C; const float h = o.h, r1 = h * .5f; auto &N = B.n;
  auto add = [&](const float *p, int par) {
    int id = N.size(); Node q; for (int k = 0; k < 3; k++) q.p[k] = p[k]; q.par = par; q.birth = id; q.ch = 1; q.main = 0; q.kids = 0; q.lvl = 0; N.push_back(q); if (par >= 0) N[par].kids++;
    for (auto &c : C) { float dx = c.p[0] - p[0], dy = c.p[1] - p[1], dz = c.p[2] - p[2]; c.phi += 1 - r1 / std::sqrt(dx * dx + dy * dy + dz * dz + 1e-9f); }
    float d[3] = {0, o.kind == 1 ? 0.f : o.kind == 2 ? 1.f : -1.f, 0}; if (par >= 0) { float l = 0; for (int k = 0; k < 3; k++) { d[k] = p[k] - N[par].p[k]; l += d[k] * d[k]; } l = std::sqrt(l) + 1e-9f; for (float &x : d) x /= l; } else if (o.kind == 1) { d[0] = 1; }
    int tries = par < 0 && o.kind == 1 ? 26 : 7;
    for (int i = 0; i < tries; i++) { float v[3], l = 0; float w = par < 0 && o.kind == 1 ? 3.f : 0.72f; for (int k = 0; k < 3; k++) { v[k] = d[k] + G() * w * (k == 2 && o.kind != 1 ? o.zs * 1.6f : k == 1 && o.kind == 1 ? 0.10f : 1); l += v[k] * v[k]; } l = std::sqrt(l) + 1e-9f; float s = h * (0.7f + 0.6f * U()); Cand c; for (int k = 0; k < 3; k++) c.p[k] = p[k] + v[k] / l * s; c.par = id; if (v[0] * d[0] + v[1] * d[1] + v[2] * d[2] < -0.1f * l) continue; if (o.kind == 0 && c.p[1] < 0.004f) continue;
      bool ok = true; c.phi = 0; for (auto &q : N) { float dx = c.p[0] - q.p[0], dy = c.p[1] - q.p[1], dz = c.p[2] - q.p[2], r = std::sqrt(dx * dx + dy * dy + dz * dz); if (r < h * 0.55f) { ok = false; break; } c.phi += 1 - r1 / r; } if (ok) C.push_back(c); }
  };
  float s0[3] = {0, o.kind == 1 ? 0.f : o.kind == 2 ? 0.f : 1.f, 0}; add(s0, -1); std::vector<double> w;
  while ((int)N.size() < o.N && !C.empty()) {
    double lo = 1e30, hi = -1e30; w.resize(C.size()); const double n = N.size();
    for (size_t i = 0; i < C.size(); i++) { auto &c = C[i]; double e = c.phi; // le champ des charges, plus celui du sol
      if (o.kind == 0) { float r = std::sqrt(c.p[0] * c.p[0] + c.p[1] * c.p[1] + c.p[2] * c.p[2]); e += n * (0.021 * o.down * (1 - c.p[1]) + 0.0042 / (r + 0.06) - 0.012 * std::fabs(c.p[0]) / o.spread); } else if (o.kind == 1) { float r = std::hypot(c.p[0], c.p[2]); e += n * 0.006 * r; } else e += n * 0.03 * c.p[1];
      w[i] = e; lo = std::min(lo, e); hi = std::max(hi, e); }
    double sum = 0; for (double &x : w) { x = std::pow((x - lo) / (hi - lo + 1e-12), (double)o.eta * 3.2); sum += x; }
    double r = U() * sum; size_t i = 0; for (; i + 1 < w.size(); i++) { r -= w[i]; if (r <= 0) break; }
    Cand c = C[i]; C[i] = C.back(); C.pop_back(); bool near = false; for (auto &q : N) { float dx = c.p[0] - q.p[0], dy = c.p[1] - q.p[1], dz = c.p[2] - q.p[2]; if (dx * dx + dy * dy + dz * dz < h * h * 0.30f) { near = true; break; } } if (near) continue;
    add(c.p, c.par); auto &q = N.back(); if (o.kind == 0 && std::sqrt(q.p[0] * q.p[0] + q.p[1] * q.p[1] + q.p[2] * q.p[2]) < h * 1.9f) { B.hit = N.size() - 1; break; }
  }
  if (o.kind == 0) { if (B.hit < 0) { float best = 1e9; for (size_t i = 0; i < N.size(); i++) { float r = std::hypot(std::hypot(N[i].p[0], N[i].p[1]), N[i].p[2]); if (r < best) { best = r; B.hit = i; } } } float z[3] = {0, 0, 0}; int p = B.hit; Node q = N[p]; for (int k = 0; k < 3; k++) q.p[k] = z[k]; q.par = p; q.kids = 0; q.birth = N.size(); N.push_back(q); B.hit = N.size() - 1; }
  else { float best = -1; for (size_t i = 0; i < N.size(); i++) { float r = std::hypot(N[i].p[0], N[i].p[2]) + (o.kind == 2 ? N[i].p[1] * 3 : 0); if (r > best) { best = r; B.hit = i; } } }
  for (int i = B.hit; i >= 0; i = N[i].par) N[i].main = 1;
  for (int i = (int)N.size() - 1; i > 0; i--) N[N[i].par].ch += N[i].ch; // la charge qui passe : tout ce qui est en aval
  for (size_t i = 1; i < N.size(); i++) N[i].lvl = N[i].main ? 0 : N[N[i].par].lvl + (N[N[i].par].kids > 1 || N[N[i].par].main ? 1 : 0);
  float last = N.back().birth; for (auto &q : N) q.birth /= last; return B;
}
// Le traceur par pas : toutes les pointes avancent en même temps, chacune suit le champ électrique (les charges déjà posées la repoussent, le sol l'attire) et le hasard de l'air ;
// de temps en temps une pointe se divise. Les fourches s'écartent d'elles-mêmes, comme sur les photos. kind 0 : vers (0,0,0) ; 1 : rampant, en étoile ; 2 : vers le haut.
struct TipOpt { int kind = 0; float h = 1 / 110.f, pb = 0.085f, noise = 0.62f, rep = 1.0f, zs = 0.35f, down = 0.55f, keep = 0.42f, dec = 0.0065f; int arms = 1, maxN = 5000; };
inline Bolt growTips(unsigned seed, TipOpt o) {
  std::mt19937 R(seed); auto U = [&](float a, float b) { return std::uniform_real_distribution<float>(a, b)(R); }; auto G = [&] { return std::normal_distribution<float>(0, 1)(R); };
  struct Tip { int at; float d[3]; float s; int main; float n[3]; }; Bolt B; auto &N = B.n; std::vector<Tip> T; auto push = [&](float x, float y, float z, int par, float birth, float s, int mn) { Node q; q.p[0] = x; q.p[1] = y; q.p[2] = z; q.par = par; q.birth = birth; q.ch = s; q.main = mn; q.kids = 0; q.lvl = 0; if (par >= 0) N[par].kids++; N.push_back(q); return (int)N.size() - 1; };
  int r0 = push(0, o.kind == 0 ? 1.f : 0.f, 0, -1, 0, 1, 1); if (o.kind == 1) for (int i = 0; i < o.arms; i++) { float a = (i + U(-.25f, .25f)) * 6.2831853f / o.arms; T.push_back({r0, {std::cos(a), 0, std::sin(a)}, U(.6f, 1.f), i == 0, {0, 0, 0}}); } else T.push_back({r0, {0, o.kind == 0 ? -1.f : 1.f, 0}, 1, 1, {0, 0, 0}});
  for (int step = 1; step < 900 && !T.empty() && (int)N.size() < o.maxN; step++) { std::vector<Tip> nt; bool hit = false;
    for (auto &t : T) { Node &c = N[t.at]; float E[3] = {0, 0, 0}; // la répulsion des charges, sauf celles du canal juste derrière
      int skip[7], k = t.at; for (int &i : skip) { i = k; if (k >= 0) k = N[k].par; } for (int j = 0; j < (int)N.size(); j += (N.size() > 1500 ? 2 : 1)) { bool own = false; for (int i : skip) own |= i == j; if (own) continue; float dx = c.p[0] - N[j].p[0], dy = c.p[1] - N[j].p[1], dz = c.p[2] - N[j].p[2], r2 = dx * dx + dy * dy + dz * dz + o.h * o.h * 2; if (r2 > .09f) continue; float w = o.h * o.h * 1.6f / (r2 * std::sqrt(r2)) * (.4f + N[j].ch) * (N.size() > 1500 ? 2 : 1); E[0] += dx * w; E[1] += dy * w; E[2] += dz * w; } float el = std::sqrt(E[0] * E[0] + E[1] * E[1] + E[2] * E[2]); if (el > .75f) for (float &x : E) x *= .75f / el;
      float A[3] = {0, 0, 0}, pull = o.down; if (o.kind == 0) { if (t.main) { float l = std::sqrt(c.p[0] * c.p[0] + c.p[1] * c.p[1] + c.p[2] * c.p[2]) + 1e-6f, q = c.p[1] < .32f ? .22f + 1.1f * (.32f - c.p[1]) / .32f : .22f; A[0] = -c.p[0] / l * q; A[1] = -c.p[1] / l * q - .22f * std::min(1.f, c.p[1] * 6); A[2] = -c.p[2] / l * q; A[0] -= c.p[0] * 2.2f * std::min(1.f, std::fabs(c.p[0]) / .16f); } else { A[1] = -1; A[0] = -c.p[0] * std::max(0.f, std::fabs(c.p[0]) - .34f) * 9; } } else if (o.kind == 1) { float l = std::hypot(c.p[0], c.p[2]) + 1e-6f; A[0] = c.p[0] / l; A[2] = c.p[2] / l; A[1] = -c.p[1] * 6; } else A[1] = 1;
      float v[3], l = 0, calm = o.kind == 0 && t.main ? std::min(1.f, .35f + c.p[1] * 1.9f) : 1; for (int q = 0; q < 3; q++) { float z = (q == 2 && o.kind != 1 ? o.zs : q == 1 && o.kind == 1 ? .15f : 1) * calm; t.n[q] = t.n[q] * .55f + G() * o.noise * z; v[q] = t.d[q] * o.keep + A[q] * (t.main && o.kind == 0 ? 1 : pull) + E[q] * o.rep * z * calm + t.n[q]; l += v[q] * v[q]; } l = std::sqrt(l) + 1e-9f; for (float &x : v) x /= l; float s = o.h * U(.75f, 1.35f); float p[3]; for (int q = 0; q < 3; q++) p[q] = c.p[q] + v[q] * s;
      if (o.kind == 0 && !t.main && p[1] < .015f + .05f * U(0, 1)) continue; int id = push(p[0], p[1], p[2], t.at, step, t.s, t.main); if (o.kind == 0 && t.main && std::sqrt(p[0] * p[0] + p[1] * p[1] + p[2] * p[2]) < o.h * 2.2f) { B.hit = push(0, 0, 0, id, step + 1, 1, 1); hit = true; }
      Tip a = t; a.at = id; for (int q = 0; q < 3; q++) a.d[q] = a.d[q] * .72f + v[q] * .28f; if (!t.main) a.s -= o.dec * (o.kind == 1 ? .6f : 1) * U(.3f, 1.7f); if (o.kind != 0) a.s -= o.dec * .7f; if (a.s > .10f) nt.push_back(a);
      if (U(0, 1) < o.pb * (t.main ? 1.15f : .35f + .65f * t.s) && step > 2) { Tip b = a; b.main = 0; b.s = (t.main ? 1 : a.s) * U(.22f, .80f); float an = (U(0, 1) < .5f ? -1 : 1) * U(.55f, 1.15f), cs = std::cos(an), sn = std::sin(an); if (o.kind == 1) { b.d[0] = a.d[0] * cs - a.d[2] * sn; b.d[2] = a.d[0] * sn + a.d[2] * cs; } else { b.d[0] = a.d[0] * cs - a.d[1] * sn; b.d[1] = a.d[0] * sn + a.d[1] * cs; b.d[2] = a.d[2] + G() * .5f * o.zs; } for (float &x : b.n) x = 0; if (b.s > .12f) nt.push_back(b); } }
    T.swap(nt); if (hit) break; }
  if (B.hit < 0) { float best = -1; for (size_t i = 0; i < N.size(); i++) { float r = o.kind == 0 ? 2 - std::hypot(N[i].p[0], N[i].p[1]) : N[i].birth; if (r > best) { best = r; B.hit = i; } } if (o.kind == 0) { Node q = N[B.hit]; int p = B.hit; B.hit = push(0, 0, 0, p, q.birth + 1, 1, 1); } }
  for (auto &q : N) q.main = 0; for (int i = B.hit; i >= 0; i = N[i].par) N[i].main = 1; // la charge : tout ce qui est en aval
  for (auto &q : N) q.ch = 1; for (int i = (int)N.size() - 1; i > 0; i--) N[N[i].par].ch += N[i].ch; for (size_t i = 1; i < N.size(); i++) N[i].lvl = N[i].main ? 0 : N[N[i].par].lvl + (N[N[i].par].kids > 1 || N[N[i].par].main ? 1 : 0);
  float last = N[B.hit].birth; for (auto &q : N) q.birth = std::min(1.f, q.birth / last); return B;
}
// un éclair simple des premières versions 3D : une ligne brisée et quelques fourches
inline Bolt simpleBolt(unsigned seed, int steps, int forks) {
  std::mt19937 R(seed); auto U = [&] { return std::uniform_real_distribution<float>(-1, 1)(R); }; Bolt B; auto push = [&](float x, float y, float z, int par, int mn, float ch) { Node q; q.p[0] = x; q.p[1] = y; q.p[2] = z; q.par = par; q.birth = 1 - y; q.ch = ch; q.main = mn; q.kids = 0; q.lvl = mn ? 0 : 1; B.n.push_back(q); return (int)B.n.size() - 1; };
  int p = push(0, 1, 0, -1, 1, 100); std::vector<int> mainN; float x = 0; for (int i = 1; i <= steps; i++) { float y = 1 - (float)i / steps; x = i == steps ? 0 : (i % 2 ? 1 : -1) * (0.045f + 0.05f * std::fabs(U())) * (1 - 0.3f * y); p = push(x, y, 0.03f * U(), p, 1, 100); mainN.push_back(p); } B.hit = p;
  for (int f = 0; f < forks; f++) { int a = mainN[1 + (int)((steps - 4) * (f + .5f) / forks)]; float s = f % 2 ? 1 : -1, X = B.n[a].p[0], Y = B.n[a].p[1]; int q = a, n = 3 + (int)(2 * std::fabs(U())); for (int i = 0; i < n; i++) { X += s * (0.030f + 0.055f * std::fabs(U())); Y -= 0.035f + 0.05f * std::fabs(U()); if (Y < 0.05f) break; q = push(X, Y, 0.05f * U(), q, 0, 40.f - 10 * i); if (i == 1) { push(X - s * 0.05f, Y - 0.07f, 0, q, 0, 12); } } }
  return B;
}
