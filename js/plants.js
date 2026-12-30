// One species per entry. Each grow() fills a Mesh; `head` is where the light sits, `color` is the light it gives.
import { Mesh, TAU, hex, rng, fib, add, mul, norm, mix, mixc, GREEN0, GREEN1, GREEN2 } from './flora.js';
const { sin, cos, PI } = Math;
const C = hex;

const species = {
  // Bioluminescent petunia: ruffled trumpets, foxfire green
  petunia(m) {
    const r = rng(4), n = 8;
    m.rosette(9, .7, .13, 2);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + r() * .5, R = i === 0 ? .05 : .40 + r() * .28, y = i === 0 ? 1.72 : .72 + (i * .37 % 1) * .78;
      const s = m.stem([0, 0, 0], [cos(a) * R, y, sin(a) * R], [cos(a) * .12, .1, sin(a) * .12], .03, .014);
      for (let k = 0; k < 4; k++) m.leaf(s.at(.3 + k * .16), a + k * 2.2, .26, .07, 1.0, .7);
      const up = norm([cos(a) * (i ? .8 : .1), .75, sin(a) * (i ? .8 : .1) + .28]);
      m.trumpet({ at: s.tip, up, len: .36, r: .235 + r() * .05, star: .9, throat: .035, lobes: 5, lobe: .10, roll: .3, ruffle: .016, c0: C('#1fe06a'), c1: C('#c9ffd2'), g0: 1.5, g1: .85, close: 1.25, d: i * .1, nv: 40 });
      m.ball({ at: add(s.tip, mul(up, .17)), r: .03, c: C('#f4ffc0'), g: 1.6 });
    }
    return { head: [0, 1.45, 0], color: C('#5cff93') };
  },
  // Big golden sunflower with two pups
  sunflower(m) {
    m.rosette(6, .7, .15, 5);
    const heads = [[0, 2.05, .05, 1], [-.55, 1.15, .28, .55], [.52, .92, .32, .45]];
    heads.forEach(([x, y, z, s], h) => {
      const st = m.stem([0, 0, 0], [x, y, z], [x * .1, .1, -.18], .045 * (s * .5 + .5), .026 * s + .008);
      if (!h) for (let k = 0; k < 5; k++) m.leaf(st.at(.22 + k * .13), k * 2.4 + .5, .52 - k * .04, .15, 1.0, .8, GREEN2, 'round');
      const up = norm([x * .5, .32, 1]);
      for (let L = 0; L < 3; L++) for (let i = 0; i < 17; i++) m.petal({ at: st.tip, up, az: (i + L * .33) / 17 * TAU, len: s * (.50 - L * .07), w: s * .072, tilt: 1.50 - L * .24, curl: .12 - L * .1, r0: s * .20, shape: 'point', c0: C('#f07a12'), c1: C('#ffd23e'), g0: .45, g1: .62, close: 1.4 - L * .15, d: h * .2 + L * .12, nu: 5, nv: 2 });
      for (let i = 0; i < 110 * s + 15; i++) { const a = i * 2.39996, q = Math.sqrt(i / (110 * s + 15)) * .215 * s; const t = norm(up); const bx = norm([t[2], 0, -t[0]]), by = [t[1] * bx[2] - t[2] * bx[1], t[2] * bx[0] - t[0] * bx[2], t[0] * bx[1] - t[1] * bx[0]];
        const p = [0, 1, 2].map((k) => st.tip[k] + bx[k] * cos(a) * q + by[k] * sin(a) * q + t[k] * (.05 * s * (1 - (q / (.215 * s)) ** 2) + .01)); m.ball({ at: p, r: .016 * s + .003, c: mixc(C('#4a1d08'), C('#ff9a2a'), (q / (.215 * s)) ** 2), g: .5, nu: 3, nv: 5 }); }
    });
    return { head: [0, 2.05, .2], color: C('#ffb02e') };
  },
  // Allium: a small world of florets, with something in orbit
  allium(m) {
    const o = [0, 2.0, 0], n = 150, r = rng(8);
    m.rosette(7, .95, .07, 9); m.stem([0, 0, 0], [0, 1.62, 0], [.12, 0, .05], .032, .022);
    for (let i = 0; i < n; i++) { const d = fib(i, n), R = .46 + r() * .035, p = add(o, mul(d, R)), dl = r() * .3;
      m.tube([add(o, mul(d, .04)), p], .004, .003, C('#3e6d8c'), C('#7ba7d8'), .15, 3, { pv: o, cl: 0, d: dl });
      const col = mixc(C('#7fb4ff'), C('#e8f3ff'), r());
      for (let k = 0; k < 6; k++) m.petal({ at: p, up: d, az: k / 6 * TAU, len: .085, w: .020, tilt: 1.05, curl: .3, r0: .002, shape: 'point', c0: C('#ffffff'), c1: col, g0: 1, g1: .55, close: 1, d: dl, nu: 2, nv: 1, k: i % 5 ? 0 : r() }); }
    const ring = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU; ring.push(add(o, [cos(a) * .92, sin(a) * .30, sin(a) * .80])); }
    m.tube(ring, .0035, .0035, C('#bcd8ff'), C('#bcd8ff'), .5, 3, { pv: o, cl: 0, d: .5 });
    m.ball({ at: add(o, [cos(.7) * .92, sin(.7) * .30, sin(.7) * .80]), r: .045, c: C('#ffd9a0'), g: 1.5, pv: o, d: .6, nu: 7, nv: 10 });
    return { head: o, color: C('#8fbcff') };
  },
  // Hydrangea of living cells
  hydrangea(m) {
    const r = rng(21); m.rosette(7, .6, .17, 3);
    const H = [[0, 1.55, 0, .42], [-.52, 1.0, .18, .29], [.50, .92, .22, .27]];
    H.forEach(([x, y, z, R], h) => { const s = m.stem([0, 0, 0], [x, y - R * .7, z], [x * .2, 0, .06], .036, .024);
      m.leaf(s.at(.5), h * 2.1, .5, .17, 1.1, .6, GREEN2, 'round'); m.leaf(s.at(.7), h * 2.1 + 3, .45, .16, 1.1, .6, GREEN2, 'round');
      const n = Math.round(R * 230);
      for (let i = 0; i < n; i++) { const d = fib(i, n); if (d[1] < -.72) continue; const p = add([x, y, z], mul(d, R * (.94 + r() * .1))), cl = R * .17 * (.8 + r() * .5), dl = r() * .5;
        const c = mixc(C('#ff5f86'), C('#ffc2b4'), r());
        for (let k = 0; k < 4; k++) m.petal({ at: p, up: d, az: k / 4 * TAU + i, len: cl * 1.35, w: cl * .62, tilt: 1.2, curl: .25, cup: .25, r0: .002, shape: 'round', c0: mixc(c, [1, 1, 1], .4), c1: c, g0: .75, g1: .34, close: 1.1, d: dl, nu: 3, nv: 2 });
        m.ball({ at: add(p, mul(d, .012)), r: cl * .22, c: C('#fff0d8'), g: 1.3, d: dl, nu: 3, nv: 5 }); } });
    return { head: [0, 1.5, .1], color: C('#ff7a92') };
  },
  // Calla lilies, dark as burnt papyrus outside, lit from within
  calla(m) {
    const T = [[0, 1.75, 0, 1], [-.42, 1.25, .16, .8], [.40, 1.05, .22, .72], [.16, .72, .42, .52]];
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; m.leaf([0, .02, 0], a, 1.0, .17, .42, .75, GREEN2); }
    T.forEach(([x, y, z, s], i) => { const st = m.stem([0, 0, 0], [x, y - .1, z], [x * .1, .1, -.05], .034, .026), up = norm([x * .7, 1, .55]);
      m.trumpet({ at: st.tip, up, len: .52 * s, r: .27 * s, throat: .04 * s, lobes: 1, lobe: .16, power: 2.3, roll: .10, asym: .62, tw: .5, c0: C('#ff9c33'), c1: C('#ffe0a0'), g0: 1.25, g1: .42, close: .8, d: i * .14, nu: 11, nv: 36 });
      m.trumpet({ at: add(st.tip, mul(up, -.012)), up, len: .52 * s, r: .275 * s, throat: .046 * s, lobes: 1, lobe: .16, power: 2.3, roll: .10, asym: .62, tw: .5, c0: C('#2a130a'), c1: C('#6b3517'), g0: .02, g1: .10, close: .8, d: i * .14, nu: 11, nv: 36 });
      m.tube([st.tip, add(st.tip, mul(up, .20 * s)), add(st.tip, mul(up, .38 * s))], .022 * s, .012 * s, C('#ffcf5a'), C('#fff3b8'), 1.4, 6, { pv: st.tip, cl: 0, d: i * .14 }); });
    return { head: [0, 1.85, .15], color: C('#ffa547') };
  },
  // Dandelion clocks: every seed already has a parachute
  dandelion(m) {
    const r = rng(77); for (let i = 0; i < 11; i++) m.leaf([0, .02, 0], i / 11 * TAU, .72, .09, 1.05, .5);
    [[0, 1.95, 0, .40], [-.46, 1.32, .2, .29], [.46, 1.10, .24, .25]].forEach(([x, y, z, R], h) => {
      m.stem([0, 0, 0], [x, y, z], [x * .05, .1, .05], .026, .018, GREEN0, C('#8b9a78')); const o = [x, y, z];
      m.ball({ at: o, r: .05, c: C('#c79c62'), g: .35, still: true });
      const n = Math.round(R * 210);
      for (let i = 0; i < n; i++) { const d = fib(i, n), p = add(o, mul(d, R * .72)), dl = r() * .5;
        m.tube([add(o, mul(d, .045)), p], .0032, .0022, C('#b9a784'), C('#e8f2ee'), .28, 3, { pv: o, cl: 0, d: dl });
        for (let k = 0; k < 9; k++) m.petal({ at: p, up: d, az: k / 9 * TAU + i, len: R * .34, w: .0042, tilt: .95 + r() * .2, curl: .25, r0: 0, shape: 'strap', c0: C('#ffffff'), c1: C('#cfeef0'), g0: .9, g1: .42, close: .9, d: dl, nu: 2, nv: 1, cup: 0 }); } });
    return { head: [0, 1.95, 0], color: C('#c6ecee') };
  },
  // A reef that wandered inland
  coral(m) {
    const r = rng(15), c0 = C('#b8322f'), c1 = C('#ff8d6b'), tip = C('#fff0cf');
    const grow = (p, dir, len, rad, dep) => { const q = add(p, mul(dir, len)), mid = add(add(p, mul(dir, len * .5)), [r() * .05 - .025, .02, r() * .05 - .025]);
      const g = mix(.75, .22, dep / 5); m.tube([p, mid, q], rad, rad * .74, mixc(c1, c0, dep / 5), mixc(c1, c0, Math.max(dep - 1, 0) / 5), g, 6, { pv: [0, .1, 0], cl: 0, d: (5 - dep) * .1 });
      if (dep === 0) { m.ball({ at: q, r: rad * 1.0, c: tip, g: 1.5, pv: [0, .1, 0], d: .5, nu: 4, nv: 6 }); return; }
      const n = dep > 3 ? 3 : 2; for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 1.4, s = .50 + r() * .22; grow(q, norm(add(dir, [cos(a) * s, .22, sin(a) * s])), len * (.72 + r() * .2), rad * .74, dep - 1); } };
    grow([0, 0, 0], [0, 1, 0], .42, .085, 5); grow([-.12, 0, .16], norm([-.7, 1, .5]), .26, .05, 3); grow([.14, 0, .14], norm([.8, 1, .4]), .24, .05, 3);
    return { head: [0, 1.35, 0], color: C('#ff7d63') };
  },
  // Two vines, one double helix
  helix(m) {
    const N = 54, turns = 2.6, y0 = .12, y1 = 2.45, R = (t) => .27 + .05 * sin(t * 9), P = (t, s) => { const a = t * turns * TAU + s * PI; return [cos(a) * R(t), mix(y0, y1, t), sin(a) * R(t)]; };
    m.rosette(8, .55, .1, 6);
    for (const s of [0, 1]) { const pts = []; for (let i = 0; i <= N; i++) pts.push(P(i / N, s)); m.tube(pts, .030, .016, GREEN1, C(s ? '#9fe8d0' : '#f4b6d2'), (u) => .08 + .5 * u, 6); }
    for (let i = 1; i < 22; i++) { const t = i / 22, a = P(t, 0), b = P(t, 1), odd = i === 13, mid = mul(add(a, b), .5);
      m.tube([a, mid, b], .010, .010, odd ? C('#ffe9a0') : C('#ffb3d3'), odd ? C('#ffe9a0') : C('#a9f1dc'), odd ? 1.6 : .55, 4, { pv: mid, cl: 0, d: t });
      for (const [p, col, col2] of [[a, '#ff9cc6', '#ffe3ee'], [b, '#8ff0d2', '#e8fff6']]) { const up = norm([p[0], .12, p[2]]); if ((i + (p === a ? 0 : 1)) % 2) { m.leaf(p, Math.atan2(p[2], p[0]), .2, .045, 1.2, .5); continue; }
        for (let k = 0; k < 5; k++) m.petal({ at: p, up, az: k / 5 * TAU, len: .125, w: .052, tilt: 1.15, curl: .3, r0: .006, shape: 'heart', c0: C(odd ? '#ffe28a' : col2), c1: C(odd ? '#ffd050' : col), g0: 1, g1: .62, close: 1.1, d: t * .8, nu: 4, nv: 2 }); m.ball({ at: p, r: .018, c: C('#fff2b0'), g: 1.4, d: t * .8, nu: 3, nv: 5 }); } }
    return { head: [0, 1.55, 0], color: C('#d9b4e0') };
  },
  // Baby's breath, a private galaxy
  gypsophila(m) {
    const r = rng(33); let id = 0;
    const go = (p, dir, len, dep) => { const q = add(p, mul(dir, len)); m.tube([p, q], .004 + dep * .0045, .003 + dep * .004, GREEN1, GREEN2, .02, 3);
      if (dep === 0) { const s = .030 + r() * .034, k = r(), c = mixc(C('#ffffff'), C(r() < .3 ? '#ffd79a' : '#c4d8ff'), r()), up = norm(add(dir, [0, .2, .5])), d = r() * .6; id++;
        for (let i = 0; i < 5; i++) m.petal({ at: q, up, az: i / 5 * TAU, len: s * 1.3, w: s * .48, tilt: 1.15, curl: .2, r0: .001, shape: 'point', c0: [1, 1, 1], c1: c, g0: 1.3, g1: .8, close: 1.1, d, nu: 2, nv: 1, k: id % 4 === 0 ? k + .01 : 0 }); return; }
      const n = dep > 3 ? 4 : 3; for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 2; go(q, norm(add(dir, [cos(a) * .62, .06, sin(a) * .62])), len * (.62 + r() * .24), dep - 1); } };
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .4; go([0, 0, 0], norm([cos(a) * .24, 1, sin(a) * .24]), .72, 4); }
    m.rosette(6, .4, .05, 4);
    return { head: [0, 1.55, 0], color: C('#c9d6ff') };
  },
  // Foxglove spire, bells the colour of late afternoon
  foxglove(m) {
    m.rosette(9, .75, .15, 12);
    [[0, 2.55, 0, 1, 30], [-.36, 1.65, .14, .74, 18]].forEach(([x, y, z, s, n], h) => { const st = m.stem([x * .3, 0, z * .3], [x, y, z], [.05, 0, .02], .036 * s, .008);
      for (let i = 0; i < n; i++) { const t = i / n, p = st.at(mix(.34, .985, t)), a = i * 2.39996, sz = s * mix(1, .30, Math.pow(t, 1.3)), up = norm([cos(a), -.42 + t * .7, sin(a) + .25]), tip = add(p, mul(up, .05));
        m.tube([p, tip], .007, .006, GREEN1, GREEN2, .02, 3);
        m.trumpet({ at: tip, up, len: .27 * sz, r: .062 * sz, throat: .042 * sz, lobes: 5, lobe: .12, power: 2.6, roll: .06, asym: .18, c0: C('#ff8a4c'), c1: C('#ffd9a6'), g0: .95, g1: .58, close: .7, d: t * 1.2, nu: 6, nv: 15 }); } });
    return { head: [0, 1.75, 0], color: C('#ffa968') };
  },
  // Listening flowers: gramophone horns turned every which way
  morningglory(m) {
    const H = [[0, 1.85, .0, .1, .25, 1, 1], [-.52, 1.30, .15, -1, .3, .5, .85], [.55, 1.42, .1, 1, .45, .35, .8], [-.18, .80, .42, -.4, .15, 1, .62], [.32, .72, .4, .6, .2, .9, .55]];
    m.rosette(6, .55, .16, 14);
    H.forEach(([x, y, z, ux, uy, uz, s], i) => { const st = m.stem([0, 0, 0], [x, y, z], [-x * .4, .25, -.12], .03, .015), up = norm([ux, uy, uz]);
      m.leaf(st.at(.55), i * 1.9, .36, .15, 1.1, .6, GREEN2, 'heart');
      m.trumpet({ at: st.tip, up, len: .50 * s, r: .40 * s, throat: .032 * s, lobes: 5, lobe: .045, power: 3.4, roll: .34, star: -.0, c0: C('#f7fbff'), c1: C('#2f6bff'), g0: 1.25, g1: .72, close: 1.25, d: i * .16, nu: 12, nv: 40 });
      for (let k = 0; k < 5; k++) m.petal({ at: add(st.tip, mul(up, .012)), up, az: k / 5 * TAU, len: .54 * s, w: .020 * s, tilt: .10, curl: 1.35, r0: .03 * s, shape: 'point', c0: C('#ffffff'), c1: C('#bcd4ff'), g0: 1, g1: .8, close: .5, d: i * .16, nu: 6, nv: 1, cup: 0 }); });
    return { head: [0, 1.75, .1], color: C('#5e8dff') };
  },
  // Anemone: a dark pupil ringed with waking light
  anemone(m) {
    m.rosette(10, .62, .10, 19);
    [[0, 1.8, 0, 1], [-.46, 1.12, .24, .62], [.48, 1.0, .2, .56]].forEach(([x, y, z, s], h) => { const st = m.stem([0, 0, 0], [x, y, z], [x * .15, .1, -.1], .034, .020), up = norm([x * .5, .55, 1]);
      for (let k = 0; k < 6; k++) m.leaf(add(st.tip, mul(up, -.10 * s)), k / 6 * TAU, .20 * s, .035, 1.1, .4);
      for (let L = 0; L < 2; L++) for (let i = 0; i < 7; i++) m.petal({ at: st.tip, up, az: (i + L * .5) / 7 * TAU, len: .48 * s * (1 - L * .1), w: .185 * s, tilt: 1.30 - L * .2, curl: .05, cup: .25, r0: .04 * s, shape: 'round', c0: C('#86d8e8'), c1: C('#f7fdff'), g0: .62, g1: .40, vein: .25, close: 1.2, d: h * .2 + L * .15, nu: 7, nv: 6 });
      const t = up, bx = norm([t[2], 0, -t[0]]), by = [t[1] * bx[2] - t[2] * bx[1], t[2] * bx[0] - t[0] * bx[2], t[0] * bx[1] - t[1] * bx[0]], pt = (a, q, l) => [0, 1, 2].map((k) => st.tip[k] + (bx[k] * cos(a) + by[k] * sin(a)) * q * s + t[k] * l * s);
      m.ball({ at: pt(0, 0, .05), r: .078 * s, c: C('#0a1420'), g: .02, nu: 7, nv: 10 });
      for (let i = 0; i < 42; i++) { const a = i / 42 * TAU, q = .13 + (i % 3) * .026; m.tube([pt(a, .05, .04), pt(a, q, .10)], .003, .003, C('#10202c'), C('#3fd8ff'), .5, 3, { pv: st.tip, cl: 0 }); m.ball({ at: pt(a, q, .105), r: .011 * s, c: C('#8af0ff'), g: 1.6, k: (i % 7) / 7 + .02, nu: 2, nv: 4 }); } });
    return { head: [0, 1.85, .2], color: C('#9fe6f5') };
  },
  // A peony that might be marble
  peony(m) {
    const r = rng(41); m.rosette(8, .8, .20, 23);
    [[0, 1.65, 0, 1], [-.5, 1.0, .25, .5]].forEach(([x, y, z, s], h) => { const st = m.stem([0, 0, 0], [x, y, z], [x * .1, .1, -.08], .042, .030), up = norm([x * .4, 1, .62]);
      m.leaf(st.at(.55), 1 + h, .6, .16, 1, .7); m.leaf(st.at(.65), 3.6 + h, .55, .15, 1, .7);
      let L = 0; for (const [n, len, w, tilt, curl] of [[8, .52, .23, 1.38, .1], [8, .48, .22, 1.08, 0], [7, .43, .20, .80, -.15], [7, .38, .18, .55, -.35], [6, .32, .15, .34, -.5], [5, .25, .11, .18, -.6]]) { for (let i = 0; i < n; i++) m.petal({ at: st.tip, up, az: (i + L * .47) / n * TAU + r() * .12, len: len * s, w: w * s, tilt, curl, cup: .55, ruffle: .012 * s, r0: .03 * s, shape: 'heart', c0: C('#ffcfa8'), c1: C('#fffaf0'), g0: .75, g1: .30, close: tilt * .8, d: (5 - L) * .1, nu: 7, nv: 6 }); L++; } });
    return { head: [0, 1.85, .15], color: C('#ffe9cc') };
  },
  // Forget-me-nots: hundreds of small answers
  forgetmenot(m) {
    const r = rng(52), pal = ['#58b7ff', '#7fd0ff', '#ff9ec2', '#b7a2ff', '#58b7ff']; m.rosette(12, .5, .09, 27);
    for (let i = 0; i < 15; i++) { const a = i * 2.4, R = .10 + Math.sqrt(i / 15) * .66, y = 1.62 - R * .9 + r() * .3, s = m.stem([0, 0, 0], [cos(a) * R, y, sin(a) * R], [cos(a) * .08, .12, sin(a) * .08], .018, .010);
      m.leaf(s.at(.5), a, .25, .05, .9, .7); m.leaf(s.at(.7), a + 2.5, .2, .045, .9, .7);
      const n = 8 + (r() * 5 | 0); for (let k = 0; k < n; k++) { const d = fib(k, n), up = norm(add(d, [0, 1.1, .5])), p = add(s.tip, mul(d, .115)), c = C(pal[(i + (k > n - 3)) % 5]), dl = r() * .8; m.tube([s.tip, p], .004, .003, GREEN1, GREEN2, .02, 3);
        for (let q = 0; q < 5; q++) m.petal({ at: p, up, az: q / 5 * TAU, len: .070, w: .034, tilt: 1.3, curl: .1, r0: .008, shape: 'round', c0: mixc(c, [1, 1, 1], .5), c1: c, g0: .8, g1: .72, close: 1.2, d: dl, nu: 3, nv: 2 }); m.ball({ at: add(p, mul(up, .008)), r: .014, c: C('#ffe070'), g: 1.5, d: dl, nu: 2, nv: 5 }); } }
    return { head: [0, 1.35, 0], color: C('#7cc4ff') };
  },
  // Lantern flowers on arching boughs
  lantern(m) {
    const r = rng(61); m.rosette(8, .6, .13, 31);
    const B = [[.95, 2.15, .15], [-.95, 1.95, .2], [.15, 2.55, -.3], [.35, 1.35, .7], [-.45, 1.25, .62]];
    B.forEach((b, j) => { const s = m.stem([0, 0, 0], b, [-b[0] * .35, .85, -b[2] * .3], .034, .010, GREEN0, C('#8a6a3e'), 14); const n = j < 3 ? 5 : 3;
      for (let i = 0; i < n; i++) { const p = s.at(.52 + .46 * i / (n - 1)), sz = 1.05 - .32 * i / n, hang = .13 + r() * .07, q = add(p, [0, -hang, .02]), dl = r() * .5;
        m.tube([p, q], .005, .004, GREEN1, GREEN2, .02, 3); m.leaf(p, r() * TAU, .22, .07, 1.0, .8, GREEN2, 'round');
        for (let k = 0; k < 6; k++) m.petal({ at: q, up: [0, -1, 0], az: k / 6 * TAU, len: .33 * sz, w: .098 * sz, tilt: 1.12, curl: -1.95, cup: .22, r0: .01, shape: 'round', c0: C('#ff5a1f'), c1: C('#ffab4a'), g0: .62, g1: .85, vein: .3, close: .55, d: dl, nu: 7, nv: 3 });
        m.ball({ at: add(q, [0, -.14 * sz, 0]), r: .035 * sz, c: C('#fff0b8'), g: 1.9, pv: q, d: dl, nu: 4, nv: 6 }); } });
    return { head: [0, 1.75, .3], color: C('#ff8a3c') };
  },
  // Whatever a visitor plants for themselves
  visitor(m) {
    m.rosette(7, .5, .11, 71); const s = m.stem([0, 0, 0], [0, 1.45, 0], [.1, 0, .05], .03, .02); m.leaf(s.at(.45), .6, .4, .1); m.leaf(s.at(.6), 3.4, .36, .1);
    for (let L = 0; L < 3; L++) for (let i = 0; i < 8; i++) m.petal({ at: s.tip, up: norm([0, 1, .7]), az: (i + L * .5) / 8 * TAU, len: .40 - L * .07, w: .12, tilt: 1.3 - L * .34, curl: .1, r0: .03, shape: 'heart', c0: C('#ff8fb4'), c1: C('#fff0d6'), g0: .9, g1: .6, close: 1.2, d: L * .12, nu: 6, nv: 4 });
    for (let i = 0; i < 24; i++) { const a = i * 2.4, q = .012 * Math.sqrt(i); m.ball({ at: add(s.tip, [cos(a) * q, .05, sin(a) * q + .04]), r: .013, c: C('#ffe27a'), g: 1.6, nu: 2, nv: 5 }); }
    return { head: [0, 1.5, .1], color: C('#ffb3a0') };
  },
};

export function growPlant(name) {
  const m = new Mesh(), info = species[name](m);
  return { ...info, vertices: new Float32Array(m.v), indices: new Uint32Array(m.i) };
}
