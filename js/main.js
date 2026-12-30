// The conductor: walking, waking flowers, telling stories, bringing the morning.
import { World } from './world.js';
import { Stage } from './toys/stage.js';
import { sound } from './audio.js';

const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, still ? Math.min(ms, 60) : ms)), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const KEY = 'joymaxxing', memory = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })(); memory.awake ||= [];
const setHash = (u) => { try { history.replaceState(null, '', u); } catch {} };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch {} };

// The HTML is the source of truth. Each <article> is a plant.
const entries = [...document.querySelectorAll('article[data-plant]')].map((el) => ({ el, id: el.id, title: el.querySelector('h4').textContent, ...el.dataset })).sort((a, b) => a.order - b.order);
const N = entries.length, words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen'];
memory.awake = memory.awake.filter((id) => entries.some((e) => e.id === id));
const isAwake = (e) => memory.awake.includes(e.id);

let world = null, mode = 'intro', cur = -1, run = 0, paused = false, told = false, started = false;
const fast = /[?&]q=1/.test(location.search);
try { world = new World($('garden'), entries, { still, quality: fast, onlost: () => { world = null; showList(); } }); } catch (e) { console.info('Garden unavailable, showing the list instead.', e.message); }

/* ---------- labels, progress, catalogue ---------- */
const labels = entries.map((e, i) => { const b = document.createElement('button'); b.style.setProperty('--c', e.color); e.el.style.setProperty('--c', e.color); const t = document.createElement('b'), s = document.createElement('span'); t.textContent = e.name; s.textContent = e.title; b.append(t, s); b.onclick = () => open(i); b.onfocus = () => { if (mode === 'walk' && b.matches(':focus-visible')) world.sT = world.stopFor(i); }; $('labels').append(b);
  const p = document.createElement('button'); p.textContent = 'Play with this one'; p.onclick = () => { hideList(); open(i); }; e.el.append(p); const d = document.createElement('i'); d.style.setProperty('--c', e.color); $('petals').append(d); return b; });
const patch = document.createElement('button'); { const t = document.createElement('b'), s = document.createElement('span'); patch.append(t, s); patch.onclick = () => morning(true); $('labels').append(patch); }
const dress = () => { const n = memory.awake.length; entries.forEach((e, i) => { const a = isAwake(e); labels[i].classList.toggle('awake', a); e.el.classList.toggle('awake', a); $('petals').children[i].classList.toggle('on', a); }); $('count').textContent = `${n} of ${N} awake`; patch.children[0].textContent = memory.seed ? 'Yours' : 'An empty patch'; patch.children[1].textContent = memory.seed || 'Plant something hopeful';
  sound.voices = entries.flatMap((e, i) => isAwake(e) ? [[0, 2, 4, 5, 7, 9, 1, 6, 3, 8, 10, -1, 12, -2, 11][i % 15]] : []); if (world) { world.dawnT = n >= N ? 1 : n / N * .62; sound.dawn = world.dawnT; } };
let hintT; const hint = (t, ms = 7000) => { clearTimeout(hintT); const h = $('hint'); h.textContent = t; h.classList.remove('off'); if (ms) hintT = setTimeout(() => h.classList.add('off'), ms); };

let listFrom; function showList() { listFrom = document.activeElement; $('catalogue').classList.add('on'); $('catalogue').inert = false; $('close-list').hidden = !world; if (world) $('close-list').focus({ preventScroll: true }); for (const k of ['hud', 'labels']) $(k).inert = true; }
function hideList() { $('catalogue').classList.remove('on'); $('catalogue').inert = true; for (const k of ['hud', 'labels']) $(k).inert = false; listFrom?.focus?.({ preventScroll: true }); }
$('open-list').onclick = showList; $('close-list').onclick = hideList; $('catalogue').inert = true;
$('reset').onclick = () => { memory.awake = []; delete memory.wish; delete memory.seed; save(); location.hash = ''; location.reload(); };

