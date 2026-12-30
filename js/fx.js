// Shader helpers shared by the worlds. Everything visual is written per world on top of these.
import { THREE, V, rng, TAU, sin, cos } from './kit.js';
export const N = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+1.7;a*=.5;}return s;}
vec3 pal(float t){return .5+.5*cos(6.2831*(t+vec3(0.,.33,.67)));}
`;
export const wrapU = (u) => Object.fromEntries(Object.entries(u).map(([k, x]) => [k, x && typeof x === 'object' && 'value' in x ? x : { value: x }]));
// vs body sets: vec3 p (local). Varyings available in fs: vP world pos, vN world normal, vU uv, vI instance colour
export function sm(vs, fs, u = {}, o = {}) { const inst = o.inst, U = wrapU(u), decl = (o.decl || '') + '\n'; return new THREE.ShaderMaterial({ uniforms: U, side: o.side ?? THREE.FrontSide, transparent: !!o.alpha || !!o.add, depthWrite: o.write ?? !(o.alpha || o.add), depthTest: o.test ?? true, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false, vertexShader: `uniform float T;varying vec3 vP,vN,vI;varying vec2 vU;varying float vX;${decl}${N}\nvoid main(){vec3 p=position,n=normal;vU=uv;vX=0.;vI=vec3(1.);mat4 M=modelMatrix;${inst ? 'M=modelMatrix*instanceMatrix;\n#ifdef USE_INSTANCING_COLOR\nvI=instanceColor;\n#endif\nvec3 ip=(M*vec4(0,0,0,1)).xyz;' : ''}{${vs || ''}\n}vec4 q=M*vec4(p,1.);${o.post || ''}vP=q.xyz;vN=normalize(mat3(M)*n);gl_Position=projectionMatrix*viewMatrix*q;}`, fragmentShader: `uniform float T;varying vec3 vP,vN,vI;varying vec2 vU;varying float vX;${decl}${N}\nvoid main(){vec3 N=normalize(vN),E=normalize(cameraPosition-vP);if(!gl_FrontFacing)N=-N;float F=pow(1.-abs(dot(N,E)),3.);vec3 c=vec3(1.);float a=1.;{${fs}\n}gl_FragColor=vec4(c,a);}` }); }
// sky: fs gets vec3 d (direction), writes c
export function dome(w, fs, u = {}, decl = '') { const m = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: wrapU({ T: w.T, ...u }), vertexShader: 'varying vec3 q;void main(){q=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float T;varying vec3 q;${decl}${N}\nvoid main(){vec3 d=normalize(q);vec3 c=vec3(0.);{${fs}\n}gl_FragColor=vec4(c,1.);}` })); m.frustumCulled = false; m.renderOrder = -99; m.onBeforeRender = (r, s, c) => { m.position.copy(c.position); m.updateMatrixWorld(); }; w.scene.add(m); return m; }
