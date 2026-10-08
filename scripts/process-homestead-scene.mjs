import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const sharp = createRequire(import.meta.url)(process.env.SHARP_MODULE_PATH ?? 'sharp');
const root = 'public/assets/homestead-scene-v1';
const source = `${root}/source/yard.png`;
const points = [[1110,489],[1100,477],[1117,460],[1140,449],[1170,466],[1180,483],[1199,468],[1233,452],[1266,447],[1280,425],[1312,449],[1337,433],[1356,451],[1380,455],[1397,479],[1420,463],[1438,499],[1462,494],[1465,526],[1501,538],[1536,584],[1535,792],[1478,777],[1416,797],[1369,828],[1365,857],[1382,880],[1373,898],[1316,894],[1260,901],[1227,886],[1241,868],[1258,842],[1256,804],[1214,778],[1165,767],[1146,742],[1105,753],[1080,717],[1059,716],[1050,697],[1040,697],[1046,670],[1023,663],[1039,645],[1029,626],[1045,622],[1060,593],[1079,583],[1080,558],[1102,545],[1094,532],[1110,519]];
const box = { left: 1022, top: 424, width: 514, height: 478 };
const meta = await sharp(source).metadata();
assert.equal(meta.width, 1536); assert.equal(meta.height, 1024);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}"><polygon fill="white" points="${points.map(([x,y])=>`${x-box.left},${y-box.top}`).join(' ')}"/></svg>`;
const mask = await sharp(Buffer.from(svg)).ensureAlpha().extractChannel('alpha').threshold(128).raw().toBuffer();
const original = await sharp(source).extract(box).ensureAlpha().raw().toBuffer();
const pixels = Buffer.from(original);
for(let i=0;i<mask.length;i++) {
  pixels[i*4+3]=mask[i];
  if(!mask[i]) pixels.fill(0,i*4,i*4+3);
}
const foreground = await sharp(pixels,{raw:{width:box.width,height:box.height,channels:4}}).png().toBuffer();
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = {
  version:1, generator:'built-in image_gen',
  background:'/assets/homestead-scene-v1/source/yard.png',
  sourceSize:{width:1536,height:1024}, worldSize:{width:960,height:640},
  sourceSha256:hash(readFileSync(source)),
  references:['/assets/art-remaster-v2/runtime/title/title-background.png','/assets/art-remaster-v2/runtime/player/down-1.png'],
  tree:{asset:'/assets/homestead-scene-v1/tree.png',x:box.left*.625,y:box.top*.625,width:box.width*.625,height:box.height*.625,footY:550,crop:box,maskPolygon:points,sha256:hash(foreground)},
  processing:'No repainting or terrain tiling. Background pixels are unmodified. Foreground is an exact source-pixel crop with a binary-alpha occlusion mask.',
};
if(process.argv.includes('--check')) {
  assert.equal(hash(readFileSync(`${root}/tree.png`)),hash(foreground));
  assert.deepEqual(JSON.parse(readFileSync(`${root}/manifest.json`,'utf8')),manifest);
} else {
  mkdirSync(root,{recursive:true});
  writeFileSync(`${root}/tree.png`,foreground);
  writeFileSync(`${root}/manifest.json`,JSON.stringify(manifest,null,2)+'\n');
}
console.log('PASS homestead assets: original background, exact foreground pixels, binary alpha, hashes and geometry');
