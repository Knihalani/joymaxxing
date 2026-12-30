// New dwarf planet: shift-and-stack, for real. 24 noisy exposures are summed along the motion you choose.
import { TAU, lerp, clamp } from './stage.js';
export default (s) => {
  s.say('Twenty-four photographs, all too noisy to use. Drag to slide them over each other.');
  const N = 24, S = 100, PAD = 34, W = S + PAD * 2, r = s.rng(11), vt = [1.12, -.74], F = [];
  const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(TAU * r());
  for (let i = 0; i < N; i++) { const f = new Float32Array(W * W); for (let k = 0; k < f.length; k++) f[k] = gauss(); const k = i - (N - 1) / 2, cx = W / 2 + vt[0] * k, cy = W / 2 + vt[1] * k; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const X = Math.round(cx) + x, Y = Math.round(cy) + y, d = (X - cx) ** 2 + (Y - cy) ** 2; f[Y * W + X] += 1.75 * Math.exp(-d / 4.4); } F.push(f); }
  const img = s.layer(S, S), ic = img.getContext('2d'), D = ic.createImageData(S, S); let v = [-1.3, .9], dirty = true, lock = 0, fin = 0, near = 0, last = 0;
  const stack = () => { const o = F.map((_, i) => { const k = i - (N - 1) / 2; return Math.round(v[1] * k) * W + Math.round(v[0] * k); }), g = 1 / Math.sqrt(N), d = D.data; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let q = 0; const b = (y + PAD) * W + x + PAD; for (let i = 0; i < N; i++) q += F[i][b + o[i]]; q = clamp((q * g + 1.6) / 8.2); const j = (y * S + x) * 4, e = q * q; d[j] = 14 + 241 * Math.pow(q, 1.5); d[j + 1] = 24 + 215 * Math.pow(q, 1.45); d[j + 2] = 52 + 180 * q; d[j + 3] = 255; } ic.putImageData(D, 0, 0); };
  const set = (x, y) => { if (s.isDone) return; v = [clamp(x / 100, -2, 2), clamp(y / 100, -2, 2)]; const d = Math.hypot(v[0] - vt[0], v[1] - vt[1]); if (d < .16) v = v.map((q, i) => lerp(q, vt[i], .7)); dirty = true; near = clamp(1 - d / 1.1); if (s.t - last > .16) { last = s.t; s.sound.note(Math.round(near * 9) - 2, .03 + near * .04, .4); } if (near > .55 && !this_said) { this_said = 1; s.say('Something is streaking. Bring it to a point.'); } }; let this_said = 0;
  const st = Array.from({ length: 220 }, () => [r(), r(), r()]);
  return {
    down: set, move(x, y, h) { if (h) set(x, y); }, assist() { set(lerp(v[0], vt[0], .5) * 100, lerp(v[1], vt[1], .5) * 100); },
    frame(dt, c) {
      const d = Math.hypot(v[0] - vt[0], v[1] - vt[1]); if (d < .10 && !s.isDone) { lock += dt; if (lock > .55) { v = vt.slice(); dirty = true; s.say('There. A world nobody had noticed.'); s.sound.chord([0, 4, 7, 9, 12]); s.done(2.4); } } else if (!s.isDone) lock = 0; if (s.isDone) fin = Math.min(1, fin + dt * .5);
      if (dirty) { stack(); dirty = false; }
      s.fill([[0, '#0a1030'], [.6, '#141b48'], [1, '#2a2458']]); for (const p of st) s.disc(lerp(s.L, s.R, p[0]), lerp(s.T, s.B, p[1]), .5 + p[2] * 1.2, `rgba(220,230,255,${.25 + .4 * Math.abs(Math.sin(s.t * p[2] + p[0] * 40))})`);
      const R = 218; s.glow(0, 0, R * 1.7, '#5b6de0', .4 + near * .3); c.save(); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip(); c.imageSmoothingEnabled = false; c.drawImage(img, -R, -R, R * 2, R * 2); c.imageSmoothingEnabled = true; const g = c.createRadialGradient(0, 0, R * .55, 0, 0, R); g.addColorStop(0, 'rgba(8,12,40,0)'); g.addColorStop(1, 'rgba(8,12,40,.72)'); c.fillStyle = g; c.fillRect(-R, -R, R * 2, R * 2); c.restore();
      c.strokeStyle = '#cfd6ff'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R + 5, 0, TAU); c.stroke(); for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, q = i % 6 ? 6 : 13; s.line([[Math.cos(a) * (R + 11), Math.sin(a) * (R + 11)], [Math.cos(a) * (R + 11 + q), Math.sin(a) * (R + 11 + q)]], 1.2, i % 6 ? 'rgba(207,214,255,.4)' : '#cfd6ff'); }
      if (!s.isDone) { const hx = v[0] * 100, hy = v[1] * 100; for (let i = 1; i < 12; i++) s.disc(hx * i / 12, hy * i / 12, 1.6, 'rgba(255,225,170,.75)'); s.glow(hx, hy, 46, '#ffd994', .6); c.strokeStyle = '#ffe3ad'; c.lineWidth = 2.5; c.beginPath(); c.arc(hx, hy, 17 + Math.sin(s.t * 3) * 2, 0, TAU); c.stroke(); s.disc(hx, hy, 4, '#ffe3ad'); }
      if (fin) { const q = 1 - Math.pow(1 - fin, 3); c.strokeStyle = `rgba(255,227,173,${q})`; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, lerp(120, 26, q), 0, TAU); c.stroke(); s.glow(0, 0, 60 + Math.sin(s.t * 2) * 8, '#ffe3ad', .5 * q); c.save(); c.rotate(-.35); c.setLineDash([3, 8]); c.strokeStyle = `rgba(207,214,255,${.75 * q})`; c.beginPath(); c.ellipse(110, 0, 330, 118, 0, Math.PI * .5, Math.PI * .5 + TAU * q); c.stroke(); c.restore(); }
    } };
};
