// The shape of the land. Must match TERRAIN in shaders.js.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const pathX = (z) => Math.sin(z * .052) * 5.2 + Math.sin(z * .021 + 1.3) * 3.4;
export function height(x, z) {
  const d = Math.abs(x - pathX(z));
  let y = 7.5 * clamp(1 + z / 146, -.4, 1.25) + .45;
  y -= Math.max(-146 - z, 0) * .13;
  const inn = ss(-158, -100, z);
  y += ss(8, 46, d) * 7 * inn;
  const roll = .42 * Math.sin(x * .17 + 1) * Math.cos(z * .13) + .22 * Math.sin(x * .37 + z * .29);
  return y + roll * ss(.6, 5, d) * (.25 + .75 * inn);
}
