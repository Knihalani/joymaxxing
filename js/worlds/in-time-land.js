// The land in Zipline: the measured hills of Rwanda, coloured the way imigongo is, in ridges of black, white, red, ochre and grey.
// Nothing is painted on by hand. One height, plus two zigzags, gives stripes round a hill, chevrons down a slope and diamonds on the flat.
import { THREE, V, min, max, abs, hypot, clamp, floor, sqrt, smooth, lerp, damp } from '../kit.js';
import { N as NOISE } from '../fx.js';
export const VX = 1.5, EXT = 4000, HUB = [226.5, -118.8], HOS = [-1500.8, -1714.3], HD = V(HOS[0] - HUB[0], 0, HOS[1] - HUB[1]), LEN = HD.length(); HD.normalize();
export const HR = V(-HD.z, 0, HD.x), SUN = V(-.94, .27, -.342).normalize();
export const INK = [.022, .015, .012], CHALK = [.80, .735, .60], BRICK = [.30, .052, .024], OCHRE = [.62, .285, .062], ASH = [.27, .235, .20], BLOOD = [.80, .012, .008];
const v3 = (a) => `vec3(${a.map((q) => q.toFixed(4)).join(',')})`;
export const CLAY = `${NOISE}
uniform vec3 S,Sk;uniform float T,hz;
#define INK ${v3(INK)}
#define CHALK ${v3(CHALK)}
#define BRICK ${v3(BRICK)}
#define OCHRE ${v3(OCHRE)}
#define ASH ${v3(ASH)}
float tri(float x){return abs(fract(x)-.5)*2.;}
float dtri(float x){return fract(x)<.5?-2.:2.;}
// the colour of the air in a direction, without the pattern
vec3 skyc(vec3 d){float r=acos(clamp(dot(d,Sk),-1.,1.));vec3 c=mix(vec3(1.02,.80,.47),vec3(.86,.50,.22),smoothstep(.05,.55,r));c=mix(c,vec3(.70,.42,.27),smoothstep(.45,1.25,r));return mix(c,vec3(.66,.475,.35),smoothstep(1.1,2.4,r));}
vec3 air(vec3 c,vec3 P){vec3 d=P-cameraPosition;float D=length(d);d/=max(D,1e-4);float k=1.-exp(-pow(D/hz,1.25));return mix(c,skyc(normalize(vec3(d.x,max(d.y,.02),d.z)))*.93,k*.96);}
// matte earth in a low sun: warm where it's lit, brown where it isn't
vec3 lit(vec3 c,vec3 n,float sh,float oc){float l=max(dot(n,S),0.);l=l*.78+.22*smoothstep(-.25,.5,dot(n,S));c*=vec3(2.75,2.05,1.28)*l*sh*mix(1.,oc,.45)+vec3(.42,.375,.44)*(.62+.38*n.y)*oc+vec3(.24,.13,.08)*max(-n.y*.5+.5,0.)*oc;return c;}
vec3 tone(vec3 c){return 1.-exp(-c*1.12);}
// the same, seen from somewhere: a rubbed shine towards the sun, and light round the edge of anything standing in front of it
vec3 lit(vec3 c,vec3 n,float sh,float oc,vec3 P,float g,float rm){vec3 v=normalize(cameraPosition-P);float bk=smoothstep(-.1,.95,dot(-v,S));vec3 r=lit(c,n,sh,oc)-c*vec3(.42,.375,.40)*(.62+.38*n.y)*oc*bk*(.30+.32*rm);r+=(c*.7+.05)*vec3(2.3,1.35,.62)*(g*pow(max(dot(n,normalize(v+S)),0.),22.)+1.7*rm*bk*pow(1.-max(dot(n,v),0.),2.6))*(.25+.75*sh)*oc;return tone(r);}
`;
// distances to the road and to the water, and what the sun reaches, worked out once from the map
const bake = (a) => {
  const H = new Float32Array(2048 * 2048), D = a.h.data, S = 2048; for (let i = 0; i < H.length; i++) H[i] = D[i] * .01 * VX;
  const at = (x, z) => { const u = clamp((x / EXT + .5) * S - .5, 0, S - 1.01), v = clamp((z / EXT + .5) * S - .5, 0, S - 1.01), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * S + i; return lerp(lerp(H[k], H[k + 1], f), lerp(H[k + S], H[k + S + 1], f), g); };
  // a level yard at each end
  for (const [x, z, r0, r1] of [[HOS[0] + HD.x * 3, HOS[1] + HD.z * 3, 15, 34], [HUB[0], HUB[1], 12, 28]]) { const u = (x / EXT + .5) * S - .5, v = (z / EXT + .5) * S - .5, h0 = at(x, z), R = Math.ceil(r1 / EXT * S) + 1; for (let j = floor(v) - R; j <= v + R; j++) for (let i = floor(u) - R; i <= u + R; i++) { const k = j * S + i; H[k] = lerp(h0, H[k], smooth(r0, r1, hypot(i - u, j - v) * EXT / S)); } }
  const M = new Uint8Array(S * S * 2), px = EXT / S, line = (p, ch, w, R) => { for (let q = 0; q < p.length - 2; q += 2) { const x0 = p[q], z0 = p[q + 1], dx = p[q + 2] - x0, dz = p[q + 3] - z0, l = dx * dx + dz * dz || 1e-6, a0 = max(0, floor((min(x0, x0 + dx) - R) / px + S / 2)), a1 = min(S - 1, (max(x0, x0 + dx) + R) / px + S / 2), b0 = max(0, floor((min(z0, z0 + dz) - R) / px + S / 2)), b1 = min(S - 1, (max(z0, z0 + dz) + R) / px + S / 2); for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) { const x = (i + .5 - S / 2) * px - x0, z = (j + .5 - S / 2) * px - z0, t = clamp((x * dx + z * dz) / l), d = hypot(x - dx * t, z - dz * t), k = (j * S + i) * 2 + ch, c = clamp(255 * (1 - (d - w + R * .25) / R), 0, 255); if (c > M[k]) M[k] = c; } } };
  line(a.map.road, 0, 0, 12); a.map.rivers.forEach((p) => line(p, 1, .5, 12));
  for (const p of a.map.lakes) { let z0 = 1e9, z1 = -1e9; for (let i = 1; i < p.length; i += 2) { z0 = min(z0, p[i]); z1 = max(z1, p[i]); } line([...p, p[0], p[1]], 1, .4, 12); for (let j = max(0, floor(z0 / px + S / 2)); j <= min(S - 1, z1 / px + S / 2); j++) { const z = (j + .5 - S / 2) * px, X = []; for (let i = 0; i < p.length; i += 2) { const n = (i + 2) % p.length, za = p[i + 1], zb = p[n + 1]; if (za > z !== zb > z) X.push(p[i] + (z - za) / (zb - za) * (p[n] - p[i])); } X.sort((q, r) => q - r); for (let q = 0; q + 1 < X.length; q += 2) for (let i = max(0, Math.ceil(X[q] / px + S / 2 - .5)); i <= min(S - 1, X[q + 1] / px + S / 2 - .5); i++) M[(j * S + i) * 2 + 1] = 255; } }
  const n = 512, e = EXT / n, B = new Float32Array(n * n * 4), hh = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) s += H[(j * 4 + y) * S + i * 4 + x]; hh[j * n + i] = s / 16; }
  const g = (i, j) => hh[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)], L = hypot(SUN.x, SUN.z), sx = SUN.x / L, sz = SUN.z / L, el = .17 * VX;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, h = hh[k]; let o = -9; for (let d = 1; d < 60; d *= 1.28) { const x = i + sx * d, y = j + sz * d, a0 = floor(x), b0 = floor(y), f = x - a0, q = y - b0; o = max(o, (lerp(lerp(g(a0, b0), g(a0 + 1, b0), f), lerp(g(a0, b0 + 1), g(a0 + 1, b0 + 1), f), q) - h - 1 - d * e * el * .62) / (d * e)); } let s = 0; for (const r of [2, 5, 11]) for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) s += max(0, (g(Math.round(i + x * r), Math.round(j + y * r)) - h) / (r * e)); B[k * 4] = (h * 4 + g(i + 1, j) + g(i - 1, j) + g(i, j + 1) + g(i, j - 1)) / 8; B[k * 4 + 1] = clamp(1 - o / .055); B[k * 4 + 2] = clamp(1.06 - s / 24 * 1.9, .25, 1); }
  return a.done = { H, at, M, B };
};
export const land = (w, a) => {
  const { H, at, M, B } = a.done || bake(a), tx = (d, n, f, t) => { const q = new THREE.DataTexture(d, n, n, f, t); q.minFilter = q.magFilter = THREE.LinearFilter; q.needsUpdate = true; return q; };
  const U = { T: w.T, S: { value: SUN }, Sk: { value: SUN.clone() }, hz: { value: 620 }, ht: { value: tx(H, 2048, THREE.RedFormat, THREE.FloatType) }, mp: { value: tx(M, 2048, THREE.RGFormat, THREE.UnsignedByteType) }, bl: { value: tx(B, 512, THREE.RGBAFormat, THREE.FloatType) }, pl: { value: new THREE.Vector4(0, 0, 0, 0) }, tg: { value: new THREE.Vector4(HOS[0], HOS[1], 0, 0) }, wd: { value: new THREE.Vector4(0, 0, 0, 0) }, yd: { value: new THREE.Vector4(HOS[0] + HD.x * 3, HOS[1] + HD.z * 3, HUB[0], HUB[1]) } };
  const HGT = `uniform sampler2D ht,mp,bl;float hgt(vec2 p){float y=texture2D(ht,p/${EXT}.+.5).r;vec2 q=abs(p);float o=smoothstep(1950.,2130.,max(q.x,q.y));if(o<=0.)return y;return mix(y,22.+34.*(1.-abs(n2(p*.0042+4.)*2.-1.))+8.*n2(p*.011+9.),o);}`;
  const hd = `vec2(${HD.x.toFixed(4)},${HD.z.toFixed(4)})`, hr = `vec2(${(-HD.z).toFixed(4)},${HD.x.toFixed(4)})`;
  const FS = `${CLAY}${HGT}varying vec3 P;uniform vec2 O;uniform float C,IN;uniform vec4 pl,tg,yd;
    // eight ridges to a band; which colour each one is
    vec3 base(float b){float r=h1(vec2(b,3.7));return r<.36?BRICK:r<.58?OCHRE:r<.76?INK*2.2:r<.88?ASH:BRICK*.55;}
    vec3 ridge(float i){float b=floor(i/8.),k=i-b*8.;vec3 c=base(b);float r=h1(vec2(b,9.1));if(r<.34)return mod(k,2.)<.5?(k==4.?c:CHALK):INK;if(k<1.)return CHALK;if(k<2.)return INK;if(k>6.)return r<.7?INK:c;return c;}
    vec3 bandc(float b){vec3 c=base(b);float r=h1(vec2(b,9.1));return r<.34?(CHALK*3.+INK*4.+c)/8.:(CHALK+INK*(r<.7?2.:1.)+c*(r<.7?5.:6.))/8.;}
    void main(){vec2 q=abs(P.xz-O);if(max(q.x,q.y)<IN)discard;vec2 uv=P.xz/${EXT}.+.5;float D=length(P-cameraPosition),e=2.;vec3 n=normalize(vec3(hgt(P.xz-vec2(e,0.))-hgt(P.xz+vec2(e,0.)),2.*e,hgt(P.xz-vec2(0.,e))-hgt(P.xz+vec2(0.,e))));
      vec4 b=texture2D(bl,uv);vec2 m=texture2D(mp,uv).rg;float out_=smoothstep(1940.,2000.,max(abs(P.x),abs(P.z)));b=mix(b,vec4(P.y,1.,.9,0.),out_);m*=1.-out_;
      float e2=9.;vec2 gh=vec2(texture2D(bl,uv+vec2(e2/${EXT}.,0.)).r-texture2D(bl,uv-vec2(e2/${EXT}.,0.)).r,texture2D(bl,uv+vec2(0.,e2/${EXT}.)).r-texture2D(bl,uv-vec2(0.,e2/${EXT}.)).r)/(2.*e2);
      const float L=26.,A=4.;const mat2 R=mat2(.8,.6,-.6,.8);vec2 g=R*P.xz/L;g+=(vec2(n2(P.xz*.16),n2(P.xz*.16+40.))-.5)*.035;float f=b.r*.80+A*(tri(g.x)+tri(g.y));vec2 gf=gh*.80+(vec2(dtri(g.x),dtri(g.y))*A/L)*R;
      float yr=min(length(P.xz-yd.xy)-15.,length(P.xz-yd.zw)-12.),yaw=max(fwidth(yr),.01),yw=smoothstep(yaw,-yaw,yr);
      float fw=max(fwidth(f),1e-4),i=floor(f),x=f-i,aw=clamp(fw,.03,1.);vec3 c=mix(ridge(i),ridge(i+1.),smoothstep(1.-aw,1.,x));float bi=floor(f/8.),bx=f/8.-bi,bw=clamp(fw/8.,.01,1.);vec3 cb=mix(bandc(bi),bandc(bi+1.),smoothstep(1.-bw,1.,bx));c=mix(c,cb,smoothstep(.55,1.3,fw));
      // from further off the same hills carry the same pattern, four times the size
      vec2 g4=g*.25+.13;float F=b.r*.20+A*(tri(g4.x)+tri(g4.y))+40.,Fw=max(fwidth(F),1e-4),Fi=floor(F),Fx=F-Fi,FA=clamp(Fw,.03,1.),Fb=floor(F/8.),Fy=F/8.-Fb,FB=clamp(Fw/8.,.01,1.),far=smoothstep(-.16,.16,(D-300.)/420.+(n2(P.xz*.035)-.5)*.5);if(far>0.){vec3 C2=mix(ridge(Fi),ridge(Fi+1.),smoothstep(1.-FA,1.,Fx));C2=mix(C2,mix(bandc(Fb),bandc(Fb+1.),smoothstep(1.-FB,1.,Fy)),smoothstep(.5,1.2,Fw));c=mix(c,C2,far);}
      float rk=1.-smoothstep(.22,.62,fw),pr=x*2.-1.;float gr=smoothstep(.62,1.,abs(pr))*rk;vec2 gd=normalize(gf+1e-5);n=normalize(n+vec3(gd.x,0.,gd.y)*pr*abs(pr)*.62*rk);float oc=b.b*(1.-.55*gr);if(far>0.){float y=Fx*2.-1.,k=far*(1.-smoothstep(.22,.62,Fw));vec2 G2=normalize(gh*.20+(vec2(dtri(g4.x),dtri(g4.y))*A/L*.25)*R+1e-5);n=normalize(n+vec3(G2.x,0.,G2.y)*y*abs(y)*.55*k);oc*=1.-.45*smoothstep(.66,1.,abs(y))*k;}
      // small ridges, once you're down among them
      {float nk=smoothstep(34.,10.,D);if(nk>0.){float f2=f*7.+.5*n2(P.xz*1.3),w2=fwidth(f2),y=fract(f2)*2.-1.,k2=nk*(1.-smoothstep(.25,.7,w2));n=normalize(n+vec3(gd.x,0.,gd.y)*y*abs(y)*.34*k2);oc*=1.-.30*smoothstep(.6,1.,abs(y))*k2;c*=1.+(.16*n2(P.xz*2.7)-.08)*nk;}}
      // water: a river is drawn as a zigzag, chalk on ink
      {float d=(m.y-.75)*12.,wf=max(fwidth(d),.02);float in_=smoothstep(-wf,wf,d);if(in_>0.){float z=P.x*.16+2.6*tri(P.z*.09);float zf=fwidth(z);float s=abs(fract(z)-.5);vec3 wc=mix(mix(INK*1.6,ASH,.25),CHALK*.86,smoothstep(.16+zf,.16-zf,s)*(1.-smoothstep(.3,.8,zf))+.32*smoothstep(.3,.8,zf));wc=mix(CHALK,wc,smoothstep(1.,1.+wf*1.5,d*3.));c=mix(c,wc,in_);n=normalize(mix(n,vec3(0.,1.,0.),in_*.8));oc=mix(oc,1.,in_);}}
      // the road: pale earth between two dark edges
      {float d=(1.-m.x)*12.-3.,wf=max(fwidth(d),.02),wd=max(1.5,wf*1.1);float ed=smoothstep(wd+.9+wf,wd+.9-wf,d),rd=smoothstep(wd+wf,wd-wf,d);float k=1.-yw;c=mix(c,INK*1.5,ed*k*.95);c=mix(c,vec3(.98,.70,.40),rd*k);n=normalize(mix(n,normalize(n+vec3(0.,.9,0.)),ed*k));oc=mix(oc,max(oc,.95),ed*k);}
      // a yard: swept earth in diamonds
      if(yw>0.){vec2 pc=P.xz-(length(P.xz-yd.xy)<40.?yd.xy:yd.zw),h=vec2(dot(pc,${hd}),dot(pc,${hr}))/3.6;float yf=9.*(tri(h.x)+tri(h.y)),yww=fwidth(yf),yi=floor(yf),yx=yf-yi,k=1.-smoothstep(.10,.30,yww);vec3 yc=mix(vec3(.27,.115,.050),vec3(.44,.215,.092),mix(mod(yi,2.),mod(yi+1.,2.),smoothstep(1.-clamp(yww*1.4,.02,1.),1.,yx)))*(.93+.14*n2(P.xz*3.));float y2=yx*2.-1.;vec2 yg=normalize(${hd}*dtri(h.x)+${hr}*dtri(h.y));vec3 yn=normalize(vec3(0.,1.,0.)+vec3(yg.x,0.,yg.y)*y2*abs(y2)*.34*k);yc*=1.-.30*smoothstep(.7,1.,abs(y2))*k;yc=mix(yc,vec3(.355,.165,.071),smoothstep(.10,.30,yww));
        // where the box has to land
        {vec2 t=P.xz-tg.xy;float r=(abs(dot(t,${hd}))+abs(dot(t,${hr})))/max(tg.z,.01),rw=max(fwidth(r),.004);if(tg.z>0.&&r<1.08){float s=r*4.,sw=rw*4.,si=floor(s),sx=s-si;vec3 tc=mod(si,2.)<.5?CHALK:INK*1.4,t2=mod(si,2.)<.5?INK*1.4:CHALK;tc=mix(tc,t2,smoothstep(1.-sw,1.,sx));yc=mix(yc,tc,smoothstep(1.+rw,1.-rw,r));yc*=1.-.35*smoothstep(.72,1.,abs(sx*2.-1.));}}
        c=mix(c,yc,yw);n=normalize(mix(n,yn,yw));oc=mix(oc,1.,yw);b.g=mix(b.g,1.,yw);}
      if(yr>-.1&&yr<2.6){float s=yr/.85,sw=yaw/.85;vec3 rc=mix(CHALK,INK*1.4,smoothstep(1.-sw,1.+sw*.0+1e-4,s));float in2=smoothstep(2.+sw,2.-sw,s)*smoothstep(-sw,sw,s);float yy=fract(s)*2.-1.;c=mix(c,rc*(1.-.35*smoothstep(.7,1.,abs(yy))),in2);oc=mix(oc,1.,in2);b.g=mix(b.g,1.,in2);n=normalize(mix(n,vec3(0.,1.,0.),in2*.8));}
      // the plane's own shadow
      float sh=b.g;{vec2 t=P.xz-pl.xy;float cs=cos(pl.z),sn=sin(pl.z);t=vec2(t.x*cs-t.y*sn,t.x*sn+t.y*cs)/max(pl.w,.001);if(pl.w>0.&&dot(t,t)<1.4){float sf=.05;float wg=smoothstep(sf,-sf,max(abs(t.x)-.5,abs(t.y+.02)-.075)),bd=smoothstep(sf,-sf,max(abs(t.x)-.055,abs(t.y)-.42)),tl=smoothstep(sf,-sf,max(abs(t.x)-.17,abs(t.y+.36)-.045));sh*=1.-.92*max(wg,max(bd,tl));}}
      gl_FragColor=vec4(air(lit(c,n,sh,oc,P,.55,.10),P),1.);}`;
  const ground = new THREE.ShaderMaterial({ uniforms: U, vertexShader: `${CLAY}${HGT}uniform vec2 O;uniform float C;varying vec3 P;void main(){vec3 p=position*C;p.xz+=O;p.y=hgt(p.xz)-(C-1.)*.05;P=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: FS });
  const lev = [], GN = w.game.coarse ? 96 : 144, gg = new THREE.PlaneGeometry(GN, GN, GN, GN).rotateX(-Math.PI / 2); for (let l = 0; l < 6; l++) { const C = 2 ** l * (w.game.coarse ? 1.5 : 1), m = new THREE.Mesh(gg, ground.clone()); Object.assign(m.material.uniforms, U, { C: { value: C }, O: { value: new THREE.Vector2() }, IN: { value: l ? (GN / 4 - 1.5) * C : -1 } }); m.frustumCulled = false; w.scene.add(m); lev.push([m, C]); }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 q;void main(){q=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}', fragmentShader: `${CLAY}varying vec3 q;void main(){vec3 d=normalize(q);vec3 X=normalize(cross(Sk,vec3(0.,1.,0.))),Y=cross(X,Sk);float r=acos(clamp(dot(d,Sk),-1.,1.)),a=atan(dot(d,Y),dot(d,X))/6.28318;vec3 c=skyc(d);
      // the sun, in rings, and the rings go out over the whole sky in points
      float R=.115,pts=24.;float z=tri(a*pts+.25)*smoothstep(R*1.02,R*2.2,r);float f=(r-R)*15.+z*1.25+.05*n2(d.xz*9.);float fw=max(fwidth(r)*15.,1e-4)*1.4;
      if(r<R){float s=r/R*5.,sw=fwidth(r)/R*6.5,si=floor(s),x=s-si;vec3 su=vec3(1.18,.98,.66);c=mix(su*(mod(si,2.)<.5?1.:.90),su*(mod(si,2.)<.5?.90:1.),smoothstep(1.-sw,1.,x));c*=1.-.10*smoothstep(.7,1.,abs(x*2.-1.));}
      else{float i=floor(f),x=f-i;vec3 k0=vec3(1.),k1=vec3(1.);float near=smoothstep(11.,1.,i);
        for(int j=0;j<2;j++){float ii=i+float(j);float h=mod(ii,3.);vec3 k=h<.5?vec3(1.05,1.03,1.):h<1.5?mix(vec3(.93,.88,.84),vec3(.92,.60,.42),smoothstep(12.,1.,ii)):vec3(.985,.95,.92);if(ii<.5)k=vec3(.62,.20,.10);if(j==0)k0=k;else k1=k;}
        c*=mix(k0,k1,smoothstep(1.-fw,1.,x));float y=x*2.-1.;c*=1.-(.10+.10*near)*smoothstep(.72,1.,abs(y))-.05*y;}
      c=mix(c,skyc(normalize(vec3(d.x,max(d.y,.02),d.z)))*.93,smoothstep(-.045,-.10,d.y)*.8);gl_FragColor=vec4(c,1.);}` })); sky.frustumCulled = false; sky.renderOrder = 9; w.scene.add(sky);
  return { U, at, follow: (x, z) => { for (const [m, C] of lev) m.material.uniforms.O.value.set(Math.round(x / C / 2) * C * 2, Math.round(z / C / 2) * C * 2); } };
};
