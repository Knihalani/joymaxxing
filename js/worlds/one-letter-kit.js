// Baby KJ: packing, the red cell, and the lettering.
import { THREE, V, TAU, sin, cos, min, max } from '../kit.js';
import { PAPER } from './one-letter-atoms.js';

// Pack a space as tightly as it really is: darts thrown at random, kept only where nothing else sits yet.
export class Pack {
  constructor(cell) { this.c = cell; this.grid = new Map(); }
  key(p) { const c = this.c; return ((Math.floor(p.x / c) + 512) * 1024 + Math.floor(p.y / c) + 512) * 1024 + Math.floor(p.z / c) + 512; }
  free(p, r) {
    const c = this.c, gx = Math.floor(p.x / c), gy = Math.floor(p.y / c), gz = Math.floor(p.z / c);
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const L = this.grid.get(((gx + x + 512) * 1024 + gy + y + 512) * 1024 + gz + z + 512); if (!L) continue;
      for (const q of L) if (p.distanceToSquared(q.p) < (r + q.r) ** 2) return false;
    }
    return true;
  }
  add(p, r) { const k = this.key(p); let L = this.grid.get(k); if (!L) this.grid.set(k, L = []); L.push({ p: p.clone(), r }); }
}

// A red blood cell: 7,500 nm across, dimpled on both faces, exactly as measured in a smear.
export function rbc(R = 3750, seg = 54) {
  const P = [], N = [], I = [], U = [], ring = seg, rows = 28;
  const prof = (u) => { // u 0..1 from centre to rim
    const t = u * u, th = (.55 + 1.4 * t ** .9 - .72 * t ** 4) * 500;
    return th;
  };
  for (let j = 0; j <= rows; j++) for (let i = 0; i < ring; i++) {
    const u = j / rows, a = i / ring * TAU, r = u * R;
    const y = prof(u) * (1 - u ** 14), x = cos(a) * r, z = sin(a) * r;
    P.push(x, y, z); U.push(x, z); const e = 1 / rows, dy = (prof(min(1, u + e)) * (1 - min(1, u + e) ** 14) - prof(max(0, u - e)) * (1 - max(0, u - e) ** 14)) / (e * R * 2);
    const n = V(-cos(a) * dy, 1, -sin(a) * dy).normalize(); N.push(n.x, n.y, n.z);
    if (j < rows) { const k = (i + 1) % ring, a0 = j * ring + i, b0 = j * ring + k, c0 = a0 + ring, d0 = b0 + ring; I.push(a0, c0, b0, b0, c0, d0); }
  }
  const half = P.length / 3;
  for (let i = 0; i < half; i++) { P.push(P[i * 3], -P[i * 3 + 1], P[i * 3 + 2]); U.push(U[i * 2], U[i * 2 + 1]); N.push(N[i * 3], -N[i * 3 + 1], N[i * 3 + 2]); }
  const n0 = I.length;
  for (let k = 0; k < n0; k += 3) I.push(I[k] + half, I[k + 2] + half, I[k + 1] + half);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2));
  g.setIndex(I); g.computeBoundingSphere(); return g;
}

// one row of capitals in the painter's face, a square each
export function glyphs(letters) {
  const S = 128, c = document.createElement('canvas');
  c.width = S * letters.length; c.height = S;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 124px Garamond, serif';
  letters.forEach((L, i) => x.fillText(L, i * S + S / 2, S * .56));
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  return { tex: t, index: Object.fromEntries(letters.map((L, i) => [L, i])), n: letters.length };
}

// Letters painted on the DNA: one quad a letter, lying against the pair it names.
export function lettering(tex, n, count) {
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1);
  for (const k of ['position', 'uv']) g.setAttribute(k, p.attributes[k]);
  g.setIndex(p.index);
  g.setAttribute('which', new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
  g.setAttribute('fade', new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
  g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { map: { value: tex }, N: { value: n }, ink: { value: new THREE.Color('#231d19') }, PAPER: { value: PAPER }, fog: { value: .0035 }, n0: { value: 6 } },
    vertexShader: `attribute float which, fade; varying vec2 vU; varying float vF; varying vec3 vW; uniform float N;
      void main(){ vU = vec2((uv.x + which) / N, uv.y);
        vec3 ip = instanceMatrix[3].xyz, radial = normalize(instanceMatrix[0].xyz);
        float size = length(instanceMatrix[1].xyz);
        vec3 wp = (modelMatrix * vec4(ip, 1.0)).xyz, radW = normalize(mat3(modelMatrix) * radial);
        vec3 toEye = normalize(cameraPosition - wp);
        vF = fade * smoothstep(-0.05, 0.42, dot(radW, toEye));
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vW = wp + (right * position.x + up * position.y) * size;
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 ink, PAPER; uniform float fog, n0; varying vec2 vU; varying float vF; varying vec3 vW;
      void main(){ float a = texture2D(map, vU).a * vF; if (a < 0.02) discard; float d = length(cameraPosition - vW);
        vec3 c = mix(ink, PAPER, 1.0 - exp(-max(0.0, d - n0) * fog)); gl_FragColor = vec4(c, a); }`,
  });
  const mesh = new THREE.InstancedMesh(g, m, count);
  mesh.frustumCulled = false; mesh.count = count;
  return mesh;
}
