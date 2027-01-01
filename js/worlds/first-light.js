// Science Corp. A page nobody with this disease can read; then in through the eye to the chip, up through the nerve cells, and back out to read it.
import { THREE, V, TAU, PI, sin, cos, abs, min, max, lerp, damp, clamp, hypot, smooth, exp } from '../kit.js';
import { sound } from '../audio.js';
import { page, view, LINES, PW, PH, PIT } from './first-light-view.js';
import { retina, onwall, FX, FY } from './first-light-retina.js';
import { forest } from './first-light-cells.js';

export const load = async (l) => { const [tex, ve, porch, cells, list] = await Promise.all([l.tex('eye/retina.webp', { data: 1, clamp: 1 }), l.tex('eye/vessels.webp', { data: 1, clamp: 1 }), l.tex('eye/porch.webp', { data: 1 }), l.bin('eye/cells.bin'), l.json('eye/cells.json')]); return { tex, ve, porch, cells: cells.buffer ? cells.buffer.slice(cells.byteOffset, cells.byteOffset + cells.byteLength) : cells, list }; };
export const mode = 'go';
export default (w, A) => {
  const S = w.scene, coarse = w.game.coarse, cam = w.game.cam, q0 = V(), q1 = V(), UP = V(0, 1, 0);
  S.background = null; S.fog = null; w.hemi.intensity = 0; w.sun.intensity = 0; w.sun.castShadow = false; w.fps = true; w.doorDim = 1;
  A.porch.generateMipmaps = true; A.porch.minFilter = THREE.LinearMipmapLinearFilter; A.porch.wrapS = THREE.RepeatWrapping; A.porch.needsUpdate = true; A.tex.anisotropy = 8;
  const L_ = { eye: { flat_: 0, still: 2, bloom: .10, th: 1.1, ex: 1.05, sat: 1.04, con: 1, vig: .1, dof: 0, ao: 0 }, wall: { bloom: .10, th: 1.2, ex: 1.0, sat: 1.05, con: 1.02, vig: .25, dof: 0, ao: 0 }, cells: { bloom: .22, th: 1.15, ex: .92, sat: 1.04, con: 1.03, vig: .28, dof: 0, ao: 0 } }; w.look = L_.eye;
  const P = page(), Vw = view(A.porch, P), VU = Vw.U; S.add(Vw); const RT = retina(A.tex, A.ve); S.add(RT); RT.visible = false; let FO = null;
  // the two letters the glasses are looking at on the way in
  const th = P.L.filter((q) => q.w === 1).slice(0, 2), GX = (th[0].x + th[1].x) / 2 + .1, GY = th[0].y, ZOOM = 2.6, lit = P.lit(GX, GY, ZOOM); RT.put(lit.map((v, i) => v)); VU.zoom.value = ZOOM;
  // a lid, to go in and out through
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { r: { value: 2 }, asp: { value: 1.6 } }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform float r,asp;void main(){vec2 p=v*vec2(asp,1.);float a=atan(p.y,p.x),l=length(p)/length(vec2(asp,1.))+.004*sin(a*23.)*cos(a*37.+1.);gl_FragColor=vec4(.004,.002,.002,smoothstep(r-.05,r,l));}' })); lid.renderOrder = 99; lid.frustumCulled = false; S.add(lid); const LR = lid.material.uniforms;
  const note = (f, d, v, k = 0, ty = 'sine') => { if (sound.on) sound.v(f, sound.c.currentTime + k, d, v, ty, .02); }, breath = (f, d, v) => { if (sound.on) sound.hiss(sound.c.currentTime, d, v, f); };
  let st = 'page', at = 0, T = 0, idle = 0, gx = 0, gy = 2, tx = 0, ty = 2, held = 0, flash = 0, fi = 0, look = [0, 0], lk = [0, 0], fov = 44, snap = 1, won = 0, line = 0, moved = 0, rise = 0; const once = {}, say = (k, s) => { if (!once[k]) { once[k] = 1; w.say(s); } }, go = (s) => { st = s; at = 0; idle = 0; snap = 1; w.say(null); };
  const tall = () => max(1, 1.25 / cam.aspect), cp = V(), cl = V(), wp = V(), wl = V();
  const show = () => { Vw.visible = st === 'page' || st === 'see' || st === 'read'; RT.visible = st === 'wall' || st === 'dive'; if (FO) FO.visible = st === 'cells' || st === 'rise'; w.look = Vw.visible ? L_.eye : RT.visible ? L_.wall : L_.cells; };
  // where somebody is looking: the pointer, or a finger pushing it about
  const gaze = (dt, i) => { const m = w.game.input?.m, h = Math.tan(cam.fov * PI / 360) * 57.29, X = h * cam.aspect; if (m?.hover && !coarse && !w.game.input.bot) { const nx = m.x * X, ny = m.y * h; if (hypot(nx - tx, ny - ty) > .05) { idle = 0; moved += hypot(nx - tx, ny - ty); } tx = nx; ty = ny; } else { const dx = (i.x || 0) * dt * 13 - (i.turn || 0) * 17, dy = (i.y || 0) * dt * 10 + (i.tilt || 0) * 17; if (dx || dy) { idle = 0; moved += hypot(dx, dy); } tx += dx; ty += dy; }
    tx = clamp(tx, -min(X * .96, PW * .56), min(X * .96, PW * .56)); ty = clamp(ty, -min(h * .94, PH * .6), min(h * .94, PH * .6)); };
  const S_ = { page: ['Late macular degeneration takes away whatever you look at.', 'These glasses and a chip can bring some of it back.'] };
  const bot = () => { const u = P.L.find((q) => !q.got) || P.L[0]; if (st === 'read' || st === 'see') { const dx = u.x - gx, dy = u.y - gy, l = max(1, hypot(dx, dy)); return { x: dx / l, y: dy / l }; } if (st === 'cells') return { held: 1 }; return { x: st === 'page' ? sin(T * .7) * .6 : 0, y: 0, jump: at > 9 && (T % 1) < .1 }; };
  return {
    mode: () => st === 'cells' ? 'still' : 'go', S: () => [st, at, moved, held, won, P.L.filter((q) => q.got).length], bot, get tris() { return FO?.tris.n; },
    skip(s) { if (s === 'wall' || s === 'cells' || s === 'see' || s === 'read' || s === 'rise') { if (s === 'cells' || s === 'rise') { FO ||= mk(); } if (s === 'see' || s === 'read') { gx = tx = GX; gy = ty = GY; } LR.r.value = 2; go(s); show(); } if (s === 'end') { P.L.forEach((q) => q.got = 1); go('read'); show(); } },
    camera(dt, c) { c.up.set(0, 1, 0); const k = snap ? 1 : damp(3.2, dt); cp.lerp(wp, k); cl.lerp(wl, k); snap = 0; c.position.copy(cp); c.lookAt(cl); if (lk[0] || lk[1]) { c.rotateOnWorldAxis(UP, lk[0]); c.rotateX(lk[1]); } if (abs(c.fov - fov) > .01) { c.fov = fov; c.updateProjectionMatrix(); } RT.U.eye.value.copy(c.position); LR.asp.value = VU.asp.value = c.aspect; VU.tf.value = Math.tan(c.fov * PI / 360); },
    drive(dt, i) {
      T += dt; at += dt; idle += dt; const act = i.hit || i.tap; VU.T.value = T; show();
      { const f = st === 'wall' || st === 'cells' || st === 'rise' ? 1 : 0; look[0] = clamp((look[0] + (i.turn || 0) * f + (st === 'wall' ? 0 : 0)) * (f ? 1 : exp(-dt * 3)), -.9, .9); look[1] = clamp((look[1] + (i.tilt || 0) * f) * (f ? 1 : exp(-dt * 3)), -.5, .7); if (st === 'rise') { look[0] *= exp(-dt * 1.5); look[1] *= exp(-dt * 1.5); } const k = damp(8, dt); lk[0] = lerp(lk[0], look[0], k); lk[1] = lerp(lk[1], look[1], k); }
      if (st === 'page' || st === 'see' || st === 'read') { wp.set(0, 0, 0); wl.set(0, 0, -1); lk[0] = lk[1] = 0; }

      w.dark = st === 'page' && at > .6 || st === 'read' || st === 'see' && at > 1.2;
      if (st === 'page') { fov = 44 * min(1.5, tall()); gaze(dt, i); const k = damp(7, dt); gx = lerp(gx, tx, k); gy = lerp(gy, ty, k); VU.sc.value = 1; VU.day.value = 1; LR.r.value = lerp(0, 2, smooth(0, 1.6, at)); if (at > 3.4) say(1, S_.page[0]); if (at > 9 && moved > 6 || at > 13) say(2, S_.page[1]);
        if (once[2] && act || idle > 60 && once[2]) { st = 'shut'; at = 0; w.say(null); breath(500, .5, .04); note(196, 2.4, .05); } }
      if (st === 'shut') { Vw.visible = true; w.look = L_.eye; RT.visible = false; if (FO) FO.visible = false; LR.r.value = lerp(1.1, 0, smooth(0, 1.1, at)); if (at > 1.25) { go('wall'); show(); note(98, 7, .06); note(147, 7, .04, .3); note(220, 6, .03, .8); } }

      // the back of the eye, from just behind the lens
      if (st === 'wall') { const k = smooth(0, 11, at), F = onwall(FX, FY); fov = 50 * min(1.35, tall()); LR.r.value = lerp(0, 2, smooth(.1, 2.4, at)); q1.set(1.6, 1.1, 7.6); q0.copy(F).multiplyScalar(.50).add(V(.8, .55, .3)); wp.lerpVectors(q1, q0, k); wl.set(-1.4, .1, -12).lerp(F, smooth(.0, .8, k)); RT.U.lamp.value.set(wp.x * .5 + 1.4, wp.y * .5 + 1.6, wp.z + 3); RT.U.beam.value = smooth(15.5, 17, at) * (.75 + .25 * smooth(-.2, .2, sin(T * 9)));
        if (at > 2.4) say(3, 'The back of the eye. The pale patch has gone blind.'); if (at > 10) say(4, 'That tile is the chip. Two millimetres wide. It runs on light.');
        if (!FO && at > 5) { FO = mk(); FO.visible = false; } if (at > 17) say(41, 'And that’s the page, upside down, as in every eye.'); if (at > 18 && act || at > 60) { st = 'dive'; at = 0; w.say(null); note(110, 3, .06); breath(300, 2, .05); } }
      if (st === 'dive') { FO ||= mk(); FO.visible = false; const F = onwall(FX, FY), k = smooth(0, 2.6, at); q0.copy(F).multiplyScalar(.50).add(V(.8, .55, .3)); q1.copy(F).multiplyScalar(.985); wp.lerpVectors(q0, q1, k ** 1.6); wl.copy(F); lk[0] = lk[1] = 0; LR.r.value = lerp(2, 0, smooth(1.5, 2.5, at)); if (at > 2.55) { go('cells'); show(); note(131, 5, .05); note(196, 5, .04, .4); note(294, 6, .03, .9); } }

      // under the nerve cells
      if (st === 'cells' || st === 'rise') { const U = FO.U; U.T.value = T; if (st === 'cells') LR.r.value = lerp(0, 2, smooth(.1, 2.2, at)); fov = 66 * min(1.2, tall());
        const on = st === 'cells' && i.held && at > 2 || st === 'rise' && at < 3.2; if (on) { if (st === 'cells') held += dt; if (T - flash > 1.05) { flash = T; U.ft.value.setComponent(fi++ % 4, T); note(330 + 40 * (fi % 3), .5, .03); note(660, 1.2, .02, .35); note(990, 1.6, .014, .7); } } U.red.value = lerp(U.red.value, on ? 1 : 0, damp(on ? 14 : 4, dt)) * 1;
        if (st === 'cells') { const a = at * .012; wp.set(.2 + sin(a) * 1.2, .9 + .55 * smooth(0, 9, at), 4.0 - .9 * smooth(0, 14, at)); wl.set(-.4, 2.9 + .5 * smooth(0, 10, at), -8); if (at > 1.8) say(5, 'One of its 378 pixels, with living cells above it.'); if (at > 9.5) say(6, 'Every cell here was traced from a real one.');
          if (held > .5) say(7, 'The picture comes in as infrared, which nobody can see.'); if (held > 7.5) say(8, 'The pixel turns it into current. The cells pass it on.'); if (held > 13.5) { go('rise'); snap = 0; } }
        // and up, with the signal
        if (st === 'rise') { const k = smooth(0, 7.5, at), j = smooth(6, 13, at); q0.set(.2, 1.4, 3.1); wp.set(lerp(.2, 1.5, k) + j * j * 95, lerp(1.4, 15.1, k) + j * .9, lerp(3.1, .3, k)); wl.set(lerp(-.4, 14, smooth(3, 7.5, at)) + j * j * 95, lerp(3.4, 14.4, smooth(0, 6.5, at)) + lerp(4, 0, smooth(3, 7.5, at)) * smooth(0, 2, at), lerp(-8, 0, smooth(3.5, 8, at))); if (at > 3.2 && T - flash > .8 && at < 12) { flash = T; U.ft.value.setComponent(fi++ % 4, T - .55); note(392 + 60 * (fi % 4), 1.4, .022); } if (at > 5) say(9, 'The brain has to learn what it means.'); LR.r.value = lerp(2, 0, smooth(11.2, 13, at)); if (at > 13.1) { gx = tx = GX; gy = ty = GY; go('see'); show(); } } }

      // back out, with the glasses on
      if (st === 'see' || st === 'read') { fov = max(lerp(44, 27, smooth(.5, 4, st === 'see' ? at : 9)) * min(1.5, tall()), 2 * Math.atan(PW * .52 / cam.aspect / 57.29) * 180 / PI); VU.sc.value = 1; LR.r.value = st === 'see' ? lerp(0, 2, smooth(.1, 1.8, at)) : 2; VU.pr.value = st === 'see' ? smooth(1.6, 3.0, at) : won ? 1 - smooth(.6, 1.8, T - won) : 1; if (won) { const k = smooth(.4, 5.5, T - won); fov = lerp(fov, max(37 * min(1.5, tall()), fov), k); VU.up.value = 4.3 * min(1.5, tall()) * k; tx = lerp(tx, 0, damp(1.2, dt)); ty = lerp(ty, 0, damp(1.2, dt)); VU.all.value = lerp(0, 4.6, smooth(1, 6.5, T - won)); } if (st === 'see') { if (at > 1.5 && !once.a) { once.a = 1; note(262, 4, .05); note(330, 4, .04, .25); note(392, 5, .04, .5); note(523, 6, .03, .9); } if (at > 3.2) say(10, 'Roughly what people see. White lines, a letter or two at a time.'); if (at > 6) { st = 'read'; at = 0; idle = 0; } } else {
          if (!won) gaze(dt, i); if (idle > 7 && !won) { const u = P.L.find((q) => !q.got); if (u) { const l = max(.3, hypot(u.x - tx, u.y - ty)); tx += (u.x - tx) / l * dt * 2.2; ty += (u.y - ty) / l * dt * 2.2; } } const k = damp(6, dt); gx = lerp(gx, tx, k); gy = lerp(gy, ty, k);
          for (const u of P.L) if (!u.got && abs(u.x - gx) < 1.0 && abs(u.y - gy) < 1.25) { u.got = 1; note(392 * 2 ** ([0, 2, 4, 7, 9][(u.c.charCodeAt(0)) % 5] / 12), .5, .022); }
          const full = (j) => { const q = P.L.filter((u) => u.j === j); return q.filter((u) => u.got).length >= q.length - 1; }; let n = 0; while (n < 4 && full(n)) n++; if (n > line) { line = n; if (n < 4) w.say('“' + LINES.slice(0, n).join(' ') + ' …'); else { w.say(null); [262, 330, 392, 523, 659].forEach((f, q) => note(f, 5, .045, q * .22)); won = T; } } }
        if (won && T - won > 3) say(111, 'Everything you read, put together.'); if (won && T - won > 8.5) say(112, 'Somebody said that after getting the chip.'); if (won && T - won > 14) say(12, 'A year on, 27 of the 32 people tested could read letters and words.'); if (won && T - won > 21) say(13, 'One person in France has read a 300-page novel with it.'); if (won && T - won > 28 && !w.won) w.win(1); }
      VU.g.value.set(gx, gy); VU.look.value.set(gx, gy);
    } };
  function mk() { const f = forest(A.cells, A.list, null, lit, coarse); S.add(f); return f; }
};
