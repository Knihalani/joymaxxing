// Light Bio: the glow only appears if you hold still long enough for your eyes to adjust.
import { TAU, lerp, clamp, smooth } from './stage.js';
export default (s) => {
  s.say('Hold perfectly still. Let your eyes adjust.');
  const r = s.rng(5), dust = Array.from({ length: 150 }, () => [r() * 2 - 1, r() * 2 - 1, r(), r()]);
  const P = [[0, -46, 128, 0], [-172, 62, 84, .4], [164, 40, 92, 1.1], [-86, -196, 58, 2], [112, -186, 64, .7]];
  let g = 0, calm = 0, said = 0, moth = 0;
  const flower = (c, x, y, R, rot, b) => {
    const rim = (a, k) => R * k * (1 + .10 * Math.cos(5 * a) + .025 * Math.sin(17 * a + rot) + .018 * Math.sin(23 * a));
    c.save(); c.translate(x, y); c.rotate(rot + Math.sin(s.t * .5 + x) * .03);
    c.globalCompositeOperation = 'lighter'; s.glow(0, 0, R * 2.5, '#2bff7a', b * .34); c.globalCompositeOperation = 'source-over';
    const path = (k) => { c.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, q = rim(a, k); c.lineTo(Math.cos(a) * q, Math.sin(a) * q * .94); } c.closePath(); };
    const gr = c.createRadialGradient(0, 0, R * .04, 0, 0, R * 1.1); const v = (h, l, a) => `hsla(${h},${lerp(20, 88, b)}%,${l * lerp(.07, 1, b)}%,${a})`;
    gr.addColorStop(0, v(78, 88, 1)); gr.addColorStop(.12, v(128, 66, 1)); gr.addColorStop(.42, v(142, 48, 1)); gr.addColorStop(.86, v(136, 74, 1)); gr.addColorStop(1, v(128, 88, 1)); path(1); c.fillStyle = gr; c.fill();
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; c.save(); c.rotate(a); c.globalAlpha = .55 * b + .05; c.fillStyle = v(118, 90, 1); c.beginPath(); c.moveTo(R * .08, 0); c.quadraticCurveTo(R * .5, -R * .10, R * 1.02, 0); c.quadraticCurveTo(R * .5, R * .10, R * .08, 0); c.fill(); c.globalAlpha = .28 * b; c.strokeStyle = v(150, 24, 1); c.lineWidth = 1.1; for (let k = -3; k <= 3; k++) { if (!k) continue; c.beginPath(); c.moveTo(R * .16, k * 1.4); c.quadraticCurveTo(R * .55, k * R * .055, R * .93, k * R * .125); c.stroke(); } c.restore(); }
    c.globalAlpha = 1; s.disc(0, 0, R * .10, v(150, 14, 1)); for (let i = 0; i < 5; i++) s.disc(Math.cos(i * 1.256) * R * .06, Math.sin(i * 1.256) * R * .06, R * .026, v(66, 88, 1)); c.restore();
  };
  return {
    move(x, y, h, dx, dy) { if (s.isDone) return; const m = Math.hypot(dx || 0, dy || 0); if (m > 1.5) { calm = 0; g = Math.max(0, g - Math.min(m * .0016, .05)); if (g > .1 && said < 1) { said = 1; s.say('Every movement dims it. Rest your hand.'); } } },
    down() { if (!s.isDone) { calm = 0; g = Math.max(0, g - .06); } }, assist() { g = Math.min(1, g + .25); },
    frame(dt, c) {
      calm += dt; if (calm > .35 && !s.isDone) { const o = g; g = Math.min(1, g + dt / 8.5); [.25, .5, .75].forEach((q, i) => { if (o < q && g >= q) s.sound.note(i * 2, .06, 3); }); if (g > .3 && said < 2) { said = 2; s.say('There. Keep going.'); } }
      if (g >= 1 && !s.isDone) { s.say('No batteries. No bulb. It is alive.'); s.sound.chord([0, 2, 4, 7]); s.done(1.8); }
      const b = smooth(0, 1, g); s.fill([[0, '#010405'], [1, '#020807']]); s.glow(0, 0, 560, '#0d6b46', b * .42);
      c.globalCompositeOperation = 'lighter'; for (const d of dust) { const x = lerp(s.L, s.R, d[0] * .5 + .5), y = lerp(s.T, s.B, d[1] * .5 + .5) + Math.sin(s.t * .3 + d[2] * 9) * 8; s.glow(x, y, 2 + d[2] * 4, '#9dffc0', smooth(d[3] * .8, d[3] * .8 + .25, g) * (.25 + .3 * Math.sin(s.t * (1 + d[2]) + d[3] * 40))); } c.globalCompositeOperation = 'source-over';
      for (const p of P) { s.line([[p[0], p[1]], [p[0] * .55, p[1] + 150], [p[0] * .2, Math.max(s.B, 340)]], 7, `rgba(20,82,56,${.10 + b * .75})`); }
      for (let i = 0; i < 9; i++) { const x = (i - 4) * 62, y = 214 + Math.abs(i - 4) * 9; c.save(); c.translate(x, y); c.rotate((i - 4) * .28 - .15); c.fillStyle = `rgba(${lerp(3, 18, b)},${lerp(10, 92, b)},${lerp(9, 60, b)},1)`; c.beginPath(); c.moveTo(0, 70); c.quadraticCurveTo(-34, 0, 0, -56); c.quadraticCurveTo(34, 0, 0, 70); c.fill(); c.strokeStyle = `rgba(110,240,160,${b * .25})`; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, 62); c.lineTo(0, -46); c.stroke(); c.restore(); }
      [3, 4, 1, 2, 0].forEach((i, k) => flower(c, P[i][0], P[i][1], P[i][2], P[i][3], clamp(b * 1.25 - k * .05)));
      if (g > .7) { moth = Math.min(1, moth + dt * .3); const a = s.t * .7, x = Math.cos(a) * 250 * (1.3 - moth * .3), y = -110 + Math.sin(a * 1.7) * 90, w = Math.abs(Math.sin(s.t * 14)); c.save(); c.translate(x, y); c.rotate(Math.cos(a) * .4); c.fillStyle = `rgba(226,255,226,${.75 * moth})`; for (const k of [-1, 1]) { c.beginPath(); c.ellipse(k * 7 * w, -2, 8 * w + 1, 11, k * .5, 0, TAU); c.fill(); } c.restore(); }
    } };
};
