// Le moteur : un vrai rendu « différé » comme dans les jeux, écrit de zéro en WebGL2.
// Chaque image passe par les mêmes étapes que celles du clip, dans cet ordre :
//   1. carte des ombres (la scène vue du soleil)      2. reflet (la scène redessinée à l'envers, sous l'eau)
//   3. G-buffer : couleur, normale, distance          4. occlusion ambiante (SSAO)
//   5. éclairage (soleil, ombres, ciel, brouillard)   6. l'eau (reflet, transparence, vagues)
//   7. fil de fer (le maillage)                       8. rayons de lumière   9. halo (bloom)   10. étalonnage
// Le clip montre ces étapes une à une : chaque pixel sait à quelle étape il en est (au-dessus ou au-dessous du balayage),
// donc une seule image calculée montre deux étapes à la fois, sans tricher.
(function () {
  const S = window.SCENE;
  // ---------- matrices (colonnes) ----------
  const M4 = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
    ortho(l, r, b, t, n, f) { const o = new Float32Array(16); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
    look(e, c, up) {
      const f = norm([c[0] - e[0], c[1] - e[1], c[2] - e[2]]), s = norm(cross(f, up)), u = cross(s, f);
      const o = new Float32Array(16);
      o[0] = s[0]; o[4] = s[1]; o[8] = s[2]; o[1] = u[0]; o[5] = u[1]; o[9] = u[2]; o[2] = -f[0]; o[6] = -f[1]; o[10] = -f[2];
      o[12] = -(s[0] * e[0] + s[1] * e[1] + s[2] * e[2]); o[13] = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]); o[14] = f[0] * e[0] + f[1] * e[1] + f[2] * e[2]; o[15] = 1;
      return { m: o, f, s, u };
    },
  };
  function norm(v) { const l = Math.hypot(...v); return v.map((x) => x / l); }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

  const SUN = norm([0.072, 0.098, -1]);

  // ---------- GLSL commun ----------
  const COMMON = `
precision highp float; precision highp sampler2D;
uniform vec3 uSun; uniform float uTime; uniform float uW;
uniform vec3 uCam, uCF, uCR, uCU; uniform vec2 uTan; uniform vec2 uRes;
uniform float uStA, uStB, uWipe;
uniform mat4 uLightVP; uniform sampler2D uShadow; uniform vec2 uShadowRes;
const vec3 SUNC = vec3(1.75, 1.02, 0.55) * 2.6;
float stageAt(){ float v = 1.0 - gl_FragCoord.y / uRes.y; return v < uWipe ? uStB : uStA; }
float h31(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm3(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a*n3(p); p = p*2.03 + 7.1; a *= .5; } return s; }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm2(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 6; i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }
// le ciel : dégradé, halo du soleil, disque, nuages éclairés par en dessous
vec3 skyBase(vec3 d){
  float h = max(d.y, 0.0), mu = dot(d, uSun);
  vec3 zen = vec3(0.075, 0.12, 0.33), mid = vec3(0.42, 0.30, 0.52), hor = vec3(1.25, 0.56, 0.26);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.16, h));
  c = mix(c, zen, smoothstep(0.1, 0.6, h));
  c += vec3(1.3, 0.55, 0.18) * pow(max(mu, 0.), 6.) * 0.9 * (1. - 0.6*smoothstep(0., 0.4, h));
  c += vec3(1.6, 0.9, 0.45) * pow(max(mu, 0.), 90.) * 2.2;
  if (d.y < 0.0) c = mix(c, vec3(0.30, 0.18, 0.16), smoothstep(0.0, -0.08, d.y));
  return c;
}
vec3 sky(vec3 d, bool clouds){
  vec3 c = skyBase(d);
  float mu = dot(d, uSun);
  c += vec3(40., 30., 18.) * smoothstep(0.99985, 0.99992, mu);
  if (clouds && d.y > 0.004){
    vec2 uv = d.xz / (d.y + 0.035) * 1.4;
    float k = fbm2(uv * vec2(0.55, 1.6) + vec2(uTime * 0.0, 0.));
    float band = smoothstep(0.012, 0.06, d.y) * (1. - smoothstep(0.18, 0.42, d.y));
    float dens = smoothstep(0.50, 0.78, k) * band;
    float dens2 = smoothstep(0.55, 0.85, fbm2(uv * vec2(0.25, 2.8) + 11.)) * smoothstep(0.08, 0.2, d.y) * (1. - smoothstep(0.35, 0.7, d.y));
    float edge = pow(max(mu, 0.), 10.);
    vec3 lit = mix(vec3(0.95, 0.42, 0.38), vec3(2.6, 1.4, 0.6), edge) * (0.55 + 0.6 * smoothstep(0.55, 0.95, k));
    vec3 shade = vec3(0.30, 0.18, 0.30);
    vec3 cc = mix(shade, lit, smoothstep(0.45, 0.9, k + edge * 0.3));
    c = mix(c, cc, dens * 0.92);
    c = mix(c, mix(vec3(0.85, 0.45, 0.5), vec3(1.9, 1.1, 0.6), edge), dens2 * 0.55);
  }
  return c;
}
vec3 skyAmb(vec3 n){
  vec3 up = vec3(0.20, 0.25, 0.48), down = vec3(0.13, 0.09, 0.07);
  vec3 c = mix(down, up, n.y * 0.5 + 0.5);
  c += vec3(0.55, 0.30, 0.18) * max(dot(n, normalize(vec3(uSun.x, 0.15, uSun.z))), 0.) * 0.55;
  return c;
}
// la couleur de chaque matériau, calculée au pixel près à partir de sa position (aucune texture)
vec3 albedo(float mat, vec3 p, vec3 n, vec3 vc){
  if (mat < 0.5){ // terrain
    float k = fbm3(p * 0.35), k2 = n3(p * 2.7);
    vec3 grass = mix(vec3(0.16, 0.24, 0.06), vec3(0.40, 0.37, 0.14), smoothstep(0.4, 0.7, k));
    grass *= 0.8 + 0.4 * k2;
    vec3 sand = mix(vec3(0.58, 0.50, 0.36), vec3(0.34, 0.29, 0.21), smoothstep(0.5, -0.3, p.y));
    vec3 mud = mix(vec3(0.28, 0.25, 0.18), vec3(0.16, 0.17, 0.13), smoothstep(-0.5, -3.0, p.y));
    vec3 rock = vec3(0.40, 0.36, 0.31) * (0.7 + 0.5 * k2);
    vec3 c = p.y < -0.2 ? mud : mix(sand, grass, smoothstep(0.25 + 0.4*k, 0.9 + 0.4*k, p.y));
    if (p.y < -0.2) c = mix(mud, sand, smoothstep(-0.9, -0.2, p.y));
    c = mix(c, rock, smoothstep(0.82, 0.62, n.y) * step(0.0, p.y));
    if (p.z < -120.) c = mix(c, vec3(0.13, 0.19, 0.07) * (0.8 + 0.4*k2), smoothstep(1.5, 5., p.y) * smoothstep(0.7, 0.85, n.y));
    return c;
  }
  if (mat < 1.5){ // marbre usé
    float k = fbm3(p * 1.3), st = fbm3(vec3(p.x * 4., p.y * 0.35, p.z * 4.));
    vec3 c = vc * (0.78 + 0.32 * k);
    c *= 1.0 - 0.32 * smoothstep(0.45, 0.75, st);
    c = mix(c, vec3(0.30, 0.33, 0.14), smoothstep(0.55, 0.9, n.y) * smoothstep(0.45, 0.65, fbm3(p * 2.1)) * 0.8);
    c *= 0.75 + 0.25 * smoothstep(2.0, 3.6, p.y);
    return c;
  }
  if (mat < 2.5){ float k = fbm3(p * 2.2); return vc * (0.55 + 0.9 * k) * (1.0 + 0.25 * smoothstep(0.3, 0.9, n.y)); }
  if (mat < 3.5) return vc * (0.6 + 0.6 * n3(p * vec3(9., 1.2, 9.)));
  if (mat < 4.5){ // rocher
    float k = fbm3(p * 1.6), l = n3(p * 6.);
    float k3 = n3(p * 14.);
    vec3 c = vec3(0.46, 0.41, 0.35) * (0.62 + 0.5 * k + 0.25 * k3);
    c = mix(c, vec3(0.60, 0.55, 0.38), smoothstep(0.66, 0.72, l) * 0.35);
    c = mix(c, vec3(0.22, 0.27, 0.10), smoothstep(0.7, 0.95, n.y) * smoothstep(0.5, 0.62, k) * 0.8);
    return c;
  }
  if (mat < 6.5) return vc;
  if (mat < 7.5){ // montagnes
    float k = fbm3(p * 0.02);
    vec3 c = mix(vec3(0.24, 0.25, 0.20), vec3(0.36, 0.33, 0.30), smoothstep(0.35, 0.65, k));
    c = mix(c, vec3(0.12, 0.17, 0.08), smoothstep(0.75, 0.9, n.y) * (1. - smoothstep(60., 140., p.y)));
    c = mix(c, vec3(0.92, 0.92, 0.98), smoothstep(190., 240., p.y + 40.*k) * smoothstep(0.55, 0.75, n.y));
    return c;
  }
  return vc;
}
float shadowAt(vec3 p, vec3 n, float rot){
  vec4 q = uLightVP * vec4(p + n * 0.06, 1.0);
  vec3 s = q.xyz / q.w * 0.5 + 0.5;
  if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1. || s.z > 1.) return 1.0;
  float sum = 0.0, b = 0.00035;
  vec2 px = 1.0 / uShadowRes;
  float ca = cos(rot), sa = sin(rot);
  for (int i = 0; i < 12; i++){
    float a = float(i) * 2.39996, r = sqrt(float(i) + 0.5) / 3.5;
    vec2 o = vec2(cos(a), sin(a)) * r * 2.2;
    o = vec2(ca*o.x - sa*o.y, sa*o.x + ca*o.y);
    float d = texture(uShadow, s.xy + o * px).r;
    sum += s.z - b > d ? 0.0 : 1.0;
  }
  return sum / 12.0;
}
// la lumière d'un point, selon l'étape : 5 soleil, 6 + ombres, 7 + ciel et occlusion, 9 + brouillard
vec3 shade(float st, vec3 alb, float mat, vec3 p, vec3 n, vec3 v, float sh, float ao){
  if (mat > 5.5 && mat < 6.5) return alb * 7.0;
  float ndl = max(dot(n, uSun), 0.0);
  float s = st >= 6.0 ? sh : 1.0;
  vec3 c = alb * SUNC * ndl * s;
  if (mat > 1.5 && mat < 2.5 || mat > 7.5){ // feuilles et herbe : la lumière les traverse
    float rim = mat > 7.5 ? 1.0 : pow(1.0 - max(dot(n, -v), 0.), 2.0);
    float tr = pow(max(dot(v, uSun), 0.), mat > 7.5 ? 3. : 8.) * rim;
    c += alb * vec3(0.9, 0.85, 0.4) * SUNC * tr * (mat > 7.5 ? 0.42 : 0.5) * s;
  }
  if (mat > 0.5 && mat < 1.5 || mat > 3.5 && mat < 5.5){ // reflet du soleil (pierre, chien)
    vec3 h = normalize(uSun - v);
    c += SUNC * pow(max(dot(n, h), 0.), 32.) * 0.08 * s * ndl;
  }
  if (st >= 7.0) c += alb * skyAmb(n) * ao * 0.8;
  return c;
}
vec3 fogIt(vec3 c, vec3 p, vec3 v, float dist){
  float hf = exp(-max(p.y, 0.) * 0.006);
  float f = 1.0 - exp(-dist * 0.0011 * hf);
  float mu = max(dot(v, uSun), 0.);
  vec3 fc = mix(vec3(0.42, 0.30, 0.42), vec3(0.95, 0.52, 0.30), pow(mu, 3.0));
  fc += vec3(1.4, 0.7, 0.3) * pow(mu, 24.) * 0.45;
  c = mix(c, fc, f);
  // un voile bas, doré, sur l'eau
  float mist = (1.0 - exp(-dist * 0.004)) * exp(-max(p.y, 0.) * 0.5) * 0.1;
  return mix(c, fc, mist);
}
`;

  // ---------- programmes ----------
  let gl, W, H, RS;
  function compile(vs, fs, name) {
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(o); throw new Error(name + ': ' + log + '\n' + s.split('\n').map((l, i) => (i + 1) + ' ' + l).filter((l, i) => /ERROR: \d+:(\d+)/.test(log) && Math.abs(i + 1 - +log.match(/ERROR: \d+:(\d+)/)[1]) < 3).join('\n')); } return o; };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, '#version 300 es\n' + vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, '#version 300 es\n' + fs));
    gl.bindAttribLocation(p, 0, 'aP'); gl.bindAttribLocation(p, 1, 'aN'); gl.bindAttribLocation(p, 2, 'aC'); gl.bindAttribLocation(p, 3, 'aM'); gl.bindAttribLocation(p, 4, 'aWd');
    gl.bindAttribLocation(p, 5, 'aI0'); gl.bindAttribLocation(p, 6, 'aI1');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' link: ' + gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function tex(w, h, fmt = gl.RGBA16F, filter = gl.LINEAR) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { t, w, h };
  }
  function fbo(colors, depth) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    colors.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.t, 0));
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.t, 0);
    gl.drawBuffers(colors.length ? colors.map((c, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('fbo ' + st);
    const w = (colors[0] ?? depth).w, h = (colors[0] ?? depth).h;
    return { f, w, h };
  }

  // ---------- les shaders de chaque passe ----------
  const VS_MESH = `
in vec3 aP; in vec3 aN; in vec3 aC; in float aM; in float aWd;
uniform mat4 uVP; uniform float uMirror;
out vec3 vP; out vec3 vN; out vec3 vC; out float vM;
uniform float uTime, uW;
void main(){
  vec3 p = aP;
  if (aWd > 0.0){ float ph = dot(aP.xz, vec2(0.13, 0.07)); p.xz += vec2(sin(uTime * uW * 2.0 + ph), cos(uTime * uW * 3.0 + ph * 1.3) * 0.5) * aWd * 0.09; }
  vP = p; vN = aN; vC = aC; vM = aM;
  if (uMirror > 0.5) p.y = -p.y;
  gl_Position = uVP * vec4(p, 1.0);
}`;
  const VS_GRASS = `
in vec2 aP; in vec4 aI0; in vec4 aI1;
uniform mat4 uVP; uniform float uTime, uW;
out vec3 vP; out vec3 vN; out vec3 vC; out float vM;
void main(){
  float rot = aI0.w, h = aI1.x, w = aI1.y, bend = aI1.z, y = aP.y;
  vec2 dir = vec2(cos(rot), sin(rot));
  float ph = dot(aI0.xz, vec2(0.23, 0.11));
  float wind = (sin(uTime * uW * 3.0 + ph * 2.0 + aI0.x * 0.4) * 0.6 + sin(uTime * uW * 7.0 + ph * 5.0) * 0.25 + 0.55) * 0.32;
  vec3 side = vec3(-dir.y, 0.0, dir.x);
  vec3 p = aI0.xyz + side * aP.x * w + vec3(0.0, y * h, 0.0);
  float yy = y * y;
  p.xz += dir * bend * h * yy + vec2(0.85, 0.35) * wind * h * yy;
  p.y -= (bend * bend + wind * wind) * 0.35 * h * yy;
  vP = p;
  vN = normalize(vec3(dir.x, 1.2, dir.y));
  float flower = aI1.w;
  vec3 base = vec3(0.03, 0.055, 0.015), tip = mix(vec3(0.15, 0.27, 0.06), vec3(0.46, 0.40, 0.16), smoothstep(0.45, 1.0, clamp(aI1.w, 0., 1.)));
  vC = mix(base, tip, smoothstep(0.0, 0.85, y));
  if (flower >= 2.0 && y > 0.7){ vC = flower < 3.0 ? vec3(0.85, 0.82, 0.75) : vec3(0.95, 0.68, 0.12); }
  vM = 8.0;
  gl_Position = uVP * vec4(p, 1.0);
}`;
  const FS_GBUF = `
${COMMON}
in vec3 vP; in vec3 vN; in vec3 vC; in float vM;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main(){
  vec3 n = normalize(vN);
  vec3 v = vP - uCam;
  if (dot(n, v) > 0.0 && (vM > 7.5 || vM > 4.5 && vM < 6.5)) n = -n;
  if (vM > 7.5) n = normalize(mix(n, vec3(0, 1, 0), 0.3));
  o0 = vec4(albedo(vM, vP, n, vC), vM);
  o1 = vec4(n, dot(v, uCF));
}`;
  const FS_SHADOW = `precision highp float; in vec3 vP; in vec3 vN; in vec3 vC; in float vM; out vec4 o; void main(){ o = vec4(1); }`;
  const FS_REFL = `
${COMMON}
in vec3 vP; in vec3 vN; in vec3 vC; in float vM;
out vec4 o;
void main(){
  if (vP.y < -0.05) discard;
  vec3 n = normalize(vN);
  vec3 v = normalize(vP - vec3(uCam.x, -uCam.y, uCam.z));
  v.y = -v.y;
  vec3 c = shade(10.0, albedo(vM, vP, n, vC), vM, vP, n, v, shadowAt(vP, n, 0.0), 0.8);
  o = vec4(fogIt(c, vP, v, length(vP - uCam)), 1.0);
}`;
  const VS_QUAD = `in vec3 aP; out vec2 vUV; void main(){ vUV = aP.xy * 0.5 + 0.5; gl_Position = vec4(aP.xy, 0.0, 1.0); }`;
  const FS_SKYREFL = `
${COMMON}
in vec2 vUV; out vec4 o;
void main(){
  vec2 ndc = vUV * 2.0 - 1.0;
  vec3 d = normalize(uCF + uCR * ndc.x * uTan.x + uCU * ndc.y * uTan.y);
  d.y = abs(d.y);
  o = vec4(sky(d, true), 1.0);
}`;
  const FS_SSAO = `
${COMMON}
in vec2 vUV; out vec4 o;
uniform sampler2D uG1;
void main(){
  vec4 g = texture(uG1, vUV);
  float z = g.w;
  if (z > 5000.0){ o = vec4(1); return; }
  vec2 ndc = vUV * 2.0 - 1.0;
  vec3 P = vec3(ndc * uTan * z, -z);
  vec3 N = vec3(dot(g.xyz, uCR), dot(g.xyz, uCU), -dot(g.xyz, uCF));
  float rad = 0.55 + z * 0.012;
  float a0 = h21(gl_FragCoord.xy) * 6.2831;
  vec3 t = normalize(cross(N, vec3(cos(a0), sin(a0), 0.37)));
  vec3 b = cross(N, t);
  float occ = 0.0;
  for (int i = 0; i < 14; i++){
    float fi = float(i);
    float r = (fi + 0.5) / 14.0; r = mix(0.12, 1.0, r * r);
    float a = fi * 2.39996, e = fract(fi * 0.618) * 0.85 + 0.1;
    vec3 k = normalize(t * cos(a) * sqrt(1. - e*e) + b * sin(a) * sqrt(1. - e*e) + N * e) * r * rad;
    vec3 s = P + k;
    vec2 su = (s.xy / -s.z) / uTan * 0.5 + 0.5;
    float sz = texture(uG1, su).w;
    float range = smoothstep(0.0, 1.0, rad / abs(z - sz));
    occ += (sz < -s.z - 0.02 * z * 0.02 - 0.02 ? 1.0 : 0.0) * range;
  }
  o = vec4(vec3(1.0 - occ / 14.0 * 0.95), 1.0);
}`;
  const FS_RESOLVE = `
${COMMON}
in vec2 vUV; out vec4 o;
uniform sampler2D uG0, uG1, uAO;
uniform vec2 uAORes;
float aoAt(vec2 uv, float z){
  float s = 0.0, w = 0.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){
    vec2 q = uv + vec2(float(i), float(j)) / uAORes;
    float zz = texture(uG1, q).w;
    float k = exp(-abs(zz - z) / (0.05 * z + 0.05) * 2.0);
    s += texture(uAO, q).r * k; w += k;
  }
  return s / max(w, 1e-4);
}
void main(){
  float st = stageAt();
  vec4 g0 = texture(uG0, vUV), g1 = texture(uG1, vUV);
  vec2 ndc = vUV * 2.0 - 1.0;
  vec3 rd = normalize(uCF + uCR * ndc.x * uTan.x + uCU * ndc.y * uTan.y);
  float z = g1.w, mat = g0.w;
  bool isSky = z > 5000.0;
  vec3 P = uCam + rd * (z / dot(rd, uCF));
  vec3 N = g1.xyz;
  if (st < 1.5){ // fil de fer : fond presque noir, les volumes à peine devinés
    vec3 c = vec3(0.012, 0.016, 0.035);
    if (!isSky) c += vec3(0.02, 0.035, 0.07) * (0.4 + 0.6 * max(dot(N, -rd), 0.)) * exp(-z / 300.);
    o = vec4(c, 1); return;
  }
  if (st < 2.5){ float d = isSky ? 0.0 : 1.0 - log(1.0 + z) / log(1.0 + 900.0); d = pow(clamp(d, 0., 1.), 1.25); o = vec4(vec3(d) * vec3(1.0, 0.97, 0.92), 1); return; }
  if (st < 3.5){ o = vec4(isSky ? vec3(0.02) : pow(N * 0.5 + 0.5, vec3(1.6)), 1); return; }
  if (st < 4.5){ o = vec4(isSky ? vec3(0.025, 0.03, 0.045) : g0.rgb, 1); return; }
  if (isSky){
    vec3 c = st >= 7.0 ? sky(rd, true) : vec3(40., 30., 18.) * smoothstep(0.99985, 0.99992, dot(rd, uSun)) + vec3(0.004, 0.005, 0.012);
    o = vec4(c, 1); return;
  }
  float sh = st >= 6.0 ? shadowAt(P, N, h21(gl_FragCoord.xy) * 6.2831) : 1.0;
  float ao = st >= 7.0 ? aoAt(vUV, z) : 1.0;
  vec3 c = shade(st, g0.rgb, mat, P, N, rd, sh, ao);
  if (st >= 9.0) c = fogIt(c, P, rd, z / dot(rd, uCF));
  o = vec4(c, 1.0);
}`;
  const VS_WATER = `
in vec3 aP; uniform mat4 uVP; out vec3 vP;
void main(){ vP = aP; gl_Position = uVP * vec4(aP, 1.0); }`;
  const FS_WATER = `
${COMMON}
in vec3 vP; out vec4 o;
uniform sampler2D uG1, uScene, uRefl;
vec3 waveN(vec2 p, float dist){
  vec2 g = vec2(0.0);
  float fade = exp(-dist * 0.004);
  for (int i = 0; i < 7; i++){
    float fi = float(i);
    float a = fi * 2.1 + 0.4;
    vec2 k = vec2(cos(a), sin(a)) * (0.35 * pow(1.55, fi));
    float w = uW * (2.0 + fi * 3.0);
    float amp = 0.07 / pow(1.6, fi) * mix(1.0, fade, fi / 6.0);
    g += k * amp * cos(dot(k, p) - w * uTime + fi * 1.7);
  }
  return normalize(vec3(-g.x, 1.0, -g.y));
}
void main(){
  float st = stageAt();
  vec2 suv = gl_FragCoord.xy / uRes;
  vec3 v = normalize(vP - uCam);
  float dist = length(vP - uCam);
  float zl = dot(vP - uCam, uCF);
  vec3 N = waveN(vP.xz, dist);
  if (st < 1.5){ o = vec4(0.012, 0.016, 0.035, 1); return; }
  if (st < 2.5){ float d = 1.0 - log(1.0 + zl) / log(1.0 + 900.0); d = pow(clamp(d, 0., 1.), 1.25); o = vec4(vec3(d) * vec3(1.0, 0.97, 0.92), 1); return; }
  if (st < 3.5){ o = vec4(pow(N * 0.5 + 0.5, vec3(1.6)), 1); return; }
  vec3 alb = vec3(0.035, 0.10, 0.11);
  if (st < 4.5){ o = vec4(alb, 1); return; }
  float sh = st >= 6.0 ? shadowAt(vP, vec3(0, 1, 0), h21(gl_FragCoord.xy) * 6.2831) : 1.0;
  vec3 r = reflect(v, N);
  vec3 spec = SUNC * 14.0 * pow(max(dot(r, uSun), 0.0), 700.0) * sh + SUNC * 0.5 * pow(max(dot(r, uSun), 0.0), 60.0) * sh;
  vec3 c;
  if (st < 7.5){
    c = alb * SUNC * max(dot(N, uSun), 0.0) * sh * 0.6 + spec;
    if (st >= 7.0) c += alb * skyAmb(N);
  } else {
    float f = 0.02 + 0.98 * pow(1.0 - max(dot(-v, N), 0.0), 5.0);
    vec3 refl = texture(uRefl, suv + N.xz * vec2(0.035, 0.05)).rgb;
    float bed = texture(uG1, suv).w;
    float thick = max(bed - zl, 0.0) * abs(v.y) + 0.0;
    vec2 ruv = suv + N.xz * 0.012 * smoothstep(0.0, 1.5, thick);
    vec3 under = texture(uScene, ruv).rgb;
    vec3 absorb = exp(-thick * vec3(1.4, 0.55, 0.45));
    vec3 deep = vec3(0.012, 0.045, 0.05) * (skyAmb(vec3(0,1,0)) + SUNC * 0.08);
    vec3 body = under * absorb + deep * (1.0 - absorb);
    c = mix(body, refl, f) + spec;
    c += vec3(0.9, 0.75, 0.6) * 0.35 * (1.0 - smoothstep(0.0, 0.08, thick)) * (0.5 + 0.5 * sin(vP.x * 3.0 + uTime * uW * 4.0)) * sh;
  }
  if (st >= 9.0) c = fogIt(c, vP, v, dist);
  o = vec4(c, 1.0);
}`;
  const VS_LINES = `
in vec3 aP; in vec3 aN; in vec3 aC; in float aM; in float aWd;
uniform mat4 uVP; uniform float uTime, uW;
out float vZ;
void main(){
  vec3 p = aP;
  if (aWd > 0.0){ float ph = dot(aP.xz, vec2(0.13, 0.07)); p.xz += vec2(sin(uTime * uW * 2.0 + ph), cos(uTime * uW * 3.0 + ph * 1.3) * 0.5) * aWd * 0.09; }
  gl_Position = uVP * vec4(p, 1.0);
  vZ = gl_Position.w;
  gl_Position.z -= 0.0012 * gl_Position.w;
}`;
  const VS_GLINES = VS_GRASS.replace('out vec3 vP; out vec3 vN; out vec3 vC; out float vM;', 'out vec3 vP; out vec3 vN; out vec3 vC; out float vM; out float vZ;').replace('gl_Position = uVP * vec4(p, 1.0);', 'gl_Position = uVP * vec4(p, 1.0); vZ = gl_Position.w; gl_Position.z -= 0.0012 * gl_Position.w;');
  const FS_LINES = `
${COMMON}
in float vZ; out vec4 o;
void main(){
  if (stageAt() > 1.5) discard;
  float a = 0.07 + 0.85 * exp(-vZ / 70.0);
  o = vec4(vec3(0.35, 0.85, 1.0) * a * 1.4, 1.0);
}`;
  const FS_RAYS = `
${COMMON}
in vec2 vUV; out vec4 o;
uniform sampler2D uScene, uG1; uniform vec2 uSunUV;
void main(){
  vec2 d = (uSunUV - vUV) / 64.0 * 0.85;
  vec2 q = vUV;
  vec3 acc = vec3(0.0); float decay = 1.0;
  float j = h21(gl_FragCoord.xy);
  q += d * j;
  for (int i = 0; i < 64; i++){
    float z = texture(uG1, q).w;
    vec3 c = z > 5000.0 ? texture(uScene, q).rgb : vec3(0.0);
    float near = exp(-length((q - uSunUV) * vec2(uRes.x / uRes.y, 1.0)) * 7.0);
    acc += min(c, vec3(8.0)) * near * decay;
    decay *= 0.972;
    q += d;
  }
  o = vec4(acc / 64.0 * 0.9, 1.0);
}`;
  const FS_DOWN = `
precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst;
void main(){
  vec3 c = vec3(0.0);
  c += texture(uT, vUV + uPx * vec2(-1, -1)).rgb; c += texture(uT, vUV + uPx * vec2(1, -1)).rgb;
  c += texture(uT, vUV + uPx * vec2(-1, 1)).rgb; c += texture(uT, vUV + uPx * vec2(1, 1)).rgb;
  c *= 0.25;
  if (uFirst > 0.5){ float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= smoothstep(1.5, 5.0, l); c = min(c, vec3(30.0)); }
  o = vec4(c, 1.0);
}`;
  const FS_UP = `
precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx;
void main(){
  vec3 c = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ float w = (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0); c += texture(uT, vUV + uPx * vec2(i, j)).rgb * w; }
  o = vec4(c / 16.0, 1.0);
}`;
  const FS_FINAL = `
${COMMON}
in vec2 vUV; out vec4 o;
uniform sampler2D uScene, uBloom, uRays, uShadowView;
uniform vec2 uSrc; uniform vec4 uInset, uInsetWin; uniform float uInsetA, uScanA, uGrain;
vec3 aces(vec3 x){ x *= 0.6; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 fetch(vec2 uv){
  vec2 px = 0.25 / uSrc;
  return (texture(uScene, uv + px * vec2(-1, -1)).rgb + texture(uScene, uv + px * vec2(1, -1)).rgb + texture(uScene, uv + px * vec2(-1, 1)).rgb + texture(uScene, uv + px * vec2(1, 1)).rgb) * 0.25;
}
void main(){
  float st = stageAt();
  vec3 c = fetch(vUV);
  if (st < 4.5){ c = clamp(c, 0.0, 1.0); }
  else {
    if (st >= 9.0) c += texture(uRays, vUV).rgb * vec3(1.0, 0.72, 0.48) * 0.8;
    if (st >= 10.0){
      // halo, aberration légère, courbe « filmique », étalonnage chaud/froid, vignette
      vec2 cd = (vUV - 0.5) * 0.0018;
      c.r = mix(c.r, fetch(vUV + cd).r, 0.7); c.b = mix(c.b, fetch(vUV - cd).b, 0.7);
      c += texture(uBloom, vUV).rgb * 0.22;
      c *= 1.05;
      c = aces(c);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(c, c * vec3(0.92, 0.98, 1.12), (1.0 - smoothstep(0.0, 0.45, l)) * 0.6);
      c = mix(c, c * vec3(1.07, 0.97, 0.9), smoothstep(0.35, 0.9, l) * 0.5);
      c = mix(vec3(l), c, 1.12);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.45);
      vec2 q = vUV - 0.5; q.x *= uRes.x / uRes.y;
      c *= 1.0 - 0.55 * smoothstep(0.25, 0.85, length(q));
      c = clamp(c, 0.0, 1.0);
      c = srgb(c);
      c += (h21(gl_FragCoord.xy + fract(uTime * 7.31) * 300.0) - 0.5) * uGrain;
    } else {
      c = srgb(clamp(c * 0.45, 0.0, 1.0));
    }
  }
  // la carte des ombres, vue du soleil (encart)
  if (uInsetA > 0.0){
    vec2 p = vec2(vUV.x, 1.0 - vUV.y);
    vec2 r = (p - uInset.xy) / uInset.zw;
    if (r.x > 0.0 && r.x < 1.0 && r.y > 0.0 && r.y < 1.0){
      vec2 q = uInsetWin.xy + (vec2(r.x, 1.0 - r.y) - 0.5) * uInsetWin.z;
      float d = texture(uShadowView, q).r;
      float k = clamp(0.5 + (uInsetWin.w - d) * 16.0, 0.0, 1.0);
      vec3 s = d > 0.9999 ? vec3(0.02, 0.03, 0.06) : vec3(pow(k, 1.3)) * vec3(1.0, 0.9, 0.7);
      c = mix(c, s, uInsetA);
    }
    vec2 e = min(r, 1.0 - r) * uInset.zw * uRes;
    float edge = (r.x > -0.02 && r.x < 1.02 && r.y > -0.02 && r.y < 1.02) ? smoothstep(4.0, 0.0, abs(min(e.x, e.y))) : 0.0;
    c = mix(c, vec3(1.0, 0.85, 0.45), edge * uInsetA);
  }
  // la ligne de balayage
  if (uScanA > 0.0){
    float y = (1.0 - vUV.y) * uRes.y, wy = uWipe * uRes.y;
    float d = abs(y - wy);
    c += vec3(0.5, 0.9, 1.0) * (exp(-d * d / 6.0) * 1.2 + exp(-d / 26.0) * 0.28) * uScanA;
  }
  o = vec4(c, 1.0);
}`;

  // ---------- état ----------
  let P = {};
  let buf = {};
  const R = { lightVP: null };
  function init(canvas, scale = 1) {
    RS = scale;
    gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false });
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float manquant');
    gl.getExtension('OES_texture_float_linear');
    W = Math.round(canvas.width * RS); H = Math.round(canvas.height * RS);
    P.gbuf = compile(VS_MESH, FS_GBUF, 'gbuf');
    P.ggrass = compile(VS_GRASS, FS_GBUF, 'ggrass');
    P.shadow = compile(VS_MESH, FS_SHADOW, 'shadow');
    P.refl = compile(VS_MESH, FS_REFL, 'refl');
    P.skyrefl = compile(VS_QUAD, FS_SKYREFL, 'skyrefl');
    P.ssao = compile(VS_QUAD, FS_SSAO, 'ssao');
    P.resolve = compile(VS_QUAD, FS_RESOLVE, 'resolve');
    P.water = compile(VS_WATER, FS_WATER, 'water');
    P.lines = compile(VS_LINES, FS_LINES, 'lines');
    P.glines = compile(VS_GLINES, FS_LINES, 'glines');
    P.rays = compile(VS_QUAD, FS_RAYS, 'rays');
    P.down = compile(VS_QUAD, FS_DOWN, 'down');
    P.up = compile(VS_QUAD, FS_UP, 'up');
    P.final = compile(VS_QUAD, FS_FINAL, 'final');

    // le maillage principal
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, S.verts, gl.STATIC_DRAW);
    const st = 11 * 4;
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36], [4, 1, 40]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st, o); });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, S.idx, gl.STATIC_DRAW);
    buf.mesh = { vao, n: S.idx.length };
    // ses arêtes, pour le fil de fer (chaque arête une seule fois)
    const seen = new Set(), E = [];
    const nV = S.verts.length / 11;
    for (let i = 0; i < S.idx.length; i += 3) for (let k = 0; k < 3; k++) {
      const a = S.idx[i + k], b = S.idx[i + (k + 1) % 3], key = a < b ? a * nV + b : b * nV + a;
      if (!seen.has(key)) { seen.add(key); E.push(a, b); }
    }
    seen.clear();
    const lvao = gl.createVertexArray(); gl.bindVertexArray(lvao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36], [4, 1, 40]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st, o); });
    const eb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(E), gl.STATIC_DRAW);
    buf.lines = { vao: lvao, n: E.length };
    // herbe et fleurs (instances)
    function inst(data, count) {
      const v = gl.createVertexArray(); gl.bindVertexArray(v);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, S.blade.v, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const ibf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ibf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(5, 1);
      gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(6, 1);
      const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, S.blade.i, gl.STATIC_DRAW);
      const lv = gl.createVertexArray(); gl.bindVertexArray(lv);
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, ibf);
      gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(5, 1);
      gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(6, 1);
      const le = [], bi = S.blade.i; for (let i = 0; i < bi.length; i += 3) le.push(bi[i], bi[i + 1], bi[i + 1], bi[i + 2], bi[i + 2], bi[i]);
      const leb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, leb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(le), gl.STATIC_DRAW);
      return { vao: v, lvao: lv, count, n: S.blade.i.length, ln: le.length };
    }
    buf.grass = inst(S.grass, S.nGrass);
    buf.flowers = inst(S.flowers, S.nFlowers);
    // l'eau : un plan quadrillé
    {
      const n = 120, X0 = -160, X1 = 160, Z0 = 40, Z1 = -340, v = [], e = [], t = [];
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push(X0 + (X1 - X0) * i / n, 0, Z0 + (Z1 - Z0) * Math.pow(j / n, 1.6));
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; t.push(a, c, b, b, c, d); e.push(a, b, a, c, a, d); }
      const wv = gl.createVertexArray(); gl.bindVertexArray(wv);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(4); gl.vertexAttrib1f(4, 0);
      const ti = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ti); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(t), gl.STATIC_DRAW);
      const wl = gl.createVertexArray(); gl.bindVertexArray(wl);
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      const li = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, li); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(e), gl.STATIC_DRAW);
      buf.water = { vao: wv, n: t.length, lvao: wl, ln: e.length, tris: t.length / 3 };
    }
    const qv = gl.createVertexArray(); gl.bindVertexArray(qv);
    const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    buf.quad = qv;
    gl.bindVertexArray(null);

    // les cibles de rendu
    const T = {};
    T.shadow = tex(4096, 2048, gl.DEPTH_COMPONENT32F, gl.NEAREST);
    T.g0 = tex(W, H); T.g1 = tex(W, H, gl.RGBA32F, gl.NEAREST); T.gd = tex(W, H, gl.DEPTH_COMPONENT32F, gl.NEAREST);
    T.ao = tex(W >> 1, H >> 1, gl.RGBA8);
    T.hdrA = tex(W, H); T.hdrB = tex(W, H);
    T.refl = tex(W >> 1, H >> 1); T.rd = tex(W >> 1, H >> 1, gl.DEPTH_COMPONENT32F, gl.NEAREST);
    T.rays = tex(W >> 1, H >> 1);
    T.bloom = []; { let w = W >> 1, h = H >> 1; for (let i = 0; i < 6; i++) { T.bloom.push(tex(w, h)); w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); } }
    T.bloomUp = T.bloom.map((b) => tex(b.w, b.h));
    // l'aperçu de la carte des ombres : une copie lisible en filtrage linéaire
    T.shadowView = tex(1024, 512, gl.R32F, gl.NEAREST);
    const F = {};
    F.shadow = fbo([], T.shadow);
    F.gbuf = fbo([T.g0, T.g1], T.gd);
    F.ao = fbo([T.ao]);
    F.hdrA = fbo([T.hdrA]);
    F.hdrB = fbo([T.hdrB], T.gd);
    F.refl = fbo([T.refl], T.rd);
    F.rays = fbo([T.rays]);
    F.bloom = T.bloom.map((b) => fbo([b])); F.bloomUp = T.bloomUp.map((b) => fbo([b]));
    F.shadowView = fbo([T.shadowView]);
    R.T = T; R.F = F;
    P.copyDepth = compile(VS_QUAD, `precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uT; void main(){ float d = 1.0; for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) d = min(d, texture(uT, vUV + (vec2(i, j) - 1.5) / vec2(4096.0, 2048.0)).r); o = vec4(d); }`, 'copyDepth');
    const nTri = S.idx.length / 3 + buf.water.tris + S.nGrass * S.blade.n + S.nFlowers * S.blade.n;
    return { triangles: nTri, edges: E.length / 2 + S.nGrass * S.blade.i.length / 2 };
  }

  function setCommon(pr, st) {
    const u = pr.u, c = st.cam;
    gl.useProgram(pr.p);
    if (u.uSun) gl.uniform3fv(u.uSun, SUN);
    if (u.uTime) gl.uniform1f(u.uTime, st.t);
    if (u.uW) gl.uniform1f(u.uW, (2 * Math.PI) / st.loop);
    if (u.uCam) gl.uniform3fv(u.uCam, c.pos);
    if (u.uCF) gl.uniform3fv(u.uCF, c.f); if (u.uCR) gl.uniform3fv(u.uCR, c.s); if (u.uCU) gl.uniform3fv(u.uCU, c.u);
    if (u.uTan) gl.uniform2f(u.uTan, c.tx, c.ty);
    if (u.uStA) gl.uniform1f(u.uStA, st.stageA); if (u.uStB) gl.uniform1f(u.uStB, st.stageB); if (u.uWipe) gl.uniform1f(u.uWipe, st.wipe);
    if (u.uLightVP) gl.uniformMatrix4fv(u.uLightVP, false, R.lightVP);
    if (u.uShadowRes) gl.uniform2f(u.uShadowRes, 4096, 2048);
  }
  function bindTex(pr, name, t, unit) { if (pr.u[name] == null) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.t ?? t); gl.uniform1i(pr.u[name], unit); }
  function target(F, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, F ? F.f : null); gl.viewport(0, 0, w ?? F.w, h ?? F.h); }
  function quad() { gl.bindVertexArray(buf.quad); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function drawScene(pr, grass) {
    gl.bindVertexArray(buf.mesh.vao); gl.drawElements(gl.TRIANGLES, buf.mesh.n, gl.UNSIGNED_INT, 0);
  }

  // st = { t, loop, cam: { pos, target, fov }, stageA, stageB, wipe, inset, insetA, scanA, grain }
  function render(st) {
    const T = R.T, F = R.F;
    // la caméra
    const c = st.cam, L = M4.look(c.pos, c.target, [0, 1, 0]);
    const asp = W / H, ty = Math.tan(c.fov / 2), tx = ty * asp;
    const proj = M4.persp(c.fov, asp, 0.3, 4000);
    const VP = M4.mul(proj, L.m);
    st.cam = { ...c, f: L.f, s: L.s, u: L.u, tx, ty };
    // le soleil : une projection orthogonale le long de ses rayons, cadrée sur la partie proche
    const ctr = [6, 0, -55], back = 400;
    const LV = M4.look([ctr[0] + SUN[0] * back, ctr[1] + SUN[1] * back, ctr[2] + SUN[2] * back], ctr, [0, 1, 0]);
    R.lightVP = M4.mul(M4.ortho(-95, 95, -26, 22, 10, 900), LV.m);
    const need = (k) => Math.max(st.stageA, st.stageB) >= k;
    const showLines = Math.min(st.stageA, st.stageB) <= 1;

    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.CULL_FACE);
    // 1. ombres
    if (need(6) || st.insetA > 0) {
      target(F.shadow); gl.clear(gl.DEPTH_BUFFER_BIT);
      setCommon(P.shadow, st); gl.uniformMatrix4fv(P.shadow.u.uVP, false, R.lightVP); gl.uniform1f(P.shadow.u.uMirror, 0);
      drawScene(P.shadow);
      if (st.insetA > 0) { gl.disable(gl.DEPTH_TEST); target(F.shadowView); gl.useProgram(P.copyDepth.p); bindTex(P.copyDepth, 'uT', T.shadow, 0); quad(); gl.enable(gl.DEPTH_TEST); }
    }
    // 2. reflet : la scène redessinée en miroir sous la surface de l'eau
    if (need(8)) {
      target(F.refl); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      setCommon(P.skyrefl, st); quad();
      gl.enable(gl.DEPTH_TEST);
      setCommon(P.refl, st); gl.uniformMatrix4fv(P.refl.u.uVP, false, VP); gl.uniform1f(P.refl.u.uMirror, 1);
      bindTex(P.refl, 'uShadow', T.shadow, 0);
      drawScene(P.refl);
    }
    // 3. G-buffer
    target(F.gbuf);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, -1]); gl.clearBufferfv(gl.COLOR, 1, [0, 1, 0, 1e5]); gl.clear(gl.DEPTH_BUFFER_BIT);
    setCommon(P.gbuf, st); gl.uniformMatrix4fv(P.gbuf.u.uVP, false, VP); gl.uniform1f(P.gbuf.u.uMirror, 0);
    drawScene(P.gbuf);
    setCommon(P.ggrass, st); gl.uniformMatrix4fv(P.ggrass.u.uVP, false, VP);
    for (const g of [buf.grass, buf.flowers]) { gl.bindVertexArray(g.vao); gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0, g.count); }
    gl.disable(gl.DEPTH_TEST);
    // 4. occlusion ambiante
    if (need(7)) { target(F.ao); setCommon(P.ssao, st); bindTex(P.ssao, 'uG1', T.g1, 0); quad(); }
    // 5. éclairage
    target(F.hdrA); setCommon(P.resolve, st); gl.uniform2f(P.resolve.u.uRes, W, H);
    bindTex(P.resolve, 'uG0', T.g0, 0); bindTex(P.resolve, 'uG1', T.g1, 1); bindTex(P.resolve, 'uAO', T.ao, 2); bindTex(P.resolve, 'uShadow', T.shadow, 3);
    if (P.resolve.u.uAORes) gl.uniform2f(P.resolve.u.uAORes, W >> 1, H >> 1);
    quad();
    // 6. l'eau, par-dessus (copie de l'image pour la transparence)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.hdrA.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.hdrB.f);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    target(F.hdrB); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.depthFunc(gl.LESS);
    setCommon(P.water, st); gl.uniformMatrix4fv(P.water.u.uVP, false, VP); gl.uniform2f(P.water.u.uRes, W, H);
    bindTex(P.water, 'uG1', T.g1, 0); bindTex(P.water, 'uScene', T.hdrA, 1); bindTex(P.water, 'uRefl', T.refl, 2); bindTex(P.water, 'uShadow', T.shadow, 3);
    gl.bindVertexArray(buf.water.vao); gl.drawElements(gl.TRIANGLES, buf.water.n, gl.UNSIGNED_INT, 0);
    // 7. fil de fer
    if (showLines) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthFunc(gl.LEQUAL);
      setCommon(P.lines, st); gl.uniformMatrix4fv(P.lines.u.uVP, false, VP); gl.uniform2f(P.lines.u.uRes, W, H);
      gl.bindVertexArray(buf.lines.vao); gl.drawElements(gl.LINES, buf.lines.n, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(buf.water.lvao); gl.drawElements(gl.LINES, buf.water.ln, gl.UNSIGNED_INT, 0);
      setCommon(P.glines, st); gl.uniformMatrix4fv(P.glines.u.uVP, false, VP); gl.uniform2f(P.glines.u.uRes, W, H);
      for (const g of [buf.grass, buf.flowers]) { gl.bindVertexArray(g.lvao); gl.drawElementsInstanced(gl.LINES, g.ln, gl.UNSIGNED_SHORT, 0, g.count); }
      gl.disable(gl.BLEND);
    }
    gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    // 8. rayons de lumière (flou radial depuis le soleil)
    const sp = M4.mul(VP, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, c.pos[0] + SUN[0] * 1000, c.pos[1] + SUN[1] * 1000, c.pos[2] + SUN[2] * 1000, 1]));
    const sunUV = [sp[12] / sp[15] * 0.5 + 0.5, sp[13] / sp[15] * 0.5 + 0.5];
    st.sunUV = sunUV;
    if (need(9)) { target(F.rays); setCommon(P.rays, st); gl.uniform2f(P.rays.u.uRes, W >> 1, H >> 1); gl.uniform2fv(P.rays.u.uSunUV, sunUV); bindTex(P.rays, 'uScene', T.hdrB, 0); bindTex(P.rays, 'uG1', T.g1, 1); quad(); }
    // 9. halo
    if (need(10)) {
      let src = T.hdrB;
      for (let i = 0; i < T.bloom.length; i++) { target(F.bloom[i]); gl.useProgram(P.down.p); bindTex(P.down, 'uT', src, 0); gl.uniform2f(P.down.u.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(P.down.u.uFirst, i === 0 ? 1 : 0); quad(); src = T.bloom[i]; }
      let up = T.bloom[T.bloom.length - 1];
      for (let i = T.bloom.length - 2; i >= 0; i--) {
        target(F.bloomUp[i]); gl.useProgram(P.up.p); bindTex(P.up, 'uT', up, 0); gl.uniform2f(P.up.u.uPx, 1 / up.w, 1 / up.h); quad();
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.down.p); bindTex(P.down, 'uT', T.bloom[i], 0); gl.uniform2f(P.down.u.uPx, 0, 0); gl.uniform1f(P.down.u.uFirst, 0); quad(); gl.disable(gl.BLEND);
        up = T.bloomUp[i];
      }
    }
    // 10. l'image finale, à la taille de la vidéo
    target(null, gl.drawingBufferWidth, gl.drawingBufferHeight);
    setCommon(P.final, st); gl.uniform2f(P.final.u.uRes, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.uniform2f(P.final.u.uSrc, W, H);
    bindTex(P.final, 'uScene', T.hdrB, 0); bindTex(P.final, 'uBloom', T.bloomUp[0], 1); bindTex(P.final, 'uRays', T.rays, 2); bindTex(P.final, 'uShadowView', T.shadowView, 3);
    gl.uniform4fv(P.final.u.uInset, st.inset ?? [0, 0, 0, 0]);
    { const T0 = S.TEMPLE, q = M4.mul(R.lightVP, new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, T0.x, T0.y + 2, T0.z, 1])); gl.uniform4f(P.final.u.uInsetWin, q[12] / q[15] * 0.5 + 0.5, q[13] / q[15] * 0.5 + 0.5, 0.3, q[14] / q[15] * 0.5 + 0.5); } gl.uniform1f(P.final.u.uInsetA, st.insetA ?? 0); gl.uniform1f(P.final.u.uScanA, st.scanA ?? 0); gl.uniform1f(P.final.u.uGrain, st.grain ?? 0.02);
    quad();
    return { sunUV, VP };
  }
  function project(VP, p) { const x = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12], y = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13], w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [(x / w * 0.5 + 0.5), 1 - (y / w * 0.5 + 0.5), w]; }
  function sync() { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  window.ENGINE = { init, render, project, sync, SUN };
})();
