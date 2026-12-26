import Phaser from 'phaser';
import {
  PhaserBridge,
  collectSnapshotAssets,
  getPhaserTextureKey,
  type PhaserDirection,
  type PhaserHintSnapshot,
  type PhaserSpriteSnapshot,
  type PhaserWorldSnapshot,
} from '../bridge';
import { updateDeadZoneCamera } from '../cameraController';
import { PHASER_TILE_SIZE } from '../worldRegions';
import { createPondPainter, POND } from '../../villagePond';
import { makeGrove } from '../villageWindLayer';
import { CANOPY_FADE_MS, getTreeCanopyAlpha, OCCLUDED_CANOPY_ALPHA } from '../../treeCanopy';
import { getVillageProjectionSize, paintVillagePlane, projectVillageSnapshot } from '../../isometricVillage';
import { CODE_BARN_ASSET, CODE_BARN_SIZE, drawCodeBarn } from '../../codeBarn';
import { isCodeVillageAsset } from '../../codeVillage/source';
import { getCodeVillageArt } from '../../codeVillage/registry';
import { drawPixelArt } from '../../codeVillage/art';
import {
  MOVE_INTERVAL_MS,
  shouldUseNativeKeyboard,
  getActiveMovementDirection,
  isMoveStepDue,
  pressMovementKey,
  resolveMovementKeyRelease,
  type HeldMovementKey,
} from '../../movementInput';

// Phaser snapshots use the world-region grid directly, so follower speed must
// use the same 32px tile unit as each logical movement step.
// The sprite trails the logical position on purpose. Travelling a tile in exactly
// MOVE_INTERVAL_MS meant it arrived and then sat still until the next snapshot,
// so every wobble in React's render timing showed up as a dead stop — and the
// walk cycle froze in the same gaps. Pacing a tile over FOLLOW_LAG intervals
// leaves roughly one tile of travel always pending, so the walk never stalls.
//
// Measured by simulating this follower against jittered snapshot arrivals
// (60fps, one target per interval): at lag 1.0 the sprite is idle 2.8% of frames
// with +-25ms of jitter and 5.9% at +-60ms; at 1.25 it is 0% across all of them.
// The catch-up term bounds the trail as the shared movement cadence changes.
// Removing that trail entirely needs continuous pixel movement, not a bigger lag.
const SPRITE_FOLLOW_LAG = 1.25;
const BASE_SPRITE_SPEED_PX_PER_MS = PHASER_TILE_SIZE / (MOVE_INTERVAL_MS * SPRITE_FOLLOW_LAG);
// Catch-up: speed scales with how far behind the sprite is, so the trail settles
// at a bounded lag instead of drifting when snapshots arrive late.
const MAX_INTERPOLATED_DISTANCE = 40;
// Walk-cycle animation: advance one frame per STRIDE_PX travelled, looping
// 0-1-2-1 so the passing pose is hit on both the out and return strides.
const WALK_STRIDE_PX = 10;
const NPC_WALK_STRIDE_PX = 5;
// Four ordered NPC poses cover one complete 32px patrol leg.
const ORDERED_NPC_WALK_STRIDE_PX = 8;
const WALK_CYCLE = [0, 1, 2, 1];
const DIRECTION_BY_CODE: Record<string, PhaserDirection | undefined> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

type SpriteMotionTarget = {
  x: number;
  y: number;
  depth: number;
  smooth: boolean;
  asset: string;
  walking: boolean;
  frames?: string[];
  idleAsset?: string;
  speedPxPerMs?: number;
  // Accepted snapshot destinations, in order, for the code-village renderer.
  waypoints?: SpriteMotionTarget[];
};

const SPRITE_POSITION_EPSILON = 0.01;

export class WorldScene extends Phaser.Scene {
  private snapshot: PhaserWorldSnapshot | null = null;
  private unsubscribeSnapshot: (() => void) | null = null;
  private readonly pendingTextures = new Map<string, Promise<void>>();
  private readonly spriteObjects = new Map<string, Phaser.GameObjects.Image>();
  private readonly shadowObjects = new Map<string, Phaser.GameObjects.Ellipse>();
  private canopies: PhaserSpriteSnapshot[] = [];
  private readonly spriteTargets = new Map<string, SpriteMotionTarget>();
  private readonly strideDistance = new Map<string, number>();
  private readonly hintObjects = new Map<string, Phaser.GameObjects.GameObject[]>();
  private readonly hintSignatures = new Map<string, string>();
  private mapImage: Phaser.GameObjects.Image | null = null;
  private grove?: ReturnType<typeof makeGrove>;
  private pond?: {
    map: string;
    image: Phaser.GameObjects.Image;
    texture: Phaser.Textures.CanvasTexture;
    paint: ReturnType<typeof createPondPainter>;
  };
  private pressedDirections: HeldMovementKey[] = [];
  private readonly seenKeyboardEvents = new WeakSet<KeyboardEvent>();
  private lastMoveAt = 0;
  private readonly handleWindowResize = () => this.clearMovement();
  private renderSequence = 0;
  private isDisposed = false;
  private cameraInitialized = false;
  private cameraMoveCount = 0;
  private cameraScrollX = 0;
  private cameraScrollY = 0;
  private cameraZoom = 0;
  private activeRegion: PhaserWorldSnapshot['region'] | null = null;
  private regionChangeCount = 0;
  private transitionSignature = '';

  constructor(private readonly bridge: PhaserBridge) {
    super('WorldScene');
  }

