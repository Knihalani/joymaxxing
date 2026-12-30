// A little theatre. Each toy draws on one shared 2D canvas in local units:
// the origin is the middle of the free space and roughly 600x600 units always fit.
import { sound } from '../audio.js';
import { rng } from '../flora.js';
export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const blend = (a, b, t) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(lerp(v, q[i], clamp(t)))).join()})`; };
const glows = new Map();
function glowSprite(col) { let g = glows.get(col); if (!g) { g = document.createElement('canvas'); g.width = g.height = 128; const c = g.getContext('2d'), r = c.createRadialGradient(64, 64, 0, 64, 64, 64), [R, G, B] = rgb(col); for (const [s, a] of [[0, 1], [.12, .72], [.3, .3], [.6, .07], [1, 0]]) r.addColorStop(s, `rgba(${R},${G},${B},${a})`); c.fillStyle = r; c.fillRect(0, 0, 128, 128); if (glows.size > 60) glows.clear(); glows.set(col, g); } return g; }

export class Stage {
  constructor(canvas, hooks) {
    this.cv = canvas; this.c = canvas.getContext('2d'); this.hooks = hooks; this.sound = sound; this.panel = 0; this.panelT = 0; this.rng = rng;
    const pt = (e) => { const x = (e.clientX - this.ox) / this.u, y = (e.clientY - this.oy) / this.u; this.x = x; this.y = y; return [x, y]; };
    canvas.addEventListener('pointerdown', (e) => { if (!this.toy) return; this.held = true; try { canvas.setPointerCapture(e.pointerId); } catch {} this.toy.down?.(...pt(e)); });
    canvas.addEventListener('pointermove', (e) => { if (!this.toy) return; const a = this.x, b = this.y; const [x, y] = pt(e); this.toy.move?.(x, y, this.held, x - a, y - b); });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { if (!this.toy || !this.held) return; this.held = false; this.toy.up?.(...pt(e)); });
    canvas.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && this.toy) { e.preventDefault(); this.toy.assist?.(); } });
    this.loop = this.loop.bind(this);
  }
  open(make) { this.t = 0; this.isDone = false; this.held = false; this.panel = this.panelT = 0; this.x = this.y = 0; this.layout(); this.toy = make(this); this.last = performance.now(); this.running = true; cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.loop); }
  close() { this.running = false; cancelAnimationFrame(this.raf); this.toy?.end?.(); this.toy = null; }
  layout() {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2); if (this.cv.width !== Math.round(w * d) || this.cv.height !== Math.round(h * d)) { this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); }
    const side = w > 860, k = this.panel, fw = side ? w - 470 * k : w, fh = side ? h : lerp(h, h * .42, k), top = side ? 70 : lerp(64, 8, k), bot = side ? 118 : lerp(150, 6, k);
    this.u = Math.min(fw / 640, (fh - top - bot) / 560); this.ox = fw / 2; this.oy = top + (fh - top - bot) / 2; this.d = d;
    this.L = -this.ox / this.u; this.R = (w - this.ox) / this.u; this.T = -this.oy / this.u; this.B = (h - this.oy) / this.u;
  }
  loop(now) { if (!this.running) return; const dt = Math.min((now - this.last) / 1000, .05); this.last = now; if (!document.hidden) this.step(dt); this.raf = requestAnimationFrame(this.loop); }
  step(dt) { this.t += dt; this.panel = this.still ? this.panelT : lerp(this.panel, this.panelT, 1 - Math.exp(-dt * 5)); if (Math.abs(this.panel - this.panelT) < .002) this.panel = this.panelT; this.layout(); const c = this.c; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.setTransform(this.d * this.u, 0, 0, this.d * this.u, this.ox * this.d, this.oy * this.d); this.toy?.frame(dt, c); }
  say(t) { this.hooks.say(t); }
  done(delay = 1.1) { if (this.isDone) return; this.isDone = true; this.hooks.done(delay); }
  // paint helpers
  fill(stops) { const c = this.c, g = c.createLinearGradient(0, this.T, 0, this.B); stops.forEach(([p, col]) => g.addColorStop(p, col)); c.fillStyle = g; c.fillRect(this.L, this.T, this.R - this.L, this.B - this.T); }
  glow(x, y, r, col, a = 1) { if (a <= 0) return; const c = this.c, o = c.globalAlpha; c.globalAlpha = Math.min(1, a) * o; c.drawImage(glowSprite(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = o; }
  disc(x, y, r, col) { const c = this.c; c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(r, 0), 0, TAU); c.fill(); }
  line(pts, w, col) { const c = this.c; c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); }
  hill(y, amp, f, seed, col, step = 14) { const c = this.c; c.fillStyle = col; c.beginPath(); c.moveTo(this.L, this.B); for (let x = this.L; x <= this.R + step; x += step) c.lineTo(x, y + Math.sin(x * f + seed) * amp + Math.sin(x * f * 2.3 + seed * 2) * amp * .35); c.lineTo(this.R, this.B); c.closePath(); c.fill(); }
  text(t, x, y, size, col, o = {}) { const c = this.c; c.font = `${o.italic ? 'italic ' : ''}${o.bold ? '700 ' : ''}${size}px ${o.sans ? '"Alegreya Sans"' : '"Sorts Mill Goudy"'}, Georgia, serif`; c.textAlign = o.align || 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, x, y); }
  layer(w, h) { const v = document.createElement('canvas'); v.width = Math.ceil(w); v.height = Math.ceil(h); return v; }
}
