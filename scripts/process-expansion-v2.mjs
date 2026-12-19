import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ARTIFACT_DIR = 'C:\\Users\\eum0742\\.gemini\\antigravity\\brain\\2c5107b4-889f-4754-8831-37438b7f0be5';
const OUT_ROOT = 'public/assets/expansion-v2';

function latestArtifact(prefix) {
  const files = readdirSync(ARTIFACT_DIR)
    .filter((name) => name.startsWith(prefix) && /\.(png|jpe?g)$/i.test(name))
    .sort();
  return files.length > 0 ? join(ARTIFACT_DIR, files[files.length - 1]) : null;
}

function getImageDimensions(filePath) {
  try {
    execFileSync('ffmpeg', ['-i', filePath], { stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (err) {
    const m = String(err.stderr ?? '').match(/,\s*(\d{2,5})x(\d{2,5})[\s,]/);
    if (m) return { width: Number(m[1]), height: Number(m[2]) };
  }
  throw new Error(`No dimensions: ${filePath}`);
}

function decodeRgba(filePath, targetW, targetH, flags = 'lanczos', extra = '') {
  const args = ['-v', 'error', '-i', filePath];
  if (targetW && targetH) {
    const scale = `scale=${targetW}:${targetH}:flags=${flags}`;
    args.push('-vf', extra ? `${scale},${extra}` : scale);
  }
  args.push('-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1');
  const buf = execFileSync('ffmpeg', args, { maxBuffer: 64 * 1024 * 1024 });
  if (targetW && targetH) return { width: targetW, height: targetH, data: Buffer.from(buf) };
  const dims = getImageDimensions(filePath);
  return { ...dims, data: Buffer.from(buf) };
}

function encodePng(filePath, width, height, data) {
  mkdirSync(join(filePath, '..'), { recursive: true });
  execFileSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-i', 'pipe:0', filePath],
    { input: data, maxBuffer: 32 * 1024 * 1024 },
  );
}

function renderGridOverlay(pngPath, cols, rows, outPath) {
  if (!existsSync(pngPath)) return;
  const tileSize = 32;
  const w = cols * tileSize;
  const h = rows * tileSize;
  // Draw crisp red/yellow grid + coordinate numbers with ffmpeg drawgrid + node overlay
  const { data } = decodeRgba(pngPath, w, h, 'neighbor');
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      if (x % tileSize === 0 || y % tileSize === 0) {
        const o = (y * w + x) * 4;
        const major = (x % (tileSize * 5) === 0 || y % (tileSize * 5) === 0);
        data[o] = major ? 255 : 220;
        data[o + 1] = major ? 60 : 220;
        data[o + 2] = major ? 60 : 80;
        data[o + 3] = 255;
      }
    }
  }
  encodePng(outPath, w, h, data);
}

function isMagentaBg(r, g, b) {
  return r > 155 && b > 145 && g < 115 && (r - g) > 65 && (b - g) > 55;
}
function isMagentaFringe(r, g, b) {
  return r > 115 && b > 105 && g < 115 && (r - g) > 35 && (b - g) > 25;
}

function floodRemoveMagenta(data, w, h) {
  const visited = new Uint8Array(w * h);
  const bg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const push = (x, y) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const o = idx * 4;
    if (!isMagentaBg(data[o], data[o + 1], data[o + 2])) return;
    visited[idx] = 1;
    bg[idx] = 1;
    queue[tail++] = idx;
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx / w) | 0;
    if (x > 0) push(x - 1, y);
    if (x + 1 < w) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y + 1 < h) push(x, y + 1);
  }
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (isMagentaBg(data[o], data[o + 1], data[o + 2])) bg[i] = 1;
  }
  for (let i = 0; i < w * h; i++) {
    if (!bg[i]) continue;
    const o = i * 4;
    data[o] = 0; data[o + 1] = 0; data[o + 2] = 0; data[o + 3] = 0;
  }
  for (let pass = 0; pass < 2; pass++) {
    const toClear = [];
    const toDarken = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const o = idx * 4;
        if (data[o + 3] === 0) continue;
        let touchesBg = false;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || data[(ny * w + nx) * 4 + 3] === 0) {
            touchesBg = true;
            break;
          }
        }
        if (!touchesBg) continue;
        const r = data[o], g = data[o + 1], b = data[o + 2];
        if (isMagentaFringe(r, g, b)) toClear.push(idx);
        else if (r > g + 22 && b > g + 18) toDarken.push(idx);
      }
    }
    for (const idx of toClear) {
      const o = idx * 4;
      data[o] = 0; data[o + 1] = 0; data[o + 2] = 0; data[o + 3] = 0;
    }
    for (const idx of toDarken) {
      const o = idx * 4;
      data[o] = 44; data[o + 1] = 30; data[o + 2] = 20;
    }
  }
}

