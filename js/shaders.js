// All GLSL for the garden. The terrain function H() is mirrored in terrain.js.

const HEAD = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime, uDawn, uExp, uWind;
uniform vec3 uSun;
`;

const TERRAIN = `
float pathX(float z){ return sin(z*.052)*5.2 + sin(z*.021+1.3)*3.4; }
float H(vec2 p){
  float d=abs(p.x-pathX(p.y));
  float y=7.5*clamp(1.+p.y/146.,-.4,1.25)+.45;
  y-=max(-146.-p.y,0.)*.13;
  float in_=smoothstep(-158.,-100.,p.y);
  y+=smoothstep(8.,46.,d)*7.*in_;
  float roll=.42*sin(p.x*.17+1.)*cos(p.y*.13)+.22*sin(p.x*.37+p.y*.29);
  return y+roll*smoothstep(.6,5.,d)*(.25+.75*in_);
}`;

const NOISE = `
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }
`;

const SKY = `
vec3 skyBase(vec3 d){
  float y=max(d.y,0.);
  float s=max(dot(normalize(vec2(d.x,d.z)+1e-5),normalize(uSun.xz)),0.);
  vec3 night=mix(vec3(.013,.062,.092),vec3(.0016,.0062,.022),1.-exp(-y*5.2));
  night+=vec3(.014,.052,.040)*pow(s,5.)*exp(-y*8.);
  vec3 pre=mix(mix(vec3(.085,.105,.215),vec3(.62,.235,.20),pow(s,3.)),vec3(.022,.045,.135),1.-exp(-y*4.2));
  vec3 mor=mix(mix(vec3(.62,.50,.50),vec3(1.35,.70,.30),pow(s,4.)),vec3(.13,.33,.62),1.-exp(-y*3.2));
  vec3 c=mix(night,pre,smoothstep(.08,.74,uDawn));
  return mix(c,mor,smoothstep(.72,1.,uDawn));
}
vec3 tone(vec3 c){ c*=uExp; c=1.-exp(-c*mix(1.12,1.35,uDawn)); return pow(c,vec3(.4545)); }
vec3 fog(vec3 c,vec3 wp){
  vec3 v=wp-uCam; float d=length(v);
  float low=exp(-max(wp.y-.5,0.)*.10);
  float f=1.-exp(-pow(d*mix(.0092,.0115,uDawn),1.5)*(.5+.75*low));
  vec3 fd=normalize(vec3(v.x,max(v.y,0.)*.4+.02*d,v.z));
  return mix(c,skyBase(fd)*.92,clamp(f,0.,1.));
}`;

const LIGHTS = `
#define NL 7
uniform vec4 uLp[NL]; uniform vec3 uLc[NL];
vec3 glow(vec3 p){ vec3 s=vec3(0); for(int i=0;i<NL;i++){ vec3 v=uLp[i].xyz-p; float q=dot(v,v);
  s+=uLc[i]*uLp[i].w/(1.+q*.55+q*q*.045); } return s; }
