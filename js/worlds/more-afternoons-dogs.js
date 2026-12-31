// The dogs. One set of bones, reshaped into many kinds of dog; hair grown on them strand by strand; one drawn close, 1,317 drawn at once.
import { THREE, V, sin, cos, abs, min, max, lerp, clamp, smooth, rng, PI, TAU, hypot } from '../kit.js';
import { actor } from '../actor.js';
import { LIT, slices } from './more-afternoons-beach.js';

// legs, leg thickness, body length / width / depth, neck, head size, muzzle length / width, ears (0 hang, 1 stand), ear length, tail length, thickness, curl, size, hair length, curl of hair
const B = (o) => ({ L: 1, T: 1, bl: 1, bw: 1, bh: 1, nl: 1, hs: 1, ml: 1, mw: 1, ear: 0, el: 1, tl: 1, tt: 1, tc: 0, s: 1, fl: .4, cu: 0, ...o });
export const KIND = {
  retriever: B({ L: .97, T: 1.05, bw: 1.06, bh: 1.05, hs: 1.03, ml: .97, mw: 1.06, fl: 1, s: 1 }),
  labrador: B({ T: 1.14, bw: 1.14, bh: 1.08, hs: 1.05, mw: 1.12, tt: 1.3, fl: .32, s: 1 }),
  whippet: B({ L: 1.13, T: .74, bl: 1.0, bw: .74, bh: .84, nl: 1.12, hs: .80, ml: 1.12, mw: .74, el: .62, tl: 1.1, tt: .55, fl: .13, s: .84 }),
  greyhound: B({ L: 1.16, T: .78, bl: 1.02, bw: .78, bh: .90, nl: 1.18, hs: .80, ml: 1.18, mw: .74, el: .60, tl: 1.15, tt: .55, fl: .13, s: 1.12 }),
  dachshund: B({ L: .42, T: 1.12, bl: 1.18, bw: 1.02, bh: .90, nl: .95, hs: .98, ml: 1.12, mw: .82, el: 1.12, tl: .9, tt: .8, fl: .16, s: .52 }),
  boxer: B({ L: 1.04, T: 1.04, bl: .92, bw: 1.10, bh: 1.10, nl: .98, hs: 1.02, ml: .60, mw: 1.30, el: .72, tl: .42, tt: .8, fl: .13, s: 1.02 }),
  cavapoo: B({ L: .80, T: 1.22, bl: .86, bw: 1.06, bh: 1.0, nl: .85, hs: 1.24, ml: .66, mw: 1.12, el: 1.12, tl: .8, tt: 1.6, tc: .5, fl: 1.05, cu: 1, s: .54 }),
  collie: B({ L: .94, T: .92, bl: 1.02, bw: .96, bh: 1.0, nl: 1.0, hs: .92, ml: 1.08, mw: .84, ear: .62, el: .74, tl: 1.12, tt: 1.7, fl: 1.25, s: .92 }),
  beagle: B({ L: .78, T: 1.10, bl: .96, bw: 1.08, bh: 1.02, nl: .92, hs: 1.10, ml: .90, mw: 1.05, el: 1.14, tl: .84, tt: .9, tc: 1, fl: .20, s: .66 }),
  terrier: B({ L: .78, T: .98, bl: .90, bw: 1.0, bh: .98, nl: .92, hs: 1.10, ml: .84, mw: .95, ear: .30, el: .62, tl: .55, tt: .8, tc: .9, fl: .50, cu: .4, s: .52 }),
  shepherd: B({ L: 1.0, T: 1.0, bl: 1.08, bw: 1.0, bh: 1.05, nl: 1.05, hs: 1.0, ml: 1.10, mw: .95, ear: 1, el: 1.0, tl: 1.1, tt: 1.6, fl: .72, s: 1.10 }),
  corgi: B({ L: .46, T: 1.16, bl: 1.12, bw: 1.10, bh: 1.0, nl: .92, hs: 1.12, ml: .90, mw: .90, ear: 1, el: 1.05, tl: .25, tt: 1.2, fl: .55, s: .58 }),
  rottweiler: B({ L: .97, T: 1.22, bl: .98, bw: 1.24, bh: 1.15, nl: .95, hs: 1.14, ml: .84, mw: 1.25, el: .74, tl: .9, tt: 1.0, fl: .24, s: 1.08 }),
  spaniel: B({ L: .82, T: 1.08, bl: .96, bw: 1.02, bh: 1.02, nl: .95, hs: 1.06, ml: .92, mw: 1.05, el: 1.36, tl: .5, tt: 1.3, fl: .95, s: .72 }),
  sheepdog: B({ L: .90, T: 1.25, bl: .95, bw: 1.18, bh: 1.10, nl: .92, hs: 1.18, ml: .84, mw: 1.15, el: 1.0, tl: .7, tt: 1.9, fl: 1.55, cu: .35, s: .98 }),
};
const KN = Object.keys(KIND), NB = KN.length;
const CLIPS = [['walk_old', 14], ['walk', 14], ['trot', 12], ['gallop', 12], ['idle_old', 6], ['sit', 4], ['lie', 2]], ROWS = CLIPS.reduce((s, c) => s + c[1], 0), W0 = {}; { let r = 0; for (const [n, k] of CLIPS) { W0[n] = [r, k]; r += k; } }
export const loadDogs = async (L, co) => { const [dog, low] = await Promise.all([L.glb('creatures/dog.glb'), L.bin('more-afternoons/dog_low.bin')]); let own; dog.scene.traverse((o) => { if (o.isMesh && o.material.map) own ||= o.material.map; }); const a = { dog, coat: own, low }, nap = slices(); a.pre = Object.create(Dogs.prototype); await a.pre.prep(a, nap); a.pre.G = await a.pre.growing(co ? 30000 : 84000, 8, 3, nap); return a; };

