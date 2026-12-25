// Les nuages simulés : pour chaque version, quel calcul (fire/sim.cpp), tourné de combien, retourné ou non, à quelle échelle. Lu par la page et par jobs.mjs.
(function () {
  const P = typeof module !== 'undefined' ? require('./plan.js') : window.PLAN, n = (sim, v, yaw, mir) => ({ sim, yaw, mir, scl: P.R(v) / 4.3 });
  const SIMS = { 14: n('near1', 14, 0, 1), 15: n('near2', 15, 0.7, 1), 16: n('near3', 16, 2.1, 1), 17: n('near1', 17, 2.6, -1), 18: n('near2', 18, 4.0, -1), 19: n('near3', 19, 5.0, -1), 20: { sim: 'final', yaw: 0.6, mir: 1, scl: 1.3 } };
  if (typeof module !== 'undefined') module.exports = SIMS; else window.SIMS = SIMS;
})();
