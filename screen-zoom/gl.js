// Les deux mondes de 2026 sont calculés par lancer de rayons (raymarching de champs de distance) dans un shader WebGL.
// Le shader reçoit le rectangle du monde à calculer : il ne calcule que la partie visible, à la résolution de l'image,
// donc le monde reste net à tout grossissement. L'écran du monde (où tourne le jeu suivant) est passé en texture
// pour l'éclairage et les reflets ; l'image du jeu elle-même est posée par-dessus, nette, par le compositeur.
(function () {
  const P = window.PLAN;
  const Q = new URLSearchParams(location.search);
  const RES = +(Q.get('res') ?? 1); // échelle de calcul (1 = pleine résolution de l'image)
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920;
  const gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false });
  const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0, 1); }`;
  const HEAD = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;      // taille du rectangle calculé (pixels)
uniform vec4 uMap;      // x0, y0, x1, y1 : ce rectangle dans les coordonnées du monde
uniform vec4 uSkip;     // l'écran (x0, y0, x1, y1) : rien à calculer dedans, le jeu suivant y sera posé
uniform float uT, uDur;
uniform sampler2D uScreen; // l'image de l'écran (le jeu suivant), pour la lumière et les reflets
uniform vec3 uScreenAvg;
#define PI 3.14159265
#define TAU 6.2831853
float hash1(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float sdRBox(vec3 p, vec3 b, float r) { return sdBox(p, b - r) - r; }
float sdCap(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - r; }
float sdEll(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / k1; }
float smin(float a, float b, float k) { float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
// fréquence calée sur la boucle
float pw(float k) { return TAU * max(1., floor(k * uDur / TAU + .5)) / uDur; }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec2 layerCoord() { vec2 f = gl_FragCoord.xy / uRes; return vec2(mix(uMap.x, uMap.z, f.x), mix(uMap.y, uMap.w, 1. - f.y)); }
bool skipped(vec2 q) { return q.x > uSkip.x && q.x < uSkip.z && q.y > uSkip.y && q.y < uSkip.w; }
`;
  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); console.error(log); throw new Error(log); }
    return s;
  }
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  // un monde calculé : id, source du shader (après HEAD), taille de l'image d'écran
  window.glLayer = (id, src, extra = {}) => {
    const L = P.L.find((l) => l.id === id), li = P.L.indexOf(L);
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, HEAD + src));
    gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    const u = (n) => gl.getUniformLocation(pr, n);
    const tex = gl.createTexture();
    // l'image de l'écran : le monde suivant dessiné en petit (pour la lumière et les reflets)
    const ch = P.L[P.child(li)], TW = 192, TH = Math.round((TW * ch.H) / ch.W);
    const sc = U.mk(TW, TH), sg = sc.getContext('2d');
    let texT = null, avg = [0.5, 0.4, 0.3];
    function updateTex(T) {
      if (texT === T) return;
      texT = T;
      sg.setTransform(1, 0, 0, 1, 0, 0); sg.fillStyle = '#000'; sg.fillRect(0, 0, TW, TH);
      window.ZOOM.drawWorld(sg, P.child(li), { s: TW / ch.W, ox: 0, oy: 0 }, { x: 0, y: 0, x1: TW, y1: TH }, T, 3);
      const d = sg.getImageData(0, 0, TW, TH).data; let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const n = (d.length / 4) * 255; avg = [(r / n) ** 2.2, (g / n) ** 2.2, (b / n) ** 2.2];
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sc);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    window.ZOOM.layers[id] = {
      draw(g, T, M, vis) {
        updateTex(T);
        // le rectangle visible, en pixels de l'image, arrondi
        const x0 = Math.floor(vis.x), y0 = Math.floor(vis.y), x1 = Math.ceil(vis.x1), y1 = Math.ceil(vis.y1);
        const w = Math.max(1, Math.round((x1 - x0) * RES)), h = Math.max(1, Math.round((y1 - y0) * RES));
        gl.viewport(0, 0, w, h);
        gl.useProgram(pr);
        gl.enableVertexAttribArray(0); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.uniform2f(u('uRes'), w, h);
        gl.uniform4f(u('uMap'), (x0 - M.ox) / M.s, (y0 - M.oy) / M.s, (x1 - M.ox) / M.s, (y1 - M.oy) / M.s);
        const S = L.S, m = 0.5 / M.s; // l'écran, rétréci d'un demi-pixel (pas de liseré)
        gl.uniform4f(u('uSkip'), S.x + m, S.y + m, S.x + S.w - m, S.y + S.h - m);
        gl.uniform1f(u('uT'), T); gl.uniform1f(u('uDur'), P.DUR);
        gl.uniform3f(u('uScreenAvg'), ...avg);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u('uScreen'), 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        g.drawImage(cv, 0, cv.height - h, w, h, x0, y0, x1 - x0, y1 - y0);
        g.restore();
      },
      ...extra,
    };
  };
})();
