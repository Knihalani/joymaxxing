// How it's seen. An eye in the dark: no colour to speak of, soft, grainy, and getting better by the minute. A camera: colour, for as long as you leave it open.
// And the surfaces: every one carries the light that falls on it, worked out beforehand by following it round the room, once for the lamp and once for the plant.
import { THREE } from '../kit.js';
import { pass } from '../look.js';
export const GREEN = [.47, 1, .50]; // 520 to 530 nm, as near as a screen can show it without shouting
export const NOISE = `float h1(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=i.xy+i.z*vec2(37.,17.),b=a+vec2(37.,17.);vec4 q=vec4(mix(h1(a),h1(a+vec2(1.,0.)),f.x),mix(h1(a+vec2(0.,1.)),h1(a+vec2(1.,1.)),f.x),mix(h1(b),h1(b+vec2(1.,0.)),f.x),mix(h1(b+vec2(0.,1.)),h1(b+vec2(1.,1.)),f.x));return mix(mix(q.x,q.y,f.y),mix(q.z,q.w,f.y),f.z);}`;
export const TBN = `vec3 bend(vec3 N,vec2 t,vec2 uv,vec3 P){vec3 q0=dFdx(P),q1=dFdy(P);vec2 a=dFdx(uv),b=dFdy(uv);vec3 p0=cross(q1,N),p1=cross(N,q0),tt=p0*a.x+p1*b.x,bb=p0*a.y+p1*b.y;float d=max(dot(tt,tt),dot(bb,bb)),s=d==0.?0.:inversesqrt(d);return normalize(tt*s*t.x+bb*s*t.y+N*sqrt(max(1.-dot(t,t),.05)));}`;
export function sight() {
  // dark: 0 daylight eyes, 1 night eyes. gain: how far they've come. cam: 1 when we're looking at a photograph being made
  const m = pass(`uniform sampler2D t,old;uniform vec2 p;uniform float T,asp,dark,gain,cam,grain,mx,soft,scr;uniform vec2 sq[4];${NOISE}
    float gr(vec2 q,float f){float k=T*11.,i=floor(k),b=fract(k);b=b*b*(3.-2.*b);vec2 o=vec2(17.3,9.7);float a=n2(q/f+o*mod(i,53.))-.5,c=n2(q/f+o*mod(i+1.,53.)+3.1)-.5;return mix(a,c,b)/sqrt(b*b+(1.-b)*(1.-b));}
    void main(){vec3 c=max(texture2D(t,v).rgb,0.);
      if(dark>.001){float px=p.y*900.;vec2 r=p*(.62+4.*soft)/px;vec3 s=c*.18;float w=.18;for(int i=0;i<12;i++){float f=float(i)+.5,a=f*2.39996,q=sqrt(f/12.);float k=1.-.6*q;s+=min(texture2D(t,v+vec2(cos(a),sin(a))*q*r*2.).rgb,vec3(3.))*k;w+=k;}s/=w;
        float raw=max(s.g,max(s.r,s.b)),L=dot(s,vec3(.10,.68,.22))*gain;vec2 g=v/p*px;float n=gr(g,2.3)*.62+gr(g+71.,5.1)*.42;
        float R=1.12*L/(1.+L*.66);R+=n*(.008+.046*sqrt(R)*(1.-.45*R))*grain;R=max(R-.004,0.);
        vec3 e=R*mix(vec3(.50,.78,.80),vec3(.80,1.,.80),smoothstep(.02,.60,R));
        float lit=smoothstep(1.8,3.2,raw)*step(scr,.5);if(scr>.5){float d=1e3;for(int i=0;i<4;i++){vec2 a=sq[i],b=sq[(i+1)%4]-a,q=v-a;b.x*=asp;q.x*=asp;d=min(d,(b.x*q.y-b.y*q.x)/length(b));}lit=smoothstep(-.0008,.0008,d);}vec3 k=mix(e,c*1.,lit);c=mix(c,k,dark);}
      else if(cam<.001){float L=max(c.r,max(c.g,c.b));c*=2.5/(1.+1.05*L);c+=(h1(v*917.+fract(T)*7.)-.5)*(.004+.03*sqrt(max(c,vec3(0.)))*.4);c=max(c,0.);}
      if(cam>.001){float px=p.y*900.;vec2 g=v/p*px;float n=gr(g,1.3);float l=max(c.g,.0001);c+=n*cam*(.012+.085*sqrt(l))*vec3(.7,1.,.75);c=max(c,0.);}
      if(mx>0.)c=mix(c,texture2D(old,v).rgb,mx);
      gl_FragColor=vec4(c,1.);}`, { t: null, old: null, p: new THREE.Vector2(), T: 0, asp: 1, dark: 0, gain: 0, cam: 0, grain: 1, mx: 0, soft: 0, scr: 0, sq: null });
  m.uniforms.sq.value = Array.from({ length: 4 }, () => new THREE.Vector2()); return m;
}
// one picture handed over to the next
export function melter(w, see) { const cp = pass('uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}', { t: null }); let rt = null, k = 0, d = 1; const L = w.game.look; return { cut(s = 1.2) { if (!L.b || L.b.width < 8 || L.b.width !== L.w) return; if (!rt || rt.width !== L.b.width || rt.height !== L.b.height) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(L.b.width, L.b.height, { type: THREE.HalfFloatType, depthBuffer: false }); } cp.uniforms.t.value = L.b.texture; L.blit(cp, rt); L.r.setRenderTarget(null); see.uniforms.old.value = rt.texture; k = 1; d = s; L.keep = null; }, step(dt) { if (k > 0) k = Math.max(0, k - dt / d); see.uniforms.mx.value = k * k * (3 - 2 * k); }, off() { rt?.dispose(); see.uniforms.old.value = null; cp.dispose(); } }; }

