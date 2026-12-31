// The back of an eye from the inside, one unit to the millimetre. The colour and the vessels are a photograph of a real one.
import { THREE, V } from '../kit.js';
import { HEX, ONCHIP } from './first-light-view.js';
export const FX = .39, FY = -.40, ER = 12; // where sight is sharpest, in mm from the middle of the photograph
export const onwall = (x, y, h = 0) => { const a = Math.hypot(x, y), t = a / ER, s = Math.sin(t) / Math.max(a, 1e-6); return V(x * s, y * s, -Math.cos(t)).multiplyScalar(ER - h); };
export function retina(tex, vess) {
  const lit = new Uint8Array(24 * 24 * 4), LT = new THREE.DataTexture(lit, 24, 24); LT.minFilter = LT.magFilter = THREE.NearestFilter; const put = (L) => { HEX.forEach(([x, z], i) => { lit[((z + 11) * 24 + x + 11) * 4] = L[i] ? 255 : 0; }); LT.needsUpdate = true; };
  const U = { t: { value: tex }, ve: { value: vess }, lt: { value: LT }, beam: { value: 0 }, eye: { value: V() }, lamp: { value: V(0, 0, 9) }, T: { value: 0 }, near: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(ER, 96, 64), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: U, vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 w;uniform sampler2D t,ve,lt;uniform float beam,T,near;uniform vec3 eye,lamp;${ONCHIP}
  float h1(vec2 q){vec3 p=fract(vec3(q.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n1(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s;}
  // the big blood vessels that lie underneath, which show where the layer over them has gone
  float strands(vec2 p){p+=1.3*vec2(fb(p*.55),fb(p*.55+19.))-.6;float a=abs(n1(p*1.25)-.5)*2.,b=abs(n1(p*1.9+41.)-.5)*2.;return max(smoothstep(.30,.04,a),.75*smoothstep(.24,.03,b));}
  vec2 mir(vec2 u){return 1.-abs(1.-mod(u,2.));}
  void main(){vec3 n=normalize(w);float th=acos(clamp(-n.z,-1.,1.)),a=length(n.xy);vec2 M=(a>1e-5?n.xy/a:vec2(0.))*th*${ER}.;
    vec2 u=vec2(880.,584.)/vec2(1752.,1168.)+vec2(M.x,-M.y)*89./vec2(1752.,1168.);u.y=1.-u.y;vec2 uu=mir(u);float R=length(M);
    vec3 c=pow(texture2D(t,uu).rgb,vec3(2.2));float out_=smoothstep(8.3,9.0,R);vec3 far=vec3(.30,.045,.014)*(.55+.9*fb(M*.7))*(1.-.35*strands(M*.8));c=mix(c,far,out_);
    vec2 px=vec2(1./1314.,1./876.);float v=texture2D(ve,uu).r*(1.-out_);vec2 gr=vec2(texture2D(ve,uu+vec2(px.x*2.,0.)).r-texture2D(ve,uu-vec2(px.x*2.,0.)).r,texture2D(ve,uu+vec2(0.,px.y*2.)).r-texture2D(ve,uu-vec2(0.,px.y*2.)).r)*(1.-out_);
    // the grain of it, close to
    float gn=fb(M*9.);c*=.86+.28*gn;
    vec2 F=M-vec2(${FX},${FY});float pr=length(F*vec2(.92,1.08))+.75*(fb(M*.95+3.)-.5)+.10*(fb(M*3.)-.5),patch_=1.-smoothstep(2.10,2.34,pr);
    vec3 pale=mix(vec3(.60,.235,.075),vec3(.74,.36,.135),fb(M*1.7+8.));pale=mix(pale,vec3(.52,.075,.022),strands(F*.8+2.)*.55);pale=mix(pale,vec3(.50,.09,.028),strands(F*1.9+12.)*.40);pale*=.86+.28*fb(M*14.);pale*=.9+.2*gn;pale=mix(pale,vec3(.36,.05,.02),v*.8);c=mix(c,pale,patch_*.93);c*=1.-.22*smoothstep(.22,.0,abs(pr-2.30));
    // the chip, lying under the nerve cells
    float ca=.9912,sa=.1323;vec2 K=mat2(-ca,sa,-sa,-ca)*F*10.;vec2 h=hexat(K),q=K-hexpos(h);vec2 hs=hexat(K+vec2(.28,-.42));float sh=onchip(hs)?1.:0.;bool on=onchip(h);float aa=clamp(fwidth(K.x)*1.2,.01,.6);
    if(!on)c*=1.-.55*sh;else{vec3 d3=abs(vec3(q.x,dot(q,vec2(.5,.8660254)),dot(q,vec2(-.5,.8660254))));float hx=max(d3.x,max(d3.y,d3.z)),l=length(q);vec3 k=vec3(.030,.034,.050)+.02*n1(K*3.);k=mix(k,vec3(.20,.165,.125),smoothstep(.43-aa,.43+aa,hx)*.8);k=mix(k,vec3(.34,.29,.23),(1.-smoothstep(.15-aa,.15+aa,l))*.85);k=mix(k,vec3(.012),smoothstep(.05+aa,.0,abs(l-.27))*.6);float L=texture2D(lt,(h+11.5)/24.).r;k+=L*beam*vec3(1.9,.10,.03)*(1.-.75*smoothstep(.36,.46,hx))*(.7+.5*exp(-l*l*9.));c=mix(k,c*vec3(1.,.8,.7),.05);}
    // light comes in through the pupil, and everything is wet
    vec3 N=normalize(-n+vec3(gr*vec2(-1.,1.),0.)*.30+.05*vec3(n1(M*3.)-.5,n1(M*3.+9.)-.5,0.)),L=normalize(lamp-w),E=normalize(eye-w),H=normalize(L+E);float sp=pow(max(dot(N,H),0.),90.);
    float pool=exp(-pow(max(0.,R-1.)/6.4,2.4));c*=(.008+.92*pool)*(.62+.38*max(0.,dot(N,L)));c+=vec3(1.,.72,.50)*sp*.045*pool;
    c=mix(c,c*vec3(1.05,.93,.85),.5);gl_FragColor=vec4(c,1.);}` })); m.U = U; m.put = put; return m;
}
