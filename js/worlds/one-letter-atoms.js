// Round atoms, flat colour, one clean contour: the way a molecular painter works.
// Every sphere here is a measured atom, or a blob holding the atoms of one piece of a molecule.
import { THREE, V, TAU, PI, sin, cos, min, max, sqrt } from '../kit.js';

export const PAPER = new THREE.Color('#ece3d0');

// one planned palette per place, so each room of the story has its own air
export const HUE = {
  // blood: warm ochres and rose
  alb: '#e09a2e', alb2: '#cf7f22', igg: '#b9472a', fib: '#8f6a2a', hb: '#b43f36',
  rbc: '#b2423c', lnp: '#f2cf6e', lipid: '#ead2a0',
  wall: '#b5604c', wallP: '#8e4a50', wallP2: '#d8a24a', wallIn: '#c97a64',
  // cytoplasm: blues and greens
  cyto1: '#4e7383', cyto2: '#6f8f6a', cyto3: '#8aa37e', cyto4: '#53798b',
  skin: '#7f9f92', skinP: '#3f7480', skinP2: '#a9b27a', ldlr: '#cf9a3c', natk: '#4b6f9c',
  chap: '#7d9e92', pro26: '#5d7c92', riboR: '#7c5c86', riboP: '#a98fae',
  mrna: '#c98a3c', imp: '#6c8a9a',
  env: '#a9899a', envP: '#6f5f8c', pore1: '#8a6a98', pore2: '#b58aa6', pore3: '#6d5a86',
  // nucleus: cream, violet-blue DNA, vermilion editor
  dna: '#45548f', base: '#8a93bd', hist: '#b9924a', ndna: '#4a5a96',
  abe: '#c4442a', abeT: '#e07a3c', rna: '#d79a3f',
  // mitochondrion: deep green
  cps: '#2a8a5c', mitoP: '#6f9079', cpsPale: '#b9c98f', mito: '#6f9a86', mitoQ: '#2f5744', nh3: '#2f5fa3', cp: '#eab32e',
};

// ---- the spheres themselves, read from the packed file ----
export function spheres(bin, ix) {
  const out = {};
  for (const k in ix) {
    const m = ix[k], n = m.n, p = new Float32Array(n * 3), r = new Float32Array(n);
    const q = new Int16Array(bin, m.o, n * 3), ru = new Uint8Array(bin, m.o + n * 6, n), g = new Uint8Array(bin, m.o + n * 7, n);
    for (let i = 0; i < n * 3; i++) p[i] = q[i] * m.s;
    for (let i = 0; i < n; i++) r[i] = ru[i] * .02;
    let rad = 0;
    for (let i = 0; i < n; i++) rad = max(rad, sqrt(p[i * 3] ** 2 + p[i * 3 + 1] ** 2 + p[i * 3 + 2] ** 2) + r[i]);
    out[k] = { n, p, r, g: new Uint8Array(g), parts: m.g, rad, size: m.r, axis: m.axis, dna: m.dna };
  }
  return out;
}

const QUAD = new THREE.BufferGeometry();
QUAD.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
QUAD.setIndex([0, 1, 2, 0, 2, 3]);

