// Membranes, drawn the way the molecules are: two rows of round heads with their tails between.
// Smooth surfaces, windows with rounded lips, and a clean cut down one side so you can see how they are made.
// Every surface carries its own map in nanometres, so a head is the size of a head wherever it is.
import { THREE, PI, TAU, sin, cos, min, max, sqrt, hypot } from '../kit.js';
import { PAPER } from './one-letter-atoms.js';

const BILAYER = 4.2;
const FACE = 0, SECTION = 1, INSIDE = 2, col = (c) => new THREE.Color(c);

// One paint for the three things you can see: the face of a membrane, the cut through it, and the cell inside it.
export function membrane(w, tint, p1, p2, o = {}) {
  const u = {
    fog: { value: .004 }, n0: { value: 6 }, PAPER: { value: PAPER.clone() },
    tint: { value: col(tint) }, p1: { value: col(p1) }, p2: { value: col(p2) }, tail: { value: col('#ecd7a4') },
    kind: { value: o.kind ?? FACE }, cut: { value: o.cut ?? 1e9 }, sdf: { value: o.sdf || null }, box: { value: o.box || new THREE.Vector2(1, 1) },
    edge: { value: o.edge ?? -1e9 }, ink: { value: o.ink ?? 1 },
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide, defines: o.sdf ? { WINDOWS: 1 } : {},
    vertexShader: `varying vec3 vL, vN, vV; varying vec2 vU;
      void main(){ vL = position; vU = uv; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vV = p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform vec3 tint, p1, p2, tail, PAPER; uniform float fog, n0, kind, cut, edge, ink; uniform vec2 box; uniform sampler2D sdf;
      varying vec3 vL, vN, vV; varying vec2 vU;
      vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
      float h1(vec2 p){ return h2(p + 7.7).x; }
      float vn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
      float lit(vec3 n){ return .5 + .5 * dot(n, normalize(vec3(-.45, .62, .64))); }
      // clusters of round proteins, each with its contour, as a painter puts them in at a distance: xyz colour, w cover
      vec4 clumps(vec2 q, float s, float share, float e){
        vec2 g = q / s, c = floor(g); vec4 o = vec4(0.); float best = 9.; float top = -1.;
        for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
          vec2 id = c + vec2(a, b), r = h2(id); if (h1(id + 31.) > share) continue;
          vec2 p0 = id + .32 + .36 * r; float pr = h1(id + 9.), ee = e / s, S = .60 + .55 * h1(id + 3.);
          if (length(g - p0) > .50) continue;
          vec3 k0 = mix(p1, p2, step(.55, h1(id + 17.))) * (.92 + .16 * r.y);
          for (int k = 0; k < 7; k++) { float fk = float(k), t = fk * 1.05 + r.x * 6.28 + h1(id + fk) * .7;       // round lumps, the last on top
            vec2 q0 = p0 + (k == 6 ? vec2(0.) : vec2(cos(t), sin(t)) * (.13 + .10 * h1(id - fk)) * S); float R = (.085 + .05 * h1(id + fk * 3.)) * S, d = length(g - q0) - R;
            float cov = smoothstep(ee, -ee, d); if (cov < .001 || pr < top - .001) continue; top = pr;
            vec3 q = k0 * (1.05 - .16 * dot(g - q0, vec2(.5, -.8)) / R); q = mix(q, k0 * .38, smoothstep(-2.2 * ee, -.9 * ee, d)); o = vec4(mix(o.rgb, q, o.a > 0. ? cov : 1.), max(o.a, cov)); }
        }
        return o; }
      void main(){
        if (vL.x > cut) discard;
        #ifdef WINDOWS
        if (texture2D(sdf, vL.xy / box + .5).r < edge) discard;
        #endif
        vec2 ex = dFdx(vU), ey = dFdy(vU); float e = max(max(length(ex), length(ey)), 1e-4);     // nanometres to a pixel
        vec3 n = normalize(vN); if (dot(n, vV) > 0.) n = -n;
        vec3 c;
        if (kind < .5) {
          float a = vn(vU / 61.), b = vn(vU / 19. + 40.);
          vec3 base = tint * (.93 + .07 * smoothstep(.47, .53, a) + .06 * smoothstep(.56, .62, b));
          c = base;
          float far = smoothstep(.09, .175, e), gone = 1. - smoothstep(1.5, 3., e);
          if (far * gone > .01) { vec4 k = clumps(vU, 13., .42, e); c = mix(c, k.rgb, k.a * far * gone); }
          float w2 = smoothstep(1.3, 2.6, e) * (1. - smoothstep(8., 20., e));
          if (w2 > .01) { vec4 k = clumps(vU + 91., 74., .40, e); c = mix(c, mix(c, k.rgb, .55), k.a * w2); }
          float w0 = 1. - smoothstep(.095, .175, e);
          if (w0 > .01) {                                       // near enough to count the heads
            vec2 g = vec2(vU.x / .90, vU.y / .78), id = floor(g + .5); float best = 9., nxt = 9.; vec2 at = vec2(0.); float q = 0.;
            for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 k = id + vec2(i, j);
              vec2 p = vec2((k.x + mod(k.y, 2.) * .5) * .90, k.y * .78) + (h2(k) - .5) * .34; float d = length(vU - p); if (d < best) { nxt = best; best = d; at = vU - p; q = h1(k); } else nxt = min(nxt, d); }
            float R = .47, E = e * .9; vec3 hn = vec3(at / R, sqrt(max(0., 1. - dot(at, at) / (R * R))));
            float rim = max(best, R - (nxt - best) * .5); vec3 h = base * (.97 + .12 * q) * (.76 + .30 * lit(hn));
            h = mix(h, base * .30, smoothstep(R - 1.7 * E, R - .5 * E, rim) * .85);
            h = mix(h, base * .42, smoothstep(R - .2 * E, R + E, rim));
            c = mix(c, h, w0);
          }
          c *= .70 + .32 * lit(n);
          float nv = abs(dot(n, normalize(vV))), fw = fwidth(nv);
          c = mix(c, tint * .26, (1. - smoothstep(fw * 1.2, fw * 3., nv)) * smoothstep(.0008, .004, fw) * ink);
        } else if (kind < 1.5) {
          float t = vU.y, W = ${BILAYER.toFixed(1)}, m = min(t, W - t), E = e;
          float w0 = 1. - smoothstep(.18, .40, e);
          vec3 band = mix(tint * .62, tail, smoothstep(.85 - E * .5, 1.05 + E * .5, m));
          vec3 k = tint * .40;
          float x = vU.x / .92 + step(W * .5, t) * .37, id = floor(x), r = h1(vec2(id, step(W * .5, t) * 9. + 2.));
          float lx = (fract(x) - .5) * .92 + (r - .5) * .06;
          for (int j = 0; j < 2; j++) { float o = (float(j) - .5) * .40 + sin(m * 4.6 + r * 6.28 + float(j)) * .07, d = abs(lx - o) - .135;
            float q = smoothstep(E * .6, -E * .6, d) * smoothstep(.75, .95, m) * smoothstep(W * .5 - .02, W * .5 - .02 - max(.10, E), m);
            k = mix(k, tail * (.86 + .14 * r), q); }
          vec2 p = vec2(lx, m - .50); float d = length(p), R = .455;
          vec3 h = tint * (1.04 + .14 * r) * (.76 + .32 * lit(vec3(p / R, sqrt(max(0., 1. - d * d / (R * R))))));
          h = mix(h, tint * .24, smoothstep(R - 1.8 * E, R - .6 * E, d)); k = mix(k, h, smoothstep(R + .5 * E, R - .5 * E, d));
          c = mix(band, k, w0);
          c = mix(c, tint * .22, smoothstep(1.6 * E, .5 * E, m) * smoothstep(.12, .35, e) * ink);
        } else {
          c = tint * (.93 + .09 * smoothstep(.46, .54, vn(vU / 21.)));
          vec4 k = clumps(vU + 13., 6.4, .85, e); c = mix(c, mix(tint, k.rgb, .42), k.a * (1. - smoothstep(1., 2.4, e)));
        }
        c = mix(c, PAPER, 1. - exp(-max(0., length(vV) - n0) * fog));
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  m.userData.u = u;
  return m;
}

const geo = (P, N, U, I) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2));
  g.setIndex(I); g.computeBoundingSphere(); return g;
};

// the cut itself, as a ribbon one bilayer wide that follows a line. pts are [a, b] in the plane of the cut, put() places them
function ribbon(pts, closed, inward, put, nrm) {
  const P = [], N = [], U = [], I = []; let s = 0; const n = pts.length;
  for (let i = 0; i < n + (closed ? 1 : 0); i++) {
    const p = pts[i % n], a = pts[closed ? (i - 1 + n) % n : max(0, i - 1)], b = pts[closed ? (i + 1) % n : min(n - 1, i + 1)];
    const q = pts[(i - 1 + n) % n]; if (i) s += hypot(p[0] - q[0], p[1] - q[1]);
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = hypot(tx, ty) || 1; tx /= l; ty /= l;
    const o0 = inward ? 0 : -BILAYER / 2, o1 = o0 + BILAYER;
    P.push(...put(p[0] - ty * o0, p[1] + tx * o0), ...put(p[0] - ty * o1, p[1] + tx * o1)); N.push(...nrm, ...nrm); U.push(s, 0, s, BILAYER);
    if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k, k - 1, k + 1); }
  }
  return geo(P, N, U, I);
}

// A wall of membrane lying across z: one bilayer (T = 0), or a thin cell or envelope with a bilayer on each face.
// f is the lie of the land; holes are [x, y, radius]; everything beyond x = cut is taken away.
export function wall(w, { W, H, T = 0, z, f, holes = [], cut = 1e9, seg = [90, 70], paint, focus = null, UNI, fine = 1 }) {
  const g = new THREE.Group(), use = holes.filter((o) => o[0] - o[2] - T < cut); g.position.z = z;
  const [tint, p1, p2, inside] = paint, box = new THREE.Vector2(W, H);
  const gap = (L, x, y) => { let s = 1e3; for (const o of L) { const a = x - o[0], b = y - o[1], d = sqrt(a * a + b * b) - o[2]; if (d < s) s = d; } return s; }, dist = (x, y) => gap(use, x, y);
  const beside = use.filter((o) => Math.abs(o[0] - cut) < o[2] + T + 2), dcut = (y) => gap(beside, cut, y);
  const h = (s) => s >= T ? T : s <= 0 ? 0 : sqrt(T * T - (T - s) ** 2);
  const grad = (x, y) => [(f(x + .8, y) - f(x - .8, y)) / 1.6, (f(x, y + .8) - f(x, y - .8)) / 1.6];
  let sdf = null;
  if (use.length) {                                      // how far it is to the nearest window, so each one is a true circle
    const nx = 384, ny = Math.round(nx * H / W), D = new Uint16Array(nx * ny);
    const F = new Float32Array(nx * ny).fill(60);
    for (const [hx, hy, R] of use) { const r = R + 60, i0 = max(0, Math.floor(((hx - r) / W + .5) * nx)), i1 = min(nx - 1, Math.ceil(((hx + r) / W + .5) * nx)), j0 = max(0, Math.floor(((hy - r) / H + .5) * ny)), j1 = min(ny - 1, Math.ceil(((hy + r) / H + .5) * ny));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = hypot(((i + .5) / nx - .5) * W - hx, ((j + .5) / ny - .5) * H - hy) - R; if (d < F[j * nx + i]) F[j * nx + i] = d; } }
    for (let i = 0; i < F.length; i++) D[i] = THREE.DataUtils.toHalfFloat(F[i]);
    sdf = new THREE.DataTexture(D, nx, ny, THREE.RedFormat, THREE.HalfFloatType); sdf.minFilter = sdf.magFilter = THREE.LinearFilter; sdf.needsUpdate = true;
  }
  const mk = (o, c = tint) => { const m = membrane(w, c, p1, p2, { cut, ...o }); UNI.push(m.userData.u); return m; };
  const faceM = mk({ sdf, box, edge: T - .6 }), lipM = use.length && mk({});
  const warp = (t, c, half) => { if (!focus) return t * half; const a = focus[2]; return c + a * t + ((t > 0 ? half - c : half + c) - a) * t * t * t; };
  for (const sgn of T ? [-1, 1] : [0]) {
    const [nx, ny] = seg, P = [], N = [], U = [], I = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = warp(i / nx * 2 - 1, focus ? focus[0] : 0, W / 2), y = warp(j / ny * 2 - 1, focus ? focus[1] : 0, H / 2), [a, b] = grad(x, y), l = hypot(a, b, 1), q = sgn || -1;
      P.push(x, y, f(x, y) + sgn * T); N.push(-a / l * q, -b / l * q, q / l); U.push(x, y + sgn * 300);
      if (i && j) { const k = j * (nx + 1) + i; I.push(k, k - 1, k - nx - 2, k, k - nx - 2, k - nx - 1); }
    }
    g.add(new THREE.Mesh(geo(P, N, U, I), faceM));
  }
  if (use.length) {                                      // the lip of each window: the front membrane turning over to become the back one
    const P = [], N = [], U = [], I = []; let v = 0;
    for (const o of use) {
      const near = hypot(o[0], o[1]) < 420, A = near ? 72 * fine : 36, B = near ? 14 : 8;
      for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) {
        const a = i / A * TAU, p = (j / B - .5) * PI, R = o[2] + T - T * cos(p), x = o[0] + cos(a) * R, y = o[1] + sin(a) * R;
        P.push(x, y, f(x, y) + T * sin(p)); N.push(-cos(a) * cos(p), -sin(a) * cos(p), sin(p)); U.push(a * (o[2] + T * .4) + o[0], T * p + o[1]);
        if (i && j) { const k = v + i * (B + 1) + j; I.push(k, k - 1, k - B - 2, k, k - B - 2, k - B - 1); }
      }
      v = P.length / 3;
    }
    g.add(new THREE.Mesh(geo(P, N, U, I), lipM));
  }
  if (cut < W / 2) {
    const secM = mk({ kind: SECTION, cut: 1e9 }), put = (a, b) => [cut + .05, a, b], x = cut;
    if (!T) {
      const pts = []; let last = null;
      for (let y = -H / 2; y <= H / 2; y += .8) { const p = [y, f(x, y)]; if (!last || hypot(p[0] - last[0], p[1] - last[1]) > (Math.abs(y - (focus ? focus[1] : 0)) < 130 ? 1.6 : 7)) pts.push(last = p); }
      g.add(new THREE.Mesh(ribbon(pts, 0, 0, put, [1, 0, 0]), secM));
    } else {
      const runs = []; let y0 = null, y = -H / 2;           // each stretch of cell between one window and the next
      for (; y <= H / 2; y += .1) { const s = dcut(y); if (s > 0 && y0 === null) y0 = y; if (s <= 0 && y0 !== null) { runs.push([y0, y]); y0 = null; } }
      if (y0 !== null) runs.push([y0, y]);
      const inM = mk({ kind: INSIDE, cut: 1e9 }, inside);
      for (const [a, b] of runs) {
        const side = (q) => { const L = []; let last = null; for (let t = a; t <= b; t += .15) { const p = [t, f(x, t) + q * h(dcut(t))]; if (!last || hypot(p[0] - last[0], p[1] - last[1]) > 1.8) L.push(last = p); } return L; };
        const lo = side(-1), hi = side(1).reverse(); g.add(new THREE.Mesh(ribbon([...lo, ...hi], 1, 1, put, [1, 0, 0]), secM));
        const P = [], N = [], U = [], I = [], n = max(2, Math.ceil((b - a) / 3));
        for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n, q = max(0, h(dcut(t)) - BILAYER * .5), c = f(x, t);
          for (const s of [-1, 1]) { P.push(x - 9, t, c + s * q); N.push(1, 0, 0); U.push(t, c + s * q); }
          if (i) { const k = i * 2; I.push(k - 2, k, k - 1, k - 1, k, k + 1); } }
        g.add(new THREE.Mesh(geo(P, N, U, I), inM));
      }
    }
  }
  // what the rest of the world needs to know: how far a point is from the solid wall, and which way a face looks
  g.userData = { h: (x, y) => x > cut ? 0 : h(dist(x, y)), f, dist, T, cut, z, normal: (x, y, s) => { const [a, b] = grad(x, y); return new THREE.Vector3(-a * s, -b * s, s).normalize(); } };
  return g;
}

// A round vesicle, whole or with a cap taken off so the cut shows its bilayer. Mapped a cube face at a time, so a head stays round.
export function vesicle(w, R, { paint, cap = 1e9, UNI, seg = 40 }) {
  const g = new THREE.Group(), mk = (o) => { const m = membrane(w, ...paint, o); UNI.push(m.userData.u); return m; };
  const P = [], N = [], U = [], I = [], n = Math.round(seg / 2), v = new THREE.Vector3();
  for (let q = 0; q < 6; q++) { const o = P.length / 3, s = q & 1 ? -1 : 1, ax = q >> 1;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const a = (i / n - .5) * PI / 2, b = (j / n - .5) * PI / 2, A = Math.tan(a), B = Math.tan(b);
      if (!ax) v.set(s, A, B); else if (ax === 1) v.set(A, s, B); else v.set(A, B, s);
      v.normalize(); P.push(v.x * R, v.y * R, v.z * R); N.push(v.x, v.y, v.z); U.push(a * R + q * 500, b * R);
      if (i && j) { const k = o + j * (n + 1) + i; I.push(k, k - 1, k - n - 2, k, k - n - 2, k - n - 1); }
    } }
  g.add(new THREE.Mesh(geo(P, N, U, I), mk({ cut: cap })));
  if (cap < R) {
    const q = sqrt(R * R - cap * cap), pts = []; for (let i = 0; i < 160; i++) pts.push([cos(i / 160 * TAU) * q, sin(i / 160 * TAU) * q]);
    g.add(new THREE.Mesh(ribbon(pts, 1, 1, (a, b) => [cap + .05, a, b], [1, 0, 0]), mk({ kind: SECTION })));
  }
  return g;
}

// What is past the last thing you can make out: more of the same, washed out. No bare paper anywhere.
export function beyond(w) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: col('#d59b43') }, b: { value: col('#b8663a') }, ground: { value: PAPER.clone() }, k: { value: .3 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 a, b, ground; uniform float k; varying vec3 vD;
      vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
      float blob(vec2 p, float e){ vec2 i = floor(p); float o = 0.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 c = i + vec2(x, y), r = h2(c), q = p - c - r; if (h2(c + 5.).x > .72) continue; float d = 9.;
          for (int n = 0; n < 5; n++) { float t = float(n) * 1.257 + r.x * 6.28; d = min(d, length(q - vec2(cos(t), sin(t)) * .20) - .13 - .09 * fract(r.y * 7. + float(n) * .37)); } d /= .7 + .7 * r.y; o = max(o, smoothstep(e, -e, d) * (.55 + .45 * r.x)); } return o; }
      void main(){ vec3 d = normalize(vD), q = abs(d); vec2 p; float f;
        if (q.x > q.y && q.x > q.z) { p = d.yz / q.x; f = d.x > 0. ? 1. : 2.; } else if (q.y > q.z) { p = d.xz / q.y; f = d.y > 0. ? 3. : 4.; } else { p = d.xy / q.z; f = d.z > 0. ? 5. : 6.; }
        p = mat2(.8, .6, -.6, .8) * atan(p) + f * 9.; float e = length(fwidth(d)) * 1.2; vec3 c = ground;
        c = mix(c, b, blob(p * 46., e * 46.) * k * .55); c = mix(c, a, blob(mat2(.5, .866, -.866, .5) * p * 30. + 7., e * 30.) * k * .8); c = mix(c, b, blob(p * 21. + 3., e * 21.) * k);
        gl_FragColor = vec4(c, 1.); }` });
  const g = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), m); g.frustumCulled = false; g.renderOrder = -10; g.userData.u = m.uniforms; return g;
}
