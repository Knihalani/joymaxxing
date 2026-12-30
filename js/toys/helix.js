// Aurora: one wrong letter, somewhere along the strand.
import { TAU, lerp, clamp, blend } from './stage.js';
export default (s) => {
  s.say('Somewhere on this strand, one letter is wrong. Drag to look for it.');
  const N = 64, BAD = 46, SP = 46, r = s.rng(12), PR = { A: 'T', T: 'A', C: 'G', G: 'C' }, seq = Array.from({ length: N }, () => 'ATCG'[r() * 4 | 0]); seq[BAD] = 'A'; const COL = { A: '#ff8fb8', T: '#ffc47a', C: '#7fe6cf', G: '#8fb6ff' };
  let off = 8 * SP, v = 0, fixed = 0, wave = -1, flip = 0, seen = 0; const xAt = (i) => (i - N / 2) * SP + N / 2 * SP - off;
  const fix = () => { if (fixed) return; fixed = 1; wave = 0; s.say('Corrected.'); s.sound.chord([0, 2, 4, 7, 9]); s.done(2.6); };
  const st = Array.from({ length: 90 }, () => [r(), r(), r()]);
  return {
    down(x, y) { this.p = [x, y]; v = 0; }, move(x, y, h, dx) { if (h) { off = clamp(off - dx, 2 * SP, (N - 2) * SP); v = clamp(-dx * 14, -420, 420); } }, up(x, y) { if (this.p && Math.hypot(x - this.p[0], y - this.p[1]) < 14) { const X = xAt(BAD); if (Math.abs(x - X) < 46 && Math.abs(y) < 150) fix(); else s.sound.note(1, .04, .4); } }, assist() { Math.abs(off - BAD * SP) < 60 ? fix() : (this.go = 1); },
    frame(dt, c) {
      if (this.go) { off = lerp(off, BAD * SP, dt * 4); if (Math.abs(off - BAD * SP) < 40) this.go = 0; } else if (!s.held) { off = clamp(off + v * dt, 2 * SP, (N - 2) * SP); v *= Math.exp(-dt * 3); } if (fixed) { off = lerp(off, BAD * SP, dt * 3); wave += dt * 620; flip = Math.min(1, flip + dt * 1.4); }
      if (!seen && Math.abs(xAt(BAD)) < 210) { seen = 1; s.say('There. That one doesn’t fit its partner. Tap it.'); s.sound.note(-3, .08, 1); }
      s.fill([[0, '#1d2350'], [.5, '#4b2a63'], [1, '#a4486e']]); s.glow(0, 0, 480, '#ff9cc0', .32 + (fixed ? .2 * flip : 0)); for (const p of st) s.glow(lerp(s.L, s.R, (p[0] + off * -.0003 * (1 + p[2]) + 9) % 1), lerp(s.T, s.B, p[1]), 3 + p[2] * 16, '#ffd6e6', .22);
      const A = 124, ph = (i) => i * .40 + s.t * .5, pts = []; for (let k = -1; k <= (s.R - s.L) / 8 + 1; k++) { const x = s.L + k * 8, i = (x + off) / SP; if (i < -.5 || i > N - .5) continue; pts.push([x, ph(i)]); }
      const strand = (o, front) => { c.lineCap = 'round'; for (let k = 0; k < pts.length - 1; k++) { const [x, a] = pts[k], [X, b] = pts[k + 1], z = Math.cos(a + o); if (z > 0 !== front) continue; const lit = wave >= 0 ? clamp(1 - Math.abs(Math.abs(x - xAt(BAD)) - wave) / 90) : 0; c.strokeStyle = blend(o ? '#6fd8c4' : '#ff9cc6', '#ffffff', (z * .5 + .5) * .35 + lit); c.globalAlpha = .45 + .55 * (z * .5 + .5); c.lineWidth = 8 + z * 4; c.beginPath(); c.moveTo(x, Math.sin(a + o) * A); c.lineTo(X, Math.sin(b + o) * A); c.stroke(); } c.globalAlpha = 1; };
      strand(0, false); strand(Math.PI, false);
      for (let i = 0; i < N; i++) { const x = xAt(i); if (x < s.L - 60 || x > s.R + 60) continue; const a = ph(i), y = Math.sin(a) * A, z = Math.cos(a), bad = i === BAD, L = seq[i]; let R = PR[L], broken = bad && flip < .5; if (broken) R = 'C'; const lit = wave >= 0 ? clamp(1 - Math.abs(Math.abs(x - xAt(BAD)) - wave) / 70) : 0, vis = .35 + .65 * Math.abs(Math.sin(a)); const gap = broken ? 15 + Math.sin(s.t * 9) * 4 : 0, sg = Math.sign(y) || 1; c.globalAlpha = vis; s.line([[x, y * .94], [x, sg * gap * .5]], 9 + z * 2, blend(COL[L], '#ffffff', lit)); s.line([[x, -y * .94], [x, -sg * gap * .5]], 9 - z * 2, broken ? (Math.sin(s.t * 9) > 0 ? '#ffef9a' : '#ffa24a') : blend(COL[R], '#ffffff', lit)); c.globalAlpha = 1;
        if (Math.abs(y) > 42) { for (const [q, l, g] of [[y * .56, L, 0], [-y * .56, R, bad]]) { const k = g ? Math.abs(Math.cos(flip * Math.PI)) : 1; s.disc(x, q, 13.5, g && broken ? '#ffef9a' : '#fff6fa'); c.save(); c.translate(x, q); c.scale(k, 1); s.text(l, 0, 1.5, 19, '#4b2a63', { sans: 1, bold: 1 }); c.restore(); } }
        if (broken) { const q = (s.t * .9) % 1; s.glow(x, -y * .5, 64, '#ffe28a', .55 + .2 * Math.sin(s.t * 9)); c.strokeStyle = `rgba(255,239,154,${1 - q})`; c.lineWidth = 3; c.beginPath(); c.arc(x, 0, 30 + q * 120, 0, TAU); c.stroke(); } if (bad && flip > .5) s.glow(x, 0, 150, '#fff0c0', .5 * Math.sin(flip * Math.PI) + .12); }
      strand(0, true); strand(Math.PI, true);
      const W = 260, y = 214; s.line([[-W / 2, y], [W / 2, y]], 3, 'rgba(255,255,255,.25)'); s.disc(lerp(-W / 2, W / 2, off / (N * SP)), y, 7, '#fff'); if (seen) s.disc(lerp(-W / 2, W / 2, BAD / N), y, 4, '#ffe28a');
    } };
};
