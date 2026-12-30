// A small kit for growing flowers out of numbers.
// Every vertex knows its pivot and hinge, so one uniform (bloom, 0..1) opens the whole plant on the GPU.
export const TAU = Math.PI * 2;
export const STRIDE = 20;
const { sin, cos, pow, sqrt, PI, abs, min, max } = Math;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a, b, t) => a + (b - a) * t;
export const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const hex = (h) => [1, 3, 5].map((i) => pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const basis = (up) => { const r = abs(up[1]) > .95 ? [1, 0, 0] : [0, 1, 0]; const t = norm(cross(r, up)); return [t, up, cross(t, up)]; };
const at = (B, o, x, y, z) => [0, 1, 2].map((i) => o[i] + B[0][i] * x + B[1][i] * y + B[2][i] * z);

export class Mesh {
  constructor() { this.v = []; this.i = []; }
  // f(u,v) -> {p,c,g,t,d,k,pv,ax,cl}
  grid(nu, nv, f) {
    const P = [], base = this.v.length / STRIDE;
    for (let a = 0; a <= nu; a++) for (let b = 0; b <= nv; b++) P.push(f(a / nu, b / nv));
    const id = (a, b) => a * (nv + 1) + b;
    for (let a = 0; a <= nu; a++) for (let b = 0; b <= nv; b++) {
      const q = P[id(a, b)], u0 = P[id(max(a - 1, 0), b)].p, u1 = P[id(min(a + 1, nu), b)].p, v0 = P[id(a, max(b - 1, 0))].p, v1 = P[id(a, min(b + 1, nv))].p;
      const n = norm(cross([u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]], [v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]]));
      this.v.push(...q.p, ...n, ...q.c, q.g || 0, q.t || 0, q.d || 0, q.k || 0, ...(q.pv || [0, 0, 0]), ...(q.ax || [0, 0, 0]), q.cl ?? -1);
    }
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) { const i = base + id(a, b), j = i + nv + 1; this.i.push(i, j, i + 1, i + 1, j, j + 1); }
  }
  tube(pts, r0, r1, c0, c1, g = 0, sides = 5, extra = {}) {
    const n = pts.length - 1;
    const T = pts.map((_, i) => { const a = pts[max(i - 1, 0)], b = pts[min(i + 1, n)]; return norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); });
    let ref = norm(cross(T[0], [.13, .2, .97]));
    const F = T.map((t) => { const b = norm(cross(t, ref)); ref = norm(cross(b, t)); return [ref, b]; });
    this.grid(n, sides, (u, v) => { const i = Math.round(u * n), a = v * TAU, r = mix(r0, r1, u); const [x, y] = F[i];
      return { p: pts[i].map((q, k) => q + (x[k] * cos(a) + y[k] * sin(a)) * r), c: mixc(c0, c1, u), g: typeof g === 'function' ? g(u) : g, ...extra }; });
  }
  petal(o) {
    const { at: org, up = [0, 1, 0], az = 0, len = .5, w = .15, tilt = 1, curl = .4, cup = .5, ruffle = 0, shape = 'round', c0, c1, g0 = .3, g1 = 1, close = tilt * .9, d = 0, nu = 6, nv = 4, r0 = .02, vein = 0, k = 0, still = false } = o;
    const B = basis(norm(up)), ca = cos(az), sa = sin(az), line = [[r0, 0, tilt]];
    for (let i = 1; i <= nu; i++) { const a = tilt + curl * i / nu, q = line[i - 1]; line.push([q[0] + sin(a) * len / nu, q[1] + cos(a) * len / nu, a]); }
    const wd = (u) => w * (shape === 'round' ? 1.62 * pow(u + .02, .62) * pow(max(1.02 - u, 0), .38) : shape === 'heart' ? 1.5 * pow(u + .02, .9) * pow(max(1.04 - u, 0), .30) : shape === 'strap' ? pow(min(u * 5 + .25, 1), .8) * pow(max(1.01 - u, 0), .28) : 2.3 * pow(u + .02, .75) * max(1.0 - u, 0) + .006);
    const pv = at(B, org, r0 * ca, 0, r0 * sa), lat = [0, 1, 2].map((i) => -B[0][i] * sa + B[2][i] * ca);
    this.grid(nu, nv, (u, v) => {
      const q = line[Math.round(u * nu)], s = v * 2 - 1, W = wd(u);
      const notch = shape === 'heart' ? -.16 * len * (1 - abs(s)) * pow(u, 6) : 0;
      const nrm = cup * s * s * W + ruffle * sin(s * 7 + az * 3) * u * u;
      const r = q[0] - cos(q[2]) * nrm + sin(q[2]) * notch, y = q[1] + sin(q[2]) * nrm + cos(q[2]) * notch, l = s * W;
      const m = pow(u, 1.2), ve = 1 - vein * (.5 + .5 * cos(s * 15)) * (1 - u);
      return { p: at(B, org, r * ca - l * sa, y, r * sa + l * ca), c: mul(mixc(c0, c1, m), ve), g: mix(g0, g1, m), t: u, d, k, pv: still ? undefined : pv, ax: still ? undefined : lat, cl: still ? -1 : close };
    });
  }
  trumpet(o) {
    const { at: org, up = [0, 1, 0], len = .6, r = .4, throat = .05, lobes = 5, lobe = .1, power = 3.2, roll = .12, ruffle = 0, c0, c1, g0 = 1, g1 = .8, close = 1.0, d = 0, nu = 9, nv = 30, asym = 0, tw = 0, k = 0, star = 0 } = o;
    const B = basis(norm(up));
    const R = (u, a) => (throat + r * pow(u, power) * (1 + asym * cos(a))) * (1 + lobe * cos(a * lobes) * pow(u, 4));
    const Y = (u, a) => len * (u - roll * pow(u, 7)) * (1 + asym * .55 * cos(a) * pow(u, 3)) + ruffle * sin(a * lobes * 2 + 1) * pow(u, 5);
    this.grid(nu, nv, (u, v) => {
      const a = v * TAU + tw * u, x = R(u, a), h = .58, px = R(h, a);
      return { p: at(B, org, x * cos(a), Y(u, a), x * sin(a)), c: mixc(mixc(c0, c1, pow(u, 1.6)), mul(c0, .75), star * pow(sin(a * lobes / 2), 2) * u * (1.15 - u) * 2.2), g: mix(g0, g1, u), t: u, d, k,
        pv: u > h ? at(B, org, px * cos(a), Y(h, a), px * sin(a)) : org, ax: u > h ? [0, 1, 2].map((i) => -B[0][i] * sin(a) + B[2][i] * cos(a)) : [0, 0, 0], cl: u > h ? close : 0 };
    });
  }
  ball(o) {
    const { at: org, r = .05, c, g = 1, pv = org, d = 0, k = 0, nu = 5, nv = 7, sq = 1, still = false } = o;
    this.grid(nu, nv, (u, v) => { const t = u * PI, a = v * TAU; return { p: [org[0] + sin(t) * cos(a) * r, org[1] + cos(t) * r * sq, org[2] + sin(t) * sin(a) * r], c, g, d, k, pv, cl: still ? -1 : 0 }; });
  }
  // stem from a to b with a sideways bow; returns tip and direction
  stem(a, b, bow = [0, 0, 0], r0 = .035, r1 = .018, c0 = GREEN0, c1 = GREEN1, n = 9, g = .015) {
    const c = [(a[0] + b[0]) / 2 + bow[0], (a[1] + b[1]) / 2 + bow[1], (a[2] + b[2]) / 2 + bow[2]], P = [];
    for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; P.push([0, 1, 2].map((k) => a[k] * s * s + 2 * c[k] * s * t + b[k] * t * t)); }
    this.tube(P, r0, r1, c0, c1, g, 5);
    return { tip: b, dir: norm([b[0] - c[0], b[1] - c[1], b[2] - c[2]]), at: (t) => { const s = 1 - t; return [0, 1, 2].map((k) => a[k] * s * s + 2 * c[k] * s * t + b[k] * t * t); } };
  }
  leaf(at_, az, len = .5, w = .09, tilt = .9, curl = .9, c1 = GREEN2, shape = 'point') {
    this.petal({ at: at_, az, len, w, tilt, curl, cup: .7, shape, c0: GREEN0, c1, g0: .01, g1: .05, still: true, nu: 7, nv: 4 });
  }
  rosette(n, len, w, seed = 1) { const r = rng(seed); for (let i = 0; i < n; i++) this.leaf([0, .02, 0], i / n * TAU + r() * .5, len * (.7 + r() * .5), w, .75 + r() * .35, .8 + r() * .5); }
}
export const GREEN0 = hex('#1b4a3c'), GREEN1 = hex('#3a7d58'), GREEN2 = hex('#4f9a69');
export const fib = (i, n) => { const y = 1 - 2 * (i + .5) / n, r = sqrt(1 - y * y), a = i * 2.399963; return [cos(a) * r, y, sin(a) * r]; };
