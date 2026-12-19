// Leaf fans in the original 96px orchard artwork. The inner branches and the
// five fruit clusters are outside these pockets, even in the summer variant.
const fans = [
  // tip x, y, horizontal reach, vertical reach, flexibility
  [38, 10, 12, 8, 0.85], [53, 8, 12, 10, 1], [64, 14, 9, 7, 0.65],
  [20, 29, 10, 9, 0.85], [14, 43, 5, 9, 0.65], [16, 53, 11, 7, 1],
  [26, 61, 11, 10, 0.7], [37, 64, 8, 9, 0.9], [59, 63, 9, 9, 0.8],
  [71, 63, 11, 8, 1], [81, 55, 6, 9, 0.8], [80, 43, 6, 10, 0.6],
  [75, 31, 8, 10, 1], [71, 23, 6, 6, 0.65],
];

const side = 96;
// Rebound is smaller than the forward gust. These ten poses keep narrow
// openings in the summer foliage clear of one-pixel pinholes.
const poses = [-1.1, -0.9, -0.7, 0, 0.7, 1.15, 1.7, 2.1, 2.55, 3];
const crowns = new WeakMap<CanvasImageSource, { pixels: Uint32Array; flex: Float32Array }>();

function prepareCrown(ctx: CanvasRenderingContext2D, source: CanvasImageSource) {
  ctx.drawImage(source, 0, 0);
  const { data } = ctx.getImageData(0, 0, side, side);
  const flex = new Float32Array(side * side);
  for (const [cx, cy, rx, ry, weight] of fans) {
    for (let y = Math.max(0, cy - ry); y <= cy + ry; y++) {
      for (let x = cx - rx; x <= cx + rx; x++) {
        const i = y * side + x;
        const reach = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2;
        flex[i] = Math.max(flex[i], weight * reach);
      }
    }
  }

  // Follow the painted highlights. Keep dark outlines, veins and snow caps.
  for (let i = 0; i < flex.length; i++) {
    const p = i * 4;
    if (!data[p + 3]) continue;
    const light = (data[p] + data[p + 1] * 2 + data[p + 2]) / 1020;
    const exposure = 1 - (i % side + Math.floor(i / side)) / 135;
    const glint = Math.max(0, light - 0.36) * (exposure * 27 + flex[i] * 9);
    const shade = Math.max(0, 0.5 - light) * (1 - exposure) * 0.24;
    data[p] = data[p] * (1 - shade) + glint;
    data[p + 1] = data[p + 1] * (1 - shade) + glint * 0.82;
    data[p + 2] = data[p + 2] * (1 - shade) + glint * 0.4;
  }
  const crown = { pixels: new Uint32Array(data.buffer), flex };
  crowns.set(source, crown);
  return crown;
}

/** Bake one wind pose into a fresh 96×96 canvas before packing the atlas. */
export function paintCrown(ctx: CanvasRenderingContext2D, source: CanvasImageSource, bend: number): void {
  const { pixels, flex } = crowns.get(source) ?? prepareCrown(ctx, source);
  const frame = ctx.createImageData(side, side);
  const output = new Uint32Array(frame.data.buffer);
  const drift = poses[bend + 3] ?? 0;
  // Pull whole RGBA pixels into the destination. The tips move first and the
  // denser leaves follow only in a gust. No texture filtering or empty seams.
  for (let i = 0; i < pixels.length; i++) {
    output[i] = pixels[i - Math.round(flex[i] * drift)];
  }
  ctx.putImageData(frame, 0, 0);
}
