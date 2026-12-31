// Folding and cracking the white cell takes most of a second, so it's done here, out of the way.
import { shell } from './new-cells-matter.js';
export const cut = (n) => { const g = shell(n), o = {}; for (const k in g.attributes) o[k] = g.attributes[k].array; return o; };
if (typeof window === 'undefined') self.onmessage = (e) => { const o = cut(e.data); postMessage(o, Object.values(o).map((a) => a.buffer)); };
export const cutAway = (n) => new Promise((ok) => { let w, t; const here = () => { if (!t) return; clearTimeout(t); t = 0; w?.terminate(); ok(cut(n)); }; t = setTimeout(here, 9000); try { w = new Worker(new URL('./new-cells-work.js', import.meta.url), { type: 'module' }); w.onmessage = (e) => { clearTimeout(t); t = 0; w.terminate(); ok(e.data); }; w.onerror = here; w.postMessage(n); } catch { here(); } });
