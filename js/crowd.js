// A crowd for a distance: the same people, boiled down to a few poses each, so a couple of hundred can dance at once.
import { THREE, V, min, max } from './kit.js';
import { actor } from './actor.js';
const POSES = 6, CELL = .034;
export function bake(glb, clips, { idle, dance }, dye) {
  const A = actor({ scene: glb.scene, animations: clips }), v = V(), c = new THREE.Color(), out = [];
  A.g.updateMatrixWorld(true);
  A.m.traverse((q) => { if (q.isSkinnedMesh) out.push(q); });
  const q = out[0], g = q.geometry, P = g.attributes.position, uv = g.attributes.uv, n = P.count;
  // vertices that sit close together in the rest pose become one
  g.computeBoundingBox(); const b = g.boundingBox, ht = b.max.y - b.min.y, cell = CELL / 1.75 * ht, key = new Map(), of = new Uint16Array(n), rep = [];
  for (let i = 0; i < n; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((x) => Math.round(x / cell)).join(); if (!key.has(k)) { key.set(k, rep.length); rep.push([]); } rep[of[i] = key.get(k)].push(i); }
  const N = rep.length, I = g.index.array, ix = []; for (let i = 0; i < I.length; i += 3) { const a = of[I[i]], d = of[I[i + 1]], e = of[I[i + 2]]; if (a !== d && d !== e && a !== e) ix.push(a, d, e); }
  // the colour of their clothes, once per vertex
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d', { willReadFrequently: true }); if (q.material.map?.image) x.drawImage(q.material.map.image, 0, 0, S, S); const D = x.getImageData(0, 0, S, S).data, col = new Float32Array(N * 4);
  rep.forEach((L, j) => { let r = 0, gg = 0, bb = 0; for (const i of L) { const k = (min(S - 1, max(0, uv.getY(i) * S | 0)) * S + min(S - 1, max(0, uv.getX(i) * S | 0))) * 4; c.setRGB(D[k] / 255, D[k + 1] / 255, D[k + 2] / 255, THREE.SRGBColorSpace); r += c.r; gg += c.g; bb += c.b; } r /= L.length; gg /= L.length; bb /= L.length; const l = r * .3 + gg * .55 + bb * .15, y = (P.getY(L[0]) - b.min.y) / ht, skin = gg * 1.18 < r && bb * 1.08 < gg && l > dye.sl; col.set([r, gg, bb, y > .51 && y < dye.hi && !skin ? 1 : 0], j * 4); });
  const pose = (name, t) => { A.mx.stopAllAction(); const a = A.A[name].a; a.reset(); a.setEffectiveWeight(1); a.play(); A.mx.setTime(t); A.g.updateMatrixWorld(true); q.skeleton.update(); const o = new Float32Array(N * 3); rep.forEach((L, j) => { q.getVertexPosition(L[0], v).applyMatrix4(q.matrixWorld); o.set([v.x, v.y, v.z], j * 3); }); return o; };
  const G = new THREE.BufferGeometry(); G.setIndex(ix); G.setAttribute('position', new THREE.BufferAttribute(pose(idle, .4), 3)); G.computeVertexNormals(); G.setAttribute('col', new THREE.BufferAttribute(col, 4));
  const T = min(1.7, A.A[dance].a.getClip().duration); for (let k = 0; k < POSES; k++) G.setAttribute('d' + k, new THREE.BufferAttribute(pose(dance, k / POSES * T), 3)); G.userData.T = T; { let R = 0, c_ = 0; const B = G.attributes.position; for (let j = 0; j < N; j++) if (B.getY(j) < .06) { let lo = 9, hi = -9; for (let k = 0; k < POSES; k++) { const z = G.attributes['d' + k].getZ(j); lo = min(lo, z); hi = max(hi, z); } R += hi - lo; c_++; } G.userData.v = 2 * R / max(1, c_) / T; } A.mx.stopAllAction(); return G;
}
export const crowdV = { vdecl: 'attribute vec4 col;attribute vec3 d0,d1,d2,d3,d4,d5,tp;attribute vec3 ins;', decl: 'varying vec4 vC;varying vec3 vT;', v: `vC=col;vT=tp;{float q=fract(T/ins.z+ins.y)*6.,f=fract(q);f=f*f*(3.-2.*f);int i=int(q);vec3 D=i==0?mix(d0,d1,f):i==1?mix(d1,d2,f):i==2?mix(d2,d3,f):i==3?mix(d3,d4,f):i==4?mix(d4,d5,f):mix(d5,d0,f);transformed=mix(transformed,D,ins.x);}`, f: '{vec3 k=vC.rgb;float l=dot(k,vec3(.3,.55,.15));diffuseColor.rgb=mix(k,vT*(.35+min(l,.6)*1.5),vC.a*step(.001,vT.r));}' };
