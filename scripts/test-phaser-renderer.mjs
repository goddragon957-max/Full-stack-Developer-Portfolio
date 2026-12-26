import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import * as movementInput from '../src/game/movementInput.ts';
import * as treeCanopy from '../src/game/treeCanopy.ts';
import * as villagePond from '../src/game/villagePond.ts';
import * as villageProjection from '../src/game/isometricVillage.ts';
import * as codeBarn from '../src/game/codeBarn.ts';
import { NPC_WALK_SPRITES, PLAYER_WALK_SPRITES, getNpcSprite } from '../src/game/animationCatalog.ts';
import { getNpcPatrolPose, NPC_PATROL_TICK_MS } from '../src/game/npcMotion.ts';

const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

function readRequired(path) {
  assert(existsSync(path), `Missing required Phaser migration file: ${path}`);
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
const scripts = packageJson.scripts ?? {};
const dependencies = { ...(packageJson.dependencies ?? {}), ...(packageJson.devDependencies ?? {}) };
const component = readFileSync('src/components/MossbellFarmGame.tsx', 'utf8');
const styles = readFileSync('src/styles.css', 'utf8');
const config = readRequired('src/game/phaser/config.ts');
const bridge = readRequired('src/game/phaser/bridge.ts');
const bootScene = readRequired('src/game/phaser/scenes/BootScene.ts');
const villageScene = readRequired('src/game/phaser/scenes/WorldScene.ts');
const cameraController = readRequired('src/game/phaser/cameraController.ts');
const worldRegions = readRequired('src/game/phaser/worldRegions.ts');
const host = readRequired('src/components/game/PhaserGameHost.tsx');
const touchControls = readRequired('src/components/game/TouchControls.tsx');
const { getFitCameraZoom, updateDeadZoneCamera } = await import('../src/game/phaser/cameraController.ts');

assert(typeof dependencies.phaser === 'string', 'Phaser must be the only new rendering dependency');
for (const dependency of ['three', '@types/three', '@react-three/fiber', '@babylonjs/core', 'babylonjs', 'pixi.js', '@pixi/core']) {
  assert(!(dependency in dependencies), `Disallowed renderer dependency remains installed: ${dependency}`);
}

assert(config.includes('Phaser.AUTO'), 'Phaser config must use AUTO so WebGL is preferred with Canvas fallback');
assert(/pixelArt:\s*true/.test(config), 'Phaser config must enable pixelArt');
assert(/antialias:\s*false/.test(config), 'Phaser config must disable antialiasing');
assert(/roundPixels:\s*true/.test(config), 'Phaser config must round camera pixels');
assert(config.includes('Phaser.Scale.RESIZE'), 'Phaser canvas must resize to the existing game viewport');
assert(!config.includes("backgroundColor: '#365b26'"), 'Phaser must not expose the old flat green canvas around the map');
assert(config.includes("backgroundColor: '#18130f'"), 'Phaser gutters must use the neutral game-frame color');
assert(/transparent:\s*false/.test(config), 'Phaser gutters must render as an intentional opaque game frame');

for (const marker of ['PhaserWorldSnapshot', 'PhaserEnvironmentSnapshot', 'PhaserInputIntent', 'publishSnapshot', 'subscribeSnapshot', 'emitInputIntent', 'subscribeInputIntent']) {
  assert(bridge.includes(marker), `Typed React-Phaser bridge is missing ${marker}`);
}
for (const environmentMarker of ['time:', 'season:', 'weather:']) {
  assert(bridge.includes(environmentMarker), `React-Phaser snapshots must include ${environmentMarker.slice(0, -1)} state`);
}
assert(!/localStorage|persist[A-Z]|load[A-Z]/.test(bridge), 'Bridge must not own persistence or domain state');
assert(!/localStorage|persist[A-Z]|load[A-Z]/.test(bootScene), 'BootScene must not own persistence or domain state');
assert(!/localStorage|persist[A-Z]|load[A-Z]/.test(villageScene), 'FarmVillageScene must remain a rendering/input adapter');
assert(villageScene.includes('setFilter(Phaser.Textures.FilterMode.NEAREST)'), 'Phaser textures must use nearest-neighbor filtering');
assert(villageScene.includes('setDepth'), 'FarmVillageScene must preserve y/depth ordering');
assert(villageScene.includes('emitInputIntent'), 'FarmVillageScene must send gameplay input through the bridge');
assert(!/Arcade|physics\.add|Phaser\.Physics/.test(villageScene), 'Phaser migration must reuse grid collision instead of adding a physics engine');
assert(!villageScene.includes('children.removeAll(true)'), 'FarmVillageScene must reconcile sprites instead of rebuilding the world on every snapshot');
assert(villageScene.includes('spriteObjects'), 'FarmVillageScene must keep stable sprite objects between React snapshots');
assert(villageScene.includes('spriteTargets'), 'FarmVillageScene must retain smooth target positions for moving sprites');
assert(villageScene.includes('updateSpriteMotion'), 'FarmVillageScene must interpolate moving sprites every Phaser frame');
assert(worldRegions.includes('export const PHASER_TILE_SIZE = 32;'), 'Phaser world and follower must share one 32px tile unit.');
assert(villageScene.includes('PHASER_TILE_SIZE / (MOVE_INTERVAL_MS * SPRITE_FOLLOW_LAG)'), 'Player follow speed must use the same tile unit as Phaser world coordinates.');
assert(villageScene.includes("sprite.id !== 'player' && distance > MAX_INTERPOLATED_DISTANCE"), 'A delayed player target must keep interpolating instead of snapping forward.');
assert(villageScene.includes('advanceWalkFrame') && villageScene.includes('WALK_STRIDE_PX'), 'WorldScene must cycle walk frames by distance travelled, not once per tile');
assert(villageScene.includes('previousTarget?.walking'), 'WorldScene must carry a walk cycle only while an unfinished movement target remains.');
assert(villageScene.includes('settleSpriteMotion') && villageScene.includes('asset: sprite.asset'), 'WorldScene must restore the requested idle or action asset after interpolation settles.');
assert(bridge.includes('frames?: string[]'), 'Sprite snapshots must be able to carry a walk-cycle frame set');
assert(component.includes('frames: player.walking'), 'The player snapshot must hand Phaser its directional walk frames while moving');
assert(villageScene.includes('Phaser.Scale.Events.RESIZE'), 'FarmVillageScene must respond when the RESIZE scale mode changes the canvas');
assert(villageScene.includes('syncCameraViewport'), 'FarmVillageScene must synchronize its camera viewport with the resized canvas');
assert(villageScene.includes('setViewport(0, 0, canvasWidth, canvasHeight)'), 'Phaser camera viewport must fill the complete canvas without dark gutters');
assert(villageScene.includes('camera.setOrigin(0.5, 0.5)'), 'Phaser camera must use its centered projection origin');
assert(villageScene.includes('camera.setZoom(nextCamera.zoom)'), 'WorldScene must use the controller zoom for both rendering and camera telemetry');
assert(villageScene.includes('updateDeadZoneCamera'), 'WorldScene must resolve its camera through the shared controller');
assert(villageScene.includes('camera.setBounds(0, 0, snapshot.worldWidth, snapshot.worldHeight)'), 'Follow mode must stay inside the region bounds');
assert(!villageScene.includes('snapshot.camera.zoom'), 'React snapshots must not dictate Phaser zoom');
assert(!villageScene.includes('snapshot.camera.left'), 'React snapshots must not dictate Phaser horizontal scroll');
assert(!villageScene.includes('snapshot.camera.top'), 'React snapshots must not dictate Phaser vertical scroll');
assert(villageScene.includes('phaserCameraWidth'), 'Phaser canvas must expose camera dimensions for browser regression checks');
assert(villageScene.includes('phaserCameraScrollX'), 'Phaser canvas must expose horizontal camera scroll for letterbox diagnostics');
assert(villageScene.includes('phaserCameraScrollY'), 'Phaser canvas must expose vertical camera scroll for letterbox diagnostics');
assert(villageScene.includes('phaserMapDisplayWidth'), 'Phaser canvas must expose rendered terrain dimensions for browser regression checks');
assert(villageScene.includes('phaserWorldWidth'), 'Phaser canvas must expose requested world dimensions beside the rendered terrain size');
assert(villageScene.includes('phaserCameraDeadZoneWidth'), 'Browser diagnostics must expose the camera dead-zone width');
assert(villageScene.includes('phaserCameraMoved'), 'Browser diagnostics must report whether the latest player step moved the camera');
assert(villageScene.includes('if (cameraViewChanged)'), 'Camera telemetry must emit only when zoom or scroll actually changes');
assert(villageScene.includes('private cameraScrollX = 0'), 'FarmVillageScene must own stable camera scroll instead of reading Phaser frame corrections back into domain state');
assert(/export function getFitCameraZoom/.test(cameraController), 'Camera controller must expose deterministic fit zoom');
assert(/export function updateDeadZoneCamera/.test(cameraController), 'Camera controller must expose deterministic dead-zone updates');
assert(cameraController.includes('Math.round(value * zoom) / zoom'), 'Camera scroll must align to physical pixels');
assert(cameraController.includes('moved: false'), 'Camera controller must preserve a perfectly stable scroll inside the dead zone');
const cameraBase = updateDeadZoneCamera({
  canvasWidth: 1120,
  canvasHeight: 900,
  worldWidth: 1024,
  worldHeight: 704,
  targetX: 512,
  targetY: 352,
  previousScrollX: 0,
  previousScrollY: 0,
  initialized: false,
});
const cameraInsideDeadZone = updateDeadZoneCamera({
  canvasWidth: 1120,
  canvasHeight: 900,
  worldWidth: 1024,
  worldHeight: 704,
  targetX: 528,
  targetY: 352,
  previousScrollX: cameraBase.scrollX,
  previousScrollY: cameraBase.scrollY,
  initialized: true,
});
const cameraOutsideDeadZone = updateDeadZoneCamera({
  canvasWidth: 1120,
  canvasHeight: 900,
  worldWidth: 1024,
  worldHeight: 704,
  targetX: 900,
  targetY: 352,
  previousScrollX: cameraBase.scrollX,
  previousScrollY: cameraBase.scrollY,
  initialized: true,
});
assert(Math.abs(cameraBase.zoom - getFitCameraZoom(1120, 900, 1024, 704)) < 1e-9, 'Camera controller must use fit zoom');
assert(cameraBase.visibleWidth === 1024 && cameraBase.visibleHeight === 704, 'Fit zoom must keep the entire region inside the canvas');
assert(!cameraInsideDeadZone.moved, 'Player movement must keep the fit-centered camera perfectly still');
assert(cameraInsideDeadZone.scrollX === cameraBase.scrollX && cameraInsideDeadZone.scrollY === cameraBase.scrollY, 'Fit-center stability must preserve exact camera coordinates');
assert(!cameraOutsideDeadZone.moved && cameraOutsideDeadZone.scrollX === cameraBase.scrollX, 'A region that fits the canvas must never scroll as the player crosses it');
assert(cameraOutsideDeadZone.visibleWidth === 1024, 'The whole region width must stay visible so edge buildings are never cropped');
assert(Math.abs(cameraOutsideDeadZone.scrollX * cameraOutsideDeadZone.zoom - Math.round(cameraOutsideDeadZone.scrollX * cameraOutsideDeadZone.zoom)) < 1e-9, 'Camera scroll must align to a physical pixel');

const mobileInput = {
  compactViewport: true,
  canvasWidth: 390, canvasHeight: 652, worldWidth: 1024, worldHeight: 704,
  targetX: 512, targetY: 352, previousScrollX: 0, previousScrollY: 0, initialized: false,
};
const narrowDesktop = updateDeadZoneCamera({ ...mobileInput, canvasWidth: 524, canvasHeight: 390, compactViewport: false });
assert(narrowDesktop.zoom === getFitCameraZoom(524, 390, 1024, 704), 'An 844px window with a 320px rail must stay in desktop fit mode');
for (const [canvasWidth, canvasHeight] of [[390, 652], [390, 576], [320, 568], [620, 700], [390, 844], [391, 853]]) {
  const input = { ...mobileInput, canvasWidth, canvasHeight };
  const base = updateDeadZoneCamera(input);
  const label = `${canvasWidth}x${canvasHeight}`;
  assert(base.zoom === Math.max(1, canvasWidth / input.worldWidth, canvasHeight / input.worldHeight), `${label}: mobile must use native tile size or cover zoom`);
  assert(32 * base.zoom >= 32, `${label}: a logical tile must occupy at least 32 screen pixels`);
  assert(input.worldWidth * base.zoom >= canvasWidth && input.worldHeight * base.zoom >= canvasHeight, `${label}: mobile terrain must cover the canvas`);
  const followInput = { ...input, previousScrollX: base.scrollX, previousScrollY: base.scrollY, initialized: true };
  const inside = updateDeadZoneCamera({ ...followInput, targetX: base.scrollX + base.visibleWidth / 2 + 16, targetY: base.scrollY + base.visibleHeight / 2 });
  assert(!inside.moved && inside.scrollX === base.scrollX && inside.scrollY === base.scrollY, `${label}: movement inside the dead zone must not move the camera`);
  const outside = updateDeadZoneCamera({ ...followInput, targetX: base.scrollX + base.visibleWidth, targetY: base.scrollY + base.visibleHeight });
  assert(outside.moved && outside.scrollX > base.scrollX, `${label}: crossing the dead zone must follow the player horizontally`);
  if (input.worldHeight - base.visibleHeight > 1e-9) assert(outside.scrollY > base.scrollY, `${label}: crossing the vertical dead zone must follow the player`);
  for (const initialized of [false, true]) {
    for (const target of [-100, 2000]) {
      const edge = updateDeadZoneCamera({ ...followInput, targetX: target, targetY: target, initialized });
      assert(edge.scrollX >= 0 && edge.scrollX <= input.worldWidth - edge.visibleWidth + 1e-9, `${label}: horizontal bounds must survive pixel rounding`);
      assert(edge.scrollY >= 0 && edge.scrollY <= input.worldHeight - edge.visibleHeight + 1e-9, `${label}: vertical bounds must survive pixel rounding`);
      for (const scroll of [edge.scrollX, edge.scrollY]) {
        assert(Math.abs(scroll * edge.zoom - Math.round(scroll * edge.zoom)) < 1e-9, `${label}: bounded scroll must align to a screen pixel`);
      }
    }
  }
}
for (const [canvasWidth, canvasHeight] of [[390, 844], [621, 652], [844, 390], [1120, 900], [1920, 1080]]) {
  const input = { ...mobileInput, compactViewport: false, canvasWidth, canvasHeight, previousScrollX: 400, previousScrollY: 52, initialized: true };
  const overview = updateDeadZoneCamera(input);
  assert(overview.zoom === Math.min(canvasWidth / input.worldWidth, canvasHeight / input.worldHeight), `${canvasWidth}px: overview must fit both axes`);
  assert(overview.visibleWidth === input.worldWidth && overview.visibleHeight === input.worldHeight, `${canvasWidth}px: resizing must keep the whole region visible`);
  const left = -overview.scrollX * overview.zoom;
  const top = -overview.scrollY * overview.zoom;
  assert(Math.abs(2 * left + input.worldWidth * overview.zoom - canvasWidth) < 1e-9, `${canvasWidth}px: left and right margins must match`);
  assert(Math.abs(2 * top + input.worldHeight * overview.zoom - canvasHeight) < 1e-9, `${canvasWidth}px: top and bottom margins must match`);
  const movedPlayer = updateDeadZoneCamera({ ...input, previousScrollX: overview.scrollX, previousScrollY: overview.scrollY, targetX: 1000, targetY: 680 });
  assert(!movedPlayer.moved && movedPlayer.scrollX === overview.scrollX && movedPlayer.scrollY === overview.scrollY, `${canvasWidth}px: walking across the map must leave the overview fixed`);
}

// Execute the real scene methods with a small engine boundary double; Phaser's
// full browser renderer is not needed to verify zoom ownership or interpolation.
const sceneModule = {};
// The render projection must leave saved grid coordinates and other regions untouched.
const logicalVillage = { region: 'farm-village', isometric: true, worldWidth: 1024, worldHeight: 704,
  player: { id: 'player', asset: 'farmer', x: 24, y: 24, width: 48, height: 64, depth: 25 },
  entities: [], effects: [], fences: [], animals: [], hints: [
    { id: 'plot-hint', x: 32, y: 64, width: 32, height: 32, depth: 99, tone: 'nearby' },
  ], plots: [{ id: 'bed', ground: { id: 'soil', asset: 'earth', x: 32, y: 64, width: 32, height: 32, depth: 20 } }],
};
const projectedVillage = villageProjection.projectVillageSnapshot(logicalVillage);
const tileFoot = villageProjection.projectVillagePoint(48, 80, 704);
const projectedSoil = projectedVillage.plots[0].ground;
assert(projectedSoil.width === 64 && projectedSoil.height === 32, 'Farm soil must occupy a 64×32 projected diamond');
assert(projectedSoil.x + 32 === tileFoot.x && projectedSoil.y + 16 === tileFoot.y, 'Soil must stay centered on its logical grid tile');
assert(projectedVillage.player.x + 24 === tileFoot.x && projectedVillage.player.y + 56 === tileFoot.y, 'Visible player feet must coincide with the tile center');
assert(projectedVillage.hints[0].corners.length === 4 && projectedVillage.hints[0].corners[0].y === projectedSoil.y, 'Action hints must follow the same ground plane');
assert(logicalVillage.player.x === 24 && logicalVillage.worldWidth === 1024, 'Rendering may not mutate logical save coordinates');
const logicalForest = { ...logicalVillage, region: 'whisper-forest' };
assert(villageProjection.projectVillageSnapshot(logicalForest) === logicalForest, 'Other regions retain their own projection');
const stall = { id: 'entity-market', asset: 'code-village:building:market-stall', x: 640, y: 96, width: 128, height: 128, depth: 80 };
const marketView = villageProjection.projectVillageSnapshot({ ...logicalVillage, entities: [stall],
  hints: [{ ...stall, id: 'nearby-market', tone: 'nearby', label: 'E' }] });
assert(marketView.hints[0].labelAt.x === marketView.entities[0].x + marketView.entities[0].width / 2,
  'The interaction label must be centered on the upright stall, not behind its isometric footprint');
assert(marketView.hints[0].width === 32 && marketView.hints[0].height === 16,
  'The market should mark its doorstep without outlining the entire property');
const sceneImages = [];
// The north lip of the painted pond is below the middle of logical row 13.
const bankCast = Object.freeze({ id: 'north', bobberX: 15, bobberY: 13 });
const painted = villagePond.pondFloat(bankCast);
assert(painted.id === bankCast.id && painted.bobberY * 16 + 8 === 228,
  'The float must clear the north reeds without changing the logical target');
const openWater = villagePond.pondFloat({ id: 'centre', bobberX: 14, bobberY: 15 });
assert(openWater.bobberX === 14 && openWater.bobberY === 15, 'Open-water casts retain their cell centres');
const phaserStub = {
  Scene: class {},
  Math: { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } },
  Geom: { Intersects: { RectangleToRectangle: (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y } },
  Textures: { FilterMode: { NEAREST: 'nearest' } },
};
const sceneDependencies = {
  phaser: { default: phaserStub },
  '../bridge': { getPhaserTextureKey: (asset) => asset },
  '../cameraController': { getFitCameraZoom, updateDeadZoneCamera },
  '../worldRegions': { PHASER_TILE_SIZE: 32 },
  '../../movementInput': movementInput,
  '../../treeCanopy': treeCanopy,
  '../../villagePond': villagePond,
  '../villageWindLayer': {},
  '../../isometricVillage': villageProjection,
  '../../codeBarn': codeBarn,
  '../../codeVillage/source': {isCodeVillageAsset:asset=>asset.startsWith('code-village:')},
  '../../codeVillage/registry': {},
  '../../codeVillage/art': {},
};
runInNewContext(ts.transpileModule(villageScene, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: false },
}).outputText, {
  exports: sceneModule,
  Image: class { constructor() { sceneImages.push(this); } },
  require: (id) => {
    if (!(id in sceneDependencies)) throw new Error(`Unexpected scene test dependency: ${id}`);
    return sceneDependencies[id];
  },
});
for (const canvasHeight of [652, 576, 844]) {
  let reportedCamera;
  const scene = new sceneModule.WorldScene({ emitCameraState: (state) => { reportedCamera = state; } });
  const camera = {
    setViewport(_x, _y, width, height) { Object.assign(this, { width, height }); },
    setOrigin(x, y) { Object.assign(this, { originX: x, originY: y }); },
    setBounds() { this.useBounds = true; },
    setZoom(zoom) { this.zoom = zoom; },
    setScroll(scrollX, scrollY) { Object.assign(this, { scrollX, scrollY }); },
  };
  scene.game = { canvas: { width: 390, height: canvasHeight, dataset: {} } };
  scene.cameras = { main: camera };
  const snapshot = { compactViewport: true, worldWidth: 1024, worldHeight: 704, player: { x: 496, y: 320, width: 32, height: 40 } };
  scene.syncCameraViewport(snapshot);
  const expected = updateDeadZoneCamera({ ...mobileInput, canvasHeight });
  assert(camera.zoom === expected.zoom && reportedCamera.zoom === camera.zoom, `390x${canvasHeight}: scene render and telemetry must use the controller zoom`);
  // Phaser's centered projection offsets worldView from its raw scroll at zoom != 1.
  const viewX = camera.scrollX + camera.width / 2 - camera.width / (2 * camera.zoom);
  const viewY = camera.scrollY + camera.height / 2 - camera.height / (2 * camera.zoom);
  assert(Math.abs(viewX - expected.scrollX) < 1e-9 && Math.abs(viewY - expected.scrollY) < 1e-9, `390x${canvasHeight}: the rendered viewport must follow the controller's world coordinates`);
  assert(scene.game.canvas.dataset.phaserCameraMode !== 'fit-center', `390x${canvasHeight}: mobile diagnostics must identify the following camera`);
  scene.syncCameraViewport({ ...snapshot, compactViewport: false });
  assert(!camera.useBounds, 'Follow bounds must not clamp the centered overview after switching regions');
  const originX = camera.scrollX + camera.width / 2 - camera.width / (2 * camera.zoom);
  const originY = camera.scrollY + camera.height / 2 - camera.height / (2 * camera.zoom);
  assert(Math.abs(originX - reportedCamera.scrollX) < 1e-9 && Math.abs(originY - reportedCamera.scrollY) < 1e-9,
    `390x${canvasHeight}: Phaser and HUD overlays must agree on the overview origin including the letterbox`);
  scene.syncCameraViewport(snapshot);
  assert(camera.useBounds, 'Returning to a follow scene restores its bounds');
}

