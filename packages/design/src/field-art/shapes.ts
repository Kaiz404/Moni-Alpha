/** A seeded generator (mulberry32), so a texture draws the same every time. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const f1 = (n: number) => n.toFixed(1);

/** A full circle as two arcs, so many of them join into one path. */
export function circlePath(cx: number, cy: number, r: number) {
  return `M${f1(cx - r)},${f1(cy)} a${f1(r)},${f1(r)} 0 1,0 ${f1(2 * r)},0 a${f1(r)},${f1(r)} 0 1,0 ${f1(-2 * r)},0 `;
}

export function sinePath(y0: number, amp: number, period: number, phase: number, x0: number, x1: number, step = 4) {
  let d = '';
  for (let x = x0; x <= x1; x += step) {
    d += `${d ? 'L' : 'M'}${x},${f1(y0 + amp * Math.sin((2 * Math.PI * x) / period + phase))} `;
  }
  return d;
}

/** One leaf blade and its veins, pointing up from its base at 0,0. */
export function leafPaths(length: number, half: number) {
  const L = length;
  const w = half;
  const blade = `M0,0 C${f1(w)},${f1(-L * 0.22)} ${f1(w * 0.95)},${f1(-L * 0.72)} 0,${f1(-L)} C${f1(-w * 0.95)},${f1(-L * 0.72)} ${f1(-w)},${f1(-L * 0.22)} 0,0 Z`;
  let veins = '';
  for (let j = 1; j < 9; j++) {
    const yy = -L * (0.12 + j * 0.095);
    const side = w * 0.95 * Math.sin(Math.PI * (0.12 + j * 0.095)) ** 0.8;
    veins += `M0,${f1(yy)} L${f1(side)},${f1(yy - L * 0.07)} M0,${f1(yy)} L${f1(-side)},${f1(yy - L * 0.07)} `;
  }
  return { blade, veins: `${veins}M0,0 L0,${f1(-L * 0.96)}` };
}