// ---- shape: reading the model into plain numbers
const DOGV = `
precision highp int;
attribute vec4 ji,jw,part;
uniform sampler2D bT;uniform float dyn;
#ifdef HERO
uniform vec4 iA,iB,iC,iD,iE;
#else
attribute vec4 iA,iB,iC,iD,iE;
#endif
vec4 bt(int j,float r){return texelFetch(bT,ivec2(j,int(r+.5)),0);}
void bone(float jf,float w,inout vec4 a,inout vec4 b,inout vec4 c){if(w<=.001)return;int j=int(jf+.5)*3;
#ifdef HERO
a+=bt(j,iB.x)*w;b+=bt(j+1,iB.x)*w;c+=bt(j+2,iB.x)*w;
#elif defined(FAR)
a+=bt(j,iB.x)*w;b+=bt(j+1,iB.x)*w;c+=bt(j+2,iB.x)*w;
#else
float k=iB.z,l=1.-k;a+=(bt(j,iB.x)*l+bt(j,iB.y)*k)*w;b+=(bt(j+1,iB.x)*l+bt(j+1,iB.y)*k)*w;c+=(bt(j+2,iB.x)*l+bt(j+2,iB.y)*k)*w;
#endif
}
vec4 ma,mb,mc;
void skin(){ma=mb=mc=vec4(0.);bone(ji.x,jw.x,ma,mb,mc);bone(ji.y,jw.y,ma,mb,mc);
#ifndef FAR
bone(ji.z,jw.z,ma,mb,mc);bone(ji.w,jw.w,ma,mb,mc);
#else
float q=1./max(jw.x+jw.y,.01);ma*=q;mb*=q;mc*=q;
#endif
}
// the muzzle and ears are pulled about before the bones move them
vec3 shape(vec3 p){
#ifndef HERO
p.x+=part.z*max(-.40-p.z,0.)*sin(T*(7.+fract(iC.w*97.)*5.)+iC.w*600.)*(.35+fract(iC.w*41.)*.6);
#endif
// a narrower skull, a longer muzzle, eyes nearer together and a brow over them
{float z0=p.z,mz=smoothstep(.44,.56,z0),sx=p.x<0.?-1.:1.;vec3 e=vec3(abs(p.x)-.0365,p.y-.695,(z0-.480)*.6);float ge=exp(-dot(e,e)/.00036);vec3 b=vec3(abs(p.x)-.034,p.y-.716,(z0-.476)*.6);float gb=exp(-dot(b,b)/.00020);
p.x=mix(p.x,p.x*mix(.90,.83,mz)-sx*.0065*ge,part.x)-sx*.007*part.y;p.z+=(max(z0-.475,0.)*.17+gb*.0055)*part.x;p.y-=gb*.0015*part.x;}
float m=smoothstep(.435,.50,p.z)*part.x;p.z=mix(p.z,.445+(p.z-.445)*iC.x,m);p.x*=mix(1.,iC.y,m);p.y=mix(p.y,.605+(p.y-.605)*mix(1.,iC.y,.6),m*.7);return p;}
vec3 put(vec3 p){vec4 q=vec4(p,1.);vec3 r=vec3(dot(ma,q),dot(mb,q),dot(mc,q))*iB.w;float s=sin(iA.w),c=cos(iA.w);return vec3(c*r.x+s*r.z,r.y,-s*r.x+c*r.z)+iA.xyz;}
vec3 turn(vec3 n){vec3 r=vec3(dot(ma.xyz,n),dot(mb.xyz,n),dot(mc.xyz,n));float s=sin(iA.w),c=cos(iA.w);return normalize(vec3(c*r.x+s*r.z,r.y,-s*r.x+c*r.z)+1e-5);}
`;
// ---- colour: what kind of coat, and how white the face has gone
const COAT = `
vec3 coat(vec3 p,vec4 pt,vec3 tx,vec4 D,vec4 E,float seed){
 float n=textureLod(nz,p.zy*.55+seed*.37+p.x*.3,0.).r,n2=textureLod(nz,p.zy*2.2+seed*.71+p.x,0.).g;float lum=dot(tx,vec3(.35,.5,.15));vec3 c1=D.rgb,c2=E.rgb,c;float P=D.w;float j=(n2-.5)*.05+(n-.5)*.05;
 float ax=abs(p.x);float dn=distance(p,vec3(0.,.615,.585));
 if(P<-.5){c=mix(vec3(lum),tx,.97)*1.04;}else{
 float g=.62+.95*lum;c=c1;float m=0.;
 float under=smoothstep(.36,.27,p.y+j)*(1.-pt.x);float sock=pt.w*smoothstep(.17,.13,p.y+j*2.);float bib=smoothstep(.115,.075,ax+j)*smoothstep(.13,.22,p.z)*smoothstep(.56,.50,p.y)*(1.-pt.x);float blaze=pt.x*smoothstep(.026,.014,ax+j*.5);float muz=pt.x*smoothstep(.15,.11,dn+j);float tip=pt.z*smoothstep(-.52,-.56,p.z);
 if(P<1.5){m=max(under*.55,muz*.3);}
 else if(P<2.5){m=max(max(max(sock,bib),max(blaze,muz)),max(tip,(1.-pt.x)*smoothstep(.06,.035,abs(p.z-.245+(p.y-.5)*.35+j))));}
 else if(P<3.5){m=max(pt.w*smoothstep(.24,.18,p.y+j),max(pt.x*smoothstep(.17,.14,dn+j)*smoothstep(.022,.040,ax+j*.4),max(pt.x*smoothstep(.020,.012,distance(vec2(ax,p.y),vec2(.030,.722))+j*.2)*step(.40,p.z),(1.-pt.x)*smoothstep(.05,.03,distance(vec3(ax,p.yz),vec3(.055,.40,.30))+j))));}
 else if(P<4.5){vec3 tan_=vec3(.36,.155,.045);float hd=max(pt.x,pt.y);c=mix(c1,tan_,max(hd,(1.-hd)*smoothstep(.44,.36,p.y+j)*.9+.0));m=max(max(under,pt.w*smoothstep(.33,.26,p.y+j)),max(max(blaze,muz),max(tip,bib)));}
 else if(P<5.5){m=1.-smoothstep(.40,.50,p.y+j-pt.x*.10+.12*abs(p.z+.05)-(1.-pt.x)*0.)*(1.-pt.w*.8);m=max(m,pt.x*(1.-smoothstep(.06,.10,dn+j)*0.)*smoothstep(.10,.16,dn)*.8);}
 else if(P<6.5){float s=sin(p.z*95.+p.y*38.+n*13.);m=smoothstep(.1,.7,s)*.75;}
 else if(P<7.5){m=smoothstep(.46,.56,n*.6+n2*.4);}
 else {m=smoothstep(.42,.38,n*.75+n2*.25)*(1.-pt.x)+bib+sock+blaze;m=clamp(m,0.,1.);}
 c=mix(c,c2,clamp(m,0.,1.))*g;
 // nose, lips, eyes and mouth keep the model's own
 float dk=1.-smoothstep(.012,.05,lum);c=mix(c,tx,dk);float mouth=smoothstep(.0,.06,tx.b-tx.g*.92)*step(.05,lum)*step(tx.g*1.25,tx.r);c=mix(c,tx,mouth);if(lum>.80)c=tx;}
 // age: white creeping back from the nose, round the eyes, over the brows and under the chin
 float w=max(smoothstep(.140,.045,dn+j*2.2)*.95,max(smoothstep(.595,.565,p.y+j)*smoothstep(.40,.46,p.z)*.75,smoothstep(.017,.006,distance(vec2(ax*1.0,p.y*1.5),vec2(.030,1.083))+j*.25)*step(.43,p.z)*.5))*pt.x;w=max(w,(1.-pt.x)*smoothstep(.10,.05,ax+j)*smoothstep(.20,.30,p.z)*smoothstep(.55,.42,p.y)*.30);
 float keep=smoothstep(.015,.06,lum);float mou=max(smoothstep(.0,.05,tx.b-tx.g*.90)*step(tx.g*1.2,tx.r),step(.72,lum));c=mix(c,vec3(.58,.51,.43)*(.62+.75*lum),w*E.w*keep*(1.-mou));return c;}`;