const motionScene = new sceneModule.WorldScene({});
const movementIntents = [];
const inputState = { inputEnabled: true };
const inputScene = new sceneModule.WorldScene({
  getSnapshot: () => inputState,
  emitInputIntent: (intent) => movementIntents.push(intent),
});
// Texture loading may leave the last painted scene one commit behind the controls.
inputScene.snapshot = { inputEnabled: false };
inputScene.cameras = { main: {} };
inputScene.time = { now: 1000 };
inputScene.handleKeyDown({ code: 'ArrowRight', repeat: false, preventDefault() {} });
assert(movementIntents.length === 1 && movementIntents[0].direction === 'right', 'The first key press must move immediately');
inputScene.update(1140, 0);
inputScene.update(1169, 0);
assert(movementIntents.length === 1, 'A held player must wait the full calmer interval before repeating');
inputScene.update(1170, 0);
assert(movementIntents.length === 2 && movementIntents[1].direction === 'right', 'Held movement must repeat at 170ms');
inputScene.time.now = 1171;
inputScene.handleKeyDown({ code: 'ArrowDown', repeat: false, preventDefault() {} });
assert(movementIntents.length === 3 && movementIntents[2].direction === 'down', 'Turning must still respond immediately between held steps');
inputScene.time.now = 1172;
inputScene.handleKeyUp({ code: 'ArrowDown' });
assert(movementIntents.length === 4 && movementIntents[3].direction === 'right', 'Releasing a turn must immediately resume the held fallback');
inputScene.handleKeyUp({ code: 'ArrowRight' });
inputScene.update(2000, 0);
assert(movementIntents.length === 5 && movementIntents[4].type === 'stop-moving', 'Final release must stop movement without a queued extra step');

