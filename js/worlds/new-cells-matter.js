// What cells look like when they're solid enough to light: the shapes an electron microscope sees, with colour put back.
// A white cell's skin comes as a shell in pieces, because the way to see inside a cell is to freeze it and crack it open.
import { THREE, V, TAU, PI, sin, cos, abs, min, max, sqrt, hypot, exp, floor, rng, smooth, clamp } from '../kit.js';

export const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.2+1.7)*.08;}
// distance to the nearest edge of a net of cracks
float net(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z),o=i+g;vec3 r=g+vec3(h31(o),h31(o+17.),h31(o+41.))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
float keep(float w){return smoothstep(.9,.25,w);}
`;

// lit like a photograph of something small: one big soft light above and behind, a low warm one opposite, and darkness
export function bench(r) {
  const s = new THREE.Scene(), pane = (x, y, z, w, h, k, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { c: { value: new THREE.Color(c).multiplyScalar(k) } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform vec3 c;void main(){vec2 d=smoothstep(0.,.22,v)*smoothstep(0.,.22,1.-v);gl_FragColor=vec4(c*d.x*d.y,d.x*d.y);}' })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);gl_FragColor=vec4(mix(vec3(.17,.135,.13),vec3(.20,.20,.215),smoothstep(-.6,.9,n.y)),1.);}' })));
  pane(-7, 9, -5, 12, 8, 8.5, '#fff6ea'); pane(-11, 2.5, 5, 5, 9, 2.2, '#cfdcea'); pane(11, 3, 1, 5, 8, 2.6, '#ffc9a2'); pane(2, 3, 13, 10, 5, .55, '#ffe9dc');
  const g = new THREE.PMREMGenerator(r), rt = g.fromScene(s, .015, .1, 60); g.dispose(); return rt.texture; }

const patch = (m, { decl = '', vdecl = '', v = '', vn = '', nrm = '', col = '', rough = '', end = '', u = {} }) => {
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;varying vec3 vN0;varying float vI;uniform float T;\n${vdecl}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + vn + 'vN0=objectNormal;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvP=position;vI=0.;\n#ifdef USE_INSTANCING\nvI=fract(instanceMatrix[3].x*.371+instanceMatrix[3].z*.773+instanceMatrix[0].x*3.1);\n#endif\n${v}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;varying vec3 vN0;varying float vI;uniform float T;float gH=0.,gR=0.;\n${NOISE}${decl}
      vec3 bump(vec3 p,vec3 n,float h){vec3 a=dFdx(p),b=dFdy(p);vec3 r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{float px=length(fwidth(vP));${col}}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{${nrm || 'normal=bump(-vViewPosition,normal,gH);'}}`)
      .replace('#include <dithering_fragment>', `${end}\n#include <dithering_fragment>`); };
  m.customProgramCacheKey = () => decl + vdecl + v + vn + nrm + col + rough + end; return m; };

// a wet, solid surface: paler where it's stretched thin over an edge, darker in the hollows
export const skin = (w, c, thin, deep, o = {}) => patch(new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: o.rough ?? .42, clearcoat: o.coat ?? .7, clearcoatRoughness: o.cr ?? .22, envMapIntensity: o.env ?? 1, side: o.side || THREE.FrontSide }), { u: { T: w.T, cA: { value: new THREE.Color(c) }, cB: { value: new THREE.Color(thin) }, cC: { value: new THREE.Color(deep) }, ...o.u }, vdecl: o.vdecl, v: o.v, vn: o.vn, decl: `uniform vec3 cA,cB,cC;${o.decl || ''}`, nrm: o.nrm, end: o.end,
  col: `float S=${(o.s || 1).toFixed(3)};vec3 q=vP*S+vI*9.;float m=fbm(q*2.2),edge=${o.edge || '0.'},pool=${o.pool || '0.'};vec3 c=mix(cA,cC,clamp(pool+(m-.5)*.7,0.,1.));c=mix(c,cB,clamp(edge+(m-.52)*.5*step(.01,edge),0.,1.));float sp=smoothstep(.79,.84,vn(q*31.))*keep(px*S*31.);c=mix(c,cC*.35,sp*${(o.speck ?? .5).toFixed(2)});${o.crackle ? `{float k=net(q*${o.crackle.toFixed(1)});c=mix(c,cC*.42,smoothstep(.035,.0,k)*.55*keep(px*S*${(o.crackle * 6).toFixed(1)}));}` : ''}c*=.90+.20*vI;gH=(fbm(q*6.)*.010+vn(q*2.)*.03)*${(o.bump ?? 1).toFixed(2)}/S*keep(px*S*8.);${o.f || ''}diffuseColor.rgb=c;` });

