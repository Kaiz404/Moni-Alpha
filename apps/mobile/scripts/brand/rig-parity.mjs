/**
 * Proves the mascot rig at rest draws the locked art: it composes catRig's layers with the camera and
 * pose transforms components/brand/mascot-rig.tsx applies (as SVG, origin math included), rasterizes
 * both beside mascot-art.generated.ts for every mood on light and dark, and counts differing pixels.
 * Run: pnpm --filter moni brand:rig-parity
 */
import sharp from 'sharp';

import { MASCOT_ART } from '../../components/brand/mascot-art.generated.ts';
import { BASE, catRig, MOODS } from '../../../../packages/brand/src/cat.ts';

const SIZE = 192;
const FRAME = [24, 19, 192, 192];
const k = SIZE / FRAME[2];

function rigSvg(mood, ground) {
  const rig = catRig(mood, ground);
  const p = rig.parts;
  const [cx, cy, cw] = rig.crop;
  const camera = `translate(${((FRAME[0] - cx) * SIZE) / cw} ${((FRAME[1] - cy) * SIZE) / cw}) scale(${FRAME[2] / cw})`;
  const [ox, oy] = [(BASE[0] - FRAME[0]) * k, (BASE[1] - FRAME[1]) * k];
  const pose = `translate(${ox} ${oy}) translate(0 ${rig.dy * k}) rotate(${rig.rot}) scale(${rig.sx} ${rig.sy}) translate(${-ox} ${-oy})`;
  const layers = [p.ears[0], p.ears[1], p.body + p.slot, p.innerEars[0], p.innerEars[1], p.eyes, p.coin, ...p.paws]
    .map((part) => `<svg width="${SIZE}" height="${SIZE}" viewBox="${FRAME.join(' ')}">${part}</svg>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><g transform="${camera}"><g transform="${pose}">${layers}</g></g></svg>`;
}

const raster = (svg) => sharp(Buffer.from(svg)).resize(SIZE, SIZE).ensureAlpha().raw().toBuffer();

let worst = 0;
for (const [variant, ground] of [
  ['light', 'none'],
  ['dark', 'dark'],
]) {
  for (const mood of MOODS) {
    const art = await raster(MASCOT_ART[variant][mood].replace('<svg ', `<svg width="${SIZE}" height="${SIZE}" `));
    const rig = await raster(rigSvg(mood, ground));
    let off = 0;
    for (let i = 0; i < art.length; i += 4) {
      if ([0, 1, 2, 3].some((c) => Math.abs(art[i + c] - rig[i + c]) > 64)) off++;
    }
    worst = Math.max(worst, off);
    if (off) console.log(`${variant} ${mood}: ${off} px differ`);
  }
}
console.log(worst ? `rig-parity CHANGED (worst ${worst} px)` : `rig-parity same (${MOODS.length * 2} poses)`);
process.exit(worst ? 1 : 0);
