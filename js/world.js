// A place with its own sky, light, ground and rules. Every world on the planet is built on this.
import { THREE, V, mat, min, max, abs, lerp, clamp, damp, Party } from './kit.js';
import { Walker } from './walker.js';
import { sound } from './audio.js';

const UP = V(0, 1, 0), oa = V(), ob = V(), oc = V();
export class World {
  constructor(game, id, def, a) { this.a = a; this.game = game; this.id = id; this.t = 0; this.T = { value: 0 }; this.me = { value: V() }; this.PX = { value: 500 }; this.rate = 1; this.look = {}; this.won = false; this.scene = new THREE.Scene(); this.scene.environment = game.env; this.party = new Party(this.scene); this.jobs = []; this.H = () => 0; this.space = { height: (p) => this.H(p.x, p.z) }; this.you = new Walker(this.scene, this.party, this.space); this.hemi = new THREE.HemisphereLight('#ffffff', '#8fae6a', 1.1); this.sun = new THREE.DirectionalLight('#fff1d6', 2.6); this.sunAt = V(9, 16, 7); this.sun.castShadow = true; const c = this.sun.shadow; c.mapSize.set(game.coarse ? 1024 : 2048, game.coarse ? 1024 : 2048); this.span(16); c.bias = -.0006; c.normalBias = .035; this.lamp = new THREE.PointLight('#ffffff', 0, 26, 1.6); this.scene.add(this.hemi, this.sun, this.sun.target, this.lamp); this.view = {}; Object.assign(this, def(this, a) || {}); }
  span(s, far = 60) { const c = this.sun.shadow.camera; c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = far; c.updateProjectionMatrix(); }
  add(o, x = 0, y = 0, z = 0, ry = 0, s) { o.position.set(x, y + (this.H(x, z) ?? 0), z); if (ry) o.rotation.y = ry; if (s) o.scale.multiplyScalar(s); this.scene.add(o); return o; }
  col(x, z, r, h, o = {}) { const c = { x, z, r, h, ...o }; this.you.cols.push(c); return c; }
  say(s) { this.game.say(s); }
  later(s, f) { this.jobs.push({ t: -s, d: 0, f: () => {}, e: f }); }
  tween(d, f, e) { this.jobs.push({ t: 0, d, f, e }); }
  win(wait = 3.2) { if (this.won) return; this.won = true; this.game.won(this.id, wait); }
  // for anyone who hasn't moved yet: say which keys, once, and take it down when they do
  nudge(i) { const h = this.how, s = h[this.game.coarse ? 1 : 0]; if (Math.abs(i.x) + Math.abs(i.y) > .1) { this.how = null; if (this.asked) this.game.unsay(s); } else if (!this.asked && this.t > h[2]) { this.asked = true; this.say(s); } }
  go(dt, input) { if (this.how) this.nudge(input); dt *= this.rate; this.t += dt; this.T.value = this.t; this.PX.value = this.game.r.getDrawingBufferSize(this.sz ||= new THREE.Vector2()).y * .85; this.me.value.copy(this.you.p); const t = this.t; for (const j of this.jobs) { j.t += dt; if (j.t >= 0 && !j.done) { const k = j.d ? min(1, j.t / j.d) : 1; j.f(k); if (k >= 1) { j.done = true; j.e?.(); } } } this.jobs = this.jobs.filter((j) => !j.done); const y = this.you; if (this.body) y.me.g.visible = false; if (this.drive) this.drive(dt, input); else y.step(dt, input); if (this.body && !this.drive) { this.body.position.copy(y.p); this.body.quaternion.copy(y.me.g.quaternion); } this.step?.(dt, t, input); this.party.eye = this.game.cam.position; this.party.step(dt); 
    this.sun.position.copy(y.p).add(this.sunAt); this.sun.target.position.copy(y.p); if (this.camera) this.camera(dt, this.game.cam); else y.camera(this.game.cam, dt, { ...this.view, snap: t < .06 }); if (!(typeof this.fps === 'function' ? this.fps() : this.fps)) this.orbit(dt, input, this.game.cam); }
  // you can always take hold of the view: this goes round whatever the place's own camera is looking at
  orbit(dt, i, c) { const o = this.o ||= { y: 0, p: 0, z: 1, ty: 0, tp: 0, tz: 1 }, [my, mp, z0, z1] = this.reach || [.55, .28, .62, 1.5]; if (this.won && !this.wo) { this.wo = 1; o.ty = o.tp = 0; o.tz = 1; o.slow = this.t; } if (i.turn || i.tilt || i.zoom && i.zoom !== 1) o.slow = 0; const soft = (v, m, d) => { const n = v + d; return m > 3 ? n : abs(n) > m && abs(n) > abs(v) ? clamp(v + d * .25, -m * 1.15, m * 1.15) : n; }; o.ty = soft(o.ty, my, -(i.turn || 0)); o.tp = clamp(o.tp + (i.tilt || 0), -mp, mp * 1.6); o.tz = clamp(o.tz * (i.zoom || 1), z0, z1); const k = damp(o.slow ? 1.2 : 20, dt); o.y = lerp(o.y, o.ty, k); o.p = lerp(o.p, o.tp, k); o.z = lerp(o.z, o.tz, damp(o.slow ? 1.2 : 12, dt)); if (abs(o.y) + abs(o.p) + abs(o.z - 1) < 1e-4) return;
    c.updateMatrixWorld(); const f = c.getWorldDirection(oa), at = oc.copy(this.pivot ? this.pivot() : this.you.p), d = clamp(ob.copy(at).sub(c.position).dot(f), this.near ?? .3, this.farther ?? 14), piv = at.copy(c.position).addScaledVector(f, d), off = ob.copy(c.position).sub(piv); off.applyAxisAngle(UP, o.y); const L = off.length(), e0 = Math.asin(clamp(off.y / L, -1, 1)), e = clamp(e0 + o.p, min(e0, -.12), max(e0, 1.38)); off.y = 0; off.normalize().multiplyScalar(Math.cos(e)); off.y = Math.sin(e); c.position.copy(piv).addScaledVector(off, L * o.z); const g = this.under?.(c.position.x, c.position.z); if (g !== undefined && c.position.y < g) c.position.y = g; c.lookAt(piv); }
  // hand the memory back: whatever is still wanted elsewhere gets sent up again when it's next drawn
  dispose() {
    this.off?.(); const T = new Set(), M = new Set(), see = (v) => { if (Array.isArray(v)) v.forEach(see); else if (v?.isTexture) T.add(v); };
    this.scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); o.skeleton?.dispose?.(); o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach((m) => M.add(m)); for (const m of [o.customDepthMaterial, o.customDistanceMaterial]) if (m) M.add(m); });
    for (const m of M) { for (const k in m) see(m[k]); for (const u of [m.uniforms, m.userData?.u]) if (u) for (const k in u) see(u[k]?.value); m.dispose(); }
    for (const t of T) if (!t.isRenderTargetTexture && t !== this.scene.environment) t.dispose(); this.sun.shadow.dispose();
  }
}
export { THREE, V, mat, sound };