const dismissLetter = { code: 'KeyE', repeat: false, preventDefault() {} };
const tapRight = { code: 'ArrowRight', repeat: false, preventDefault() {} };
const releaseRight = { code: 'ArrowRight' };
inputState.inputEnabled = false;
inputScene.handleKeyDown(dismissLetter);
inputState.inputEnabled = true;
inputScene.handleKeyDown(tapRight);
inputScene.handleKeyDown(dismissLetter);
inputScene.handleKeyDown(tapRight);
inputScene.handleKeyUp(releaseRight);
inputScene.handleKeyUp(releaseRight);
assert(movementIntents.length === 7 && movementIntents[5].type === 'move' && movementIntents[5].direction === 'right'
    && movementIntents[6].type === 'stop-moving',
  'Replaying the keyboard queue after closing the letter must move one tile and keep the letter closed');

motionScene.cameras = { main: { worldView: { x: 500, y: 0, width: 390, height: 704 } } };
function makeMotionImage() {
  return {
    x: 100, y: 100, texture: { key: 'idle' },
    getBounds() { return { x: this.x, y: this.y, width: 32, height: 32 }; },
    setPosition(x, y) { this.x = x; this.y = y; },
    setDepth(depth) { this.depth = depth; },
  };
}
const playerImage = makeMotionImage();
const npcImage = makeMotionImage();
for (const [id, image] of [['player', playerImage], ['entity-npc', npcImage]]) {
  motionScene.spriteObjects.set(id, image);
  motionScene.spriteTargets.set(id, { x: 560, y: 100, depth: 100, smooth: true, asset: 'idle', walking: false });
}
motionScene.updateSpriteMotion(16);
assert(playerImage.x > 100 && playerImage.x < 560, 'An offscreen player must keep interpolating toward the target without snapping');
assert(npcImage.x === 100, 'Offscreen non-player sprites must retain their culling optimization');
for (let frame = 0; frame < 180; frame += 1) motionScene.updateSpriteMotion(16);
assert(playerImage.x === 560 && playerImage.y === 100, 'A player left behind by camera scroll must reach the target and settle');

