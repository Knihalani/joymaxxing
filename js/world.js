// The garden itself: a WebGL2 renderer with no dependencies.
import * as S from './shaders.js';
import { height, pathX } from './terrain.js';
import { growPlant } from './plants.js';
import { STRIDE, rng, TAU, norm, cross, Mesh, hex } from './flora.js';

const { sin, cos, min, max, abs, PI, exp, hypot } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const ease = (t) => t * t * (3 - 2 * t);
export const STEP = 8.2, FIRST = -11, SEED_Z = -137;
const ORBIT = [cos(.7) * .92, sin(.7) * .30, sin(.7) * .80];

function perspective(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; }
function mulM(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
function invert(m) { const [a, b, c, d, e, f, g, h, i, j, k, l, n, o, p, q] = m; const A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g, G = i * o - j * n, H = i * p - k * n, I = i * q - l * n, J = j * p - k * o, K = j * q - l * o, L = k * q - l * p; const t = 1 / (A * L - B * K + C * J + D * I - E * H + F * G);
  return new Float32Array([(f * L - g * K + h * J) * t, (c * K - b * L - d * J) * t, (o * F - p * E + q * D) * t, (k * E - j * F - l * D) * t, (g * I - e * L - h * H) * t, (a * L - c * I + d * H) * t, (p * C - n * F - q * B) * t, (i * F - k * C + l * B) * t, (e * K - f * I + h * G) * t, (b * I - a * K - d * G) * t, (n * E - o * C + q * A) * t, (j * C - i * E - l * A) * t, (f * H - e * J - g * G) * t, (a * J - b * H + c * G) * t, (o * B - n * D - p * A) * t, (i * D - j * B + k * A) * t]); }

export class World {
  constructor(canvas, entries, opts = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2');
    this.canvas = canvas; this.still = opts.still; this.locked = opts.quality;
    const coarse = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
    this.scale = opts.quality ? 1 : coarse ? .85 : 1; this.maxDpr = coarse ? 1.75 : 2; this.maxPixels = coarse ? 1.7e6 : 3.6e6;
    this.blades = coarse ? 26000 : 62000; this.bladeFrac = 1;
    this.t = 40; this.s = 0; this.sT = 0; this.yaw = 0; this.yawT = 0; this.px = 0; this.py = 0; this.focus = 0; this.focusT = 0; this.focusI = 0; this.panel = 0; this.panelT = 0;
    this.dawn = 0; this.dawnT = 0; this.exposure = 0; this.exposureT = 1; this.lift = 1; this.liftT = 1;
    this.fly = [0, 9, -6]; this.pointer = [0, .1]; this.bursts = []; this.ft = []; this.guests = {}; this.lanterns = []; this.dog = { z: 0, x: 0, dir: 1, run: 0, on: false };
    this.moon = norm([-.40, .285, -.88]); this.sun = norm([pathX(-140) * 0 + .02, .062, -1]);
    this.plants = entries.map((e, i) => { const z = FIRST - i * STEP, side = i % 2 ? 1 : -1, x = pathX(z) + side * (2.75 + (i % 3) * .3); return this.place(e.plant, x, z, side, i); });
    this.buildPrograms(); this.buildStatics(); this.queue = this.plants.slice();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; opts.onlost?.(); });
    this.resize();
  }
  place(name, x, z, side, i) { return { name, x, z, y: height(x, z) - .03, side, i, bloom: 0, bloomT: 0, rot: side > 0 ? .55 : -.55, scale: 1.12, head: [0, 1.6, 0], color: [.3, .8, .6] }; }
  addVisitor(open) { if (this.visitor) return this.visitor; const z = SEED_Z, x = pathX(z) + 1.7; const p = this.place('visitor', x, z, 1, this.plants.length); p.scale = 1; this.visitor = p; this.plants.push(p); this.grow(p); if (open) p.bloom = p.bloomT = 1; return p; }

  program([vs, fs]) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p.sh = (p.sh || []).concat(h); }
    gl.linkProgram(p); return p; }
  buildPrograms() { const gl = this.gl; this.P = {}; const names = ['ground', 'grass', 'flora', 'willow', 'sky', 'lake', 'stars', 'glowq', 'motes', 'burst', 'sprite'];
    for (const n of names) this.P[n] = this.program(S[n]); // compile all, then check: lets drivers work in parallel
    for (const n of names) { const p = this.P[n]; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(n + ': ' + p.sh.map((s) => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); }
      const a = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const k = gl.getActiveAttrib(p, i).name; a[k] = gl.getAttribLocation(p, k); }
      this.P[n] = { p, u, a }; } }
  vao(prog, sets, index) { const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v); const out = { v, bufs: [] };
    for (const { data, attrs, stride, div, dyn } of sets) { const b = gl.createBuffer(); out.bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); let o = 0;
      for (const [n, s] of attrs) { const l = prog.a[n]; if (l !== undefined) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, stride * 4, o * 4); if (div) gl.vertexAttribDivisor(l, div); } o += s; } }
    if (index) { const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); out.n = index.length; }
    gl.bindVertexArray(null); return out; }

  buildStatics() {
    const P = this.P, r = rng(7), F = (n, f) => { const a = []; for (let i = 0; i < n; i++) a.push(...f(i)); return new Float32Array(a); };
    // ground: finer near the path
    const nx = 110, nz = 190, gp = [], gi = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, z = 26 - j / nz * 206; gp.push(pathX(z) + Math.sign(u) * (abs(u) * 14 + Math.pow(abs(u), 3) * 82), z); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; gi.push(a, a + 1, b, b, a + 1, b + 1); }
    this.ground = this.vao(P.ground, [{ data: new Float32Array(gp), attrs: [['aP', 2]], stride: 2 }], new Uint32Array(gi));
    this.grass = this.vao(P.grass, [{ data: new Float32Array([-1, 0, 1, 0, -1, .38, 1, .38, -1, .72, 1, .72, 0, 1]), attrs: [['aV', 2]], stride: 2 }, { data: F(this.blades, () => [r(), r(), r(), r()]), attrs: [['aS', 4]], stride: 4, div: 1 }]);
    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    this.skyV = this.vao(P.sky, [{ data: quad, attrs: [['aP', 2]], stride: 2 }]);
    this.lakeV = this.vao(P.lake, [{ data: new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]), attrs: [['aP', 2]], stride: 2 }]);
    this.nStars = 2600;
    this.starV = this.vao(P.stars, [{ data: F(this.nStars, (i) => { let d; const band = i % 3 === 0; do { d = norm([r() * 2 - 1, r() * 1.02, r() * 2 - 1.3]); } while (band && abs(d[0] * .62 + d[1] * .42 + d[2] * .30) > .22 * r() + .03); const m = Math.pow(r(), 9); return [...d, .85 + m * 5 + r() * .5, r()]; }), attrs: [['aD', 4], ['aK', 1]], stride: 5 }]);
    this.glowData = new Float32Array(96 * 8);
    this.glowV = this.vao(P.glowq, [{ data: quad, attrs: [['aV', 2]], stride: 2 }, { data: this.glowData, attrs: [['aA', 4], ['aB', 4]], stride: 8, div: 1, dyn: true }]);
    this.moteV = this.vao(P.motes, [{ data: F(320, () => [r(), r(), r(), r()]), attrs: [['aS', 4]], stride: 4 }]);
    this.burstV = this.vao(P.burst, [{ data: F(420, () => [r(), r(), r(), r()]), attrs: [['aS', 4]], stride: 4 }]);
    this.spriteV = this.vao(P.sprite, [{ data: quad, attrs: [['aV', 2]], stride: 2 }]);
    // willows: a trunk, boughs, and curtains of leaves
    const trunk = new Mesh(), A = [], bark = hex('#2c4a44'), bark2 = hex('#1d3833');
    const T = [[-9.5, -4, 1.0], [10.5, -14, 1.15], [-11, -33, 1.2], [12, -47, 1.0], [-10.5, -62, 1.1], [11.5, -78, 1.25], [-12, -92, 1.05], [11, -108, 1.1], [-13, -124, 1.2], [17, -129, 1.1], [-17, -18, 1.3], [19, -32, 1.4], [-19, -50, 1.3], [20, -66, 1.2], [-20, -80, 1.4], [18, -95, 1.2], [-17, -110, 1.2]];
    for (const [dx, z, s] of T) { const x = pathX(z) + dx, y = height(x, z) - .2, top = [x + (r() - .5) * .8, y + 4.4 * s, z + (r() - .5)];
      trunk.tube([[x, y, z], [x + .15, y + 1.6 * s, z], [top[0] - .1, y + 3 * s, top[2]], top], .36 * s, .20 * s, bark2, bark, 0, 7);
      for (let b = 0; b < 9; b++) { const a = b / 9 * TAU + r() * .5, R = (1.5 + r() * 1.7) * s, e = [top[0] + cos(a) * R, top[1] + (.7 + r() * 1.3) * s, top[2] + sin(a) * R], mid = [mix(top[0], e[0], .5), e[1] + .5 * s, mix(top[2], e[2], .5)];
        trunk.tube([top, mid, e], .13 * s, .03 * s, bark, bark, 0, 5);
        for (let k = 0; k < 40; k++) { const u = .25 + .75 * r(), a2 = a + (r() - .5) * .9, q = R * u; const h0 = e[1] + .35 * s * sin(u * PI) + (r() - .4) * .5; A.push(top[0] + cos(a2) * q, h0, top[2] + sin(a2) * q, (2.2 + r() * 3.0) * s * (.55 + .45 * u), cos(a2) * (.5 + r() * .5), sin(a2) * (.5 + r() * .5), r(), (.020 + r() * .018)); } } }
    this.trunk = this.meshVao({ vertices: new Float32Array(trunk.v), indices: new Uint32Array(trunk.i) });
    const strip = []; for (let i = 0; i <= 9; i++) strip.push(-1, i / 9, 1, i / 9); this.nWillow = A.length / 8;
    this.willowV = this.vao(P.willow, [{ data: new Float32Array(strip), attrs: [['aV', 2]], stride: 2 }, { data: new Float32Array(A), attrs: [['aA', 4], ['aB', 4]], stride: 8, div: 1 }]);
  }
  meshVao(m) { return this.vao(this.P.flora, [{ data: m.vertices, attrs: [['aP', 3], ['aN', 3], ['aC', 3], ['aM', 4], ['aPv', 3], ['aAx', 3], ['aCl', 1]], stride: STRIDE }], m.indices); }
  grow(p) { const m = growPlant(p.name); p.head = m.head; p.color = m.color; p.mesh = this.meshVao(m); }
  // Plants are grown a couple per frame so the first paint never waits for them.
  growSome(ms = 5) { const t = performance.now(); while (this.queue.length && performance.now() - t < ms) this.grow(this.queue.shift()); return this.queue.length; }

  headOf(p) { const c = cos(p.rot), s = sin(p.rot), h = p.head, k = p.scale * (.86 + .14 * p.bloom); return [p.x + (h[0] * c - h[2] * s) * k, p.y + h[1] * k, p.z + (h[0] * s + h[2] * c) * k]; }
  resize() { const w = innerWidth, h = innerHeight, d = min(devicePixelRatio || 1, this.maxDpr, Math.sqrt(this.maxPixels / (w * h))) * this.scale; this.w = w; this.h = h; const W = max(1, Math.round(w * d)), H = max(1, Math.round(h * d)); if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; } }
  get length() { return -(SEED_Z + 7); }
  stopFor(i) { return -(FIRST - i * STEP) - 5.6; }

  update(dt) {
    this.t += dt; const k = (r) => 1 - exp(-dt * r), jump = this.still ? 1 : 0;
    this.s = jump ? this.sT : mix(this.s, this.sT, k(2.6)); this.yaw = mix(this.yaw, this.yawT, k(5));
    this.focus = jump ? this.focusT : clamp(this.focus + Math.sign(this.focusT - this.focus) * dt * .85, 0, 1); if (abs(this.focus - this.focusT) < .01) this.focus = this.focusT;
    this.dawn = mix(this.dawn, this.dawnT, k(.55)); this.exposure = mix(this.exposure, this.exposureT, k(.42)); this.lift = jump ? this.liftT : mix(this.lift, this.liftT, k(.9)); this.panel = mix(this.panel, this.panelT, k(4));
    const par = this.still ? 0 : 1; this.px = mix(this.px, this.pointer[0] * par, k(2)); this.py = mix(this.py, this.pointer[1] * par, k(2));
    for (const p of this.plants) p.bloom = jump ? p.bloomT : mix(p.bloom, p.bloomT, k(p.bloomT ? .95 : 3));
    // walking pose
    const z = 1.5 - this.s, x = pathX(z), bob = par * sin(this.t * .5) * .03, lift = ease(this.lift);
    let pos = [x, height(x, z) + 1.62 + bob + lift * 2.6, z + lift * 5];
    const la = 13, tx = pathX(z - la) * .72 + x * .28, dir = norm([tx - x, -.055 + lift * .015, -la * .98]);
    let yaw = Math.atan2(dir[0], -dir[2]) + this.yaw + this.px * .10, pitch = (height(tx, z - la) + 1.5 - pos[1]) / la * .55 * (1 - lift) - .035 * lift + this.py * .045 + .012;
    // looking closely at one plant
    if (this.focus > 0) { const p = this.plants[this.focusI], h = this.headOf(p), f = ease(ease(this.focus)), port = this.w < this.h * .85, D = port ? 4.4 : 3.5;
      const sx = -p.side * .62, fp = [h[0] + sx * D, h[1] + .22, h[2] + D * .80]; const g = height(fp[0], fp[2]) + .5; fp[1] = max(fp[1], g);
      const fy = Math.atan2(h[0] - fp[0], fp[2] - h[2]) + (port ? 0 : .22 * this.panel) + this.px * .05, fpit = Math.atan2(h[1] - fp[1] - .12 - (port ? .62 * this.panel : 0), hypot(h[0] - fp[0], h[2] - fp[2])) + this.py * .03;
      pos = pos.map((v, i) => mix(v, fp[i], f)); yaw = mix(yaw, fy, f); pitch = mix(pitch, fpit, f); }
    this.cam = pos; const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
    const f = this.fwd = [sy * cp, sp, -cy * cp], R = this.right = [cy, 0, sy], U = this.up = cross(R, f);
    const asp = this.w / this.h, fov = asp < 1 ? 1.12 : .90; this.tan = Math.tan(fov / 2); this.asp = asp;
    const V = [R[0], U[0], -f[0], 0, R[1], U[1], -f[1], 0, R[2], U[2], -f[2], 0, 0, 0, 0, 1];
    V[12] = -(R[0] * pos[0] + R[1] * pos[1] + R[2] * pos[2]); V[13] = -(U[0] * pos[0] + U[1] * pos[1] + U[2] * pos[2]); V[14] = f[0] * pos[0] + f[1] * pos[1] + f[2] * pos[2];
    this.vp = mulM(perspective(fov, asp, .12, 1500), V); this.ivp = invert(this.vp);
    // the firefly that is you: follow the pointer onto the ground
    const ray = norm([0, 1, 2].map((i) => f[i] + R[i] * this.pointer[0] * this.tan * asp + U[i] * this.pointer[1] * this.tan)); let D = 9;
    for (let q = 1.2; q < 14; q += .45) { const a = pos.map((v, i) => v + ray[i] * q); if (a[1] < height(a[0], a[2]) + .55) { D = q; break; } }
    const g = pos.map((v, i) => v + ray[i] * min(D, 9)); g[1] = max(g[1], height(g[0], g[2]) + .5) + sin(this.t * 2.3) * .06; const kk = k(4.5); this.fly = this.fly.map((v, i) => mix(v, g[i], kk));
    if (this.dog.on) { const d = this.dog, goal = z - 5.2 + sin(this.t * .23) * 1.6, v = clamp((goal - d.z) * 1.6, -5, 5); d.z += v * dt; const tgx = pathX(d.z) + sin(this.t * .31) * .8 + .75; const vx = clamp((tgx - d.x) * 2, -2, 2); d.x += vx * dt; const sv = vx * R[0] + v * R[2]; d.speed = mix(d.speed || 0, abs(v) + abs(vx), k(5)); if (abs(sv) > .12) d.dir = Math.sign(sv); d.run += dt * (d.speed > .35 ? 2 + d.speed * 1.1 : 0); }
    this.bursts = this.bursts.filter((b) => (b.t += dt) < 8);
  }
  project(p) { const m = this.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (w < .2) return null; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * this.w, (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * this.h, w]; }

  use(n) { const gl = this.gl, P = this.P[n], u = P.u; gl.useProgram(P.p); gl.uniformMatrix4fv(u.uVP, false, this.vp);
    if (u.uCam) gl.uniform3fv(u.uCam, this.cam); if (u.uTime) gl.uniform1f(u.uTime, this.t % 3600); if (u.uDawn) gl.uniform1f(u.uDawn, this.dawn); if (u.uExp) gl.uniform1f(u.uExp, this.exposure); if (u.uWind) gl.uniform1f(u.uWind, this.still ? .25 : 1); if (u.uSun) gl.uniform3fv(u.uSun, this.sun); if (u.uMoon) gl.uniform3fv(u.uMoon, this.moon); if (u.uPx) gl.uniform1f(u.uPx, this.canvas.height / this.h);
    if (u.uLp) { gl.uniform4fv(u.uLp, this.lp); gl.uniform3fv(u.uLc, this.lc); } return u; }
  render() {
    const gl = this.gl, c = this.cam; if (this.lost) return; gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.depthMask(true);
    // nearest lights
    const eye = [c[0] + this.fwd[0] * 5, c[1], c[2] + this.fwd[2] * 5];
    const near = this.plants.map((p) => ({ p, h: this.headOf(p), d: hypot(p.x - eye[0], p.z - eye[2]) })).sort((a, b) => a.d - b.d).slice(0, 6);
    this.lp = new Float32Array(28); this.lc = new Float32Array(21);
    near.forEach(({ p, h, d }, i) => { const pw = (.10 + 1.5 * p.bloom) * clamp((46 - d) / 12); this.lp.set([h[0], h[1] - .35, h[2], pw], i * 4); this.lc.set(p.color, i * 3); });
    this.lp.set([...this.fly, .85], 24); this.lc.set([.75, .95, .42], 18);

    let u = this.use('ground'); gl.bindVertexArray(this.ground.v); gl.drawElements(gl.TRIANGLES, this.ground.n, gl.UNSIGNED_INT, 0);
    u = this.use('grass'); const TR = 20; gl.uniform4f(u.uTile, c[0] + this.fwd[0] * TR * .72, c[2] + this.fwd[2] * TR * .72, TR, 0); gl.uniform4f(u.uFly, ...this.fly, 0); gl.bindVertexArray(this.grass.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 7, Math.round(this.blades * this.bladeFrac));
    u = this.use('flora'); gl.uniform4f(u.uAt, 0, 0, 0, 0); gl.uniform2f(u.uRot, 1, 0); gl.uniform1f(u.uB, 1); gl.uniform1f(u.uSc, 1); gl.uniform1f(u.uWind, 0); gl.bindVertexArray(this.trunk.v); gl.drawElements(gl.TRIANGLES, this.trunk.n, gl.UNSIGNED_INT, 0); gl.uniform1f(u.uWind, this.still ? .25 : 1);
    for (const p of this.plants) { if (!p.mesh) continue; const dx = p.x - c[0], dz = p.z - c[2], d = dx * this.fwd[0] + dz * this.fwd[2]; if (d < -2.5 || d > 95) continue; gl.uniform4f(u.uAt, p.x, p.y, p.z, 0); gl.uniform2f(u.uRot, cos(p.rot), sin(p.rot)); gl.uniform1f(u.uB, p.bloom); gl.uniform1f(u.uSc, p.scale); gl.bindVertexArray(p.mesh.v); gl.drawElements(gl.TRIANGLES, p.mesh.n, gl.UNSIGNED_INT, 0); }
    this.use('willow'); gl.bindVertexArray(this.willowV.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 20, this.nWillow);
    if (this.dog.on && this.dogTex && hypot(this.dog.x - c[0], this.dog.z - c[2]) > 2.6 && this.focus < .5) this.sprite([this.dog.x, height(this.dog.x, this.dog.z) - .02, this.dog.z], this.dog.speed > .35 ? Math.floor(this.dog.run * 4) % 8 : 8 + Math.floor(this.t * 3) % 4, this.dog.dir);
    this.use('lake'); gl.bindVertexArray(this.lakeV.v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    u = this.use('sky'); gl.uniformMatrix4fv(u.uIVP, false, this.ivp); gl.bindVertexArray(this.skyV.v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    if (this.dawn < .75) { this.use('stars'); gl.bindVertexArray(this.starV.v); gl.drawArrays(gl.POINTS, 0, this.nStars); }
    let n = 0; const G = this.glowData, day = 1 - .72 * ease(clamp((this.dawn - .4) / .6)), put = (p, s, col, a, kind = 0) => { if (n < 96) G.set([p[0], p[1], p[2], s, col[0] * a, col[1] * a, col[2] * a, kind], n++ * 8); };
    for (const p of this.plants) { const h = this.headOf(p), d = hypot(h[0] - c[0], h[2] - c[2]), fd = exp(-Math.pow(d * .0085, 1.5)), pulse = 1 + .12 * sin(this.t * 1.5 + p.z); put(h, (1.2 + 1.7 * p.bloom) * (1 + d * .02), p.color, (.26 * pulse + .16 * p.bloom) * fd * day * clamp(d / 5 - .35, .12, 1)); }
    put(this.fly, .42 + .04 * sin(this.t * 9), [.85, 1, .45], 1.1 * day);
    for (const l of this.lanterns) { const a = this.t * l.v + l.o, y = l.p[1] + (l.rise ? min((this.t - l.born) * .55, l.rise) : 0); put([l.p[0] + sin(a) * 1.4, y + sin(a * 1.7) * .5, l.p[2] + cos(a * .8) * 1.4], l.s, l.c || [1.0, .46, .14], .95 * day, 1); }
    if (this.guests.planet) { const a = this.t * .010 + .3; const q = [c[0] + sin(a) * 260, c[1] + 118 + sin(a * 2) * 8, c[2] - cos(a) * 260]; put(q, 9, [1, .78, .5], .9 * day); put(q, 2.6, [1, .9, .75], 1.6 * day); }
    if (this.guests.plane && !this.still) { const T = (this.t % 46) / 26; if (T < 1) { const q = [mix(-95, 95, T), 30 + sin(T * 4) * 3, c[2] - 70]; put(q, 2.2, sin(this.t * 9) > .6 ? [1, .3, .2] : [.5, .8, 1], 1); } }
    if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.glowV.bufs[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, G, 0, n * 8); u = this.use('glowq'); gl.uniform3fv(u.uR, this.right); gl.uniform3fv(u.uU, this.up); gl.bindVertexArray(this.glowV.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    u = this.use('motes'); gl.uniform1f(u.uR2, 22); gl.uniform1f(u.uAmt, .9); gl.uniform2f(u.uC, c[0] + this.fwd[0] * 13, c[2] + this.fwd[2] * 13); gl.bindVertexArray(this.moteV.v); gl.drawArrays(gl.POINTS, 0, 320);
    for (const b of this.bursts) { u = this.use('burst'); gl.uniform3fv(u.uO, b.o); gl.uniform3fv(u.uCol, b.c); gl.uniform1f(u.uT, b.t); gl.bindVertexArray(this.burstV.v); gl.drawArrays(gl.POINTS, 0, 420); }
    gl.depthMask(true); gl.bindVertexArray(null);
  }
  sprite(o, frame, dir) { const gl = this.gl, u = this.use('sprite'); gl.uniform3fv(u.uO, o); gl.uniform3fv(u.uR, this.right); gl.uniform4f(u.uSz, .72, .96, dir, 0); gl.uniform4f(u.uUV, (frame % 4) / 4, Math.floor(frame / 4) / 3, 1 / 4, 1 / 3); gl.bindTexture(gl.TEXTURE_2D, this.dogTex); gl.bindVertexArray(this.spriteV.v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  setDog(canvas) { const gl = this.gl; this.dogTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.dogTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.dog.on = true; this.dog.z = 1.5 - this.s - 8; this.dog.x = pathX(this.dog.z); }
  burst(p) { this.bursts.push({ o: this.headOf(p), c: p.color, t: 0 }); if (this.bursts.length > 3) this.bursts.shift(); }
  lanternField(n = 14) { const r = rng(90); this.lanterns = this.lanterns.filter((l) => l.mine); for (let i = 0; i < n; i++) this.lanterns.push({ p: [(r() - .5) * 90, 9 + r() * 26, -150 - r() * 70], s: 1.7 + r() * 1.3, v: .08 + r() * .1, o: r() * 9 }); }
  // Keep frames smooth: shed resolution and grass before anyone notices.
  tune(ms) { if (this.locked) return; this.ft.push(ms); if (this.ft.length < 50) return; const m = this.ft.sort((a, b) => a - b)[25]; this.ft = []; if (m > 21 && this.scale > .5) { this.scale *= .86; this.bladeFrac = max(.35, this.bladeFrac * .82); this.resize(); } }
}