// ---- surfaces that carry their own light. L: lamp, G: the glow
export const SL = 2, SG = 2;
export const LIGHT = () => ({ uL: { value: 1 }, uG: { value: .05 }, lampC: { value: new THREE.Color(1, .72, .44).multiplyScalar(3.0) }, glowC: { value: new THREE.Color(...GREEN) }, lampP: { value: new THREE.Vector3(4.7, 1.45, .8) }, T: { value: 0 }, push: { value: new THREE.Vector4(99, 0, 0, 0) }, mir: { value: 1 }, hs: { value: Array.from({ length: 6 }, () => new THREE.Vector4(99, 99, 99, .01)) }, core: { value: new THREE.Vector4(.1, .55, .35, 1.25) } });
const HEAD = `uniform float uL,uG,mir,T;uniform vec3 lampC,glowC,lampP;varying vec3 vP,vN;varying vec4 vB,vA;varying vec2 vU;${NOISE}${TBN}`;
const VERT = `attribute vec4 _bake,_att;uniform vec4 push;varying vec3 vP,vN;varying vec4 vB,vA;varying vec2 vU;
  void main(){vec3 q=position;{vec3 d=q-push.xyz;float l=length(d);float k=smoothstep(.95,.05,l)*push.w;q+=d/max(l,.05)*k*.22*vec3(1.,.5,1.);}vec4 P=modelMatrix*vec4(q,1.);vP=P.xyz;vN=mat3(modelMatrix)*normal;vB=_bake;vA=_att;vU=UVS;gl_Position=projectionMatrix*viewMatrix*P;}`;
const mk = (key, uvs, fs, u, o = {}) => { const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: VERT.replace('UVS', uvs), fragmentShader: HEAD + fs, ...o }); return m; };
// thin living sheets: light comes off the front, and through from the back
const SHEET = `vec4 b=vB*vB;float f=gl_FrontFacing?1.:-1.;vec2 El=(f>0.?b.xy:b.yx)*${SL.toFixed(1)},Eg=(f>0.?b.zw:b.wz)*${SG.toFixed(1)};vec3 N=normalize(vN)*f,V=normalize(cameraPosition-vP),Lv=normalize(lampP-vP);`;
export const petalMat = (u, tex) => mk('petal', 'uv', `uniform sampler2D pt;void main(){${SHEET}
    float g=vA.x,s=vA.y;vec4 t=texture2D(pt,vU);vec2 nt=(t.rg*2.-1.);float vein=1.-t.b;float bud=1.-smoothstep(.40,.52,g),old=smoothstep(.80,1.,g);
    vec3 n=bend(N,nt*vec2(1.,-1.)*(1.25-.6*bud+.5*old),vU,vP);float limb=smoothstep(.44,.70,s);
    float a=dot(n,Lv),a0=dot(N,Lv),m1=clamp(1.+(a-a0)*1.5,.35,1.9),m2=clamp(1.-(a-a0)*1.1,.5,1.6);
    vec3 al=mix(vec3(.60,.66,.30),vec3(.88,.885,.85),limb);al=mix(al,vec3(.70,.76,.46),bud*(.75-.25*s));al*=mix(vec3(1.),vec3(.70,.78,.50),vein*mix(.62,.34,limb)*(1.-.4*bud));
    float bl=n2(vU*31.+vA.z*50.)*.6+n2(vU*90.+vA.z*20.)*.4;al=mix(al,mix(vec3(.62,.47,.27),vec3(.32,.19,.09),smoothstep(.3,.75,bl+(g-.95)*2.)),old*(.75+.25*smoothstep(.3,.7,bl)));
    float tr=.46*(1.-.42*vein)*(1.-.35*bud)*(1.-.4*old);
    vec3 lamp=al*((1.-tr)*El.x*m1+tr*El.y*m2*mix(vec3(1.),vec3(1.04,.98,.80),.8));
    float rm=pow(1.-abs(dot(V,n)),3.);lamp+=El.x*rm*.16+El.x*.10*pow(max(dot(n,normalize(Lv+V)),0.),18.);
    // the light it makes itself: tissue between the veins makes it, and the veins stand a little darker
    float cell=.90+.2*n2(vU*420.);float slab=min(1./max(abs(dot(V,n)),.22),3.);float em=vA.w*1.2*(1.-.42*vein)*cell*mix(1.,slab,.34);vec3 glow=glowC*(em+dot(al,vec3(.33))*((1.-tr)*Eg.x*(1.+(n.y-N.y)*.5)+tr*Eg.y));
    gl_FragColor=vec4((lamp*lampC*uL+glow*uG)*mir,1.);}`, { ...u, pt: { value: tex } });