// Execute the real reconciliation and follower with Hana's ordered keyposes.
const hanaFrames = [0, 1, 2, 3].map(frame => `/assets/hana-walk-v1/right-${frame}.png`);
assert(JSON.stringify(NPC_WALK_SPRITES.hana.right) === JSON.stringify(hanaFrames), 'Hana must expose four ordered right-facing keyposes');
assert(JSON.stringify(NPC_WALK_SPRITES.hana.left) === JSON.stringify(hanaFrames.map(asset => asset.replace('right', 'left'))), 'Hana must expose four ordered left-facing keyposes');
for (const direction of ['up', 'down']) {
  assert(NPC_WALK_SPRITES.hana[direction].length === 3 && NPC_WALK_SPRITES.hana[direction].every(asset => asset.includes('art-remaster-v2/')), `Hana ${direction} must retain the v2 frames`);
}
for (const direction of ['right', 'left', 'up', 'down']) {
  assert(getNpcSprite('hana', direction, 1, false) === `/assets/art-remaster-v2/runtime/npcs/hana/${direction}-1.png`, `Stopped Hana must use the existing ${direction} idle asset`);
}
assert(getNpcSprite('hana', 'right', 3, true) === hanaFrames[3], 'Moving Hana must select the distinct second passing pose');
const hanaRoute = { start: { x: 25, y: 12 }, end: { x: 26, y: 12 }, idleFacing: 'down' };
const hanaPoses = Array.from({ length: 16 }, (_, tick) => getNpcPatrolPose(hanaRoute, tick, [0, 1, 2, 3]));
assert(hanaPoses.slice(4, 8).map(pose => pose.frame).join() === '0,1,2,3' && hanaPoses.slice(12).map(pose => pose.frame).join() === '0,1,2,3', 'DOM Hana must select all four poses in order on both patrol legs');
for (const [tick, pose] of hanaPoses.entries()) {
  const original = getNpcPatrolPose(hanaRoute, tick);
  assert(pose.x === original.x && pose.y === original.y && pose.moving === original.moving && pose.facing === original.facing, `Hana tick ${tick} must preserve the route and schedule`);
  if (!pose.moving) assert(pose.frame === 1, 'Hana holds must settle to the existing idle frame');
}
assert(Array.from({ length: 4 }, (_, tick) => getNpcPatrolPose(hanaRoute, tick + 4).frame).join() === '0,1,2,1', 'Default NPC patrols must retain the three-frame ping-pong cycle');