/* ---------- arriving ---------- */
function setSound(on) { on ? sound.start() : sound.stop(); $('sound').textContent = on ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', on); }
$('sound').onclick = () => setSound(!sound.on);
function enter(withSound) { if (started) return; started = true; if (withSound) { setSound(true); sound.chord([0, 4, 7], .05, .3); } $('intro').classList.add('gone'); $('intro').inert = true; $('hud').hidden = false; mode = 'walk'; if (world) { world.liftT = 0; world.exposureT = 1; if (world.exposure < .6) world.exposure = .6; } setTimeout(() => $('intro').hidden = true, 1000);
  const i = entries.findIndex((e) => '#' + e.id === location.hash); if (i >= 0) return open(i);
  hint(memory.awake.length ? 'Welcome back. Your flowers kept growing.' : matchMedia('(pointer:coarse)').matches ? 'Drag up to walk. Touch a glowing bud to wake it.' : 'Scroll to walk. Click a glowing bud to wake it.', 12000); }
$('enter-sound').onclick = () => enter(true); $('enter-quiet').onclick = () => enter(false);
$('home').onclick = () => { if (world) { world.sT = 0; world.yawT = 0; } };
$('hope').onclick = () => { const a = entries.map((e, i) => i).filter((i) => !isAwake(entries[i]) && i !== cur), pool = a.length ? a : entries.map((e, i) => i); open(pool[Math.random() * pool.length | 0]); };

/* ---------- a visit: glide in, play, read, bloom ---------- */
const field = $('field');
const stage = new Stage($('stage'), {
  say(t) { const p = $('prompt'); p.textContent = t; p.classList.remove('swap'); void p.offsetWidth; p.classList.add('swap'); },
  done(delay) { const me = run; wait(delay * 1000).then(() => me === run && mode === 'toy' && tell()); },
  field({ label, button, max }, go) { field.hidden = false; field.children[0].textContent = label; const i = field.children[1], b = field.children[2]; i.value = ''; i.maxLength = max; i.placeholder = label; b.textContent = button; field.onsubmit = (e) => { e.preventDefault(); field.hidden = true; go(i.value.trim()); $('stage').focus({ preventScroll: true }); }; if (matchMedia('(pointer:fine)').matches) setTimeout(() => i.focus({ preventScroll: true }), 700); return { remove() { field.hidden = true; } }; },
  wish(w) { memory.wish = w; save(); },
}); stage.still = still;

async function open(i) {
  if (!started) { started = true; $('intro').hidden = true; $('hud').hidden = false; }
  if (mode === 'glide' || mode === 'toy') return; const me = ++run, e = entries[i]; cur = i; mode = 'glide'; told = false; $('hud').classList.add('off'); $('labels').classList.add('off'); setHash('#' + e.id);
  const load = import(`./toys/${e.toy}.js`); let far = 0;
  if (world) { far = Math.abs(world.s - world.stopFor(i)); if (far > 30) world.s = world.stopFor(i) + Math.sign(world.s - world.stopFor(i)) * 30; world.sT = world.stopFor(i); world.yawT = 0; world.liftT = 0; world.focusI = i; world.focusT = 1; world.exposureT = 1; sound.note(4, .05, 2.5); }
  const [mod] = await Promise.all([load.catch(() => null), wait(world ? 1700 : 0)]); if (me !== run) return;
  mode = 'toy'; const T = $('theatre'); T.hidden = false; T.classList.remove('told'); $('story').hidden = true; void T.offsetWidth; T.classList.add('on'); sound.quiet = true;
  if (mod) { stage.open(mod.default); $('stage').focus({ preventScroll: true }); } else tell();
  await wait(800); if (me === run && mode === 'toy') paused = true;
}
function tell() {
  if (told) return; told = true; const e = entries[cur], body = $('story-body'); body.replaceChildren(...[...e.el.children].filter((c) => c.tagName !== 'BUTTON').map((c) => c.cloneNode(true))); body.querySelectorAll('a').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
  field.hidden = true; $('story').style.setProperty('--c', e.color); $('story').hidden = false; $('story').scrollTop = 0; $('theatre').classList.add('told'); stage.panelT = 1; $('bloom').textContent = isAwake(e) ? 'Back to the garden' : 'Let it bloom'; $('story').focus({ preventScroll: true });
}
async function leave() {
  if (mode !== 'toy') return; const me = ++run, i = cur, e = entries[i], fresh = told && !isAwake(e); mode = 'return'; paused = false; sound.quiet = false; $('theatre').classList.remove('on'); setHash(location.pathname + location.search);
  if (!world) { stage.close(); $('theatre').hidden = true; mode = 'walk'; if (fresh) { memory.awake.push(e.id); save(); dress(); } return showList(); }
  await wait(650); if (me !== run) return; $('theatre').hidden = true; stage.close();
  if (fresh) { memory.awake.push(e.id); save(); const p = world.plants[i], n = memory.awake.length; p.bloomT = 1; setTimeout(() => world?.burst(p), still ? 0 : 500); sound.chord([0, 2, 4, 7, 9].map((k) => k + n % 5), .08, .14); await wait(350); dress(); gifts(true); $('hud').classList.remove('off');
    hint(n === N ? 'That’s all of them. Look at the sky.' : n === 1 ? 'Awake. It will stay that way when you come back.' : [`${words[n] || n} awake. The sky is a little lighter.`, `${words[n] || n} awake. Can you see further now?`, `${words[n] || n} awake. ${words[N - n] || N - n} to go.`][n % 3]); await wait(n === N ? 4200 : 3600); }
  if (me !== run) return; world.focusT = 0; mode = 'walk'; $('hud').classList.remove('off'); $('labels').classList.remove('off'); labels[i].focus({ preventScroll: true, focusVisible: false });
  if (fresh && memory.awake.length === N) { world.sT = world.length; await wait(7000); if (mode === 'walk') morning(); }
}
$('skip').onclick = () => { tell(); const me = run; let n = 0; const iv = setInterval(() => { if (me !== run || stage.isDone || n++ > 40) return clearInterval(iv); stage.toy?.assist?.(); }, 140); }; $('leave').onclick = leave; $('bloom').onclick = leave;
$('again').onclick = () => { const i = cur; told = false; const T = $('theatre'); T.classList.remove('told'); $('story').hidden = true; import(`./toys/${entries[i].toy}.js`).then((m) => { stage.close(); stage.open(m.default); $('stage').focus({ preventScroll: true }); }); };

// Some things you wake come along with you.
async function gifts(now) {
  if (!world) return; const has = (id) => memory.awake.includes(id); world.guests.planet = has('small-world'); world.guests.plane = has('in-time');
  if (has('lanterns') && !world.lanterns.length) { world.lanternField(); if (memory.wish) { const z = -150; world.lanterns.push({ mine: true, p: [-15, now ? 3 : 15, z], rise: now ? 13 : 0, born: world.t, s: 2.7, v: .09, o: 1, c: [1.1, .52, .18] }); } }
  if (has('rosie') && !world.dogTex) { const { dogSheet } = await import('./toys/dog.js'); world?.setDog(dogSheet()); }
}

/* ---------- morning ---------- */
function morning(early) { const all = memory.awake.length === N; $('morning-title').textContent = all ? 'Good morning.' : 'One patch of soil left'; $('morning-text').textContent = all ? 'All fifteen are awake, so the sun came up. There’s one patch of soil left, by the water. What gives you hope?' : 'What gives you hope? Plant it here, by the water.'; $('seed').value = memory.seed || ''; $('morning').hidden = false; $('labels').classList.add('off'); $('hud').classList.add('off'); mode = 'morning'; $('morning-title').focus({ preventScroll: true }); if (world) world.sT = world.length; if (all && !early) sound.chord([0, 2, 4, 5, 7, 9, 12, 14], .08, .22); }
const closeMorning = () => { $('morning').hidden = true; $('labels').classList.remove('off'); $('hud').classList.remove('off'); mode = 'walk'; };
$('stay').onclick = closeMorning;
$('plant-form').onsubmit = async (e) => { e.preventDefault(); const v = $('seed').value.trim(); if (!v) return $('seed').focus(); memory.seed = v; save(); closeMorning(); dress(); if (!world) return; const p = world.addVisitor(false); p.bloom = 0; world.focusI = world.plants.indexOf(p); world.focusT = 1; mode = 'return'; await wait(1500); p.bloomT = 1; world.burst(p); sound.chord([0, 2, 4, 7, 9, 12], .09, .15); hint(`“${v}” is growing by the water.`, 9000); await wait(4200); world.focusT = 0; mode = 'walk'; };

/* ---------- walking ---------- */
const G = $('garden'); let drag = null, vel = 0, over = -1;
const step = (d) => { if (world && mode === 'walk') { world.sT = clamp(world.sT + d, 0, world.length); if (Math.abs(d) > .2) world.yawT *= .9; } };
addEventListener('wheel', (e) => { if (mode !== 'walk' || $('catalogue').classList.contains('on')) return; step(clamp(e.deltaY * (e.deltaMode ? 18 : 1), -160, 160) * .022); }, { passive: true });
const pick = (x, y) => { if (!world) return -1; let b = -1, d = 1e9; world.plants.forEach((p, i) => { const q = world.project(world.headOf(p)); if (!q || q[2] > 34) return; const r = Math.max(34, 640 / q[2]), e = Math.hypot(q[0] - x, (q[1] - y) * .8); if (e < r && q[2] < d) { d = q[2]; b = i; } }); return b; };
const activate = (i) => i < N ? open(i) : morning(true);
G.addEventListener('pointerdown', (e) => { if (mode !== 'walk') return; drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, yaw: world.yawT, t: e.pointerType }; vel = 0; G.setPointerCapture(e.pointerId); G.classList.add('drag'); });
addEventListener('pointermove', (e) => { if (!world) return; world.pointer = [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2]; if (drag) { const dy = e.clientY - drag.y; step(-dy * .035); vel = vel * .6 - dy * .035 * .4; world.yawT = clamp(drag.yaw - (e.clientX - drag.sx) * .0032, -1.25, 1.25); drag.x = e.clientX; drag.y = e.clientY; } });
const drop = (e) => { if (!drag) return; const m = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy); drag = null; G.classList.remove('drag'); if (e.type === 'pointerup' && m < 9 && mode === 'walk') { const i = pick(e.clientX, e.clientY); if (i >= 0) activate(i); } };
G.addEventListener('pointerup', drop); G.addEventListener('pointercancel', drop);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if ($('catalogue').classList.contains('on') && world) hideList(); else if (mode === 'toy') leave(); else if (mode === 'morning') closeMorning(); return; }
  if (mode !== 'walk' || !world || $('catalogue').classList.contains('on') || /INPUT/.test(e.target.tagName)) return; const near = Math.round((world.sT - world.stopFor(0)) / 8.2);
  if (e.key === 'ArrowRight') { step(world.stopFor(Math.min(near + 1, N)) - world.sT); world.yawT = 0; } else if (e.key === 'ArrowLeft') { step(world.stopFor(Math.max(near - 1, 0)) - world.sT); world.yawT = 0; } else if (e.key === 'ArrowUp') step(2.2); else if (e.key === 'ArrowDown') step(-2.2); else return; e.preventDefault(); });
