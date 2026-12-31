// Loyal. The last hour of sun on a wet beach, an old dog, one tablet a day, and the 1,316 other dogs in the trial. You see it from your own eyes.
import { THREE, V, PI, sin, cos, abs, min, max, lerp, damp, clamp, hypot, smooth } from '../kit.js';
import { sound } from '../audio.js';
import { Beach, loadBeach, LIT, slices } from './more-afternoons-beach.js';
import { Dogs, loadDogs } from './more-afternoons-dogs.js';
import { Crowd, hand, handShapes, shade } from './more-afternoons-crowd.js';
export const load = async (L, game) => { const [beach, dogs, h, palm] = await Promise.all([loadBeach(L), loadDogs(L, game?.coarse), L.bin('more-afternoons/hand.bin'), L.tex('more-afternoons/palm.webp', { data: 1, clamp: 1 })]); const [handG, cuffG] = await handShapes(h, slices()); return { beach, dogs, handG, cuffG, palm }; };

const ROAD = ['gold', 'next', 'storm', 'pink', 'frost', 'stars', 'gold'];
// where you look on each evening (towards the sea, then up), how wide, and where he walks: to your side, and ahead
const EYES = [[.16, -.20, 44, -1.45, -3.3], [-.04, -.27, 42, 1.10, -2.9], [.40, -.19, 46, -2.0, -3.6], [.06, -.24, 44, 1.25, -3.2], [.14, -.25, 44, -1.35, -3.1], [.12, -.07, 52, -1.5, -4.0], [.04, -.17, 46, 1.30, -3.6]];
const TALL = 1.62;

function makeStick(B) {
  const g = new THREE.CylinderGeometry(.010, .014, .46, 9, 8), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setX(i, P.getX(i) + sin(y * 9) * .012); P.setZ(i, P.getZ(i) + sin(y * 13 + 1) * .007); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: B.U, blending: THREE.NoBlending, vertexShader: 'varying vec3 vW,vN,vL;void main(){vL=position;vec4 q=modelMatrix*vec4(position,1.);vW=q.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: LIT + 'varying vec3 vW,vN,vL;void main(){vec3 n=normalize(vN),v=normalize(vW-cameraPosition);float g=texture2D(nz,vec2(atan(vL.z,vL.x)*.6,vL.y*2.4)).a;vec3 c=mix(vec3(.10,.075,.055),vec3(.34,.27,.20),g);vec3 o=c*(amb(n)*1.4+SC*max(dot(n,SD),0.));o+=SC*c*pow(1.-abs(dot(n,v)),3.)*.8;gl_FragColor=vec4(air(o,vW),1.);}' }));
  m.frustumCulled = false; m.layers.enable(1); m.renderOrder = 1; m.visible = false; return m;
}

