// The skin of a petal while it's still a bud, and then as it opens. Every cell is its own closed shape, fitted to its neighbours; each makes its own light.
// When the petal opens the same cells swell, rise into cones and spread, and the light they make is spread with them.
import { THREE, V, TAU, sin, cos, abs, min, max, sqrt, hypot, clamp, lerp, damp, smooth, rng } from '../kit.js';
import { GREEN, NOISE } from './glowing-petunia-see.js';
export function cells(w) {
  const coarse = w.game.coarse, sc = new THREE.Group(), r = rng(9), NX = coarse ? 46 : 62, NZ = coarse ? 34 : 46, C = [], key = (i, j) => j * NX + i, H = sqrt(3) / 2;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const s = .19; C.push([(i + (j & 1) * .5 - NX / 2) + (r() - .5) * 2 * s, (j - NZ * .62) * H + (r() - .5) * 2 * s]); }
  const P = [], A = [], B = [], I = []; let nv = 0;
  for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const c = C[key(i, j)], near = hypot(c[0] * .8, c[1] - 1.) < (coarse ? 9 : 12), na = near ? 26 : 14, nr = near ? 9 : 5, R = []; // its outline: halfway to each neighbour
    const N = []; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { if (!a && !b) continue; const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= NX || z >= NZ) continue; const q = C[key(x, z)], dx = q[0] - c[0], dz = q[1] - c[1], d = hypot(dx, dz); if (d < 2.3) N.push([dx / d, dz / d, d / 2]); }
    for (let k = 0; k < na; k++) { const t = k / na * TAU, x = cos(t), z = sin(t); let m = 1.2, s = 0; for (const [a, b, d] of N) { const p = a * x + b * z; if (p > .05) { const e = d / p; s += Math.pow(e, -22); m = min(m, e); } } R.push(min(m, Math.pow(s, -1 / 22)) * .998); }
    const id = r(), sz = R.reduce((a, b) => a + b) / na, g = r(); for (let q = 0; q <= nr; q++) { const rho = Math.pow(q / nr, .8); for (let k = 0; k < na; k++) { const t = k / na * TAU; P.push(cos(t) * R[k], rho, sin(t) * R[k]); A.push(c[0], c[1], sz, id); B.push(t, g); if (q < nr) { const a = nv + q * na + k, b = nv + q * na + (k + 1) % na; I.push(a, a + na, b, b, a + na, b + na); } } } nv += (nr + 1) * na; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('cA', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('cB', new THREE.Float32BufferAttribute(B, 2)); g.setIndex(I);
  const u = { T: { value: 0 }, open: { value: 0 }, glow: { value: 1 }, gc: { value: new THREE.Color(.52, 1, .56) } };
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u, vertexShader: `attribute vec4 cA;attribute vec2 cB;uniform float open;varying vec3 vP,vN,vL;varying vec4 vC;varying vec2 vR;${NOISE}
    float land(vec2 p){float a=p.x*.30-1.1+p.y*.05;return -.0165*p.x*p.x-.0150*p.y*p.y-.85*exp(-a*a*3.2)*(1.-.55*open)+.35*sin(p.x*.23+p.y*.31)+.12*sin(p.y*.8-p.x*.5);}
    vec3 at(float rho,vec2 dir,vec2 c,float sz,float o,float sp){float h0=.34*sqrt(max(1.-rho*rho*.97,0.)),k=1.-rho,h1=.98*(1.-pow(1.-pow(k,1.05),1.7))+.20*sqrt(max(1.-rho*rho,0.));float h=mix(h0,h1,o)*sz*2.;vec2 q=c*sp+dir*rho*sp;return vec3(q.x,land(q)+h*sp*mix(1.,.86,o),q.y);}
    void main(){vec2 c=cA.xy;float o=clamp(open*1.25-.25*cA.w,0.,1.);o=o*o*(3.-2.*o);float sp=mix(1.,1.95,open*open*(3.-2.*open));vec2 dir=position.xz;float rho=position.y;
      vec3 p=at(rho,dir,c,cA.z,o,sp);float a=cB.x+.12;float l=length(dir);vec2 d2=vec2(cos(a),sin(a))*l;float e=rho<.5?.06:-.06;vec3 p1=at(rho+e,dir,c,cA.z,o,sp),p2=at(max(rho,.03),d2,c,cA.z,o,sp),p0=at(max(rho,.03),dir,c,cA.z,o,sp);vec3 n=normalize(cross(p2-p0,(p1-p)*sign(e)));if(n.y<0.)n=-n;if(rho<.02)n=normalize(vec3(-.0,1.,0.));
      vec4 q=modelMatrix*vec4(p,1.);vP=q.xyz;vN=n;vC=vec4(cA.w,cB.y,rho,o);vR=vec2(cB.x,cA.z);vL=vec3(dir*rho/cA.z,(p.y-land(c*sp+dir*rho*sp))/(cA.z*sp));gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: `uniform float glow,T,open;uniform vec3 gc;varying vec3 vP,vN,vL;varying vec4 vC;varying vec2 vR;${NOISE}
    void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float rho=vC.z,o=vC.w;
      // fine ridges of cuticle run down the open cones
      float rd=sin(vR.x*34.+n2(vec2(vR.x*5.,rho*3.+vC.x*40.))*5.)*smoothstep(.10,.35,rho)*smoothstep(1.,.75,rho);vec3 tg=normalize(vec3(-sin(vR.x),0.,cos(vR.x)));N=normalize(N+tg*rd*.16*o);
      float nv=max(dot(N,V),0.);
      // look down into the cell. The living part of it makes the light: it fills a young cell, and in an old one it's a thin lining, a few strands and the nucleus, round a big drop of water
      vec3 d=refract(-V,N,.74),p=vec3(vL.x,vL.z,vL.y),sd=vec3(vC.x*71.,vC.y*37.,vC.x*13.);float top=mix(.68,2.1,o),acc=0.,tr=1.,na=vC.y*6.28,ds=mix(.16,.24,o);vec3 nc=vec3(cos(na)*.42,mix(.16,.62,o),sin(na)*.42);p+=d*(.04+ds*.35*h1(gl_FragCoord.xy+fract(T)*61.));
      for(int i=0;i<7;i++){float rr=length(p.xz),hh=top*mix(sqrt(max(1.-rr*rr,0.)),pow(max(1.-rr,0.),.8),o);float wd=min(1.-rr,(hh-p.y)*.6);float ins=smoothstep(-.03,.05,wd)*smoothstep(-.55,-.25,p.y);
        float f=n3(p*mix(3.4,2.6,o)+sd),st=1.-abs(f*2.-1.);float fill=.50+.85*f*f*1.6,line=.62+.55*f+pow(st,5.)*.22-.30*smoothstep(.12,.5,wd);float nu=exp(-dot(p-nc,p-nc)*mix(16.,26.,o));
        acc+=tr*ins*(mix(fill,line,o)+nu*mix(1.1,.8,o))*ds;tr*=mix(.74,.62,o);p+=d*ds;}
      float join=smoothstep(1.,.70,rho);float L=acc*(.62+.62*vC.x*vC.x)*mix(1.2,1.12,o)*mix(.25+.75*pow(nv,.8),.10+.98*pow(nv,1.25),o)+.045*mix(.4,1.,join)*(.6+.4*N.y);
      float far=smoothstep(26.,7.,length(cameraPosition-vP));L*=.35+.65*far;
      vec3 c=mix(gc,vec3(.80,1.,.78),smoothstep(.40,1.2,L)*.5)*L;float sh=pow(1.-nv,4.)*.05*mix(1.,.4,o);c+=vec3(.7,.95,.75)*sh;
      gl_FragColor=vec4(c*glow,1.);}` });
  const M = new THREE.Mesh(g, m); M.frustumCulled = false; sc.add(M);
  const o = { x: 0, y: 0 }, p = V();
  return { sc, u, step(dt, T, q, L, pt, N) { const k = smooth(4.6, 11.6, T); u.open.value = k; u.glow.value = lerp(.80, .86, k); o.x = lerp(o.x, pt.on ? pt.x : 0, damp(1.6, dt)); o.y = lerp(o.y, pt.on ? pt.y : 0, damp(1.6, dt)); const d = lerp(5.6, 13.2, smooth(0, 11.5, T)) * (N ? 1.25 : 1), el = lerp(.40, .52, k) + o.y * .16, az = -.55 + T * .045 + o.x * .34; q.l.set(lerp(-1.6, .2, smooth(0, 9, T)), .25, lerp(1.6, -.4, smooth(0, 10, T))); q.p.set(sin(az) * cos(el), sin(el), cos(az) * cos(el)).multiplyScalar(d).add(q.l); q.fov = 34; L.focus = d * .985 - .4; L.range = lerp(1.5, 1.2, k); L.dof = 15; } };
}