// something soft: dry, or wet and shining. wet: 0 to 1
export const soft = (w, c, dark, o = {}) => patch(new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: .82, clearcoat: 1, clearcoatRoughness: .34, envMapIntensity: o.env ?? 1, side: o.side || THREE.FrontSide }), { u: { T: w.T, cA: { value: new THREE.Color(c) }, cB: { value: new THREE.Color(dark) }, wet: o.wet || { value: .6 }, ...o.u }, vdecl: o.vdecl, v: o.v, vn: o.vn, decl: `uniform vec3 cA,cB;uniform float wet;${o.decl || ''}`, nrm: o.nrm,
  col: `float S=${(o.s || 1).toFixed(3)};vec3 q=vP*S+vI*9.;float m=fbm(q*1.7);vec3 c=mix(cA,cB,smoothstep(.34,.72,m)*.55);float g=vn(q*42.),gk=keep(px*S*42.);c*=1.-.10*(g-.5)*2.*gk;c=mix(c,cB*.45,smoothstep(.80,.86,vn(q*23.+4.))*.6*keep(px*S*23.));
    float th=sin(q.y*${(o.rings ?? 30).toFixed(1)}+vn(q*vec3(1.2,.8,1.2))*5.)*.5+.5;gH=(th*${(o.ring ?? .5).toFixed(2)}*.014*keep(px*S*7.)+fbm(q*5.)*.035+g*.004*gk)*${(o.bump ?? 1).toFixed(2)}/S;gR=wet;c*=mix(1.12,.80,wet);${o.f || ''}diffuseColor.rgb=c;`,
  rough: 'roughnessFactor=mix(.92,.52,gR);', end: '' });
