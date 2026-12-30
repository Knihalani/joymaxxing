// Gamgee: throw the ball. Rosie brings back her story.
import { drawDog } from './dog.js'; import { TAU, lerp, clamp } from './stage.js';
export default (s) => {
  s.say('This is Rosie. Flick the ball for her.');
  const lines = ['In 2024 she was diagnosed with mast cell cancer. Again?', 'Surgery and chemotherapy didn’t stop it, so her person had the tumour’s DNA read. Again!', 'Scientists used it to make a vaccine for exactly one dog.'];
  const G = 170, home = -130, r = s.rng(3), tuft = Array.from({ length: 170 }, () => [r(), r(), r()]).sort((a, b) => a[1] - b[1]);
  const ball = { x: home + 112, y: G + 26, vx: 0, vy: 0, st: 'rest', h: 0 }, dog = { x: home, st: 'sit', ph: 0, dir: 1 }; let n = 0, tr = [], puffs = [];
  const toss = (vx, vy) => { ball.st = 'fly'; ball.vx = vx; ball.vy = vy; dog.st = 'chase'; dog.wait = .22; s.sound.noise(1400, .08, .2); };
  return {
    down(x, y) { if (ball.st === 'rest' && dog.st === 'sit' && Math.hypot(x - ball.x, y - ball.y) < 90) { ball.st = 'held'; tr = [[x, y, s.t]]; ball.x = x; ball.y = y; } },
    move(x, y, h) { if (ball.st === 'held') { ball.x = x; ball.y = Math.min(y, G + 60); tr.push([x, y, s.t]); if (tr.length > 6) tr.shift(); } },
    up(x, y) { if (ball.st !== 'held') return; const a = tr[0], d = Math.max(.02, s.t - a[2]); let vx = (x - a[0]) / d, vy = (y - a[1]) / d; if (Math.hypot(vx, vy) < 160) { vx = 420; vy = -430; } const dir = vx < -80 ? -1 : 1; toss(dir * clamp(Math.abs(vx) * .7, 240, 620), clamp(vy * .7, -640, -300)); },
    assist() { if (ball.st === 'rest' && dog.st === 'sit') toss(430, -450); },
    frame(dt, c) {
      if (ball.st === 'fly') { ball.vy += 900 * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt; const lo = Math.max(s.L, -420) + 50, hi = Math.min(s.R, 440) - 70; if (ball.x < lo || ball.x > hi) { ball.x = clamp(ball.x, lo, hi); ball.vx *= -.3; } if (ball.y > G + 6 && ball.vy > 0) { ball.y = G + 6; if (ball.vy > 130) s.sound.thud(150, .12); ball.vy *= -.48; ball.vx *= .62; if (Math.abs(ball.vy) < 60) { ball.vy = 0; ball.vx *= .9; } } }
      if (dog.st === 'chase') { dog.wait -= dt; if (dog.wait < 0) { const d = ball.x - dog.x; dog.dir = Math.sign(d) || 1; dog.x += dog.dir * 440 * dt; dog.ph += dt * 15; if (Math.random() < .3) puffs.push([dog.x - dog.dir * 30, G, 0]); if (Math.abs(d) < 62 && ball.y > G - 60) { dog.st = 'back'; ball.st = 'mouth'; s.sound.note(3 + n, .08); } } }
      else if (dog.st === 'back') { const d = home - dog.x; dog.dir = Math.sign(d) || 1; dog.x += dog.dir * 330 * dt; dog.ph += dt * 13; if (Math.abs(d) < 8) { dog.x = home; dog.dir = 1; dog.st = 'sit'; ball.st = 'rest'; ball.x = home + 112; ball.y = G + 26; s.say(lines[Math.min(n, 2)]); n++; s.sound.chord([n, n + 2], .07); if (n === 3) { s.sound.chord([0, 2, 4, 5, 7]); s.done(3.2); } } }
      const w = s.R - s.L, W = (x) => s.L + x * w;
      s.fill([[0, '#6fb7c9'], [.35, '#f6d9a4'], [.58, '#ffb978'], [1, '#e58a55']]); s.glow(200, -30, 380, '#fff2c0', .9); s.disc(200, -30, 42, '#fffbe8');
      for (let i = 0; i < 4; i++) { const x = ((i * 310 + s.t * 7) % (w + 300)) + s.L - 150, y = s.T + 70 + (i * 67 % 130); c.fillStyle = 'rgba(255,248,232,.75)'; for (const [a, b, q] of [[0, 0, 26], [28, -10, 32], [62, 0, 24], [30, 8, 34]]) { c.beginPath(); c.ellipse(x + a, y + b, q * 1.4, q * .55, 0, 0, TAU); c.fill(); } }
      s.hill(40, 26, .006, 1, '#c9a469'); s.hill(84, 20, .009, 3.2, '#a5a052');
      c.fillStyle = '#5f8a41'; for (const [x, k] of [[.12, 1], [.82, 1.2], [.93, .8]]) { const X = W(x); c.fillStyle = '#6b4a2c'; c.fillRect(X - 5 * k, 40, 10 * k, 90); for (const [a, b, q] of [[0, 0, 46], [-30, 16, 32], [32, 14, 34], [4, -26, 32]]) s.disc(X + a * k, 20 + b * k, q * k, a < 0 ? '#5f8a41' : '#7ba04a'); }
      s.hill(142, 8, .012, .4, '#7f9f3f'); s.hill(196, 5, .02, 2, '#8fb046');
      for (const t of tuft) { const x = W(t[0]), y = G - 14 + t[1] * (s.B - G); const k = .6 + t[1] * 1.2, sw = Math.sin(s.t * 1.6 + x * .03) * 3 * k; for (let i = -1; i < 2; i++) s.line([[x + i * 4 * k, y], [x + i * 7 * k + sw, y - (11 + t[2] * 9) * k]], 2.2 * k, i ? '#6f9438' : '#b4c95a'); if (t[2] > .8) s.disc(x + sw, y - 24 * k, 3.4 * k, t[2] > .9 ? '#fff4dc' : '#ff8d6a'); }
      puffs = puffs.filter((p) => { p[2] += dt * 2; c.globalAlpha = .4 * (1 - p[2]); s.disc(p[0], p[1] - p[2] * 14, 6 + p[2] * 12, '#f6e3b4'); c.globalAlpha = 1; return p[2] < 1; });
      c.fillStyle = 'rgba(70,60,20,.28)'; c.beginPath(); c.ellipse(dog.x, G + 3, 72, 10, 0, 0, TAU); c.fill(); const run = dog.st === 'back' || (dog.st === 'chase' && dog.wait < 0);
      drawDog(c, dog.x, G, { s: 1.95, dir: dog.dir, pose: run ? 'run' : 'sit', ph: run ? dog.ph : s.t * 4, wag: Math.sin(s.t * (n ? 15 : 10)), ball: ball.st === 'mouth' ? '#e2f04a' : null, tilt: ball.st === 'held' ? Math.atan2(ball.y - (G - 155), ball.x - dog.x) * .25 : dog.st === 'sit' && s.t % 6 > 4.6 ? -.22 : 0, blink: s.t % 3.7 > 3.55 ? 1 : 0 });
      if (ball.st !== 'mouth') { c.fillStyle = 'rgba(70,60,20,.3)'; c.beginPath(); c.ellipse(ball.x, Math.max(G + 12, Math.min(ball.y + 13, G + 40)), 12, 4, 0, 0, TAU); c.fill(); if (ball.st === 'rest' && dog.st === 'sit' && !s.isDone) s.glow(ball.x, ball.y, 52 + Math.sin(s.t * 4) * 7, '#fffbd0', .8); s.disc(ball.x, ball.y, 13, '#dcec3c'); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(ball.x - 11, ball.y, 12, -.8, .8); c.stroke(); c.beginPath(); c.arc(ball.x + 11, ball.y, 12, 2.35, 3.95); c.stroke(); }
    } };
};
