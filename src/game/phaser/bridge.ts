import type { Season } from '../seasonSystem';
import type { TimeMode, DayPhase } from '../villagePulse';
import type { PondState } from '../villagePond';
import type { Weather } from '../weatherSystem';
import type { RegionId } from '../openWorld';
import type { AnyExpansionRegionId } from '../frontierExpansion';

export type PhaserDirection = 'up' | 'down' | 'left' | 'right';

export type PhaserToolId = 'hoe' | 'seeds' | 'watering-can' | 'fishing-rod' | 'pickaxe' | 'fence-hammer';

export type PhaserInputIntent =
  | { type: 'move'; direction: PhaserDirection }
  | { type: 'stop-moving' }
  | { type: 'interact' }
  | { type: 'select-tool'; tool: PhaserToolId };

export type PhaserCameraViewState = {
  zoom: number;
  scrollX: number;
  scrollY: number;
};

export type PhaserEnvironmentSnapshot = {
  time: {
    mode: TimeMode;
    phase: DayPhase;
    clock: string;
  };
  season: {
    year: number;
    id: Season;
    day: number;
  };
  weather: Weather;
};

export type PhaserSpriteSnapshot = {
  id: string;
  asset: string;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  originX?: number;
  originY?: number;
  alpha?: number;
  // Bounds of the foliage within its transparent frame, in 0–1 coordinates.
  canopyFade?: { bounds: { x: number; y: number; width: number; height: number } };
  // Optional walk-cycle frames. When present and the sprite is moving, Phaser
  // advances through them by distance travelled so the gait stays smooth between
  // the discrete one-tile snapshots instead of flipping a single frame per tile.
  // Three walk frames use 0-1-2-1; four frames play in their authored order.
  frames?: string[];
  // Code-village neutral pose for this facing, used when rendered travel ends
  // before React clears the walking flag. Action assets still take precedence.
  idleAsset?: string;
  // Native boot inset and distance per authored gait pose for opt-in art pilots.
  footInset?: number;
  walkStridePx?: number;
  // Optional render-only duration for a waypoint step (e.g. a slow NPC patrol).
  moveDurationMs?: number;
  // Source footprint for a sprite whose pixels belong on the isometric ground plane.
  groundPlane?: { width: number; height: number };
};

export type PhaserPlotSnapshot = {
  id: string;
  ground: PhaserSpriteSnapshot;
  crop?: PhaserSpriteSnapshot;
};

export type PhaserAnimalSnapshot = {
  id: string;
  body: PhaserSpriteSnapshot;
  product?: PhaserSpriteSnapshot;
  mood?: PhaserSpriteSnapshot;
};

export type PhaserHintSnapshot = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  tone: 'nearby' | 'place' | 'remove' | 'ready';
  label?: string;
  labelAt?: { x: number; y: number };
  corners?: { x: number; y: number }[];
};

export type PhaserRegionId = RegionId | AnyExpansionRegionId;

export type PhaserRegionTransitionSnapshot = {
  id: number;
  from: PhaserRegionId;
  to: PhaserRegionId;
  phase: 'out' | 'in';
  durationMs?: number;
};

export type PhaserWorldSnapshot = {
  revision: string;
  isometric?: boolean;
  // Opt-in rendered-foot camera and grounded movement; omitted preserves default.
  codeVillage?: boolean;
  // Use grounded player movement independently of code-generated artwork.
  groundedMovement?: boolean;
  minimumZoom?: number;
  region: RegionId | AnyExpansionRegionId;
  worldWidth: number;
  worldHeight: number;
  compactViewport: boolean;
  mapAsset: string;
  environment: PhaserEnvironmentSnapshot;
  pond?: PondState;
  meadowFlowers?: string;
  inputEnabled: boolean;
  transition: PhaserRegionTransitionSnapshot | null;
  entities: PhaserSpriteSnapshot[];
  fences: PhaserSpriteSnapshot[];
  plots: PhaserPlotSnapshot[];
  animals: PhaserAnimalSnapshot[];
  effects: PhaserSpriteSnapshot[];
  player: PhaserSpriteSnapshot;
  hints: PhaserHintSnapshot[];
};

export type PhaserRuntimeState =
  | { status: 'ready'; renderer: 'webgl' | 'canvas' }
  | { status: 'error'; message: string };

type SnapshotListener = (snapshot: PhaserWorldSnapshot) => void;
type InputListener = (intent: PhaserInputIntent) => void;
type RuntimeListener = (state: PhaserRuntimeState) => void;
type CameraListener = (state: PhaserCameraViewState) => void;

export class PhaserBridge {
  private snapshot: PhaserWorldSnapshot | null = null;
  private readonly snapshotListeners = new Set<SnapshotListener>();
  private readonly inputListeners = new Set<InputListener>();
  private readonly runtimeListeners = new Set<RuntimeListener>();
  private readonly cameraListeners = new Set<CameraListener>();

  getSnapshot() {
    return this.snapshot;
  }

  publishSnapshot(snapshot: PhaserWorldSnapshot) {
    this.snapshot = snapshot;
    this.snapshotListeners.forEach((listener) => listener(snapshot));
  }

  subscribeSnapshot(listener: SnapshotListener) {
    this.snapshotListeners.add(listener);
    return () => this.snapshotListeners.delete(listener);
  }

  emitInputIntent(intent: PhaserInputIntent) {
    this.inputListeners.forEach((listener) => listener(intent));
  }

  subscribeInputIntent(listener: InputListener) {
    this.inputListeners.add(listener);
    return () => this.inputListeners.delete(listener);
  }

  emitRuntimeState(state: PhaserRuntimeState) {
    this.runtimeListeners.forEach((listener) => listener(state));
  }

  subscribeRuntimeState(listener: RuntimeListener) {
    this.runtimeListeners.add(listener);
    return () => this.runtimeListeners.delete(listener);
  }

  emitCameraState(state: PhaserCameraViewState) {
    this.cameraListeners.forEach((listener) => listener(state));
  }

  subscribeCameraState(listener: CameraListener) {
    this.cameraListeners.add(listener);
    return () => this.cameraListeners.delete(listener);
  }

  dispose() {
    this.snapshot = null;
    this.snapshotListeners.clear();
    this.inputListeners.clear();
    this.runtimeListeners.clear();
    this.cameraListeners.clear();
  }
}

export function collectSnapshotAssets(snapshot: PhaserWorldSnapshot) {
  const assets = new Set<string>([snapshot.mapAsset, snapshot.player.asset]);
  if (snapshot.meadowFlowers) assets.add(snapshot.meadowFlowers);
  const addSprite = (sprite?: PhaserSpriteSnapshot) => {
    if (sprite?.asset) assets.add(sprite.asset);
    if (sprite?.idleAsset) assets.add(sprite.idleAsset);
    sprite?.frames?.forEach((frame) => assets.add(frame));
  };
  addSprite(snapshot.player);

  snapshot.entities.forEach(addSprite);
  snapshot.fences.forEach(addSprite);
  snapshot.effects.forEach(addSprite);
  snapshot.plots.forEach((plot) => {
    addSprite(plot.ground);
    addSprite(plot.crop);
  });
  snapshot.animals.forEach((animal) => {
    addSprite(animal.body);
    addSprite(animal.product);
    addSprite(animal.mood);
  });

  return [...assets];
}

export function getPhaserTextureKey(asset: string) {
  return `mossbell:${asset}`;
}