// ---- light on hair: soft sky from every side, and the sun coming through the ends of it
const HAIR = `
vec3 hair(vec3 alb,vec3 t,vec3 n,vec3 v,float k,float y){ // v from the eye; k along the strand
 float ph=max(dot(v,SD),0.);float nv=abs(dot(n,v));float up=dot(n,SD);
 float open=.30+.70*smoothstep(-.9,.5,n.y);vec3 a=amb(normalize(n+vec3(0.,.15,0.)))*alb*(.34+.80*k)*open*1.75;
 float tl=dot(t,SD),sn=sqrt(max(1.-tl*tl,0.));vec3 h=normalize(SD-v);float th=dot(t,h);float sp=pow(sqrt(max(1.-th*th,0.)),40.);
 float lit=smoothstep(-.02,.55,up);
 vec3 s=SC*(alb*sn*lit*.62+vec3(.55,.5,.45)*sp*lit*.12);
 float rim=pow(1.-min(nv,1.),2.4)*smoothstep(-.75,.05,up+.25*n.y);vec3 thru=pow(alb,vec3(.50))*(.25+.75*k);
 s+=SC*thru*(rim*(.35+2.1*ph*ph*ph)+.20*pow(ph,6.)*k*k*smoothstep(-.8,.2,up))*sunK;
 return a+s;}`;