  create() {
    this.cameras.main.roundPixels = true;
    this.snapshot = this.bridge.getSnapshot();
    this.unsubscribeSnapshot = this.bridge.subscribeSnapshot((snapshot) => {
      if (!snapshot.inputEnabled) this.clearMovement();
      void this.applySnapshot(snapshot);
    });

    this.input.keyboard?.on('keydown', this.handleKeyDown, this);
    this.input.keyboard?.on('keyup', this.handleKeyUp, this);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleScaleResize, this);
    window.addEventListener('resize', this.handleWindowResize);
    this.game.events.on(Phaser.Core.Events.BLUR, this.clearMovement, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.disposeScene, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.disposeScene, this);

    if (this.snapshot) void this.applySnapshot(this.snapshot);
    const renderer = this.game.renderer.type === Phaser.WEBGL ? 'webgl' : 'canvas';
    this.bridge.emitRuntimeState({ status: 'ready', renderer });
  }

  update(time: number, delta: number) {
    if (this.snapshot?.pond && this.pond?.paint(time, this.snapshot.pond)) this.pond.texture.refresh();
    this.updateSpriteMotion(delta);
    if (this.snapshot) this.grove?.update(time, this.snapshot, this.spriteObjects);
    this.updateCanopyOpacity(delta);
    if (this.snapshot?.compactViewport && (this.snapshot.codeVillage || this.snapshot.groundedMovement || this.snapshot.isometric || this.spriteObjects.has(this.snapshot.player.id))) this.syncCameraViewport(this.snapshot);
    if (!this.bridge.getSnapshot()?.inputEnabled) {
      if (this.pressedDirections.length > 0) this.clearMovement();
      return;
    }
    const direction = getActiveMovementDirection(this.pressedDirections);
    if (direction && isMoveStepDue(time, this.lastMoveAt)) {
      this.bridge.emitInputIntent({ type: 'move', direction });
      this.lastMoveAt = time;
    }
  }

  // Phaser can replay native events already seen in this frame when another key arrives.
  private firstDelivery(event: KeyboardEvent) {
    if (this.seenKeyboardEvents.has(event)) return false;
    this.seenKeyboardEvents.add(event);
    return true;
  }

  private handleKeyDown(event: KeyboardEvent) {
    if (!this.firstDelivery(event)) return;
    if (!this.bridge.getSnapshot()?.inputEnabled) return;
    if (shouldUseNativeKeyboard(event.code, event.target as HTMLElement | null)) return;
    const direction = DIRECTION_BY_CODE[event.code];
    if (direction) {
      event.preventDefault();
      if (event.repeat) return;
      this.pressedDirections = pressMovementKey(this.pressedDirections, { code: event.code, direction });
      this.bridge.emitInputIntent({ type: 'move', direction });
      this.lastMoveAt = this.time.now;
      return;
    }

    if (event.repeat) return;
    if (event.code === 'KeyE') {
      event.preventDefault();
      this.bridge.emitInputIntent({ type: 'interact' });
      return;
    }

    const tool = {
      Digit1: 'hoe',
      Digit2: 'seeds',
      Digit3: 'watering-can',
      Digit4: 'fishing-rod',
      Digit5: 'pickaxe',
      Digit6: 'fence-hammer',
    }[event.code] as 'hoe' | 'seeds' | 'watering-can' | 'fishing-rod' | 'pickaxe' | 'fence-hammer' | undefined;
    if (tool) {
      event.preventDefault();
      this.bridge.emitInputIntent({ type: 'select-tool', tool });
    }
  }

  private handleKeyUp(event: KeyboardEvent) {
    if (!this.firstDelivery(event)) return;
    const direction = DIRECTION_BY_CODE[event.code];
    if (!direction) return;
    const release = resolveMovementKeyRelease(this.pressedDirections, event.code);
    this.pressedDirections = release.keys;
    if (release.shouldMoveImmediately && release.activeDirection) {
      this.bridge.emitInputIntent({ type: 'move', direction: release.activeDirection });
      this.lastMoveAt = this.time.now;
      return;
    }

    if (release.keys.length === 0) this.bridge.emitInputIntent({ type: 'stop-moving' });
  }

  private clearMovement() {
    if (this.pressedDirections.length > 0) this.bridge.emitInputIntent({ type: 'stop-moving' });
    this.pressedDirections = [];
    this.lastMoveAt = 0;
  }

  private async applySnapshot(snapshot: PhaserWorldSnapshot) {
    const sequence = ++this.renderSequence;
    try {
      const view = snapshot.isometric ? projectVillageSnapshot(snapshot) : snapshot;
      await Promise.all(collectSnapshotAssets(view).map((asset) => this.ensureTexture(asset)));
      if (this.isDisposed || sequence !== this.renderSequence) return;
      if (this.activeRegion !== snapshot.region) this.resetRegionState(snapshot.region);
      if (view !== snapshot) {
        view.mapAsset = this.getGroundTexture(snapshot.mapAsset, snapshot.worldWidth, snapshot.worldHeight, true);
        for (const surface of [...view.plots.map(plot => plot.ground), ...view.effects, ...view.fences]) {
          if (surface.groundPlane) surface.asset = this.getGroundTexture(surface.asset, surface.groundPlane.width, surface.groundPlane.height, false);
        }
      }
      this.game.canvas.dataset.phaserProjection = view !== snapshot ? 'isometric' : 'orthographic';
      this.snapshot = view;
      this.reconcileRegionTransition(view);
      this.renderWorld(view);
    } catch (error) {
      if (this.isDisposed) return;
      const message = error instanceof Error ? error.message : 'Unknown Phaser texture error.';
      this.bridge.emitRuntimeState({ status: 'error', message });
    }
  }

  private resetRegionState(nextRegion: PhaserWorldSnapshot['region']) {
    if (this.activeRegion !== null) this.regionChangeCount += 1;
    this.clearMovement();
    this.spriteObjects.forEach((image) => image.destroy());
    this.spriteObjects.clear();
    this.shadowObjects.forEach((shadow) => shadow.destroy());
    this.shadowObjects.clear();
    this.spriteTargets.clear();
    this.strideDistance.clear();
    this.hintObjects.forEach((_objects, id) => this.destroyHint(id));
    this.cameraInitialized = false;
    this.cameraScrollX = 0;
    this.cameraScrollY = 0;
    this.activeRegion = nextRegion;

    const canvas = this.game.canvas;
    canvas.dataset.phaserActiveRegion = nextRegion;
    canvas.dataset.phaserRegionChangeCount = String(this.regionChangeCount);
    canvas.dataset.phaserScene = 'WorldScene';
  }

  private reconcileRegionTransition(snapshot: PhaserWorldSnapshot) {
    const transition = snapshot.transition;
    const signature = transition ? `${transition.id}:${transition.phase}` : 'idle';
    if (signature === this.transitionSignature) return;
    this.transitionSignature = signature;

    const camera = this.cameras.main;
    const canvas = this.game.canvas;
    canvas.dataset.phaserTransition = transition ? `${transition.from}->${transition.to}` : 'idle';
    canvas.dataset.phaserTransitionPhase = transition?.phase ?? 'idle';
    if (!transition) return;

    const durationMs = transition.durationMs ?? 360;
    camera.fadeEffect.reset();
    if (transition.phase === 'out') camera.fadeOut(durationMs, 18, 13, 9);
    else camera.fadeIn(durationMs, 18, 13, 9);
  }

  private ensureTexture(asset: string) {
    if (this.isDisposed) return Promise.resolve();
    const key = getPhaserTextureKey(asset);
    if (this.textures.exists(key)) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
      return Promise.resolve();
    }

    const existing = this.pendingTextures.get(key);
    if (existing) return existing;

    if (isCodeVillageAsset(asset)) {
      const graphics = this.make.graphics({x:0,y:0},false);
      try {
        const art=getCodeVillageArt(asset);
        drawPixelArt(graphics,art,1);
        graphics.generateTexture(key,art.width,art.height);
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
        return Promise.resolve();
      } catch(error) {return Promise.reject(error);}
      finally {graphics.destroy();}
    }

    if (asset === CODE_BARN_ASSET) {
      const graphics = this.make.graphics({ x: 0, y: 0 }, false);
      try {
        drawCodeBarn(graphics);
        graphics.generateTexture(key, CODE_BARN_SIZE, CODE_BARN_SIZE);
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
        return Promise.resolve();
      } catch (error) {
        return Promise.reject(error);
      } finally {
        graphics.destroy();
      }
    }

    const pending = new Promise<void>((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => {
        if (this.isDisposed) { resolve(); return; }
        try {
          if (!this.textures.exists(key)) {
            const texture = this.textures.addImage(key, image);
            texture?.setFilter(Phaser.Textures.FilterMode.NEAREST);
          }
          resolve();
        } catch (error) {
          reject(error);
        }
      };
      image.onerror = () => this.isDisposed ? resolve() : reject(new Error(`Could not load pixel asset: ${image.src}`));
      image.src = asset;
    }).finally(() => this.pendingTextures.delete(key));

    this.pendingTextures.set(key, pending);
    return pending;
  }

  private getGroundTexture(asset: string, width: number, height: number, isMap: boolean) {
    const projectedAsset = `village-plane:${isMap ? 'map' : 'tile'}:${width}x${height}:${asset}`;
    const key = getPhaserTextureKey(projectedAsset);
    if (this.textures.exists(key)) return projectedAsset;
    const size = isMap ? getVillageProjectionSize(width, height) : { width: width + height, height: (width + height) / 2 };
    // The source map is authored at 16px per 32px game tile. Rasterising at
    // native pixel density also keeps the expanded island inside texture limits.
    const scale = isMap ? 0.5 : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(size.width * scale);
    canvas.height = Math.ceil(size.height * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error(`Could not prepare village terrain: ${asset}`);
    const source = this.textures.get(getPhaserTextureKey(asset)).getSourceImage() as CanvasImageSource;
    paintVillagePlane(context, source, width, height, isMap, scale);
    const texture = this.textures.addCanvas(key, canvas);
    if (!texture) throw new Error(`Could not register village terrain: ${asset}`);
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return projectedAsset;
  }

  private renderWorld(snapshot: PhaserWorldSnapshot) {
    if (!snapshot.codeVillage && !snapshot.groundedMovement && !snapshot.isometric) this.syncCameraViewport(snapshot);

    this.reconcileMapLayer(snapshot);
    this.canopies = snapshot.entities.filter(sprite => sprite.canopyFade);
    // Keep the old frames alive until every persistent crown has switched.
    const previousGrove = this.grove;
    if (!snapshot.meadowFlowers || this.grove?.season !== snapshot.environment.season.id) this.grove = undefined;
    if (!this.grove && snapshot.meadowFlowers) this.grove = makeGrove(this, snapshot, this.canopies);
    this.reconcileSprites(this.collectSprites(snapshot));
    if (previousGrove !== this.grove) previousGrove?.destroy();
    this.reconcileHints(snapshot.hints);
    if (snapshot.codeVillage || snapshot.groundedMovement || snapshot.isometric) this.syncCameraViewport(snapshot);
  }

  private handleScaleResize() {
    this.clearMovement();
    if (this.snapshot) this.syncCameraViewport(this.snapshot);
  }

  private syncCameraViewport(snapshot: PhaserWorldSnapshot) {
    const canvasWidth = Math.max(1, this.game.canvas.width);
    const canvasHeight = Math.max(1, this.game.canvas.height);
    const renderedPlayer = snapshot.compactViewport || snapshot.codeVillage || snapshot.groundedMovement || snapshot.isometric ? this.spriteObjects.get(snapshot.player.id) : undefined;
    const footInset = snapshot.player.footInset ?? 8;
    const targetX = renderedPlayer
      ? renderedPlayer.x + renderedPlayer.displayWidth * (0.5 - renderedPlayer.originX)
      : snapshot.player.x + snapshot.player.width / 2;
    const targetY = renderedPlayer
      ? renderedPlayer.y + renderedPlayer.displayHeight * (1 - renderedPlayer.originY) - footInset
      : snapshot.player.y + snapshot.player.height - footInset;
    const camera = this.cameras.main;
    const previousScrollX = this.cameraScrollX;
    const previousScrollY = this.cameraScrollY;
    const nextCamera = updateDeadZoneCamera({
      compactViewport: snapshot.compactViewport,
      minimumZoom: snapshot.minimumZoom,
      canvasWidth,
      canvasHeight,
      worldWidth: snapshot.worldWidth,
      worldHeight: snapshot.worldHeight,
      targetX,
      targetY,
      previousScrollX,
      previousScrollY,
      initialized: this.cameraInitialized,
    });
    camera.setViewport(0, 0, canvasWidth, canvasHeight);
    camera.setOrigin(0.5, 0.5);
    camera.setZoom(nextCamera.zoom);
    if (nextCamera.mode === 'fit-center') {
      // Phaser's bounds clamp anchors a small world at the top-left, which
      // would collapse the near-side margin when the aspect ratios differ.
      camera.useBounds = false;
    } else {
      camera.setBounds(0, 0, snapshot.worldWidth, snapshot.worldHeight);
    }
    // Convert the visible world origin to Phaser's unzoomed viewport origin.
    const scrollOffsetX = (canvasWidth / nextCamera.zoom - canvasWidth) / 2;
    const scrollOffsetY = (canvasHeight / nextCamera.zoom - canvasHeight) / 2;
    camera.setScroll(nextCamera.scrollX + scrollOffsetX, nextCamera.scrollY + scrollOffsetY);
    camera.roundPixels = true;
    const cameraViewChanged = !this.cameraInitialized
      || Math.abs(this.cameraZoom - nextCamera.zoom) > 0.0001
      || Math.abs(this.cameraScrollX - nextCamera.scrollX) > 0.0001
      || Math.abs(this.cameraScrollY - nextCamera.scrollY) > 0.0001;
    this.cameraZoom = nextCamera.zoom;
    this.cameraScrollX = nextCamera.scrollX;
    this.cameraScrollY = nextCamera.scrollY;
    this.cameraInitialized = true;
    if (nextCamera.moved) this.cameraMoveCount += 1;
    if (cameraViewChanged) {
      this.bridge.emitCameraState({ zoom: nextCamera.zoom, scrollX: nextCamera.scrollX, scrollY: nextCamera.scrollY });
    }

    const canvas = this.game.canvas;
    canvas.dataset.phaserCameraWidth = String(camera.width);
    canvas.dataset.phaserCameraHeight = String(camera.height);
    canvas.dataset.phaserCameraZoom = String(camera.zoom);
    canvas.dataset.phaserCameraScrollX = String(camera.scrollX);
    canvas.dataset.phaserCameraScrollY = String(camera.scrollY);
    canvas.dataset.phaserCameraPreviousScrollX = String(previousScrollX);
    canvas.dataset.phaserCameraPreviousScrollY = String(previousScrollY);
    canvas.dataset.phaserCameraMode = nextCamera.mode;
    canvas.dataset.phaserCameraTargetX = String(targetX);
    canvas.dataset.phaserCameraTargetY = String(targetY);
    canvas.dataset.phaserCameraDeadZoneWidth = String(nextCamera.deadZoneWidth);
    canvas.dataset.phaserCameraDeadZoneHeight = String(nextCamera.deadZoneHeight);
    canvas.dataset.phaserCameraMoved = nextCamera.moved ? 'true' : 'false';
    canvas.dataset.phaserCameraMoveCount = String(this.cameraMoveCount);
    canvas.dataset.phaserCameraVisibleWidth = String(nextCamera.visibleWidth);
    canvas.dataset.phaserCameraVisibleHeight = String(nextCamera.visibleHeight);
  }

  private reconcilePond(snapshot: PhaserWorldSnapshot, map: Phaser.GameObjects.Image) {
    if (this.pond?.map === snapshot.mapAsset && snapshot.pond) return;
    if (this.pond) {
      this.pond.image.destroy();
      this.textures.remove(this.pond.texture.key);
      this.pond = undefined;
    }
    if (!snapshot.pond) return;
    const texture = this.textures.createCanvas('village-pond', POND.width, POND.height);
    if (!texture) return;
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    const source = map.texture.getSourceImage() as CanvasImageSource;
    const paint = createPondPainter(texture.context, source, snapshot.environment.season.id === 'winter');
    const image = this.add.image(POND.x * 2, POND.y * 2, texture.key)
      .setOrigin(0).setScale(2).setDepth(1).setName('village-pond');
    this.pond = { map: snapshot.mapAsset, image, texture, paint };
  }

  private reconcileMapLayer(snapshot: PhaserWorldSnapshot) {
    const textureKey = getPhaserTextureKey(snapshot.mapAsset);
    if (!this.mapImage) {
      this.mapImage = this.add.image(0, 0, textureKey)
        .setOrigin(0, 0)
        .setDepth(0)
        .setName('outdoor-world-map');
    } else if (this.mapImage.texture.key !== textureKey) {
      this.mapImage.setTexture(textureKey);
    }
    this.mapImage
      .setPosition(0, 0)
      .setDisplaySize(snapshot.worldWidth, snapshot.worldHeight);
    this.mapImage.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.reconcilePond(snapshot, this.mapImage);

    const canvas = this.game.canvas;
    canvas.dataset.phaserMapDisplayWidth = String(this.mapImage.displayWidth);
    canvas.dataset.phaserMapDisplayHeight = String(this.mapImage.displayHeight);
    canvas.dataset.phaserWorldWidth = String(snapshot.worldWidth);
    canvas.dataset.phaserWorldHeight = String(snapshot.worldHeight);
  }

  private collectSprites(snapshot: PhaserWorldSnapshot) {
    const sprites = [...snapshot.effects, ...snapshot.fences, ...snapshot.entities];
    snapshot.plots.forEach((plot) => {
      sprites.push(plot.ground);
      if (plot.crop) sprites.push(plot.crop);
    });
    snapshot.animals.forEach((animal) => {
      sprites.push(animal.body);
      if (animal.product) sprites.push(animal.product);
      if (animal.mood) sprites.push(animal.mood);
    });
    sprites.push(snapshot.player);
    return sprites;
  }

  private reconcileSprites(sprites: PhaserSpriteSnapshot[]) {
    const liveIds = new Set<string>();
    sprites.forEach((sprite) => {
      const codeVillage = Boolean(this.snapshot?.codeVillage || (this.snapshot?.groundedMovement && sprite.id === 'player'));
      const orderedWalk = sprite.frames?.length === 4;
      const crownKey = sprite.canopyFade && this.grove?.key;
      const textureKey = crownKey ?? getPhaserTextureKey(codeVillage ? sprite.idleAsset ?? sprite.asset
        : orderedWalk ? sprite.frames![0] : sprite.asset);
      if (!this.textures.exists(textureKey)) return;
      liveIds.add(sprite.id);

      let image = this.spriteObjects.get(sprite.id);
      if (!image) {
        image = this.add.image(sprite.x, sprite.y, textureKey, crownKey ? 'leaf-3' : undefined).setName(sprite.id);
        this.spriteObjects.set(sprite.id, image);
      }

      const dimensionsChanged = Math.abs(image.displayWidth - sprite.width) > 0.01
        || Math.abs(image.displayHeight - sprite.height) > 0.01;
      const previousTarget = this.spriteTargets.get(sprite.id);
      const continuingOrderedWalk = orderedWalk && previousTarget?.walking
        && previousTarget.frames?.[0] === sprite.frames?.[0];
      if (!codeVillage && orderedWalk && !continuingOrderedWalk) this.strideDistance.set(sprite.id, 0);
      // React's time-based DOM pose must not interrupt a distance-based gait.
      if (!codeVillage && image.texture.key !== textureKey && !continuingOrderedWalk) {
        image.setTexture(textureKey, crownKey ? 'leaf-3' : undefined);
      }
      image
        .setOrigin(sprite.originX ?? 0, sprite.originY ?? 0)
        .setDisplaySize(sprite.width, sprite.height)
        .setDepth(sprite.depth)
        .setVisible(true);
      if (!sprite.canopyFade) image.setAlpha(sprite.alpha ?? 1);
      image.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);

      const smooth = this.shouldSmoothSprite(sprite.id) || Boolean(sprite.moveDurationMs);
      if (codeVillage) {
        this.reconcileCodeVillageMotion(sprite, image, smooth, dimensionsChanged);
        return;
      }
      const distance = Phaser.Math.Distance.Between(image.x, image.y, sprite.x, sprite.y);
      if (!smooth || dimensionsChanged || (sprite.id !== 'player' && distance > MAX_INTERPOLATED_DISTANCE)) {
        image.setPosition(sprite.x, sprite.y);
      }
      // On the frame the player stops, React drops the walk frames but the sprite
      // still has its trailing tile to cover. Carry the frames over — but only
      // while the new asset is itself one of them, so an action pose still wins.
      const previousFrames = previousTarget?.frames;
      // Keep the gait only while an already-started tile still has distance to
      // cover. Once it arrives, an idle/action snapshot must win immediately.
      const canFinishWalk = distance > SPRITE_POSITION_EPSILON
        && previousTarget?.walking
        && previousFrames?.includes(sprite.asset);
      const frames = sprite.frames ?? (canFinishWalk ? previousFrames : undefined);
      this.spriteTargets.set(sprite.id, {
        x: sprite.x,
        y: sprite.y,
        depth: sprite.depth,
        smooth,
        asset: sprite.asset,
        walking: Boolean(sprite.frames),
        frames,
        // Unrelated snapshots must not restart an in-progress waypoint interval.
        speedPxPerMs: sprite.moveDurationMs && sprite.moveDurationMs > 0
          ? previousTarget?.x === sprite.x && previousTarget.y === sprite.y
            ? previousTarget.speedPxPerMs
            : distance / sprite.moveDurationMs
          : undefined,
      });
      // Keep occlusion at the visible feet, not the still-pending logical tile.
      image.setDepth(sprite.depth + (image.y - sprite.y) * 10 / PHASER_TILE_SIZE);
      this.syncContactShadow(sprite.id, image);
    });

    this.spriteObjects.forEach((image, id) => {
      if (liveIds.has(id)) return;
      image.destroy();
      this.spriteObjects.delete(id);
      this.shadowObjects.get(id)?.destroy();
      this.shadowObjects.delete(id);
      this.spriteTargets.delete(id);
      this.strideDistance.delete(id);
    });
  }

  private getContactShadowSpec(id: string, width: number, height: number) {
    if (id === 'jun-milk-cart') return { w: width * 0.72, h: 8, offsetY: height - 4, alpha: 0.3 };
    if (id === 'hana-potato-soup') return { w: 36, h: 9, offsetY: height - 3, alpha: 0.32 };
    if (id === 'player') {
      if (width >= 72) return null;
      return { w: 26, h: 9, offsetY: height - 5, alpha: 0.34 };
    }
    if (id.startsWith('forage-')) {
      return { w: 22, h: 8, offsetY: height - 2, alpha: 0.36 };
    }
    if (id.startsWith('animal-') && !id.endsWith('-product') && !id.endsWith('-mood')) {
      return { w: 24, h: 9, offsetY: height - 4, alpha: 0.28 };
    }
    if (
      id.startsWith('entity-npc-')
      || id === 'entity-villageKeeper'
      || id === 'entity-farmerHana'
      || id === 'entity-rancherJun'
      || id === 'entity-forestGuide'
      || id === 'entity-mineKeeper'
    ) {
      return { w: 26, h: 9, offsetY: height - 5, alpha: 0.34 };
    }
    if (id.endsWith('TravelPost') || id === 'entity-waterMarker') {
      return { w: 24, h: 8, offsetY: height - 3, alpha: 0.32 };
    }
    return null;
  }

  private syncContactShadow(id: string, image: Phaser.GameObjects.Image) {
    if (typeof this.add?.ellipse !== 'function') return;
    const spec = this.getContactShadowSpec(id, image.displayWidth, image.displayHeight);
    const existing = this.shadowObjects.get(id);
    if (!spec) {
      if (existing) {
        existing.destroy();
        this.shadowObjects.delete(id);
      }
      return;
    }
    const cx = image.x + image.displayWidth * (0.5 - image.originX);
    const cy = image.y + spec.offsetY - image.displayHeight * image.originY;
    const shadow = existing ?? this.add.ellipse(cx, cy, spec.w, spec.h, 0x1b140a, spec.alpha);
    if (!existing) this.shadowObjects.set(id, shadow);
    shadow
      .setPosition(cx, cy)
      .setSize(spec.w, spec.h)
      .setFillStyle(0x1b140a, spec.alpha)
      .setDepth(Math.max(1, image.depth - 0.5))
      .setVisible(image.visible);
  }

  private shouldSmoothSprite(id: string) {
    return id === 'player' || id.startsWith('entity-') || id.startsWith('animal-');
  }

  private updateCanopyOpacity(delta: number) {
    if (!this.canopies.length || !this.snapshot) return;
    const player = this.spriteObjects.get('player');
    if (!player) return;
    const step = (1 - OCCLUDED_CANOPY_ALPHA) * delta / CANOPY_FADE_MS;
    for (const canopy of this.canopies) {
      const image = this.spriteObjects.get(canopy.id);
      if (!image) continue;
      const target = getTreeCanopyAlpha(canopy, this.snapshot.player, player);
      if (image.alpha !== target) {
        image.setAlpha(image.alpha + Math.max(-step, Math.min(step, target - image.alpha)));
      }
    }
  }

  private reconcileCodeVillageMotion(sprite: PhaserSpriteSnapshot, image: Phaser.GameObjects.Image, smooth: boolean, dimensionsChanged: boolean) {
    const previousTarget = this.spriteTargets.get(sprite.id);
    const waypoints = previousTarget?.waypoints ?? [];
    const previousFrames = waypoints[0]?.frames;
    const target: SpriteMotionTarget = {
      x: sprite.x, y: sprite.y, depth: sprite.depth, smooth,
      asset: sprite.asset, idleAsset: sprite.idleAsset,
      walking: Boolean(sprite.frames), frames: sprite.frames,
    };
    const distance = Math.hypot(sprite.x - image.x, sprite.y - image.y);
    if (!smooth || dimensionsChanged || (sprite.id !== 'player' && distance > MAX_INTERPOLATED_DISTANCE)) {
      waypoints.length = 0;
      image.setPosition(sprite.x, sprite.y);
    } else if (!previousTarget || previousTarget.x !== sprite.x || previousTarget.y !== sprite.y) {
      // Do not cut diagonally across a turn, or erase a tile on fast reversal.
      // These are render waypoints only; React still approves every destination.
      const start = waypoints[waypoints.length - 1] ?? image;
      const legDistance = Math.hypot(sprite.x - start.x, sprite.y - start.y);
      if (legDistance > SPRITE_POSITION_EPSILON) {
        waypoints.push({ ...target, speedPxPerMs: sprite.moveDurationMs && sprite.moveDurationMs > 0
          ? legDistance / sprite.moveDurationMs : undefined });
      }
    }
    const action = !sprite.frames && (!sprite.idleAsset || sprite.asset !== sprite.idleAsset);
    if (action) waypoints.forEach((waypoint) => { waypoint.frames = undefined; });
    target.waypoints = waypoints;
    this.spriteTargets.set(sprite.id, target);
    if (waypoints.length === 0) {
      this.settleSpriteMotion(sprite.id, image, target);
      return;
    }
    // A wall-facing or release snapshot cannot rotate an unfinished leg. Its
    // new facing becomes visible at rest; a later accepted leg owns its own gait.
    const frames = waypoints[0].frames;
    if (frames?.[0] !== previousFrames?.[0]) {
      const continuingNpc = sprite.id !== 'player' && previousTarget?.walking
        && previousTarget.frames?.[0] === frames?.[0];
      if (!continuingNpc) this.strideDistance.set(sprite.id, 0);
      this.advanceWalkFrame(sprite.id, image, frames, 0);
    }
    if (!frames) {
      const assetKey = getPhaserTextureKey(sprite.asset);
      if (image.texture.key !== assetKey) image.setTexture(assetKey);
    }
    image.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    image.setDepth(sprite.depth + (image.y - sprite.y) * 10 / PHASER_TILE_SIZE);
  }

  private updateSpriteMotion(delta: number) {
    const camera = this.cameras.main;
    this.spriteTargets.forEach((target, id) => {
      if (!target.smooth) return;
      const image = this.spriteObjects.get(id);
      if (!image) return;
      // A following camera may leave the trailing player behind the viewport.
      // Keep that sprite advancing so it can catch up and re-enter the screen.
      if (id !== 'player' && !Phaser.Geom.Intersects.RectangleToRectangle(camera.worldView, image.getBounds())) return;
      if (this.snapshot?.codeVillage || (this.snapshot?.groundedMovement && id === 'player')) {
        this.updateCodeVillageMotion(id, image, target, delta);
        return;
      }
      const dx = target.x - image.x;
      const dy = target.y - image.y;
      const distance = Math.hypot(dx, dy);
      if (distance < SPRITE_POSITION_EPSILON) {
        this.settleSpriteMotion(id, image, target);
        return;
      }
      // Constant walking speed; scale up smoothly when input jitter queues more
      // than one tile of pending distance so the sprite catches up without snapping.
      const speed = target.speedPxPerMs ?? BASE_SPRITE_SPEED_PX_PER_MS * Math.max(1, distance / PHASER_TILE_SIZE);
      const step = Math.min(distance, speed * Math.max(0, delta));
      const reachedTarget = distance - step < SPRITE_POSITION_EPSILON;
      if (reachedTarget) image.setPosition(target.x, target.y);
      else image.setPosition(image.x + (dx / distance) * step, image.y + (dy / distance) * step);
      image.setDepth(target.depth + (image.y - target.y) * 10 / PHASER_TILE_SIZE);
      this.syncContactShadow(id, image);
      this.advanceWalkFrame(id, image, target.frames, step);
      if (reachedTarget && !target.walking) this.settleSpriteMotion(id, image, target);
    });
  }

  private updateCodeVillageMotion(id: string, image: Phaser.GameObjects.Image, target: SpriteMotionTarget, delta: number) {
    const waypoints = target.waypoints ?? [];
    let remainingMs = Math.max(0, delta);
    let routeDistance = 0;
    let from = { x: image.x, y: image.y };
    for (const waypoint of waypoints) {
      routeDistance += Math.hypot(waypoint.x - from.x, waypoint.y - from.y);
      from = waypoint;
    }
    const followerSpeed = BASE_SPRITE_SPEED_PX_PER_MS * Math.max(1, routeDistance / PHASER_TILE_SIZE);
    while (waypoints.length > 0) {
      const waypoint = waypoints[0];
      const dx = waypoint.x - image.x, dy = waypoint.y - image.y;
      const distance = Math.hypot(dx, dy);
      if (distance > SPRITE_POSITION_EPSILON && remainingMs <= 0) break;
      const speed = waypoint.speedPxPerMs ?? followerSpeed;
      const step = Math.min(distance, speed * remainingMs);
      const reached = distance - step < SPRITE_POSITION_EPSILON;
      if (reached) image.setPosition(waypoint.x, waypoint.y);
      else image.setPosition(image.x + dx / distance * step, image.y + dy / distance * step);
      if (step > 0) this.advanceWalkFrame(id, image, waypoint.frames, step);
      remainingMs = Math.max(0, remainingMs - step / speed);
      if (!reached) break;
      waypoints.shift();
      if (waypoints.length > 0 && waypoints[0].frames?.[0] !== waypoint.frames?.[0]) {
        this.strideDistance.set(id, 0);
        this.advanceWalkFrame(id, image, waypoints[0].frames, 0);
      }
    }
    image.setDepth(target.depth + (image.y - target.y) * 10 / PHASER_TILE_SIZE);
    if (waypoints.length === 0) this.settleSpriteMotion(id, image, target);
  }

  private settleSpriteMotion(id: string, image: Phaser.GameObjects.Image, target: SpriteMotionTarget) {
    image.setDepth(target.depth);
    const codeVillage = Boolean(this.snapshot?.codeVillage || (this.snapshot?.groundedMovement && id === 'player'));
    // Preserve an ordered gait across successive quarter-tile waypoints.
    if (!target.walking || (!codeVillage && target.frames?.length !== 4) || (codeVillage && id === 'player')) this.strideDistance.set(id, 0);
    if (target.walking && !codeVillage) return;
    const assetKey = getPhaserTextureKey(codeVillage && target.walking ? target.idleAsset ?? target.asset : target.asset);
    if (image.texture.key !== assetKey && this.textures.exists(assetKey)) {
      image.setTexture(assetKey);
      image.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
  }

  private advanceWalkFrame(id: string, image: Phaser.GameObjects.Image, frames: string[] | undefined, moved: number) {
    if (!frames || frames.length < 2) return;
    const travelled = (this.strideDistance.get(id) ?? 0) + moved;
    this.strideDistance.set(id, travelled);
    const stride = this.snapshot?.codeVillage ? PHASER_TILE_SIZE / frames.length
      : id === 'player' ? this.snapshot?.player.walkStridePx ?? WALK_STRIDE_PX
      : frames.length === 4 ? ORDERED_NPC_WALK_STRIDE_PX : NPC_WALK_STRIDE_PX;
    const phase = Math.floor(travelled / stride);
    const cycleIndex = this.snapshot?.codeVillage || frames.length === 4 ? phase % frames.length : WALK_CYCLE[phase % WALK_CYCLE.length];
    const frameKey = getPhaserTextureKey(frames[cycleIndex % frames.length]);
    if (image.texture.key !== frameKey && this.textures.exists(frameKey)) {
      image.setTexture(frameKey);
      image.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
  }

  private reconcileHints(hints: PhaserHintSnapshot[]) {
    const liveIds = new Set(hints.map((hint) => hint.id));
    hints.forEach((hint) => {
      const signature = [hint.x, hint.y, hint.width, hint.height, hint.depth, hint.tone, hint.label, hint.labelAt?.x, hint.labelAt?.y].join(':');
      if (this.hintSignatures.get(hint.id) === signature) return;
      this.destroyHint(hint.id);
      this.hintObjects.set(hint.id, this.createHint(hint));
      this.hintSignatures.set(hint.id, signature);
    });
    this.hintObjects.forEach((_objects, id) => {
      if (!liveIds.has(id)) this.destroyHint(id);
    });
  }

  private createHint(hint: PhaserHintSnapshot) {
    const colors = {
      nearby: { fill: 0xfff19c, line: 0x6f441f },
      place: { fill: 0x8fd26e, line: 0xffe477 },
      remove: { fill: 0xb33d2b, line: 0xff8f72 },
      ready: { fill: 0x9fe089, line: 0xfff19c },
    }[hint.tone];
    const graphics = this.add.graphics().setDepth(hint.depth).setName(hint.id);
    const fillAlpha = hint.tone === 'nearby' ? 0 : 0.04;
    const lineAlpha = hint.tone === 'nearby' ? 0.28 : 0.62;
    graphics.fillStyle(colors.fill, fillAlpha);
    graphics.lineStyle(3, colors.line, lineAlpha);
    if (hint.corners) {
      const outline = hint.corners.map(p => new Phaser.Math.Vector2(p.x, p.y));
      graphics.fillPoints(outline, true);
      graphics.strokePoints(outline, true);
    } else {
      graphics.fillRect(hint.x, hint.y, hint.width, hint.height);
      graphics.strokeRect(hint.x, hint.y, hint.width, hint.height);
    }
    const objects: Phaser.GameObjects.GameObject[] = [graphics];
    if (hint.label) {
      const label = this.add.text(hint.labelAt?.x ?? hint.x + hint.width / 2, hint.labelAt?.y ?? hint.y - 10, hint.label, {
        color: '#3a2617',
        backgroundColor: '#fff19c',
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        padding: { x: 5, y: 4 },
      }).setOrigin(0.5, 1).setDepth(hint.corners ? 1000 : hint.depth + 1).setName(`${hint.id}-label`);
      objects.push(label);
    }
    return objects;
  }

  private destroyHint(id: string) {
    this.hintObjects.get(id)?.forEach((object) => object.destroy());
    this.hintObjects.delete(id);
    this.hintSignatures.delete(id);
  }

  private disposeScene() {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.unsubscribeSnapshot?.();
    this.unsubscribeSnapshot = null;
    this.clearMovement();
    this.input.keyboard?.off('keydown', this.handleKeyDown, this);
    this.input.keyboard?.off('keyup', this.handleKeyUp, this);
    this.scale.off(Phaser.Scale.Events.RESIZE, this.handleScaleResize, this);
    window.removeEventListener('resize', this.handleWindowResize);
    this.game.events.off(Phaser.Core.Events.BLUR, this.clearMovement, this);
    this.spriteObjects.clear();
    this.shadowObjects.clear();
    this.spriteTargets.clear();
    this.strideDistance.clear();
    this.hintObjects.clear();
    this.hintSignatures.clear();
    this.mapImage = null;
    this.grove?.destroy();
    this.grove = undefined;
    if (this.pond) this.textures.remove(this.pond.texture.key);
    this.pond = undefined;
    this.cameraInitialized = false;
    this.cameraMoveCount = 0;
    this.cameraScrollX = 0;
    this.cameraScrollY = 0;
    this.cameraZoom = 0;
    this.activeRegion = null;
    this.regionChangeCount = 0;
    this.transitionSignature = '';
  }
}
