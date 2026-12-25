// La forme de la vague, calculée et non dessinée : une onde solitaire monte sur un récif, se raidit, bascule et ferme son tube.
// Écoulement potentiel (eau sans viscosité, sans tourbillon) résolu par éléments de frontière dans le plan complexe
// (Longuet-Higgins et Cokelet 1976 ; Vinje et Brevig 1981) : beta = phi + i.psi est analytique dans l'eau, il suffit de le connaître au bord.
// Les points de la surface suivent l'eau : chacun garde son étiquette « a » (où il était dans la mer calme), qui servira à étirer l'écume.
//   breaker sortie.bin [H=0.6] [slope=0.12] [reef=0.25] [x0=-7]       longueurs en profondeurs d'eau, g = 1
// sortie.bin : int32 nT, nS ; puis par instant : float t, et nS × (x, y, a, u, v)
#include <complex>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
#include <cmath>
#include <algorithm>
#include <omp.h>
using namespace std;
typedef complex<double> C; typedef vector<double> V;
static double H = .6, SLOPE = .12, REEF = .25, X0 = -7, XL = -22, XR = 14, TOE = -2, DS = .075, TEND = 40;
struct S { V x, y, p, a; }; // surface libre : position, potentiel, étiquette
static vector<C> Zb; // fond et murs, de droite à gauche puis remontée… (sens direct avec la surface)
static double bed(double x) { return x < TOE ? -1 : min(-REEF, -1 + (x - TOE) * SLOPE); }
static void solve(vector<double> &A, V &b, int n) { // Gauss avec pivot partiel, lignes en parallèle
  for (int k = 0; k < n; k++) { int p = k; double m = fabs(A[(size_t)k * n + k]); for (int i = k + 1; i < n; i++) if (fabs(A[(size_t)i * n + k]) > m) { m = fabs(A[(size_t)i * n + k]); p = i; }
    if (p != k) { swap_ranges(&A[(size_t)k * n], &A[(size_t)k * n] + n, &A[(size_t)p * n]); swap(b[k], b[p]); }
    const double *rk = &A[(size_t)k * n]; double q = 1 / rk[k];
#pragma omp parallel for schedule(static) if (n - k > 160)
    for (int i = k + 1; i < n; i++) { double *ri = &A[(size_t)i * n]; double f = ri[k] * q; if (f == 0) continue; b[i] -= f * b[k];
#pragma omp simd
      for (int j = k + 1; j < n; j++) ri[j] -= f * rk[j]; } }
  for (int k = n - 1; k >= 0; k--) { double s = b[k]; const double *rk = &A[(size_t)k * n]; for (int j = k + 1; j < n; j++) s -= rk[j] * b[j]; b[k] = s / rk[k]; }
}
// vitesses de la surface pour un état donné
static void deriv(const S &s, V &dx, V &dy, V &dp) {
  int ns = s.x.size(), nb = Zb.size(), n = ns + nb; vector<C> z(n); // sens direct : fond de gauche à droite, puis surface de droite à gauche
  for (int i = 0; i < nb; i++) z[i] = Zb[i]; for (int i = 0; i < ns; i++) z[nb + i] = C(s.x[ns - 1 - i], s.y[ns - 1 - i]);
  // inconnues : phi au fond (psi = 0), psi en surface (phi connu) ; aux deux coins tout est connu
  auto surf = [&](int k) { return k >= nb; }; auto corner = [&](int k) { return k == nb || k == n - 1; };
  vector<int> id(n, -1); int m = 0; for (int k = 0; k < n; k++) if (!corner(k)) id[k] = m++;
  vector<double> A((size_t)m * m, 0.); V b(m, 0.); V phi(n, 0.); for (int i = 0; i < ns; i++) phi[nb + i] = s.p[ns - 1 - i];
#pragma omp parallel for schedule(static)
  for (int k = 0; k < n; k++) { if (id[k] < 0) continue; double *row = &A[(size_t)id[k] * m]; double rhs = 0; vector<C> G(n, 0.);
    for (int e = 0; e < n; e++) { int j = e, l = (e + 1) % n; if (j == k || l == k) continue; C q = log((z[l] - z[k]) / (z[j] - z[k])); C d = z[l] - z[j]; // élément droit, beta linéaire
      G[j] += (z[l] - z[k]) / d * q - 1.; G[l] += (z[k] - z[j]) / d * q + 1.; }
    int a = (k + n - 1) % n, c = (k + 1) % n; G[a] += -1.; G[c] += 1.; { C r = (z[c] - z[k]) / (z[a] - z[k]); double an = arg(r); if (an > 0) an -= 2 * M_PI; G[k] += C(log(abs(r)), an); } // l'angle intérieur, valeur principale
    for (int j = 0; j < n; j++) { // surface : partie réelle ; fond : partie imaginaire
      double cp, cs; if (surf(k)) { cp = G[j].real(); cs = -G[j].imag(); } else { cp = G[j].imag(); cs = G[j].real(); }
      if (corner(j)) rhs -= cp * phi[j]; else if (surf(j)) { rhs -= cp * phi[j]; row[id[j]] += cs; } else row[id[j]] += cp; }
    b[id[k]] = rhs; }
  solve(A, b, m); V psi(ns, 0.); for (int i = 0; i < ns; i++) { int k = nb + i; if (id[k] >= 0) psi[ns - 1 - i] = b[id[k]]; }
  dx.assign(ns, 0.); dy = dx; dp = dx;
  for (int i = 0; i < ns; i++) { C bz, zz; auto B = [&](int j) { return C(s.p[j], psi[j]); }; auto Z = [&](int j) { return C(s.x[j], s.y[j]); };
    if (i > 1 && i < ns - 2) { bz = 8. * (B(i + 1) - B(i - 1)) - (B(i + 2) - B(i - 2)); zz = 8. * (Z(i + 1) - Z(i - 1)) - (Z(i + 2) - Z(i - 2)); } else if (i > 0 && i < ns - 1) { bz = B(i + 1) - B(i - 1); zz = Z(i + 1) - Z(i - 1); } else { dp[i] = -s.y[i]; continue; }
    C w = bz / zz; double u = w.real(), v = -w.imag(); dx[i] = u; dy[i] = v; dp[i] = .5 * (u * u + v * v) - s.y[i]; }
}
static V spline2(const V &t, const V &f) { int n = t.size(); V m(n, 0.), c(n, 0.), d(n, 0.); for (int i = 1; i < n - 1; i++) { double h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i], r = 6 * ((f[i + 1] - f[i]) / h1 - (f[i] - f[i - 1]) / h0), q = 2 * (h0 + h1) - h0 * c[i - 1]; c[i] = h1 / q; d[i] = (r - h0 * d[i - 1]) / q; } for (int i = n - 2; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1]; return m; }
static double sev(const V &t, const V &f, const V &m, int i, double x) { double h = t[i + 1] - t[i], A = (t[i + 1] - x) / h, B = 1 - A; return A * f[i] + B * f[i + 1] + ((A * A * A - A) * m[i] + (B * B * B - B) * m[i + 1]) * h * h / 6; }
static void smooth(V &f) { V g = f; int n = f.size(); for (int i = 2; i < n - 2; i++) g[i] = (-f[i - 2] + 4 * f[i - 1] + 10 * f[i] + 4 * f[i + 1] - f[i + 2]) / 16; f = g; }
// redistribuer les points : serrés près de la crête et là où la surface tourne, larges au loin
static void regrid(S &s) {
  int n = s.x.size(); V t(n, 0.); for (int i = 1; i < n; i++) t[i] = t[i - 1] + hypot(s.x[i] - s.x[i - 1], s.y[i] - s.y[i - 1]);
  int top = max_element(s.y.begin(), s.y.end()) - s.y.begin(); double xt = s.x[top]; V k(n, 0.); for (int i = 1; i < n - 1; i++) { C a(s.x[i] - s.x[i - 1], s.y[i] - s.y[i - 1]), b(s.x[i + 1] - s.x[i], s.y[i + 1] - s.y[i]); k[i] = fabs(arg(b / a)) / (.5 * (abs(a) + abs(b))); } for (int q = 0; q < 6; q++) { V g = k; for (int i = 1; i < n - 1; i++) g[i] = max(k[i], .25 * k[i - 1] + .5 * k[i] + .25 * k[i + 1]); k = g; }
  V dens(n); for (int i = 0; i < n; i++) { double far = max(0., fabs(s.x[i] - xt) - 1.6), h = min(.42, DS * (1 + 1.1 * far)); h = min(h, max(.014, .22 / (k[i] + 1e-9))); dens[i] = 1 / h; }
  for (int q = 0; q < 8; q++) { V g = dens; for (int i = 1; i < n - 1; i++) g[i] = (dens[i - 1] + 2 * dens[i] + dens[i + 1]) / 4; dens = g; }
  V cum(n, 0.); for (int i = 1; i < n; i++) cum[i] = cum[i - 1] + .5 * (dens[i] + dens[i - 1]) * (t[i] - t[i - 1]); int m = max(60, (int)ceil(cum[n - 1])) + 1; V mx = spline2(t, s.x), my = spline2(t, s.y), mp = spline2(t, s.p), ma = spline2(t, s.a);
  S o; o.x.resize(m); o.y = o.p = o.a = o.x; int i = 0; for (int j = 0; j < m; j++) { double c = cum[n - 1] * j / (m - 1); while (i < n - 2 && cum[i + 1] < c) i++; double tt = t[i] + (t[i + 1] - t[i]) * (c - cum[i]) / (cum[i + 1] - cum[i]); o.x[j] = sev(t, s.x, mx, i, tt); o.y[j] = sev(t, s.y, my, i, tt); o.p[j] = sev(t, s.p, mp, i, tt); o.a[j] = sev(t, s.a, ma, i, tt); }
  o.x[0] = s.x[0]; o.y[0] = s.y[0]; o.p[0] = s.p[0]; o.x[m - 1] = s.x[n - 1]; o.y[m - 1] = s.y[n - 1]; o.p[m - 1] = s.p[n - 1]; s = o;
}
int main(int c, char **v) {
  for (int i = 2; i < c; i++) { string a = v[i]; size_t e = a.find('='); string k = a.substr(0, e); double x = atof(a.c_str() + e + 1); if (k == "H") H = x; if (k == "slope") SLOPE = x; if (k == "reef") REEF = x; if (k == "x0") X0 = x; if (k == "ds") DS = x; if (k == "toe") TOE = x; if (k == "xr") XR = x; }
  for (double x = XL; x < XR - 1e-9; x += .22) Zb.push_back(C(x, bed(x))); Zb.push_back(C(XR, bed(XR))); // fond, de gauche à droite (les murs sont les deux côtés, sans nœud intérieur)
  { vector<C> w; double yb = bed(XR); int m = max(1, (int)(-yb / .12)); for (int i = 1; i < m; i++) w.push_back(C(XR, yb * (1 - (double)i / m))); vector<C> l; for (int i = 5; i >= 1; i--) l.push_back(C(XL, -(double)i / 6)); (void)l; Zb.insert(Zb.end(), w.begin(), w.end()); vector<C> q; for (int i = 1; i < 6; i++) q.push_back(C(XL, -(double)i / 6)); Zb.insert(Zb.begin(), q.begin(), q.end()); }
  S s; double cc = sqrt(1 + H), k = sqrt(.75 * H), ph = 0; for (double x = XL; x <= XR + 1e-9; x += .06) { double e = H * pow(cosh(k * (x - X0)), -2.), u = cc * e / (1 + e); static double pu = 0; ph += .5 * (u + pu) * .06 * (x > XL); pu = u; s.x.push_back(x); s.y.push_back(e); s.p.push_back(ph); s.a.push_back(x); }
  s.y[0] = s.y.back() = 0; for (int i = 0; i < 3; i++) regrid(s);
  struct F { double t; vector<float> d; }; vector<F> out; double t = 0, tn = 0; int st = 0; bool fast = false;
  auto save = [&](const V &u, const V &w) { const int M = 1024; F f; f.t = t; int n = s.x.size(); V q(n, 0.); // sortie ré-échantillonnée, plus serrée où la courbure est forte
    for (int i = 1; i < n; i++) q[i] = q[i - 1] + 1; V mx = spline2(q, s.x), my = spline2(q, s.y), ma = spline2(q, s.a), mu = spline2(q, u), mv = spline2(q, w); for (int j = 0; j < M; j++) { double x = (double)j / (M - 1) * (n - 1); int i = min(n - 2, (int)x); f.d.push_back(sev(q, s.x, mx, i, x)); f.d.push_back(sev(q, s.y, my, i, x)); f.d.push_back(sev(q, s.a, ma, i, x)); f.d.push_back(sev(q, u, mu, i, x)); f.d.push_back(sev(q, w, mv, i, x)); } out.push_back(f); };
  while (t < TEND) { V a1, b1, c1, a2, b2, c2, a3, b3, c3, a4, b4, c4; int n = s.x.size(); deriv(s, a1, b1, c1);
    double dt = .09; int top = max_element(s.y.begin(), s.y.end()) - s.y.begin(); for (int i = 0; i + 1 < n; i++) dt = min(dt, .38 * hypot(s.x[i + 1] - s.x[i], s.y[i + 1] - s.y[i]) / (hypot(a1[i], b1[i]) * .35 + .25));
    double back = 0, mx = -1e9; for (int i = 0; i < n; i++) { mx = max(mx, s.x[i]); back = max(back, mx - s.x[i]); } if (!fast && back > .0005) { fast = true; fprintf(stderr, "  la face est verticale à t=%.2f, crête %.3f en x=%.2f\n", t, s.y[top], s.x[top]); }
    if (t >= tn) { save(a1, b1); tn = t + .02; }
    { bool hit = false; for (int i = 0; i + 1 < n && !hit; i++) for (int j = i + 6; j + 1 < n; j++) { auto X = [&](int p, int q, int r) { return (s.x[q] - s.x[p]) * (s.y[r] - s.y[p]) - (s.y[q] - s.y[p]) * (s.x[r] - s.x[p]); }; if (X(i, i + 1, j) * X(i, i + 1, j + 1) < 0 && X(j, j + 1, i) * X(j, j + 1, i + 1) < 0) { hit = true; break; } } if (hit) { save(a1, b1); fprintf(stderr, "  le tube se ferme à t=%.2f\n", t); break; } }
    if (!isfinite(s.y[top]) || s.y[top] > 4 || dt < 6e-4 || n > 700 || st > 1400) { fprintf(stderr, "  instable à t=%.2f\n", t); break; }
    auto add = [&](const V &p, const V &q, const V &r, double h) { S o = s; for (int i = 0; i < n; i++) { o.x[i] += h * p[i]; o.y[i] += h * q[i]; o.p[i] += h * r[i]; } o.x[0] = XL; o.x[n - 1] = XR; return o; };
    deriv(add(a1, b1, c1, dt / 2), a2, b2, c2); deriv(add(a2, b2, c2, dt / 2), a3, b3, c3); deriv(add(a3, b3, c3, dt), a4, b4, c4);
    for (int i = 0; i < n; i++) { a1[i] = (a1[i] + 2 * a2[i] + 2 * a3[i] + a4[i]) / 6; b1[i] = (b1[i] + 2 * b2[i] + 2 * b3[i] + b4[i]) / 6; c1[i] = (c1[i] + 2 * c2[i] + 2 * c3[i] + c4[i]) / 6; } s = add(a1, b1, c1, dt); t += dt; st++;
    if (st % 4 == 0) { smooth(s.x); smooth(s.y); smooth(s.p); smooth(s.a); } if (st % 2 == 0) regrid(s);
    if (st % 100 == 0) fprintf(stderr, "  %d t=%.2f n=%d crête %.3f en %.2f dt=%.4f\n", st, t, n, s.y[top], s.x[top], dt); }
  FILE *f = fopen(v[1], "wb"); int h[2] = {(int)out.size(), 1024}; fwrite(h, 4, 2, f); for (auto &q : out) { float tt = q.t; fwrite(&tt, 4, 1, f); fwrite(q.d.data(), 4, q.d.size(), f); } fclose(f); fprintf(stderr, "%d instants → %s\n", h[0], v[1]);
}
