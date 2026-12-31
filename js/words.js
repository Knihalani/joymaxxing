// how each place sets its own lines. The lettering itself is in css/words.css
const span = (t, c, i) => { const e = document.createElement('span'); e.className = c; e.textContent = t; e.style.setProperty('--i', i); return e; };
const flow = (p, s) => { p.textContent = ''; s.split(' ').forEach((t, i) => p.append(i ? ' ' : '', span(t, 'w', i))); };
const rows = (s, cap) => { const o = ['']; for (const t of s.split(' ')) { const l = o[o.length - 1]; if (l && l.length + t.length + 1 > cap(o.length - 1)) o.push(t); else o[o.length - 1] = l ? l + ' ' + t : t; } return o; };
let fig = 0;
const SET = {
  // an eye chart: every row smaller than the one above
  'first-light': (p, s) => { const small = innerWidth < 640, r = rows(s, (i) => (small ? 13 : 20) * 1.28 ** i); p.textContent = ''; r.forEach((t, i) => { const e = span(t, 'row', i); e.style.fontSize = (1 / 1.28 ** i).toFixed(3) + 'em'; p.append(...(i ? [' ', e] : [e])); }); },
  // a page of sequence, with the count of letters down the side
  'one-letter': (p, s) => { let n = 1; p.textContent = ''; rows(s, () => innerWidth < 640 ? 24 : 32).forEach((t, i) => { const e = span(t, 'row', i); e.dataset.n = n; n += t.length + 1; p.append(...(i ? [' ', e] : [e])); }); },
  // a figure in a paper
  'changing-stars': (p, s) => { flow(p, s); const b = document.createElement('b'); b.textContent = `Figure ${++fig}. `; p.prepend(b); },
};
export const words = { place(id) { document.body.dataset.w = id; fig = 0; }, set(p, s) { (SET[document.body.dataset.w] || flow)(p, s); } };
