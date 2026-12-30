// Fetches and unpacks the real things: scans, skies, photographs, recordings.
import { THREE } from './kit.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import * as Skel from '../vendor/SkeletonUtils.js';
const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader(), at = (p) => new URL('../assets/' + p, import.meta.url).href, mem = new Map();
// some hosts don't let a page fetch the pictures packed inside a model, but will show them as images
const probe = (async () => { const u = URL.createObjectURL(new Blob(['.'])); try { await fetch(u); } catch { gl.register((p) => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'images' }; }); } URL.revokeObjectURL(u); })();
const once = (k, f) => { if (!mem.has(k)) mem.set(k, f().catch((e) => { mem.delete(k); throw e; })); return mem.get(k); };
export const lib = {
  r: null, clone: Skel.clone,
  // phones can't hold fifteen worlds at once, so they keep the planet's things and let the rest go
  keep: null, pin() { this.keep = new Set(mem.keys()); }, forget() { if (this.keep) for (const k of [...mem.keys()]) if (!this.keep.has(k)) mem.delete(k); },
  glb: (p) => once(p, () => probe.then(() => gl.loadAsync(at(p))).then((g) => { g.scene.traverse((o) => { if (o.geometry) o.geometry.keep = 1; if (o.isMesh) { o.castShadow = o.receiveShadow = true; const m = o.material; if (m.map) m.map.anisotropy = 8; } }); return g; })),
  tex: (p, o = {}) => once(p + JSON.stringify(o), () => tl.loadAsync(at(p)).then((t) => { t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 8; if (o.one) { t.format = THREE.RedFormat; } if (o.repeat) t.repeat.set(o.repeat, o.repeat); return t; })),
  json: (p) => once(p, () => fetch(at(p)).then((r) => r.json())),
  text: (p) => once(p, () => fetch(at(p)).then((r) => r.text())),
  bin: (p) => once(p, () => fetch(at(p)).then((r) => r.arrayBuffer())),
  pixels: (p) => once('px' + p, async () => { const b = await fetch(at(p)).then((r) => r.blob()), i = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height); }),
  // skies are photographs stored as the cube root of light / 16
  sky: (p) => once('sky' + p, async () => { const d = await lib.pixels(p), n = d.width * d.height, h = new Uint16Array(n * 4), lut = new Uint16Array(256), one = THREE.DataUtils.toHalfFloat(1); for (let i = 0; i < 256; i++) lut[i] = THREE.DataUtils.toHalfFloat((i / 255) ** 3 * 16); for (let y = 0; y < d.height; y++) for (let x = 0; x < d.width; x++) { const a = (y * d.width + x) * 4, b = ((d.height - 1 - y) * d.width + x) * 4; h[b] = lut[d.data[a]]; h[b + 1] = lut[d.data[a + 1]]; h[b + 2] = lut[d.data[a + 2]]; h[b + 3] = one; } const t = new THREE.DataTexture(h, d.width, d.height, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; const pm = new THREE.PMREMGenerator(lib.r), env = pm.fromEquirectangular(t).texture; pm.dispose(); return { map: t, env }; }),
};
// cut one big still mesh into squares, so only the ones in view get drawn
export const tiles = (m, size, pad = 4) => {
  const g = m.geometry, P = g.attributes.position, I = g.index.array, by = new Map(), G = new THREE.Group();
  for (let i = 0; i < I.length; i += 3) { const a = I[i], k = Math.floor(P.getX(a) / size) + ',' + Math.floor(P.getZ(a) / size); let L = by.get(k); if (!L) by.set(k, L = []); L.push(a, I[i + 1], I[i + 2]); }
  const v = new THREE.Vector3(), b = new THREE.Box3();
  for (const L of by.values()) { const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(L), 1)); b.makeEmpty(); for (const i of L) b.expandByPoint(v.fromBufferAttribute(P, i)); q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); q.boundingSphere.radius += pad; const t = new THREE.Mesh(q, m.material); t.castShadow = m.castShadow; t.receiveShadow = m.receiveShadow; G.add(t); }
  return G;
};
