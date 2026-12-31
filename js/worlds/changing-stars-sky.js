// The real sky, drawn the way astronomers often look at it: black on white. It fills in as the telescope sweeps round it.
import { THREE, V, TAU, PI, sin, cos, asin, min, max } from './changing-stars-math.js';
export const gz = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
// which way a place in the sky is, given its right ascension and declination. The world is turned so the Milky Way leans across it.
const G = new THREE.Matrix3().set(-.0548755604, -.8734370902, -.4838350155, .4941094279, -.4448296300, .7469822445, -.8676661490, -.1980763734, .4559837762);
const TURN = new THREE.Matrix4().makeRotationZ(-.42).multiply(new THREE.Matrix4().makeRotationX(-PI / 2)), T3 = new THREE.Matrix3().setFromMatrix4(TURN);
export const E2W = T3.clone().multiply(G); // equatorial to world
const e = 23.4393 * PI / 180, ECL = new THREE.Matrix3().set(1, 0, 0, 0, cos(e), sin(e), 0, -sin(e), cos(e)); export const W2ECL = ECL.clone().multiply(E2W.clone().transpose()), W2GAL = T3.clone().transpose();
export const sky = (ra, de, o = V()) => { ra *= PI / 180; de *= PI / 180; return o.set(cos(de) * cos(ra), cos(de) * sin(ra), sin(de)).applyMatrix3(E2W); };
export const eclDir = (lo, la, o = V()) => o.set(cos(la) * cos(lo), cos(la) * sin(lo), sin(la)).applyMatrix3(W2ECL.clone().transpose());
export const CELL = 42 / 60 * PI / 180, WIDE = 47 / 60 * PI / 180;
// how many times the telescope has been over a spot
const SEEN = `uniform mat3 W2E;uniform float a0,sw,head,slow;const float PI_=3.14159265;
float seen(vec3 d,out vec2 cel){vec3 e=W2E*d;float lon=atan(e.y,e.x),la=asin(clamp(e.z,-1.,1.));float x=mod(lon-a0,PI_);cel=vec2(9.);float n=floor((sw-x)/PI_)+1.;n=max(n,0.);
if(slow>.0){float cx=cos(lon-a0)*cos(la),off=asin(clamp(sin(lon-a0)*cos(la),-1.,1.));float ph=cx>0.?la+PI_*.5:PI_*1.5-la;cel=vec2(off/${WIDE.toFixed(6)}+.5,ph/${CELL.toFixed(6)});float h=floor(head/${CELL.toFixed(6)});if(cel.x>0.&&cel.x<1.&&cel.y<h)n=max(n,1.);cel.y-=h;}
return n;}`;
const POS = `uniform vec3 iC;uniform float iv;float pos(vec3 d){return 1.-smoothstep(iv-.05,iv,acos(clamp(dot(d,iC),-1.,1.)));}`;
export function dome(w, wise) {
  wise.wrapS = THREE.RepeatWrapping; wise.generateMipmaps = false; wise.minFilter = THREE.LinearFilter; wise.needsUpdate = true;
  const U = { W2E: { value: W2ECL }, W2G: { value: W2GAL }, a0: { value: 0 }, sw: { value: 0 }, head: { value: 0 }, slow: { value: 1 }, iC: { value: V(0, 0, 1) }, iv: { value: 0 }, wise: { value: wise }, dim: { value: 1 }, blank: { value: 0 }, asp: { value: 1.6 }, PX: w.PX };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}', fragmentShader: `varying vec3 d;uniform mat3 W2G;uniform sampler2D wise;uniform float dim,blank,PX,asp;${SEEN}${POS}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){vec3 n=normalize(d),g=W2G*n;vec2 uv=vec2(.5-atan(g.y,g.x)/6.2831853,.5+asin(clamp(g.z,-1.,1.))/3.14159265);vec3 t=textureLod(wise,uv,0.).rgb;vec2 c;float k=seen(n,c);
