// How a rabbit moves. The legs are driven by the ground actually covered, never by a clock, so the feet
// push when they're down. A slow hop and a flat-out bound only swap over at the moment both are gathered up.
import { THREE, lerp, damp, clamp, smooth, min, max, abs, sin, cos, exp, PI, TAU } from './kit.js';

export function hopper(S, size = 3.6) {
  const B = {}; S.g.traverse((o) => { if (o.isBone) B[o.name] = o; });
  const A = {}; for (const n of ['idle', 'hop', 'run']) { const a = S.A[n].a; a.reset(); a.setLoop(THREE.LoopRepeat); a.play(); a.timeScale = n === 'idle' ? 1 : 0; A[n] = { a, d: a.getClip().duration, w: n === 'idle' ? 1 : 0 }; a.setEffectiveWeight(A[n].w); }
  const k = size / 3.6, spring = () => ({ x: 0, v: 0 }), ear = [spring(), spring()], tail = spring(); let ph = 0, g = 'hop', still = 1, sp = 0, turn = 0, yaw = null, lift = 0, tilt = 0, pv = 0, airT = 0, down = 0, tm = 0, look = 0, lookTo = 0, lookIn = 2;
  const to = (s, x, f, d, dt) => { s.v += ((x - s.x) * f - s.v * d) * dt; s.x += s.v * dt; };
  const H = { lift: 0, tilt: 0, lean: 0, beat: 0,
    step(dt, { speed, air = false, vy = 0, turning = 0 }) {
      tm += dt; dt = min(dt, .05); sp = lerp(sp, speed, damp(10, dt)); const v = sp / k, go = speed / k > .35; turn = lerp(turn, clamp(turning, -4, 4), damp(7, dt)); const p0 = ph; let wi = 0;
      if (air) { // stretched on the way up, reaching for the ground on the way down
        airT += dt; g = 'run'; const want = lerp(.60, .36, smooth(-7, 7, vy)); ph = lerp(ph > .8 ? ph - 1 : ph, want, damp(airT < .12 ? 26 : 9, dt)); still = 0; down = 1; }
      else { airT = 0; if (go) { still = 0; const rate = g === 'run' ? clamp(v / 4.1, 1.45, 3.4) : clamp(v / 1.45, 1.05, 2.5); ph += rate * dt; } else if (!still) { ph += dt * (down ? 3.2 : 2.4); }
        if (ph >= 1) { ph -= 1; down = 0; if (!go) { still = 1; ph = 0; } g = v > (g === 'run' ? 2.7 : 3.4) ? 'run' : 'hop'; } if (ph < .08 && go && v > 5) g = 'run'; if (still) wi = 1; }
      const q = ((ph % 1) + 1) % 1, f = damp(wi ? 9 : 17, dt); for (const n in A) { const a = A[n]; a.w = lerp(a.w, wi ? +(n === 'idle') : +(n === g), f); if (n !== 'idle') a.a.time = q * a.d; } const s = A.idle.w + A.hop.w + A.run.w; for (const n in A) A[n].a.setEffectiveWeight(A[n].w / s); S.mx.update(dt);
      const run = A.run.w / s, hop = A.hop.w / s, arc = (a, b) => { const t = (q - a) / (b - a); return t > 0 && t < 1 ? 4 * t * (1 - t) : 0; };
      // off the ground between the push and the landing, nose up then nose down
      const L = air ? 0 : (run * .20 * arc(.24, .64) + hop * .07 * arc(.42, .92)) * k, T = air ? 0 : run * .13 * sin((q - .12) * TAU) + hop * .05 * sin((q - .30) * TAU); lift = lerp(lift, L, damp(34, dt)); tilt = lerp(tilt, T, damp(26, dt)); H.lift = lift; H.tilt = tilt; H.lean = lerp(H.lean, -turn * .075 * min(1, sp / 5), damp(8, dt)); H.beat = p0 < .08 && ph >= .08 || p0 < .60 && ph >= .60 ? 1 : 0;
      const vv = (lift - pv) / max(dt, .001) + (air ? vy : 0); pv = lift;
      // the parts that follow along: spine and head into the turn, ears a beat behind, tail up
      const t = turn * .055; B.spine1?.rotateY(t); B.spine2?.rotateY(t); B.chest?.rotateY(t); B.neck?.rotateY(t * 1.5); if (still) { if ((lookIn -= dt) < 0) { lookIn = 1.4 + Math.random() * 3.4; lookTo = Math.random() < .35 ? 0 : (Math.random() - .5) * .9; } } else { lookTo = 0; lookIn = .8; } look = lerp(look, lookTo, damp(still ? 5 : 9, dt)); B.head?.rotateY(t * 1.5 + look); B.head?.rotateX(-tilt * .75); B.chest?.rotateX(run * .07 * cos((q - .1) * TAU)); B.spine1?.rotateX(run * .09 * cos((q - .02) * TAU)); if (B.nose) B.nose.rotateX(sin(tm * 21) * .10 * (sin(tm * 1.3) > -.2 ? 1 : .15));
      ear.forEach((e, i) => { to(e, clamp(vv * .10, -.55, .55) - min(.42, v * .045) + still * sin(tm * .9 + i * 2.2) * .04, 95 + i * 22, 9, dt); const s = i ? -1 : 1, b = B[i ? 'earR1' : 'earL1'], c = B[i ? 'earR2' : 'earL2']; b?.rotateX(e.x * .7); c?.rotateX(e.x * .8 + e.v * .012); b?.rotateZ(s * (-turn * .02 * s + abs(e.x) * .14)); }); to(tail, clamp(-vv * .08, -.4, .4), 120, 11, dt); B.tail?.rotateX(tail.x); } };
  H.step(.016, { speed: 0 }); return H;
}
