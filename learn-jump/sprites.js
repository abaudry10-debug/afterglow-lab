// Les dessins du clip, en lettres (une lettre = une couleur, « . » = transparent) ou calculés : Pixel, les piques,
// l'os d'arrivée, la petite tête de mort qui marque l'endroit où un Pixel est tombé.
(function (root) {
  const SP = {};
  // Pixel, le chien robot de Vesper : le sprite du jeu (repris de game-cheats/sprites.js), 2 images de course et le saut
  SP.DOG_PAL = { a: '#14101c', b: '#7d8799', c: '#dde4ef', d: '#a9b3c4', e: '#e8ffff', f: '#5ef0ff', g: '#ffcf4a', h: '#c9912a', i: '#c0423b' };
  const DOG = [
    '..........aa.aa.',
    '..........ba.ba.',
    '.........aaaaaa.',
    '.........acccca.',
    '.........addedaa',
    '.........addfdca',
    '....agghgabbbbaa',
    'ca.aahhhhiiiiaa.',
    '..aacccccccga...',
    '...adddddddda...',
    '...abbbbbbbba...',
    '...aaaaaaaaaab..',
    '....abab..abab..',
    '....aaaa..aaaa..',
    '................',
    '................',
  ];
  function legs(list) {
    const rows = DOG.map((r) => [...r]);
    rows[12] = [...'................']; rows[13] = [...'................'];
    for (const [lx, up] of list) {
      rows[12 - up][lx] = 'a'; rows[12 - up][lx + 1] = 'b';
      rows[13 - up][lx] = 'a'; rows[13 - up][lx + 1] = 'a';
    }
    return rows.map((r) => r.join(''));
  }
  SP.DOG = {
    stand: DOG,
    run0: legs([[4, 0], [6, 0], [10, 0], [12, 0]]),
    run1: legs([[3, 0], [7, 0], [9, 0], [13, 0]]),
    jump: legs([[2, 1], [5, 1], [11, 1], [13, 1]]),
  };
  // le pique : un grand triangle d'acier posé sur une plaque (repris de game-cheats)
  SP.SPIKE_PAL = { o: '#24152e', l: '#f1f4fb', m: '#aab2c8', d: '#646b8a', p: '#4b3a5c' };
  SP.SPIKE = [
    '................',
    '................',
    '.......oo.......',
    '......olmo......',
    '......olmo......',
    '.....ollmdo.....',
    '.....olmmdo.....',
    '....ollmmddo....',
    '....olmmmddo....',
    '...ollmmmdddo...',
    '...olmmmmdddo...',
    '..ollmmmmddddo..',
    '..olmmmmmddddo..',
    '.ollmmmmmdddddo.',
    '.oooooooooooooo.',
    '.pppppppppppppp.',
  ];
  // la tête de mort (7 × 7) : là où un Pixel est tombé
  SP.SKULL_PAL = { o: '#1a0d1e', w: '#ffe9ef', g: '#c9a6b4' };
  SP.SKULL = [
    '.ooooo.',
    'owwwwwo',
    'owowowo',
    'owwwwwo',
    'oowwwoo',
    '.owgwo.',
    '..ooo..',
  ];
  // l'os d'arrivée (16 × 10) : quatre boules et un manche, contour sombre, reflets
  SP.boneRows = () => {
    const W = 16, H = 10, rows = [];
    const knobs = [[3, 2.6], [3, 6.6], [12, 2.6], [12, 6.6]];
    const inside = (x, y) => knobs.some(([kx, ky]) => (x - kx) ** 2 + (y - ky) ** 2 <= 5.3) || (x >= 3 && x <= 12 && y >= 3.4 && y <= 5.8);
    for (let y = 0; y < H; y++) {
      let r = '';
      for (let x = 0; x < W; x++) {
        const cx = x + 0.5, cy = y + 0.5;
        if (inside(cx, cy)) {
          const edge = !inside(cx - 1, cy) || !inside(cx + 1, cy) || !inside(cx, cy - 1) || !inside(cx, cy + 1);
          r += edge ? 'o' : !inside(cx - 1, cy - 1) ? 'h' : !inside(cx + 1, cy + 1) ? 's' : 'y';
        } else r += '.';
      }
      rows.push(r);
    }
    return rows;
  };
  SP.BONE_PAL = { o: '#5a2f12', y: '#ffd25e', h: '#fff4c8', s: '#d99a2b' };
  root.JUMP_SPRITES = SP;
  if (typeof module !== 'undefined') module.exports = SP;
})(typeof window !== 'undefined' ? window : globalThis);