`;

const v = (body) => HEAD + body;

export const ground = [v(`${TERRAIN}
in vec2 aP; out vec3 vW; out vec3 vN;
void main(){ float e=.25; float h=H(aP); vW=vec3(aP.x,h,aP.y);
  vN=normalize(vec3(h-H(aP+vec2(e,0)),e,h-H(aP+vec2(0,e)))); gl_Position=uVP*vec4(vW,1); }`),
v(`${NOISE}${SKY}${LIGHTS}
in vec3 vW; in vec3 vN; out vec4 o;
float pathX(float z){ return sin(z*.052)*5.2 + sin(z*.021+1.3)*3.4; }
void main(){
  vec3 n=normalize(vN);
  float d=abs(vW.x-pathX(vW.z));
  float nz=vn(vW.xz*2.3), n2=vn(vW.xz*9.);
  float path=1.-smoothstep(.55,1.35,d+nz*.55-.2);
  float shore=smoothstep(-139.,-146.,vW.z+nz*3.);
  path=max(path,shore);
  vec3 grass=mix(vec3(.006,.017,.014),vec3(.012,.034,.024),nz);
  vec3 grassD=mix(vec3(.028,.055,.012),vec3(.085,.115,.024),nz);
  vec3 sand=mix(vec3(.035,.055,.058),vec3(.060,.085,.082),n2);
  vec3 sandD=mix(vec3(.30,.22,.15),vec3(.46,.35,.23),n2);
  float day=smoothstep(.45,1.,uDawn);
  vec3 alb=mix(mix(grass,grassD,day),mix(sand,sandD,day),path);
  float moon=max(dot(n,normalize(vec3(-.5,.62,-.5))),0.);
  float sun=max(dot(n,normalize(uSun+vec3(0,.12,0))),0.);
  vec3 c=alb*(.45+moon*.75)+alb*vec3(2.2,1.2,.6)*sun*day*2.;
  c+=glow(vW)*mix(vec3(.028,.05,.036),vec3(.12,.12,.10),path)*(.6+.6*n2)*(1.-.55*day);
  o=vec4(tone(fog(c,vW))+(hash(gl_FragCoord.xy)-.5)/200.,1);
}`)];

export const grass = [v(`${TERRAIN}${LIGHTS}
in vec2 aV; in vec4 aS; // aV: side, height. aS: tile xy, random, random
uniform vec4 uTile; uniform vec4 uFly;
out vec3 vC; out vec3 vW; out float vH;
void main(){
  float R=uTile.z;
  vec2 b=mod(aS.xy*2.*R-uTile.xy+R,2.*R)-R+uTile.xy;
  float d=abs(b.x-pathX(b.y));
  vec3 g=vec3(b.x,H(b),b.y);
  float far=length(b-uTile.xy)/R;
  float clump=sin(b.x*.9+sin(b.y*.7)*2.)*.5+.5;
  float ht=(.22+.30*aS.z+.24*clump)*smoothstep(.62,2.1,d+aS.w*.5)*(1.-smoothstep(.72,1.,far))*smoothstep(-146.,-134.,b.y);
  float cd=length(g-uCam); ht*=smoothstep(.5,1.8,cd);
  float a=aS.w*6.283;
  vec2 dir=vec2(cos(a),sin(a));
  vec2 w=vec2(sin(b.x*.35+uTime*1.1+b.y*.22),cos(b.y*.31+uTime*.9))*.5
        +vec2(sin(uTime*2.7+aS.z*9.+b.x)*.22);
  float gust=.55+.45*sin(b.x*.09-uTime*.55+sin(b.y*.07)*2.);
  vec2 lean=dir*.32+w*uWind*gust*.62;
  vec2 fv=b-uFly.xz; float fq=dot(fv,fv);
  lean+=normalize(fv+1e-4)*1.5*exp(-fq*.8)*exp(-max(uFly.y-g.y-.4,0.)*1.2);
  float t=aV.y;
  float wd=(.0085+.007*aS.z+cd*.0013)*(1.-t*.92);
  vec3 p=g+vec3(-dir.y,0,dir.x)*aV.x*wd;
  p.xz+=lean*t*t*ht; p.y+=t*ht*(1.-.22*dot(lean,lean)*t);
  float day=smoothstep(.4,1.,uDawn);
  vec3 root=mix(vec3(.003,.010,.010),vec3(.030,.062,.014),day);
  vec3 tip=mix(mix(vec3(.012,.058,.050),vec3(.030,.100,.066),aS.z),mix(vec3(.17,.27,.045),vec3(.42,.40,.09),aS.z),day);
  vec3 c=mix(root,tip,t*t*.85+t*.15);
  c*=.75+.5*gust;
  float fl=step(mix(.978,.945,day),aS.w)*smoothstep(.62,.8,t);
  c=mix(c,mix(vec3(.24,.42,.50),aS.z>.6?vec3(1.0,.42,.40):aS.z>.3?vec3(1.,.92,.75):vec3(.72,.52,1.),day),fl);
  vec3 vd=normalize(p-uCam);
  c+=vec3(1.0,.52,.16)*day*t*pow(max(dot(vd,normalize(uSun)),0.),5.)*.8;
  c+=glow(p)*mix(vec3(.02,.04,.03),vec3(.17,.23,.17),t)*(1.-.6*day);
  vC=c; vW=p; gl_Position=uVP*vec4(p,1);
}`),
v(`${NOISE}${SKY}
in vec3 vC; in vec3 vW; out vec4 o;
void main(){ o=vec4(tone(fog(vC,vW)),1); }`)];

export const flora = [v(`
in vec3 aP,aN,aC; in vec4 aM; in vec3 aPv,aAx; in float aCl;
// aM: glow, along-petal, delay, twinkle
uniform vec4 uAt; uniform vec2 uRot; uniform float uB, uSc;
out vec3 vC,vN,vW; out vec3 vG;
vec3 rot(vec3 v,vec3 k,float a){ float c=cos(a),s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); }
void main(){
  vec3 p=aP,n=aN; float b=1.;
  if(aCl>=0.){
    b=clamp(uB*(1.+aM.z)-aM.z,0.,1.); b=b*b*(3.-2.*b); b+=sin(b*3.1416)*.10;
    vec3 q=p-aPv; float a=aCl*(1.-b);
    if(dot(aAx,aAx)>.1){ q=rot(q,aAx,a); n=rot(n,aAx,a); }
    p=aPv+q*mix(.40,1.,b);
  }
  p*=uSc*(.86+.14*uB);
  float h=max(p.y,0.);
  float w=uWind*h*h*.018;
  p.xz+=vec2(sin(uTime*.9+uAt.x+p.y*.5),cos(uTime*.7+uAt.z))*w;
  p+=n*sin(uTime*1.7+p.x*5.+p.y*4.)*.004*aM.y*uWind;
  p=vec3(p.x*uRot.x-p.z*uRot.y,p.y,p.x*uRot.y+p.z*uRot.x);
  vN=vec3(n.x*uRot.x-n.z*uRot.y,n.y,n.x*uRot.y+n.z*uRot.x);
  vW=p+uAt.xyz; vC=aC;
  float tw=mix(1.,.45+.75*pow(.5+.5*sin(uTime*2.1+aM.w*40.),3.),step(.001,aM.w));
  vG=aC*aM.x*tw*(.10+.055*sin(uTime*1.5+uAt.z)+uB*1.02);
  gl_Position=uVP*vec4(vW,1);
}`),
v(`${NOISE}${SKY}${LIGHTS}
in vec3 vC,vN,vW; in vec3 vG; out vec4 o;
void main(){
  vec3 n=normalize(gl_FrontFacing?vN:-vN), e=normalize(uCam-vW);
  float day=smoothstep(.4,1.,uDawn);
  float m=max(dot(n,normalize(vec3(-.5,.62,.35))),0.), fr=pow(1.-abs(dot(n,e)),2.5);
  vec3 L=normalize(uSun+vec3(0,.25,0));
  vec3 c=vC*(vec3(.030,.062,.080)+vec3(.07,.12,.14)*m);
  c+=vC*day*(vec3(.30,.33,.38)+vec3(1.5,.95,.55)*(max(dot(n,L),0.)+.55*max(dot(-n,L),0.)));
  c+=vC*glow(vW+n*.25)*.07;
  float sh=.5+.5*dot(n,normalize(vec3(-.35,.75,.55)));
  c+=vG*(.20+.62*sh*sh+.70*fr)*(1.-.55*day);
  c+=vec3(.05,.11,.12)*fr*(.35+day);
  o=vec4(tone(fog(c,vW)),1);
}`)];

export const willow = [v(`
in vec2 aV; in vec4 aA; in vec4 aB; // aA: root xyz, length. aB: drift xz, seed, width
out vec3 vW; out float vT; out float vS;
void main(){
  float t=aV.y; vec3 p=aA.xyz;
  p.y-=t*aA.w; p.xz+=aB.xy*(1.-exp(-t*3.))*1.1;
  float s=sin(uTime*.7+aB.z*6.+p.x*.2)*.5+sin(uTime*1.3+aB.z*20.)*.2;
  p.xz+=vec2(s,s*.6)*t*t*uWind*.8;
  vec3 e=normalize(uCam-p); vec3 r=normalize(cross(vec3(0,1,0),e));
  float leaf=.55+.45*abs(sin(t*26.+aB.z*30.));
  p+=r*aV.x*aB.w*leaf*(1.-t*.55)*(1.+length(uCam-p)*.012);
  vW=p; vT=t; vS=aB.z; gl_Position=uVP*vec4(p,1);
}`),
v(`${NOISE}${SKY}
in vec3 vW; in float vT; in float vS; out vec4 o;
void main(){ float day=smoothstep(.45,1.,uDawn);
  vec3 c=mix(vec3(.003,.014,.017),vec3(.011,.040,.040),vT*.6+vS*.4);
  c=mix(c,mix(vec3(.07,.11,.02),vec3(.34,.33,.07),vT*.5+vS*.5),day);
  vec3 vd=normalize(vW-uCam); c+=vec3(1.,.5,.15)*day*pow(max(dot(vd,uSun),0.),6.)*.6;
  o=vec4(tone(fog(c,vW)),1); }`)];

const RIDGE = `
float ridge(float a,float s,float f){ return fbm(vec2(a*f+s*17.,s*3.7)); }
vec3 heavens(vec3 d,float detail){
  vec3 c=skyBase(d);
  float night=1.-smoothstep(.25,.85,uDawn);
  if(detail>.5&&night>.01){
    vec3 ax=normalize(vec3(.62,.42,.30)); float b=dot(d,ax);
    vec2 q=vec2(atan(d.x,-d.z)*2.4,d.y*4.); float w=fbm(q*1.7+3.);
    float band=exp(-pow((b+(w-.5)*.22)*3.4,2.));
    float dust=smoothstep(.36,.72,fbm(q*3.1+11.));
    c+=band*(vec3(.020,.050,.066)*(.4+w)+vec3(.046,.034,.036)*band*band)*(1.-.72*dust)*smoothstep(.03,.4,d.y)*night*1.35;
  }
  float cl=fbm(vec2(atan(d.x,-d.z)*3.+uTime*.004,d.y*17.));
  float cb=smoothstep(.50,.80,cl)*smoothstep(.02,.10,d.y)*(1.-smoothstep(.20,.46,d.y));
  vec2 sd=normalize(vec2(d.x,d.z)); float s=max(dot(sd,normalize(uSun.xz)),0.);
  vec3 lit=mix(vec3(.010,.030,.042),vec3(1.5,.52,.32)*(.25+.9*s*s),smoothstep(.25,.95,uDawn));
  c=mix(c,lit,cb*mix(.35,.75,uDawn));
  float sd3=max(dot(d,uSun),0.); float up=smoothstep(.80,1.,uDawn);
  c+=vec3(1.5,.62,.22)*pow(sd3,18.)*.5*smoothstep(.35,1.,uDawn);
  c+=vec3(1.8,1.1,.55)*pow(sd3,180.)*up;
  c+=vec3(9.,6.2,3.4)*smoothstep(.99905,.99935,sd3)*up;
  return c;
}
vec3 mountains(vec3 c,vec3 d){
  float a=atan(d.x,-d.z);
  float valley=1.-.62*exp(-pow((a-atan(uSun.x,-uSun.z))*2.6,2.));
  vec3 hz=skyBase(vec3(d.x,.015,d.z));
  float h1=(.060+.235*ridge(a,1.,3.1))*valley, h2=(.020+.150*ridge(a,2.,5.))*valley, h3=(.002+.070*ridge(a,5.,9.))*(.35+.65*valley);
  float e=.0016;
  float day=smoothstep(.5,1.,uDawn);
  vec3 dk=mix(vec3(.0035,.013,.020),vec3(.06,.075,.11),day);
  float snow=smoothstep(.55,1.,d.y/max(h1,.001))*(.5+.5*vn(vec2(a*90.,d.y*130.)));
  c=mix(c,mix(hz,dk,.36)+snow*mix(vec3(.018,.034,.042),vec3(.55,.26,.20),smoothstep(.3,.9,uDawn))*.55,smoothstep(h1+e,h1-e,d.y));
  c=mix(c,mix(hz,dk,.60),smoothstep(h2+e,h2-e,d.y));
  c=mix(c,mix(hz,dk,.80),smoothstep(h3+e,h3-e,d.y));
  c+=hz*.30*exp(-max(d.y,0.)*70.);
  return c;
}`;

export const sky = [v(`
in vec2 aP; uniform mat4 uIVP; out vec3 vD;
void main(){ vec4 f=uIVP*vec4(aP,1,1); vD=f.xyz/f.w-uCam; gl_Position=vec4(aP,.99999,1); }`),
v(`${NOISE}${SKY}${RIDGE}
in vec3 vD; out vec4 o; uniform vec3 uMoon;
void main(){
  vec3 d=normalize(vD);
  vec3 c=heavens(d,1.);
  float md=dot(d,uMoon); float nt=1.-smoothstep(.45,.95,uDawn)*.86;
  c+=vec3(.05,.095,.105)*pow(max(md,0.),60.)*nt+vec3(.10,.16,.16)*pow(max(md,0.),700.)*nt;
  if(md>.9985){
    vec3 r=normalize(cross(vec3(0,1,0),uMoon)),u=cross(uMoon,r);
    vec2 q=vec2(dot(d,r),dot(d,u))/.0392; float rr=dot(q,q);
    if(rr<1.){ vec3 n=vec3(q,sqrt(1.-rr)); float lit=smoothstep(-.10,.55,dot(n,normalize(vec3(.75,.25,.42))));
      float cr=.72+.42*fbm(q*2.6+4.)-.22*smoothstep(.5,.66,fbm(q*1.5+9.));
      c=mix(c,vec3(1.30,1.22,1.02)*cr*lit*nt+c*.65,smoothstep(1.,.93,rr)); }
  }
  c=mountains(c,d);
  o=vec4(tone(c)+(hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)/160.,1);
}`)];

export const lake = [v(`
in vec2 aP; out vec3 vW; void main(){ vW=vec3(aP.x*900.,.0,-138.-aP.y*1100.); gl_Position=uVP*vec4(vW,1); }`),
v(`${NOISE}${SKY}${RIDGE}
in vec3 vW; out vec4 o; uniform vec3 uMoon;
void main(){
  vec3 v=vW-uCam; float dist=length(v); vec3 d=v/dist;
  vec2 p=vW.xz; float k=1./(1.+dist*.012);
  vec2 g=vec2(vn(p*vec2(.55,1.5)+uTime*.35)-vn(p*vec2(.6,1.7)-uTime*.3+9.),vn(p*vec2(.5,1.9)+vec2(4.,uTime*.4))-.5);
  vec3 n=normalize(vec3(g.x*.10*k,1.,g.y*.17*k));
  vec3 r=reflect(d,n); r.y=abs(r.y)+.002; r=normalize(r);
  vec3 c=mountains(heavens(r,0.),r);
  float fr=.32+.68*pow(1.-max(dot(-d,n),0.),4.);
  c=mix(mix(vec3(.004,.016,.022),vec3(.05,.13,.17),smoothstep(.5,1.,uDawn)),c,fr);
  float ms=max(dot(r,uMoon),0.);
  c+=vec3(.55,.68,.62)*(pow(ms,420.)*1.6+pow(ms,60.)*.10)*(1.-smoothstep(.5,1.,uDawn));
  vec2 sp=floor(p*vec2(1.6,.5)); float h=hash(sp);
  c+=vec3(.35,.5,.5)*step(.9955,h)*(.5+.5*sin(uTime*1.3+h*900.))*(1.-smoothstep(.2,.7,uDawn))*k*1.6;
  o=vec4(tone(fog(c,uCam+v*.45))+(hash(gl_FragCoord.xy)-.5)/170.,1);
}`)];

export const stars = [v(`
in vec4 aD; in float aK; uniform float uPx; out vec3 vC;
void main(){ gl_Position=uVP*vec4(uCam+aD.xyz*700.,1);
  float tw=.72+.28*sin(uTime*(1.+fract(aK*7.)*2.6)+aK*90.);
  float a=(1.-smoothstep(.12,.72,uDawn))*smoothstep(.10,.30,aD.y)*tw*uExp;
  gl_PointSize=max(1.2,aD.w*uPx);
  vC=mix(vec3(.70,.86,1.),vec3(1.,.86,.66),fract(aK*13.))*a*min(1.,aD.w*.62); }`),
`#version 300 es
precision mediump float; in vec3 vC; out vec4 o;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); o=vec4(vC*(exp(-r*5.)+.6*exp(-r*30.)),0); }`];

export const glowq = [v(`
in vec2 aV; in vec4 aA; in vec4 aB; uniform vec3 uR,uU; out vec2 vQ; out vec4 vB;
void main(){ vec3 e=normalize(uCam-aA.xyz); vec3 p=aA.xyz+e*min(.8,aA.w*.4)*step(.5,1.-aB.w)+(uR*aV.x+uU*aV.y)*aA.w; vQ=aV; vB=aB; gl_Position=uVP*vec4(p,1); }`),
`#version 300 es
precision highp float; in vec2 vQ; in vec4 vB; out vec4 o; uniform float uExp;
void main(){
  float r=dot(vQ,vQ);
  if(vB.w<.5){ float a=exp(-r*5.5)*.55+exp(-r*42.)*.5; a*=1.-smoothstep(.6,1.,r); o=vec4(vB.rgb*a*uExp,0); return; }
  vec2 q=vQ*vec2(1.,.85); float w=.34+.09*sin((q.y+.35)*2.6);
  float body=smoothstep(w+.03,w-.03,abs(q.x))*smoothstep(.52,.48,abs(q.y));
  float fl=exp(-dot(q-vec2(0,-.34),q-vec2(0,-.34))*9.);
  float rib=.86+.14*cos(q.x/w*4.7);
  o=vec4(vB.rgb*(body*(.38+.95*fl)*rib+exp(-r*4.)*.20*(1.-smoothstep(.6,1.,r)))*uExp,0);
}`];

export const motes = [v(`${TERRAIN}
in vec4 aS; uniform float uPx,uR2,uAmt; uniform vec2 uC; out vec4 vC;
void main(){
  vec2 b=mod(aS.xy*2.*uR2-uC+uR2,2.*uR2)-uR2+uC;
  float t=uTime*.22+aS.z*50.;
  b+=vec2(sin(t*1.3+aS.w*9.),cos(t+aS.z*7.))*1.4;
  float y=H(b)+.35+1.5*aS.w+sin(t*2.+aS.z*30.)*.35;
  vec3 p=vec3(b.x,y,b.y); float d=length(p-uCam);
  float bl=pow(max(sin(uTime*(.5+aS.w*.7)+aS.z*60.),0.),3.);
  gl_Position=uVP*vec4(p,1); gl_PointSize=clamp(uPx*46./d,2.,uPx*22.);
  float day=smoothstep(.6,1.,uDawn);
  vC=vec4(mix(mix(vec3(.62,1.,.45),vec3(1.,.82,.42),aS.w),vec3(1.,.8,.5),day)*mix(bl,.35,day)*uAmt*uExp*(1.-smoothstep(16.,uR2,d))*smoothstep(.6,2.,d),1);
}`),
`#version 300 es
precision mediump float; in vec4 vC; out vec4 o;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.)discard; o=vec4(vC.rgb*(exp(-r*5.)*.55+exp(-r*45.))*(1.-r),0); }`];

export const burst = [v(`
in vec4 aS; uniform vec3 uO,uCol; uniform float uT,uPx; out vec3 vC;
void main(){ float a=aS.x*6.283,z=aS.y*2.-1.; float r=sqrt(1.-z*z);
  vec3 d=vec3(cos(a)*r,z*.7+.45,sin(a)*r); float e=1.-exp(-uT*(1.1+aS.z));
  vec3 p=uO+d*e*(.7+2.6*aS.w); p.y+=uT*.16*(aS.z+.4)-uT*uT*.012; p.xz+=vec2(sin(uT+aS.z*20.),cos(uT*.8+aS.w*20.))*.25*uT*.4;
  float l=1.-smoothstep(2.+aS.z*2.,4.5+aS.z*3.5,uT);
  float k=length(p-uCam); gl_Position=uVP*vec4(p,1); gl_PointSize=clamp(uPx*(22.+30.*aS.z)/k,1.5,uPx*20.);
  vC=mix(uCol,vec3(1.,.95,.8),aS.w*.5)*l*smoothstep(0.,.15,uT)*(.55+.45*sin(uT*5.+aS.x*40.)); }`),
`#version 300 es
precision mediump float; in vec3 vC; out vec4 o;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.)discard; o=vec4(vC*(exp(-r*4.)*.5+exp(-r*40.))*(1.-r),0); }`];

export const sprite = [v(`
in vec2 aV; uniform vec3 uO,uR; uniform vec4 uSz; uniform vec4 uUV; out vec2 vQ; out vec3 vW;
void main(){ vec3 p=uO+uR*aV.x*uSz.x+vec3(0,1,0)*(aV.y*.5+.5)*uSz.y; vW=p; vQ=uUV.xy+vec2(aV.x*uSz.z*.5+.5,.5-aV.y*.5)*uUV.zw; gl_Position=uVP*vec4(p,1); }`),
v(`${NOISE}${SKY}${LIGHTS}
in vec2 vQ; in vec3 vW; out vec4 o; uniform sampler2D uTex;
void main(){ vec4 t=texture(uTex,vQ); if(t.a<.35)discard; vec3 a=pow(t.rgb/max(t.a,.01),vec3(2.2));
  float day=smoothstep(.4,1.,uDawn);
  vec3 c=a*(vec3(.09,.13,.15)+day*vec3(.8,.62,.48)+glow(vW)*.22);
  o=vec4(tone(fog(c,vW)),1); }`)];