// A sphere drawn as a camera-facing square that carves itself round in the fragment shader,
// with its own depth, so atoms meet each other exactly as they do in the coordinates.
export function ballMat(w, { fog = .004, n0 = 6, ink = 1, deep = 1, shade = .30, grain = 1 } = {}) {
  const u = {
    T: w.T0 ||= { value: 0 }, fog: { value: fog }, n0: { value: n0 }, PAPER: { value: PAPER.clone() },
    ink: { value: ink }, shade: { value: shade }, jig: { value: 1 }, grain: { value: grain },
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `attribute vec3 iPos; attribute float iRad, iJig; attribute vec3 iCol;
      uniform float T, jig;
      varying vec3 vCen, vCol; varying float vRad; varying vec2 vQ;
      void main(){
        vec3 c = iPos;
        float s = iJig * 6.2831;
        c += vec3(sin(T * 2.1 + s), sin(T * 1.7 + s * 1.7), sin(T * 2.6 + s * 2.3)) * .085 * jig;
        vec4 mv = modelViewMatrix * vec4(c, 1.0);
        vCen = mv.xyz; vRad = iRad; vCol = iCol; vQ = position.xy * 1.08;
        mv.xy += vQ * iRad;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float fog, n0, ink, shade, grain; uniform vec3 PAPER;
      varying vec3 vCen, vCol; varying float vRad; varying vec2 vQ;
      void main(){
        float d2 = dot(vQ, vQ);
        if (d2 > 1.0) discard;
        float z = sqrt(1.0 - d2);
        vec3 n = vec3(vQ, z);
        // flat colour, a little rounding from the top left, one dark contour at the rim
        float lift = 0.5 + 0.5 * dot(n, normalize(vec3(-0.45, 0.62, 0.64)));
        vec3 c = vCol * (1.0 - shade + shade * lift);
        float d = sqrt(d2), e = max(fwidth(d), 0.0035);
        float rim = smoothstep(1.0 - 3.2 * e, 1.0 - 1.1 * e, d);
        c = mix(c, vCol * 0.24 + vec3(0.025), rim * ink * smoothstep(0.42, 0.10, e));
        float dist = length(vCen);
        c = mix(c, PAPER, 1.0 - exp(-max(0.0, dist - n0) * fog));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  m.userData.u = u;
  return m;
}

// A heap of spheres in one draw: everything you can see of one kind, in one place.
export class Balls {
  constructor(mat, cap) {
    this.cap = cap; this.k = 0; this.mat = mat;
    this.P = new Float32Array(cap * 3); this.R = new Float32Array(cap);
    this.C = new Float32Array(cap * 3); this.J = new Float32Array(cap);
    this.box = new THREE.Box3(); this.box.makeEmpty();
  }
  // put one molecule down: its spheres, turned and moved into the world
  put(mol, at, quat, cols, jig = 0, scale = 1) {
    const { n, p, r, g } = mol, P = this.P, R = this.R, C = this.C, J = this.J;
    const e = new THREE.Matrix4().compose(at, quat, _s.setScalar(scale)).elements;
    for (let i = 0; i < n; i++) {
      if (this.k >= this.cap) return this;
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], k = this.k++;
      const wx = e[0] * x + e[4] * y + e[8] * z + e[12], wy = e[1] * x + e[5] * y + e[9] * z + e[13], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
      P[k * 3] = wx; P[k * 3 + 1] = wy; P[k * 3 + 2] = wz; R[k] = r[i] * scale; J[k] = jig;
      const c = cols[g[i]] || cols[0];
      C[k * 3] = c.r; C[k * 3 + 1] = c.g; C[k * 3 + 2] = c.b;
      _v.set(wx, wy, wz); this.box.expandByPoint(_v);
    }
    return this;
  }
  one(x, y, z, rad, col, jig = 0) {
    if (this.k >= this.cap) return this;
    const k = this.k++;
    this.P[k * 3] = x; this.P[k * 3 + 1] = y; this.P[k * 3 + 2] = z; this.R[k] = rad; this.J[k] = jig;
    this.C[k * 3] = col.r; this.C[k * 3 + 1] = col.g; this.C[k * 3 + 2] = col.b;
    _v.set(x, y, z); this.box.expandByPoint(_v);
    return this;
  }
  done() {
    const n = this.k, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', QUAD.attributes.position); g.setIndex(QUAD.index);
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(this.P.subarray(0, n * 3), 3));
    g.setAttribute('iRad', new THREE.InstancedBufferAttribute(this.R.subarray(0, n), 1));
    g.setAttribute('iCol', new THREE.InstancedBufferAttribute(this.C.subarray(0, n * 3), 3));
    g.setAttribute('iJig', new THREE.InstancedBufferAttribute(this.J.subarray(0, n), 1));
    g.instanceCount = n;
    this.box.getBoundingSphere(g.boundingSphere = new THREE.Sphere());
    g.boundingSphere.radius += 4;
    g.boundingBox = this.box.clone();
    const m = new THREE.Mesh(g, this.mat);
    m.frustumCulled = true; m.userData.balls = n;
    this.mesh = m; return m;
  }
}
const _v = V(), _s = V();

// ---- B-form DNA: each nucleotide a phosphate, a sugar, and a base reaching in towards the axis ----
export const RISE = .34, TWIST = TAU / 10.5, RAD = .93, GROOVE = 2.46;
export const NUC = [[1.00, 0, .00, .33], [.80, .12, .34, .30], [.56, .04, .62, .28], [.30, -.02, .80, .27]];