export class Dogs {
  constructor(w, a, beach) { Object.assign(this, a.pre); this.w = w; this.bc = beach; this.U = { ...beach.U, coatT: { value: a.coat }, bT: { value: this.tex } }; this.r = rng(77); }
  async prep(a, nap) {
    const glb = a.dog; glb.scene.updateMatrixWorld(true); let sm; glb.scene.traverse((o) => { if (o.isSkinnedMesh) sm = o; }); const sk = sm.skeleton, bs = this.bs = sk.bones.map((b) => b.name), n = this.n = bs.length, ix = this.ix = Object.fromEntries(bs.map((b, i) => [b, i]));
    this.par = sk.bones.map((b) => sk.bones.indexOf(b.parent)); this.rl = sk.bones.map((b) => b.position.clone()); const rw = this.rw = sk.bones.map((b) => V().setFromMatrixPosition(b.matrixWorld));
    const g0 = sm.geometry, N = this.N = g0.attributes.position.count, Q = new THREE.Matrix4().copy(sk.bones[0].matrixWorld).multiply(sk.boneInverses[0]).multiply(sm.bindMatrix), nm = new THREE.Matrix3().getNormalMatrix(Q), P = this.P = new Float32Array(N * 3), Nn = this.Nn = new Float32Array(N * 3), J = this.J = new Uint8Array(N * 4), Wt = this.Wt = new Uint8Array(N * 4), Pt = this.Pt = new Uint8Array(N * 4), uv = this.uv = new Float32Array(N * 2), v = V(), A = g0.attributes; const cat = bs.map((b) => /head|jaw|lid|tongue/.test(b) ? 0 : /ear/.test(b) ? 1 : /tail/.test(b) ? 2 : /humerus|forearm|hand|paw|thigh|shin|foot/.test(b) ? 3 : 4);
    for (let i = 0; i < N; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(Q).toArray(P, i * 3); v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize().toArray(Nn, i * 3); uv[i * 2] = A.uv.getX(i); uv[i * 2 + 1] = A.uv.getY(i); const q = [0, 0, 0, 0, 0], L = [0, 1, 2, 3].map((k) => [A.skinIndex.getComponent(i, k), A.skinWeight.getComponent(i, k)]).sort((x, y) => y[1] - x[1]); const s = L.reduce((x, y) => x + y[1], 0) || 1; L.forEach(([j, x], k) => { J[i * 4 + k] = j; Wt[i * 4 + k] = Math.round(x / s * 255); q[cat[j]] += x / s; }); for (let k = 0; k < 4; k++) Pt[i * 4 + k] = q[k] * 255; }
    this.idx = g0.index.array; const lo = new Uint16Array(a.low), H = [lo[0], lo[1], lo[2], lo[3]]; let o = 4; this.lod = H.map((c) => { const q = lo.slice(o, o + c); o += c; return q; });
    a.coat.wrapS = a.coat.wrapT = THREE.RepeatWrapping; this.coat = a.coat; { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(a.coat.image, 0, 0, 512, 512); this.px = x.getImageData(0, 0, 512, 512).data; }
    this.feet = []; for (let i = 0; i < N; i += 1) if (P[i * 3 + 1] < .012 || (i % 60 === 0 && P[i * 3 + 1] < .42)) if (i % 3 === 0) this.feet.push(i);
    await nap(); this.mix(glb); await this.bake(glb, nap);
  }
  // reshaping: how far each bone sits from its parent, how thick what hangs on it is, and any extra bend
  mix() { this.K = {}; for (const k of KN) { const b = KIND[k], n = this.n, p = new Float32Array(n * 3).fill(1), s = new Float32Array(n * 3).fill(1), q = Array(n).fill(null), S3 = (a, i, x, y, z) => { a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z; }, eu = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)); this.bs.forEach((m, i) => { const left = /L\d?$/.test(m) ? 1 : -1; if (/^(hips|spine1|spine2|chest)$/.test(m)) { S3(s, i, b.bw, b.bh, b.bl); S3(p, i, 1, 1, m === 'hips' ? 1 : b.bl); if (m === 'hips') S3(p, i, 1, b.L, b.bl); } else if (/^neck/.test(m)) { const w = lerp(b.bw, b.hs, m === 'neck1' ? .35 : .7); S3(s, i, w, w, b.nl); S3(p, i, 1, m === 'neck1' ? b.bh : b.nl, m === 'neck1' ? b.bl : b.nl); } else if (m === 'head') { S3(s, i, b.hs, b.hs, b.hs); S3(p, i, 1, b.nl, b.nl); } else if (/jaw|tongue|lid/.test(m)) { S3(s, i, b.hs, b.hs, b.hs); S3(p, i, b.hs * (m === 'tongue' ? 1 : 1), b.hs, b.hs * (m === 'tongue' ? b.ml : 1)); } else if (/^ear/.test(m)) { const e = b.el * b.hs; S3(s, i, lerp(b.hs, e, .4), e, e * lerp(1, .8, b.ear)); S3(p, i, /1$/.test(m) ? b.hs : e, /1$/.test(m) ? b.hs : e, /1$/.test(m) ? b.hs : e); if (b.ear) q[i] = /1$/.test(m) ? eu(-.35 * b.ear, 0, left * 2.35 * b.ear) : eu(0, 0, left * .25 * b.ear); } else if (/^tail/.test(m)) { S3(s, i, b.tt, b.tt, b.tl); S3(p, i, 1, /1$/.test(m) ? b.bh : b.tl, /1$/.test(m) ? b.bl : b.tl); if (b.tc) q[i] = eu((/1$/.test(m) ? 1.0 : .28) * b.tc, 0, 0); } else { const up = /scapula|thigh/.test(m); S3(s, i, up ? lerp(b.T, b.bw, .6) : b.T, up ? lerp(1, b.L, .55) * b.bh : /paw/.test(m) ? lerp(1, b.T, .7) : b.L, up ? lerp(b.T, b.bl, .5) : b.T); S3(p, i, up ? b.bw : b.T, /scapula/.test(m) ? b.bh : /thigh/.test(m) ? 1 : /humerus/.test(m) ? lerp(b.L, 1, .25) : b.L, up ? b.bl : lerp(1, b.L, .75)); } }); this.K[k] = { p, s, q }; } }
  // local poses in, skin matrices out (three rows a bone). Feet always end up on the ground
  pose(pos, rot, k, out, o, air) { const n = this.n, K = this.K[k], { par, rl, rw } = this, W = this.Wm ||= Array.from({ length: n }, () => new Float32Array(12)), b = KIND[k], L = b.L; let q = this.tq ||= new THREE.Quaternion(), m = this.tm ||= new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const r = rl[i], P = pos[i], px = r.x * K.p[i * 3] + (P.x - r.x) * L, py = r.y * K.p[i * 3 + 1] + (P.y - r.y) * L, pz = r.z * K.p[i * 3 + 2] + (P.z - r.z) * L; q.copy(rot[i]); if (K.q[i]) q.multiply(K.q[i]); const e = m.makeRotationFromQuaternion(q).elements, w = W[i]; if (par[i] < 0) { w[0] = e[0]; w[1] = e[4]; w[2] = e[8]; w[3] = px; w[4] = e[1]; w[5] = e[5]; w[6] = e[9]; w[7] = py; w[8] = e[2]; w[9] = e[6]; w[10] = e[10]; w[11] = pz; } else { const a = W[par[i]]; for (let r = 0; r < 3; r++) { const x = a[r * 4], y = a[r * 4 + 1], z = a[r * 4 + 2]; w[r * 4] = x * e[0] + y * e[1] + z * e[2]; w[r * 4 + 1] = x * e[4] + y * e[5] + z * e[6]; w[r * 4 + 2] = x * e[8] + y * e[9] + z * e[10]; w[r * 4 + 3] = x * px + y * py + z * pz + a[r * 4 + 3]; } }
      const sx = K.s[i * 3], sy = K.s[i * 3 + 1], sz = K.s[i * 3 + 2], c = rw[i], O = o + i * 12; for (let r = 0; r < 3; r++) { const x = w[r * 4] * sx, y = w[r * 4 + 1] * sy, z = w[r * 4 + 2] * sz; out[O + r * 4] = x; out[O + r * 4 + 1] = y; out[O + r * 4 + 2] = z; out[O + r * 4 + 3] = w[r * 4 + 3] - x * c.x - y * c.y - z * c.z; } }
    let lo = 9; const { P, J, Wt } = this; for (const i of this.feet) { let y = 0; for (let k = 0; k < 4; k++) { const w = Wt[i * 4 + k]; if (!w) continue; const O = o + J[i * 4 + k] * 12 + 4; y += (out[O] * P[i * 3] + out[O + 1] * P[i * 3 + 1] + out[O + 2] * P[i * 3 + 2] + out[O + 3]) * w; } lo = min(lo, y / 255); } if (!air) for (let i = 0; i < n; i++) out[o + i * 12 + 7] -= lo; return lo; }
  async bake(glb, nap) { const n = this.n, TW = this.TW = n * 3, a = actor(glb), mx = a.mx, bo = []; a.g.traverse((q) => { if (q.isBone) bo[this.ix[q.name]] = q; }); const D = new Float32Array(TW * ROWS * NB * 4), rows = [];
    for (const [c, k] of CLIPS) { const clip = glb.animations.find((q) => q.name === c); mx.stopAllAction(); const ac = mx.clipAction(clip); ac.reset(); ac.play(); ac.setEffectiveWeight(1); for (let i = 0; i < k; i++) { mx.setTime(clip.duration * i / k); rows.push({ c, i, p: bo.map((b) => b.position.clone()), q: bo.map((b) => b.quaternion.clone()) }); await nap(); } }
    for (let bi = 0; bi < NB; bi++) { const k = KN[bi]; for (let i = 0; i < rows.length; i++) { const R = rows[i]; R.lo = this.pose(R.p, R.q, k, D, (bi * ROWS + i) * TW * 4, R.c === 'gallop'); await nap(); } const g = rows.filter((R) => R.c === 'gallop'), lo = min(...g.map((R) => R.lo)); rows.forEach((R, i) => { if (R.c === 'gallop') for (let j = 0; j < n; j++) D[(bi * ROWS + i) * TW * 4 + j * 12 + 7] -= lo; }); }
    this.tex = new THREE.DataTexture(D, TW, ROWS * NB, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.needsUpdate = true; this.dur = Object.fromEntries(CLIPS.map(([c]) => [c, glb.animations.find((q) => q.name === c).duration])); this.glb = glb; }
  geo(index, inst = true) { const g = inst ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(), A = (n, a, k, nn) => g.setAttribute(n, new THREE.BufferAttribute(a, k, nn)); A('position', this.P, 3); A('normal', this.Nn, 3); A('uv', this.uv, 2); A('ji', this.J, 4); A('jw', this.Wt, 4, true); A('part', this.Pt, 4, true); g.setIndex(new THREE.BufferAttribute(index, 1)); return g; }
  mat(vs, fs, o = {}) { return new THREE.ShaderMaterial({ uniforms: { ...this.U, ...(o.u || {}) }, vertexShader: vs, fragmentShader: fs, side: o.side ?? THREE.FrontSide, defines: o.def || {}, blending: THREE.NoBlending }); }
  // ---- hair: rooted all over by area, combed the way a dog's coat lies
  grow(...q) { const g = this.strands(...q); let r; do r = g.next(); while (!r.done); return r.value; }
  async growing(count, share, seed, nap) { const g = this.strands(count, share, seed); let r; while (!(r = g.next()).done) await nap(); return r.value; }
  *strands(count, headShare, seed = 3) { const r = rng(seed), { P, Nn, J, Wt, Pt, uv, idx, px } = this, T = idx.length / 3, cum = new Float32Array(T), v = V(), a = V(), b = V(), c = V(); let S = 0; for (let t = 0; t < T; t++) { const i = idx[t * 3], j = idx[t * 3 + 1], k = idx[t * 3 + 2]; a.fromArray(P, i * 3); b.fromArray(P, j * 3); c.fromArray(P, k * 3); const ar = v.copy(b).sub(a).cross(c.sub(a)).length(); const hd = Pt[i * 4] / 255, f = lerp(1, headShare, hd) * lerp(1, 1.5, Pt[i * 4 + 1] / 255) * lerp(1, 2.2, Pt[i * 4 + 2] / 255); S += ar * f; cum[t] = S; }
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), dir = new Float32Array(count * 4), col = new Float32Array(count * 4), ji = new Uint8Array(count * 4), jw = new Uint8Array(count * 4), pt = new Uint8Array(count * 4), n = V(), d = V(), w = V(); let m = 0, tr = 0; const nose = V(0, .615, .60);
    while (m < count && tr++ < count * 3) { if (!(tr & 511)) yield; const q = r() * S; let lo = 0, hi = T - 1; while (lo < hi) { const z = (lo + hi) >> 1; cum[z] < q ? lo = z + 1 : hi = z; } let u = r(), x = r(); if (u + x > 1) { u = 1 - u; x = 1 - x; } const I = [idx[lo * 3], idx[lo * 3 + 1], idx[lo * 3 + 2]], B3 = [1 - u - x, u, x]; const U = B3[0] * uv[I[0] * 2] + u * uv[I[1] * 2] + x * uv[I[2] * 2], Y = B3[0] * uv[I[0] * 2 + 1] + u * uv[I[1] * 2 + 1] + x * uv[I[2] * 2 + 1], fu = U - Math.floor(U), fv = Y - Math.floor(Y), X = (min(511, fv * 512 | 0) * 512 + min(511, fu * 512 | 0)) * 4, at = (q) => B3[0] * P[I[0] * 3 + q] + u * P[I[1] * 3 + q] + x * P[I[2] * 3 + q], lip = furry(abs(at(0)), at(1), at(2)) > .6 && px[X] < 110, R = lip ? .78 : px[X] / 255, G = lip ? .70 : px[X + 1] / 255, Bl = lip ? .59 : px[X + 2] / 255, lum = R * .35 + G * .5 + Bl * .15;
      if (lum < .30 || lum > .90 && R > .97 || (Bl > G * .94 && R > G * 1.15) || at(1) > .650 && hypot(fu - .354, fv - .9435) < .027) continue; const ev = hypot(abs(B3[0] * P[I[0] * 3] + u * P[I[1] * 3] + x * P[I[2] * 3]) - .0365, B3[0] * P[I[0] * 3 + 1] + u * P[I[1] * 3 + 1] + x * P[I[2] * 3 + 1] - .695, (B3[0] * P[I[0] * 3 + 2] + u * P[I[1] * 3 + 2] + x * P[I[2] * 3 + 2] - .480) * .7); if (Pt[I[0] * 4] > 200 && ev < .0135) continue; const k = B3[0] >= u && B3[0] >= x ? 0 : u >= x ? 1 : 2, i = I[k];
      v.set(0, 0, 0); n.set(0, 0, 0); for (let e = 0; e < 3; e++) { v.addScaledVector(a.fromArray(P, I[e] * 3), B3[e]); n.addScaledVector(a.fromArray(Nn, I[e] * 3), B3[e]); } n.normalize(); const h = Pt[i * 4] / 255, ea = Pt[i * 4 + 1] / 255, ta = Pt[i * 4 + 2] / 255, le = Pt[i * 4 + 3] / 255, bo = max(0, 1 - h - ea - ta - le); if (v.y < .022 && n.y < -.3) continue;
      d.set(0, -.42 - .5 * smooth(.15, .32, v.z), -1).multiplyScalar(bo); d.addScaledVector(w.set(0, -1, -.22), le); d.addScaledVector(w.set(0, -1, .05), ea); d.addScaledVector(w.set(0, -.55, -1).normalize(), ta); w.copy(v).sub(nose).normalize(); w.y -= .10; d.addScaledVector(w, h * 1.1); d.addScaledVector(n, -d.dot(n)); d.x += (r() - .5) * .28; d.y += (r() - .5) * .28; d.z += (r() - .5) * .28; d.normalize();
      const dn = v.distanceTo(nose), body = lerp(.030, .056, smooth(.1, -.55, n.y)) + .022 * smooth(.16, .30, v.z) * smooth(.1, .8, n.z), leg = lerp(.012, .060, smooth(-.05, -.75, n.z)) * smooth(.05, .24, v.y) + .008, head = lerp(.0085, .024, smooth(.07, .25, dn)) * lerp(1, 1.5, smooth(.05, .10, abs(v.x))), tail = lerp(.042, .105, smooth(.5, -.6, n.y)); let L = body * bo + leg * le + head * h + (.026 + .020 * smooth(.62, .52, v.y)) * ea + tail * ta; L *= (.7 + .55 * r()) * lerp(1, .38 + .62 * smooth(.012, .030, ev), h);
      const lift = lerp(.30, .22, h) + (r() - .5) * .22; d.multiplyScalar(cos(lift)).addScaledVector(n, sin(lift)).normalize(); v.addScaledVector(n, -.0012 * (1 - h)); v.toArray(pos, m * 3); n.toArray(nor, m * 3); dir.set([d.x, d.y, d.z, L], m * 4); col.set([R * R * (.6 + .4 * R), G * G * (.6 + .4 * G), Bl * Bl * (.6 + .4 * Bl), r()], m * 4); for (let e = 0; e < 4; e++) { ji[m * 4 + e] = J[i * 4 + e]; jw[m * 4 + e] = Wt[i * 4 + e]; pt[m * 4 + e] = Pt[i * 4 + e]; } m++; }
    return { m, pos, nor, dir, col, ji, jw, pt }; }
  strandVS() { return LIT + DOGV + COAT + HAIR + `attribute vec3 root;attribute vec4 dir,col;varying vec3 vC;uniform float wide,fl_,frost;uniform vec2 res;
void main(){skin();vec3 s0=shape(root);float seed=col.w;float k=position.y;float LL=dir.w*iB.w*iC.z;
#ifndef HERO
LL*=1.25;
#endif
vec3 p=put(s0),n=turn(normal),d=turn(dir.xyz);vec3 v=p-cameraPosition;float dist=length(v);v/=dist;
vec3 g=vec3(0.,-1.,0.)*.42*smoothstep(.012,.06,LL);float gu=sin(T*3.1+root.z*9.+seed*3.)*.5+sin(T*1.7+root.y*7.)*.5;g.xz+=wind*(.55+.80*gu)*smoothstep(.01,.05,LL);g-=n*min(dot(g,n),0.)*.8;
vec3 q=p+LL*(d*k+g*k*k*.8);vec3 t=normalize(d+g*k*1.6);float cu=step(.9,iC.w);if(cu>.01){float f=seed*40.+k*9.;vec3 c1=normalize(cross(t,n)+1e-4);q+=(c1*sin(f)+n*cos(f))*LL*.20*cu*k;}
vec3 sd=normalize(cross(t,v)+1e-5);float w=(.00042+.0145*dir.w*(1.-.45*smoothstep(.03,.09,dir.w)))*wide*iB.w*(.7+.6*fract(seed*7.3));float px=dist*2.2/(projectionMatrix[1][1]*res.y);w=max(w,px*.42);q+=sd*position.x*w*(1.-pow(k,1.7)*.92);
vec3 al=coat(root,part,col.rgb,iD,iE,iC.w)*(.72+.56*fract(seed*13.7))*mix(.52,1.12,k);al=mix(al,vec3(.62,.68,.74),frost*.30*k*k*smoothstep(.0,.8,n.y));vC=hair(al,t,normalize(n+d*.35),v,k,p.y);
gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);vC=air(vC,p);}`; }
  strandGeo(G, count, segs) { const g = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let i = 0; i < segs; i++) { const k = i / segs; p.push(-1, k, 0, 1, k, 0); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } p.push(0, 1, 0); const L = segs * 2; ix.push(L - 2, L - 1, L); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const A = (n, a, k, nn) => g.setAttribute(n, new THREE.InstancedBufferAttribute(a, k, nn)); A('root', G.pos, 3); A('normal', G.nor, 3); A('dir', G.dir, 4); A('col', G.col, 4); A('ji', G.ji, 4); A('jw', G.jw, 4, true); A('part', G.pt, 4, true); g.instanceCount = min(count, G.m); return g; }
  // ---- one dog, close to: real bones, moving live
  hero(kind, o = {}) { const co = this.w.game.coarse, n = this.n, D = new Float32Array(this.TW * 4), tex = new THREE.DataTexture(D, this.TW, 1, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; const u = { bT: { value: tex }, iA: { value: new THREE.Vector4() }, iB: { value: new THREE.Vector4(0, 0, 0, KIND[kind].s * (o.s || 1)) }, iC: { value: new THREE.Vector4(KIND[kind].ml, KIND[kind].mw, KIND[kind].fl * (o.fl || 1), KIND[kind].cu) }, iD: { value: new THREE.Vector4(...(o.c1 || [0, 0, 0]), o.pat ?? -1) }, iE: { value: new THREE.Vector4(...(o.c2 || [0, 0, 0]), o.grey ?? .55) }, wide: { value: 1 }, blink: { value: 0 }, look: { value: new THREE.Vector2() } };
    const A = actor(this.glb, { map: { walk_old: .38, walk: .72, trot: 1.95, gallop: 4.45 }, idle: o.idle || 'idle_old' }), bo = []; A.g.traverse((q) => { if (q.isBone) bo[this.ix[q.name]] = q; });
    const gB = this.geo(this.idx, false), body = new THREE.Mesh(gB, this.mat(...this.bodyVF(), { u, def: { HERO: 1 } })); body.frustumCulled = false; body.layers.enable(1); body.renderOrder = 1; const sc = this.w.scene; sc.add(body); this.G ||= this.grow(co ? 30000 : 84000, 8); const cnt = Math.round(this.G.m * (o.share ?? 1)); const F = (c, wide) => { const m = new THREE.Mesh(this.strandGeo(this.G, c, 2), this.mat(this.strandVS(), 'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}', { u: { ...u, wide: { value: wide } }, def: { HERO: 1 }, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 2; sc.add(m); return m; }; const fur = F(cnt, o.wide || (co ? 1.5 : 1)), fur2 = F(Math.round(cnt * .22), 2.3); fur2.layers.set(1);
    const sh = new THREE.Mesh(this.geo(this.lod[1], false), this.mat(...this.shadowVF(), { u, def: { HERO: 1 }, side: THREE.DoubleSide })); sh.frustumCulled = false; sh.layers.set(2); sc.add(sh); const H = { A, bo, u, D, tex, kind, body, fur, fur2, sh, p: V(), yaw: 0, show: (v) => { for (const m of [body, fur, fur2, sh]) m.visible = v; }, B: Object.fromEntries(this.bs.map((b, i) => [b, bo[i]])), lift: 0, update: () => { this.pose(H.P ||= bo.map((b) => b.position), H.Q ||= bo.map((b) => b.quaternion), kind, D, 0, false); tex.needsUpdate = true; u.iA.value.set(H.p.x, H.p.y, H.p.z, H.yaw); },
      // where a bone is in the world, after reshaping
      at: (name, off, out) => { const i = this.ix[name] * 12, c = this.rw[this.ix[name]], x = c.x + off.x, y = c.y + off.y, z = c.z + off.z, s = u.iB.value.w, X = (D[i] * x + D[i + 1] * y + D[i + 2] * z + D[i + 3]) * s, Y = (D[i + 4] * x + D[i + 5] * y + D[i + 6] * z + D[i + 7]) * s, Z = (D[i + 8] * x + D[i + 9] * y + D[i + 10] * z + D[i + 11]) * s, a = sin(H.yaw), b = cos(H.yaw); return out.set(b * X + a * Z + H.p.x, Y + H.p.y, -a * X + b * Z + H.p.z); } }; return H; }
  bodyVF() { return [LIT + DOGV + `varying vec3 vR,vN,vW;varying vec4 vPt;varying vec2 vU;varying vec4 vD,vE;varying vec2 vS;varying vec3 vNR;void main(){skin();vR=position;vNR=normal;vec3 p=shape(position);vW=put(p);vN=turn(normal);vPt=part;vU=uv;vD=iD;vE=iE;vS=vec2(iC.z,iC.w);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    LIT + COAT + HAIR + `varying vec3 vR,vN,vW,vNR;varying vec4 vPt;varying vec2 vU;varying vec4 vD,vE;varying vec2 vS;uniform sampler2D coatT;uniform float lit_,frost;
// the model's nose runs right down to the lips; a dog's stops short, with fur between
float furry(vec3 p){float ax=abs(p.x);return smoothstep(.540,.548,p.z)*smoothstep(.617,.621,p.y)*max(smoothstep(.0215,.0245,ax)*smoothstep(.672,.664,p.y),smoothstep(.0015,-.0015,p.y-.637-ax*.38)*smoothstep(.0008,.0030,ax));}
void main(){vec3 tx=texture2D(coatT,vU).rgb;tx=mix(tx,vec3(.50,.40,.28),furry(vR)*smoothstep(.25,.10,tx.g));vec3 n=normalize(vN);vec3 d=vW-cameraPosition;float dist=length(d);vec3 v=d/dist;if(dot(n,v)>0.)n=normalize(n-v*dot(n,v)*1.02);vec3 c=coat(vR,vPt,tx,vD,vE,vS.y);
#ifdef HERO
float hd_=max(vPt.x,0.),und=mix(.55,.92,hd_);
#else
float und=.95;c*=.86+.28*textureLod(nz,vR.zy*vec2(3.,9.)+vR.x,0.).a;
#endif
float lum=dot(tx,vec3(.35,.5,.15));vec3 o=hair(c*und,normalize(vec3(0.,-.4,0.)+n.yzx),n,v,
#ifdef HERO
mix(.45,.66,hd_)
#else
.45
#endif
,vW.y);
vec2 f=fract(vU);vec2 e=(f-vec2(.354,.9435))/.0195;float r=length(e);
if(r<1.32){ // the eye: brown, wet, a little clouded
 float w=fwidth(r)+.01;vec3 ir=mix(vec3(.030,.012,.005),vec3(.095,.040,.014),smoothstep(.45,.9,r))*(.75+.5*textureLod(nz,vec2(atan(e.y,e.x)*.9,r*.3),0.).a);ir=mix(vec3(.004),ir,smoothstep(.50-w,.50+w,r));ir=mix(ir,vec3(.012,.009,.007),smoothstep(.92-w,1.02+w,r));vec3 wh=vec3(.030,.022,.018);vec3 b=mix(ir,wh,smoothstep(1.02,1.18+w,r));b+=vec3(.004,.006,.008)*smoothstep(.75,.1,r)*vE.w;
 vec3 l=amb(n)*.9+SC*.05;o=b*l;vec3 R=reflect(v,n);float F=.04+.96*pow(1.-max(dot(-v,n),0.),5.);vec3 rf=R.y>0.?sky(R,3.5):amb(R)*.5;o+=rf*min(F*1.3,.6)+vec3(.9,.92,1.)*AM[2]*1.3*smoothstep(.930,.952,dot(R,normalize(vec3(-.30,.72,.62))))*2.2;}
else if(lum<.055){ // nose and lips
 float hx=textureLod(nz,vR.xy*22.+vR.z*9.,0.).a;vec3 m=normalize(n+(hx-.5)*.35);vec3 R=reflect(v,m);float F=.05+.95*pow(1.-max(dot(-v,m),0.),4.);o=(tx+.010)*amb(m)*1.1+(R.y>0.?sky(R,5.):amb(R)*.7)*F*.75;}
#ifndef HERO
float ph=max(dot(v,SD),0.);
#endif
gl_FragColor=vec4(air(o,vW),1.);}`]; }
  shadowVF() { return [LIT + DOGV + `varying float h;void main(){skin();vec3 w=put(shape(position));h=w.y;w-=SD*(w.y/SD.y);w.y=0.;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, 'varying float h;void main(){gl_FragColor=vec4(vec3(1.-h*.45),1.);}']; }
}
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, furry = (ax, y, z) => sst(.540, .548, z) * sst(.617, .621, y) * Math.max(sst(.0215, .0245, ax) * sst(.672, .664, y), sst(.0015, -.0015, y - .637 - ax * .38) * sst(.0008, .0030, ax));
export { KN, NB, ROWS, W0, CLIPS };
