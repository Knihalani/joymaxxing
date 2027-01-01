// What somebody with late macular degeneration sees, and what the chip gives back. Everything here is measured in degrees, as sight is.
import { THREE, V, PI, clamp, max, min, hypot, floor } from '../kit.js';
// the chip: 378 six-sided pixels, a tenth of a millimetre each. 0.288 mm of the back of the eye is one degree of sight.
export const HEX = (() => { const o = [], R = 11; for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) { const a = [Math.abs(x), Math.abs(x + z), Math.abs(z)], hd = Math.max(...a), lo = Math.min(...a); if (hd > R || hd === R && lo < 1.5 || x === 4 && z === 7) continue; o.push([x, z]); } return o; })(), PIT = .1 / .288;
export const ONCHIP = 'bool onchip(vec2 h){vec3 a=abs(vec3(h.x,h.x+h.y,h.y));float hd=max(a.x,max(a.y,a.z)),lo=min(a.x,min(a.y,a.z));return !(hd>11.5||hd>10.5&&lo<1.5||abs(h.x-4.)+abs(h.y-7.)<.1);}vec2 hexat(vec2 p){float r=p.y/.8660254,q=p.x-r*.5;vec3 c=vec3(q,r,-q-r),n=floor(c+.5),d=abs(n-c);if(d.x>d.y&&d.x>d.z)n.x=-n.y-n.z;else if(d.y>d.z)n.y=-n.x-n.z;return n.xy;}vec2 hexpos(vec2 h){return vec2(h.x+h.y*.5,h.y*.8660254);}';
export const LINES = ['I thought my', 'eyes were dead', 'and now they', 'are still alive.'], PW = 30, PH = 21;
// the page, and where every letter on it is
export function page() {
  const W = 2048, H = Math.round(W * PH / PW), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }), L = []; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.font = '500 196px "Iowan Old Style",Palatino,"Palatino Linotype",Georgia,serif'; x.textBaseline = 'alphabetic';
  const fit = min(1, (W - 330) / max(...LINES.map((s) => x.measureText(s).width))); x.font = x.font.replace(/\d+px/, floor(196 * fit) + 'px'); const X0 = 172, lh = 292; let word = 0;
  LINES.forEach((s, j) => { const y = 372 + j * lh; x.fillText(s, X0, y); for (let i = 0; i < s.length; i++) { if (s[i] === ' ') { word++; continue; } const a = x.measureText(s.slice(0, i)).width, b = x.measureText(s.slice(0, i + 1)).width; L.push({ c: s[i], j, w: word, x: ((X0 + (a + b) / 2) / W - .5) * PW, y: (.5 - (y - 54) / H) * PH, got: 0 }); } word++; });
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 1;
  // which pixels of the chip light up when you look at one spot
  const lit = (gx, gy, zoom) => HEX.map(([h, v]) => { const px = gx + (h + v * .5) * PIT / zoom, py = gy + v * .8660254 * PIT / zoom, u = floor((px / PW + .5) * W), q = floor((.5 - py / PH) * H), r = max(2, floor(PIT / zoom / PW * W * .5)); if (u < r || q < r || u > W - r || q > H - r) return 0; const d = x.getImageData(u - r, q - r, r * 2, r * 2).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]; return s / (d.length / 4) / 255 > .42 ? 1 : 0; });
  return { t, L, lit };
}
export function view(porch, P) {
  const U = { env: { value: porch }, ink: { value: P.t }, asp: { value: 1.6 }, tf: { value: .5 }, look: { value: new THREE.Vector2() }, g: { value: new THREE.Vector2() }, sc: { value: 1 }, pr: { value: 0 }, zoom: { value: 3 }, T: { value: 0 }, day: { value: 1 }, shut: { value: 2 }, all: { value: 0 }, up: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;uniform sampler2D env,ink;uniform float asp,tf,sc,pr,zoom,T,day,shut,all,up;uniform vec2 look,g;${ONCHIP}
  float h1(vec2 q){vec3 p=fract(vec3(q.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
  vec3 lin(vec3 c){return pow(c,vec3(2.2));}
  vec3 room(vec2 d,float l){vec2 u=vec2(.527+(d.x+look.x*.35)/360.,.462+(d.y+look.y*.2)/180.);vec3 c=lin(textureLod(env,u,l).rgb);c=c*c*.42+c*.30;return mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.22);}
  float inkat(vec2 d,float l){vec2 u=d/vec2(${PW}.,${PH}.)+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 0.;return textureLod(ink,u,l).r;}
  float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
  // the world in front of them: a sheet of paper, held up, and the garden behind it
  vec3 seen(vec2 d,float l){vec3 c=room(d,l*.7);vec2 q=d;float s=box(q-vec2(.6,-1.1),vec2(${PW / 2}.,${PH / 2}),.3);c*=1.-.45*(1.-smoothstep(-2.,3.2,s));float e=box(q,vec2(${PW / 2}.,${PH / 2}),.12),a=1.-smoothstep(-.06-l*.03,.06+l*.03,e);vec3 P=vec3(.70,.62,.47)*(1.05-.12*smoothstep(-16.,16.,q.x-q.y*.6));P*=.985+.03*n1(q*9.);float k=inkat(q,1.5+l);P=mix(P,vec3(.028,.024,.026),k*.94);return mix(c,P,a);}
  void main(){vec2 d=v*vec2(asp,1.)*tf*57.29-vec2(0.,up);vec2 r=d-g;float e=length(r);
    // sight round a dead patch is weak and bends a little
    float edge=8.6+1.1*(n1(r/max(e,.01)*1.7+9.)-.5)+.5*(n1(r*.55+4.)-.5);vec2 w=sc*1.1*exp(-pow((e-edge-1.5)/2.6,2.))*(vec2(n1(d*.35+T*.05),n1(d*.35+31.-T*.05))-.5)*2.;vec2 b=d+w;
    // close to the patch is worst; the paper sits there. The garden's out where sight is still good
    float S=sc*mix(.46+.040*max(0.,e-7.),.10+.007*e,smoothstep(0.,1.2,box(d,vec2(${PW / 2}.,${PH / 2}),.12))*smoothstep(8.,15.,e));vec3 c=vec3(0.);float W=0.,j=h1(gl_FragCoord.xy)*6.283;if(S<.01)c=seen(d,0.);else{for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,a=float(i)*2.39996+j;float k=sqrt(f);c+=seen(b+vec2(cos(a),sin(a))*k*S*2.,clamp(log2(S*68.*.42),0.,7.))*exp(-f*1.6);W+=exp(-f*1.6);}c/=W;}
    c*=day;float hole=sc*(1.-smoothstep(edge-2.2,edge+1.1,e));vec3 dk=vec3(.0055,.005,.0065)*(1.+.5*n1(r*.8+T*.12));c=mix(c,dk,hole);
    // what the chip sends: each pixel is either on or off, and the brain joins them up
    if(pr>.001){vec2 p=r/${PIT.toFixed(5)};vec2 h0=hexat(p);float s=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 h=h0+vec2(x,y);if(!onchip(h))continue;vec2 q=hexpos(h);float o=smoothstep(.34,.50,inkat(g+q*${PIT.toFixed(5)}/zoom,log2(68.*${PIT.toFixed(5)}*1.25/zoom)));vec2 z=p-q;s+=o*exp(-dot(z,z)*1.25);}
      s=smoothstep(.30,1.35,s);float f=onchip(h0)?1.:0.;vec3 W_=vec3(1.,.965,.86);c=mix(c,vec3(.010,.010,.013),pr*(1.-smoothstep(10.6,12.2,length(p))));c+=W_*s*pr*1.5*(.96+.04*n1(vec2(T*7.,1.)));}
    // everything that has been read, kept where it was
    if(all>0.){float e=box(d,vec2(${PW / 2}.,${PH / 2}),.12);c=mix(c,vec3(.010,.010,.013),smoothstep(0.,.5,all)*(1.-smoothstep(-.4,.4,e)));float q=${(PIT/2.6).toFixed(5)};vec2 p=d/q,h0=hexat(p);float s=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 k=hexpos(h0+vec2(x,y)),z=p-k;s+=smoothstep(.34,.50,inkat(k*q,log2(68.*q*1.25)))*exp(-dot(z,z)*1.25);}
      float ln=(8.6-d.y)/4.28,fr=floor(ln)+clamp(d.x/30.+.5,0.,1.);c+=vec3(1.,.965,.86)*smoothstep(.30,1.35,s)*1.5*(1.-smoothstep(all-.45,all-.3,fr));}
    // blinking
    float o=length(v*vec2(asp,1.))/length(vec2(asp,1.));c*=1.-smoothstep(shut-.10,shut,o);gl_FragColor=vec4(c,1.);}` })); m.frustumCulled = false; m.U = U; return m;
}
