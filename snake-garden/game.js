// La vraie partie de Snake : grille 12 × 16, fruits tirés au hasard, collisions vérifiées à chaque coup.
// Le serpent est piloté par un algorithme : il garde toujours en tête un trajet qui passe par TOUTES les cases libres et finit à sa queue
// (donc il ne s'enferme jamais), et à chaque fruit il réarrange ce trajet pour y arriver le plus vite possible.
// Tout dépend d'une seule graine : même graine, même partie.
(function (root) {
  const GW = 12, GH = 16, NC = GW * GH, L0 = 16, GROW = 8;
  const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const NB = [...Array(NC).keys()].map((c) => { const x = c % GW, y = (c / GW) | 0, o = []; if (x) o.push(c - 1); if (x < GW - 1) o.push(c + 1); if (y) o.push(c - GW); if (y < GH - 1) o.push(c + GW); return o; });
  const nb = (c) => NB[c], adj = (a, b) => NB[a].includes(b);
  function circuit(R) { // un premier circuit : zigzag mélangé par « backbite » jusqu'à ce que ses deux bouts se touchent
    let p = []; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) p.push(y * GW + (y % 2 ? GW - 1 - x : x));
    for (let k = 0; ; k++) { if (k > 6000 && adj(p[0], p[NC - 1])) return p; if (R() < 0.5) p.reverse(); const e = p[NC - 1], n = NB[e].filter((c) => c !== p[NC - 2]), i = p.indexOf(n[(R() * n.length) | 0]); p = p.slice(0, i + 1).concat(p.slice(i + 1).reverse()); }
  }
  // réarranger le trajet p (tête et queue ne bougent pas, les pas de `lock` non plus) pour que la case f arrive le plus tôt possible
  const pos = new Int16Array(NC), buf = new Int16Array(NC + 1);
  function plan(p, f, lock, R, iters) {
    const n = p.length; pos.fill(-1); for (let i = 0; i < n; i++) pos[p[i]] = i; const c0 = p[0], fx = f % GW, fy = (f / GW) | 0, goal = Math.abs(c0 % GW - fx) + Math.abs(((c0 / GW) | 0) - fy); // au mieux : la ligne directe
    const locked = (i) => { const a = p[i], b = p[i + 1]; return lock[a] === b || lock[b] === a; };
    for (let it = 0; it < iters && pos[f] > goal; it++) {
      const T = 5 * (1 - it / iters), cur = pos[f], i = R() < 0.75 ? (R() * Math.min(n - 1, cur + 2)) | 0 : (R() * (n - 1)) | 0; if (locked(i)) continue; const a = p[i], b = p[i + 1], step = b - a, sd = NB[a], c = sd[(R() * sd.length) | 0], d = c + step;
      if (c === b || c === p[i - 1] && d === b || d < 0 || d >= NC || !adj(b, d) || !adj(c, d) || c - a !== d - b) continue; const x = pos[c], y = pos[d]; if (x < 0 || y < 0 || Math.abs(x - y) !== 1 || locked(Math.min(x, y))) continue;
      if (y === x + 1) { const lo = Math.min(i, x), hi = Math.max(i, x), nf = cur > lo && cur <= hi ? lo + 1 + hi - cur : cur; if (nf > cur && R() > Math.exp((cur - nf) / (T + 0.01))) continue; for (let l = lo + 1, r = hi; l < r; l++, r--) { const t = p[l]; p[l] = p[r]; p[r] = t; } for (let k = lo + 1; k <= hi; k++) pos[p[k]] = k; continue; }
      const lo = Math.min(i, y), hi = Math.max(i, y), ll = hi - lo, inL = (k) => k > lo && k <= hi, off = (R() * ll) | 0; // une boucle se détache : la recoller ailleurs
      for (let k = 0; k < ll; k++) { const ku = lo + 1 + (k + off) % ll, kv = lo + 1 + (k + off + 1) % ll, u = p[ku], v = p[kv]; if (lock[u] === v || lock[v] === u) continue; let done = false; for (const q of NB[u]) { const r = q + v - u; if (r < 0 || r >= NC || !adj(q, r) || !adj(r, v)) continue; const pq = pos[q], pr = pos[r]; if (pq < 0 || pr < 0 || inL(pq) || inL(pr)) continue; const A = pq > hi ? pq - ll : pq, B = pr > hi ? pr - ll : pr; if (Math.abs(A - B) !== 1 || (Math.min(A, B) === lo && ((q === p[lo] && r === p[hi + 1]) || (r === p[lo] && q === p[hi + 1])))) continue; if (lock[q] === r || lock[r] === q) continue;
        const m = Math.min(A, B), rev = A < B; let w = 0; const rest = (z) => p[z > lo ? z + ll : z]; for (let z = 0; z <= m; z++) buf[w++] = rest(z); // après q→u on parcourt la boucle à l'envers jusqu'à v ; sinon de v à u
        for (let z = 0; z < ll; z++) buf[w++] = p[lo + 1 + (rev ? (ku - lo - 1 - z + ll) % ll : (kv - lo - 1 + z) % ll)]; for (let z = m + 1; z < n - ll; z++) buf[w++] = rest(z);
        let nf = 0; while (buf[nf] !== f) nf++; if (nf <= cur || R() < Math.exp((cur - nf) / (T + 0.01))) { for (let z = 0; z < n; z++) { p[z] = buf[z]; pos[buf[z]] = z; } } done = true; break; } if (done) break; }
    }
  }
  // une partie pas à pas : le hasard de chaque fruit (sa case, puis le trajet) vient de la graine et du tirage donné pour ce fruit
  function start(seed) {
    const R = rng(seed), cyc = circuit(R), s0 = (R() * NC) | 0, at = (i) => cyc[(s0 + i) % NC], seq = [], route = []; for (let i = 0; i < L0; i++) seq.push(at(i)); for (let i = L0 - 1; i <= NC; i++) route.push(at(i)); // de la tête à la queue par toutes les cases libres
    const occ = new Uint8Array(NC); seq.forEach((c) => { occ[c] = 1; }); const lock = new Int16Array(NC).fill(-9); for (let i = 1; i < L0; i++) lock[seq[i - 1]] = seq[i]; // le trajet garde ces pas : le serpent finit dans la position exacte du départ (la vidéo boucle)
    return { seed, seq, route, occ, lock, pend: 0, tail: 0, len: L0, m: 0, fruits: [], tails: [0], graze: 0, over: false };
  }
  const clone = (g) => ({ ...g, seq: g.seq.slice(), route: g.route.slice(), occ: g.occ.slice(), fruits: g.fruits.map((f) => ({ ...f })), tails: g.tails.slice() });
  function fruit(g, pick, iters = 2500) { // un fruit apparaît sur une case libre au hasard ; le serpent joue jusqu'à l'avoir mangé (et, s'il ne reste qu'une case, jusqu'à ce qu'elle soit la dernière)
    const R = rng(g.seed * 7919 + g.fruits.length * 1009 + pick * 31), free = []; for (let c = 0; c < NC; c++) if (!g.occ[c]) free.push(c); const F = { c: free[(R() * free.length) | 0], from: g.m, eat: -1 }; g.fruits.push(F); plan(g.route, F.c, g.lock, R, iters);
    let wait = false; for (;;) {
      g.m++; const h = g.seq[g.seq.length - 1], go = g.route[1], end = go === F.c && g.len === NC - 1, prev = g.seq[g.seq.length - 2], ahead = h + h - prev;
      if (end) g.len++; else if (g.pend > 0) { g.pend--; g.len++; } else { g.occ[g.seq[g.tail]] = 0; g.tail++; g.route.push(g.seq[g.tail]); }
      if (g.occ[go] || !adj(h, go)) throw new Error('collision'); if (go !== ahead && ahead >= 0 && ahead < NC && adj(h, ahead) && g.occ[ahead]) g.graze++; // il allait se mordre et tourne au dernier moment
      g.occ[go] = 1; g.seq.push(go); g.route.shift(); g.tails.push(g.tail); if (end) { F.eat = g.m; g.over = true; if (new Set(g.seq.slice(g.tail)).size !== NC) throw new Error('plateau pas plein'); return g; }
      if (go === F.c && F.eat < 0) { F.eat = g.m; g.pend += Math.min(GROW, NC - g.len - g.pend - 1); if (NC - g.len - g.pend > 1) return g; wait = true; } if (wait && !g.pend) return g;
    }
  }
  const closed = (g) => g.over && g.seq.slice(-L0).every((c, i) => c === g.seq[i]);
  function play(seed, picks) { const g = start(seed); for (const k of picks) fruit(g, k); return g; }
  const API = { play, start, clone, fruit, closed, GROW, GW, GH, NC, L0, adj, nb }; if (typeof module !== 'undefined') module.exports = API; else root.GAME = API;
})(typeof window === 'undefined' ? globalThis : window);