function makeWalkScene() {
  const scene = new sceneModule.WorldScene({});
  scene.cameras = { main: { worldView: { x: 0, y: 0, width: 1024, height: 704 } } };
  scene.textures = { exists: () => true };
  scene.add = { image(x, y, key) {
    return {
      x, y, displayWidth: 48, displayHeight: 64,
      texture: { key, setFilter() {} },
      setTexture(key) { this.texture.key = key; return this; },
      setPosition(x, y) { Object.assign(this, { x, y }); return this; },
      setDisplaySize(displayWidth, displayHeight) { Object.assign(this, { displayWidth, displayHeight }); return this; },
      getBounds() { return { x: this.x, y: this.y, width: 48, height: 64 }; },
      setName() { return this; }, setOrigin() { return this; },
      setDepth(depth) { this.depth = depth; return this; }, setAlpha() { return this; }, setVisible() { return this; },
    };
  } };
  return scene;
}
const depthScene = makeWalkScene();
const depthSprite = { id:'player', asset:'idle', x:100, y:100, width:48, height:64, depth:100, moveDurationMs:280 };
depthScene.reconcileSprites([depthSprite]);
const depthImage = depthScene.spriteObjects.get('player');
depthScene.reconcileSprites([{...depthSprite,y:132,depth:110}]);
assert(depthImage.depth === 100, 'A future tile snapshot must not pull a still-behind character in front of a building');
depthScene.updateSpriteMotion(140);
assert(depthImage.y === 116 && depthImage.depth === 105, 'Depth must follow the rendered feet halfway across the tile');
depthScene.updateSpriteMotion(140);
assert(depthImage.y === 132 && depthImage.depth === 110, 'Arrival must match the logical foot depth');
depthScene.reconcileSprites([depthSprite]);
assert(depthImage.depth === 110, 'Northward movement must not jump behind a building before the sprite moves');
depthScene.updateSpriteMotion(280);
assert(depthImage.y === 100 && depthImage.depth === 100, 'Northward arrival must restore the correct depth');