function downsampleCrispAlpha(src, sw, sh, dstW, dstH) {
  const dst = Buffer.alloc(dstW * dstH * 4);
  for (let dy = 0; dy < dstH; dy++) {
    const sy0 = Math.floor((dy * sh) / dstH);
    const sy1 = Math.max(sy0 + 1, Math.floor(((dy + 1) * sh) / dstH));
    for (let dx = 0; dx < dstW; dx++) {
      const sx0 = Math.floor((dx * sw) / dstW);
      const sx1 = Math.max(sx0 + 1, Math.floor(((dx + 1) * sw) / dstW));
      let rSum = 0, gSum = 0, bSum = 0, opaqueCount = 0, totalCount = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          totalCount++;
          const o = (sy * sw + sx) * 4;
          if (src[o + 3] > 128) {
            opaqueCount++;
            rSum += src[o]; gSum += src[o + 1]; bSum += src[o + 2];
          }
        }
      }
      const out = (dy * dstW + dx) * 4;
      if (opaqueCount * 2 >= totalCount && opaqueCount > 0) {
        dst[out] = Math.round(rSum / opaqueCount);
        dst[out + 1] = Math.round(gSum / opaqueCount);
        dst[out + 2] = Math.round(bSum / opaqueCount);
        dst[out + 3] = 255;
      }
    }
  }
  return dst;
}

function processNpcSheet(sheetPath, names) {
  if (!sheetPath) return;
  const { width, height, data } = decodeRgba(sheetPath);
  floodRemoveMagenta(data, width, height);
  const colW = Math.floor(width / names.length);
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    const xStart = i * colW;
    const xEnd = i === names.length - 1 ? width : (i + 1) * colW;
    let minX = xEnd, maxX = xStart, minY = height, maxY = 0;
    for (let y = 0; y < height; y++) {
      for (let x = xStart; x < xEnd; x++) {
        if (data[(y * width + x) * 4 + 3] > 128) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const bw = Math.max(1, maxX - minX + 1);
    const bh = Math.max(1, maxY - minY + 1);
    const crop = Buffer.alloc(bw * bh * 4);
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const s = ((minY + y) * width + (minX + x)) * 4;
        const d = (y * bw + x) * 4;
        crop[d] = data[s]; crop[d + 1] = data[s + 1]; crop[d + 2] = data[s + 2]; crop[d + 3] = data[s + 3];
      }
    }
    const targetH = 54;
    const targetW = Math.min(44, Math.max(24, Math.round((bw / bh) * targetH)));
    const scaled = downsampleCrispAlpha(crop, bw, bh, targetW, targetH);
    const makeFrame = (bobY, shiftX) => {
      const canvas = Buffer.alloc(48 * 64 * 4);
      const ox = Math.floor((48 - targetW) / 2) + shiftX;
      const oy = 62 - targetH + bobY;
      for (let y = 0; y < targetH; y++) {
        const ty = oy + y;
        if (ty < 0 || ty >= 64) continue;
        for (let x = 0; x < targetW; x++) {
          const tx = ox + x;
          if (tx < 0 || tx >= 48) continue;
          const s = (y * targetW + x) * 4;
          if (scaled[s + 3] === 0) continue;
          const d = (ty * 48 + tx) * 4;
          canvas[d] = scaled[s]; canvas[d + 1] = scaled[s + 1]; canvas[d + 2] = scaled[s + 2]; canvas[d + 3] = 255;
        }
      }
      return canvas;
    };
    const dir = join(OUT_ROOT, 'npcs', name);
    encodePng(join(dir, 'idle.png'), 48, 64, makeFrame(0, 0));
    encodePng(join(dir, 'walk-0.png'), 48, 64, makeFrame(-1, -1));
    encodePng(join(dir, 'walk-1.png'), 48, 64, makeFrame(-1, 1));

    const pCropH = Math.round(bh * 0.68);
    const pHead = Buffer.alloc(bw * pCropH * 4);
    for (let y = 0; y < pCropH; y++) {
      for (let x = 0; x < bw; x++) {
        const s = (y * bw + x) * 4;
        const d = (y * bw + x) * 4;
        pHead[d] = crop[s]; pHead[d + 1] = crop[s + 1]; pHead[d + 2] = crop[s + 2]; pHead[d + 3] = crop[s + 3];
      }
    }
    const pTargetH = 58;
    const pTargetW = Math.min(60, Math.round((bw / pCropH) * pTargetH));
    const pScaled = downsampleCrispAlpha(pHead, bw, pCropH, pTargetW, pTargetH);
    const portrait = Buffer.alloc(64 * 64 * 4);
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const d = (y * 64 + x) * 4;
        const t = y / 63;
        portrait[d] = Math.round(244 - t * 24);
        portrait[d + 1] = Math.round(230 - t * 26);
        portrait[d + 2] = Math.round(196 - t * 28);
        portrait[d + 3] = 255;
      }
    }
    const pox = Math.floor((64 - pTargetW) / 2);
    const poy = 64 - pTargetH;
    for (let y = 0; y < pTargetH; y++) {
      for (let x = 0; x < pTargetW; x++) {
        const s = (y * pTargetW + x) * 4;
        if (pScaled[s + 3] === 0) continue;
        const tx = pox + x, ty = poy + y;
        if (tx < 0 || tx >= 64 || ty < 0 || ty >= 64) continue;
        const d = (ty * 64 + tx) * 4;
        portrait[d] = pScaled[s]; portrait[d + 1] = pScaled[s + 1]; portrait[d + 2] = pScaled[s + 2]; portrait[d + 3] = 255;
      }
    }
    encodePng(join(dir, 'portrait.png'), 64, 64, portrait);
    console.log(`NPC processed: ${name}`);
  }
}