export default (w, a) => {
  const y = w.you, sc = w.scene, co = w.game.coarse, cam = w.game.cam;
  const B = new Beach(w, a.beach), D = new Dogs(w, a.dogs, B);
  const H = D.hero('retriever'), Y = D.hero('spaniel', { c1: [.085, .030, .014], c2: [.74, .70, .63], pat: 8, grey: 0, share: .4, wide: co ? 1.9 : 1.45, s: 1.06, idle: 'idle' });
  const CR = new Crowd(w, D), G = hand(w, a, B.U), ME = shade(w, B.U), stick = makeStick(B); sc.add(stick);
  y.me.g.visible = false; w.body = new THREE.Group(); sc.environment = null; w.hemi.intensity = .5; w.sun.castShadow = false; w.dark = 1; w.doorLift = .34;
  w.hear = [['beach_waves', .55], ['wind_grass', .12]]; for (const s of Object.values(w.party.sets)) s.i.layers.set(0);
  const p = V(0, 0, 0), q0 = V(), q1 = V(), q2 = V(), ga = V(), gb = V(), F = V(), nd = new THREE.Vector2(), ray = new THREE.Raycaster();
  let sp = 0, side = 0, st = 'give', t0 = 0, E = 0, idle = 0, end = 0, given = 0, jaw = 0, perk = 0, wag = .2, ds = 0, sniff = 0, sniffT = 12, pitch = 0, lastTap = -9, foot = 0, Ek = 0, glance = 0, glT = 5, back = 0;
  H.p.set(-.62, 0, -1.02); H.yaw = PI - .10; Y.show(false);
  G.rotation.order = 'YXZ'; G.cl.value.set(.20, .24, .32);
  // the view: where your eyes are, which way they look (a: towards the sea, b: up)
  const eye = V(0, 1.0, 0), look = { a: .40, b: -.24, f: 34 }, fwd = V(), rt = V();

  // ---- words, one after another, each up for long enough to read
  const Q = []; let now = null;
  const say = (s, extra = 0) => Q.push({ s, d: 1.5 + s.split(/\s+/).length * .35 + extra });
  const words = (dt) => { if (now) { now.d -= dt; if (now.d > 0) return; now = null; w.say(null); w.gap = .35; } if ((w.gap = (w.gap || 0) - dt) > 0 || !Q.length || w.hush) return; now = Q.shift(); w.say(now.s); };
  // ---- the stick
  const S = { at: '', p: V(), v: V(), k: 1, q: new THREE.Quaternion(), f: V() };
  // ---- bones, on top of the clip; taken off again next frame
  const was = new Map(), qe = new THREE.Quaternion(), eu = new THREE.Euler();
  const bend = (b, x, y_ = 0, z = 0) => { if (!b) return; if (!was.has(b)) was.set(b, b.quaternion.clone()); b.quaternion.multiply(qe.setFromEuler(eu.set(x, y_, z))); };
  const unbend = () => { for (const [b, q] of was) b.quaternion.copy(q); was.clear(); };
  const face = (g, to, k) => { let d = to - g; d = Math.atan2(sin(d), cos(d)); return g + d * k; };
  // turn the head towards something, only as far as a neck goes
  const gaze = (h, to, far, dt) => {
    let e = 0, f = 0;
    if (to) { h.at('head', q0.set(0, 0, 0), ga); h.at('head', q0.set(0, 0, .2), gb); gb.sub(ga); q0.subVectors(to, ga); e = Math.atan2(q0.x, q0.z) - Math.atan2(gb.x, gb.z) + (h.gy || 0) * .0; e = Math.atan2(sin(e), cos(e)); f = Math.atan2(q0.y, hypot(q0.x, q0.z)) - Math.atan2(gb.y, hypot(gb.x, gb.z)) - .12; }
    h.gy = lerp(h.gy || 0, clamp(e, -far, far), damp(to ? 2.6 : 2, dt)); h.gx = lerp(h.gx || 0, clamp(f, -.35, .4), damp(2.2, dt));
    bend(h.B.neck2, -h.gx * .4, h.gy * .45); bend(h.B.head, -h.gx * .6, h.gy * .55);
  };
  // keep the clips it's mixing in step with one another, and its feet on the sand
  const WK = ['walk_old', 'walk', 'trot'], paw = ['pawFL', 'pawFR', 'pawHL', 'pawHR'], up = {}, pawAt = V(0, -.02, .03);
  const inStep = (h) => { const A = h.A.A; let m = null; for (const k of WK) if (A[k].on && (!m || A[k].w > m.w)) m = A[k]; if (!m) return; const f = m.a.time / m.a.getClip().duration; for (const k of WK) if (A[k].on && A[k] !== m) A[k].a.time = f * A[k].a.getClip().duration; };
  const ground = (h, v, dt) => { let lo = 9; for (const n of paw) lo = min(lo, h.at(n, pawAt, q0).y - h.p.y); h.p.y = lerp(h.p.y, v > 1.3 ? 0 : clamp(.017 - lo, -.09, .02), damp(16, dt)); h.u.iA.value.y = h.p.y; };
  const hiss = (d, v, f, late = 0) => { if (sound.on) sound.hiss(sound.c.currentTime + late, d, v, f); };
  const steps = (h, id) => { for (const n of paw) { h.at(n, pawAt, q0); const k = id + n, u = up[k] ||= { up: 0 }; if (q0.y > .055) u.up = 1; else if (u.up && q0.y < .034) { u.up = 0; B.print(q0.x, q0.z, h.yaw, 0); if (h === H) { B.ring(q0.x, q0.z, .5); hiss(.07, .010, 2400 + Math.random() * 900); } } } };
  const whistle = () => { if (!sound.on) return; const o = sound.v(1250, sound.c.currentTime, .34, .030, 'sine', .03); o.frequency.linearRampToValueAtTime(1900, sound.c.currentTime + .24); };
  const at = (n) => { st = n; t0 = w.t; idle = 0; };

  // ---- the story, act by act
  const give = () => { if (given) return; given = w.t; at('take'); hiss(.16, .02, 1500); };
  const setOff = () => { at('walk'); say('It’s meant to change how he uses sugar, the way eating less does.', .4); };
  const toss = (tap) => {
    let x = p.x + .5, z = p.z - 6; if (tap) { ray.setFromCamera(nd.set(tap.x, tap.y), cam); const o = ray.ray.origin, d = ray.ray.direction, k = d.y < -.01 ? -o.y / d.y : 60; x = o.x + d.x * k; z = o.z + d.z * k; }
    const dx = x - p.x, dz = min(z - p.z, -2.2), l = hypot(dx, dz), k = clamp(l, 4.4, 7) / l; F.set(clamp(p.x + dx * k, -6, 9), 0, p.z + dz * k); at('throw'); w.hush = 1; perk = 1;
  };
  const call = () => { at('come'); F.set(p.x, 0, p.z - 13); CR.call(F, w.t); say('These are the 1,317 dogs in the trial.', .8); say('Half of them get a dummy tablet, and nobody’s told which.', .6); say('Vets will follow them all for up to four years.', .8); };
  const close = () => { at('two'); Y.show(true); Y.p.set(p.x + 4.6, 0, p.z - 1.2); Y.yaw = -PI / 2; w.yv = 0; };
  w.later(.9, () => { say('Loyal is testing a daily tablet that might help old dogs live longer.', .8); });

  w.look = { bloom: .30, th: 1.05, ex: 1.0, sat: 1.05, con: 1.04, vig: .42, dof: 0, focus: 1.1, range: 1.2 };
  w.mode = () => st === 'give' || st === 'stick' ? 'go' : 'walk'; w.tool = () => p;
  // dragging turns your head: the view goes round a point just in front of your eyes
  w.pivot = () => q2.copy(cam.position); w.near = .02; w.farther = .02; w.reach = [2.6, .5, .95, 1.05]; w.under = () => .22;
  w.off = () => B.dispose(); w.S = () => ({ st, p, E, here: CR.here, given, end, H, Y, CR, G });
  w.render = (r, s, c) => { B.before(r, c, min(.05, w.fd || .016)); w.game.look.draw(s, c, w.look, w.game.T, null); };
  // evenings, one long slide from each to the next
  const evening = (e) => { const i = min(ROAD.length - 2, Math.floor(e)); B.set(ROAD[i], ROAD[i + 1], smooth(.42, 1, e - i)); };
  const eyes = (q) => { const x = clamp(E, 0, 5.999), i = Math.floor(x); return lerp(EYES[i][q], EYES[i + 1][q], smooth(.35, 1, x - i)); };
  evening(0);

  return { noArrow: true, bot: () => ({ x: 0, y: st === 'walk' || st === 'free' && w.t - t0 < 8 ? 1 : 0, jump: (st === 'give' && w.t > 13 || st === 'stick' && w.t - t0 > 1.4) && (w.bt = !w.bt) }),
    drive(dt, i) {
      w.fd = dt; y.t += dt; const e = w.t - t0, tap = i.hit || i.tap, on = i.y > .15 || abs(i.x) > .3; idle = on || tap && st !== 'walk' ? 0 : idle + dt; words(dt);
      if (st === 'give' && (tap && w.t > 1.2 || w.t > 11)) give();
      if (st === 'take' && w.t - t0 > 4.3) setOff();
      let want = 0, sx = 0; const ry = clamp(w.o?.y || 0, -1.2, 1.2);
      if (st === 'walk' || st === 'free') {
        const auto = st === 'walk' && (idle > 4.5 || w.auto); if (on) w.auto = 0; else if (auto) w.auto = 1;
        want = on ? max(i.y, abs(i.x) * .5) : auto ? .8 : 0; sx = on ? clamp(i.x * cos(ry) - i.y * sin(ry) * .9, -1, 1) * .55 : 0;
        if (tap && w.t - lastTap > .8) { lastTap = w.t; perk = 1; glance = 1.6; whistle(); if (st === 'free') CR.up?.(p, w.t); }
      }
      if (st === 'come') { const l = p.z - F.z; want = l < .25 ? 0 : clamp(l * .6, 0, .95); }
      if (st === 'fetch' && S.at === 'jaw' && (w.jt && w.t - w.jt > 1.2 && p.z - H.p.z < 3.4 || w.t - w.jt > 6)) { at('walk'); w.hush = 0; w.gone_ = 1; }
      if (st === 'walk') { if (back !== 1) want *= clamp((p.z - H.p.z - .9) / 1.7, .30, 1); if (back === 2) want = 0; } // he sets the pace
      sp = lerp(sp, want, damp(2.2, dt)); if (sp < .02 && !want) sp = 0;
      side = lerp(side, sx * sp / max(.3, want || 1), damp(2.5, dt)); p.z -= sp * dt; p.x = clamp(p.x + side * dt, -5.5, 12);
      if ((foot += sp * dt) > .66) { foot -= .66; w.lr = -(w.lr || 1); const fx = p.x + w.lr * .10, fz = p.z - .28; B.print(fx, fz, Math.atan2(side, -sp), 1); B.ring(fx, fz, 1); hiss(.10, .020, 1500 + Math.random() * 500); hiss(.14, .008, 4200, .05); }
      // walking is what brings the next evening
      if (st === 'walk' || st === 'come') { const rate = st === 'come' ? .15 : back === 1 || back === 2 ? .05 : lerp(.02, w.gone_ ? .215 : .135, clamp(sp / .7)); E = min(E + rate * dt, w.gone_ ? 6 : 3.12); }
      if (st === 'walk') {
        if (E > 1.05 && !w.c1) { w.c1 = 1; say('Labradors fed a quarter less lived about 650 evenings longer.', 1); }
        if (E >= 3.1 && !w.gone_ && !now && !Q.length) { at('stick'); S.at = 'hand'; }
        if (E > 3.75 && !w.c2) { w.c2 = 1; say('Nobody knows yet if the tablet does the same.', .8); }
        if (E > 5.0 && !w.mu) { w.mu = 1; sound.play('music_morning', .42, { fade: 2.5 }); }
        if (E > 5.5) call();
      }
      if (st === 'stick' && (tap && w.t - t0 > .6 || w.t - t0 > 7)) toss(i.tap);
      if (st === 'free') Ek = min(1, Ek + dt * .03);
      y.p.copy(p); w.me.value.copy(p);
    },
    step(dt, t) {
      const e = t - t0; if (end) B.set('gold', 'stars', smooth(0, 1, Ek) * .82); else evening(E); B.step(dt, p); const blow = B.wd;
      // ---- him: where he's going
      const thin = cam.aspect < .8 ? .40 : 1; let tx = p.x + eyes(3) * thin, tz = p.z + eyes(4), fast = 0, stop = 0, ty = null, to = null, far = .8;
      if (st === 'give') { stop = 1; if (sin(t * .5 - .4) > .75) { to = eye; far = .42; } }
      else if (st === 'take') { stop = 1; if (e < 2.6) { to = G.position; far = .95; } }
      else if (st === 'stick') { tx = p.x - .30; tz = p.z - 2.5; if (hypot(tx - H.p.x, tz - H.p.z) < .3) { stop = 1; ty = PI + .5; to = stick.position; far = .9; } }
      else if (st === 'throw') { stop = e < .9 ? 1 : 0; tx = F.x; tz = F.z; ty = Math.atan2(F.x - H.p.x, F.z - H.p.z); if (S.at === 'sand' && e > 1.4) { at('fetch'); w.hush = 0; } }
      else if (st === 'fetch') {
        if (S.at === 'sand') { const dx = H.p.x - S.p.x, dz = H.p.z - S.p.z, l = max(.01, hypot(dx, dz)); tx = S.p.x + dx / l * .60; tz = S.p.z + dz / l * .60; fast = 1.22; if (hypot(tx - H.p.x, tz - H.p.z) < .12) { stop = 1; w.mt ||= t; if (t - w.mt > .75) { S.at = 'jaw'; S.k = 0; S.f.copy(stick.position); sound.step(); w.jt = t; } } }
        else { fast = .9; tx = p.x + 1.1 * thin; tz = p.z - 2.9; stop = t - w.jt < .5 ? 1 : 0; }
      } else if (st === 'two') { tx = p.x - (thin < 1 ? .34 : .46); tz = p.z - 1.55; }
      else { // now and then something smells interesting, and now and then he looks round for you
        if (st === 'walk' && sp > .4 && !back) { sniffT -= dt; if (sniffT < 0) { sniff = 2.0; sniffT = 11 + Math.random() * 5; } }
        // one frosty evening he stops for a good long sniff. You go on, look round, and wait for him
        if (st === 'walk' && E > 3.86 && !back) { back = 1; w.bt0 = t; }
        if (back === 1) { sniff = 1.2; if (H.p.z - p.z > 3.2 || t - w.bt0 > 9) { back = 2; w.bt1 = t; } }
        if (back === 2) { if (t - w.bt1 < 2.4) sniff = 1.2; else sniff = min(sniff, .3); tx = p.x - 1.5 * thin; tz = p.z - 1.2; if (H.p.z < p.z + 2.3 || t - w.bt1 > 11) { back = 3; sniffT = 12; } }
        if (sniff > 0) { sniff -= dt; stop = 1; if (perk > .5 && !back || st !== 'walk') sniff = 0; }
        glT -= dt; if (glT < 0) { glance = 1.7; glT = 7 + Math.random() * 4; } if ((glance -= dt) > 0 && sniff <= 0 && back !== 2 && H.p.z < p.z) { to = eye; far = 1.05; }
      }
      const dx = tx - H.p.x, dz = tz - H.p.z, l = hypot(dx, dz);
      let v = stop ? 0 : clamp(l < .10 ? 0 : l * .9 + (sp > .1 ? sp * .8 : 0), 0, fast || min(1.35, .85 + max(0, l - .8) * .8 + perk * .3));
      if (st === 'two' && l < .16) { v = 0; stop = 1; ty = PI - .12; w.sat2 ||= t; }
      ds = lerp(ds, v, damp(v < ds ? 3.4 : 1.9, dt));
      if (ds > .03 && !stop && l > .05) { const a_ = l < .5 && sp > .2 ? face(Math.atan2(dx, dz), Math.atan2(side, -sp), .75) : Math.atan2(dx, dz); H.yaw = face(H.yaw, a_, damp(2.6, dt)); } else if (ty !== null) H.yaw = face(H.yaw, ty, damp(2.2, dt));
      H.p.x += sin(H.yaw) * ds * dt; H.p.z += cos(H.yaw) * ds * dt;
      { const mx = H.p.x - p.x, mz = H.p.z - p.z, ml = hypot(mx, mz); if (ml < .72 && st !== 'give' && st !== 'take') { const k = (.72 - ml) / max(ml, .01) * damp(6, dt); H.p.x += mx * k; H.p.z += mz * k; } }
      unbend();
      const seat = st === 'give' || st === 'take' && e < 3.4 || st === 'two' && w.sat2 && t - w.sat2 > .8;
      if (seat) { if (H.pose !== 'sit') { H.pose = 'sit'; if (st === 'two') { H.A.play('sit_down', .4, .85, { once: 1 }); w.sd = t; } else H.A.play('sit', .01); } else if (H.A.now === 'sit_down' && t - w.sd > 1.25) H.A.play('sit', .3); } else { H.pose = ''; H.A.gait(ds); inStep(H); }
      H.A.step(dt); perk = max(0, perk - dt * .5);
      const taking = st === 'take' ? smooth(.55, 1.1, e) * smooth(1.95, 1.4, e) : 0, chew = st === 'take' ? smooth(1.5, 1.9, e) * smooth(4.2, 3.5, e) : 0, nose = sniff > 0 ? smooth(0, .4, sniff) * (back ? 1 : smooth(2.0, 1.5, sniff)) : 0;
      const down = st === 'fetch' && S.at === 'sand' && w.mt ? smooth(0, .6, t - w.mt) : st === 'fetch' && S.at === 'jaw' ? smooth(.7, 0, t - w.jt) : 0, b = H.B;
      pitch = lerp(pitch, seat ? 1 : 0, damp(3, dt)); w.nose = lerp(w.nose || 0, back === 2 ? max(nose, .30) : nose, damp(5, dt));
      bend(b.neck1, w.nose * .62 + down * .72 - perk * .14 - pitch * .06 + taking * .22, 0); bend(b.neck2, w.nose * .52 + down * .60 + taking * .10, sin(t * .43) * .10 * (1 - pitch) * (1 - w.nose));
      gaze(H, to, far, dt); bend(b.head, w.nose * .15 + down * .25 - perk * .1, sin(t * .31) * .05 * pitch, 0);
      const jawTo = taking > .5 ? .10 : chew ? -.18 + .15 * abs(sin(t * 9)) : H.A.now === 'sit' ? -.24 : 0; jaw = lerp(jaw, jawTo, damp(14, dt)); bend(b.jaw, jaw + (S.at === 'jaw' ? .10 : 0));
      const bl = max(smooth(.10, 0, abs((t % 4.3) - 2.1) - .02), smooth(.10, 0, abs((t % 7.1) - 5.2) - .02)); bend(b.lidL, .02 + bl * .7); bend(b.lidR, .02 + bl * .7);
      const er = -perk * .25, wd = (.06 + blow * .16) * (.5 + .35 * sin(t * 4.3) + .25 * sin(t * 7.1 + 1)); bend(b.earL1, er, 0, wd); bend(b.earR1, er, 0, wd * .8); bend(b.spine2, 0, 0, sin(t * 1.9) * .006);
      wag = lerp(wag, perk > .05 || taking || chew ? .95 : st === 'two' ? .55 : seat ? .12 : ds < .1 ? .3 : .4, damp(3, dt)); w.wa = (w.wa || 0) + dt * (4.5 + wag * 7);
      for (let k = 1; k < 5; k++) bend(b['tail' + k], seat ? .05 : .02, sin(w.wa - k * .55) * wag * (.17 + k * .05)); bend(b.hips, 0, sin(w.wa) * wag * .02);
      H.update(); ground(H, ds, dt); if (ds > .05) steps(H, 'h');
      // hair is drawn thick close up and thinned out as he gets smaller
      { const d = H.p.distanceTo(cam.position), T_ = D.G.m, k = clamp(2.5 / max(d, .5), CR.on ? .20 : .42, CR.on ? .33 : 1); H.fur.geometry.instanceCount = Math.round(T_ * k); H.fur2.geometry.instanceCount = T_ * (CR.on ? .05 : .16) | 0; H.fur.material.uniforms.wide.value = (co ? 1.5 : 1) / Math.pow(k, .62); if (Y.body.visible) { Y.fur.geometry.instanceCount = T_ * min(.24, k) | 0; Y.fur2.geometry.instanceCount = T_ * .04 | 0; } }
      // ---- the young one, who has no such worries
      if (Y.body.visible) {
        const free = st === 'free'; let gx = p.x + (thin < 1 ? .32 : .44), gz = p.z - 1.62; if (free) { gx = p.x + (1.1 + sin(t * .35) * 1.5) * thin; gz = p.z - 3.3 + sin(t * .27 + 1) * 1.7; }
        const ax = gx - Y.p.x, az = gz - Y.p.z, m = hypot(ax, az), vv = m < (free ? .5 : .14) ? 0 : clamp(m * 1.3, .5, 3.1); w.yv = lerp(w.yv || 0, vv, damp(vv < w.yv ? 5 : 2.4, dt)); const sitY = !free && vv === 0;
        Y.yaw = face(Y.yaw, sitY ? PI + .16 : Math.atan2(ax, az), damp(sitY ? 3 : 4.5, dt)); Y.p.x += sin(Y.yaw) * w.yv * dt; Y.p.z += cos(Y.yaw) * w.yv * dt;
        const hx = Y.p.x - H.p.x, hz = Y.p.z - H.p.z, hm = hypot(hx, hz); if (hm < .58) { Y.p.x += hx / hm * (.58 - hm); Y.p.z += hz / hm * (.58 - hm); }
        if (sitY) { w.ys ||= t; if (t - w.ys > .5 && Y.pose !== 'sit') { Y.pose = 'sit'; Y.A.play('sit_down', .3, 1.3, { once: 1 }); w.ysd = t; } else if (Y.pose === 'sit') { if (Y.A.now === 'sit_down' && t - w.ysd > .85) Y.A.play('sit', .25); } else Y.A.gait(w.yv); } else { w.ys = 0; Y.pose = ''; Y.A.gait(w.yv); }
        Y.A.step(dt); const c = Y.B, q = sin(t * .62); gaze(Y, sitY ? q > .35 ? H.at('head', q2.set(0, 0, .05), q1) : null : null, .9, dt); bend(c.head, sin(t * 1.3) * .03, q < -.4 ? -.35 * smooth(-.4, -.7, q) : 0, 0);
        for (let k = 1; k < 5; k++) bend(c['tail' + k], 0, sin(t * 15 - k * .5) * (.22 + k * .05)); bend(c.earL1, 0, 0, wd); bend(c.earR1, 0, 0, wd * .8); Y.update(); ground(Y, w.yv, dt); if (w.yv > .1) steps(Y, 'y');
      }
      // ---- your shadow: out behind you, since the sun's ahead
      ME.set(p, Math.atan2(side, -max(sp, .3)), foot / .66 + (w.lr > 0 ? 1 : 0), clamp(sp / .8), eye.y);
      // ---- your hand. With the tablet: it comes up, waits, goes to him, and is taken away again. With the stick: it swings
      const nar = cam.aspect < .8, A_ = look.a;
      fwd.set(-sin(A_) * cos(look.b), sin(look.b), -cos(A_) * cos(look.b)); rt.set(cos(A_), 0, -sin(A_));
      if (st === 'give' || st === 'take') {
        const k = smooth(1.2, 3.0, t), g = st === 'take' ? smooth(.1, 1.05, e) : 0, bk = st === 'take' ? smooth(1.75, 2.8, e) : 0;
        q2.copy(eye).addScaledVector(fwd, nar ? .74 : .62).addScaledVector(rt, nar ? .07 : .13); q2.y -= .085 + (1 - k) * .34;
        if (g) { H.at('jaw', q0.set(0, -.026, .10), q1); q1.addScaledVector(rt, .035).addScaledVector(fwd, -.045); q1.y -= .020; q2.lerp(q1, g); } q2.y -= bk * .50; q2.addScaledVector(fwd, -bk * .35).addScaledVector(rt, bk * .16);
        G.position.copy(q2); G.position.y += sin(t * 1.3) * .003; // the arm goes back to your own shoulder, down on the right
        q0.copy(eye).addScaledVector(rt, .26).addScaledVector(fwd, -.10); q0.y -= .34; q0.sub(G.position); G.rotation.set(lerp(.30, clamp(Math.atan2(-q0.y, hypot(q0.x, q0.z)), -.2, .5), g), lerp(A_ + .16, Math.atan2(q0.x, q0.z), g), -.10); G.visible = bk < .99;
        const P = G.pill; P.position.set(0, .0300, -.018); P.rotation.set(-.42, .5, .04); P.visible = !(st === 'take' && e > 1.45);
        if (st === 'take' && e > 1.45 && !w.nom) { w.nom = 1; for (const d of [0, .32, .64, .96]) hiss(.05, .022, 1900, d); sound.play('old_dog_panting', .22, { len: 4, fade: 1.2, delay: 1.8 }); }
      } else if (st === 'stick' || st === 'throw' && e < 1.1) {
        G.pill.visible = false; G.visible = true; const k = st === 'stick' ? smooth(0, 1.3, e) : 1, d = st === 'throw' ? smooth(0, .30, e) * smooth(.46, .30, e) : 0, u = st === 'throw' ? smooth(.28, .50, e) : 0, o = st === 'throw' ? smooth(.50, 1.05, e) : 0;
        G.position.copy(eye).addScaledVector(fwd, .60 - d * .26 + u * .30).addScaledVector(rt, (nar ? .07 : .24) + d * .16 - u * .02); G.position.y -= .20 + (1 - k) * .36 + d * .16 - u * .20 + o * .75; G.rotation.set(.42 - d * .5 + u * .75, A_ + .20, -.12 + u * .2);
        if (st === 'throw' && e > .46 && S.at === 'hand') { S.at = 'air'; S.p.copy(stick.position); const T = .62 + hypot(F.x - S.p.x, F.z - S.p.z) * .085; S.v.set((F.x - S.p.x) / T, (.02 - S.p.y) / T + 4.9 * T, (F.z - S.p.z) / T); sound.whoosh(1100, .30, .07); }
      } else G.visible = false;
      // ---- the stick: in your hand, in the air, on the sand, in his mouth
      if (S.at === 'hand') { G.updateMatrixWorld(true); stick.position.set(.01, .030, -.052).applyMatrix4(G.matrixWorld); stick.quaternion.setFromEuler(eu.set(.08, .22, PI / 2)).premultiply(G.quaternion); stick.visible = true; }
      else if (S.at === 'air') { S.v.y -= 9.8 * dt; S.p.addScaledVector(S.v, dt); stick.rotation.x += dt * 12; stick.rotation.z += dt * 3.5; if (S.p.y < .02) { S.p.y = .02; B.ring(S.p.x, S.p.z, 3); if (!w.pl) { w.pl = 1; sound.thud(); hiss(.32, .05, 2600); } if (S.v.y < -1.3) S.v.set(S.v.x * .3, -S.v.y * .2, S.v.z * .3); else S.at = 'sand'; } stick.position.copy(S.p); }
      else if (S.at === 'sand') { stick.quaternion.slerp(qe.setFromEuler(eu.set(PI / 2, 0, 1.0)), damp(12, dt)); stick.position.set(S.p.x, .016, S.p.z); }
      else if (S.at === 'jaw') { H.at('jaw', q0.set(0, .004, .078), q1); S.k = min(1, S.k + dt * 4); stick.position.lerpVectors(S.f, q1, smooth(0, 1, S.k)); stick.quaternion.setFromEuler(eu.set(0, H.yaw + (H.gy || 0), PI / 2 + .06, 'YXZ')); if (st === 'two' && w.sat2 && t - w.sat2 > .2) { S.at = 'sand'; S.p.set(H.p.x - .1, 0, H.p.z - .5); sound.thud(); } }
      // ---- everyone else
      if (CR.on) { if (st === 'free') CR.follow(p, dt); CR.step(dt, t, p, H.p); if (st === 'come') { if (e > 2.4 && !w.bk) { w.bk = 1; sound.play('dogs_barking', .16, { low: 1500, fade: 3, len: 13 }); } if (e > 15 && !w.bk2) { w.bk2 = 1; sound.play('dog_bark', .22); } if (e > 27 && CR.here > 1100 && !now && !Q.length || e > 44) close(); } }
      if (st === 'two') { if (w.sat2 && t - w.sat2 > 2.2 && !w.qt) { w.qt = 1; say('“It could help other dogs, including my younger dogs someday.” Deb Hanna, whose whippet Boo was first.', 2.2); } if (w.qt && !now && !Q.length && !end) { end = t; at('free'); w.win(1.5); H.pose = Y.pose = ''; } }
    },
    camera(dt, c) {
      const t = w.t, e = t - t0, nar = c.aspect < .8; let a_ = eyes(0), b_ = eyes(1), f_ = eyes(2), k = 1.5, hi = TALL, ox = 0, oz = 0; const f = w.look;
      if (st === 'give' || st === 'take') { const n = smooth(0, 8, t); a_ = .40 - n * .05; b_ = -.25; f_ = 34; hi = 1.02; if (st === 'take') k = 1.8; }
      else if (st === 'stick') { a_ = .02; b_ = -.24; k = 1.4; }
      else if (st === 'throw' || st === 'fetch') { q0.copy(st === 'throw' ? stick.position : H.p); if (e < .6 && st === 'throw') q0.copy(F); a_ = -Math.atan2(q0.x - p.x, p.z - q0.z) * .8; a_ = clamp(a_, -.6, .6); b_ = st === 'throw' && S.at === 'air' ? -.08 : -.17; k = 2.2; }
      else if (st === 'walk' && back === 2) { const d = max(.5, H.p.z - p.z); a_ = PI - Math.atan2(p.x - H.p.x, d) * .75 - .10; b_ = -.24; k = 1.7; }
      else if (st === 'come') { const g = smooth(10, 23, e); a_ = .02; b_ = lerp(-.05, -.235, g); f_ = lerp(48, 42, g); hi = lerp(TALL, 6.6, g); ox = 1.2 * g; oz = 8.6 * g; k = 1.3; }
      else if (st === 'two') { const g = smooth(0, 4.2, e); a_ = .03; b_ = lerp(-.235, -.13, g); f_ = lerp(42, 38, g); hi = lerp(6.6, 1.12, g); ox = 1.2 * (1 - g); oz = lerp(8.6, .45, g); }
      else if (st === 'free') { a_ = .05; b_ = -.13; f_ = 48; k = .9; }
      if (nar) { if (st === 'walk' && back !== 2) a_ *= .55; f_ = min(64, f_ * 1.28); if (st === 'two') oz += 1.0; }
      if (t < .06) { look.a = a_; look.b = b_; look.f = f_; w.eh = hi; } const s = damp(k, dt), cr = st === 'come' || st === 'two';
      look.a = lerp(look.a, a_, s); look.b = lerp(look.b, b_, s); look.f = lerp(look.f, f_, s); w.eh = cr ? lerp(w.eh, hi, damp(4, dt)) : lerp(w.eh, hi, damp(1.4, dt)); w.ox = lerp(w.ox || 0, ox, damp(cr ? 4 : 1.2, dt)); w.oz = lerp(w.oz || 0, oz, damp(cr ? 4 : 1.2, dt));
      // each step carries your head a little
      const ph = (foot / .66) * PI, am = clamp(sp / .8); eye.set(p.x + w.ox + sin(ph) * (w.lr || 1) * .012 * am, w.eh + (cos(ph * 2) * -.013) * am + sin(t * .9) * .003, p.z + w.oz);
      fwd.set(-sin(look.a) * cos(look.b), sin(look.b), -cos(look.a) * cos(look.b)); c.position.copy(eye); c.up.set(0, 1, 0); c.lookAt(q0.copy(eye).add(fwd));
      if (abs(c.fov - look.f) > .005 || c.near !== .16) { c.fov = look.f; c.near = .16; c.far = 2600; c.updateProjectionMatrix(); }
      const near = st === 'give' || st === 'take' ? 1 - smooth(2.4, 4.2, st === 'take' ? e : 0) : 0; f.dof = near > .01 ? 5 * near : 0; f.focus = lerp(f.focus, H.at('head', q0.set(0, .03, .05), q1).distanceTo(c.position), damp(5, dt)); f.range = 1.25;
    }
  };
};
