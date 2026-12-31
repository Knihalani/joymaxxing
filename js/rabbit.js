// How a rabbit moves. No recorded clips: every foot is put down on the real ground and stays exactly where it
// landed until it pushes off again. The spine folds and stretches between the two pairs, and the head stays level.
// Lengths in here are in the model's own size (it's about 0.4 long); `size` is how much bigger it stands in the world.
import { THREE, V, lerp, damp, clamp, smooth, min, max, abs, sin, cos, sqrt, PI, TAU } from './kit.js';
const Q = () => new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), q1 = Q(), q2 = Q(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), e1 = V(), e2 = V(), e3 = V(), a = V(), b = V(), c = V(), d = V(), t = V();
const frac = (x) => x - Math.floor(x), rx = (q, r) => q.multiply(q1.setFromAxisAngle(X, r)), ry = (q, r) => q.multiply(q1.setFromAxisAngle(Y, r)), rz = (q, r) => q.multiply(q1.setFromAxisAngle(Z, r));
// the turn that takes one pair of directions onto another
const basis = (m, x, n) => { e1.copy(x).normalize(); e3.copy(n).addScaledVector(e1, -n.dot(e1)).normalize(); e2.crossVectors(e3, e1); return m.makeBasis(e1, e2, e3); };
const swing = (q, x0, n0, x, n) => { basis(m1, x0, n0).transpose(); basis(m2, x, n).multiply(m1); return q.setFromRotationMatrix(m2); };

