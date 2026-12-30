// One dog, three moods. Origin is the ground beneath her; she faces right and stands about 85 units tall.
const TAU = Math.PI * 2, { sin, cos, abs } = Math;
export function drawDog(c, x, y, o = {}) {
  const { s = 1, dir = 1, ph = 0, pose = 'stand', wag = 0, coat = '#c98a4b', dark = '#9a6231', pale = '#f3dfc0', ball = null, blink = 0, grey = 0, tilt = 0, happy = 1 } = o;
  c.save(); c.translate(x, y); c.scale(s * dir, s); c.lineCap = c.lineJoin = 'round';
  const limb = (pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(...pts[0]); if (pts.length === 3) c.quadraticCurveTo(...pts[1], ...pts[2]); else c.lineTo(...pts[1]); c.stroke(); };
  const paw = (px, py, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(px + 3, py - 3.5, 7, 4, 0, 0, TAU); c.fill(); };
  const head = (hx, hy, r = 0) => { c.save(); c.translate(hx, hy); c.rotate(r + tilt);
    c.fillStyle = dark; c.beginPath(); c.moveTo(-3, -13); c.quadraticCurveTo(-13, -17, -12, -2); c.quadraticCurveTo(-9, 7, -5, 2); c.fill();
    c.fillStyle = coat; c.beginPath(); c.ellipse(0, -2, 15, 13.5, 0, 0, TAU); c.fill();
    c.fillStyle = grey ? pale : coat; c.beginPath(); c.moveTo(6, -9); c.quadraticCurveTo(26, -7, 27, 1); c.quadraticCurveTo(26, 10, 10, 10); c.quadraticCurveTo(0, 9, 2, -2); c.fill();
    c.fillStyle = pale; c.beginPath(); c.moveTo(13, 3); c.quadraticCurveTo(26, 4, 25, 5); c.quadraticCurveTo(20, 11, 9, 10); c.fill();
    if (happy && !ball) { c.fillStyle = '#7a2f33'; c.beginPath(); c.moveTo(12, 5); c.quadraticCurveTo(20, 9, 23, 5); c.quadraticCurveTo(19, 14, 12, 5); c.fill(); c.fillStyle = '#ef8a92'; c.beginPath(); c.ellipse(17, 10, 3.4, 5 + sin(ph * 2) * 1.2, .2, 0, TAU); c.fill(); }
    c.fillStyle = '#2a1a14'; c.beginPath(); c.ellipse(26, -2.5, 4, 3.2, .1, 0, TAU); c.fill();
    if (blink > .5) { c.strokeStyle = '#2a1a14'; c.lineWidth = 1.8; c.beginPath(); c.arc(7, -5, 3, .15 * Math.PI, .85 * Math.PI); c.stroke(); } else { c.beginPath(); c.arc(7, -5, 2.5, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(7.9, -5.9, .9, 0, TAU); c.fill(); }
    c.fillStyle = dark; c.beginPath(); c.moveTo(-6, -13); c.quadraticCurveTo(3, -15, 1, -5); c.quadraticCurveTo(0, 7, -6, 7); c.quadraticCurveTo(-14, 4, -11, -7); c.quadraticCurveTo(-10, -12, -6, -13); c.fill();
    if (ball) { c.fillStyle = ball; c.beginPath(); c.arc(22, 8, 7, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.beginPath(); c.arc(17, 6, 6, -.6, 1); c.stroke(); }
    c.restore(); };
  const collar = (a, b) => limb([a, b], 5, '#3a8f86');
  if (pose === 'run' || pose === 'stand') {
    const run = pose === 'run', b = run ? sin(ph) * 5 : 0, by = -47 - (run ? abs(sin(ph * .5 + .6)) * 9 : 0), st = run ? cos(ph) * 5 : 0;
    const leg = (hx, hy, p, col, back) => { const a = run ? sin(p) * .95 : (back ? -.05 : .05), k = run ? Math.max(0, cos(p)) * 16 : 0; const fx = hx + sin(a) * 34, fy = run ? Math.min(0, hy + cos(a) * 40 - k + 6) : 0; const kx = hx + sin(a) * 16 + (back ? -7 : 5), ky = (hy + fy) / 2 - 2; limb([[hx, hy], [kx, ky], [fx, fy - 5]], 9.5, col); paw(fx, fy, col === dark ? dark : pale); };
    leg(-24, by + 8, ph + .7, dark, 1); leg(22, by + 10, ph + 3.6, dark, 0);
    limb([[-30, by - 4], [-46, by - 18 + wag * 4], [-50 + wag * 5, by - 32 + b]], 6.5, coat);
    c.fillStyle = coat; c.beginPath(); c.moveTo(-34 - st * .5, by); c.quadraticCurveTo(-32, by - 19, -8, by - 15); c.quadraticCurveTo(14, by - 17, 30 + st, by - 18 + b * .4); c.quadraticCurveTo(42 + st, by - 2, 28 + st, by + 15); c.quadraticCurveTo(8, by + 19, -8, by + 11); c.quadraticCurveTo(-30, by + 20, -34 - st * .5, by); c.fill();
    c.fillStyle = pale; c.beginPath(); c.moveTo(34 + st, by - 8); c.quadraticCurveTo(40 + st, by + 6, 26 + st, by + 15); c.quadraticCurveTo(20, by + 8, 34 + st, by - 8); c.fill();
    limb([[26 + st, by - 8 + b * .3], [42 + st, by - 27 + b * .5]], 19, coat); collar([31 + st, by - 23 + b * .4], [43 + st, by - 12 + b * .4]);
    leg(-24, by + 8, ph, coat, 1); leg(23, by + 10, ph + 3.0, coat, 0); head(48 + st, by - 34 + b * .6, run ? .06 : 0);
  } else if (pose === 'sit') {
    limb([[-26, -9], [-44, -6], [-54, -16 - wag * 12]], 6.5, coat);
    c.fillStyle = coat; c.beginPath(); c.moveTo(-32, -2); c.quadraticCurveTo(-40, -30, -14, -48); c.quadraticCurveTo(2, -66, 16, -58); c.quadraticCurveTo(26, -40, 18, -14); c.quadraticCurveTo(16, 0, -6, -1); c.closePath(); c.fill();
    c.fillStyle = pale; c.beginPath(); c.moveTo(19, -52); c.quadraticCurveTo(27, -34, 17, -20); c.quadraticCurveTo(9, -34, 19, -52); c.fill();
    limb([[12, -34], [14, -5]], 10, coat); paw(14, 0, pale); c.fillStyle = dark; c.globalAlpha = .35; c.beginPath(); c.ellipse(-14, -14, 17, 13, -.3, 0, TAU); c.fill(); c.globalAlpha = 1; limb([[-20, -5], [-4, -5]], 10, coat); paw(-2, 0, pale);
    limb([[10, -54], [16, -68]], 20, coat); collar([5, -63], [24, -58]); head(20, -80);
  } else {
    limb([[-46, -10], [-64, -8], [-74, -12 - wag * 12]], 7, coat);
    c.fillStyle = coat; c.beginPath(); c.moveTo(-54, -2); c.quadraticCurveTo(-60, -32, -28, -36); c.quadraticCurveTo(4, -40, 30, -36); c.quadraticCurveTo(48, -26, 42, -4); c.quadraticCurveTo(0, 2, -54, -2); c.fill();
    c.fillStyle = dark; c.globalAlpha = .3; c.beginPath(); c.ellipse(-34, -15, 19, 14, 0, 0, TAU); c.fill(); c.globalAlpha = 1; limb([[-38, -5], [-16, -4]], 10, coat); paw(-14, 0, pale);
    limb([[30, -6], [62, -5]], 10.5, coat); paw(62, 0, pale); limb([[32, -26], [44, -38]], 21, coat); collar([31, -40], [49, -28]); head(50, -47, .05);
  }
  c.restore();
}
export function dogSheet() { const v = document.createElement('canvas'); v.width = 512; v.height = 512; const c = v.getContext('2d'); for (let i = 0; i < 12; i++) { const x = i % 4 * 128 + 60, y = Math.floor(i / 4) * 170.66 + 160; c.save(); c.translate(x, y); c.scale(1, 1.333); drawDog(c, 0, 0, i < 8 ? { pose: 'run', ph: i / 8 * TAU, s: .92, wag: sin(i) } : { pose: 'sit', s: .92, wag: sin((i - 8) / 4 * TAU) }); c.restore(); } return v; }