const hanaScene = makeWalkScene();
const hanaSprite = { id: 'entity-farmerHana', asset: getNpcSprite('hana', 'right', 1, false), x: 100, y: 100, width: 48, height: 64, depth: 100, moveDurationMs: NPC_PATROL_TICK_MS };
hanaScene.reconcileSprites([hanaSprite]);
const hanaImage = hanaScene.spriteObjects.get(hanaSprite.id);
const seenHanaFrames = [];
for (let waypoint = 1; waypoint <= 4; waypoint++) {
  const moving = { ...hanaSprite, x: 100 + waypoint * 8, asset: hanaFrames[waypoint - 1], frames: hanaFrames };
  hanaScene.reconcileSprites([moving]);
  for (let sample = 1; sample <= 8; sample++) {
    hanaScene.updateSpriteMotion(NPC_PATROL_TICK_MS / 8);
    assert(Math.abs(hanaImage.x - (100 + (waypoint - 1) * 8 + sample)) < 1e-8, 'Hana must cover each quarter tile smoothly over the full existing interval');
    if (hanaImage.texture.key !== seenHanaFrames.at(-1)) seenHanaFrames.push(hanaImage.texture.key);
    if (sample === 4) {
      const beforeSnapshot = hanaImage.texture.key;
      hanaScene.reconcileSprites([moving]);
      assert(hanaImage.texture.key === beforeSnapshot, 'An unrelated React snapshot must not restart Hana gait or interpolation');
    }
  }
  hanaScene.updateSpriteMotion(0);
}
assert(seenHanaFrames.join() === [0, 1, 2, 3, 0].map(frame => hanaFrames[frame]).join(), 'Hana must complete exactly one ordered four-pose loop per 32px patrol leg');
hanaScene.reconcileSprites([{ ...hanaSprite, x: 132 }]);
hanaScene.updateSpriteMotion(16);
assert(hanaImage.texture.key === hanaSprite.asset && hanaScene.strideDistance.get(hanaSprite.id) === 0, 'Completed Hana motion must settle to v2 idle and reset stride');
hanaScene.reconcileSprites([{ ...hanaSprite, x: 140, asset: hanaFrames[0], frames: hanaFrames }]);
hanaScene.updateSpriteMotion(NPC_PATROL_TICK_MS * 3 / 4);
hanaScene.reconcileSprites([{ ...hanaSprite, x: 140 }]);
hanaScene.updateSpriteMotion(NPC_PATROL_TICK_MS / 8);
assert(hanaImage.texture.key === hanaSprite.asset, 'Stopping mid-interpolation must immediately remove Hana passing poses');
hanaScene.updateSpriteMotion(NPC_PATROL_TICK_MS / 8);
assert(hanaImage.x === 140 && hanaImage.texture.key === hanaSprite.asset, 'Hana must finish a pending target and remain idle');
const leftFrames = hanaFrames.map(asset => asset.replace('right', 'left'));
hanaScene.reconcileSprites([{ ...hanaSprite, x: 132, asset: leftFrames[0], frames: leftFrames }]);
hanaScene.updateSpriteMotion(NPC_PATROL_TICK_MS / 8);
assert(hanaImage.x === 139 && hanaImage.texture.key === leftFrames[0], 'Returning Hana must start with the left contact pose');

const returnFrames = [hanaImage.texture.key];
for (let sample = 0; sample < 7; sample++) {
  hanaScene.updateSpriteMotion(NPC_PATROL_TICK_MS / 8);
  if (hanaImage.texture.key !== returnFrames.at(-1)) returnFrames.push(hanaImage.texture.key);
}
for (let waypoint = 2; waypoint <= 4; waypoint++) {
  hanaScene.reconcileSprites([{ ...hanaSprite, x: 140 - waypoint * 8, asset: leftFrames[waypoint - 1], frames: leftFrames }]);
  for (let sample = 0; sample < 8; sample++) {
    hanaScene.updateSpriteMotion(NPC_PATROL_TICK_MS / 8);
    if (hanaImage.texture.key !== returnFrames.at(-1)) returnFrames.push(hanaImage.texture.key);
  }
}
assert(returnFrames.join() === [0, 1, 2, 3, 0].map(frame => leftFrames[frame]).join(), 'Left-facing Hana must also complete exactly one four-pose loop per 32px patrol leg');

const gaitScene = makeWalkScene();
for (const [id, frames, stride] of [['player', PLAYER_WALK_SPRITES.right, 10], ['entity-rancherJun', NPC_WALK_SPRITES.jun.right, 5]]) {
  const image = gaitScene.add.image(0, 0, frames[0]);
  const seen = [image.texture.key];
  for (let phase = 0; phase < 4; phase++) {
    gaitScene.advanceWalkFrame(id, image, frames, stride - 1);
    assert(image.texture.key === seen.at(-1), `${id} must hold each pose until its full ${stride}px stride is covered`);
    gaitScene.advanceWalkFrame(id, image, frames, 1);
    seen.push(image.texture.key);
  }
  assert(seen.join() === [0, 1, 2, 1, 0].map(frame => frames[frame]).join(), `${id} must retain its existing 0-1-2-1 walk cycle`);
}

