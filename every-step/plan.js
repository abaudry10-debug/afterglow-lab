// Le minutage, lu par le montage et la bande-son. Il vient de plan.py (python export.py).
(function () {
  const P = window.PLANDATA, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, u) => a + (b - a) * u, h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  // à l'instant t : la version dehors (a), la version dedans (b), l'avancée de l'onde (u), le numéro du dernier pas (k)
  function ver(t) { if (t >= P.END - 1e-6) return { a: 1, b: 1, u: 1, k: 1 }; if (t >= P.DARK - 1e-6) return { a: 20, b: 20, u: 1, k: 19 }; let n = 0; for (const x of P.T) if (t >= x - 1e-6) n++; if (n <= 1) return { a: 1, b: 1, u: 1, k: n }; const u = (t - P.T[n - 1]) / P.WAVE; return u < 1 - 1e-6 ? { a: n - 1, b: n, u, k: n } : { a: n, b: n, u: 1, k: n }; }
  window.PLAN = { ...P, clamp, sm, lerp, h1, ver };
})();