function buildSeasonalMaps(slug, rawPath) {
  if (!rawPath) return;
  const { width, height, data: spring } = decodeRgba(rawPath, 1024, 704, 'lanczos', 'unsharp=3:3:0.55:3:3:0.0');
  const mapDir = join(OUT_ROOT, 'maps');
  const springPath = join(mapDir, `${slug}-spring.png`);
  encodePng(springPath, width, height, spring);
  renderGridOverlay(springPath, 32, 22, `scripts/_grid-${slug}.png`);

  const summer = Buffer.from(spring);
  for (let i = 0; i < summer.length; i += 4) {
    const r = summer[i], g = summer[i + 1], b = summer[i + 2];
    const isFoliage = g > r + 8 && g > b + 15;
    if (isFoliage) {
      summer[i] = Math.max(0, Math.min(255, Math.round(r * 0.92)));
      summer[i + 1] = Math.max(0, Math.min(255, Math.round(g * 1.05)));
      summer[i + 2] = Math.max(0, Math.min(255, Math.round(b * 0.88)));
    } else {
      summer[i] = Math.min(255, Math.round(r * 1.03));
      summer[i + 1] = Math.min(255, Math.round(g * 1.02));
      summer[i + 2] = Math.max(0, Math.round(b * 0.96));
    }
  }
  encodePng(join(mapDir, `${slug}-summer.png`), width, height, summer);

  const autumn = Buffer.from(spring);
  for (let i = 0; i < autumn.length; i += 4) {
    const r = autumn[i], g = autumn[i + 1], b = autumn[i + 2];
    const isGreen = g > r + 4 && g > b + 16;
    if (isGreen) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      autumn[i] = Math.min(255, Math.round(lum * 1.32 + 18));
      autumn[i + 1] = Math.min(255, Math.round(lum * 0.98 + 4));
      autumn[i + 2] = Math.max(0, Math.round(b * 0.72));
    }
  }
  encodePng(join(mapDir, `${slug}-autumn.png`), width, height, autumn);

  const winter = Buffer.from(spring);
  for (let i = 0; i < winter.length; i += 4) {
    const r = winter[i], g = winter[i + 1], b = winter[i + 2];
    const isGrass = g > r + 6 && g > b + 18;
    const isWarmDirt = r > 155 && g > 110 && g < r - 18 && b < 90;
    if (isGrass) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (lum > 0.38) {
        const snow = Math.min(1, 0.58 + lum * 0.55);
        winter[i] = Math.round(snow * 224);
        winter[i + 1] = Math.round(snow * 238);
        winter[i + 2] = Math.min(255, Math.round(snow * 252));
      } else {
        winter[i] = Math.round(r * 0.72 + 24);
        winter[i + 1] = Math.round(g * 0.85 + 32);
        winter[i + 2] = Math.min(255, Math.round(b * 1.15 + 48));
      }
    } else if (isWarmDirt) {
      winter[i] = Math.round(r * 0.82 + 28);
      winter[i + 1] = Math.round(g * 0.86 + 32);
      winter[i + 2] = Math.round(b * 0.95 + 52);
    }
  }
  encodePng(join(mapDir, `${slug}-winter.png`), width, height, winter);
  console.log(`Seasonal maps built for ${slug}`);
}

function buildInteriorMap(slug, rawPath) {
  if (!rawPath) return;
  const { width, height, data } = decodeRgba(rawPath, 768, 512, 'lanczos', 'unsharp=3:3:0.5:3:3:0.0');
  const outPath = join(OUT_ROOT, 'interiors', `${slug}-interior.png`);
  encodePng(outPath, width, height, data);
  renderGridOverlay(outPath, 24, 16, `scripts/_grid-interior-${slug}.png`);
  console.log(`Interior built for ${slug} (768x512 HD)`);
}

processNpcSheet(latestArtifact('frontier_npcs_sheet_raw'), ['ellie', 'sora', 'kael']);
buildSeasonalMaps('sunlit-orchard', latestArtifact('sunlit_orchard_raw'));
buildSeasonalMaps('lantern-hotsprings', latestArtifact('lantern_hotsprings_raw'));
buildSeasonalMaps('starfall-summit', latestArtifact('starfall_summit_raw'));
buildInteriorMap('guild-hall', latestArtifact('guild_hall_interior_raw'));
buildInteriorMap('bakery', latestArtifact('bakery_interior_raw'));
buildInteriorMap('blacksmith', latestArtifact('blacksmith_interior_raw'));
buildInteriorMap('observatory-dome', latestArtifact('observatory_dome_raw'));
