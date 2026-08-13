import { existsSync, readFileSync } from 'node:fs';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function readPng(path) {
  assert(existsSync(path), `Missing deep-expedition asset: ${path}`);
  const image = readFileSync(path);
  assert(image.subarray(1, 4).toString('ascii') === 'PNG', `${path} must be a PNG`);
  return {
    width: image.readUInt32BE(16),
    height: image.readUInt32BE(20),
    colorType: image[25],
  };
}

const cavernMap = readPng('public/assets/mine-cavern-v1/maps/mossbell-cavern.png');
assert(cavernMap.width === 512 && cavernMap.height === 352, 'Mossbell Cavern must remain a 512x352 runtime map');

for (const source of [
  'public/assets/hunting-v1/source/forest-hare-gpt.png',
  'public/assets/hunting-v1/source/crystal-beetle-gpt.png',
]) {
  readPng(source);
}

for (const spritePath of [
  'public/assets/hunting-v1/sprites/forest-hare.png',
  'public/assets/hunting-v1/sprites/crystal-beetle.png',
]) {
  const sprite = readPng(spritePath);
  assert(sprite.width === 48 && sprite.height === 64, `${spritePath} must stay on a shared 48x64 runtime canvas`);
  assert(sprite.colorType === 6, `${spritePath} must retain an RGBA alpha channel`);
}

const manifestPath = 'public/assets/mine-cavern-v1/manifest.json';
assert(existsSync(manifestPath), 'Mossbell Cavern needs an asset manifest');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
assert(manifest.runtime?.map === '/assets/mine-cavern-v1/maps/mossbell-cavern.png', 'Cavern manifest must publish its runtime map path');
assert(manifest.runtime?.logicalGrid?.join('x') === '32x22', 'Cavern manifest must publish the 32x22 logical grid');

console.log('deep expedition asset test passed: cave map and original wildlife sprites are runtime-ready');
