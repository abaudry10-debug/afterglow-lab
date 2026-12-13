// Lancer de rayons (« path tracing ») pour le clip « 1 ray per pixel → 10,000 ».
// Rien n'est truqué : chaque image du clip est la vraie moyenne de N échantillons par pixel, calculés ici.
// Un échantillon = un rayon lancé depuis la caméra à travers le pixel, qui rebondit dans la scène (sol, verre,
// métal, Pixel) jusqu'à trouver la lumière (le soleil ou le ciel) ; à chaque rebond on vise aussi le soleil
// (« next event estimation »), pondéré avec le rebond au hasard (MIS, heuristique des puissances).
//
// Compiler : gcc -O3 -march=native -pthread -o tracer tracer.c -lm
//   ./tracer render W H SPPLIST DIR [threads]  → DIR/sNNNNN.f32 (moyenne RGB en float) à chaque nombre d'échantillons
//                                                 de SPPLIST, DIR/stats.tsv (rayons, temps) ; reprend où il s'est arrêté
//   ./tracer preview W H SPP OUT.f32 [threads]  → une image
//   ./tracer path W H X Y S                      → le trajet de l'échantillon S du pixel (X, Y), en JSON
//   ./tracer aov W H OUT.bin                     → par pixel : objet touché, visibilité du soleil (pour les zones)
//   ./tracer tm EXPO IN.f32 W H OUT.(ppm|rgba)   → l'image affichée (exposition, courbe filmique, sRGB, tramage)
//   ./tracer sig W H X0 Y0 X1 Y1 S              → le trajet de l'échantillon S de chaque pixel d'une zone, en lettres
//   ./tracer diag W H X0 Y0 X1 Y1 SPP SEUIL     → d'où viennent les points trop brillants d'une zone
// Réglages (variables d'environnement) : LIGHTTRACE=0 sans les photons (le path tracing pur, sans biais : la référence
// pour vérifier) ; PHOTONS par pixel et par échantillon (0,25) ; CAMERA=0 les photons seuls ; MOLL1 / MOLL2 en degrés,
// le soleil élargi (à puissance égale) pour les chemins régularisés (10° vu par un miroir ou le verre, 25° au-delà).
#include <math.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

#define PI 3.14159265358979323846
#define EPS 1e-6
#define INF 1e30
#define MAXDEPTH 24

