// « This video is building itself. » : tous les temps du clip, la partition et la caméra. Image et son lisent ce même fichier.
(function (root) {
  const DUR = 28.8, B = 0.6, S16 = 0.15; // 100 battements par minute : un temps = 18 images
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, lerp = (a, b, k) => a + (b - a) * k;
  const ramp = (t, a, b) => sm((t - a) / (b - a)), h1 = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const back = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2); // dépasse un peu puis se pose
  // les outils, un seul à la fois : début, nom, ce qu'il fait, couleur
  const TOOLS = [
    { t: 1.8, name: 'THINKING', sub: 'words become ideas', c: '#b79cff' }, { t: 3.6, name: 'CODE', sub: 'every star is a line of code', c: '#6fd3ff' },
    { t: 6.0, name: 'TERRAIN', sub: 'rain carves the valleys', c: '#7df0a8' }, { t: 8.4, name: 'SCULPTING', sub: 'one cube becomes a town', c: '#ffb06a' },
    { t: 10.8, name: 'MATERIALS', sub: 'cables carry the color', c: '#ff7fb2' }, { t: 13.2, name: 'PIANO ROLL', sub: 'every note lights a window', c: '#ffd84d' },
    { t: 15.6, name: 'ANIMATION', sub: 'pull the curve, he jumps', c: '#ff8a5c' }, { t: 19.2, name: 'RENDERING', sub: 'light, tile by tile', c: '#8fb4ff' },
    { t: 21.6, name: 'EDITING', sub: 'every step, one timeline', c: '#c6f36b' }];
  const FIN = 24.0, OUT = 26.6;
  const PROMPT = ['Make a tiny town on a', 'music box. Show every step.'], NCH = PROMPT.join('').length, T_TYPE = 1.32, CH0 = 15;
const T_END = 28.35, typed = (t) => (t >= T_END ? Math.floor(clamp((t - T_END) / (DUR - T_END - 0.03)) * CH0 + 0.001) : Math.min(NCH, CH0 + Math.floor(clamp(t / T_TYPE) * (NCH - CH0) + 0.001)));
  // accords : [début, fondamentale, notes de la boîte à musique]
  const CH = { F: [41, [65, 69, 72, 77, 81, 84]], Dm: [38, [65, 69, 74, 77, 81, 86]], Bb: [46, [65, 70, 74, 77, 82, 86]], C: [36, [64, 67, 72, 76, 79, 84]], FA: [45, [65, 69, 72, 77, 81, 84]] };
  const CHORDS = [[0, 'F'], [1.8, 'Dm'], [3.6, 'Bb'], [6.0, 'FA'], [8.4, 'C'], [10.8, 'Dm'], [13.2, 'Bb'], [15.6, 'FA'], [18.0, 'C'], [19.2, 'Dm'], [21.6, 'Bb'], [22.8, 'C'], [24, 'F'], [26.4, 'Bb'], [27.6, 'C'], [28.8, 'F']].map(([t, n]) => ({ t, n, root: CH[n][0], tones: CH[n][1] }));
  const chord = (t) => { let c = CHORDS[0]; for (const x of CHORDS) if (x.t <= t + 1e-6) c = x; return c; };
  const NOTES = []; { const pat = [0, 2, 3, 4, 5, 4, 3, 2]; for (let i = 0; i < (DUR - 13.2) / S16 - 0.5; i++) { const t = 13.2 + i * S16; if (t > 21.55 && t < 23.95 && i % 2) continue; NOTES.push({ t, m: chord(t).tones[pat[i % 8]] }); } }
  const LANES = [...new Set(NOTES.map((n) => n.m))].sort((a, b) => a - b); NOTES.forEach((n) => { n.lane = LANES.indexOf(n.m); }); const NL = LANES.length;
  // le chant, joué par-dessus dès que Pixel saute, complet à la fin
  const LEAD = [[18.0, 79, .3], [18.3, 81, .3], [18.6, 84, .6], [19.2, 86, .9], [20.1, 84, .3], [20.4, 81, .6], [21.0, 77, .6],
    [24, 84, .45], [24.45, 81, .15], [24.6, 84, .3], [24.9, 86, .3], [25.2, 89, .6], [25.8, 88, .3], [26.1, 84, .3], [26.4, 86, .45], [26.85, 82, .15], [27.0, 86, .3], [27.3, 84, .3], [27.6, 79, .3], [27.9, 81, .3], [28.2, 79, .6]];
  const PLUGS = [10.95, 11.4, 12.0, 12.6]; // herbe, murs, toits, eau
  const HOP = [16.2, 16.65, 0.10], JUMP = [18.0, 19.2, 1.05], PULL = [16.8, 17.7];
  const flip = (t) => ramp(t, JUMP[0] + 0.14, JUMP[1] - 0.16);
  function dogY(t) { for (const [a, b, h] of [HOP, JUMP]) if (t > a && t < b) { const u = (t - a) / (b - a); return h * 4 * u * (1 - u); } if (t > FIN - 0.6 && t < DUR) { const u = ((t % (2 * B)) / (2 * B)); return 0.16 * 4 * u * (1 - u); } return 0; }
  // sculpture : le cube, étiré, son toit, ses fenêtres, puis les copies
  const SC = { up: [8.55, 9.0], roof: [9.15, 9.6], win: 9.75, copy: [10.05, 10.8] };
  const TILE = [19.35, 21.35];
  // caméra : [t, distance, élévation°, cible y, décalage écran (0 = centre, + = plus haut), distance latérale suivie de la maison héros]
  const K = [[3.4, 62, 62, 0, 0.02, 0], [5.6, 86, 40, 0, 0.02, 0], [7.0, 84, 33, 2.2, 0.08, 0], [8.2, 80, 31, 2.4, 0.10, 0], [8.75, 19, 20, 0, 0.14, 1], [9.72, 18, 18, 0, 0.14, 1], [10.36, 90, 23, 0.6, 0.16, 0], [13.0, 86, 21, 0.6, 0.17, 0],
    [13.6, 90, 17, 0.6, -0.30, 0], [15.4, 86, 15, 0.6, -0.30, 0], [16.15, 28, 8, 10.0, 0.27, 0], [17.8, 27, 7, 10.0, 0.27, 0], [18.5, 36, 6, 11.4, 0.31, 0], [19.4, 90, 4, 2.6, -0.13, 0], [21.5, 87, 3.8, 2.6, -0.13, 0], [22.2, 84, 4, 2.6, -0.13, 0], [24.0, 80, 4, 2.6, -0.13, 0], [25.5, 48, 3.4, 6.4, -0.16, 0], [26.9, 86, 4, 2.6, -0.13, 0], [28.8, 90, 4, 2.6, -0.13, 0]];
  const cam = (t) => { if (t <= K[0][0]) return K[0].slice(1); let i = 0; while (i + 2 < K.length && K[i + 1][0] <= t) i++; const a = K[i], b = K[i + 1], k = sm((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => (j === 0 ? Math.exp(lerp(Math.log(v), Math.log(b[j + 1]), k)) : lerp(v, b[j + 1], k))); };
  const rot = (t) => 0.55 + 0.085 * (t - 9.4) + 0.05 * Math.max(0, t - 19.2);
  const tool = (t) => { let k = -1; TOOLS.forEach((x, i) => { if (t >= x.t && t < FIN) k = i; }); return k; };
  root.PLAN = { DUR, B, S16, clamp, sm, lerp, ramp, h1, back, TOOLS, FIN, OUT, PROMPT, NCH, CH0, T_TYPE, typed, T_END, CHORDS, chord, NOTES, LANES, NL, LEAD, PLUGS, HOP, JUMP, PULL, flip, dogY, SC, TILE, cam, rot, tool };
  if (typeof module !== 'undefined') module.exports = root.PLAN;
})(typeof window !== 'undefined' ? window : globalThis);