assert(component.includes("'--npc-step-duration': `${NPC_PATROL_TICK_MS}ms`"), 'DOM NPC movement duration must come from the shared patrol cadence');
assert(/\.entity-farmerHana\s*\{[^}]*left var\(--npc-step-duration, 280ms\) linear, top var\(--npc-step-duration, 280ms\) linear/.test(styles), 'Hana DOM interpolation must span the shared patrol interval');

// Boot must leave generated identifiers for WorldScene, never enqueue an XHR.
const bootModule = {};
const bootFiles = [], bootFilters = [];
runInNewContext(ts.transpileModule(bootScene, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: false },
}).outputText, { exports:bootModule, require:id => id === '../bridge'
  ? {collectSnapshotAssets:() => ['map.png',codeBarn.CODE_BARN_ASSET],getPhaserTextureKey:asset=>asset}
  : sceneDependencies[id] });
const barnBoot = new bootModule.BootScene({getSnapshot:()=>({})});
barnBoot.textures = {exists:()=>false,get:key=>({setFilter(){bootFilters.push(key)}})};
barnBoot.load = {image:(key,asset)=>bootFiles.push(asset),once(){}};
barnBoot.scene = {start(){}};
barnBoot.preload(); barnBoot.create();
assert(bootFiles.join() === 'map.png' && bootFilters.join() === 'map.png', 'Boot must load/filter external assets only, not the code-barn sentinel');

// The code barn is generated once, stays on its pixel grid, and never fetches PNGs.
const barnScene = new sceneModule.WorldScene({});
const barnTextures = new Map();
let barnBuilds = 0, barnDestroyed = 0, barnRects = 0;
const imagesBeforeBarn = sceneImages.length;
barnScene.textures = { exists: key => barnTextures.has(key), get: key => barnTextures.get(key) };
barnScene.make = { graphics: () => {
  barnBuilds++;
  return {
    fillStyle() {},
    fillRect(x,y,w,h) {
      barnRects++;
      assert([x,y,w,h].every(n => Number.isInteger(n)), 'Code barn details must stay on the integer world-pixel grid');
      assert(x >= 0 && y >= 0 && w > 0 && h > 0 && x+w <= 128 && y+h <= 128, 'Code barn must stay inside its existing footprint');
    },
    generateTexture(key,width,height) {
      assert(width === 128 && height === 128, 'Code barn must use the existing power-of-two canvas');
      barnTextures.set(key,{setFilter() {}});
    },
    destroy() { barnDestroyed++; },
  };
} };
await barnScene.ensureTexture(codeBarn.CODE_BARN_ASSET);
await barnScene.ensureTexture(codeBarn.CODE_BARN_ASSET);
assert(barnBuilds === 1 && barnDestroyed === 1 && barnRects === codeBarn.CODE_BARN_RECTS.length, 'Code barn should draw once, release Graphics, and reuse the cached texture');
assert(sceneImages.length === imagesBeforeBarn, 'Code barn must not use the external image loader');

// Image events may arrive after React unmount has destroyed the texture manager.
const lateTextureScene = new sceneModule.WorldScene({});
let lateUploads = 0;
lateTextureScene.textures = {
  game: null,
  exists: () => false,
  addImage() { lateUploads++; return this.game.renderer; },
};
const lateTexturePromise = lateTextureScene.ensureTexture('delayed-sprite.png');
lateTextureScene.isDisposed = true;
let lateCallbackError;
try { sceneImages.at(-1).onload(); } catch (error) { lateCallbackError = error; }
assert(!lateCallbackError, `A late image callback must not touch a destroyed renderer: ${lateCallbackError?.message ?? ''}`);
assert(lateUploads === 0, 'Disposed scenes must never upload a late texture');
if (!lateCallbackError) {
  await lateTexturePromise;
  assert(lateTextureScene.pendingTextures.size === 0, 'Cancelled texture work must settle and release its pending entry');
}

const failedTextureScene = new sceneModule.WorldScene({});
failedTextureScene.textures = { exists: () => false, addImage() { throw new Error('GPU upload rejected'); } };
const failedTexturePromise = failedTextureScene.ensureTexture('bad-upload.png').then(() => false, error => error.message === 'GPU upload rejected');
let uploadCallbackError;
try { sceneImages.at(-1).onload(); } catch (error) { uploadCallbackError = error; }
assert(!uploadCallbackError, 'Texture upload errors must reject the promise instead of escaping the image event');
if (!uploadCallbackError) assert(await failedTexturePromise, 'Texture upload errors must reach the existing fallback error path');

assert(!bridge.includes('PhaserCameraSnapshot'), 'Camera ownership must stay inside Phaser instead of the React bridge');
assert(villageScene.includes("this.scale.off(Phaser.Scale.Events.RESIZE"), 'FarmVillageScene must remove its scale resize listener during disposal');
assert(!villageScene.includes('mapBackdrop'), 'The seasonal gutter backdrop must stay outside WebGL to avoid duplicate texture sampling');
assert(!villageScene.includes('add.tileSprite'), 'The backdrop must avoid non-power-of-two WebGL texture wrapping');
const dynamicCanvases = villageScene.match(/createCanvas\([^)]*\)/g) ?? [];
assert(dynamicCanvases.length === 1
  && dynamicCanvases[0] === "createCanvas('village-pond', POND.width, POND.height)"
  && villagePond.POND.width * villagePond.POND.height <= 8000,
  'Only the small pond overlay may upload a dynamic canvas. The backdrop must stay static');