addEventListener('resize', () => { world?.resize(); }); document.addEventListener('visibilitychange', () => sound.hush(document.hidden));
addEventListener('hashchange', () => { const i = entries.findIndex((e) => '#' + e.id === location.hash); if (i >= 0 && i !== cur && mode === 'walk') open(i); });

function place() {
  const show = mode === 'walk' && started; const spots = [...world.plants.slice(0, N).map((p, i) => [labels[i], p, world.headOf(p)]), [patch, null, world.visitor ? world.headOf(world.visitor) : world.patchAt]];
  let best = null, bd = 1e9; const info = spots.map(([el, p, h]) => { const q = show && world.project([h[0], h[1] - (p ? .95 : world.visitor ? .8 : 0), h[2]]); const ok = q && q[2] > 2.4 && q[2] < 21 && q[0] > 20 && q[0] < innerWidth - 20; if (ok) { const d = q[2] + Math.abs(q[0] / innerWidth - .5) * 6; if (d < bd) { bd = d; best = el; } } return [el, q, ok]; });
  const small = innerWidth < 760; for (const [el, q, ok] of info) { const on = ok && (!small || el === best); if (on) { const a = clamp((21 - q[2]) / 6, 0, 1), w = el.w ||= el.offsetWidth, x = clamp(q[0], w / 2 + 10, innerWidth - w / 2 - 10), y = clamp(q[1], 70, innerHeight - 170); el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translateX(-50%)`; el.style.opacity = a.toFixed(2); } if (el.on !== on) { el.on = on; el.classList.toggle('on', on); if (!on) el.style.opacity = 0; } }
}

/* ---------- go ---------- */
dress(); addEventListener('load', () => labels.forEach((l) => l.w = 0)); document.fonts?.ready.then(() => labels.concat(patch).forEach((l) => l.w = 0));
if (world) {
  const { height, pathX } = await import('./terrain.js'); world.patchAt = [pathX(-137) + 1.7, height(pathX(-137) + 1.7, -137) + .7, -137];
  entries.forEach((e, i) => { if (isAwake(e)) world.plants[i].bloom = world.plants[i].bloomT = 1; }); if (memory.seed) world.addVisitor(true); world.dawn = world.dawnT; world.exposureT = 1; gifts();
  let last = performance.now(), hov = 0;
  const frame = (now) => { requestAnimationFrame(frame); if (!world) return; const raw = now - last; last = now; if (paused || document.hidden) return; const dt = Math.min(raw / 1000, .05); if (Math.abs(vel) > .002 && !drag) { step(vel); vel *= .93; }
    const growing = world.growSome(still ? 40 : 6); world.update(dt); world.render(); place(); if (!growing && raw < 200) world.tune(raw); if (!drag && mode === 'walk' && ++hov % 6 === 0) { const i = pick((world.pointer[0] + 1) / 2 * innerWidth, (1 - world.pointer[1]) / 2 * innerHeight); if (i !== over) { over = i; G.classList.toggle('near', i >= 0); } } };
  requestAnimationFrame(frame);
} else { $('intro').hidden = true; G.hidden = true; started = true; mode = 'walk'; showList(); }
if (fast) window.__garden = { pause(v) { paused = v; }, get world() { return world; }, stage, open, leave, tell, memory, get mode() { return mode; } };