export function hopper(S, size = 3.6, ground = null) {
  // read the skeleton as it stands, then never let the clips near it again
  for (const k in S.A || {}) S.A[k].a.stop(); S.g.updateMatrixWorld(true); const inv = S.g.matrixWorld.clone().invert(), B = {}, list = [];
  S.g.traverse((o) => { if (!o.isBone) return; m1.multiplyMatrices(inv, o.matrixWorld); const r = { o, n: o.name, P: V(), R: Q(), p: V(), D: Q() }; m1.decompose(r.P, r.R, a); r.up = B[o.parent?.name] || null; if (!r.up) { r.pq = Q(); r.pm = new THREE.Matrix4().multiplyMatrices(inv, o.parent.matrixWorld); r.pm.decompose(a, r.pq, b); r.pi = r.pm.clone().invert(); } r.L = r.up ? r.P.clone().sub(r.up.P) : r.P.clone(); B[o.name] = r; list.push(r); });
  const leg = (side, front) => { const [h, k, an, to] = (front ? ['humerus', 'forearm', 'hand', 'pawF'] : ['thigh', 'shin', 'foot', 'toes']).map((n) => B[n + side]); const A = k.P.clone().sub(h.P), C = an.P.clone().sub(k.P); return { front, side: side === 'L' ? 1 : -1, h, k, an, to, A, C, F: to.P.clone().sub(an.P), la: A.length(), lb: C.length(), n: V().crossVectors(A, C).normalize(), rest: V(to.P.x, 0, to.P.z), y: to.P.y, w: V(), p: V(to.P.x, 0, to.P.z), s: V(), down: true, u: 0, T: .2, roll: 0, r0: 0 }; };
  const HL = leg('L', 0), HR = leg('R', 0), FL = leg('L', 1), FR = leg('R', 1), legs = [HL, HR, FL, FR];
  const spring = () => ({ x: 0, v: 0 }), ear = [spring(), spring()], tail = spring(), dip = spring(), pull = (s, to, k, z, dt) => { s.v += ((to - s.x) * k - s.v * z) * dt; s.x += s.v * dt; };
  let ph = 0, go = 0, sp = 0, turn = 0, air = 0, airT = 0, rise = 0, tm = 0, look = 0, lookTo = 0, nod = 0, nodTo = 0, wait = 1.5, sit = 0, sitTo = 0, wash = 0, washT = 0, fold = 0, tip = 0, hy = 0, hv = 0, pz = 0, lean = 0, wy = 0, first = true; const cen = V();
  // the ground under a point given in the rabbit's own space
  const floor = (p) => { if (!ground) { p.y = 0; return p; } S.g.localToWorld(p); ground(p); return S.g.worldToLocal(p); };
  const plant = (f) => { f.down = true; floor(f.w.copy(f.p)); f.p.copy(f.w); S.g.localToWorld(f.w); }, lift = (f, T) => { f.down = false; f.s.copy(f.p); f.r0 = f.roll; f.u = 0; f.T = T; };
  const H = { beat: 0, sit: 0,
    // plant everything where it stands: after being put somewhere new
    reset() { first = true; },
    step(dt, { speed, air: up = false, vy = 0, turning = 0, gaze = 0 }) {
      dt = min(dt, .05); tm += dt; if (!(dt > 0)) return; S.g.updateWorldMatrix(true, false); if (first) { first = false; for (const f of legs) { f.p.copy(f.rest); f.roll = 0; plant(f); } go = 0; ph = 0; }
      const v0 = speed / size; sp = lerp(sp, v0, damp(12, dt)); turn = lerp(turn, clamp(turning, -5, 5), damp(8, dt)); const v = max(sp, .12), s = smooth(.25, 1.9, v), hz = lerp(1.65, 2.55, s), hb = lerp(.52, .27, s), fb = lerp(.46, .21, s), t1 = lerp(.60, .55, s), gap = lerp(.03, .10, s), TD = [0, .025, t1, t1 + gap], stride = v / hz; H.beat = 0;
      const was = air; air = lerp(air, +up, damp(up ? 16 : 13, dt)); if (up) { if (!airT) for (const f of legs) if (f.down) lift(f, .3); airT += dt; rise = lerp(rise, clamp(vy / 8, -1, 1), damp(9, dt)); go = 0; }
      else { if (airT) { dip.v -= clamp(abs(vy) * .02 + airT * .55, .1, .75); H.beat = 1; if (v0 > .15) { go = 1; ph = t1 + .02; } for (const f of legs) if (f.front || v0 <= .15) { f.p.lerp(floor(t.copy(f.rest)), .6); plant(f); } else lift(f, .2); airT = 0; }
        if (!go && v0 > .13) { go = 1; ph = .04; } }
      if (go) { const p0 = ph; ph += hz * dt * (v0 < .1 ? .9 : 1); if (ph >= 1) { ph -= 1; H.beat = 1; if (v0 < .13) go = 0; } if (p0 < t1 && ph >= t1) H.beat = 1; }
      // where each foot is
      let moving = 0; for (const f of legs) if (!f.down && !go && !up) moving++;
      legs.forEach((f, i) => {
        if (up) { // stretched out behind on the way up, reaching for the ground on the way down
          const k = rise * .5 + .5; if (f.front) t.set(f.rest.x * 1.0, lerp(-.012, .050, k), f.rest.z + lerp(.050, .030, k)); else t.set(f.rest.x * 1.15, lerp(.032, .062, k), lerp(.085, -.315, smooth(.12, .85, k))); f.p.lerp(t, damp(airT < .1 ? 22 : 13, dt)); f.roll = lerp(f.roll, f.front ? lerp(.25, 1.45, k) : lerp(.10, 2.95, smooth(.12, .85, k)), damp(14, dt)); return; }
        if (go) { const bt = f.front ? fb : hb, q = frac(ph - TD[i]), tr = stride * bt; if (q < bt) { if (!f.down) plant(f); const k = q / bt; f.roll = f.front ? lerp(.12, .95, smooth(.45, 1, k)) : lerp(0, lerp(.75, 1.15, s), smooth(.40, 1, k)); }
          else { const T = (1 - bt) / hz; if (f.down) lift(f, T); const u = f.u = (q - bt) / (1 - bt), u2 = u * u, u3 = u2 * u; // leaves the ground at ground speed and meets it again at ground speed
            const z1 = (f.front ? f.rest.z + lerp(.0, .012, s) + (i === 3 ? .022 : -.012) * s : lerp(.018, -.035, s)) + tr * .5, w1 = f.rest.x * (f.front ? 1 - .25 * s : 1 + .30 * s), m0 = -v * T * (f.front ? .55 : .62 + .55 * s), n1 = -v * T * .55;
            f.p.z = (2 * u3 - 3 * u2 + 1) * f.s.z + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * z1 + (u3 - u2) * n1; f.p.x = lerp(f.s.x, w1, smooth(0, .8, u)); const h = f.front ? lerp(.030, .062, s) : lerp(.034, .062, s); t.set(f.p.x, 0, f.p.z); floor(t); f.p.y = lerp(f.s.y, t.y, smooth(0, .5, u)) + h * Math.pow(sin(PI * Math.pow(u, .85)), 1.15);
            f.roll = f.front ? (u < .4 ? lerp(f.r0, 1.75, smooth(0, .4, u)) : lerp(1.75, .15, smooth(.4, .95, u))) : (u < .22 ? lerp(f.r0, lerp(1.5, 2.45, s), smooth(0, .22, u)) : lerp(lerp(1.5, 2.45, s), -.12, smooth(.22, .86, u))); } }
        else if (f.down) { f.roll = lerp(f.roll, 0, damp(14, dt)); t.copy(f.w); S.g.worldToLocal(t); const off = Math.hypot(t.x - f.rest.x, t.z - f.rest.z - (f.front ? -.01 : .012)); if (off > .032 && moving < (f.front ? 1 : 2) && !(f.front && sit > .1)) { f.p.copy(t); lift(f, .15 + min(.09, off * .5)); moving++; } }
        else { f.u = min(1, f.u + dt / f.T); const e = smooth(0, 1, f.u); t.copy(f.rest); t.z += f.front ? -.01 : .012; floor(t); f.p.lerpVectors(f.s, t, e); f.p.y += sin(PI * f.u) * .022; f.roll = lerp(f.r0, 0, e) + sin(PI * f.u) * .5; if (f.u >= 1) plant(f); }
        if (f.down) { f.p.copy(f.w); S.g.worldToLocal(f.p); } });
      // standing about: looks around, sits up for a better view, washes its face
      const still = !go && !up; if (still) { if ((wait -= dt) < 0) { const k = Math.random(); wait = 1.1 + Math.random() * 2.6; if (washT > 0) { washT = 0; sitTo = Math.random() < .5 ? 1 : 0; } else if (sitTo && k < .4) sitTo = 0; else if (k < .16) { sitTo = 1; wait = 2.4 + Math.random() * 2; } else if (sitTo && k < .7) { washT = 1; wait = 1.9; lookTo = 0; nodTo = .3; } else { lookTo = k < .4 ? 0 : (Math.random() - .5) * 1.15; nodTo = (Math.random() - .45) * .35; } } } else { sitTo = washT = 0; lookTo = 0; nodTo = 0; wait = 1.2; }
      if (H.pose !== undefined && still) { sitTo = H.pose; washT = 0; wait = 1; } sit = lerp(sit, sitTo, damp(sitTo ? 4.5 : 9, dt)); H.sit = sit; wash = lerp(wash, washT, damp(7, dt)); const lk = H.face !== undefined && still ? H.face : lookTo; look = lerp(look, lk + gaze, damp(still ? 6 : 10, dt)); nod = lerp(nod, nodTo, damp(6, dt));
      // the body between the feet
      const w = TAU * ph, k = go, mid = (hb + t1) * .5, g = 1 - air; pull(dip, 0, 240, 21, dt); dip.x = clamp(dip.x, -.045, .03);
      const Y0 = k * (cos(TAU * (ph - mid)) * lerp(.017, .030, s) + cos(2 * TAU * (ph - mid)) * .013 * s + lerp(.004, .014, s)), F0 = k ? lerp(.30, .50, s) * cos(TAU * (ph - .96)) + .05 : air * lerp(.35, -.42, smooth(-.7, .7, rise)), T0 = k ? lerp(.15, .21, s) * cos(TAU * (ph - .27)) : air * rise * .50;
      const f1 = damp(k ? 30 : 11, dt); hy = lerp(hy, Y0 + dip.x - (still ? .010 : 0), f1); fold = lerp(fold, F0 - dip.x * 5, f1); tip = lerp(tip, T0, f1); pz = lerp(pz, k ? lerp(.60, .10, s) * v / (TAU * hz) * sin(TAU * (ph - mid)) : 0, f1); lean = lerp(lean, clamp(-turn * .07 * min(1, v * .7), -.30, .30), damp(9, dt)); wy = lerp(wy, turn * .075, damp(9, dt));
      const br = sin(tm * 3.1) * .012 * (still ? 1 : .3), up2 = tip + sit * .92 + br, pel = up2 + fold * .55, che = up2 - fold * .55 - sit * .10; // how far each end is tipped nose-up
      const D = (n, f) => { const r = B[n]; if (r) f(r.D.copy(r.up ? r.up.D : r.D.identity())); return r; };
      const hp = B.hips; hp.D.identity(); rz(hp.D, lean); ry(hp.D, -wy * .8); rx(hp.D, -pel); D('spine1', (q) => { rx(q, (pel - che) * .40); ry(q, wy * .7); }); D('spine2', (q) => { rx(q, (pel - che) * .35); ry(q, wy * .7); }); D('chest', (q) => { rx(q, (pel - che) * .25); ry(q, wy * .7); });
      // head: steady while the rest goes up and down
      const hd = B.head, nk = B.neck; if (nk) { nk.D.identity(); rz(nk.D, lean * .5); ry(nk.D, wy * 1.6 + look * .45); rx(nk.D, -(che * .45 + (still ? .16 : -.10 * s) + sit * .10)); } if (hd) { hd.D.identity(); rz(hd.D, lean * .25 + look * .06); ry(hd.D, wy * 2.1 + look); rx(hd.D, -(che * .18 - .02 + nod * .6 * (still ? 1 : 0)) + wash * (.35 + sin(tm * 13) * .10)); }
      D('jaw', () => {}); D('nose', (q) => rx(q, sin(tm * 23) * .11 * (sin(tm * 1.3) > -.3 ? 1 : .1)));
      // ears trail behind by springs
      const vv = (hy - hv) / dt + (up ? vy / size : 0); hv = hy; ear.forEach((e, i) => { pull(e, clamp(-vv * .55, -.5, .5) - min(.50, v * .17) * (still ? 0 : 1) + (still ? sin(tm * .8 + i * 2.4) * .05 + max(0, sin(tm * .47 + i * 4)) ** 12 * .3 : 0) + sit * .12, 120 + i * 26, 11, dt); const L = i ? 'R' : 'L', sd = i ? -1 : 1; D('ear' + L + '1', (q) => { rx(q, e.x * .75); rz(q, -sd * abs(e.x) * .12 - lean * .4); }); D('ear' + L + '2', (q) => { rx(q, e.x * .8 + clamp(e.v * .012, -.2, .2)); }); });
      pull(tail, clamp(vv * .4, -.4, .4) + .15 * s, 130, 12, dt); D('tail', (q) => rx(q, tail.x));
      // put the spine down so that its middle is over the feet, sat back on its heels when it sits up
      cen.copy(hp.P).add(B.chest.P).multiplyScalar(.5); let gy = 0; if (!up) { a.set(0, 0, hp.P.z); gy = floor(a).y; a.set(0, 0, B.chest.P.z); const g2 = floor(a).y; gy = (gy + g2) * .5; } H.gy = lerp(H.gy || 0, gy, damp(14, dt)); hp.p.set(0, 0, 0); for (const n of ['spine1', 'spine2', 'chest']) { const r = B[n]; r.p.copy(r.L).applyQuaternion(r.up.D).add(r.up.p); } t.copy(cen); t.y += hy + H.gy; t.z += pz; a.copy(B.chest.p).multiplyScalar(.5); t.sub(a); if (sit > .001) { b.copy(hp.P); b.y += H.gy - .035; b.z += .012; t.lerp(b, sit); } hp.p.copy(t);
      for (const r of list) if (r !== hp && !/humerus|forearm|hand|paw|thigh|shin|foot|toes/.test(r.n)) { if (!r.up) { r.p.copy(r.P); r.D.identity(); } else r.p.copy(r.L).applyQuaternion(r.up.D).add(r.up.p); }
      // legs last: from where the body is to where the foot is
      for (const f of legs) { const { h, k: kn, an, to } = f, P = t; h.p.copy(h.L).applyQuaternion(h.up.D).add(h.up.p); P.copy(f.p); P.y += f.y; let ro = f.roll; if (f.front && (sit > .001 || wash > .001)) { // paws held up against the chest, or rubbed over the nose
          a.set(f.side * lerp(.026, .020, wash), -.066 + wash * (.089 + sin(tm * 13) * .020), .062 + wash * .035).applyQuaternion(B.chest.D).add(h.p); a.x = f.side * lerp(.030, .018, wash); P.lerp(a, smooth(.05, .6, sit)); ro = lerp(ro, 1.35 - wash * 1.5, smooth(.05, .6, sit)); }
        const reach = (f.la + f.lb) * .992; q2.identity(); ry(q2, f.front ? 0 : f.side * .10 * (1 + s)); for (let i = 0; ; i++) { an.D.copy(q2); rx(an.D, ro); a.copy(f.F).applyQuaternion(an.D); an.p.copy(P).sub(a); if (i > 9 || an.p.distanceTo(h.p) < reach || ro > 1.6) break; ro += .13; }
        b.copy(an.p).sub(h.p); let l = b.length(); if (l > reach) { b.multiplyScalar(reach / l); l = reach; } const lo = abs(f.la - f.lb) + .006; if (l < lo) { b.multiplyScalar(lo / l); l = lo; } an.p.copy(h.p).add(b); b.divideScalar(l);
        c.set(f.side * (f.front ? .10 : .22), f.front ? .1 : .25, f.front ? -1 : 1).applyQuaternion(f.front ? B.chest.D : hp.D); c.addScaledVector(b, -c.dot(b)).normalize(); const x = (f.la * f.la - f.lb * f.lb + l * l) / (2 * l), y = sqrt(max(0, f.la * f.la - x * x)); kn.p.copy(h.p).addScaledVector(b, x).addScaledVector(c, y);
        a.copy(kn.p).sub(h.p); d.copy(an.p).sub(kn.p); c.crossVectors(a, d); swing(h.D, f.A, f.n, a, c); swing(kn.D, f.C, f.n, d, c); to.p.copy(f.F).applyQuaternion(an.D).add(an.p); to.D.copy(an.D); rx(to.D, -clamp(ro, 0, 1.1) * (f.down && !up ? .95 : .35)); }
      for (const r of list) { const o = r.o; if (r.up) { q1.copy(r.up.D).multiply(r.up.R).invert(); o.quaternion.copy(q1).multiply(q2.copy(r.D).multiply(r.R)); } else o.quaternion.copy(q1.copy(r.pq).invert()).multiply(q2.copy(r.D).multiply(r.R)); if (r === hp) { if (r.up) { a.copy(r.p).sub(r.up.p); o.position.copy(a.applyQuaternion(q1.copy(r.up.D).multiply(r.up.R).invert())); } else o.position.copy(r.p).applyMatrix4(r.pi); } } },
    feet: () => legs.map((f) => ({ down: f.down, w: f.w, p: f.p })), get phase() { return ph; }, get going() { return go; } };
  return H;
}
