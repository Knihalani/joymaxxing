// All sound is synthesised here. No files. Silent until the visitor asks for it.
const SCALE = [0, 2, 4, 7, 9], ROOT = 220;
export const hz = (n) => ROOT * Math.pow(2, (SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
class Sound {
  constructor() { this.on = false; this.voices = []; this.dawn = 0; }
  start() {
    if (!this.c) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C();
      this.out = c.createGain(); this.out.gain.value = 0; const lim = c.createDynamicsCompressor(); this.out.connect(lim).connect(c.destination);
      const len = c.sampleRate * 2.8, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
      this.verb = c.createConvolver(); this.verb.buffer = ir; const wet = c.createGain(); wet.gain.value = .42; this.verb.connect(wet).connect(this.out);
      this.dry = c.createGain(); this.dry.connect(this.out); this.dry.connect(this.verb);
      const n = this.noiseBuf = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // wind
      const w = c.createBufferSource(); w.buffer = n; w.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320; const wg = c.createGain(); wg.gain.value = .035; const lfo = c.createOscillator(); lfo.frequency.value = .07; const lg = c.createGain(); lg.gain.value = 170; lfo.connect(lg).connect(f.frequency); lfo.start(); w.connect(f).connect(wg).connect(this.out); w.start();
      // a slow warm chord underneath
      this.pad = c.createGain(); this.pad.gain.value = .016; const pf = c.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 620; this.pad.connect(pf).connect(this.dry);
      for (const [r, dt] of [[.5, 0], [.75, 3], [1, -4], [1.25, 2]]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = ROOT * r; o.detune.value = dt; const g = c.createGain(); g.gain.value = .5; const l = c.createOscillator(); l.frequency.value = .04 + r * .03; const la = c.createGain(); la.gain.value = .35; l.connect(la).connect(g.gain); l.start(); o.connect(g).connect(this.pad); o.start(); }
    }
    this.c.resume(); this.on = true; this.out.gain.setTargetAtTime(.9, this.c.currentTime, .8); clearInterval(this.iv); this.beat = 0; this.iv = setInterval(() => this.tick(), 420);
  }
  stop() { this.on = false; if (this.c) { this.out.gain.setTargetAtTime(0, this.c.currentTime, .15); clearInterval(this.iv); } }
  hush(h) { if (this.on) document.hidden || h ? this.c.suspend() : this.c.resume(); }
  // The garden's own music: every plant in bloom adds its note.
  tick() { if (!this.on || document.hidden) return; this.beat++; const v = this.voices;
    if (!this.quiet && v.length) { const p = [1, 0, .5, 0, .8, 0, .5, .3][this.beat % 8] * (.35 + .035 * v.length); if (Math.random() < p) { const n = v[(this.beat * 7 + (Math.random() * 3 | 0)) % v.length]; this.note(n, .05, 2.4); if (v.length > 6 && Math.random() < .3) this.note(n + 2, .03, 2.4, .21); } }
    if (this.dawn < .6 && Math.random() < .16 * (1 - this.dawn)) this.cricket(); if (this.dawn > .6 && Math.random() < .14) this.bird(); }
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  note(n, vol = .1, dur = 1.6, delay = 0) { if (!this.on) return; const c = this.c, t = c.currentTime + delay, f = hz(n); for (const [m, a, d] of [[1, 1, 1], [2.0, .28, .55], [4.01, .10, .22]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * m; this.env(g, t, .006, vol * a, dur * d); o.connect(g).connect(this.dry); o.start(t); o.stop(t + dur * d + .1); } }
  chord(ns, vol = .08, gap = .09) { ns.forEach((n, i) => this.note(n, vol, 2.4, i * gap)); }
  noise(freq = 900, vol = .1, dur = .25, q = 1, type = 'bandpass') { if (!this.on) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q; this.env(g, t, .008, vol, dur); s.connect(f).connect(g).connect(this.dry); s.start(t, Math.random() * 3); s.stop(t + dur + .1); }
  thud(f = 90, vol = .3) { if (!this.on) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f * 1.8, t); o.frequency.exponentialRampToValueAtTime(f, t + .08); this.env(g, t, .004, vol, .22); o.connect(g).connect(this.dry); o.start(t); o.stop(t + .4); }
  // sing a contour: pts are 0..1 pitches
  sing(pts, dur = 1.6, vol = .12, lo = 260, hi = 1100, type = 'sine') { if (!this.on || pts.length < 2) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), vb = c.createOscillator(), vg = c.createGain(); o.type = type; const F = pts.map((p) => lo * Math.pow(hi / lo, p)); o.frequency.setValueCurveAtTime(new Float32Array(F), t, dur); vb.frequency.value = 5.5; vg.gain.value = 7; vb.connect(vg).connect(o.frequency); vb.start(t); vb.stop(t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .1); g.gain.setValueAtTime(vol, t + dur * .75); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g).connect(this.dry); o.start(t); o.stop(t + dur + .05); }
  cricket() { const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.frequency.value = 4100 + Math.random() * 700; p.pan.value = Math.random() * 1.8 - .9; g.gain.value = 0; for (let i = 0; i < 4; i++) { g.gain.setValueAtTime(0, t + i * .06); g.gain.linearRampToValueAtTime(.006, t + i * .06 + .012); g.gain.linearRampToValueAtTime(0, t + i * .06 + .045); } o.connect(g).connect(p).connect(this.out); o.start(t); o.stop(t + .4); }
  bird() { const a = Math.random(), p = []; for (let i = 0; i < 12; i++) p.push(.5 + .4 * Math.sin(i * (1 + a * 2) + a * 9)); this.sing(p, .18 + a * .25, .018, 2200, 4200); }
}
export const sound = new Sound();