float L=max(0.,t.b*.8+t.g*.2-.045);float e=pow(1.-exp(-L*(2.0+.15*min(k,21.))),.86);float gr=(h3(floor(n*900.))-.5);float ink=k<.5?0.:clamp(e*1.02+gr*.050/sqrt(max(k,1.)),0.,1.);vec3 P=vec3(.905,.898,.872);float bare=k<.5?1.:0.;vec3 neg=mix(mix(P,vec3(.055,.055,.07),ink),vec3(.975,.973,.965),bare);
if(slow>0.&&c.x>-.03&&c.x<1.03&&c.y<.03){float f=min(min(abs(c.x),abs(c.x-1.)),min(fract(c.y),1.-fract(c.y)));float ed=1.-smoothstep(.012,.035,f);neg=mix(neg,vec3(.52,.52,.50),ed*slow*.75);if(c.y>-1.)neg=mix(neg,vec3(.86,.17,.10),(1.-smoothstep(.02,.055,f))*slow);}
{vec2 s=gl_FragCoord.xy/PX*.85;float vg=length((s-vec2(.5*asp,.5))*vec2(.62,1.));neg=mix(neg,mix(vec3(.957,.950,.932),vec3(.885,.876,.852),smoothstep(.1,.95,vg)),blank);}neg=pow(neg,vec3(2.2));float p=pos(n);vec3 q=pow(max(t-.035,0.)*1.05,vec3(2.0))*vec3(.9,.95,1.15);q=mix(vec3(dot(q,vec3(.2,.45,.35)))*vec3(.45,.55,.8),q,smoothstep(.1,.8,dim))*dim+vec3(.0012,.0016,.003);gl_FragColor=vec4(mix(neg,q,p),1.);}` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), m); o.frustumCulled = false; o.renderOrder = -10; o.U = U; return o;
}
const PT = 'gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(d*300.),1.);';
export function bright(w, u8, U) {
  const n = u8.length / 5, dv = new DataView(u8.buffer, u8.byteOffset), p = new Float32Array(n * 3), k = new Float32Array(n), v = V(); for (let i = 0; i < n; i++) { sky(dv.getUint16(i * 5, true) / 65535 * 360, dv.getInt16(i * 5 + 2, true) / 32767 * 90, v); p.set([v.x, v.y, v.z], i * 3); k[i] = dv.getUint8(i * 5 + 4) / 25 - 5; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { ...U, zoom: { value: 1 }, br: { value: 1 } }, vertexShader: `attribute float k;varying float a,P;uniform float PX,zoom;${SEEN}${POS}void main(){vec3 d=position;vec2 c;float n=seen(d,c);${PT}float s=(1.1+max(0.,4.8-k)*.62)*PX/900.*mix(1.,zoom,.5);P=pos(d);a=min(1.,s)*(n<.5&&P<.5?0.:1.)*mix(.95,.75,P);gl_PointSize=max(s,1.)*2.;if(a<=0.)gl_Position=vec4(9.);}`, fragmentShader: 'varying float a,P;uniform float dim,blank,br;void main(){float r=length(gl_PointCoord-.5)*2.;float f=1.-smoothstep(.45,1.,r);if(f*a<.004)discard;gl_FragColor=vec4(mix(vec3(.004,.004,.006),vec3(.70,.84,1.05)*br,P),f*a*(1.-blank));}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = -9; return o;
}
// every one of his new finds, packed as how far along the row the next one is
export function finds(w, z, U) {
  const dv = new DataView(z.buffer, z.byteOffset), n = dv.getUint32(0, true), q = dv.getUint32(4, true), c = new Uint16Array(n * 2), t = new Uint8Array(n * 2); let o = 8, cell = 0; for (let i = 0; i < n; i++) { let s = 0, b, d = 0; do { b = z[o++]; d |= (b & 127) << s; s += 7; } while (b & 128); cell += d; const y = cell >> 13, x = cell & 8191; c[i * 2] = y & 1 ? 8191 - x : x; c[i * 2 + 1] = y; const k = z[8 + q + i]; t[i * 2] = k & 15; t[i * 2 + 1] = k >> 4; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(c, 2)); g.setAttribute('t', new THREE.BufferAttribute(t, 2)); g.setDrawRange(0, n); g.boundingSphere = new THREE.Sphere(undefined, 1);
  // giants, RR Lyrae, close pairs, black holes, eruptions, unclear, other pairs, young stars, Cepheids, supernovas
  const COL = [[1, .30, .10], [.62, .86, 1], [1, .80, .22], [.78, .34, 1], [.35, 1, .72], [.55, .55, .6], [1, .80, .22], [1, .36, .55], [1, 1, .92], [.3, 1, 1]].map((a) => new THREE.Vector3(...a));
  const X = { E: { value: E2W }, col: { value: COL }, on: { value: new Float32Array(10).fill(1) }, lit: { value: 0 }, T: { value: 0 }, turnT: { value: 0 } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, ...X }, vertexShader: `attribute vec2 t;uniform mat3 E;uniform vec3 col[10];uniform float on[10];uniform float PX,lit,T;varying vec4 C;${POS}void main(){vec2 c=position.xy;c+=fract(sin(vec2(dot(c,vec2(12.9898,78.233))+t.y,dot(c,vec2(39.346,11.135))+t.y*3.1))*43758.5)-.5;float ra=(c.x+.5)/8192.*6.2831853,s=(c.y+.5)/4096.*2.-1.,q=sqrt(max(0.,1.-s*s));vec3 d=E*vec3(q*cos(ra),q*sin(ra),s);${PT}int k=int(t.x+.5);float o=on[k];float P=pos(d)*lit;float hh=fract(sin(dot(c,vec2(3.17,7.31)))*917.3),b=1.;
if(k==0||k==5)b=.62+.55*sin(T*(.55+.35*hh)+hh*6.283);else if(k==1||k==8){float f=fract(T*(.13+.08*hh)+hh*7.);b=mix(1.35,.55,smoothstep(0.,.8,f))+.8*smoothstep(.8,1.,f);}else if(k==2||k==6){float f=fract(T*(.10+.06*hh)+hh*5.);b=1.1-.85*(1.-smoothstep(.03,.11,abs(f-.5)))-.4*(1.-smoothstep(.03,.08,abs(f-.06)));}else b=.75+.30*sin(T*(.31+.2*hh)+hh*9.)+.25*sin(T*(.83+.3*hh)+hh*31.);float z=(1.+t.y*.24)*PX/900.*(o>1.?1.4:1.1);C=vec4(col[k],P*max(b,.05)*min(1.,z)*(o>1.?.38:o>.5?.11:.010));gl_PointSize=max(1.,z)*1.6;if(C.a<.002)gl_Position=vec4(9.);}`, fragmentShader: 'varying vec4 C;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(C.rgb*C.a*(1.-smoothstep(.5,1.,r)),1.);}' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = -8; p.U = X; p.n = n; return p;
}