typedef struct { double x, y, z; } V;
static inline V v3(double x, double y, double z) { return (V){x, y, z}; }
static inline V vadd(V a, V b) { return (V){a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V vsub(V a, V b) { return (V){a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V vmul(V a, V b) { return (V){a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline V vs(V a, double s) { return (V){a.x * s, a.y * s, a.z * s}; }
static inline double dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return (V){a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline V vnorm(V a) { return vs(a, 1.0 / sqrt(dot(a, a))); }
static inline double vmax(V a) { return fmax(a.x, fmax(a.y, a.z)); }
static inline V vlerp(V a, V b, double t) { return vadd(vs(a, 1 - t), vs(b, t)); }
static inline double clamp01(double x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
static inline double smooth(double x) { x = clamp01(x); return x * x * (3 - 2 * x); }
static double s2l(double c) { return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4); }
static V hexc(unsigned h) { return v3(s2l(((h >> 16) & 255) / 255.0), s2l(((h >> 8) & 255) / 255.0), s2l((h & 255) / 255.0)); }

// ---------- hasard (PCG32), une suite par pixel et par échantillon : le rendu est reproductible ----------
typedef struct { uint64_t s; } Rng;
static inline uint64_t mix64(uint64_t z) {
  z += 0x9e3779b97f4a7c15ULL; z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL; z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL; return z ^ (z >> 31);
}
static inline uint32_t pcg32(Rng *r) {
  uint64_t o = r->s; r->s = o * 6364136223846793005ULL + 1442695040888963407ULL;
  uint32_t x = (uint32_t)(((o >> 18) ^ o) >> 27), rot = (uint32_t)(o >> 59);
  return (x >> rot) | (x << ((-rot) & 31));
}
static inline double rnd(Rng *r) { return pcg32(r) * (1.0 / 4294967296.0); }
static inline Rng seedRng(uint64_t pixel, uint64_t sample) { Rng r = {mix64(pixel * 0x9E3779B97F4A7C15ULL ^ mix64(sample + 0x5eed))}; pcg32(&r); return r; }

// ---------- la scène ----------
enum { DIFF, COAT, METAL, GLASS, EMIT };
typedef struct { int type; V col; double rough; double ior; V absorb; V emit; int tex; } Mat;
typedef struct { V c; double r; int m; } Sph;
typedef struct { V c, h; V ax[3]; int m; } Box; // ax : les axes du bloc dans le monde (repère orthonormé)
typedef struct { double t; V n; int m, obj; } Hit;

static Mat MATS[32]; static int NM;
static Sph SPH[8]; static int NS;
static Box BOX[64]; static int NB;
static V DOGLO, DOGHI;
static int FLOORM;
static V SUN, SUNL, SUNV; static double SUNCOS, SUNPDF, MOLLCOS, MOLLK, MOLLCOS2, MOLLK2; // SUNV : le soleil vu dans le sol miroir
static V CPOS, CFWD, CRIGHT, CUP; static double TANV, APERT, FOCUS;
static int W, H;

static int addMat(Mat m) { MATS[NM] = m; return NM++; }

// les blocs de Pixel (même découpage que fifty-years/r3d.js : 1 unité = 1 pixel du sprite)
static V DOGPOS; static double DOGYAW, DOGS;
static V dogToWorld(V q) { // q en unités du sprite (x vers le museau, y en haut, z de côté)
  double c = cos(DOGYAW), s = sin(DOGYAW);
  V p = vs(q, DOGS);
  return vadd(DOGPOS, v3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z));
}
static V dogAxis(V a) { double c = cos(DOGYAW), s = sin(DOGYAW); return v3(c * a.x + s * a.z, a.y, -s * a.x + c * a.z); }
// un bloc du sprite : colonnes c0..c1, rangées r0..r1 (vers le bas), profondeur z0..z1 ; rotation rz autour de (px, py)
static void dogBox(double c0, double c1, double r0, double r1, double z0, double z1, int m, double rz, double px, double py) {
  V lo = v3(c0 - 8, 14 - r1, z0), hi = v3(c1 - 8, 14 - r0, z1);
  V c = vs(vadd(lo, hi), 0.5), h = vs(vsub(hi, lo), 0.5 * DOGS);
  V ax0 = v3(1, 0, 0), ax1 = v3(0, 1, 0), ax2 = v3(0, 0, 1);
  if (rz != 0) { // rotation autour de l'axe z du sprite, pivot (px, py)
    double cr = cos(rz), sr = sin(rz), dx = c.x - px, dy = c.y - py;
    c = v3(px + cr * dx - sr * dy, py + sr * dx + cr * dy, c.z);
    ax0 = v3(cr, sr, 0); ax1 = v3(-sr, cr, 0);
  }
  Box b = {dogToWorld(c), h, {dogAxis(ax0), dogAxis(ax1), dogAxis(ax2)}, m};
  BOX[NB++] = b;
}

// le sol : de grandes dalles de pierre polie, joints fins
static V TILE_A, TILE_B, GROUT;
static V floorAlbedo(V p) {
  double u = p.x / 1.2, v = p.z / 1.2;
  double fu = u - floor(u), fv = v - floor(v);
  double g = fmin(fmin(fu, 1 - fu), fmin(fv, 1 - fv));
  long iu = (long)floor(u), iv = (long)floor(v);
  double k = (mix64((uint64_t)(iu * 73856093L ^ iv * 19349663L)) >> 11) * (1.0 / 9007199254740992.0);
  V base = vlerp(TILE_A, TILE_B, k);
  return vlerp(GROUT, base, smooth((g - 0.006) / 0.006));
}

// le ciel du crépuscule (sans le disque du soleil, compté à part) : dégradé, halo du soleil, nuages en bandes,
// et une ville en silhouette sur l'horizon (posée sur le ciel : les reflets la voient aussi)
static V SKY_ZEN, SKY_MID, SKY_HOR, SKY_HOR_OPP, SUN_GLOW, CLOUD_LIT, CLOUD_DARK, CITY;
static double hash2(long x, long y) { return (mix64((uint64_t)(x * 73856093L) ^ (uint64_t)(y * 19349663L) ^ 0x51ab) >> 11) * (1.0 / 9007199254740992.0); }
static double vnoise(double x, double y) {
  long ix = (long)floor(x), iy = (long)floor(y);
  double fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  double a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
static double fbm(double x, double y) { double s = 0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(x, y); x = x * 2.03 + 17.1; y = y * 2.07 + 5.3; a *= 0.5; } return s; }
static double SUNAZ;
static V skyRad(V d) {
  double y = fmax(d.y, 0), az = atan2(d.x, -d.z);
  double side = 0.5 + 0.5 * cos(az - SUNAZ);
  V hor = vlerp(SKY_HOR_OPP, SKY_HOR, side * side * side);
  V c = y < 0.16 ? vlerp(hor, SKY_MID, smooth(y / 0.16)) : vlerp(SKY_MID, SKY_ZEN, smooth((y - 0.16) / 0.55));
  double cs = dot(d, SUN);
  double glow = 1.6 * exp((cs - 1) / 0.0020) + 0.30 * exp((cs - 1) / 0.02) + 0.06 * exp((cs - 1) / 0.15);
  c = vadd(c, vs(SUN_GLOW, glow));
  // nuages : une couche plate à 1 km, étirée en longues bandes
  if (d.y > 0.02) {
    double k = 1.0 / d.y, px = d.x * k, pz = d.z * k;
    double n = fbm(px * 0.22 + 3.0, pz * 0.9 + 1.0);
    double dens = smooth((n - 0.50) / 0.20) * smooth((d.y - 0.02) / 0.06) * (1 - smooth((d.y - 0.30) / 0.25));
    double lit = pow(fmax(0, cs), 6.0);
    V cc = vadd(vlerp(CLOUD_DARK, CLOUD_LIT, 0.25 + 0.75 * side * side), vs(SUN_GLOW, 0.9 * lit));
    c = vlerp(c, cc, 0.85 * dens);
  }
  // la ville au loin : des immeubles de largeur et de hauteur au hasard, dans la brume
  double u = az * 34.0;
  long b = (long)floor(u + 0.5 * vnoise(u * 0.13, 7.7));
  double hgt = 0.003 + 0.016 * pow(hash2(b, 3), 2.0) * (0.3 + 0.7 * vnoise(az * 3.0, 1.3));
  if (d.y < hgt) return vlerp(CITY, hor, 0.55 + 0.25 * side);
  return c;
}

static void setupScene(void) {
  // le soleil : bas sur l'horizon, derrière à droite ; disque de 1,5° de rayon
  double el = 7.5 * PI / 180, az = 8 * PI / 180;
  SUNAZ = az;
  SUN = vnorm(v3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)));
  double rad = 2.0 * PI / 180;
  SUNCOS = cos(rad);
  SUNPDF = 1.0 / (2 * PI * (1 - SUNCOS));
  SUNV = v3(SUN.x, -SUN.y, SUN.z);
  MOLLCOS = cos(10.0 * PI / 180); MOLLK = (1 - SUNCOS) / (1 - MOLLCOS);
  MOLLCOS2 = cos(25.0 * PI / 180); MOLLK2 = (1 - SUNCOS) / (1 - MOLLCOS2);
  double E = 9.0; // éclairement du soleil sur une surface face à lui
  V sc = v3(1.0, 0.52, 0.24);
  SUNL = vs(sc, E * SUNPDF / (0.299 * sc.x + 0.587 * sc.y + 0.114 * sc.z));
  SKY_ZEN = vs(hexc(0x1a2868), 0.45);
  SKY_MID = vs(hexc(0x6a4a96), 0.50);
  SKY_HOR = vs(hexc(0xff7a40), 0.95);
  SKY_HOR_OPP = vs(hexc(0xd88aa8), 1.5);
  SUN_GLOW = vs(v3(1.0, 0.50, 0.22), 2.0);
  CLOUD_LIT = vs(hexc(0xffb090), 0.9);
  CLOUD_DARK = vs(hexc(0x5a3a6a), 0.35);
  CITY = vs(hexc(0x2a1838), 0.25);

  TILE_A = hexc(0x7a7274); TILE_B = hexc(0x686064); GROUT = hexc(0x241f24);
  FLOORM = addMat((Mat){COAT, {0.5, 0.5, 0.5}, 0, 1.5, {0}, {0}, 1});
  int glass = addMat((Mat){GLASS, {1, 1, 1}, 0, 1.5, {0.02, 0.01, 0.0}, {0}, 0});
  int chrome = addMat((Mat){METAL, {0.92, 0.93, 0.95}, 0, 0, {0}, {0}, 0});
  SPH[NS++] = (Sph){{0.62, 0.75, -1.70}, 0.75, glass};
  SPH[NS++] = (Sph){{-1.40, 0.55, -3.60}, 0.55, chrome};

  // Pixel, le chien robot : les couleurs de son sprite, en matières
  int body = addMat((Mat){COAT, hexc(0xdde4ef), 0.30, 1.5, {0}, {0}, 0});
  int head = addMat((Mat){COAT, hexc(0xf0f4fa), 0.28, 1.5, {0}, {0}, 0});
  int snout = addMat((Mat){COAT, hexc(0xcdd5e2), 0.28, 1.5, {0}, {0}, 0});
  int dark = addMat((Mat){COAT, hexc(0x2a2432), 0.28, 1.5, {0}, {0}, 0});
  int ear = addMat((Mat){COAT, hexc(0x8a93a6), 0.28, 1.5, {0}, {0}, 0});
  int goldp = addMat((Mat){METAL, {1.0, 0.766, 0.336}, 0.25, 0, {0}, {0}, 0});
  int red = addMat((Mat){COAT, hexc(0xd8504a), 0.28, 1.5, {0}, {0}, 0});
  int eye = addMat((Mat){EMIT, {0}, 0, 0, {0}, vs(hexc(0x7af4ff), 1.4), 0});
  int leg = addMat((Mat){COAT, hexc(0x666b7e), 0.28, 1.5, {0}, {0}, 0});
  DOGS = 1.05 / 16; DOGYAW = 0.0; DOGPOS = v3(-0.50, 0, 0.10);
  DOGPOS.y = -(14 - 14) * DOGS; // les pattes touchent le sol (rangée 14 = y 0)
  dogBox(3, 13, 8, 12, -3, 3, body, 0, 0, 0);
  dogBox(5, 9, 6, 8, -2, 2, goldp, 0, 0, 0);
  dogBox(9, 13, 7, 8, -3.2, 3.2, red, 0, 0, 0);
  dogBox(9, 15, 2, 7, -2.6, 2.6, head, 0, 0, 0);
  dogBox(14.5, 16.2, 4.2, 7, -1.5, 1.5, snout, 0, 0, 0);
  dogBox(15.6, 16.4, 4.2, 5.2, -0.8, 0.8, dark, 0, 0, 0);
  dogBox(10, 12, 0, 2.3, -2.6, -1.1, ear, -0.12, 3, 12);
  dogBox(12.6, 14.6, 0, 2.3, 1.1, 2.6, ear, -0.12, 5.6, 12);
  dogBox(11.6, 13, 4, 5.8, -2.85, -2.6, eye, 0, 0, 0);
  dogBox(11.6, 13, 4, 5.8, 2.6, 2.85, eye, 0, 0, 0);
  dogBox(0.3, 3, 7, 8, -0.6, 0.6, body, 0.35, -5, 6.5);
  const double legs[4][3] = {{4, -2.6, -1.0}, {6, 1.0, 2.6}, {10, -2.6, -1.0}, {12, 1.0, 2.6}};
  for (int i = 0; i < 4; i++) dogBox(legs[i][0], legs[i][0] + 1.6, 11.6, 14, legs[i][1], legs[i][2], leg, 0, 0, 0);
  // la boîte englobante de Pixel (un seul test avant ses 15 blocs)
  DOGLO = v3(INF, INF, INF); DOGHI = v3(-INF, -INF, -INF);
  for (int i = 0; i < NB; i++)
    for (int k = 0; k < 8; k++) {
      V p = BOX[i].c;
      for (int a = 0; a < 3; a++) p = vadd(p, vs(BOX[i].ax[a], ((k >> a) & 1 ? 1 : -1) * (a == 0 ? BOX[i].h.x : a == 1 ? BOX[i].h.y : BOX[i].h.z)));
      DOGLO = v3(fmin(DOGLO.x, p.x), fmin(DOGLO.y, p.y), fmin(DOGLO.z, p.z));
      DOGHI = v3(fmax(DOGHI.x, p.x), fmax(DOGHI.y, p.y), fmax(DOGHI.z, p.z));
    }
  DOGLO = vsub(DOGLO, v3(1e-4, 1e-4, 1e-4)); DOGHI = vadd(DOGHI, v3(1e-4, 1e-4, 1e-4));

  // la caméra : basse, un peu au-dessus de Pixel, légère profondeur de champ
  CPOS = v3(0.0, 0.85, 5.6);
  V look = v3(0.0, 0.42, 0.0);
  CFWD = vnorm(vsub(look, CPOS));
  CRIGHT = vnorm(cross(CFWD, v3(0, 1, 0)));
  CUP = cross(CRIGHT, CFWD);
  TANV = tan(0.5 * 46 * PI / 180);
  APERT = 0.018;
  FOCUS = sqrt(dot(vsub(v3(-0.45, 0.45, 0.10), CPOS), vsub(v3(-0.45, 0.45, 0.10), CPOS)));
}

// ---------- intersections ----------
static inline int hitSphere(const Sph *s, V o, V d, double tmax, double *t) {
  V oc = vsub(o, s->c);
  double b = dot(oc, d), c = dot(oc, oc) - s->r * s->r, disc = b * b - c;
  if (disc < 0) return 0;
  double q = sqrt(disc), t0 = -b - q;
  if (t0 > EPS && t0 < tmax) { *t = t0; return 1; }
  double t1 = -b + q;
  if (t1 > EPS && t1 < tmax) { *t = t1; return 1; }
  return 0;
}
static inline int hitAABB(V lo, V hi, V o, V d, double tmax) {
  double t0 = 0, t1 = tmax;
  const double *O = &o.x, *D = &d.x, *L = &lo.x, *Hh = &hi.x;
  for (int a = 0; a < 3; a++) {
    if (fabs(D[a]) < 1e-15) { if (O[a] < L[a] || O[a] > Hh[a]) return 0; continue; }
    double inv = 1.0 / D[a], ta = (L[a] - O[a]) * inv, tb = (Hh[a] - O[a]) * inv;
    if (ta > tb) { double x = ta; ta = tb; tb = x; }
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t0 > t1) return 0;
  }
  return 1;
}
static inline int hitBox(const Box *b, V o, V d, double tmax, double *t, V *n) {
  V p = vsub(o, b->c);
  double O[3] = {dot(b->ax[0], p), dot(b->ax[1], p), dot(b->ax[2], p)};
  double D[3] = {dot(b->ax[0], d), dot(b->ax[1], d), dot(b->ax[2], d)};
  double Hh[3] = {b->h.x, b->h.y, b->h.z};
  double tn = -INF, tf = INF; int an = -1, af = -1; double sn = 0, sf = 0;
  for (int a = 0; a < 3; a++) {
    if (fabs(D[a]) < 1e-15) { if (O[a] < -Hh[a] || O[a] > Hh[a]) return 0; continue; }
    double inv = 1.0 / D[a], ta = (-Hh[a] - O[a]) * inv, tb = (Hh[a] - O[a]) * inv;
    double sa = -1, sb = 1;
    if (ta > tb) { double x = ta; ta = tb; tb = x; sa = 1; sb = -1; }
    if (ta > tn) { tn = ta; an = a; sn = sa; }
    if (tb < tf) { tf = tb; af = a; sf = sb; }
    if (tn > tf) return 0;
  }
  if (tn > EPS && tn < tmax) { *t = tn; *n = vs(b->ax[an], sn); return 1; }
  if (tf > EPS && tf < tmax && af >= 0) { *t = tf; *n = vs(b->ax[af], sf); return 1; }
  return 0;
}
// objets : 0 = sol, 1.. = sphères, 16.. = blocs de Pixel
static int intersect(V o, V d, double tmax, Hit *h) {
  int any = 0; h->t = tmax;
  if (d.y < 0) { double t = -o.y / d.y; if (t > EPS && t < h->t) { h->t = t; h->n = v3(0, 1, 0); h->m = FLOORM; h->obj = 0; any = 1; } }
  for (int i = 0; i < NS; i++) {
    double t;
    if (hitSphere(&SPH[i], o, d, h->t, &t)) { h->t = t; h->n = vs(vsub(vadd(o, vs(d, t)), SPH[i].c), 1.0 / SPH[i].r); h->m = SPH[i].m; h->obj = 1 + i; any = 1; }
  }
  if (hitAABB(DOGLO, DOGHI, o, d, h->t))
    for (int i = 0; i < NB; i++) {
      double t; V n;
      if (hitBox(&BOX[i], o, d, h->t, &t, &n)) { h->t = t; h->n = n; h->m = BOX[i].m; h->obj = 16 + i; any = 1; }
    }
  return any;
}
// un rayon vers le soleil est-il arrêté ? (le verre arrête aussi : la lumière qui le traverse vient des rebonds)
static int occluded(V o, V d, int *by) {
  double t; V n;
  if (d.y < 0 && o.y > 0) { if (by) *by = 0; return 1; }
  for (int i = 0; i < NS; i++) if (hitSphere(&SPH[i], o, d, INF, &t)) { if (by) *by = 1 + i; return 1; }
  if (hitAABB(DOGLO, DOGHI, o, d, INF))
    for (int i = 0; i < NB; i++) if (hitBox(&BOX[i], o, d, INF, &t, &n)) { if (by) *by = 16 + i; return 1; }
  return 0;
}

// ---------- matières ----------
static inline void onb(V n, V *t, V *b) {
  double s = n.z >= 0 ? 1.0 : -1.0, a = -1.0 / (s + n.z), c = n.x * n.y * a;
  *t = v3(1 + s * n.x * n.x * a, s * c, -s * n.x);
  *b = v3(c, s + n.y * n.y * a, -n.y);
}
static inline V toWorld(V l, V n) { V t, b; onb(n, &t, &b); return vadd(vadd(vs(t, l.x), vs(b, l.y)), vs(n, l.z)); }
static inline V toLocal(V w, V n) { V t, b; onb(n, &t, &b); return v3(dot(w, t), dot(w, b), dot(w, n)); }
static inline V reflect(V d, V n) { return vsub(d, vs(n, 2 * dot(d, n))); }
static inline double schlick(double c, double F0) { double m = 1 - c, m2 = m * m; return F0 + (1 - F0) * m2 * m2 * m; }
static inline V schlickV(double c, V F0) { double m = 1 - c, m2 = m * m, k = m2 * m2 * m; return vadd(F0, vs(vsub(v3(1, 1, 1), F0), k)); }
static inline double fresnelDiel(double ci, double ct, double eta) { // eta = n1/n2
  double rs = (eta * ci - ct) / (eta * ci + ct), rp = (ci - eta * ct) / (ci + eta * ct);
  return 0.5 * (rs * rs + rp * rp);
}
static inline double mis(double a, double b) { a *= a; b *= b; return a / (a + b); }
// GGX (Trowbridge-Reitz), alpha = rugosité²
static inline double ggxD(double ch, double a2) { double k = ch * ch * (a2 - 1) + 1; return a2 / (PI * k * k); }
static inline double ggxL(double c, double a2) { double c2 = c * c, t2 = (1 - c2) / fmax(c2, 1e-12); return 0.5 * (-1 + sqrt(1 + a2 * t2)); }
static V sampleVNDF(V wo, double a, double u1, double u2) { // Heitz 2018
  V vh = vnorm(v3(a * wo.x, a * wo.y, wo.z));
  double ls = vh.x * vh.x + vh.y * vh.y;
  V t1 = ls > 0 ? vs(v3(-vh.y, vh.x, 0), 1 / sqrt(ls)) : v3(1, 0, 0), t2 = cross(vh, t1);
  double r = sqrt(u1), ph = 2 * PI * u2, p1 = r * cos(ph), p2 = r * sin(ph), s = 0.5 * (1 + vh.z);
  p2 = (1 - s) * sqrt(fmax(0, 1 - p1 * p1)) + s * p2;
  V nh = vadd(vadd(vs(t1, p1), vs(t2, p2)), vs(vh, sqrt(fmax(0, 1 - p1 * p1 - p2 * p2))));
  return vnorm(v3(a * nh.x, a * nh.y, fmax(1e-9, nh.z)));
}
static inline V matAlbedo(const Mat *m, V p) { return m->tex ? floorAlbedo(p) : m->col; }
// les seuls miroirs parfaits : le verre et le chrome. Tout le reste est mat ou satiné : on peut y viser le soleil.
static inline int isDelta(const Mat *m) { return m->type == GLASS || (m->type == METAL && m->rough < 1e-3); }

static inline double coatProb(double co) { return 0.1 + 0.8 * schlick(co, 0.04); } // part des tirages pour le reflet du vernis
// f(wo, wi) (matières non spéculaires) et la densité avec laquelle sampleDir tire wi
static V evalBsdf2(const Mat *m, V alb, V n, V wo, V wi, double *pdf, V *fdiff) {
  double co = dot(n, wo), ci = dot(n, wi);
  *pdf = 0; *fdiff = v3(0, 0, 0);
  if (ci <= 0 || co <= 0) return v3(0, 0, 0);
  if (m->type == DIFF) { *pdf = ci / PI; *fdiff = vs(alb, 1 / PI); return *fdiff; }
  double a = m->rough * m->rough, a2 = a * a;
  V h = vnorm(vadd(wo, wi));
  double ch = dot(n, h), D = ggxD(ch, a2), lo = ggxL(co, a2), li = ggxL(ci, a2);
  double pdfS = D / ((1 + lo) * 4 * co), G2 = 1 / (1 + lo + li);
  if (m->type == COAT && m->rough == 0) { // vernis miroir (le reflet parfait est tiré à part) sur une base diffuse
    double F = schlick(co, 0.04);
    *pdf = (1 - F) * ci / PI;
    *fdiff = vs(alb, (1 - F) / PI);
    return *fdiff;
  }
  if (m->type == COAT) { // vernis satiné (GGX) sur une base diffuse
    double ps = coatProb(co), spec = schlick(dot(wo, h), 0.04) * D * G2 / (4 * co * ci);
    *pdf = ps * pdfS + (1 - ps) * ci / PI;
    *fdiff = vs(alb, (1 - schlick(co, 0.04)) / PI);
    return vadd(v3(spec, spec, spec), *fdiff);
  }
  if (m->type == METAL) { *pdf = pdfS; return vs(schlickV(dot(wo, h), m->col), D * G2 / (4 * co * ci)); }
  return v3(0, 0, 0);
}
static inline V evalBsdf(const Mat *m, V alb, V n, V wo, V wi, double *pdf) { V fd; return evalBsdf2(m, alb, n, wo, wi, pdf, &fd); }
static int sampleDir(const Mat *m, V n, V wo, Rng *r, V *wi) { // la part non spéculaire (pour un vernis miroir : sa base diffuse)
  double co = dot(n, wo);
  if (m->type == DIFF || (m->type == COAT && (m->rough == 0 || rnd(r) >= coatProb(co)))) {
    double u1 = rnd(r), u2 = rnd(r), rr = sqrt(u1), ph = 2 * PI * u2;
    *wi = toWorld(v3(rr * cos(ph), rr * sin(ph), sqrt(fmax(0, 1 - u1))), n);
    return 1;
  }
  double a = m->rough * m->rough;
  V wl = toLocal(wo, n), hl = sampleVNDF(wl, a, rnd(r), rnd(r)), il = reflect(vs(wl, -1), hl);
  if (il.z <= 0) return 0;
  *wi = toWorld(il, n);
  return 1;
}
static V sampleCone(V axis, double cosMax, Rng *r) {
  double ct = 1 - rnd(r) * (1 - cosMax), st = sqrt(fmax(0, 1 - ct * ct)), ph = 2 * PI * rnd(r);
  return toWorld(v3(st * cos(ph), st * sin(ph), ct), axis);
}

// ---------- un échantillon ----------
typedef struct { int n; double p[MAXDEPTH + 2][3]; int ev[MAXDEPTH + 2]; int obj[MAXDEPTH + 2]; double cmax; int cidx, cnee; } PathLog;
enum { EV_HIT, EV_REFLECT, EV_REFRACT, EV_SKY, EV_SUN, EV_EMIT, EV_DEAD };
static inline void logc(PathLog *g, V dl, int nee) { // la plus grosse part de lumière ajoutée, et où
  if (!g) return;
  double y = 0.2126 * dl.x + 0.7152 * dl.y + 0.0722 * dl.z;
  if (y > g->cmax) { g->cmax = y; g->cidx = g->n - 1; g->cnee = nee; }
}
static inline void logv(PathLog *g, V p, int ev, int obj) {
  if (!g || g->n >= MAXDEPTH + 2) return;
  g->p[g->n][0] = p.x; g->p[g->n][1] = p.y; g->p[g->n][2] = p.z; g->ev[g->n] = ev; g->obj[g->n] = obj; g->n++;
}
static int LIGHTTRACE = 1, CAMERA = 1; // les caustiques vues directement (caméra → surface → verre/chrome… → soleil) viennent des rayons partis du soleil
static V trace(V o, V d, Rng *r, uint64_t *rays, PathLog *g) {
  V L = v3(0, 0, 0), T = v3(1, 1, 1);
  int lastDelta = 1; double lastPdf = 0;
  int nD = 0, firstD = 0; // nombre de sommets non spéculaires ; le premier sommet (vu par la caméra) en est un
  int cGC = 0, cF = 0;    // depuis le dernier sommet non spéculaire : passages par le verre ou le chrome, reflets dans le sol
  V K0 = v3(1, 1, 1);     // au premier sommet : la part de f qui n'est pas diffuse (la part diffuse de ces chemins vient de photons())
  for (int depth = 0; depth < MAXDEPTH; depth++) {
    Hit h; (*rays)++;
    if (!intersect(o, d, INF, &h)) {
      V e = skyRad(d);
      int sun = dot(d, SUN) >= SUNCOS;
      // une caustique vue à travers le verre ou dans un miroir (caméra → miroirs → surface → verre/chrome… → soleil) : les photons
      // ne peuvent pas rejoindre la caméra par ce chemin, et la trouver au hasard depuis la caméra donne des points isolés très
      // brillants. Pour ces chemins seulement, le soleil est un disque plus large (10°) et moins lumineux, de même puissance
      // (« régularisation » : la caustique vue dans le miroir est un peu plus floue, son énergie est la même).
      int cov = LIGHTTRACE && lastDelta && cGC > 0 && firstD && nD == 1; // vue directement : photons() fait la part diffuse
      int sds = LIGHTTRACE && lastDelta && cGC > 0 && nD > 0 && !cov;
      if (sds) { // vue dans un miroir : soleil de 10° ; éclairage indirect (plusieurs rebonds diffus), très flou de toute façon : 25°
        double mc = nD == 1 ? MOLLCOS : MOLLCOS2, mk = nD == 1 ? MOLLK : MOLLK2;
        sun = dot(d, SUN) >= mc; if (sun) e = vadd(e, vs(SUNL, mk));
      }
      else if (sun) {
        double w = 1;
        if (!lastDelta) w = mis(lastPdf, SUNPDF);                          // tiré au hasard ; aussi visé directement
        else if (nD > 0 && cF == 1 && cGC == 0) w = mis(lastPdf, SUNPDF);  // par le sol miroir ; aussi visé (soleil virtuel)
        V ls = vs(SUNL, w);
        if (cov) ls = vmul(ls, K0); // part diffuse de la 1re surface : photons()
        e = vadd(e, ls);
      }
      L = vadd(L, vmul(T, e));
      logv(g, vadd(o, vs(d, 50)), sun ? EV_SUN : EV_SKY, -1);
      logc(g, vmul(T, e), 0);
      break;
    }
    V p = vadd(o, vs(d, h.t));
    const Mat *m = &MATS[h.m];
    if (m->type == EMIT) { L = vadd(L, vmul(T, m->emit)); logv(g, p, EV_EMIT, h.obj); break; }
    V n = h.n;
    if (m->type == GLASS) {
      int entering = dot(d, n) < 0;
      V nn = entering ? n : vs(n, -1);
      if (!entering) T = vmul(T, v3(exp(-m->absorb.x * h.t), exp(-m->absorb.y * h.t), exp(-m->absorb.z * h.t)));
      double eta = entering ? 1.0 / m->ior : m->ior, ci = -dot(d, nn), s2 = eta * eta * (1 - ci * ci);
      double F = 1, ct = 0;
      if (s2 < 1) { ct = sqrt(1 - s2); F = fresnelDiel(ci, ct, eta); }
      if (rnd(r) < F) { d = reflect(d, nn); o = vadd(p, vs(nn, EPS)); logv(g, p, EV_REFLECT, h.obj); }
      else { d = vnorm(vadd(vs(d, eta), vs(nn, eta * ci - ct))); o = vsub(p, vs(nn, EPS)); logv(g, p, EV_REFRACT, h.obj); }
      lastDelta = 1; cGC++;
    } else {
      V wo = vs(d, -1);
      if (dot(n, wo) < 0) n = vs(n, -1);
      V po = vadd(p, vs(n, EPS));
      double co = dot(n, wo);
      if (isDelta(m)) { // chrome : miroir parfait
        T = vmul(T, schlickV(co, m->col));
        d = reflect(d, n); o = po; lastDelta = 1; cGC++;
        logv(g, p, EV_REFLECT, h.obj);
      } else {
        V alb = matAlbedo(m, p);
        logv(g, p, EV_HIT, h.obj);
        // viser le soleil
        V l = sampleCone(SUN, SUNCOS, r);
        double cl = dot(n, l);
        if (cl > 0) {
          (*rays)++;
          if (!occluded(po, l, NULL)) {
            double pb; V f = evalBsdf(m, alb, n, wo, l, &pb);
            if (pb > 0) { V dl = vmul(T, vs(vmul(f, SUNL), cl * mis(SUNPDF, pb) / SUNPDF)); L = vadd(L, dl); logc(g, dl, 1); }
          }
        }
        // viser le soleil dans le sol miroir : vers le bas, jusqu'au sol, puis du sol jusqu'au vrai soleil
        if (p.y > 1e-4) {
          V lv = sampleCone(SUNV, SUNCOS, r);
          double cv = dot(n, lv);
          if (cv > 0 && lv.y < 0) {
            double tq = -p.y / lv.y; Hit hh;
            (*rays)++;
            if (!intersect(po, lv, tq * (1 - 1e-9), &hh)) {
              V q = vadd(p, vs(lv, tq)), ls = v3(lv.x, -lv.y, lv.z);
              (*rays)++;
              if (!occluded(vadd(q, v3(0, EPS, 0)), ls, NULL)) {
                double pb; V f = evalBsdf(m, alb, n, wo, lv, &pb);
                double Fq = schlick(-lv.y, 0.04);
                if (pb > 0) { V dl = vmul(T, vs(vmul(f, SUNL), cv * Fq * mis(SUNPDF, pb) / SUNPDF)); L = vadd(L, dl); logc(g, dl, 2); }
              }
            }
          }
        }
        // la suite : le reflet parfait du vernis (sol), ou la part non spéculaire
        double ps = (m->type == COAT && m->rough == 0) ? schlick(co, 0.04) : 0;
        if (ps > 0 && rnd(r) < ps) {
          d = reflect(d, n); o = po; lastDelta = 1; cF++;
          logv(g, p, EV_REFLECT, h.obj);
        } else {
          V wi; double pdf;
          if (!sampleDir(m, n, wo, r, &wi)) { logv(g, p, EV_DEAD, h.obj); break; }
          V fd, f = evalBsdf2(m, alb, n, wo, wi, &pdf, &fd);
          double ci = dot(n, wi);
          if (pdf <= 0 || ci <= 0) { logv(g, p, EV_DEAD, h.obj); break; }
          if (depth == 0) K0 = v3(f.x > 0 ? 1 - fd.x / f.x : 0, f.y > 0 ? 1 - fd.y / f.y : 0, f.z > 0 ? 1 - fd.z / f.z : 0);
          T = vmul(T, vs(f, ci / pdf)); lastDelta = 0; lastPdf = pdf;
          nD++; if (depth == 0) firstD = 1;
          cGC = 0; cF = 0;
          o = po; d = wi;
        }
      }
    }
    if (depth >= 3) { // roulette russe
      double q = fmin(0.95, vmax(T));
      if (rnd(r) >= q) { logv(g, o, EV_DEAD, -1); break; }
      T = vs(T, 1 / q);
    }
  }
  return L;
}

// ---------- les rayons partis du soleil (« light tracing ») pour les caustiques : soleil → verre/chrome… → surface → caméra ----------
// On vise chaque miroir (sphère de verre, sphère chromée) par un disque qui couvre sa silhouette vue du soleil ; un photon ne compte
// que s'il touche d'abord la sphère visée. Le soleil vu dans le sol miroir (« soleil virtuel ») éclaire aussi les sphères, par en
// dessous : ses photons partent du point du sol qui renvoie le soleil. À chaque surface non spéculaire, on relie le photon à la
// caméra (un point de l'objectif), pour la part diffuse de la surface.
static int TGT[8], VIRT[8], NT; static double PHI[8]; static double PHOTONS = 0.25; // photons par échantillon et par pixel
static uint64_t NPH[8]; static double APIX;
static void splat(V x, V n, const Mat *m, V wi, V T, Rng *r, double *buf, uint64_t *rays) {
  V pl = CPOS;
  if (APERT > 0) { double rr = APERT * sqrt(rnd(r)), a = 2 * PI * rnd(r); pl = vadd(CPOS, vadd(vs(CRIGHT, rr * cos(a)), vs(CUP, rr * sin(a)))); }
  V v = vsub(pl, x); double r2 = dot(v, v), dist = sqrt(r2); V wo = vs(v, 1 / dist);
  double cx = dot(n, wo);
  if (cx <= 0) return;
  V dc = vs(wo, -1); double cf = dot(dc, CFWD);
  if (cf <= 1e-6) return;
  V q = vsub(vadd(pl, vs(dc, FOCUS / cf)), CPOS); double qf = dot(q, CFWD);
  double px = (dot(q, CRIGHT) / qf / (TANV * W / H) + 1) * 0.5 * W, py = (1 - dot(q, CUP) / qf / TANV) * 0.5 * H;
  if (!(px >= 0 && px < W && py >= 0 && py < H)) return;
  Hit h; (*rays)++;
  if (intersect(vadd(x, vs(n, EPS)), wo, dist - 1e-4, &h)) return;
  double pdf; V fd; evalBsdf2(m, matAlbedo(m, x), n, wo, wi, &pdf, &fd);
  V c = vs(vmul(T, fd), cx / (r2 * cf * cf * cf * APIX));
  size_t i = 3 * ((size_t)(int)py * W + (int)px);
  buf[i] += c.x; buf[i + 1] += c.y; buf[i + 2] += c.z;
}
static void photon(int k, Rng *r, double *buf, uint64_t *rays) {
  const Sph *S = &SPH[TGT[k]];
  V w = sampleCone(VIRT[k] ? SUNV : SUN, SUNCOS, r), t, b; onb(w, &t, &b);
  double rr = S->r * 1.000001 * sqrt(rnd(r)), ph = 2 * PI * rnd(r);
  V pd = vadd(S->c, vadd(vs(t, rr * cos(ph)), vs(b, rr * sin(ph)))), o, d = vs(w, -1);
  V T = vs(SUNL, PHI[k]);
  if (!VIRT[k]) o = vadd(pd, vs(w, S->r + 60));
  else { // la lumière est descendue sur le sol, s'y est reflétée, et monte vers la sphère
    if (pd.y <= 0) return;
    V q = vadd(pd, vs(w, -pd.y / w.y)); q.y = 0;
    V ws = v3(w.x, -w.y, w.z);
    o = v3(q.x, EPS, q.z);
    (*rays)++;
    if (occluded(o, ws, NULL)) return;
    T = vs(T, schlick(ws.y, 0.04));
  }
  int nS = 0; // passages par le verre, le chrome ou le sol miroir
  for (int depth = 0; depth < MAXDEPTH; depth++) {
    Hit h; (*rays)++;
    if (!intersect(o, d, INF, &h)) return;
    if (depth == 0 && h.obj != 1 + TGT[k]) return;
    V p = vadd(o, vs(d, h.t));
    const Mat *m = &MATS[h.m];
    V n = h.n;
    if (m->type == GLASS) {
      int entering = dot(d, n) < 0;
      V nn = entering ? n : vs(n, -1);
      if (!entering) T = vmul(T, v3(exp(-m->absorb.x * h.t), exp(-m->absorb.y * h.t), exp(-m->absorb.z * h.t)));
      double eta = entering ? 1.0 / m->ior : m->ior, ci = -dot(d, nn), s2 = eta * eta * (1 - ci * ci);
      double F = 1, ct = 0;
      if (s2 < 1) { ct = sqrt(1 - s2); F = fresnelDiel(ci, ct, eta); }
      if (rnd(r) < F) { d = reflect(d, nn); o = vadd(p, vs(nn, EPS)); }
      else { d = vnorm(vadd(vs(d, eta), vs(nn, eta * ci - ct))); o = vsub(p, vs(nn, EPS)); }
      nS++;
      continue;
    }
    if (m->type == EMIT) return;
    V wi = vs(d, -1);
    if (dot(n, wi) < 0) n = vs(n, -1);
    V po = vadd(p, vs(n, EPS));
    double cwi = dot(n, wi);
    if (isDelta(m)) { T = vmul(T, schlickV(cwi, m->col)); d = reflect(d, n); o = po; nS++; continue; }
    if (nS == 0) return; // seuls comptent les photons passés d'abord par le verre ou le chrome
    // la caméra voit-elle ce point ? (sa part diffuse ; la caméra garde le reste)
    if (m->type == DIFF || m->type == COAT) splat(p, n, m, wi, T, r, buf, rays);
    // la suite du photon : le reflet parfait du sol (un miroir de plus) ; sinon il s'arrête (la caméra fait le reste)
    if (m->type == COAT && m->rough == 0 && rnd(r) < schlick(cwi, 0.04)) { d = reflect(d, n); o = po; nS++; continue; }
    return;
  }
}

static void camRay(double px, double py, Rng *r, V *o, V *d) {
  double sx = (2 * px / W - 1) * TANV * ((double)W / H), sy = (1 - 2 * py / H) * TANV;
  V dir = vnorm(vadd(CFWD, vadd(vs(CRIGHT, sx), vs(CUP, sy))));
  double u = rnd(r), v = rnd(r);
  if (APERT > 0) {
    V pf = vadd(CPOS, vs(dir, FOCUS / dot(dir, CFWD)));
    double rr = APERT * sqrt(u), a = 2 * PI * v;
    V lens = vadd(CPOS, vadd(vs(CRIGHT, rr * cos(a)), vs(CUP, rr * sin(a))));
    *o = lens; *d = vnorm(vsub(pf, lens));
  } else { *o = CPOS; *d = dir; }
}
static V sample(int x, int y, uint64_t s, uint64_t *rays, PathLog *g) {
  Rng r = seedRng((uint64_t)y * W + x, s);
  double px = x + rnd(&r), py = y + rnd(&r);
  V o, d;
  camRay(px, py, &r, &o, &d);
  logv(g, o, EV_HIT, -2);
  return trace(o, d, &r, rays, g);
}

// ---------- rendu en parallèle ----------
static double *ACC, *SPL[64];
static atomic_int NEXTROW;
static atomic_ullong NEXTPH;
static uint64_t PS0, PS1;
typedef struct { uint64_t rays, bad; char pad[48]; } Counter;
static Counter CNT[64];
static void *worker(void *arg) {
  int ti = (int)(intptr_t)arg;
  Counter *c = &CNT[ti];
  int y;
  while (CAMERA && (y = atomic_fetch_add(&NEXTROW, 1)) < H)
    for (int x = 0; x < W; x++) {
      double *a = &ACC[3 * ((size_t)y * W + x)];
      for (uint64_t s = PS0; s < PS1; s++) {
        V L = sample(x, y, s, &c->rays, NULL);
        if (!isfinite(L.x) || !isfinite(L.y) || !isfinite(L.z)) { c->bad++; continue; }
        a[0] += L.x; a[1] += L.y; a[2] += L.z;
      }
    }
  if (!LIGHTTRACE) return NULL;
  uint64_t per = 0; for (int k = 0; k < NT; k++) per += NPH[k];
  uint64_t total = (PS1 - PS0) * per, st, chunk = 4096;
  while ((st = atomic_fetch_add(&NEXTPH, chunk)) < total)
    for (uint64_t i = st; i < st + chunk && i < total; i++) {
      uint64_t s = PS0 + i / per, j = i % per; int k = 0;
      while (j >= NPH[k]) { j -= NPH[k]; k++; }
      Rng r = seedRng(0x7000000000ULL + (uint64_t)k * 0x100000000ULL + j, s);
      photon(k, &r, SPL[ti], &c->rays);
    }
  return NULL;
}
static void pass(uint64_t s0, uint64_t s1, int nt) {
  pthread_t th[64];
  PS0 = s0; PS1 = s1; atomic_store(&NEXTROW, 0); atomic_store(&NEXTPH, 0);
  for (intptr_t i = 0; i < nt; i++) pthread_create(&th[i], NULL, worker, (void *)i);
  for (int i = 0; i < nt; i++) pthread_join(th[i], NULL);
  for (int t = 0; t < nt; t++) {
    for (size_t i = 0; i < (size_t)3 * W * H; i++) ACC[i] += SPL[t][i];
    memset(SPL[t], 0, sizeof(double) * 3 * W * H);
  }
}
static uint64_t totalRays(int nt) { uint64_t t = 0; for (int i = 0; i < nt; i++) t += CNT[i].rays; return t; }
static uint64_t totalBad(int nt) { uint64_t t = 0; for (int i = 0; i < nt; i++) t += CNT[i].bad; return t; }
static void writeMean(const char *path, uint64_t spp) {
  float *f = malloc(sizeof(float) * 3 * W * H);
  for (size_t i = 0; i < (size_t)3 * W * H; i++) f[i] = (float)(ACC[i] / (double)spp);
  char tmp[600]; snprintf(tmp, sizeof tmp, "%s.tmp", path);
  FILE *fp = fopen(tmp, "wb"); fwrite(f, sizeof(float), (size_t)3 * W * H, fp); fclose(fp); rename(tmp, path);
  free(f);
}
static double now(clockid_t c) { struct timespec t; clock_gettime(c, &t); return t.tv_sec + t.tv_nsec * 1e-9; }

// ---------- l'image affichée : exposition, courbe filmique (ACES, ajustement de Narkowicz), sRGB, tramage ----------
static double aces(double x) { return clamp01((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)); }
static double l2s(double c) { return c <= 0.0031308 ? 12.92 * c : 1.055 * pow(c, 1 / 2.4) - 0.055; }

int main(int argc, char **argv) {
  if (argc < 2) { fprintf(stderr, "usage : voir l'en-tête de tracer.c\n"); return 1; }
  const char *mode = argv[1];
  if (!strcmp(mode, "tm")) {
    double ex = atof(argv[2]); W = atoi(argv[4]); H = atoi(argv[5]);
    const char *out = argv[6];
    float *f = malloc(sizeof(float) * 3 * W * H);
    FILE *fp = fopen(argv[3], "rb");
    if (!fp || fread(f, sizeof(float), (size_t)3 * W * H, fp) != (size_t)3 * W * H) { fprintf(stderr, "lecture %s\n", argv[3]); return 1; }
    fclose(fp);
    int rgba = strstr(out, ".rgba") != NULL;
    FILE *o = fopen(out, "wb");
    if (!rgba) fprintf(o, "P6\n%d %d\n255\n", W, H);
    unsigned char *px = malloc((size_t)W * H * 4);
    for (int i = 0; i < W * H; i++) {
      double dith = ((mix64((uint64_t)i * 2654435761ULL) >> 11) * (1.0 / 9007199254740992.0)) - 0.5;
      for (int c = 0; c < 3; c++) px[(rgba ? 4 : 3) * i + c] = (unsigned char)fmin(255, fmax(0, floor(255 * l2s(aces(ex * f[3 * i + c])) + 0.5 + dith)));
      if (rgba) px[4 * i + 3] = 255;
    }
    fwrite(px, 1, (size_t)W * H * (rgba ? 4 : 3), o); fclose(o);
    return 0;
  }
  W = atoi(argv[2]); H = atoi(argv[3]);
  setupScene();
  if (getenv("LIGHTTRACE")) LIGHTTRACE = atoi(getenv("LIGHTTRACE"));
  if (!strcmp(mode, "path")) {
    int x = atoi(argv[4]), y = atoi(argv[5]); uint64_t s = strtoull(argv[6], NULL, 10), rays = 0;
    PathLog g = {0};
    V L = sample(x, y, s, &rays, &g);
    printf("{\"x\":%d,\"y\":%d,\"s\":%llu,\"L\":[%.6g,%.6g,%.6g],\"v\":[", x, y, (unsigned long long)s, L.x, L.y, L.z);
    for (int i = 0; i < g.n; i++) printf("%s{\"p\":[%.6f,%.6f,%.6f],\"ev\":%d,\"obj\":%d}", i ? "," : "", g.p[i][0], g.p[i][1], g.p[i][2], g.ev[i], g.obj[i]);
    printf("],\"cam\":{\"pos\":[%.9f,%.9f,%.9f],\"fwd\":[%.9f,%.9f,%.9f],\"right\":[%.9f,%.9f,%.9f],\"up\":[%.9f,%.9f,%.9f],\"tanv\":%.9f},\"sun\":[%.9f,%.9f,%.9f]}\n",
           CPOS.x, CPOS.y, CPOS.z, CFWD.x, CFWD.y, CFWD.z, CRIGHT.x, CRIGHT.y, CRIGHT.z, CUP.x, CUP.y, CUP.z, TANV, SUN.x, SUN.y, SUN.z);
    return 0;
  }
  if (!strcmp(mode, "sig")) { // le trajet de l'échantillon S de chaque pixel d'une zone, en lettres : ./tracer sig W H X0 Y0 X1 Y1 S
    int x0 = atoi(argv[4]), y0 = atoi(argv[5]), x1 = atoi(argv[6]), y1 = atoi(argv[7]); uint64_t s = strtoull(argv[8], NULL, 10), rays = 0;
    for (int y = y0; y < y1; y++)
      for (int x = x0; x < x1; x++) {
        PathLog g = {0}; g.cidx = -1;
        V L = sample(x, y, s, &rays, &g);
        char b[128]; int n = 0;
        for (int i = 1; i < g.n && n < 120; i++) {
          int o = g.obj[i];
          b[n++] = o == 0 ? 'F' : o == 1 ? 'G' : o == 2 ? 'C' : o >= 16 ? 'P' : o == -1 ? 'S' : '?';
          b[n++] = g.ev[i] == EV_REFRACT ? 't' : g.ev[i] == EV_REFLECT ? 'r' : g.ev[i] == EV_SUN ? '*' : g.ev[i] == EV_SKY ? '.' : g.ev[i] == EV_DEAD ? 'x' : g.ev[i] == EV_EMIT ? 'e' : 'h';
        }
        b[n] = 0;
        printf("%d %d %.4f %s\n", x, y, 0.2126 * L.x + 0.7152 * L.y + 0.0722 * L.z, b);
      }
    return 0;
  }
  if (!strcmp(mode, "diag")) { // d'où viennent les points trop brillants d'une zone : ./tracer diag W H X0 Y0 X1 Y1 SPP SEUIL
    int x0 = atoi(argv[4]), y0 = atoi(argv[5]), x1 = atoi(argv[6]), y1 = atoi(argv[7]); uint64_t spp = strtoull(argv[8], NULL, 10); double th = atof(argv[9]);
    static char sig[4096][64]; static double sum[4096]; static int cnt[4096]; int ns = 0; double total = 0, big = 0; uint64_t rays = 0, nbig = 0;
    if (th < 0) { // seuil relatif : -K = K fois la moyenne de la zone
      double m0 = 0; uint64_t n0 = 0;
      for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) for (uint64_t k = 0; k < 64; k++) { V L = sample(x, y, 1000000 + k, &rays, NULL); m0 += 0.2126 * L.x + 0.7152 * L.y + 0.0722 * L.z; n0++; }
      th = -th * m0 / n0;
    }
    for (int y = y0; y < y1; y++)
      for (int x = x0; x < x1; x++)
        for (uint64_t k = 0; k < spp; k++) {
          PathLog g = {0}; g.cidx = -1;
          V L = sample(x, y, k, &rays, &g);
          double lum = 0.2126 * L.x + 0.7152 * L.y + 0.0722 * L.z;
          total += lum;
          if (lum < th) continue;
          big += lum; nbig++;
          char b[64]; int n = 0;
          for (int i = 1; i <= g.cidx && i < g.n && n < 60; i++) {
            int o = g.obj[i];
            b[n++] = o == 0 ? 'F' : o == 1 ? 'G' : o == 2 ? 'C' : o == 3 ? 'A' : o >= 16 ? 'P' : 'S';
            b[n++] = g.ev[i] == EV_REFRACT ? 't' : g.ev[i] == EV_REFLECT ? 'r' : g.ev[i] == EV_SUN ? '*' : g.ev[i] == EV_SKY ? '.' : 'h';
          }
          if (g.cnee) b[n++] = '>', b[n++] = g.cnee == 2 ? 'v' : '*';
          b[n] = 0;
          int j = 0; while (j < ns && strcmp(sig[j], b)) j++;
          if (j == ns && ns < 4096) { strcpy(sig[ns], b); ns++; }
          if (j < 4096) { sum[j] += lum; cnt[j]++; }
        }
    printf("moyenne %.4f ; échantillons > %.1f : %llu (%.1f %% de la lumière)\n", total / ((double)(x1 - x0) * (y1 - y0) * spp), th, (unsigned long long)nbig, 100 * big / total);
    for (int k = 0; k < 15; k++) { int b = -1; for (int j = 0; j < ns; j++) if (cnt[j] && (b < 0 || sum[j] > sum[b])) b = j; if (b < 0) break;
      printf("  %-30s %6d  %5.1f %% de la lumière\n", sig[b], cnt[b], 100 * sum[b] / total); cnt[b] = 0; }
    return 0;
  }
  if (!strcmp(mode, "aov")) { // au centre de chaque pixel, sans flou : l'objet vu, et quelle part du soleil il voit
    FILE *o = fopen(argv[4], "wb");
    unsigned char *obj = malloc((size_t)W * H); float *vis = malloc(sizeof(float) * W * H); unsigned char *blk = malloc((size_t)W * H);
    for (int y = 0; y < H; y++)
      for (int x = 0; x < W; x++) {
        int i = y * W + x;
        double sx = (2 * (x + 0.5) / W - 1) * TANV * ((double)W / H), sy = (1 - 2 * (y + 0.5) / H) * TANV;
        V d = vnorm(vadd(CFWD, vadd(vs(CRIGHT, sx), vs(CUP, sy)))); Hit h;
        obj[i] = 255; vis[i] = 0; blk[i] = 255;
        if (!intersect(CPOS, d, INF, &h)) continue;
        obj[i] = (unsigned char)h.obj;
        V p = vadd(CPOS, vs(d, h.t)), n = h.n;
        if (dot(n, d) > 0) n = vs(n, -1);
        V po = vadd(p, vs(n, EPS));
        Rng r = seedRng(i, 99); int seen = 0, by = 255;
        for (int k = 0; k < 256; k++) {
          V l = sampleCone(SUN, SUNCOS, &r); int b = 255;
          if (dot(n, l) > 0 && !occluded(po, l, &b)) seen++;
          else if (b != 255 && by == 255) by = b;
        }
        vis[i] = seen / 256.0f; blk[i] = (unsigned char)by;
      }
    fwrite(obj, 1, (size_t)W * H, o); fwrite(vis, sizeof(float), (size_t)W * H, o); fwrite(blk, 1, (size_t)W * H, o); fclose(o);
    return 0;
  }
  ACC = calloc((size_t)3 * W * H, sizeof(double));
  if (getenv("LIGHTTRACE")) LIGHTTRACE = atoi(getenv("LIGHTTRACE"));
  if (getenv("PHOTONS")) PHOTONS = atof(getenv("PHOTONS"));
  if (getenv("CAMERA")) CAMERA = atoi(getenv("CAMERA"));
  if (getenv("MOLL1")) { MOLLCOS = cos(atof(getenv("MOLL1")) * PI / 180); MOLLK = (1 - SUNCOS) / (1 - MOLLCOS); }
  if (getenv("MOLL2")) { MOLLCOS2 = cos(atof(getenv("MOLL2")) * PI / 180); MOLLK2 = (1 - SUNCOS) / (1 - MOLLCOS2); }
  for (int t = 0; t < 64; t++) SPL[t] = NULL;
  for (int t = 0; t < 16; t++) SPL[t] = calloc((size_t)3 * W * H, sizeof(double));
  { // les cibles des photons : les sphères de verre et de chrome, éclairées par le soleil et par son reflet dans le sol
    double sum = 0, Fv = schlick(SUN.y, 0.04), wt[8]; NT = 0;
    for (int i = 0; i < NS; i++)
      if (isDelta(&MATS[SPH[i].m]))
        for (int v = 0; v < 2; v++) { TGT[NT] = i; VIRT[NT] = v; wt[NT] = SPH[i].r * SPH[i].r * (v ? Fv : 1); sum += wt[NT]; NT++; }
    for (int k = 0; k < NT; k++) {
      double R = SPH[TGT[k]].r;
      NPH[k] = (uint64_t)fmax(1, llround(PHOTONS * W * H * wt[k] / sum));
      PHI[k] = (1.0 / SUNPDF) * PI * R * R / NPH[k];
    }
    APIX = (2 * TANV / H) * (2 * TANV / H);
  }
  if (!strcmp(mode, "preview")) {
    uint64_t spp = strtoull(argv[4], NULL, 10); int nt = argc > 6 ? atoi(argv[6]) : 4;
    double t0 = now(CLOCK_MONOTONIC);
    pass(0, spp, nt);
    writeMean(argv[5], spp);
    double dt = now(CLOCK_MONOTONIC) - t0;
    fprintf(stderr, "%llu éch./pixel en %.1f s : %.2f Mrayons/s, %.2f rayons par échantillon, %llu échantillons invalides\n", (unsigned long long)spp, dt,
            totalRays(nt) / dt / 1e6, (double)totalRays(nt) / ((double)W * H * spp), (unsigned long long)totalBad(nt));
    return 0;
  }
  if (!strcmp(mode, "render")) {
    const char *list = argv[4], *dir = argv[5]; int nt = argc > 6 ? atoi(argv[6]) : 4;
    FILE *fl = fopen(list, "r"); uint64_t S[4096]; int ns = 0; unsigned long long v;
    while (ns < 4096 && fscanf(fl, "%llu", &v) == 1) S[ns++] = v;
    fclose(fl);
    char path[600], ck[600]; snprintf(ck, sizeof ck, "%s/ckpt.bin", dir);
    uint64_t cur = 0; double wall = 0, cpu = 0;
    FILE *fc = fopen(ck, "rb");
    if (fc) { // reprise
      uint64_t hdr[4]; double tt[2];
      if (fread(hdr, 8, 4, fc) == 4 && hdr[1] == (uint64_t)W && hdr[2] == (uint64_t)H && fread(tt, 8, 2, fc) == 2 && fread(ACC, sizeof(double), (size_t)3 * W * H, fc) == (size_t)3 * W * H) {
        cur = hdr[0]; CNT[0].rays = hdr[3]; wall = tt[0]; cpu = tt[1];
        fprintf(stderr, "reprise à %llu éch./pixel\n", (unsigned long long)cur);
      } else { memset(ACC, 0, sizeof(double) * 3 * W * H); cur = 0; }
      fclose(fc);
    }
    snprintf(path, sizeof path, "%s/stats.tsv", dir);
    FILE *st = fopen(path, cur ? "a" : "w");
    if (!cur) fprintf(st, "spp\twall_s\tcpu_s\trays\tbad\n");
    double lastCk = now(CLOCK_MONOTONIC);
    for (int k = 0; k < ns; k++) {
      if (S[k] <= cur) continue;
      double w0 = now(CLOCK_MONOTONIC), c0 = now(CLOCK_PROCESS_CPUTIME_ID);
      pass(cur, S[k], nt);
      wall += now(CLOCK_MONOTONIC) - w0; cpu += now(CLOCK_PROCESS_CPUTIME_ID) - c0;
      cur = S[k];
      snprintf(path, sizeof path, "%s/s%05llu.f32", dir, (unsigned long long)cur);
      writeMean(path, cur);
      fprintf(st, "%llu\t%.3f\t%.3f\t%llu\t%llu\n", (unsigned long long)cur, wall, cpu, (unsigned long long)totalRays(nt), (unsigned long long)totalBad(nt));
      fflush(st);
      if (now(CLOCK_MONOTONIC) - lastCk > 60 || k == ns - 1) {
        char tmp[620]; snprintf(tmp, sizeof tmp, "%s.tmp", ck);
        FILE *o = fopen(tmp, "wb");
        uint64_t hdr[4] = {cur, (uint64_t)W, (uint64_t)H, totalRays(nt)}; double tt[2] = {wall, cpu};
        fwrite(hdr, 8, 4, o); fwrite(tt, 8, 2, o); fwrite(ACC, sizeof(double), (size_t)3 * W * H, o); fclose(o);
        rename(tmp, ck);
        lastCk = now(CLOCK_MONOTONIC);
        fprintf(stderr, "  %llu éch./pixel, %.0f s\n", (unsigned long long)cur, wall);
      }
    }
    fclose(st);
    return 0;
  }
  fprintf(stderr, "mode inconnu\n");
  return 1;
}
