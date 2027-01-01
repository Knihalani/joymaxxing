// Clear Caribbean water, worked out rather than painted: one set of waves drives the surface, what you see through it,
// and the net of light it throws on everything below.
import { THREE, V, TAU, sin, cos, rng, hypot } from '../kit.js';

// a tile of waves that repeats every 1 unit; scaled up or down for a tank or a sea
const PER = 6, N = 22, waves = (() => { const r = rng(8), A = [], B = []; for (let i = 0; i < N; i++) { const a = (r() - .5) * 2.7 + .5, k = 2 + 11 * (i / N) ** 1.25 + r(), x = Math.round(cos(a) * k), z = Math.round(sin(a) * k) || 1, K = hypot(x, z); A.push([x * TAU, z * TAU, Math.round(Math.sqrt(K) * 1.9 * PER / TAU) * TAU / PER, r() * TAU]); B.push(.0125 / K ** 1.35 * (.7 + r() * .6)); } return { A, B }; })();
const f = (x) => { const s = String(+x.toFixed(6)); return /[.e]/.test(s) ? s : s + '.'; };
// the same waves out of a book of pictures: slope, height, slope
const BOOK = (NF) => `uniform highp sampler2DArray wav;vec3 wave(vec2 p,float t){float f=fract(t/${PER}.)*${NF}.,a=floor(f);return mix(texture(wav,vec3(p,a)).rgb,texture(wav,vec3(p,mod(a+1.,${NF}.))).rgb,f-a);}\n`;
export const WAVE = `const vec4 wA[${N}]=vec4[${N}](${waves.A.map((v) => `vec4(${v.map(f)})`)});const float wB[${N}]=float[${N}](${waves.B.map(f)});
vec3 wave(vec2 p,float t){vec3 o=vec3(0.);for(int i=0;i<${N};i++){vec4 a=wA[i];float q=dot(a.xy,p)+a.z*t+a.w,s=sin(q),c=cos(q);o+=vec3(a.x*c,s,a.y*c)*wB[i];}return o;}`;

const LIGHT = (NF) => `uniform highp sampler2DArray cau;uniform float cL;uniform float surf,cScale,cAmt,cFar,gain;uniform vec3 SV,absb,deep,glow,torchP,torchC;uniform float torchR;
vec3 sea(vec3 d){float u=d.y*.5+.5;vec3 c=mix(deep,glow,smoothstep(.12,.92,u)*smoothstep(.12,.92,u));float s=max(dot(d,SV),0.);c+=glow*(pow(s,4.)*.35+pow(s,24.)*.5);return c*gain;}
vec3 caust(vec3 p){float h=surf-p.y;if(h<0.)return vec3(1.);vec2 q=(p.xz+SV.xz/max(SV.y,.3)*h*.72)*cScale;float b=clamp(h*cFar,0.,3.);float l0=floor(cL),l1=l0+1.<${NF}.?l0+1.:0.;vec2 e=vec2(.0011,.0008);float k0=texture(cau,vec3(q-e,l0),b).r,k1=texture(cau,vec3(q+e,l1),b).r,kk=mix(k0,k1,cL-l0);vec3 c=kk*vec3(1.05,1.,.95);return mix(vec3(1.),min(c,vec3(6.)),cAmt*smoothstep(0.,.12,h*cScale));}
vec3 under(vec3 c,vec3 p){vec3 d=p-cameraPosition;float D=length(d);d/=D;float h=max(surf-p.y,0.),k=cameraPosition.y>surf?clamp(h/max(cameraPosition.y-p.y,.001),0.,1.):1.;D*=k;vec3 T=exp(-absb*D);return mix(sea(d),c*exp(-absb*h*.55),T);}`;

