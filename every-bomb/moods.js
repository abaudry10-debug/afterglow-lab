// Les lumières du monde, version par version. Lu par la page et par jobs.mjs (le feu et la fumée reçoivent la même lumière que le décor).
(function () {
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, dirOf = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
  // ── les lumières du monde : jour, couchant, crépuscule, nuit ──
  const MOODS = {
    flat: { sun: norm([-0.55, 0.72, 0.50]), exp: 1 },
    day: { sun: dirOf(-2.05, 0.60), sunC: [3.1, 2.85, 2.45], ambU: [0.40, 0.56, 0.90], ambD: [0.34, 0.40, 0.52], z: [0.075, 0.21, 0.58], m: [0.24, 0.48, 0.90], h: [0.66, 0.83, 1.0], hs: [0.75, 0.86, 1.0], gl: [0.30, 0.26, 0.20], star: 0, aur: 0, fog: 0.00010, exp: 0.40, cov: -0.30, bloom: 0.045, sat: 1.10 },
    sunset: { sun: dirOf(-0.80, 0.25), sunC: [5.2, 2.35, 0.86], ambU: [0.36, 0.38, 0.66], ambD: [0.34, 0.25, 0.30], z: [0.07, 0.13, 0.40], m: [0.62, 0.33, 0.50], h: [1.75, 0.80, 0.42], hs: [2.3, 1.05, 0.40], gl: [1.6, 0.75, 0.28], star: 0, aur: 0, fog: 0.00016, exp: 0.52, cov: -0.40, bloom: 0.07, sat: 1.14 },
    dusk: { sun: dirOf(-0.95, 0.42), sunC: [0.17, 0.19, 0.35], ambU: [0.11, 0.165, 0.38], ambD: [0.10, 0.11, 0.21], z: [0.022, 0.042, 0.14], m: [0.085, 0.11, 0.30], h: [0.46, 0.27, 0.34], hs: [1.05, 0.46, 0.26], gl: [0.10, 0.06, 0.05], star: 0.35, aur: 0, fog: 0.00016, exp: 0.92, cov: -0.42, bloom: 0.08, sat: 1.12 },
    night: { sun: dirOf(0.72, 0.60), sunC: [0.26, 0.33, 0.50], ambU: [0.040, 0.062, 0.125], ambD: [0.026, 0.036, 0.066], z: [0.0055, 0.011, 0.031], m: [0.012, 0.027, 0.062], h: [0.032, 0.070, 0.115], hs: [0.045, 0.085, 0.13], gl: [0.05, 0.06, 0.08], star: 1, aur: 0.55, fog: 0.00013, exp: 1.40, cov: -0.46, bloom: 0.09, sat: 1.10 },
  };
  const moodOf = (v) => (v < 9 ? 'flat' : v < 13 ? 'day' : v < 15 ? 'sunset' : v < 19 ? 'dusk' : 'night');
  const O = { MOODS, moodOf }; if (typeof module !== 'undefined') module.exports = O; else window.MOODS = O;
})();