export const greenMat = (u, tex) => mk('green', 'uv', `uniform sampler2D lt;void main(){${SHEET}
    float g=vA.x,k=floor(vA.y*8.+.5),r=vA.z;vec3 n=N,al,;`.replace('al,;', 'al;') + `float tr=.30,sp=.10,vein=0.;
    if(k<2.){vec4 t=texture2D(lt,vU);vein=1.-t.b;n=bend(N,(t.rg*2.-1.)*vec2(1.,-1.)*.75,vU,vP);al=mix(vec3(.105,.185,.040),vec3(.20,.30,.075),smoothstep(.1,.7,g));al*=.78+.44*r;al=mix(al,al*vec3(1.6,1.5,1.9)+.02,vein*.55);al*=.88+.24*n2(vU*vec2(9.,14.)+r*40.);if(f<0.)al=mix(al,vec3(.26,.33,.19),.45);if(r>.93)al=mix(al,vec3(.38,.32,.07),.6);}
    else if(k<5.){al=vec3(.21,.29,.095)*(.85+.3*n2(vP.xy*30.));al=mix(al,vec3(.30,.19,.13),smoothstep(.55,.9,n2(vP.yz*5.))*.35);tr=.15;}else if(k<6.)al=vec3(.72,.76,.52);else if(k<7.){al=vec3(.74,.66,.36);tr=.05;}else{al=vec3(.36,.45,.15);tr=.1;sp=.35;}
    float a=dot(n,Lv),a0=dot(N,Lv),m1=clamp(1.+(a-a0)*1.7,.3,2.1),m2=clamp(1.-(a-a0),.5,1.6);
    vec3 lamp=al*(1.-tr)*El.x*m1+tr*El.y*m2*al*vec3(1.5,1.7,.6);vec3 hv=normalize(Lv+V);lamp+=El.x*m1*(sp*1.6*pow(max(dot(n,hv),0.),22.)+.10*pow(1.-abs(dot(V,n)),4.));
    float em=vA.w*1.2*(1.-.3*vein)*mix(1.,min(1./max(abs(dot(V,n)),.25),3.),.3);vec3 glow=glowC*(em+max(al.g,.10)*1.3*((1.-tr)*Eg.x*(1.+dot(n-N,vec3(0.,.8,.3)))+tr*Eg.y));
    gl_FragColor=vec4((lamp*lampC*uL+glow*uG)*mir,1.);}`, { ...u, lt: { value: tex } });
export const hairMat = (u) => mk('hair', 'vec2(0.)', `void main(){vec4 b=vB*vB;vec3 V=normalize(cameraPosition-vP),Lv=normalize(lampP-vP),H=normalize(vN);float s=1.-pow(abs(dot(H,normalize(Lv+V))),2.);float tip=smoothstep(.75,1.,vA.y);
    vec3 lamp=vec3(.80,.86,.70)*(b.x*.8+b.y*.4)*${SL.toFixed(1)}*(.35+.9*pow(s,6.));vec3 glow=glowC*(vA.w*.22+(b.z+b.w)*.5*${SG.toFixed(1)}*.30);gl_FragColor=vec4((lamp*(1.+tip*.8)*lampC*uL+glow*uG)*mir,1.);}`, u);
export const mirrorMat = (u) => mk('mirror', 'vec2(0.)', `void main(){${SHEET}vec3 al=vA.x<.5?mix(vec3(.62,.68,.36),vec3(.88,.885,.85),smoothstep(.44,.7,vA.y)):vec3(.13,.21,.05);float tr=.4;vec3 lamp=al*((1.-tr)*El.x+tr*El.y),glow=glowC*(vA.w*1.2+al.g*((1.-tr)*Eg.x+tr*Eg.y));
    float fr=.045+.9*pow(1.-abs(V.z),5.);gl_FragColor=vec4((lamp*lampC*uL+glow*uG)*fr*1.6,1.);}`, u);
// what a hand held up between the plant and the wall takes away
export const SHADE = `uniform vec4 hs[6],core;float held(vec3 P){vec3 c=core.xyz-P;float D=length(c);c/=D;float b=core.w/D,o=1.;for(int i=0;i<6;i++){vec3 h=hs[i].xyz-P;float l=length(h);h/=l;float a=hs[i].w/l;if(l<D){float th=acos(clamp(dot(c,h),-1.,1.));o*=1.-smoothstep(a+b,abs(a-b)*.6,th)*min(1.,a*a/(b*b)*1.2);}}return o;}`;