assert(host.includes('gameRef'), 'React host must guard a single Phaser.Game instance');
assert(host.includes('game.destroy(true)'), 'React host must destroy Phaser cleanly during unmount/StrictMode replay');
assert(host.includes('createPhaserGame'), 'React host must create Phaser through the shared config factory');
assert(host.includes('ResizeObserver'), 'React host must observe CSS-driven viewport size changes');
assert(host.includes('.scale.resize(width, height)'), 'React host must resize the Phaser renderer when adaptive HUD dimensions change');
assert(host.includes('.renderer.resize(width, height)'), 'React host must repair a stale WebGL drawing buffer after CSS-driven layout changes');
assert(/activeGame\.scale\.resize\(width, height\);\s*activeGame\.renderer\.resize\(width, height\);/.test(host), 'React host must refresh the GPU viewport even when Phaser already reports the target dimensions');
assert(host.includes('phaserRendererWidth'), 'React host must expose renderer dimensions for browser regression checks');
assert(host.includes('resizeObserver?.disconnect()'), 'React host must disconnect its resize observer during cleanup');
assert(host.includes('data-phaser-host="outdoor-world"'), 'React host must expose a browser-testable outdoor-world marker');
assert(host.includes('webglcontextlost'), 'React host must leave Phaser when the WebGL context is lost');
assert(host.includes('errorRef.current'), 'React host must report initialization and runtime failures to the game shell');
assert(!host.includes('backgroundImage'), 'React host must not paste a duplicate seasonal map behind the canvas');

assert(component.includes("from './game/PhaserGameHost'"), 'The game shell must integrate PhaserGameHost');
assert(component.includes('parseGameRenderer'), 'The renderer query parameter must have an explicit parser');
assert(component.includes("searchParams.get('renderer')"), 'Renderer selection must support ?renderer=dom and ?renderer=phaser');
assert(component.includes('data-game-renderer={effectiveRenderer}'), 'Root diagnostics must expose the effective renderer');
assert(component.includes('data-phaser-fallback='), 'Root diagnostics must expose safe Phaser fallback state');
assert(component.includes('setPhaserFallback'), 'Phaser failures must switch the game shell back to its DOM renderer');
assert(component.includes('<PhaserGameHost'), 'Farm Village must mount the Phaser canvas host');
assert(component.includes('data-map-renderer="single-generated-map-image"'), 'The original DOM renderer must remain available for regression comparison');
assert(component.includes('handleGameInputIntent'), 'Keyboard and touch controls must converge on one typed input handler');
assert(component.includes("if (intent.type === 'move') movePlayerRef.current(intent.direction)"), 'Phaser movement must reuse the existing React movement and collision path');
assert(component.includes('resolveMovementKeyRelease'), 'DOM movement must immediately reuse an older held direction when the active key is released.');
assert(villageScene.includes('resolveMovementKeyRelease'), 'Phaser movement must immediately reuse an older held direction when the active key is released.');
assert(/<TouchControls\b[^>]*\bdisabled=\{!gameplayInputEnabled \|\| \(usePhaserOutdoor && !phaserReady\)\}/.test(component), 'The held D-pad must respect both the shared input gate and renderer readiness');
assert(component.includes("onMove={direction => handleGameInputIntent({ type: 'move', direction })}"), 'Held mobile movement must use the same input bridge as the keyboard');
assert(component.includes("onStop={() => handleGameInputIntent({ type: 'stop-moving' })}"), 'Releasing the mobile D-pad must stop walking through the shared input bridge');
assert(/window\.setInterval\(\(\) => \{\s*if \(heading\.current\) callbacks\.current\.onMove\(heading\.current\);\s*\}, MOVE_INTERVAL_MS\)/.test(touchControls), 'A held or sliding thumb must repeat its current direction at the existing movement cadence');
assert(touchControls.includes('onPointerMove={steer}') && touchControls.includes('heading.current = next.direction'), 'Sliding across the D-pad must redirect held movement');
assert(touchControls.includes('setPointerCapture(event.pointerId)'), 'Held mobile movement must capture its active pointer');
assert(touchControls.includes('onPointerUp={release}') && touchControls.includes('onPointerCancel={release}') && touchControls.includes('onLostPointerCapture={release}'), 'Release, cancellation, and lost pointer capture must stop held movement');
assert(touchControls.includes('if (pointer.current === event.pointerId) stop()'), 'Only the active pointer may release held movement');
assert(/const stop = useCallback\([\s\S]*?window\.clearInterval\(timer\.current\)[\s\S]*?timer\.current = null;[\s\S]*?pointer\.current = null;[\s\S]*?callbacks\.current\.onStop\(\)/.test(touchControls), 'Stopping held movement must clear the timer, pointer, and walking state');
assert(touchControls.includes('if (disabled) stop()'), 'Opening an input-blocking overlay must stop held mobile movement');
const touchCleanup = touchControls.match(/return \(\) => \{([\s\S]*?)\};/)?.[1] ?? '';
assert(touchCleanup.includes('window.clearInterval(timer.current)'), 'Unmounting TouchControls must clear its movement timer');
for (const event of ['blur', 'pagehide']) {
  assert(touchControls.includes(`window.addEventListener('${event}', stop)`) && touchCleanup.includes(`window.removeEventListener('${event}', stop)`), `TouchControls must stop on ${event} and remove the listener on unmount`);
}
assert(component.includes('isBlockedByEntity(nextX, nextY'), 'The existing entity and terrain collision guard must remain authoritative');
assert(component.includes('getPhaserWorldRegion(currentRegion, seasonState.season)'), 'Outdoor Phaser snapshots must select the active region and seasonal map');
assert(!component.includes('camera: {'), 'MossbellFarmGame must not calculate Phaser camera state');
for (const storageMarker of [
  'data-farm-storage-key',
  'data-fishing-storage-key',
  'data-village-life-storage-key',
  'data-open-world-storage-key',
  'data-foraging-storage-key',
  'data-season-storage-key',
  'data-weather-storage-key',
  'data-story-storage-key',
]) {
  assert(component.includes(storageMarker), `Existing persistence marker must remain available: ${storageMarker}`);
}

assert(styles.includes('.phaser-game-host'), 'Phaser host layout styles are required');
assert(styles.includes('.phaser-game-host canvas'), 'Phaser canvas must explicitly fill the game viewport');
assert(styles.includes('image-rendering: pixelated'), 'Pixel-art rendering must remain enabled in CSS');
assert((scripts.test ?? '').includes('test-phaser-renderer.mjs'), 'npm test must include the Phaser renderer regression test');

if (failures.length > 0) {
  console.error('Phaser renderer migration test failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log('phaser renderer test passed: typed bridge, one runtime, pixel config, renderer switch, safe fallback, and DOM parity path');
