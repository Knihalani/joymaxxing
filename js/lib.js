// Fetches and unpacks the real things: scans, skies, photographs, recordings.
import { THREE } from './kit.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import * as Skel from '../vendor/SkeletonUtils.js';
const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader(), at = (p) => new URL('../assets/' + p, import.meta.url).href, mem = new Map();
// some hosts don't let a page fetch the pictures packed inside a model, but will show them as images
const probe = (async () => { const u = URL.createObjectURL(new Blob(['.'])); try { await fetch(u); } catch { gl.register((p) => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'images' }; }); } URL.revokeObjectURL(u); })();
const once = (k, f) => { if (!mem.has(k)) mem.set(k, f().catch((e) => { mem.delete(k); throw e; })); return mem.get(k); };
// Files arrive long before they're needed. `raw` holds them packed until something opens them; anything wanted now jumps the queue.
const raw = new Map(), queue = []; let busy = 0;
const get = (p, low) => { if (!raw.has(p)) raw.set(p, fetch(at(p), { priority: low ? 'low' : 'high' }).then((r) => { if (!r.ok) throw new Error(p + ' ' + r.status); return r.blob(); }).catch((e) => { raw.delete(p); throw e; })); return raw.get(p); };
const file = async (p) => { const b = await get(p); raw.delete(p); return b; };
const pump = () => { while (busy < 4 && queue.length) { const p = queue.shift(); if (raw.has(p) || seen.has(p)) continue; busy++; get(p, true).catch(() => {}).then(() => { busy--; pump(); }); } }, seen = new Set();
const bitmap = async (p, flip) => { const b = await file(p); return createImageBitmap(b, { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
const one = (p, f) => { seen.add(p); return f(); };
const dress = (t, o) => { t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 8; if (o.one) { t.format = THREE.RedFormat; } if (o.repeat) t.repeat.set(o.repeat, o.repeat); return t; };
const soft = (p, o) => once('soft' + p + JSON.stringify(o), async () => { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = o.fill || (/_n\.|_nor|normal/.test(p) ? '#8080ff' : '#808080'); x.fillRect(0, 0, 4, 4); const t = dress(new THREE.Texture(c), o); t.flipY = false; t.needsUpdate = true; later.push(async () => { try { const b = await bitmap(p, o.flip !== 0); t.dispose(); t.image = b; t.needsUpdate = true; } catch {} }); setTimeout(drip, 60); return t; }), later = [];
let dripping = 0; const drip = async () => { while (dripping < 3 && later.length) { dripping++; later.shift()().finally(() => { dripping--; drip(); }); } };
let pm = null, un = null;
export const lib = {
  r: null, clone: Skel.clone,
  // fetch a place's files without opening them: run its own loader against a stand-in that only takes names
  ahead(load, game, first) { const names = [], never = new Promise(() => {}), note = (...a) => (p) => { names.push(p); return never; }, spy = { ...lib, glb: note(), tex: note(), json: note(), text: note(), bin: note(), pixels: note(), heights: note(), sky: note() }; try { load(spy, game)?.catch?.(() => {}); } catch {} const L = [...new Set(names)].filter((p) => !raw.has(p) && !seen.has(p)); first ? queue.unshift(...L) : queue.push(...L); pump(); },
  drop() { queue.length = 0; },
  // phones can't hold fifteen worlds at once, so they keep the planet's things and let the rest go
  keep: null, pin() { this.keep = new Set(mem.keys()); }, forget() { if (this.keep) for (const k of [...mem.keys()]) if (!this.keep.has(k)) { mem.delete(k); seen.clear(); } },
  glb: (p) => once(p, () => one(p, async () => { await probe; const g = await gl.parseAsync(await (await file(p)).arrayBuffer(), at(p).replace(/[^/]*$/, '')); g.scene.traverse((o) => { if (o.geometry) o.geometry.keep = 1; if (o.isMesh) { o.castShadow = o.receiveShadow = true; const m = o.material; if (m.map) m.map.anisotropy = 8; } }); return g; })),
  // pictures are unpacked off the main thread, already the right way up
  // `soft`: here's something plain to be going on with; the picture walks in by itself a moment later
  tex: (p, o = {}) => o.soft ? soft(p, o) : once(p + JSON.stringify(o), () => one(p, async () => { if (!o.img) try { const t = new THREE.Texture(await bitmap(p, o.flip !== 0)); t.flipY = false; t.needsUpdate = true; return dress(t, o); } catch {} const t = await tl.loadAsync(at(p)); await t.image.decode?.().catch(() => {}); if (o.flip === 0) t.flipY = false; return dress(t, o); })),
  json: (p) => once(p, () => one(p, async () => JSON.parse(await (await file(p)).text()))),
  text: (p) => once(p, () => one(p, async () => (await file(p)).text())),
  bin: (p) => once(p, () => one(p, async () => (await file(p)).arrayBuffer())),
  pixels: (p) => once('px' + p, () => one(p, async () => { const i = await createImageBitmap(await file(p), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height); })),
  // heights of the ground: how much each point differs from its neighbours, squeezed
  heights: (p) => once(p, () => one(p, async () => { const b = await file(p), h = new Uint16Array(await b.slice(0, 4).arrayBuffer()), n = h[0], k = h[1], z = new Uint8Array(await new Response(b.slice(4).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), N = n * n, up = new Int32Array(n), data = new Uint16Array(N); for (let y = 0, i = 0; y < n; y++) { let s = 0; for (let x = 0; x < n; x++, i++) { const v = z[i] << 8 | z[N + i]; up[x] += (v >> 1) ^ -(v & 1); s += up[x]; data[i] = s * k; } } return { data, width: n, height: n }; })),
  // skies are photographs stored as the cube root of light / 16; the graphics card unpacks them
  sky: (p) => once('sky' + p, () => one(p, async () => { const s = new THREE.Texture(await bitmap(p, true)), { width, height } = s.image, r = lib.r; s.flipY = false; s.generateMipmaps = false; s.minFilter = s.magFilter = THREE.LinearFilter; s.needsUpdate = true; const rt = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
    un ||= { s: new THREE.Scene(), c: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m: new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D t;void main(){vec3 c=texture2D(t,v).rgb;gl_FragColor=vec4(c*c*c*16.,1.);}' }) }; if (!un.s.children.length) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), un.m); q.frustumCulled = false; un.s.add(q); } un.m.uniforms.t.value = s; const old = r.getRenderTarget(), tm = r.toneMapping; r.setRenderTarget(rt); r.render(un.s, un.c); r.setRenderTarget(old); r.toneMapping = tm; s.dispose(); s.image.close?.(); rt.texture.mapping = THREE.EquirectangularReflectionMapping; pm ||= new THREE.PMREMGenerator(r); return { map: rt.texture, env: pm.fromEquirectangular(rt.texture).texture }; })),
};
// cut one big still mesh into squares, so only the ones in view get drawn
export const tiles = (m, size, pad = 4) => {
  const g = m.geometry, P = g.attributes.position, I = g.index.array, by = new Map(), G = new THREE.Group();
  for (let i = 0; i < I.length; i += 3) { const a = I[i], k = Math.floor(P.getX(a) / size) * 65536 + Math.floor(P.getZ(a) / size); let L = by.get(k); if (!L) by.set(k, L = []); L.push(a, I[i + 1], I[i + 2]); }
  const v = new THREE.Vector3(), b = new THREE.Box3();
  for (const L of by.values()) { const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(L), 1)); b.makeEmpty(); for (const i of L) b.expandByPoint(v.fromBufferAttribute(P, i)); q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); q.boundingSphere.radius += pad; const t = new THREE.Mesh(q, m.material); t.castShadow = m.castShadow; t.receiveShadow = m.receiveShadow; G.add(t); }
  return G;
};
