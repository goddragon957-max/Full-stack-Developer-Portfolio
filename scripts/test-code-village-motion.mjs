import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import * as movementInput from '../src/game/movementInput.ts';
import * as treeCanopy from '../src/game/treeCanopy.ts';
import * as cameraController from '../src/game/phaser/cameraController.ts';

// Execute production scene/bridge code. Only the browser engine and artwork
// boundary are stubbed; interpolation, reconciliation and camera math are real.
function loadModule(path, dependencies = {}) {
  const exports = {};
  runInNewContext(ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: false },
  }).outputText, { exports, require(id) {
    if (id in dependencies) return dependencies[id];
    if (id.startsWith('../../code')) return {};
    throw new Error(`Unexpected motion test dependency: ${id}`);
  } });
  return exports;
}
const bridgeModule = loadModule('src/game/phaser/bridge.ts');
const { WorldScene } = loadModule('src/game/phaser/scenes/WorldScene.ts', {
  '../../isometricVillage': loadModule('src/game/isometricVillage.ts'),
  phaser: { default: {
    Scene: class {},
    Math: { Distance: { Between: (x, y, a, b) => Math.hypot(a - x, b - y) } },
    Geom: { Intersects: { RectangleToRectangle: (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y } },
    Textures: { FilterMode: { NEAREST: 'nearest' } },
  } },
  '../bridge': bridgeModule,
  '../cameraController': cameraController,
  '../worldRegions': { PHASER_TILE_SIZE: 32 },
  '../../movementInput': movementInput,
  '../../treeCanopy': treeCanopy,
  '../../villagePond': loadModule('src/game/villagePond.ts'),
  '../villageWindLayer': {},
});
const key = bridgeModule.getPhaserTextureKey;
const frames = direction => [0, 1, 2, 3].map(phase => `${direction}-walk-${phase}`);
const idle = direction => `${direction}-idle`;
const actor = (overrides = {}) => ({ id: 'player', asset: idle('right'), idleAsset: idle('right'), x: 400, y: 300, width: 48, height: 64, depth: 100, ...overrides });
const walking = (direction, overrides = {}) => actor({ asset: frames(direction)[2], idleAsset: idle(direction), frames: frames(direction), ...overrides });
const close = (a, b, message) => assert(Math.abs(a - b) < 1e-8, `${message}: ${a} != ${b}`);

function makeScene(codeVillage = true, player = actor(), viewport = [390, 390]) {
  const cameraStates = [], intents = [];
  const bridge = new bridgeModule.PhaserBridge();
  bridge.subscribeCameraState(state => cameraStates.push(state));
  bridge.subscribeInputIntent(intent => intents.push(intent));
  const scene = new WorldScene(bridge);
  const camera = {
    worldView: { x: 0, y: 0, width: 1024, height: 704 },
    setViewport(_x, _y, width, height) { Object.assign(this, { width, height }); },
    setOrigin() {}, setBounds() {},
    setZoom(zoom) { this.zoom = zoom; },
    setScroll(scrollX, scrollY) { Object.assign(this, { scrollX, scrollY }); },
  };
  scene.cameras = { main: camera };
  scene.game = { canvas: { width: viewport[0], height: viewport[1], dataset: {} } };
  scene.time = { now: 1000 };
  scene.textures = { exists: () => true };
  scene.add = { image(x, y, textureKey) { return {
    x, y, displayWidth: 48, displayHeight: 64, originX: 0, originY: 0,
    texture: { key: textureKey, setFilter() {} },
    setTexture(textureKey) { this.texture.key = textureKey; return this; },
    setPosition(x, y) { Object.assign(this, { x, y }); return this; },
    setDisplaySize(displayWidth, displayHeight) { Object.assign(this, { displayWidth, displayHeight }); return this; },
    setOrigin(originX, originY) { Object.assign(this, { originX, originY }); return this; },
    setDepth(depth) { this.depth = depth; return this; },
    alpha: 1, setAlpha(alpha) { this.alpha = alpha; return this; },
    setName() { return this; }, setVisible() { return this; }, destroy() {},
    getBounds() { return { x: this.x - this.displayWidth * this.originX, y: this.y - this.displayHeight * this.originY, width: this.displayWidth, height: this.displayHeight }; },
  }; } };
  let snapshot = {
    codeVillage, revision: 'test', region: 'village', compactViewport: true,
    worldWidth: 1024, worldHeight: 704, mapAsset: 'map', inputEnabled: false,
    transition: null, entities: [], effects: [], fences: [], plots: [], animals: [], hints: [], player,
  };
  function publish(nextPlayer, updates = {}) {
    snapshot = { ...snapshot, ...updates, player: nextPlayer };
    bridge.publishSnapshot(snapshot);
    scene.snapshot = snapshot;
    scene.renderWorld(snapshot);
  }
  function tick(delta = 16) {
    scene.time.now += delta;
    scene.update(scene.time.now, delta);
  }
  publish(player);
  return { scene, cameraStates, intents, publish, tick, image: scene.spriteObjects.get('player') };
}

const cases = [];
function test(name, run) { cases.push({ name, run }); }

test('the village breeze crosses west to east and eases during lulls', () => {
  const { windAt, bendFrame } = loadModule('src/game/villageWind.ts');
  const at = (ms, x, weather = 'sunny') => bendFrame(windAt(ms, x, 0, weather));
  for (const [time, active] of [[3000, 0], [4500, 400], [6500, 800]]) {
    const poses = [0, 400, 800].map(x => at(time, x));
    assert.equal(poses.indexOf(Math.max(...poses)) * 400, active);
    assert(Math.max(...poses) >= 6);
  }
  assert.equal(at(500, 0), 3);
  assert(at(3000, 0, 'windy') > at(3000, 0));
});

test('meadow patches persist by location, flatten at the boots, then recover', () => {
  const { createMeadow, grassFrame } = loadModule('src/game/villageWind.ts');
  const normal = createMeadow();
  assert.deepEqual(normal, createMeadow());
  assert(createMeadow(true).length < normal.length);
  const tuft = normal.find(t => t.variety < 10);
  const press = (x, y) => grassFrame(tuft, 500, 'sunny', x, y, 0.22);
  assert.equal(press(tuft.x, tuft.y), 11);
  assert.equal(press(tuft.x + 64, tuft.y), 11);
  assert.equal(press(tuft.x + 64, tuft.y), 10);
  for (let i = 0; i < 5; i++) press(0, 0);
  assert.equal(tuft.press, 0);
  assert(press(0, 0) < 10);
});

test('only the overlapping crown fades, following visible movement and recovering in front', () => {
  const trunk = { id: 'tree-base', asset: 'wood', x: 163, y: 230, width: 77, height: 77, depth: 106 };
  const leaves = { ...trunk, id: 'tree-leaves', asset: 'leaves', canopyFade: { bounds: { x: .1, y: .1, width: .8, height: .6 } } };
  const start = actor({ x: 80, y: 216, depth: 105 });
  const behind = { ...start, x: 184 };
  const { scene, publish, tick } = makeScene(false, start);
  publish(behind, { entities: [trunk, leaves] });
  const crownImage = scene.spriteObjects.get(leaves.id);
  tick(16);
  assert.equal(crownImage.alpha, 1, 'Still outside the crown despite a destination behind it');
  for (let frame = 0; frame < 80; frame++) tick(16);
  close(crownImage.alpha, treeCanopy.OCCLUDED_CANOPY_ALPHA, 'Farmer visible through the leaves');
  assert.equal(scene.spriteObjects.get(trunk.id).alpha, 1);
  publish(behind);
  close(crownImage.alpha, treeCanopy.OCCLUDED_CANOPY_ALPHA, 'Refreshing the scene does not flash the leaves');
  publish({ ...behind, y: 248, depth: 115 });
  for (let frame = 0; frame < 50; frame++) tick(16);
  assert.equal(crownImage.alpha, 1, 'Restored when feet pass in front of the trunk');
});

test('bridge preloads player and NPC idle assets alongside ordered frames', () => {
  const { scene } = makeScene();
  const assets = bridgeModule.collectSnapshotAssets({ ...scene.snapshot,
    player: walking('right'), entities: [walking('up', { id: 'entity-hana' })],
  });
  for (const asset of [idle('right'), idle('up'), ...frames('right'), ...frames('up')]) assert(assets.includes(asset), `Missing ${asset}`);
});

test('code camera targets visible feet every render, including with disabled input', () => {
  for (const viewport of [[390, 390], [390, 844], [844, 390], [1440, 900]]) {
    const { scene, image, publish, tick } = makeScene(true, actor(), viewport);
    // At the edge of the dead zone a new logical destination used to jump scroll.
    scene.cameraScrollX = 116;
    scene.cameraScrollY = 150;
    scene.syncCameraViewport(scene.snapshot);
    const scrollX = scene.cameraScrollX, scrollY = scene.cameraScrollY;
    publish(walking('right', { x: 432 }));
    close(scene.cameraScrollX, scrollX, 'Snapshot must not move camera X');
    close(scene.cameraScrollY, scrollY, 'Snapshot must not move camera Y');
    const logical = JSON.stringify(scene.snapshot.player);
    for (let frame = 0; frame < 30; frame++) {
      const previousScrollX = scene.cameraScrollX, previousScrollY = scene.cameraScrollY;
      tick();
      const targetX = image.x + image.displayWidth * (0.5 - image.originX);
      const targetY = image.y + image.displayHeight * (1 - image.originY) - 8;
      close(Number(scene.game.canvas.dataset.phaserCameraTargetX), targetX, 'Camera X follows rendered foot');
      close(Number(scene.game.canvas.dataset.phaserCameraTargetY), targetY, 'Camera Y follows rendered foot');
      const expected = cameraController.updateDeadZoneCamera({ ...scene.snapshot,
        canvasWidth: viewport[0], canvasHeight: viewport[1], targetX, targetY,
        previousScrollX, previousScrollY, initialized: true,
      });
      close(scene.cameraScrollX, expected.scrollX, 'Camera X uses visible foot in the real controller');
      close(scene.cameraScrollY, expected.scrollY, 'Camera Y uses visible foot in the real controller');
    }
    assert.equal(JSON.stringify(scene.snapshot.player), logical, 'Renderer must not mutate the logical player');
  }
});

test('camera foot anchor honors rendered size/origin and survives resize', () => {
  const player = actor({ originX: 0.5, originY: 1 });
  const { scene, image, tick } = makeScene(true, player);
  scene.game.canvas.height = 844;
  scene.handleScaleResize();
  tick();
  close(Number(scene.game.canvas.dataset.phaserCameraTargetX), image.x, 'Centered origin X');
  close(Number(scene.game.canvas.dataset.phaserCameraTargetY), image.y - 8, 'Bottom origin Y');
});

test('walking metadata with zero distance always renders neutral idle', () => {
  const { scene, image, publish, tick } = makeScene();
  for (const direction of ['right', 'up', 'left', 'down']) {
    publish(walking(direction));
    assert.equal(image.texture.key, key(idle(direction)), 'A blocked snapshot must not flash contact/passing frames');
    for (let frame = 0; frame < 15; frame++) {
      tick();
      assert.equal(image.texture.key, key(idle(direction)));
      close(image.x, 400, 'Blocked X'); close(image.y, 300, 'Blocked Y');
    }
    assert.equal(scene.strideDistance.get('player'), 0);
  }
});

test('ordered gait starts at contact and ignores unrelated React pose updates', () => {
  const { image, publish, tick } = makeScene();
  publish(walking('right', { x: 432 }));
  assert.equal(image.texture.key, key(frames('right')[0]));
  const seen = new Set();
  for (let frame = 0; frame < 26; frame++) {
    tick(8);
    const before = image.texture.key;
    if (frame % 3 === 0) publish(walking('right', { x: 432, asset: frames('right')[(frame + 1) % 4] }));
    assert.equal(image.texture.key, before, 'Resnapshot must not restart gait');
    if (image.x < 432) seen.add(image.texture.key);
  }
  assert.deepEqual([...seen], frames('right').map(key));
  tick(16);
  assert.equal(image.x, 432);
  assert.equal(image.texture.key, key(idle('right')), 'Arrival must settle even before React clears walking');
});

test('release finishes the accepted tile with gait, then rests indefinitely', () => {
  const { image, publish, tick } = makeScene();
  publish(walking('right', { x: 432 }));
  tick(64);
  const releaseX = image.x;
  publish(actor({ x: 432 }));
  assert(frames('right').map(key).includes(image.texture.key), 'Pending tile keeps its movement pose');
  tick(16);
  assert(image.x > releaseX && image.x < 432);
  assert(frames('right').map(key).includes(image.texture.key), 'No idle sliding while finishing the tile');
  for (let frame = 0; frame < 60; frame++) tick();
  assert.equal(image.x, 432);
  assert.equal(image.texture.key, key(idle('right')));
});

test('turns finish each accepted leg without diagonal corner cutting or stale direction poses', () => {
  const { image, publish, tick } = makeScene();
  publish(walking('right', { x: 432 }));
  tick(64);
  publish(walking('down', { x: 432, y: 332, depth: 110 }));
  publish(actor({ x: 432, y: 332, depth: 110, asset: idle('down'), idleAsset: idle('down') }));
  let reachedCorner = false, movedDown = false;
  for (let frame = 0; frame < 120; frame++) {
    const oldX = image.x, oldY = image.y;
    tick(4);
    assert(image.x === 432 || image.y === 300, 'Visible foot must stay on the accepted orthogonal path');
    if (image.x < 432) assert(image.texture.key.startsWith(key('right-')), 'Pending right leg keeps right-facing gait');
    if (image.y > 300) {
      reachedCorner = true; movedDown = true;
      assert(image.texture.key.startsWith(key('down-')), 'Southward motion must never retain east-facing frames');
    }
    assert(image.x >= oldX && image.y >= oldY);
    close(image.depth, 100 + (image.y - 300) * 10 / 32, 'Depth follows rendered Y through the corner');
  }
  assert(reachedCorner && movedDown);
  assert.equal(image.x, 432); assert.equal(image.y, 332);
  assert.equal(image.texture.key, key(idle('down')));
});

test('wall-facing update while a tile is pending never slides sideways', () => {
  const { image, publish, tick } = makeScene();
  publish(walking('right', { x: 432 }));
  tick(64);
  publish(walking('up', { x: 432 })); // React rejects the up step at a wall.
  tick(16);
  assert(image.texture.key.startsWith(key('right-')), 'Complete accepted east leg with east-facing frames');
  for (let frame = 0; frame < 50; frame++) tick();
  assert.equal(image.x, 432); assert.equal(image.y, 300);
  assert.equal(image.texture.key, key(idle('up')), 'At the wall settle to the requested facing');
});

test('a fast reversal covers both accepted legs before settling', () => {
  const { image, publish, tick } = makeScene();
  publish(walking('right', { x: 432 }));
  publish(walking('left', { x: 400 }));
  let maximumX = image.x, wentLeft = false;
  for (let frame = 0; frame < 150; frame++) {
    const oldX = image.x;
    tick(4);
    maximumX = Math.max(maximumX, image.x);
    if (image.x < oldX) {
      wentLeft = true;
      assert(image.texture.key.startsWith(key('left-')));
    }
  }
  assert(maximumX > 431 && wentLeft, 'Reversal must not discard the unfinished first tile');
  assert.equal(image.x, 400); assert.equal(image.texture.key, key(idle('left')));
});

test('NPC waypoints honor duration and settle idle without new snapshots', () => {
  const { scene, publish, tick } = makeScene();
  const npc = actor({ id: 'entity-hana', x: 200, moveDurationMs: 280 });
  publish(actor(), { entities: [npc] });
  const image = scene.spriteObjects.get(npc.id);
  publish(actor(), { entities: [walking('down', { ...npc, y: 308, depth: 102.5, asset: frames('down')[0], idleAsset: idle('down'), frames: frames('down') })] });
  tick(140);
  close(image.y, 304, 'Half of one NPC waypoint');
  close(image.depth, 101.25, 'NPC rendered foot depth');
  tick(140);
  assert.equal(image.y, 308); assert.equal(image.texture.key, key(idle('down')));
  tick(280);
  assert.equal(image.texture.key, key(idle('down')));
});

test('action assets override gait while the accepted movement still completes', () => {
  const { image, publish, tick } = makeScene();
  publish(walking('right', { x: 432 }));
  tick(40);
  publish(actor({ x: 432, asset: 'hoe-action', idleAsset: undefined }));
  tick(16);
  assert.equal(image.texture.key, key('hoe-action'));
  for (let frame = 0; frame < 30; frame++) tick();
  assert.equal(image.x, 432); assert.equal(image.texture.key, key('hoe-action'));
});

test('NPCs keep all four phases across quarter-tile snapshots in every direction', () => {
  for (const [direction, dx, dy] of [['right', 1, 0], ['down', 0, 1], ['left', -1, 0], ['up', 0, -1]]) {
    const { scene, publish, tick } = makeScene();
    const npc = actor({ id: 'entity-hana', x: 200, y: 200, asset: idle(direction), idleAsset: idle(direction), moveDurationMs: 280 });
    publish(actor(), { entities: [npc] });
    const image = scene.spriteObjects.get(npc.id);
    const seen = [];
    for (let waypoint = 1; waypoint <= 4; waypoint++) {
      const pose = { ...npc, ...walking(direction), id: npc.id,
        x: 200 + dx * waypoint * 8, y: 200 + dy * waypoint * 8,
        depth: 100 + dy * waypoint * 2.5, moveDurationMs: 280,
      };
      publish(actor(), { entities: [pose] });
      for (let sample = 1; sample <= 8; sample++) {
        tick(35);
        close(image.x, 200 + dx * ((waypoint - 1) * 8 + sample), 'NPC X cadence');
        close(image.y, 200 + dy * ((waypoint - 1) * 8 + sample), 'NPC Y cadence');
        if (sample < 8 && seen.at(-1) !== image.texture.key) seen.push(image.texture.key);
        if (sample === 4) {
          const keyBefore = image.texture.key;
          publish(actor(), { entities: [{ ...pose, asset: frames(direction)[3] }] });
          assert.equal(image.texture.key, keyBefore, 'Unrelated snapshot cannot reset NPC phase');
        }
      }
      assert.equal(image.texture.key, key(idle(direction)), 'No passing pose while at rest between waypoints');
    }
    assert.deepEqual(seen, frames(direction).map(key));
    publish(actor(), { entities: [{ ...npc, x: 200 + dx * 32, y: 200 + dy * 32 }] });
    tick(500);
    assert.equal(image.texture.key, key(idle(direction)));
    assert.equal(scene.strideDistance.get(npc.id), 0, 'Patrol hold clears completed gait');
  }
});

test('jittered accepted tiles keep moving at bounded lag and stop exactly at the final foot', () => {
  const { scene, image, publish, tick } = makeScene(true, actor({ x: 80 }));
  const times = [0, 164, 347, 514, 671, 868, 1012, 1193, 1352, 1550, 1690, 1874];
  let waypoint = 0;
  for (let time = 0; time < times.at(-1) + 500; time += 8) {
    if (waypoint < times.length && time >= times[waypoint]) {
      waypoint++;
      const scrollX = scene.cameraScrollX;
      publish(walking('right', { x: 80 + waypoint * 32 }));
      close(scene.cameraScrollX, scrollX, 'React destination cannot pull the camera during held walking');
    }
    const oldX = image.x;
    tick(8);
    assert(image.x >= oldX && image.x <= 80 + waypoint * 32, 'Rendered movement cannot reverse or overshoot');
    if (time < times.at(-1)) assert(image.x > oldX, '1.25 lag must cover normal snapshot jitter');
    assert(80 + waypoint * 32 - image.x < 64, 'Trail must remain within two tiles');
  }
  assert.equal(image.x, 80 + times.length * 32);
  assert.equal(image.texture.key, key(idle('right')));
  const restScroll = scene.cameraScrollX;
  for (let frame = 0; frame < 20; frame++) {
    publish(walking('right', { x: image.x }));
    assert.equal(image.texture.key, key(idle('right')), 'Stale walking snapshots must not flash at rest');
    tick();
    close(scene.cameraScrollX, restScroll, 'Settled camera cannot drift');
  }
});

test('removing a sprite discards its pending path before reusing its id', () => {
  const { scene } = makeScene();
  scene.reconcileSprites([actor()]);
  scene.reconcileSprites([walking('right', { x: 432 })]);
  scene.updateSpriteMotion(16);
  scene.reconcileSprites([]);
  assert.equal(scene.spriteTargets.size, 0);
  scene.reconcileSprites([actor({ x: 300 })]);
  scene.updateSpriteMotion(200);
  assert.equal(scene.spriteObjects.get('player').x, 300);
  assert.equal(scene.spriteObjects.get('player').texture.key, key(idle('right')));
});

test('the scene keeps React authority and the 170ms input cadence', () => {
  assert.equal(movementInput.MOVE_INTERVAL_MS, 170);
  const { scene, image, intents, publish } = makeScene();
  publish(actor(), { inputEnabled: true });
  scene.handleKeyDown({ code: 'ArrowRight', repeat: false, preventDefault() {} });
  scene.update(1169, 16);
  assert.equal(intents.length, 1);
  scene.update(1170, 16);
  assert.equal(intents.length, 2);
  assert.equal(image.x, 400, 'Input alone cannot advance an unapproved target');
  scene.handleKeyUp({ code: 'ArrowRight' });
  scene.update(2000, 16);
  assert.equal(intents.length, 3); assert.equal(intents.at(-1).type, 'stop-moving');
});

test('the original-art overview preserves logical camera targeting, lag, gait, stop and depth', () => {
  for (const mode of [false, undefined]) {
    const { scene, image, publish, tick } = makeScene(mode);
    scene.snapshot.codeVillage = mode;
    const classic = actor({ frames: undefined, idleAsset: undefined });
    const oldFrames = ['right-contact', 'right-pass', 'right-contact-other'];
    publish({ ...classic, x: 432, y: 332, depth: 110, asset: oldFrames[1], frames: oldFrames }, { codeVillage: mode, compactViewport: false });
    assert.equal(Number(scene.game.canvas.dataset.phaserCameraTargetX), 456);
    assert.equal(Number(scene.game.canvas.dataset.phaserCameraTargetY), 388);
    const cameraCount = scene.cameraMoveCount;
    tick(16);
    close(image.x, 400 + 32 / (170 * 1.25) * 16, 'Original lag/catch-up');
    close(image.depth, 110 + (image.y - 332) * 10 / 32, 'Original rendered-Y depth');
    assert.equal(scene.cameraMoveCount, cameraCount, 'The overview stays fixed between snapshots');
    publish({ ...classic, x: 432, y: 332, depth: 110, asset: oldFrames[1] }, { codeVillage: mode });
    for (let frame = 0; frame < 90; frame++) tick();
    assert.equal(image.x, 432); assert.equal(image.y, 332);
    assert.equal(image.texture.key, key(oldFrames[1]));
  }
});

test('the original-art follow camera tracks the rendered feet throughout a step', () => {
  for (const mode of [false, undefined]) {
    const { scene, image, publish, tick } = makeScene(mode);
    publish(actor({ x: 432, y: 332 }), { codeVillage: mode, compactViewport: true });
    const camera = scene.game.canvas.dataset;
    assert.equal(Number(camera.phaserCameraTargetX), 424);
    assert.equal(Number(camera.phaserCameraTargetY), 356);
    tick(16);
    assert(image.x > 400 && image.x < 432, 'The sprite is partway through the step');
    close(Number(camera.phaserCameraTargetX), image.x + 24, 'Camera follows the rendered foot X');
    close(Number(camera.phaserCameraTargetY), image.y + 56, 'Camera follows the rendered foot Y');
  }
});

test('original-art frontage can use grounded movement without enabling code textures', () => {
  const {scene,image,publish,tick}=makeScene(false);
  const classicFrames=['right-0','right-1','right-2'];
  const idlePose=actor({asset:'right-1',idleAsset:'right-1',footInset:2,walkStridePx:12});
  publish(idlePose,{groundedMovement:true});
  publish({...idlePose,asset:'right-0',frames:classicFrames});
  tick();
  assert.equal(image.texture.key,key('right-1'),'Stationary metadata must stay in neutral pose');
  publish({...idlePose,x:432,asset:'right-2',frames:classicFrames});
  tick(24);
  const before=image.texture.key;
  publish({...idlePose,x:432,asset:'right-1',frames:classicFrames});
  assert.equal(image.texture.key,before,'React resnapshot must not reset the distance-based frame');
  close(Number(scene.game.canvas.dataset.phaserCameraTargetX),image.x+24,'Original-art camera follows rendered X');
  close(Number(scene.game.canvas.dataset.phaserCameraTargetY),image.y+62,'Camera uses the actual native boot baseline');
  publish({...idlePose,x:432,y:332,frames:['down-0','down-1','down-2'],asset:'down-0',idleAsset:'down-1'});
  tick(16);
  close(image.y,300,'A rapid turn must finish the horizontal leg before travelling down');
  publish({...idlePose,x:432,y:332,asset:'down-1',idleAsset:'down-1'});
  for(let i=0;i<60;i++)tick();
  close(image.x,432,'Finish accepted X');close(image.y,332,'Finish accepted Y');
  assert.equal(image.texture.key,key('down-1'));
  assert.equal(scene.snapshot.codeVillage,false,'Original PNG mode stays original');
});

test('expanded world can retain the original readable artwork scale',()=>{
  const result=cameraController.updateDeadZoneCamera({compactViewport:true,canvasWidth:1440,canvasHeight:846,worldWidth:2048,worldHeight:1408,targetX:336,targetY:368,previousScrollX:0,previousScrollY:0,initialized:false,minimumZoom:1.40625});
  close(result.zoom,1.40625,'Expansion must not shrink characters to fit the larger map');
});

test('only an explicit E press starts an interaction in either artwork mode', () => {
  for (const mode of [false, true]) {
    const { scene, intents, publish } = makeScene(mode);
    publish(actor(), { inputEnabled: true });
    const event = { code: 'Space', repeat: false, preventDefault() {} };
    scene.handleKeyDown(event);
    assert.equal(intents.length, 0, 'Space must not open world interaction');
    scene.handleKeyDown({ ...event, code: 'KeyE' });
    assert.equal(intents.length, 1);
    assert.equal(intents[0].type, 'interact');
    scene.handleKeyDown({ ...event, code: 'KeyE', repeat: true });
    assert.equal(intents.length, 1, 'Held E must not repeat actions');
    publish(actor(), { inputEnabled: false });
    scene.handleKeyDown({ ...event, code: 'KeyE' });
    assert.equal(intents.length, 1, 'Closed input gate must block E');
  }
});

test('resize releases held keyboard movement in fit and follow camera modes', () => {
  for (const compactViewport of [false, true]) {
    const { scene, intents, publish } = makeScene();
    publish(actor(), { inputEnabled: true, compactViewport });
    scene.handleKeyDown({ code: 'ArrowRight', repeat: false, preventDefault() {} });
    assert.equal(intents.filter(intent => intent.type === 'move').length, 1);
    scene.handleWindowResize();
    scene.handleScaleResize();
    scene.update(3000, 16);
    assert.equal(intents.filter(intent => intent.type === 'move').length, 1, 'Resize must not resume a stale held key');
    assert.equal(scene.pressedDirections.length, 0);
    assert.equal(scene.lastMoveAt, 0);
  }
});

const failures = [];
for (const { name, run } of cases) {
  try { run(); } catch (error) { failures.push(`${name}: ${error.message}`); }
}
if (failures.length) {
  console.error(`Code village motion: ${failures.length}/${cases.length} failed\n${failures.map(message => `- ${message}`).join('\n')}`);
  process.exit(1);
}
console.log(`Code village motion passed: ${cases.length} actual scene/bridge simulations (camera, gait, turns, walls, release, authority, default mode).`);