export const damp_ = (m, wet) => { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=gR*.75;'); }; const k = m.customProgramCacheKey; m.customProgramCacheKey = () => k() + 'd'; return m; };

// the shape of a real red blood cell: a disc pinched in the middle.
export function redCell(seg = 40, n = 22) { const p = []; for (let i = 0; i <= n; i++) { const t = i / n * PI, q = max(0, sin(t)), h = .5 * sqrt(max(0, 1 - q * q)) * (.30 + 1.62 * q * q - .86 * q ** 4) * 1.16; p.push(new THREE.Vector2(q, (t < PI / 2 ? -1 : 1) * h)); } const g = new THREE.LatheGeometry(p, seg); g.computeVertexNormals(); return g; }

// a ball with a frilly skin, like a white blood cell under an electron microscope
const fold = (d) => { const n = (x, y, z) => sin(x + sin(y * 1.3 + 1.1) * 1.5 + z * .7) + sin(y * 1.1 + sin(z * 1.2 + .4) * 1.6 + x * .4) + sin(z * 1.2 + sin(x * 1.1 + 2.) * 1.5 - y * .5), a = n(d.x * 5.2, d.y * 5.2, d.z * 5.2), b = n(d.y * 7.6 + 4, d.z * 7.6 + 1, d.x * 7.6 + 7), g = (v, s) => exp(-v * v / s); return g(a, .11) * .085 + g(b, .16) * .05 * (.4 + g(a, 1.2)) + n(d.z * 1.9, d.x * 1.9, d.y * 1.9) * .018; };

// that ball as a shell of about seventy pieces with thickness, which can crack and come away
export function shell(detail = 40, N = 72, T_ = .085) {
  const r = rng(19), S = []; for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, q = sqrt(1 - y * y), a = i * 2.39996 + r() * .5; S.push(V(cos(a) * q, y + (r() - .5) * .12, sin(a) * q).normalize()); }
  const ico = new THREE.IcosahedronGeometry(1, detail), p = ico.attributes.position, M = p.count / 3, own = new Uint8Array(M), d = V(), e = V(), near = (v) => { let a = -9, b = -9, k = 0, k2 = 0; e.copy(v).add(V(sin(v.y * 9 + v.z * 5), sin(v.z * 8 + v.x * 6), sin(v.x * 9 + v.y * 7)).multiplyScalar(.035)).normalize(); for (let i = 0; i < N; i++) { const q = e.dot(S[i]); if (q > a) { b = a; k2 = k; a = q; k = i; } else if (q > b) { b = q; k2 = i; } } return [k, Math.acos(min(1, b)) - Math.acos(min(1, a)), k2]; };
  // corners near a crack are pulled onto it, so pieces break along a line and not along the mesh
  const sn = new Map(), nn = V(), snap = (v) => { const k = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`; let q = sn.get(k); if (!q) { q = v.clone(); const [a, f, b] = near(v); if (f < 1.15 / detail) { nn.copy(S[a]).sub(S[b]).normalize(); q.addScaledVector(nn, -e.dot(nn)).normalize(); } sn.set(k, q); } return q; };
  const mem = new Map(), key = (v) => `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`, info = (v) => { const k = key(v); let q = mem.get(k); if (!q) { const [, f] = near(v); q = { f, h: 1 + fold(v) }; mem.set(k, q); } return q; };
  const P = [], Nn = [], C = [], B = [], push = (v, h, n, k, b) => { P.push(v.x * h, v.y * h, v.z * h); Nn.push(n.x, n.y, n.z); C.push(S[k].x, S[k].y, S[k].z, k); B.push(b); }, edges = new Map();
  const nrm = (v) => { const t = abs(v.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), a = V().crossVectors(t, v).normalize(), b = V().crossVectors(v, a), E = .012, at = (x, y) => { const q = v.clone().addScaledVector(a, x).addScaledVector(b, y).normalize(); return q.multiplyScalar(1 + fold(q)); }; return at(E, 0).sub(at(-E, 0)).cross(at(0, E).sub(at(0, -E))).normalize(); }, nm = new Map(), N_ = (v) => { const k = key(v); let q = nm.get(k); if (!q) nm.set(k, q = nrm(v)); return q; };
  const t = [V(), V(), V()]; for (let f = 0; f < M; f++) { d.set(0, 0, 0); for (let j = 0; j < 3; j++) { t[j].fromBufferAttribute(p, f * 3 + j).normalize(); d.add(t[j]); t[j].copy(snap(t[j])); } const k = own[f] = near(d.normalize())[0], v = t.map((q) => q.clone()); for (const q of v) { const i = info(q); push(q, i.h, N_(q), k, i.f); } for (const j of [2, 1, 0]) { const q = v[j], i = info(q); push(q, i.h - T_, q.clone().negate(), k, i.f + 5); } for (let j = 0; j < 3; j++) { const a = v[j], b = v[(j + 1) % 3], ka = key(a), kb = key(b), s = ka < kb ? ka + kb : kb + ka, o = edges.get(s); if (!o) edges.set(s, { a, b, k }); else if (o.k !== k) { for (const [A, Bb, kk] of [[o.a, o.b, o.k], [a, b, k]]) { const ha = info(A).h, hb = info(Bb).h, n = V().crossVectors(Bb.clone().sub(A), A).normalize(); push(A, ha, n, kk, 9); push(A, ha - T_, n, kk, 9); push(Bb, hb, n, kk, 9); push(Bb, hb, n, kk, 9); push(A, ha - T_, n, kk, 9); push(Bb, hb - T_, n, kk, 9); } } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('pc', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('bd', new THREE.Float32BufferAttribute(B, 1)); return g; }
export { patch };
