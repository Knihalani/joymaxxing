// Limestone, and the sun on it. One set of light for every surface in the place, so stone, timber, steel and sky agree.
import { THREE, V } from '../kit.js';
export const TOP = .275, CARVE = .235, BW = 1.5, BH = 1; // how far the block's face is from the bottom of the carving, how high the carving comes, and how big the face is, in metres
// a height field: each point stored as how far it is from what its neighbours suggest, squeezed
export async function unpack(buf) {
  const h = new Uint16Array(buf.slice(0, 8)), W = h[0], H = h[1], mx = (1 << h[2]) - 1, N = W * H, z = new Uint8Array(await new Response(new Blob([new Uint8Array(buf, 8)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), q = new Int32Array(N), out = new Float32Array(N);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const v = z[i] << 8 | z[N + i], d = v & 1 ? -(v + 1) / 2 : v / 2, a = x ? q[i - 1] : 0, b = y ? q[i - W] : 0, c = x && y ? q[i - W - 1] : 0, m = a > b ? a : b, n = a > b ? b : a; q[i] = d + (c >= m ? n : c <= n ? m : a + b - c); out[i] = q[i] / mx * CARVE; }
  return { W, H, f: out };
}
export const NZ = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return n2(p)*.5+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.2;}`;
// the light: hard sun, blue sky, and warm light thrown back up by pale ground. Air between you and far things
export const LIT = `uniform vec3 sunD,sunC,skyC,upC,hazeC;uniform float hazeK;
vec3 lit(vec3 al,vec3 n,float sh,float ao){float d=max(dot(n,sunD),0.),u=n.y*.5+.5;vec3 am=mix(upC,skyC,smoothstep(.12,.95,u))+skyC*.18*max(dot(n,normalize(vec3(-sunD.x,.3,sunD.z))),0.);vec3 aa=pow(vec3(clamp(ao,0.,1.)),mix(vec3(1.),vec3(.82,1.02,1.30),.8));return al*(sunC*d*sh+am*aa);}
vec3 hz(vec3 c,vec3 P){float D=length(P-cameraPosition);return mix(c,hazeC,1.-exp(-D*hazeK));}`;
// what the stone itself is like: seen close, bits of shell and small round grains; from further off, just slightly uneven
export const STONE = `uniform sampler2D grain;
vec3 gr(vec3 P,vec3 N){vec3 w=pow(abs(N),vec3(4.));w/=w.x+w.y+w.z;return texture2D(grain,P.zy*2.9).rgb*w.x+texture2D(grain,P.xz*2.9+.37).rgb*w.y+texture2D(grain,P.xy*2.9+.71).rgb*w.z;}
vec3 bumpy(vec3 P,vec3 N,float h,float k){vec3 dx=dFdx(P),dy=dFdy(P);float a=dFdx(h),b=dFdy(h);vec3 r1=cross(dy,N),r2=cross(N,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*(a*r1+b*r2);return normalize(abs(dt)*N-g*k+1e-12*N);}
vec3 tone(vec3 P,vec3 N,vec3 g,float fresh){float b=n2(P.xy*1.7+P.z*2.3)*.6+n2(P.zy*4.1+P.x)*.4;vec3 c=mix(vec3(.500,.425,.315),vec3(.605,.530,.410),b);c=mix(c,vec3(.660,.595,.480),fresh*.75);c*=1.+(g.r-.5)*1.05;return mix(c,vec3(.26,.19,.12),g.b*.55);}`;
export const lights = () => THREE.UniformsUtils.clone(THREE.UniformsLib.lights);
export const VSH = '#include <common>\n#include <shadowmap_pars_vertex>\n', VSM = 'vec3 transformedNormal=normalize(mat3(viewMatrix)*vN);vec4 worldPosition=vec4(vP,1.);\n#include <shadowmap_vertex>\n';
export const FSH = '#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n';
// everything here is solid and lit the same way. vs sets vP (where) and vN (which way), fs sets gl_FragColor
export const solid = (U, vs, fs, o = {}) => { const m = new THREE.ShaderMaterial({ lights: true, side: o.side ?? THREE.FrontSide, defines: o.defines, uniforms: {}, vertexShader: VSH + 'varying vec3 vP,vN;\n' + vs, fragmentShader: FSH + NZ + LIT + STONE + 'varying vec3 vP,vN;\n' + fs }); m.uniforms = Object.assign(lights(), U, o.u); return m; };
// ordinary objects: instanced or not. `al` is glsl giving vec3 al, and may edit n, ao
export const INST = `vec4 wp=vec4(position,1.);vec3 wn=normal;\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;wn=mat3(instanceMatrix)*wn;\n#endif\nwp=modelMatrix*wp;wn=mat3(modelMatrix)*wn;vP=wp.xyz;vN=normalize(wn);`;
export const plain = (U, al, o = {}) => solid(U, `${o.vd || ''}${o.ao ? 'attribute float ao;varying float vA;' : ''}varying vec3 vL,vM;varying float vI;varying vec2 vU;void main(){${INST}vL=position;vM=normal;vU=uv;vI=0.;\n#ifdef USE_INSTANCING\nvI=fract(float(gl_InstanceID)*.61803+.37);\n#endif\n${o.ao ? 'vA=ao;' : ''}${o.vs || ''}${VSM}gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  `${o.fd || ''}${o.ao ? 'varying float vA;' : ''}varying vec3 vL,vM;varying float vI;varying vec2 vU;void main(){vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),e=normalize(cameraPosition-vP),al;float ao=${o.ao ? 'vA' : '1.'},sh=getShadowMask(),sp=0.,gl=20.;vec3 em=vec3(0.);${al}vec3 c=${o.lit || 'lit(al,n,sh,ao)'}+em;if(sp>0.){vec3 r=reflect(-e,n);float f=.04+.96*pow(1.-max(dot(n,e),0.),5.);c+=sunC*sh*sp*pow(max(dot(r,sunD),0.),gl)*gl*.06+mix(upC,skyC*1.3,smoothstep(-.1,.5,r.y))*sp*(.18+f)*ao;}gl_FragColor=vec4(hz(c,vP),1.);}`, o);
export const rock = (U, o = {}) => plain(U, `vec3 q=${o.own ? 'vL+vI*7.' : 'vP'},g=gr(q,${o.own ? 'vM' : 'n'});float D=length(vP-cameraPosition);n=bumpy(vP,n,g.g,.0020*smoothstep(9.,.4,D));al=tone(q,n,g,${o.fresh ?? '.4'});${o.al || ''}`, o);
export const SKY = `vec3 sky(vec3 d){float h=max(d.y,0.);vec3 c=mix(vec3(.30,.50,.86),vec3(.055,.175,.56),pow(h,.48));c=mix(c,vec3(.62,.72,.86),exp(-h*9.)*.8);float s=max(dot(d,sunD),0.);return c+vec3(1.,.9,.7)*(pow(s,6.)*.07);}`;
export const skydome = (U) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;uniform vec3 sunD;${SKY}void main(){gl_FragColor=vec4(sky(normalize(d)),1.);}` })); m.frustumCulled = false; m.renderOrder = 5; return m; };
