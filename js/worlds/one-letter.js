// Baby KJ. The inside of a living cell, painted at one true scale: a nanometre is one unit, everywhere.
// Every molecule is made of round atoms from measured coordinates. You arrive in the blood of his liver
// with his drug, find the one letter out of three billion, and change it.
import { THREE, V, TAU, PI, sin, cos, abs, min, max, lerp, damp, clamp, rng, smooth, hypot, exp } from '../kit.js';
import { pass } from '../look.js';
import { sound } from '../audio.js';
import { spheres, Balls, ballMat, PAPER, HUE, RISE, TWIST, RAD, GROOVE, NUC } from './one-letter-atoms.js';
import { membrane, wall, vesicle, beyond } from './one-letter-membrane.js';
import { Pack, rbc, glyphs, lettering } from './one-letter-kit.js';

export const load = async (L) => {
  const [ix, bin, gene] = await Promise.all([L.json('kj/atoms.json'), L.bin('kj/atoms.bin'), L.text('gene/cps1.txt'),
    Promise.race([Promise.all([document.fonts.load('500 60px Garamond', 'KJ'), document.fonts.load('600 60px Garamond', 'ACGT')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => 0)]);
  return { ix, bin, gene: gene.trim() };
};

const BP = 101, TGT = 50, PH2 = GROOVE;        // the lettered stretch, letter 1,003 in the middle
// the seven genes in the trial, each with the enzyme it makes. SLC25A15 has no measured shape of its own, so its close relative stands in
const GENES = [['CPS1', 'cps1', '#2f7d5c'], ['OTC', 'otc3', '#7a8f35'], ['ASS1', 'ass1', '#3b78a3'], ['ASL', 'asl', '#87589b'],
  ['ARG1', 'arg1', '#cf8f2a'], ['NAGS', 'nags', '#b8506a'], ['SLC25A15', 'slc', '#3f9a93']];
const comp = { A: 'T', C: 'G', G: 'C', T: 'A' };
const WALL = 240, SKIN = 430, RIBO = 606, MITO = 700, ENV = 860, DNAZ = 1040;

// words set in the place itself: the painter's Garamond, on the same slip of paper as the captions
const slip = (s, size = 64) => {
  const c = document.createElement('canvas'), f = `500 ${size}px Garamond, Cardo, serif`; let x = c.getContext('2d');
  x.font = f; c.width = Math.ceil(x.measureText(s).width + size * 1.1); c.height = Math.ceil(size * 1.45);
  x = c.getContext('2d'); x.fillStyle = '#f6f0df'; x.fillRect(0, 0, c.width, c.height);
  x.font = f; x.fillStyle = '#241e19'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, c.width / 2, c.height * .53);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { w: c.width / c.height }; return t;
};

export default (w, a) => {
  const y = w.you, M = spheres(a.bin, a.ix), r = rng(11), coarse = w.game.coarse, sc = w.scene;
  y.me.g.visible = false; w.body = new THREE.Group(); w.H = () => 0; w.doorS = 1.6; w.doorK = .5; w.dark = true;
  sc.background = PAPER.clone(); sc.environment = null; w.hemi.intensity = 0; w.sun.intensity = 0; w.sun.castShadow = false;
  const q1 = V(), q2 = V(), q3 = V(), QA = new THREE.Quaternion(), XA = V(1, 0, 0);
  const C = Object.fromEntries(Object.entries(HUE).map(([k, v]) => [k, new THREE.Color(v)]));

  // ---- the paints: one air for all of them, changed as you move from place to place ----
  const UNI = [];
  const BM = (o) => { const m = ballMat(w, o); UNI.push(m.userData.u); return m; };
  const air = (f, n0) => { for (const u of UNI) { u.fog.value = f; u.n0.value = n0; } };
  const crowdM = BM({ shade: .30, ink: 1 }), heroM = BM({ shade: .34, ink: 1 });
  crowdM.userData.u.jig.value = 1; heroM.userData.u.jig.value = .25;
  const liveM = BM({ shade: .30, ink: 1 }), liveM2 = BM({ shade: .30, ink: 1 }); liveM2.userData.u.jig.value = 0;
  C.amine = new THREE.Color('#3f73b0'); C.oxo = new THREE.Color('#c8452f');
  const labels = [];                                      // slips always face you, and are solid, so they never smear
  const label = (s, h) => {
    const t = slip(s), m = new THREE.Mesh(new THREE.PlaneGeometry(h * t.userData.w, h), new THREE.MeshBasicMaterial({ map: t, fog: false, toneMapped: false }));
    labels.push(m); return m;
  };

  // ---- the way through, so that nothing big ever drifts across the lens ----
  const KF = [
    [0, -330, 30, -860, -470, 40, -560],
    [9, -230, 24, -590, -330, 8, -330],
    [15, -20, 44, -390, -150, 8, -60],
    [20.5, 205, 74, -110, 12, 2, 205],
    [26, 225, 50, 96, 22, 0, 268],
    [29.5, 196, 26, 262, 12, -6, 392],
    [32.5, 152, 22, 366, 2, -8, 456],
    [35.8, 104, 32, 470, -48, 8, 562],
    [38.6, 58, 10, 520, 24, -5, 600],
    [41.2, 46, 6, 546, 28, -5, 606],
    [43.4, 122, 26, 700, 14, 0, 852],
    [45.8, 10, 4, 772, 0, 0, 870],
    [47.6, 0, 1, 884, 0, 0, 980],
    [49, 0, 2, 962, 0, 0, 1030],
  ];
  const cp = V(), cl = V(), spl = (k, i, u) => {           // one unbroken line through every key, with no stops on the way
    const at = (j) => KF[clamp(j, 0, KF.length - 1)], A = at(i), B = at(i + 1), d = B[0] - A[0];
    const sl = (j) => { const P = at(j - 1), N = at(j + 1); return j <= 0 || j >= KF.length - 1 ? 0 : (N[k] - P[k]) / (N[0] - P[0]); };
    const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * A[k] + (u3 - 2 * u2 + u) * d * sl(i) + (3 * u2 - 2 * u3) * B[k] + (u3 - u2) * d * sl(i + 1);
  };
  const curve = (t) => { let i = 0; while (i < KF.length - 2 && t > KF[i + 1][0]) i++;
    const u = clamp((t - KF[i][0]) / (KF[i + 1][0] - KF[i][0]), 0, 1);
    cp.set(spl(1, i, u), spl(2, i, u), spl(3, i, u)); cl.set(spl(4, i, u), spl(5, i, u), spl(6, i, u)); };
  const way = []; for (let t = 0; t <= 49; t += .5) { curve(t); way.push([cp.x, cp.y, cp.z]); }
  const off = (p) => { let b = 1e9; for (let i = 0; i < way.length; i++) { const q = way[i], x = p.x - q[0], yy = p.y - q[1], z = p.z - q[2], d = x * x + yy * yy + z * z; if (d < b) b = d; } return Math.sqrt(b); };

  const rest = beyond(w); sc.add(rest);

  // ---- the crowds: real molecules, packed as tightly as they really are ----
  const SPEC = {
    alb: ['alb', [C.alb]], alb2: ['alb', [C.alb2]], igg: ['igg', [C.igg]], fib: ['fib', [C.fib]],
    gapdh: ['gapdh', [C.cyto1]], ldh: ['ldh', [C.cyto2]], bip: ['bip', [C.cyto4]], chap: ['chap', [C.chap]],
    pro26: ['pro26', [C.pro26]], glud: ['glud', [C.cyto3]], imp: ['imp', [C.imp]],
    ribo: ['riboL', [C.riboR, C.riboP]], natk: ['natk', [C.natk, new THREE.Color('#86a3bd'), C.imp]], cd36: ['cd36', [C.wallP]], igg0: ['cd36', [C.wallP2]], ntcp: ['ntcp', [C.skinP]], ldlr: ['ldlr', [C.ldlr]],
    nuc: ['nuc', [C.hist, C.ndna]], otc: ['otcL', [C.mitoP]],
  };
  const slabs = [], pk = new Pack(30), K = coarse ? .24 : 1;
  const region = (names, box, darts, keep, nSlab = 1, gap = 1.02, mat = crowdM) => {
    const [x0, x1, y0, y1, z0, z1] = box;
    for (let s = 0; s < nSlab; s++) {
      const za = lerp(z0, z1, s / nSlab), zb = lerp(z0, z1, (s + 1) / nSlab), got = [];
      let n = 0;
      for (let i = 0; i < darts * K / nSlab; i++) {
        q1.set(lerp(x0, x1, r()), lerp(y0, y1, r()), lerp(za, zb, r()));
        const nm = names[(r() * names.length) | 0], mol = M[SPEC[nm][0]], R = mol.rad * gap;
        if (keep && !keep(q1, mol.rad)) continue;
        if (!pk.free(q1, R)) continue;
        pk.add(q1, R);
        QA.set(r() - .5, r() - .5, r() - .5, r() - .5).normalize();
        got.push([mol, q1.clone(), QA.clone(), SPEC[nm][1]]); n += mol.n;
      }
      if (!n) continue;
      const b = new Balls(mat, n);
      for (const [mol, p, q, cols] of got) b.put(mol, p, q, cols, r());
      const mesh = b.done(); sc.add(mesh);
      slabs.push({ box: b.box.clone(), ms: [mesh] });
    }
  };
  // full near the way through and thinner further off; `clear` keeps the lens free
  const along = (core, fade, clear) => (p, R) => { if (hypot(p.x, p.y) > fade + 440) return false; const d = off(p); return d > clear + R && d < fade && (d < core || r() < (core / d) ** 3); };

  // ---- proteins standing in a membrane, each the way up it really is ----
  const stud = (W, side, names, tries, [x0, x1, y0, y1], keep, lift = 0, gap = 1.02) => {
    const q = rng(names.length * 97 + tries), got = [], pack = new Pack(30), u = W.userData, Z = V(0, 0, 1); let n = 0;
    for (let i = 0; i < tries * (coarse ? .6 : 1); i++) {
      const x = lerp(x0, x1, q()), yy = lerp(y0, y1, q()), nm = names[(q() * names.length) | 0], mol = M[SPEC[nm][0]];
      if (x > u.cut || (keep && !keep(x, yy)) || u.dist(x, yy) < u.T * .5 + 2) continue;
      const N = u.normal(x, yy, side); q1.set(x, yy, u.z + u.f(x, yy) + side * u.h(x, yy));
      if (!pack.free(q1, mol.rad * gap * .8)) continue; pack.add(q1, mol.rad * gap * .8);
      q1.addScaledVector(N, lift - (u.T ? 2 : 0) + (u.T ? 0 : 0));
      QA.setFromUnitVectors(Z, N).multiply(new THREE.Quaternion().setFromAxisAngle(Z, q() * TAU));
      got.push([mol, q1.clone(), QA.clone(), SPEC[nm][1]]); n += mol.n;
    }
    if (!n) return; const b = new Balls(crowdM, n); for (const [m, p, k, cols] of got) b.put(m, p, k, cols, q());
    const mesh = b.done(); sc.add(mesh); slabs.push({ box: b.box.clone(), ms: [mesh] });
  };

  // ---- the vessel: red cells, and the lining of the liver's smallest vessels, one thin cell with windows clean through it ----
  const rbcM = membrane(w, HUE.rbc, '#8f2f31', '#cf6f5a'); UNI.push(rbcM.userData.u);
  const rbcG = rbc(3750, coarse ? 48 : 96), cells = [], cellM = [];
  for (const [x, yy, z, rx, rz] of [[-560, 2300, -3500, .5, .02], [760, -1400, -3640, -.2, -.04]]) {
    const m = new THREE.Mesh(rbcG, rbcM); m.position.set(x, yy, z); m.rotation.set(rx, 0, rz); sc.add(m);
    cells.push(Object.assign(m.position.clone(), { tilt: rx })); cellM.push(m);
  }
  const inCell = (p) => cells.some((c) => { const S = sin(c.tilt), K2 = cos(c.tilt), dy = p.y - c.y, dz = p.z - c.z, ly = dy * K2 + dz * S, d = hypot(p.x - c.x, dz * K2 - dy * S); if (d > 3750) return false;
    const u = d / 3750, t = (.55 + 1.4 * u ** .9 - .72 * u ** 4) * 500 * (1 - u ** 14); return abs(ly) < t + 9; });

  const CUT_W = 104, CUT_S = 14, TW = 24, holes = [[0, 0, 55]];
  { const q = rng(41), add = (x, yy, R) => { if (holes.every((o) => hypot(o[0] - x, o[1] - yy) > o[2] + R + TW * 1.7)) holes.push([x, yy, R]); };
    for (let j = -4; j <= 4; j++) for (let i = -5; i <= 4; i++) add((i + (j & 1) * .5) * 162 + (q() - .5) * 26, j * 144 + (q() - .5) * 26, 45 + q() * 11);
    for (let k = 0; k < 160; k++) add((q() - .5) * 2300, (q() - .5) * 1700, 44 + q() * 12); }
  const lining = wall(w, { W: 2800, H: 2100, T: TW, z: WALL, holes, cut: CUT_W, seg: [70, 54], fine: coarse ? .5 : 1, UNI,
    f: (x, yy) => -(x * x + yy * yy) / 42000 + sin(x * .011 + yy * .006) * 6 + sin(yy * .017 - x * .005 + 1.7) * 4, paint: [HUE.wall, HUE.wallP, HUE.wallP2, HUE.wallIn] });
  sc.add(lining);
  const lu = lining.userData;
  stud(lining, -1, ['cd36', 'cd36', 'natk', 'igg0'], 2600, [-280, CUT_W, -230, 230]);
  { // the inside of the lining, where the cut opens it
    const b = new Balls(crowdM, 9000), q = rng(77), pack = new Pack(12), kinds = ['gapdh', 'ldh', 'bip', 'alb'].map((k) => M[k]), cols = [[C.wallP], [new THREE.Color('#d8a78c')], [C.wallP2], [new THREE.Color('#a8605a')]];
    for (let i = 0; i < 9000; i++) { const x = CUT_W - 1 - q() * 7, yy = (q() - .5) * 760, k = (q() * 4) | 0, m = kinds[k], h = lu.h(x, yy) - 5; if (h < 3) continue;
      const z = (q() * 2 - 1) * h, R = m.rad * .62; if (abs(z) + R > h) continue; q1.set(x - R * .5, yy, WALL + lu.f(x, yy) + z); if (!pack.free(q1, R)) continue; pack.add(q1, R);
      QA.set(q() - .5, q() - .5, q() - .5, q() - .5).normalize(); b.put(m, q1, QA, cols[k], q(), .8); }
    const m = b.done(); sc.add(m); slabs.push({ box: b.box.clone(), ms: [m] }); }

  // the liver cell's own skin, folded into soft fingers, with a pit where a bubble is being taken in
  const PIT = V(0, -10, 0);
  const skin = wall(w, { W: 2800, H: 2100, T: 0, z: SKIN, cut: CUT_S, seg: coarse ? [96, 80] : [150, 120], focus: [PIT.x, PIT.y, 170], UNI,
    f: (x, yy) => { const d = hypot(x - PIT.x, yy - PIT.y), far = smooth(70, 170, d); return 64 * exp(-((d / 47) ** 6)) - far * (30 * max(0, sin(x * .047 + sin(yy * .02) * 1.2) * sin(yy * .041 + 1)) ** 1.5 + 8 * sin(x * .013 + yy * .009)); },
    paint: [HUE.skin, HUE.skinP, HUE.skinP2, HUE.skin] });
  sc.add(skin);
  stud(skin, -1, ['ldlr', 'natk', 'ntcp', 'ntcp'], 2600, [-300, CUT_S, -240, 240], (x, yy) => hypot(x - PIT.x, yy - PIT.y) > 50);
  stud(skin, -1, ['ldlr'], 260, [-46, CUT_S, -56, 36], (x, yy) => { const d = hypot(x - PIT.x, yy - PIT.y); return d > 37 && d < 60; }, 0, .8);

  { const d = along(230, 440, 62); region(['alb', 'alb', 'alb', 'alb2', 'alb2', 'igg', 'igg', 'fib'], [-820, 420, -330, 330, -980, WALL - 8], 98000,
    (p, R) => p.z < WALL + lu.f(p.x, p.y) - lu.h(p.x, p.y) - R - 6 && r() > smooth(-430, -90, p.z) * .80 && (p.x > -440 || p.z < -150) && d(p, R) && !inCell(p), 9, 2.1); }
  // the narrow space behind the windows is as full as the blood is
  region(['alb', 'alb', 'alb2', 'igg', 'fib', 'alb'], [-330, 300, -280, 280, WALL - 30, SKIN + 10], 13000, (p, R) => { const u = lu.h(p.x, p.y), z0 = WALL + lu.f(p.x, p.y), d = off(p);
    return (u ? p.z > z0 + u + R + 2 : p.z > z0 + 6) && p.z < SKIN + skin.userData.f(p.x, p.y) - R * .8 - 5 && d > 46 + R && hypot(p.x, p.y + (p.z - WALL) * .05) > 46 + R; }, 3, 1.28);

  // ---- the drug: a bubble of lipids seventy nanometres across ----
  const LNP = [HUE.lnp, '#b98a45', '#f1dcae'], bubs = [];
  for (let i = 0; i < (coarse ? 5 : 8); i++) {
    const m = vesicle(w, 35, { paint: LNP, UNI, seg: coarse ? 24 : 36 }); let x = 0, yy = 0, q = 0;
    do { const aa = 1.7 + r() * 3.4, rr = 100 + r() * 220; x = cos(aa) * rr - 40; yy = sin(aa) * rr * .6; q = 1e9; for (const k of way) if (k[2] < 60) q = min(q, hypot(k[0] - x, k[1] - yy)); } while (q < 78);
    m.position.set(x, yy, -700 + (i + r()) / 8 * 780); m.rotation.set(r() * 6, r() * 6, r()); sc.add(m);
    bubs.push({ m, v: V(0, 0, 1.4 + r()).multiplyScalar(11) });
  }
  // cut open, so the message coiled up inside it shows. +x is the open side
  const opened = (tailOut) => {
    const g = new THREE.Group(); g.add(vesicle(w, 35, { paint: LNP, cap: 9, UNI, seg: coarse ? 36 : 60 }));
    const b = new Balls(heroM, 2600), q = rng(5), p = V(-8, 0, 0), d = V(1, 0, 0);
    for (let i = 0; i < 1500; i++) { d.x += (q() - .5) * .7; d.y += (q() - .5) * .7; d.z += (q() - .5) * .7; d.normalize(); p.addScaledVector(d, .8);
      if (p.length() > 27.5) { p.multiplyScalar(27.5 / p.length()); d.addScaledVector(p, -.02); } if (p.x > 5) { p.x = 5; d.x = -abs(d.x); } b.one(p.x, p.y, p.z, .62, i % 9 < 5 ? C.mrna : C.rna, 0); }
    if (tailOut) { d.set(.8, -.5, -.1).normalize(); for (let i = 0; i < 260; i++) { d.x += (q() - .5) * .22; d.y += (q() - .5) * .22 - .002; d.z += (q() - .5) * .22 + (i > 70 ? .012 : 0); d.normalize(); p.addScaledVector(d, .8); b.one(p.x, p.y, p.z, .62, i % 9 < 5 ? C.mrna : C.rna, 0); } }
    const m = b.done(); m.frustumCulled = false; g.add(m); return g;
  };
  const goIn = new THREE.Group(); goIn.add(vesicle(w, 35, { paint: LNP, UNI, seg: coarse ? 36 : 60 })); sc.add(goIn);

  // one taken in a little earlier: still inside the pocket of skin that swallowed it, and coming undone
  const ENDO = V(-64, 14, 566), endo = new THREE.Group(); endo.position.copy(ENDO);
  endo.quaternion.setFromUnitVectors(XA, V(168, 18, -96).normalize());
  endo.add(vesicle(w, 58, { paint: [HUE.skin, HUE.skinP, HUE.skinP2], cap: 16, UNI, seg: coarse ? 40 : 72 })); { const g = opened(1); g.position.set(2, -14, 6); endo.add(g); }
  sc.add(endo); pk.add(ENDO, 30);

  // ---- inside the liver cell ----
  const inSkin = (p, R) => !(p.x > CUT_S && hypot(p.y - PIT.y, p.z - SKIN - 24) < 62 + R) && !(p.x > ENDO.x && hypot(p.y - ENDO.y, p.z - ENDO.z) < 30 + R) && p.z > SKIN + skin.userData.f(p.x, p.y) + (p.x > CUT_S + 4 ? -4 : 6) + R && q3.set(p.x - ENDO.x, p.y - ENDO.y, p.z - ENDO.z).length() > 64 + R;
  { const d = along(95, 270, 30);
    region(['gapdh', 'gapdh', 'ldh', 'bip', 'bip', 'chap', 'pro26', 'glud'], [-340, 340, -330, 330, SKIN, ENV - 40], 85000, (p, R) => inSkin(p, R) && d(p, R), 5, 1.5);
    const e = along(130, 260, 52); region(['ribo'], [-260, 260, -250, 250, SKIN + 40, ENV - 70], 3000, (p, R) => inSkin(p, R) && e(p, R), 4); }

  // the message being read: one ribosome, atom by atom, with the tape of mRNA running through it
  const bigRibo = new Balls(heroM, M.ribo.n).put(M.ribo, V(34, -7, RIBO), QA.identity(), [C.riboR, C.riboP], 0).done();
  sc.add(bigRibo);
  const tape = new Balls(heroM, 900), tp = V(34, -30, RIBO - 6);
  { const q = rng(9); let d = V(.2, 1, .1).normalize();
    for (let i = 0; i < 900; i++) { d.x += (q() - .5) * .34; d.z += (q() - .5) * .34; d.y += (q() - .5) * .12; d.normalize();
      tp.addScaledVector(d, .62); tape.one(tp.x, tp.y, tp.z, .62, C.mrna, 0); if (tp.y > 6) d.y -= .3; } }
  sc.add(tape.done());

  // ---- the nucleus: its double wall, its pores, and the DNA inside ----
  const pores = [[0, 0, 46]];
  { const q = rng(7); for (let i = 0; i < 60 && pores.length < 9; i++) { const a2 = q() * TAU, d = 175 + q() * 420, x = cos(a2) * d, yy = sin(a2) * d * .8;
      if (pores.some((o) => hypot(o[0] - x, o[1] - yy) < 165)) continue; pores.push([x, yy, 46]); } }
  const env = wall(w, { W: 2600, H: 1900, T: 16, z: ENV, f: (x, yy) => (x * x + yy * yy) / 84000 + sin(x * .013 + 1) * 3 + cos(yy * .017) * 3, holes: pores, seg: [64, 48],
    paint: [HUE.env, HUE.envP, HUE.skinP2, '#c9b3b4'], UNI, fine: coarse ? .5 : 1 });
  sc.add(env);
  { const cols = [C.pore1, C.pore2, C.pore3]; let b = new Balls(heroM, M.pore.n).put(M.pore, V(0, 0, ENV), QA.identity(), cols, 0); sc.add(b.done());
    b = new Balls(heroM, M.poreL.n * pores.length);
    pores.forEach((o, i) => { if (i) b.put(M.poreL, q1.set(o[0], o[1], ENV + env.userData.f(o[0], o[1])), QA.identity(), cols, 0); }); sc.add(b.done()); }
  stud(env, -1, ['ribo'], 240, [-330, 260, -230, 230], (x, yy) => pores.every((o) => hypot(o[0] - x, o[1] - yy) > 92), 14);
  region(['nuc'], [-190, 190, -190, 190, ENV + 60, DNAZ + 260], 5000, (p) => (abs(p.z - DNAZ) > 26 || abs(p.y) > 24) && hypot(p.x, p.y) < 200 && hypot(p.x, p.y) > 16, 4);
  { const d = along(130, 260, 34); region(['imp'], [-250, 250, -250, 250, ENV - 110, ENV + 140], 3000, (p, R) => abs(p.z - ENV) > 24 + R && (hypot(p.x, p.y) > 74 + R || abs(p.z - ENV) > 40 + R) && d(p, R), 2); }

  // ---- the DNA, built atom by atom and able to open ----
  const seq = []; for (let i = 0; i < BP; i++) { const g = a.gene[1002 - TGT + i]; seq.push(i === TGT ? 'T' : g); }
  const dna = new Balls(liveM, BP * 2 * 4 + 8);
  const openK = { v: 0, c: 0, flip: 0 };
  const frame = (x, yy, z) => [yy, x, z + DNAZ];
  const OUT = -.36, REACH = 3.7, PULL = [1, .80, .54, .30, .12], near = (d) => { while (d > PI) d -= TAU; while (d < -PI) d += TAU; return d; };
  const putDNA = () => {
    dna.k = 0;
    for (let i = 0; i < BP; i++) {
      const along = (i - TGT) * RISE, g = openK.v * exp(-(((along - openK.c) / 2.6) ** 2));
      for (let s = 0; s < 2; s++) {
        let aa = i * TWIST + (s ? PH2 : 0) + (s ? g * .5 : -g * .5);
        const lift = s ? openK.flip * PULL[abs(i - TGT)] || 0 : 0;       // the opened strand loops out towards you, carrying its letter
        if (lift) aa += near(OUT - aa) * min(1, lift * 1.15);
        for (let q = 0; q < 4; q++) {
          const [rr, dy, into, rad] = NUC[q], isBase = into > .5;
          if (isBase && s && i === TGT) continue;                         // this one is drawn whole, atom by atom, below
          const R2 = (RAD * rr + (isBase ? 0 : g * 1.5)) * (1 - into * .70) + lift * REACH;
          dna.one(along + dy * RISE * (s ? -1 : 1), cos(aa) * R2, DNAZ + sin(aa) * R2, rad, isBase ? C.base : C.dna, (i * 2 + s) * .021);
        }
      }
    }
    if (dna.mesh) { const g = dna.mesh.geometry;
      g.attributes.iPos.needsUpdate = true; g.attributes.iCol.needsUpdate = true; g.attributes.iRad.needsUpdate = true; }
  };
  putDNA(); const dnaMesh = dna.done(); dnaMesh.frustumCulled = false; sc.add(dnaMesh);
  dna.mesh = dnaMesh;

  // the letters themselves, in ink, big enough to read, only where the editor is working
  const gl = glyphs(['A', 'C', 'G', 'T']);
  const letters = lettering(gl.tex, gl.n, BP * 2); sc.add(letters);
  letters.material.uniforms.fog.value = .004; letters.material.uniforms.n0.value = 6;
  const lcol = letters.geometry.attributes.which.array, lfade = letters.geometry.attributes.fade.array;
  for (let i = 0; i < BP; i++) for (let s = 0; s < 2; s++) { lcol[i * 2 + s] = gl.index[s ? comp[seq[i]] : seq[i]]; lfade[i * 2 + s] = 0; }
  letters.geometry.attributes.which.needsUpdate = true;
  const O = new THREE.Object3D();
  const placeLetters = () => {
    for (let i = 0; i < BP; i++) for (let s = 0; s < 2; s++) {
      const aa = i * TWIST + (s ? PH2 : 0), R2 = RAD + 1.25;
      O.position.set((i - TGT) * RISE, cos(aa) * R2, DNAZ + sin(aa) * R2);
      O.quaternion.setFromUnitVectors(XA, q1.set(0, cos(aa), sin(aa))); O.scale.setScalar(1.2); O.updateMatrix(); letters.setMatrixAt(i * 2 + s, O.matrix);
    }
    letters.instanceMatrix.needsUpdate = true;
  };
  placeLetters();

  // the one letter that matters: a whole adenine, every atom, with its name on it. Take off the blue group and it reads as G
  const ADE = [[-1.291, 4.498], [.024, 4.897], [.877, 3.902], [.071, 2.771], [.369, 1.398], [-.668, .532], [-1.912, 1.023], [-2.320, 2.290], [-1.267, 3.124], [-2.479, 5.346], [1.611, .909], [1.611, .909]];
  const base = new THREE.Group(), bb = new Balls(liveM2, 12); sc.add(base);
  ADE.forEach(([x, yy], i) => bb.one((x + .55) * -.1, (yy - 2.7) * -.1, 0, i > 9 ? .19 : .185, i === 10 ? C.amine : i === 11 ? C.oxo : C.cp, 0));
  const bbm = bb.done(); bbm.frustumCulled = false; base.add(bbm);
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, uniforms: { map: { value: gl.tex }, N: { value: gl.n }, a: { value: 0 }, b: { value: 2 }, k: { value: 0 }, o: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float N, a, b, k, o; varying vec2 vU; float g1(float i, vec2 p){ return texture2D(map, vec2((clamp(p.x, .01, .99) + i) / N, p.y)).a; } float g(float i){ return g1(i, vU); }
      float ring(float i){ float m = 0.; for (int n = 0; n < 12; n++) { float t = float(n) * .5236; m = max(m, g1(i, vU + vec2(cos(t), sin(t)) * .055)); } return m; }
      void main(){ float q = mix(g(a), g(b), k), h = mix(ring(a), ring(b), k), v = max(q, h) * o; if (v < .03) discard; gl_FragColor = vec4(mix(vec3(.93, .87, .74), vec3(.018, .012, .010), q), v); }` }));
  base.add(mark);
  const chem = { v: 0 };
  const putBase = (c) => {                                 // where the turned-out letter is, square on to you
    const aa = TGT * TWIST + PH2, f = openK.flip, an = aa + near(OUT - aa) * min(1, f * 1.15), R2 = lerp(.35, RAD + REACH + .72, f);
    base.position.set(0, cos(an) * R2 + f * .12, DNAZ + sin(an) * R2 - f * .75); base.quaternion.copy(c.quaternion);
    const P = bb.P, v = chem.v, x = -(1.611 + .55) * .1, yy = -(.909 - 2.7) * .1;
    P[30] = x - v * 2.4; P[31] = yy + v * 1.3 + sin(v * 5) * .12; P[32] = v * .5; bb.R[10] = .19 * (1 - smooth(.75, 1, v)) + .0001;
    const q = smooth(.35, .8, v); P[33] = x - (1 - q) * .8; P[34] = yy - (1 - q) * .9; P[35] = .02; bb.R[11] = .19 * q + .0001;
    bbm.geometry.attributes.iPos.needsUpdate = bbm.geometry.attributes.iRad.needsUpdate = true;
    mark.position.set(0, .01, .24); mark.scale.setScalar(1.22); mark.material.uniforms.o.value = smooth(.55, .95, f); mark.material.uniforms.k.value = smooth(.62, .92, v);
    base.visible = f > .02;
  };

  // ---- the editor: the measured base editor, held on the DNA the way it really holds it ----
  const abeQ = new THREE.Quaternion().setFromUnitVectors(V(...M.abe.axis).normalize(), XA);
  const abeOff = V(...M.abe.dna).applyQuaternion(abeQ).negate();
  const editor = new THREE.Group();
  { const b = new Balls(heroM, M.abe.n);
    b.put(M.abe, abeOff, abeQ, [C.abe, C.dna, C.rna], 0);
    const m = b.done(); m.frustumCulled = false; editor.add(m); }
  sc.add(editor);

  // ---- the enzyme his liver could not finish, and the one it can ----
  const mito = new THREE.Group(); mito.position.set(330, -10, MITO); sc.add(mito);
  for (let i = 0; i < 3; i++) {                           // the folded inner membrane, one fold behind another
    const m = wall(w, { W: 420, H: 300, T: 10, z: 0, f: (x, z) => sin(x * .028 + i * 2) * 11 + cos(z * .034 + i) * 9, cut: 300, seg: [60, 44], paint: [HUE.mito, HUE.mitoQ, HUE.skinP2, HUE.mito], UNI });
    m.position.set(-20 + i * 16, 6 + i * 10, 70 + i * 62); m.rotation.set(.30 + i * .06, .16 - i * .12, .1); mito.add(m);
  }
  const cpsFull = new Balls(heroM, M.cps1.n).put(M.cps1, V(-11, 2, 0), QA.identity(), [C.cps], 0).done();
  const cpsCut = new Balls(heroM, M.cps1cut.n).put(M.cps1cut, V(15, 1, 0), QA.identity(), [C.cpsPale], 0).done();
  cpsFull.frustumCulled = cpsCut.frustumCulled = false; mito.add(cpsFull, cpsCut);
  const at = (m, x, yy, z) => { m.position.set(x, yy, z); return m; };
  const onEnd = () => w.game.cam.aspect < .8, tagA = at(label('1,500 of 1,500', 1.35), -11, 8.4, -7), tagB = at(label('334 of 1,500', 1.35), 13.5, 8.4, -7); mito.add(tagA, tagB);   // on a phone the picture stands on its end
  // ammonia going in through the whole enzyme and coming out as carbamoyl phosphate; piling up round the stub
  const FLOW = coarse ? 120 : 220, flow = new Balls(liveM, FLOW), fl = [];
  for (let i = 0; i < FLOW; i++) fl.push({ t: r(), k: r() < .62 ? 0 : 1, a: r() * TAU, s: .5 + r() * .7, j: r() });
  for (let i = 0; i < FLOW; i++) flow.one(0, 0, 0, .3, C.nh3, 0);
  const flowMesh = flow.done(); flowMesh.frustumCulled = false; mito.add(flowMesh);
  const stepFlow = (t, dt) => {
    const P = flow.P, Col = flow.C, R2 = flow.R;
    for (let i = 0; i < FLOW; i++) {
      const f = fl[i]; f.t += (.05 + f.s * .066) * dt;
      if (f.t > 1) f.t -= 1;
      const u = f.t;
      if (f.k === 0) {                                     // the working enzyme: in one side, out the other
        const x = lerp(-27, 5, u), yy = 2 + sin(u * 6.1 + f.a) * (3.4 - u * 2.2) + (u > .55 ? (u - .55) * 7 : 0);
        const z = sin(u * 5.2 + f.a * 2) * (3.6 - u * 2.4);
        P[i * 3] = x; P[i * 3 + 1] = yy; P[i * 3 + 2] = z;
        const made = u > .62, c = made ? C.cp : C.nh3;
        Col[i * 3] = c.r; Col[i * 3 + 1] = c.g; Col[i * 3 + 2] = c.b;
        R2[i] = made ? .42 : .3;
      } else {                                             // the stub: ammonia gathers and nothing happens
        const a2 = f.a + t * .5 * f.s, rr = 8.2 + sin(t * .8 + f.j * 9) * 1.6;
        P[i * 3] = 15 + cos(a2) * rr; P[i * 3 + 1] = 1 + sin(a2 * 1.3 + f.j * 6) * rr * .8; P[i * 3 + 2] = sin(a2) * rr;
        Col[i * 3] = C.nh3.r; Col[i * 3 + 1] = C.nh3.g; Col[i * 3 + 2] = C.nh3.b; R2[i] = .3;
      }
    }
    const g = flowMesh.geometry; g.attributes.iPos.needsUpdate = true; g.attributes.iCol.needsUpdate = true; g.attributes.iRad.needsUpdate = true;
  };
  const mitoAt = slabs.length;
  region(['otc', 'otc', 'glud'], [250, 410, -70, 70, 630, 770], coarse ? 3200 : 1600, (p) => p.distanceTo(mito.position) < 86 && q3.set(332, 0, MITO).distanceTo(p) > 40 && q3.set(336, 10, MITO - 44).distanceTo(p) > 26 && !(p.z < MITO + 6 && abs(p.y) < 24), 1);
  for (let i = mitoAt; i < slabs.length; i++) slabs[i].mito = 1;
  mito.visible = false;

  // ---- the last picture: the seven genes in the trial, each with its enzyme and an editor of its own ----
  const plate = new THREE.Group(), PZ = 3000, tall = innerWidth < innerHeight; plate.position.set(0, 0, PZ); plate.visible = false; sc.add(plate);
  const spots = tall ? [[0, 41], [17.5, 15], [-13.5, 11], [17.5, -14], [-13.5, -18], [17.5, -43], [-13.5, -47]] : [[0, 0], [31, 9], [1, 23], [-31, 19], [31, -16], [-1, -26], [-29, -5]];
  const half = tall ? [36.5, 62] : [48, 39], tone = (c) => [0, .055, -.05, .09].map((l) => new THREE.Color(c).offsetHSL(0, 0, l));
  { const q = rng(23), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion();
    GENES.forEach(([name, key, hue], i) => {
      const [px, py] = spots[i], mol = M[key], g = new THREE.Group(), L = 76, b = new Balls(heroM, L * 8 + M.abe.n + mol.n); g.position.set(px, py, (q() - .5) * 5); g.rotation.z = (q() - .5) * .30;
      for (let k = 0; k < L; k++) for (let s = 0; s < 2; s++) { const aa = k * TWIST + (s ? PH2 : 0) + i;
        for (const [rr, dy, into, rad] of NUC) { const R = RAD * rr * (1 - into * .7); b.one((k - L / 2 + (s ? -dy : dy)) * RISE, cos(aa) * R, sin(aa) * R, rad, into > .5 ? C.base : C.dna, 0); } }
      Q2.setFromAxisAngle(XA, PI - .2 + (q() - .5) * .5); Q3.copy(Q2).multiply(abeQ);
      b.put(M.abe, q1.copy(abeOff).applyQuaternion(Q2).add(q3.set(8, 0, 0)), Q3, [C.abe, C.dna, C.rna], 0);
      Q2.set(q() - .5, q() - .5, q() - .5, q() - .5).normalize(); b.put(mol, q1.set(-8, 1.6 + mol.rad * .82, -2), Q2, tone(hue), 0);
      const m = b.done(); m.frustumCulled = false; g.add(m); plate.add(g);
      const lb = label(name, 3.2); lb.position.set(px - 8, py - 4.6, -8); plate.add(lb);
    });
    // the cell they all work in, crowded behind them
    const kinds = [['gapdh', C.cyto1], ['ldh', C.cyto2], ['bip', C.cyto4], ['chap', C.chap], ['glud', C.cyto3], ['alb', C.skinP2], ['imp', C.imp], ['pro26', C.pro26]], pack = new Pack(30), fill = new Balls(crowdM, coarse ? 60000 : 130000);
    for (let i = 0; i < 26000 && fill.k < fill.cap - 200; i++) { const [k, c] = kinds[(q() * kinds.length) | 0], m = M[k], z = 22 + q() ** 1.4 * 90, R = m.rad * .9, w2 = 1 + z / 120; q1.set((q() * 2 - 1) * half[0] * 1.25 * w2, (q() * 2 - 1) * half[1] * 1.25 * w2, z + R * .5);
      if (!pack.free(q1, R)) continue; pack.add(q1, R); Q2.set(q() - .5, q() - .5, q() - .5, q() - .5).normalize(); fill.put(m, q1, Q2, [c], q()); }
    plate.add(fill.done()); }

  // ---- the look: flat colour on cold-pressed paper, and a wash of clean water when the story turns ----
  const PP = pass(`uniform sampler2D t;uniform sampler2D bar;uniform vec4 br;uniform float asp,wash;uniform vec3 PAPER;
    float h(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}
    float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 q=vec2(v.x*asp,v.y);vec3 c=texture2D(t,v).rgb;
      float tooth=n(q*420.)*.55+n(q*170.+3.)*.45, wsh=n(q*2.7)*.6+n(q*6.3+5.)*.4;
      c*=.958+.080*tooth; c*=.974+.050*wsh;
      c=mix(c,PAPER,wash);
      vec2 b=(v-br.xy)/br.zw;if(b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.)c=texture2D(bar,b).rgb;
      gl_FragColor=vec4(c,1.);}`, { t: null, asp: 1, wash: 0, PAPER, bar: null, br: new THREE.Vector4(2, 2, 1, 1) });
  w.look = { flat_: 1, line: 0, bloom: 0, th: 2, ex: 1, sat: .99, con: 1.03, vig: .18, post: PP };
  w.hear = [['heartbeat_adult', .16]];

  // ---- the scale bar a painter puts in the corner, kept honest at every depth. It is laid on the finished picture, so it never blurs ----
  const barC = document.createElement('canvas'), barX = barC.getContext('2d'), barT = new THREE.CanvasTexture(barC); barT.colorSpace = THREE.SRGBColorSpace; barT.generateMipmaps = false; barT.minFilter = THREE.LinearFilter;
  barC.width = 512; barC.height = 128; PP.uniforms.bar.value = barT;
  let barKey = '';
  const setBar = (c, dist) => {
    const H = innerHeight, W = innerWidth, px = H / (2 * dist * Math.tan(c.fov * PI / 360));   // screen pixels to a nanometre, at the thing you are looking at
    const want = 92 / px, p = 10 ** Math.floor(Math.log10(want)), m = want / p, nm = (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p, len = nm * px, key = nm + '|' + len.toFixed(1);
    if (key !== barKey) { barKey = key; const x = barX;       // 128 by 32 on the page, drawn four times over
      x.fillStyle = '#f6f0df'; x.fillRect(0, 0, 512, 128); x.fillStyle = x.strokeStyle = '#241e19'; x.font = '500 60px Garamond, Cardo, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(nm >= 1000 ? nm / 1000 + ' \u00b5m' : nm + ' nm', 256, 48); const a = 256 - len * 2; x.fillRect(a, 98, len * 4, 5); x.fillRect(a, 88, 5, 25); x.fillRect(a + len * 4 - 5, 88, 5, 25); barT.needsUpdate = true; }
    const bw = 132, bh = 33; PP.uniforms.br.value.set(1 - (bw + 22) / W, 1 - (bh + 20) / H, bw / W, bh / H);
  };

  // ---- the story ----
  const AIR = { blood: [.00062, 90, 2600], cell: [.0016, 30, 1100], mito: [.0016, 34, 420], dna: [.0062, 9, 300], more: [.016, 34, 420] };
  const FAR = [[C.alb, C.igg], [C.cyto1, C.cyto2], [C.hist, C.ndna], [C.cyto2, C.cyto1]];
  let fogV = AIR.blood[0], n0V = AIR.blood[1], farV = AIR.blood[2];
  let st = 'blood', t0 = 0, edX = -17, done = 0, touched = 0, lastTick = 0, washV = 0;
  const say = (s) => w.say(s);
  w.later(2.4, () => say('Baby KJ was born with a wrong letter in each copy of one gene. Ammonia built up in his blood, which can kill.'));
  w.later(11, () => say('The drip brings tiny bubbles of fat. The drug inside was made only for him.'));
  w.later(20, () => say('Vessels in the liver have open windows. A bubble goes through.'));
  w.later(36.5, () => say('Inside the cell the editor is built, and carried into the nucleus.'));

  const toEdit = () => {
    st = 'edit'; t0 = w.t; w.tween(1.8, (p) => { openK.flip = p * p * (3 - 2 * p); }); sound.chord([0, 4, 7], .07, .05);
    say('The big shape is the editor. Out of three billion letters, its guide has found the one A that’s wrong.');
  };
  const doEdit = () => {
    if (done) return; done = 1; st = 'done'; t0 = w.t; sound.pop(1.4);
    openK.flip = 1; w.tween(2.2, (p) => { chem.v = p; });
    w.later(.5, () => sound.note(7, .1)); w.later(1.6, () => sound.note(9, .12));
    w.later(2.2, () => { sound.note(12, .12); say('The A becomes a G. The DNA isn’t cut in two, and the gene reads right.'); });
    w.later(9.6, () => w.tween(1.6, (p) => { openK.flip = 1 - p * p * (3 - 2 * p); }));
    w.later(12.5, () => { st = 'protein'; t0 = w.t; mito.visible = true;
      say('His body quit building this enzyme at piece 334 of 1,500. The whole one clears the ammonia.'); });
    w.later(20.6, () => say('KJ is walking and talking now. It isn’t a cure, but he needs less medicine.'));
    w.later(27, () => { st = 'turn'; t0 = w.t; });
    w.later(28.8, () => { plate.visible = true; mito.visible = base.visible = false; dnaMesh.visible = false; letters.visible = false; editor.visible = false; st = 'more'; t0 = w.t;
      say('A trial has opened for five more children. Each would get a drug made only for them.'); });
    w.later(34, () => w.win(6));
  };

  return {
    S: () => ({ st }),
    mode: () => st === 'find' ? 'point' : 'walk',
    tool: () => q3.set(edX, 0, DNAZ),
    toolN: V(0, 1, 0),
    pivot: () => (st === 'find' || st === 'edit' || st === 'done' ? q3.set(edX, 0, DNAZ) : st === 'protein' ? mito.position : y.p),
    reach: [.5, .26, .7, 1.4],
    bot: () => {
      if (st === 'find') return { x: clamp((0 - edX) * .4, -1, 1), y: 0 };
      if (st === 'edit') return { x: 0, y: 0, jump: w.t - t0 > 4 };
      return { x: 0, y: 0 };
    },
    drive(dt, i) {
      y.t += dt;
      if (st === 'find') {
        if (abs(i.x) > .02) { touched = w.t; edX = clamp(edX + i.x * 9 * dt, -17, 17); }
        else if (w.t - touched > 6.5) edX = lerp(edX, 0, damp(.8, dt));
        if (abs(edX - lastTick) > RISE * 3) { lastTick = edX; sound.note(Math.round(edX * 3) % 5, .018); }
        if (abs(edX) < .3) { edX = 0; toEdit(); }
      } else if (st === 'edit') { if (w.t - t0 > 1.2 && (i.hit || w.t - t0 > 9)) doEdit(); }
      y.p.copy(w.cp || cp);
    },
    step(dt, t) {
      w.T0.value = t;
      for (const b of bubs) { b.m.position.addScaledVector(b.v, dt); if (b.m.position.z > WALL - 90) b.m.position.z -= 760; b.m.rotation.y += dt * .2; }
      const dn = smooth(20.5, 32, t); goIn.position.set(sin(t * .7) * 2 * (1 - dn), lerp(6, PIT.y, dn), lerp(90, SKIN + 24, dn)); goIn.rotation.set(sin(t * .3) * .4, t * .18, 0);
      const on = st === 'find' || st === 'edit' || st === 'done';
      if (on || st === 'protein' || st === 'turn' || st === 'more') {
        const ang = (TGT + edX / RISE) * TWIST;
        editor.position.set(edX, 0, DNAZ);
        editor.rotation.set(-ang + PI, 0, 0);
      } else {
        editor.position.set(lerp(30, 0, smooth(32, 48, t)), lerp(-4, 0, smooth(40, 48, t)), lerp(RIBO + 4, ENV + 30, smooth(32, 48, t)));
        editor.rotation.set(t * .2, t * .13, 0);
        editor.scale.setScalar(smooth(28, 33, t) * .92 + .08);
      }
      // the two strands open where the editor sits, and close again when it leaves
      const wantOpen = st === 'edit' || st === 'done' ? 1 : st === 'find' ? .12 : 0;
      openK.c = edX; openK.v = lerp(openK.v, wantOpen, damp(1.6, dt));
      if (on) {                                   // the letters come up on either side of the editor while you look, and leave for the one that counts
        putDNA(); const i0 = TGT + edX / RISE;
        for (let k = 0; k < BP * 2; k++) { const i = k >> 1, d = abs(i - i0); lfade[k] = lerp(lfade[k], st !== 'find' || k & 1 || i % 4 || d < 23 || d > 44 ? 0 : 1, damp(st === 'find' ? 2.6 : 5, dt)); }
        letters.geometry.attributes.fade.needsUpdate = true;
      }
      if (mito.visible) stepFlow(t, dt);
      washV = lerp(washV, st === 'turn' ? .8 : 0, damp(st === 'turn' ? 1.7 : 1.4, dt));
      PP.uniforms.wash.value = washV;
      if (st === 'blood' && t > 49.4) { st = 'find'; t0 = t; touched = t; }
    },
    camera(dt, c) {
      const t = w.t, e = t - t0;
      c.near = .2;
      if (st === 'blood') curve(t);
      else if (on2()) {
        const close = st === 'find' ? 0 : st === 'edit' ? smooth(0, 3, e) : 1 - smooth(9.4, 11.6, e) * .6;
        cp.set(edX + lerp(2, 1.2, close), lerp(10, 6.9, close), DNAZ - lerp(30, 10.8, close));
        cl.set(edX - lerp(.4, .1, close), lerp(.8, 3.9, close), DNAZ - lerp(.4, 1.6, close));
      } else if (st === 'protein' || st === 'turn') {
        const k = smooth(0, 5, e), T_ = onEnd(); tagA.position.set(T_ ? -10 : -10.6, T_ ? 11 : 9.6, T_ ? -6 : -1); tagB.position.set(T_ ? 14 : 14.4, T_ ? 10 : 8.8, T_ ? -6 : -1);
        cp.set(mito.position.x + lerp(8, 2, k), mito.position.y + lerp(13, 6, k), mito.position.z - lerp(48, T_ ? 52 : 26.5, k));
        cl.copy(mito.position).add(q1.set(T_ ? -5 : 2, lerp(0, 1, k), 0));
      } else if (st === 'more') {                 // from his own, slowly back until you can see them all, and then never quite still
        const k = smooth(-1, 10, e), tn = Math.tan(c.fov * PI / 360), fit = max(half[1] / tn, half[0] / (tn * c.aspect)) * .97;
        cp.set(lerp(spots[0][0] - 2, sin(e * .12) * 5, k), lerp(spots[0][1] + 1, sin(e * .09) * 3, k), PZ - lerp(30, fit, k)); cl.set(lerp(spots[0][0], 0, k), lerp(spots[0][1], 0, k), PZ);
      }
      if (st !== 'blood' && st !== 'more' && !((st === 'protein' || st === 'turn') && onEnd())) { const wide = clamp(1.62 / max(.5, c.aspect), 1, st === 'edit' || st === 'done' ? 1.35 : 2.35); cp.lerpVectors(cl, cp, wide); }
      const A = st === 'blood' ? (w.cp && w.cp.z > SKIN - 20 ? AIR.cell : AIR.blood) : st === 'protein' || st === 'turn' ? AIR.mito : st === 'more' ? AIR.more : AIR.dna;
      const k2 = t < .06 ? 1 : damp(1.6, dt);
      fogV = lerp(fogV, A[0], k2); n0V = st === 'more' ? w.cp.distanceTo(w.cl) + 10 : lerp(n0V, A[1], k2); farV = lerp(farV, A[2], k2); air(fogV, n0V); c.far = farV;
      rest.position.copy(c.position);
      { const bl = st === 'blood' ? 1 - .6 * smooth(30, 46, t) : 0; w.look.sat = lerp(st === 'protein' ? 1.24 : 1.06, 1.2, bl); w.look.con = lerp(st === 'protein' ? 1.12 : 1.05, 1.14, bl); }
      const FA = FAR[A === AIR.blood ? 0 : A === AIR.cell ? (t > 44 ? 2 : 1) : A === AIR.dna ? 2 : 3]; rest.userData.u.a.value.lerp(FA[0], k2); rest.userData.u.b.value.lerp(FA[1], k2);
      letters.material.uniforms.fog.value = fogV; letters.material.uniforms.n0.value = n0V;
      if (st === 'more' && !w.jumped) { w.jumped = 1; w.cp.copy(cp); w.cl.copy(cl); }
      const s = t < .06 ? 1 : damp(st === 'blood' ? 2.6 : 3.2, dt);
      (w.cp ||= cp.clone()).lerp(cp, s); (w.cl ||= cl.clone()).lerp(cl, s);
      c.position.copy(w.cp); c.up.set(...((st === 'protein' || st === 'turn') && onEnd() ? [1, 0, 0] : [0, 1, 0])); c.lookAt(w.cl); c.updateProjectionMatrix();
      { const vis = w.cp.z < 330; for (const m of cellM) if (m.visible !== vis) m.visible = vis; }
      if (on2()) putBase(c); for (const m of labels) if (m.parent.visible) m.quaternion.copy(c.quaternion);
      setBar(c, max(1, w.cp.distanceTo(w.cl)));
      for (const q of slabs) { const vis = st !== 'more' && !q.mito === !mito.visible && q.box.distanceToPoint(w.cp) < (st === 'blood' ? (w.cp.z > SKIN ? 175 : w.cp.z > 230 ? 210 : 280) * (coarse ? .8 : 1) : farV * .45); for (const m of q.ms) if (m.visible !== vis) m.visible = vis; }
    },
  };
  function on2() { return st === 'find' || st === 'edit' || st === 'done'; }
};
