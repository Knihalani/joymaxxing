// The evening the street stands in: a real sky, the sun over the opposite roofs, and what shiny things in the street can see of it.
import { THREE, PI } from '../kit.js';
export const X0 = 52, WIDE = 21, XA = 176; // where the street starts, how wide it is, and where the tower closes it, in metres
const f = (x) => x.toFixed(3);
export function air(U, sky) {
  sky.wrapS = THREE.RepeatWrapping; sky.generateMipmaps = true; sky.minFilter = THREE.LinearMipmapLinearFilter; sky.needsUpdate = true;
  // for every two metres of each side: how high the building is, how high the stone has got, and the colour of it
  const d = new Uint8Array(64 * 2 * 4), HT = new THREE.DataTexture(d, 64, 2, THREE.RGBAFormat); HT.minFilter = HT.magFilter = THREE.LinearFilter; HT.needsUpdate = true;
  const E = { SK: { value: sky }, HT: { value: HT }, gold: { value: 0 }, bnc: { value: new THREE.Color(.1, .1, .1) }, twr: { value: 0 } };
  return { E, HT, d, uni: Object.assign({}, U, E) };
}
export const AIR = `uniform sampler2D SK,HT;uniform float gold,twr;uniform vec3 bnc;
  vec3 skyT(vec3 d,float lod){float a=atan(d.z,d.x+1e-5)/6.2831853,v=acos(clamp(d.y,-1.,1.))/${f(PI)}/.5322;vec3 c=textureLod(SK,vec2(a+.285,1.-clamp(v,.002,.965)),lod).rgb;float l=dot(c,vec3(.25,.6,.15));c=mix(vec3(l),c,mix(.95,1.18,gold));c*=mix(vec3(1.30,1.32,1.36),vec3(1.52,1.30,1.12),gold);float lo=exp(-max(d.y,0.)*7.);return mix(c,mix(vec3(.62,.70,.80),vec3(1.06,.74,.50),gold),lo*mix(.55,.50,gold));}
  vec4 roof(float x,float s){return texture2D(HT,vec2((x-${f(X0)})/128.,s<.5?.25:.75));}
  // is the sun clear of the roofs across the road?
  float clear(vec3 P){float t=(${f(WIDE)}-P.z)/max(sunD.z,.02);if(t<=.2)return 1.;vec3 h=P+sunD*t;if(h.x<${f(X0 - 1.5)}||h.x>${f(XA)})return 1.;float H=roof(h.x,1.).r*64.;return smoothstep(-.9,.9,h.y-H);}
  vec3 town(vec3 al,vec3 n,float sh,float ao,vec3 P){float d=max(dot(n,sunD),0.);if(d>0.)d*=min(sh,clear(P));
    vec3 am=mix(upC,skyC,smoothstep(.05,.95,n.y*.5+.5));float s=dot(n,vec3(.40,.80,-.18))*.5+.5;am+=skyC*.50*s*s;
    float b=dot(n,vec3(-.30,.12,-.946))*.5+.5;am+=bnc*b*b*b*(.55+.45*smoothstep(0.,14.,P.y));
    vec3 aa=pow(vec3(clamp(ao,0.,1.)),vec3(1.0,1.12,1.25));return al*(sunC*d+am*aa);}
  // the street as a wet stone or a window pane sees it
  vec3 seen(vec3 P,vec3 R,float ro){vec3 c=skyT(R,ro*7.);float s=R.z<0.?0.:1.,w=s*${f(WIDE)},t=(w-P.z)/(abs(R.z)<1e-3?(R.z<0.?-1e-3:1e-3):R.z);vec3 h=P+R*t;float tt=R.x>1e-3?(${f(XA)}-P.x)/R.x:1e6;
    if(tt>0.&&tt<t){vec3 k=P+R*tt;float a=abs(k.z-${f(WIDE / 2)}),W=k.y<22.?7.6:k.y<41.?5.:max(0.,4.6-(k.y-41.)*.36),so=.25+ro*5.;float in_=(1.-smoothstep(W-so,W+so,a))*(1.-smoothstep(twr-so,twr+so,k.y));in_*=1.-.9*(1.-smoothstep(3.6-so,3.6+so,a))*(1.-smoothstep(11.-so,11.+so,k.y));c=mix(c,vec3(.60,.51,.38)*(sunC*.72+skyC*.5)*(.82+.18*step(.5,fract(k.y/3.7))),in_);}
    else if(h.x>${f(X0)}&&h.x<${f(XA)}&&t>0.){vec4 q=roof(h.x,s);float H=q.r*64.,so=.2+ro*5.;float up=step(h.y,q.g*64.);vec3 al=mix(vec3(.30,.30,.30),mix(vec3(.60,.52,.40),vec3(.56,.55,.52),q.b),up);vec2 g=vec2(abs(fract(h.x/3.6)-.5)*3.6,mod(h.y-4.8,3.7));float wi=(1.-smoothstep(.95-ro*2.,.95+ro*2.+.02,g.x))*smoothstep(1.2-ro*2.,1.25+ro*2.,g.y)*(1.-smoothstep(3.-ro*2.,3.05+ro*2.,g.y));vec3 li=s<.5?sunC*.42*clear(vec3(h.x,h.y,.6))+skyC*.75+upC*.4:skyC*.65+bnc*.85;vec3 st=al*li*(1.-.62*wi);st+=vec3(1.0,.52,.18)*wi*step(.66,fract(sin(floor(h.x/3.6)*17.3+floor((h.y-4.8)/3.7)*41.7)*431.))*.30*gold;c=mix(c,st,1.-smoothstep(H-so,H+so,h.y));}
    return c;}`;
export const dome = (A) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: A.uni, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;uniform vec3 sunD,sunC,skyC,upC;${AIR}void main(){gl_FragColor=vec4(skyT(normalize(d),0.),1.);}` })); m.frustumCulled = false; m.renderOrder = 5; return m; };
