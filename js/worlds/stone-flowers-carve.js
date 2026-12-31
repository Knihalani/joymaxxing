// The block, and taking stone off it. The face is a picture of heights kept on the graphics card; every tool can only lower it.
import { THREE, V, min, max, abs, floor, clamp } from '../kit.js';
import { solid, VSM, TOP, BW, BH } from './stone-flowers-stone.js';
const PK = 'vec4 pk(float h,float s){vec3 q=fract(clamp(h/.29,0.,.99999)*vec3(1.,255.,65025.));q-=q.yzz*vec3(1./255.,1./255.,0.);return vec4(q,s/8.);}float un(vec4 c){return dot(c.rgb,vec3(1.,1./255.,1./65025.))*.29;}',
  HD = 'precision highp float;precision highp sampler2D;varying vec2 v;uniform sampler2D F,S,R1,R2;uniform vec2 sz;' + PK + 'float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}';
export const NX = 30, NY = 20, CELL = .05; // the disc's slots are 5 cm apart
export function carving(w, U, hero) {
  const r = w.game.r, coarse = w.game.coarse, W = coarse ? hero.W / 2 : hero.W, H = coarse ? hero.H / 2 : hero.H;
  const F = new THREE.DataTexture(hero.f, hero.W, hero.H, THREE.RedFormat, THREE.FloatType); F.needsUpdate = true; // rows run from the top of the face down
  // where the disc stops: a staircase over the finished shape, one step to a cell
  const r1 = new Float32Array(NX * NY); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let m = 0; const x0 = max(0, i * hero.W / NX - 4 | 0), x1 = min(hero.W, (i + 1) * hero.W / NX + 4 | 0), y0 = max(0, j * hero.H / NY - 4 | 0), y1 = min(hero.H, (j + 1) * hero.H / NY + 4 | 0); for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) m = max(m, hero.f[y * hero.W + x]); r1[j * NX + i] = min(TOP, Math.ceil((m + .005) / .026) * .026); }
  const R1 = new THREE.DataTexture(r1, NX, NY, THREE.RedFormat, THREE.FloatType); R1.needsUpdate = true;
  const rt = (o = {}) => new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, ...o }), S = [rt(), rt()], R2 = rt(), T_ = rt(), D = rt({ type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); D.texture.anisotropy = 4; const D0 = rt({ type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); D0.texture.anisotropy = 4;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; sc.add(q);
  const pass = (fs, u = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { F: { value: F }, S: { value: null }, R1: { value: R1 }, R2: { value: R2.texture }, sz: { value: new THREE.Vector2(W, H) }, ...u }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: HD + fs });
  const run = (m, to) => { const o = r.getRenderTarget(), ac = r.autoClear; q.material = m; r.autoClear = false; r.setRenderTarget(to); r.render(sc, cam); r.setRenderTarget(o); r.autoClear = ac; };
  // v runs up the face; F's first row is the top of it
  const FIN = `float fin(ivec2 p){ivec2 m=ivec2(vec2(p)*vec2(textureSize(F,0))/sz);m.y=textureSize(F,0).y-1-m.y;return texelFetch(F,clamp(m,ivec2(0),textureSize(F,0)-1),0).r;}`;
  // where the drill stops: a round tip can't get into anything narrower than itself
  const kr = coarse ? 5 : 9, morph = (sg, src) => pass(`${FIN}uniform sampler2D X;void main(){ivec2 p=ivec2(gl_FragCoord.xy);float b=${sg > 0 ? '-1.' : '9.'};for(int j=-${kr};j<=${kr};j++)for(int i=-${kr};i<=${kr};i++){float d=length(vec2(i,j))/${kr}.;if(d>1.)continue;float c=.008*(1.-sqrt(1.-d*d));ivec2 q=clamp(p+ivec2(i,j),ivec2(0),ivec2(sz)-1);float h=${src};${sg > 0 ? 'b=max(b,h-c);' : 'b=min(b,h+c);'}}gl_FragColor=pk(b,0.);}`, { X: { value: T_.texture } });
  const m1 = morph(1, 'fin(q)'), m2 = morph(-1, 'un(texelFetch(X,q,0))'), clr = pass('void main(){gl_FragColor=pk(' + TOP.toFixed(4) + ',0.);}');
  const cut = pass(`${FIN}uniform vec4 ab;uniform float md,r,sd,am;float st(ivec2 p){return un(texelFetch(S,clamp(p,ivec2(0),ivec2(sz)-1),0));}float r1(vec2 p){return texelFetch(R1,ivec2(clamp(vec2(p.x/${BW}+.5,.5-p.y/${BH.toFixed(1)}),0.,.9999)*vec2(${NX}.,${NY}.)),0).r;}
  float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),1e-9),0.,1.));}
  void main(){ivec2 I=ivec2(gl_FragCoord.xy);vec4 c0=texelFetch(S,I,0);float h=un(c0),s=c0.a*8.,t=9.,ns=s;vec2 p=(v-.5)*vec2(${BW},${BH.toFixed(1)});
  if(md<1.5){float i=floor((p.x+${BW / 2})/${CELL}+.5),xs=i*${CELL}-${BW / 2};float lo=min(ab.x,ab.z)-.026,hi=max(ab.x,ab.z)+.026;if(abs(p.x-xs)<.0052&&xs>lo&&xs<hi&&i>.5&&i<${NX}.-.5){float k=abs(ab.z-ab.x)<1e-4?1.:clamp((xs-ab.x)/(ab.z-ab.x),0.,1.),yc=mix(ab.y,ab.w,k),y0=min(ab.y,ab.w),y1=max(ab.y,ab.w);yc=clamp(p.y,max(y0,yc-.1),min(y1,yc+.1));float e=(p.y-yc)/r;if(abs(e)<1.)t=max(max(r1(p),r1(vec2(p.x+(xs-p.x)*2.2,p.y))),r1(vec2(xs,yc))+r*(1.-sqrt(1.-e*e)));ns=1.;}}
  else if(md<2.5){float w=n2(p*31.+sd)*.5+n2(p*90.+sd)*.25;if(seg(p,ab.xy,ab.zw)<r*(.72+w*.6)){float i=floor((p.x+${BW / 2})/${CELL}),fx=fract((p.x+${BW / 2})/${CELL});int xl=int((i*${CELL}+.0005)/${BW}*sz.x),xr=int(((i+1.)*${CELL}-.0005)/${BW}*sz.x);float kl=i<.5?0.:st(ivec2(xl,I.y)),kr=i>${NX - 2}.5?0.:st(ivec2(xr,I.y));float k=max(kl,kr);k=max(k,r1(p));t=k+(.0015+.010*n2(p*vec2(70.,26.))*n2(p*vec2(24.,60.)+9.)+.0022*n2(p*210.))*smoothstep(.0,.25,fx)*smoothstep(1.,.75,fx);ns=2.;}}
  else if(md<3.5){float row=.0088,y=(floor(p.y/row)+.5)*row;float e=seg(vec2(p.x+.012*(h1(vec2(floor(p.y/row),3.))-.5),y),ab.xy,ab.zw);if(e<r||am>0.&&n2(vec2(floor(p.y/row)*.31,2.))*.5+.5*(.5-p.y)<am){float k=fract(p.y/row)-.5;t=un(texelFetch(R2,I,0))+.0032+.0042*k*k*4.;ns=3.;}}
  else{float w=n2(p*46.+sd)*.7+n2(p*140.+sd)*.3;if(seg(p,ab.xy,ab.zw)<r*(.55+w*.75)||am>0.&&n2(p*9.)*.8+n2(p*40.)*.2<am){t=fin(I);ns=4.;}}
  if(t<h-.00002)gl_FragColor=pk(t,ns);else gl_FragColor=c0;}`, { ab: { value: new THREE.Vector4() }, md: { value: 1 }, r: { value: .2 }, sd: { value: 0 }, am: { value: 0 } });
  const der = pass(`float st(ivec2 p){return un(texelFetch(S,clamp(p,ivec2(0),ivec2(sz)-1),0));}void main(){ivec2 I=ivec2(gl_FragCoord.xy);float h=st(I);vec2 px=vec2(${BW},${BH.toFixed(1)})/sz;gl_FragColor=vec4((st(I+ivec2(1,0))-st(I-ivec2(1,0)))/(2.*px.x),(st(I+ivec2(0,1))-st(I-ivec2(0,1)))/(2.*px.y),h,texelFetch(S,I,0).a*8.);}`);
  let k = 0; const now = () => S[k], bake = () => { der.uniforms.S.value = now().texture; run(der, D); };
  const C = { D: D.texture, final: D0.texture, r1, hero, dirty: false,
    init() { run(m1, T_); run(m2, R2); run(clr, S[0]); k = 0; C.stroke(4, 0, 0, 0, 0, .01, 0, 2); der.uniforms.S.value = now().texture; run(der, D0); C.dirty = false; run(clr, S[0]); k = 0; bake(); },
    // md: 1 disc, 2 knock, 3 drill, 4 chisel. from a to b, r wide
    stroke(md, ax, ay, bx, by, R, sd = 0, am = 0) { const u = cut.uniforms; u.S.value = now().texture; u.ab.value.set(ax, ay, bx, by); u.md.value = md; u.r.value = R; u.sd.value = sd; u.am.value = am; run(cut, S[1 - k]); k = 1 - k; C.dirty = true; },
    flush() { if (C.dirty) { bake(); C.dirty = false; } },
    // how deep the stone is meant to be here, in metres above the back
    at(x, y) { const i = clamp((x / BW + .5) * hero.W, 0, hero.W - 1) | 0, j = clamp((.5 - y / BH) * hero.H, 0, hero.H - 1) | 0; return hero.f[j * hero.W + i]; },
    step(x, y) { return r1[(clamp((.5 - y / BH) * NY, 0, NY - .01) | 0) * NX + (clamp((x / BW + .5) * NX, 0, NX - .01) | 0)]; },
    free() { [F, R1, D, D0, R2, T_, ...S].forEach((t) => t.dispose()); [m1, m2, clr, cut, der].forEach((m) => m.dispose()); q.geometry.dispose(); } };
  // ---- the face itself: a fine grid, finer where you're working, pushed back to wherever the stone now is
  const [gx, gy] = coarse ? [230, 154] : [500, 334], P = new Float32Array((gx + 1) * (gy + 1) * 3 + (gx + gy) * 2 * 6), I = []; let n = 0; const put = (x, y, z) => { P.set([x, y, z], n * 3); return n++; };
  for (let j = 0; j <= gy; j++) for (let i = 0; i <= gx; i++) put(i / gx * 2 - 1, j / gy * 2 - 1, 0); for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const a = j * (gx + 1) + i, b = a + 1, c = a + gx + 1, d = c + 1; if ((i + j) & 1) I.push(a, b, d, a, d, c); else I.push(a, b, c, b, d, c); }
  const ed = []; for (let i = 0; i < gx; i++) ed.push([i, 0]); for (let j = 0; j < gy; j++) ed.push([gx, j]); for (let i = gx; i > 0; i--) ed.push([i, gy]); for (let j = gy; j > 0; j--) ed.push([0, j]); const s0 = n; ed.forEach(([i, j]) => { put(i / gx * 2 - 1, j / gy * 2 - 1, 1); put(i / gx * 2 - 1, j / gy * 2 - 1, 2); }); const m = ed.length; for (let i = 0; i < m; i++) { const a = s0 + i * 2, b = s0 + (i + 1) % m * 2; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); const at = C.focus = new THREE.Vector3(0, 0, 0); // where, and how much finer
  C.mesh = new THREE.Mesh(g, solid(U, `uniform sampler2D D;uniform vec3 fc;varying vec2 vU;varying float vE;float wr(float t,float f,float k){float a=t<f?-1.-f:1.-f,x=(t-f)/a;return f+a*mix(x,x*x*x,k);}void main(){vec2 q=position.xy;q=vec2(wr(q.x,fc.x,fc.z),wr(q.y,fc.y,fc.z));vU=q*.5+.5;vE=position.z;float h=textureLod(D,vU,mix(${coarse ? '1.2' : '1.3'},.4,fc.z)).z;vec3 p=vec3(q*vec2(${BW / 2},.5),h-${TOP});if(position.z>1.5)p.z=-.46;vP=(modelMatrix*vec4(p,1.)).xyz;vN=vec3(0.,0.,1.);if(position.z>.5)vN=abs(position.x)>.9999&&abs(position.y)<.9999?vec3(sign(position.x),0.,0.):vec3(0.,sign(position.y),0.);${VSM}gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, `
    uniform sampler2D D;uniform vec3 at;uniform float wet;varying vec2 vU;varying float vE;
    void main(){vec3 lp=vP-at;float far=length(vP-cameraPosition),ds=smoothstep(4.5,.5,far);
      if(vE>.01){vec3 n=normalize(vN),g=gr(vP,n);float a=length(lp.zy-vec2(.9,-1.7))+.004*n2(lp.zy*9.);n=bumpy(vP,n,g.g+.8*sin(a*800.)*smoothstep(.004,.0015,fwidth(a)),.0018);gl_FragColor=vec4(hz(lit(tone(vP,n,g,.1),n,getShadowMask(),1.),vP),1.);return;}
      vec2 vv=vU;if(far<3.){vec3 e=normalize(cameraPosition-vP);float R=.014,k0=1.;vec2 iz=vec2(${(1 / BW).toFixed(6)},${(1 / BH).toFixed(6)});float zz=lp.z+${TOP};for(int i=0;i<14;i++){float f=1.-float(i)/7.;vec2 u=vU+e.xy*R*f*iz;float b=textureLod(D,u,0.).z,z=zz+e.z*R*f;if(b>=z){vv=vU+e.xy*R*(f+.07*step(.5,float(i)))*iz;break;}}}
      vec4 d=textureGrad(D,vv,dFdx(vU),dFdy(vU));float h=d.z,s=d.w;vec3 n=normalize(vec3(-d.xy,1.));float wall=smoothstep(1.2,3.5,length(d.xy));vec3 q=vec3(lp.xy,mix(h,lp.z+${TOP},wall));vec3 g=gr(q,n);
      // cavity: compare with the average height round about
      float ao=1.;for(int i=2;i<8;i++){float m=textureLod(D,vv,float(i)).z,R=${(BW / 1344).toFixed(6)}*exp2(float(i))*${W < 1000 ? '2.' : '1.'};ao*=1.-clamp((m-h)/R*.55,0.,.62);}
      // the shadow the carving throws on itself
      float sh=1.;vec2 sd=sunD.xy/max(sunD.z,.05);float L=min((${TOP}-h),.24)+.0005;if(dot(n,sunD)>0.){for(int i=1;i<=${coarse ? 18 : 28};i++){float f=float(i)/${coarse ? '18.' : '28.'};f=f*f*.6+f*.4;float z=L*f;vec2 u=vv+sd*z/vec2(${BW},${BH.toFixed(1)});if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float b=textureLod(D,u,f*1.8).z;sh=min(sh,1.-smoothstep(0.,.0012+z*.05,b-h-z-.0009));}}
      float a=0.,k=1.;vec2 p=lp.xy;float fw=length(fwidth(p));
      float f0=1.-smoothstep(.0,.6,s),f1=smoothstep(.4,1.,s)*(1.-smoothstep(1.,1.6,s)),f2=smoothstep(1.4,2.,s)*(1.-smoothstep(2.,2.6,s)),f3=smoothstep(2.4,3.,s)*(1.-smoothstep(3.,3.6,s));
      float R0=length(p-vec2(-.62,-1.55))+.0016*n2(p*7.),saw=sin(R0*520.)*(.5+.6*n2(vec2(R0*90.,4.)))+1.4*sin(R0*74.+2.*n2(vec2(R0*20.,1.)));a+=f0*saw*.55*smoothstep(.006,.0015,fw);
      a+=f1*sin(length(p-vec2(floor(p.x/.05)*.05,p.y*.2))*900.)*.5*smoothstep(.004,.001,fw)+f2*(n2(p*160.)+n2(p*420.)*.7)*2.2+f3*(n2(p*vec2(60.,700.))-.5)*.9*smoothstep(.003,.0008,fw);
      n=normalize(mix(bumpy(vP,n,g.g+a,.0021*ds),n,wall));
      vec3 al=tone(q,n,g,mix(.85,.12,f0));al*=1.-f0*.10*smoothstep(-.2,1.6,saw)*.5;float du=clamp((textureLod(D,vU,4.).z-h)*22.,0.,1.);al=mix(al,vec3(.80,.755,.665),du*.35*(1.-f0));al*=1.-.045*f0*smoothstep(.45,.7,fb(p*3.));
      gl_FragColor=vec4(hz(lit(al,n,sh*getShadowMask(),ao),vP),1.);}`, { u: { D: { value: D.texture }, fc: { value: at }, at: C.org = { value: V() } } })); C.mesh.frustumCulled = false; C.mesh.receiveShadow = true;
  return C;
}