export function optics(w, r) {
  const NF = w.game.coarse ? 24 : 32, light = LIGHT(NF), book = BOOK(NF);
  const U = { T: w.T, cau: { value: null }, wav: { value: null }, cL: { value: 0 }, nzT: { value: null }, surf: { value: 0 }, cScale: { value: 1 }, cAmt: { value: 1 }, cFar: { value: .5 }, gain: { value: 1 }, SV: { value: V(.3, .85, -.35).normalize() }, absb: { value: V(.10, .02, .012) }, deep: { value: V() }, glow: { value: V() }, torchP: { value: V(0, 99, 0) }, torchC: { value: V() }, torchR: { value: 1 } };
  // ---- light through the waves: a sheet of sunlight is bent by each slope and lands brighter where it bunches up
  // The waves repeat, so all of it is worked out once: a book of pictures, and each frame just turns the page.
  const cs = w.game.coarse ? 256 : 512, half = THREE.HalfFloatType, rep = THREE.RepeatWrapping, n = w.game.coarse ? 100 : 150, ws = w.game.coarse ? 128 : 192;
  const pages = (size, format) => { const q = new THREE.WebGLArrayRenderTarget(size, size, NF, { type: half, format, depthBuffer: false, wrapS: rep, wrapT: rep, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, anisotropy: 4 }); q.texture.wrapS = q.texture.wrapT = rep; return q; };
  const ca = pages(256, THREE.RedFormat), cb = pages(256, THREE.RedFormat), wv = pages(ws, THREE.RGBAFormat); U.wav.value = wv.texture; U.cau.value = ca.texture;
  const nt = new THREE.WebGLRenderTarget(512, 512, { type: half, depthBuffer: false, wrapS: rep, wrapT: rep, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); U.nzT.value = nt.texture;
  { const rt = new THREE.WebGLRenderTarget(cs, cs, { type: half, depthBuffer: false, samples: 0, minFilter: THREE.LinearFilter }), g = new THREE.PlaneGeometry(1.4, 1.4, n, n), cu = { t: { value: 0 }, D: { value: .5 } }, cm = new THREE.ShaderMaterial({ uniforms: cu, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: `uniform float t,D;varying vec2 o;${WAVE}void main(){vec2 p=position.xy;vec3 h=wave(p,t);o=p;vec2 q=p-h.xz*D;gl_Position=vec4(q*2.,0.,1.);}`, fragmentShader: `varying vec2 o;void main(){vec2 a=dFdx(o),b=dFdy(o);float k=abs(a.x*b.y-a.y*b.x)*${f(cs * cs)};gl_FragColor=vec4(vec3(min(k,9.)),1.);}` });
    const full = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', flat = (fragmentShader, uniforms = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: full, fragmentShader });
    const sc = new THREE.Scene(), cc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), cq = new THREE.Mesh(g, cm), pg = new THREE.PlaneGeometry(2, 2), qd = new THREE.Mesh(pg, cm); cq.frustumCulled = qd.frustumCulled = false; sc.add(cq, qd);
    const copy = flat('varying vec2 v;uniform sampler2D t;void main(){vec2 p=vec2(.6/512.,-.6/512.);gl_FragColor=vec4((texture2D(t,v-.5+p.xx).r+texture2D(t,v-.5+p.xy).r+texture2D(t,v-.5+p.yx).r+texture2D(t,v-.5+p.yy).r)*.25,0.,0.,1.);}', { t: { value: rt.texture } }), wm = flat(`varying vec2 v;uniform float t;${WAVE}void main(){gl_FragColor=vec4(wave(v,t),1.);}`, cu);
    rt.texture.wrapS = rt.texture.wrapT = rep; const old = new THREE.Color(), p = r.getRenderTarget(), al = r.getClearAlpha(); r.getClearColor(old); r.setClearColor(0, 1); const draw = (m, to, k) => { cq.visible = m === cm; qd.visible = !cq.visible; qd.material = m; r.setRenderTarget(to, k); r.clear(); r.render(sc, cc); };
    for (let k = 0; k < NF; k++) { cu.t.value = k / NF * PER; for (const [D, to] of [[.34, ca], [.2, cb]]) { cu.D.value = D; draw(cm, rt); to.texture.generateMipmaps = k === NF - 1; draw(copy, to, k); } wv.texture.generateMipmaps = k === NF - 1; draw(wm, wv, k); }
    // four sorts of blotch, each half the size of the last, that tile
    const nm = flat('varying vec2 v;float h(vec2 p,float n){p=mod(p,n);p=fract(p*vec2(.12334,.45621)+n*.0137);p+=dot(p,p+45.32);return fract(p.x*p.y);}float N(vec2 x,float n){x*=n;vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i,n),h(i+vec2(1,0),n),f.x),mix(h(i+vec2(0,1),n),h(i+vec2(1,1),n),f.x),f.y);}void main(){gl_FragColor=vec4(N(v,16.),N(v+.13,32.),N(v+.31,64.),N(v+.57,128.));}'); draw(nm, nt);
    r.setRenderTarget(p); r.setClearColor(old, al); rt.dispose(); g.dispose(); pg.dispose(); for (const m of [cm, copy, wm, nm]) m.dispose(); }
  const caustics = (t, D) => { U.cau.value = D < .3 ? cb.texture : ca.texture; U.cL.value = (t / PER % 1) * NF; };

  // ---- anything that lives under water. o: u, decl, vdecl, v, n, f, out, fn, key
  const LB = THREE.ShaderChunk.lights_fragment_begin.replace(/getDirectionalLightInfo\( directionalLight, directLight \);/, 'getDirectionalLightInfo( directionalLight, directLight );directLight.color*=caust(vW);').replaceAll('getShadow(', 'shd('), SHD = `
#ifdef USE_SHADOWMAP
float shd(sampler2D m,vec2 z,float k,float bias,float rad,vec4 c){c.xyz/=c.w;c.z+=bias;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;float a=6.2832*fract(52.98*fract(dot(gl_FragCoord.xy+5.588*mod(floor(T*60.),8.),vec2(.0671,.00584))));vec2 u=vec2(cos(a),sin(a))*1.9/z,w=vec2(-u.y,u.x)*.62;return mix(1.,(texture2DCompare(m,c.xy+u,c.z)+texture2DCompare(m,c.xy-u,c.z)+texture2DCompare(m,c.xy+w,c.z)+texture2DCompare(m,c.xy-w,c.z))*.25,k);}
#endif
`;
  const NT = 'uniform sampler2D nzT;vec4 _N(vec2 p){return texture2D(nzT,p);}float _n(vec2 p){return texture2D(nzT,p*.0625).r;}\n';
  const wet = (m, o = {}) => { const u = { ...U, ...(o.u || {}) }; m.userData.u = u; m.userData.w = o; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); const d = 'uniform float T;varying vec3 vW;' + (o.decl || '') + '\n'; let vs = (o.vdecl || '') + NZ + 'uniform float surf;' + d + s.vertexShader, fs = NT + d + light + (o.fd || '') + '\n' + s.fragmentShader;
      if (o.n) vs = vs.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + o.n);
      vs = vs.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.v || '') + (o.own ? '' : '\n#ifdef USE_INSTANCING\nvW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif\n'));
      if (o.f) fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.f);
      if (o.fn) fs = fs.replace('#include <normal_fragment_maps>', o.keepN ? '#include <normal_fragment_maps>\n' + o.fn : o.fn);
      fs = fs.replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>' + SHD).replace('#include <lights_fragment_begin>', LB).replace('#include <opaque_fragment>', `${o.out || ''}
        if(torchC.x>0.){vec3 tv=torchP-vW;float td=length(tv);vec3 wn=inverseTransformDirection(normal,viewMatrix);outgoingLight+=diffuseColor.rgb*torchC*(max(dot(wn,tv/td),0.)*.8+.2)*exp(-absb*td*1.5)/(1.+td*td/(torchR*torchR));}
        if(vW.y<surf)outgoingLight=under(outgoingLight,vW);\n#include <opaque_fragment>`); s.vertexShader = vs; s.fragmentShader = fs; o.also?.(s); };
    m.customProgramCacheKey = () => JSON.stringify([o.v, o.n, o.f, o.fn, o.out, o.decl, o.vdecl, o.key, o.own]); return m; };

  // ---- the surface itself, from above, from below, or half and half
  const ref = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: false }); ref.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const SU = { ...U, ref: { value: ref.texture }, refZ: { value: ref.depthTexture }, sky: { value: null }, skyR: { value: 0 }, skyK: { value: 1 }, res: { value: new THREE.Vector2() }, hole: { value: .0 }, bend: { value: .1 }, amp: { value: 1 }, sunC: { value: V(9, 8.4, 7) }, hor: { value: 0 }, tint: { value: V() }, nf: { value: new THREE.Vector2(.05, 200) }, ripA: { value: new THREE.Vector4(0, 0, -99, 0) }, side: { value: V() }, sideH: { value: .0 }, night: { value: 0 }, prev: { value: null }, pOn: { value: 0 }, projectionMatrix_: { value: new THREE.Matrix4() }, moon: { value: V(0, .2, -1).normalize() } };
  const SKY = `uniform sampler2D sky,nzT;uniform float skyR,skyK,night;uniform vec3 moon,sunC;
    float sh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    vec3 stars(vec3 d){vec3 c=vec3(0.);for(int k=0;k<2;k++){float s=k==0?90.:170.;vec3 q=d*s,i=floor(q),f=fract(q)-.5;float h=sh(i.xy+i.z*7.1+float(k)*3.);if(h>.965){vec3 o=vec3(sh(i.yz),sh(i.zx+3.),sh(i.xy+9.))-.5;float D=length(f-o*.6);float w=max(fwidth(q.x)+fwidth(q.y)+fwidth(q.z),.02);c+=vec3(.85,.9,1.)*smoothstep(.10+w*.5,0.,D)*(h-.965)*28.*min(1.,.25/w);}}return c;}
    vec3 skyc(vec3 d){float a=atan(d.x,-d.z)*.1591549+.5+skyR;vec2 u=vec2(a,asin(clamp(d.y,-1.,1.))*.3183099+.5);vec3 c=textureLod(sky,vec2(fract(u.x),max(u.y,.502)),0.).rgb*skyK;if(night>.001){float m=max(dot(d,moon),0.);float e=max(d.y,0.);vec3 n=mix(vec3(.024,.056,.090),vec3(.0055,.0135,.032),smoothstep(0.,.5,e));n+=vec3(.10,.13,.17)*(pow(m,7.)*.16+pow(m,70.)*.24+pow(m,900.)*.5);
      vec3 mx=normalize(cross(vec3(0.,1.,0.),moon)),my=cross(moon,mx);vec2 mp=vec2(dot(d,mx),dot(d,my))/.0165;float ml=length(mp),aa=fwidth(ml)+.01;float disc=smoothstep(1.+aa,1.-aa,ml)*step(0.,dot(d,moon));vec3 ms=vec3(mp,sqrt(max(0.,1.-dot(mp,mp))));float g=mix(.16,1.,smoothstep(-.02,.16,dot(ms,normalize(vec3(-.50,.22,.84)))));n+=stars(d)*smoothstep(.02,.3,e)*(1.-disc);n+=vec3(2.3,2.12,1.80)*disc*g*(1.-.34*smoothstep(.42,.70,.5*texture2D(nzT,mp*.042+.31).r+.5*texture2D(nzT,mp*.042+.31).g));c=mix(c,n,night);}return c;}`;
  const surface = (geo, o = {}) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...SU, ...(o.u || {}) }, vertexShader: `uniform float T,cScale,amp;uniform vec4 ripA;varying vec3 vW;varying float vH;${book.replaceAll('texture(wav', 'textureLod(wav').replaceAll('a)).rgb', 'a),0.).rgb').replaceAll('.))).rgb', '.)),0.).rgb')}${RIP}void main(){vec4 p=modelMatrix*vec4(position,1.);float D=length(p.xz-cameraPosition.xz);float h=wave(p.xz*cScale,T*${o.speed || '1.'}).y/cScale*amp;h+=rip(p.xz).y;vH=h;p.y+=h;vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `${light}${SKY}uniform float T,hole,bend,amp,sideH;uniform vec4 ripA;uniform vec2 res,nf;uniform sampler2D ref,refZ;uniform vec3 tint,side;uniform sampler2D prev;uniform mat4 projectionMatrix_;uniform float pOn;varying vec3 vW;varying float vH;${book}${RIP}
      vec3 above(vec3 d){vec3 c=skyc(vec3(d.x,abs(d.y),d.z));if(sideH>0.)c=mix(side,c,smoothstep(sideH*.8,sideH*1.25,d.y));return c;}
      vec3 mirror(vec3 d,vec3 c){vec4 q=projectionMatrix_*viewMatrix*vec4(d,0.);if(q.w<=0.)return c;vec2 s=q.xy/q.w*.5+.5;vec2 e=smoothstep(vec2(0.),vec2(.30),s)*smoothstep(vec2(1.),vec2(.70),s);return mix(c,min(texture2D(prev,s).rgb,vec3(6.)),e.x*e.y*pOn);}
      float lz(vec2 u){float z=texture2D(refZ,u).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}
      void main(){vec3 e=vW-cameraPosition;float D=length(e),dh=length(e.xz);vec3 d=e/D;if(dh<hole)discard;
        vec3 w1=wave(vW.xz*cScale,T*${o.speed || '1.'})*amp,w2=wave(vW.zx*cScale*${o.fine || '3.17'}+.37,T*${o.speed || '1.'}*1.7)*amp*${o.fineK || '.45'};vec3 rp=rip(vW.xz);float far=1./(1.+D*D*cScale*cScale*.05);vec2 sl=w1.xz*mix(.45,1.,far)+w2.zx*far+rp.xz;vec3 n=normalize(vec3(-sl.x,1.,-sl.y));
        vec2 u=gl_FragCoord.xy/res;vec3 c;
        if(gl_FrontFacing==false){ // from underneath
          vec3 N=-n;float ci=max(dot(-d,N),0.);vec3 t=refract(d,N,1.333);vec3 refl=reflect(d,N);vec3 R=mirror(refl,sea(refl));
          if(dot(t,t)>.001){float r0=.02,ct=max(dot(t,-N),0.);float F=r0+(1.-r0)*pow(1.-ct,5.);vec3 S=above(t);float s=max(dot(t,SV),0.);S+=sunC*(pow(s,900.)*6.+pow(s,60.)*.35)*(1.-night);c=mix(S,R,clamp(F,0.,1.));}else c=R;
          vec3 K=exp(-absb*D);c=mix(sea(d),c,K);
        }else{ // from on top: what's below, bent, and the sky laid over it
          float z0=lz(u);float dep=clamp((z0-D)*2.,0.,1.);vec2 of=(viewMatrix*vec4(n.x,0.,n.z,0.)).xy*bend/(1.+D*.6)*dep;vec2 u2=clamp(u+of,.002,.998);if(lz(u2)<D-.02)u2=u;vec3 B=vec3(texture2D(ref,u2).r,texture2D(ref,clamp(u+of*1.03,.002,.998)).g,texture2D(ref,clamp(u+of*1.06,.002,.998)).b);
          float ci=max(dot(-d,n),0.),F=.02+.98*pow(1.-ci,5.);F=min(F,.92);vec3 rd=reflect(d,n);rd.y=abs(rd.y);vec3 S=above(rd);float s=max(dot(rd,SV),0.);S+=sunC*(pow(s,1600.)*12.+pow(s,240.)*.07)*(1.-night);if(night>.001)S+=vec3(1.,.93,.80)*(pow(max(dot(rd,moon),0.),700.)*.55+pow(max(dot(rd,moon),0.),40.)*.012)*night;c=mix(B,S,F);
        }
        float men=hole>0.?smoothstep(hole*1.10,hole,dh):0.;c=mix(c,c*.45+vec3(.05,.10,.12)*gain,men*.85);
        gl_FragColor=vec4(c,1.);}` })); m.frustumCulled = false; m.renderOrder = 5; return m; };
  const RS = new THREE.Vector2();
  // what's under the surface is drawn once without it, so the surface has something to bend
  const refr = (scene, cam, hide) => { r.getDrawingBufferSize(RS); SU.res.value.copy(RS); const k = w.game.coarse || w.at !== 'farm' ? .5 : .75, W = Math.round(RS.x * k), H = Math.round(RS.y * k); if (ref.width !== W || ref.height !== H) ref.setSize(W, H); SU.nf.value.set(cam.near, cam.far); const v = hide.map((h) => { const q = h.visible; h.visible = false; return q; }), p = r.getRenderTarget(), au = r.shadowMap.autoUpdate; cam.updateMatrixWorld(); r.setRenderTarget(ref); r.render(scene, cam); r.setRenderTarget(p); r.shadowMap.autoUpdate = au; hide.forEach((h, i) => (h.visible = v[i])); };
  const last = (cam) => { const L = w.game.look; SU.projectionMatrix_.value.copy(cam.projectionMatrix); SU.prev.value = L.h[(L.fr - 1) & 1].texture; SU.pOn.value = L.fr > 2 ? w.at === 'reef' ? .35 : 1 : 0; };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...SU }, vertexShader: 'varying vec3 q;void main(){q=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}', fragmentShader: `${light}${SKY}varying vec3 q;void main(){vec3 d=normalize(q);bool dn=cameraPosition.y<surf;gl_FragColor=vec4(dn?sea(d):skyc(d),1.);}` })); dome.frustumCulled = false; dome.renderOrder = 4;
  return { last, U, SU, wet, caustics, surface, refr, dome, ref, off() { ca.dispose(); cb.dispose(); wv.dispose(); nt.dispose(); ref.depthTexture?.dispose(); ref.dispose(); } };
}
// a ring spreading from where something touched the water: x, z, when, how hard
export const RIP = 'vec3 rip(vec2 p){vec2 d=p-ripA.xy;float l=length(d)+1e-4,a=T-ripA.z;if(a<0.||a>6.||ripA.w<=0.)return vec3(0.);float g=l-a*.42,e=exp(-g*g*90.)*exp(-a*1.1)*ripA.w,q=sin(g*52.);vec2 s=d/l*cos(g*52.)*e*.34;return vec3(s.x,q*e*.0065,s.y);}';
export const NZ = 'float _h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float _n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(_h(i),_h(i+vec2(1,0)),f.x),mix(_h(i+vec2(0,1)),_h(i+vec2(1,1)),f.x),f.y);}\n';
