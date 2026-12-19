import Phaser from 'phaser';
import { getPhaserTextureKey, type PhaserSpriteSnapshot, type PhaserWorldSnapshot } from './bridge';
import { CROWN, GRASS_H, GRASS_W, SHADOW, VARIETIES, crownCell, foliageAtlas, grassCell } from '../foliageAtlas';
import { bendFrame, createMeadow, grassFrame, windAt } from '../villageWind';

// Ground sprites share a single batched draw. Crown images remain ordinary
// depth-sorted entities so that WorldScene still owns player occlusion.
export function makeGrove(scene: Phaser.Scene, snapshot: PhaserWorldSnapshot, trees: PhaserSpriteSnapshot[]) {
  if (!snapshot.meadowFlowers || !trees.length) return;
  const season = snapshot.environment.season.id;
  const key = 'orchard-' + season;
  const source = (asset: string) => scene.textures.get(getPhaserTextureKey(asset)).getSourceImage() as CanvasImageSource;
  const canvas = foliageAtlas(season, source(snapshot.meadowFlowers), source(trees[0].asset));
  const texture = scene.textures.addCanvas(key, canvas);
  if (!texture) return;
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  texture.add('shade', 0, SHADOW.x, SHADOW.y, SHADOW.width, SHADOW.height);
  for (let i = 0; i < 10; i++) {
    const { x, y } = crownCell(i);
    texture.add('leaf-' + i, 0, x, y, CROWN, CROWN);
  }
  for (let i = 0; i < VARIETIES; i++) {
    for (let p = 0; p < 12; p++) {
      const { x, y } = grassCell(i, p);
      texture.add(i * 12 + p, 0, x, y, GRASS_W, GRASS_H);
    }
  }
  const ground = scene.add.blitter(0, 0, key).setDepth(2).setName('village-meadow');
  for (const tree of trees) {
    ground.create(Math.round(tree.x + tree.width / 2) - 41, Math.round(tree.y + tree.height) - 20, 'shade');
  }
  const plants = createMeadow(season === 'winter').map(plant => ({
    plant, bob: ground.create(plant.x - 21, plant.y - 21, plant.variety * 12 + 3), pose: 3,
  }));
  let last = -Infinity;
  return {
    key, season,
    update(ms: number, world: PhaserWorldSnapshot, sprites: Map<string, Phaser.GameObjects.Image>) {
      if (ms - last < 70) return;
      const decay = (ms - last) / 680;
      last = ms;
      const player = sprites.get('player');
      if (!player) return;
      const footX = player.x + player.displayWidth / 2;
      const footY = player.y + player.displayHeight - (world.player.footInset ?? 8);
      const view = scene.cameras.main.worldView;
      const weather = world.environment.weather;
      for (const entry of plants) {
        const { plant, bob } = entry;
        const visible = plant.x >= view.x - GRASS_W && plant.x <= view.right + GRASS_W
          && plant.y >= view.y - GRASS_H && plant.y <= view.bottom + GRASS_H;
        if (bob.visible !== visible) bob.visible = visible;
        if (!visible || plant.variety === 20) { plant.press = 0; continue; }
        const pose = grassFrame(plant, ms, weather, footX, footY, decay);
        if (entry.pose !== pose) {
          bob.setFrame(plant.variety * 12 + pose);
          entry.pose = pose;
        }
      }
      for (const tree of trees) {
        const image = sprites.get(tree.id);
        if (!image || tree.x + tree.width < view.x || tree.x > view.right || tree.y + tree.height < view.y || tree.y > view.bottom) continue;
        const bend = windAt(ms, tree.x + tree.width / 2, tree.y + tree.height, weather);
        const frame = 'leaf-' + bendFrame(bend);
        if (image.frame.name !== frame) image.setFrame(frame, false, false);
      }
    },
    destroy() {
      ground.destroy();
      scene.textures.remove(key);
    },
  };
}
