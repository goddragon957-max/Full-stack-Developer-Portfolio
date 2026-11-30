import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Backpack, BookOpen, CheckCircle2, Clock3, Coins, Compass, Hammer, Mail, MapPin, Minus, Moon, Mountain, PartyPopper, Pickaxe, Plus, RotateCcw, Settings2, ShoppingBasket, Sprout, Sun, TreePine, Volume2, VolumeX, Waves, X, type LucideIcon } from 'lucide-react';
import { Button } from './ui/button';
import { CraftingNotebook } from './game/CraftingNotebook';
import { SeasonCalendarPanel } from './game/SeasonCalendarPanel';
import { MainStoryPanel } from './game/MainStoryPanel';
import { StoryCutsceneOverlay } from './game/StoryCutsceneOverlay';
import { PhaserGameHost } from './game/PhaserGameHost';
import { VillageFallback } from './game/VillageFallback';
import { getVillageProjectionSize, projectVillagePoint } from '../game/isometricVillage';
import { TouchControls } from './game/TouchControls';
import { CodeBarnSprite } from './game/CodeBarnSprite';
import { LocalMapArtwork } from './game/LocalMapArtwork';
import { CODE_BARN_ASSET } from '../game/codeBarn';
import { codeAssetFromSource, projectCodeVillageSnapshot, type ActorPose } from '../game/codeVillage/source';
import { getVillageFenceJoint } from '../game/codeVillage/props';
import { getVillageSoilAsset } from '../game/codeVillage/soil';
import { getIllustratedMarketSprites } from '../game/illustratedMarket';
import { getLateMarketSprites } from '../game/lateMarketVisuals';
import { LateMarketSign } from './game/LateMarketSign';
import { advanceLateMarket, getLateMarketDialogue, type LateMarketEvent } from '../game/lateMarket';
import { recoverVillagePlacements } from '../game/villagePlacementRecovery';
import { getIllustratedFenceSprites, getVillageFarmLandmarks, getVillageTrees } from '../game/villageScenery';
import { getVillageImageUrl, codeFurnitureDataUrl } from '../game/codeVillage/registry';
import { FRONTAGE_APRON, FRONTAGE_ASSET, projectFarmhouseFrontage } from '../game/farmhouseFrontage';
import { EXPANDED_VILLAGE_ENABLED, EXPANDED_VILLAGE_PLAN, EXPANDED_BELL_ASSET, EXPANDED_SCENERY } from '../game/villageExpansion';
import { projectExpandedVillage } from '../game/expandedVillagePresentation';
import { getNearestEntity } from '../game/interactionTarget';
import { advanceFirstQuest, FIRST_QUEST, FIRST_QUEST_ORDER, getFirstQuestGuide, getFirstQuestStock, getFarmActionLabel, getLateMarketGuide, isCropGrowing } from '../game/questGuide';
import { advanceDialoguePage, getDialoguePage } from '../game/dialoguePaging';
import type {
  PhaserCameraViewState,
  PhaserInputIntent,
  PhaserSpriteSnapshot,
  PhaserWorldSnapshot,
} from '../game/phaser/bridge';
import { getPhaserWorldRegion } from '../game/phaser/worldRegions';
import { getFitCameraZoom } from '../game/phaser/cameraController';
import {
  MOVE_INTERVAL_MS,
  shouldUseNativeKeyboard,
  getActiveMovementDirection,
  isMoveStepDue,
  pressMovementKey,
  resolveMovementKeyRelease,
  type HeldMovementKey,
} from '../game/movementInput';
import {
  FARM_CROPS,
  FARM_CROP_INFO,
  FARM_LIFE_CROPS,
  FARM_GARDEN_CROPS,
  FARM_STORAGE_KEY,
  FARM_TOOL_INFO,
  FARM_TOOLS,
  advanceFarmState,
  clearFarmState,
  createFarmPlotAt,
  createInitialFarmState,
  deliverMarketCrops,
  getFarmCropAsset,
  getFarmBuildTarget,
  getFarmGroundAsset,
  getFarmInteractionTarget,
  interactWithFarmPlot,
  loadFarmState,
  persistFarmState,
  takeOneHarvestForFestival,
  waterAllPlantedPlots,
  type CropType,
  type CropQuality,
  type FarmPlotStage,
  type FarmState,
  type FarmTool,
} from '../game/farmLoop';
import {
  CELEBRATION_COPY,
  CELEBRATION_DURATION_MS,
  DAY_PHASE_LABELS,
  TIME_MODE_LABELS,
  VILLAGE_DAY_DURATION_MS,
  VILLAGE_CLOCK_TICK_MS,
  getVillageTime,
  getVillageKeeperDialogue,
  getNextHarvestCombo,
  loadTimeMode,
  persistTimeMode,
  type CelebrationKind,
  type DayPhase,
  type TimeMode,
} from '../game/villagePulse';
import {
  FISHING_BITE_WINDOW_MS,
  FISHING_CAST_MS,
  FISHING_RESULT_MS,
  FISHING_STORAGE_KEY,
  FISH_IDS,
  FISH_INFO,
  chooseFish,
  clearFishingState,
  createInitialFishingState,
  getBiteDelay,
  getFishingCastTarget,
  getFishingPool,
  isFishingWaterCell,
  loadFishingState,
  persistFishingState,
  recordFishCatch,
  type FishId,
  type FishingSpot,
  type FishingState,
  type FishingStatus,
} from '../game/fishingLoop';
import {
  ANIMAL_IDS,
  ANIMAL_INFO,
  LIFE_NPC_IDS,
  LIFE_NPC_INFO,
  PRODUCT_INFO,
  RANCH_PRODUCTS,
  VILLAGE_LIFE_STORAGE_KEY,
  advanceVillageDay,
  clearRanchState,
  createInitialVillageLifeState,
  getAnimalPosition,
  getAnimalSprite,
  getAnimalStatus,
  getNearestAnimal,
  getNpcQuest,
  getRanchFenceOrientation,
  getTotalRanchProducts,
  interactWithAnimal,
  interactWithLifeNpc,
  isRanchAreaCell,
  isRanchFenceCell,
  isSolidRanchFenceCell,
  loadVillageLifeState,
  placeRanchFencePiece,
  persistVillageLifeState,
  recordCropHarvestForQuest,
  removeRanchFencePiece,
  type AnimalId,
  type LifeNpcId,
  type RanchFencePiece,
  type RanchFencePieceKind,
  type RanchProduct,
  type VillageLifeState,
} from '../game/villageLife';
import {
  FAST_TRAVEL_POSTS,
  LAND_REGION_IDS,
  OPEN_WORLD_STORAGE_KEY,
  REGION_EXITS,
  REGION_INFO,
  REGION_TRANSITION_SWAP_MS,
  WORLD_GRAPH,
  WORLD_MAP_REGION_ORDER,
  createInitialOpenWorldState,
  enterRegion,
  enterSpecialRegion,
  fastTravelTo,
  getSafeRegionPosition,
  getRegionExit,
  getRegionWorldSize,
  isFarmVillageTillableTerrain,
  isNearFastTravelPost,
  isRegionBlocked,
  loadOpenWorldState,
  persistOpenWorldState,
  rememberRegionPosition,
  type OpenWorldState,
  type RegionExit,
  type RegionId,
} from '../game/openWorld';
import {
  MINE_CAVERN_ENTRY,
  MINE_CAVERN_REGION_ID,
  MINE_CAVERN_RETURN,
  MINE_CAVERN_RETURN_TRIGGER,
  MINE_FOOTHILL_CAVERN_TRIGGER,
} from '../game/mineCavern';
import {
  RIVER_COAST_DOCK_TRIGGER,
  SEA_ROUTE_BOAT_ASSETS,
  SEA_ROUTE_ENTRY,
  SEA_ROUTE_REGION_ID,
  SEA_ROUTE_RETURN,
  SEA_ROUTE_RETURN_TRIGGER,
} from '../game/seaRoute';
import {
  INTERIOR_IDS,
  INTERIOR_INFO,
  INTERIOR_STORAGE_KEY,
  INTERIOR_WORLD_HEIGHT,
  INTERIOR_WORLD_WIDTH,
  getInteriorIdForBuilding,
  getInteriorActors,
  isInteriorBlocked,
  loadInteriorSave,
  persistInteriorSave,
  type InteriorId,
  type InteriorActorId,
  type InteriorInteractionId,
} from '../game/interiorWorld';
import {
  advanceInteriorTransition,
  createInteriorTransition,
  getAmbientSpritePresentation,
  INTERIOR_TRANSITION_SWAP_MS,
  type AmbientSpriteKind,
  type InteriorTransitionState,
} from '../game/scenePresentation';
import {
  CRAFT_RECIPES,
  FORAGE_ITEM_IDS,
  FORAGE_ITEM_INFO,
  FORAGE_NODES,
  FORAGING_STORAGE_KEY,
  OPEN_WORLD_NPC_INFO,
  collectForageNode,
  craftEquipment,
  createInitialForagingState,
  getCraftedBiteBonusMs,
  getForageMapMarker,
  getNearestForageNode,
  getOpenWorldNpcPosition,
  getTotalForageInventory,
  getVisibleForageNodes,
  interactWithOpenWorldNpc,
  loadForagingState,
  persistForagingState,
  syncForagingDay,
  type CraftId,
  type ForageItemId,
  type ForagingState,
  type OpenWorldNpcId,
} from '../game/foragingLoop';
import {
  HUNTING_REWARD_IDS,
  HUNTING_REWARD_INFO,
  HUNTING_STORAGE_KEY,
  HUNTING_WILDLIFE_IDS,
  HUNTING_WILDLIFE_INFO,
  createInitialHuntingState,
  getActiveHuntingEncounter,
  getNearestHuntingEncounter,
  getNearestHuntingTrack,
  getTotalHuntingRewards,
  getVisibleHuntingTrackDefinitions,
  inspectHuntingTrack,
  loadHuntingState,
  persistHuntingState,
  resolveHuntingEncounter,
  syncHuntingDay,
  type HuntingRewardId,
  type HuntingState,
} from '../game/huntingLoop';
import {
  classifyPlayerMarkerDirection,
  getVisibleMinimapMarkers,
  type MinimapMarker,
} from '../game/minimap';
import {
  GAME_PROGRESS_STORAGE_KEY,
  GAME_STARTED_STORAGE_KEY,
  createInitialGameProgress,
  clearGameStorage,
  hasSavedGame,
  loadGameProgress,
  markGameStarted,
  persistGameProgress,
  type GameQuestStage,
} from '../game/gameProgress';
import {
  ANIMAL_SPRITES,
  CROP_ITEM_SPRITES,
  EFFECT_SPRITES,
  FARM_ACTION_EFFECTS,
  NPC_PORTRAITS,
  NPC_PHASE_FACING,
  NPC_WALK_SPRITES,
  PLAYER_ACTION_SPRITES,
  PLAYER_WALK_SPRITES,
  RANCH_FENCE_SPRITES,
  TOOL_SPRITES,
  getNpcSprite,
  getAnimalRemasterSprite,
  type NpcPortraitExpression,
  type PlayerAction,
  type SpriteDirection,
} from '../game/animationCatalog';
import {
  NPC_IDLE_FRAME,
  NPC_PATROL_CYCLE_TICKS,
  NPC_PATROL_TICK_MS,
  createNearbyPatrol,
  getNpcPatrolPose,
} from '../game/npcMotion';
import {
  USE_CODE_BARN,
  VILLAGE_ART_MODE,
  VILLAGE_BUILDING_LAYOUT,
  VILLAGE_FIXED_PROPS,
  getVillageResidentWalkingBounds,
  usesIllustratedFootprints,
  isVillageForestFootpath,
  VILLAGE_NPC_PATROLS,
  VILLAGE_PROP_LAYOUT,
} from '../game/villageLayout';
import {
  AUDIO_TRACKS,
  RegionAudioController,
  getAudioTrack,
  loadAudioSettings,
  parseAudioVolumePercent,
  persistAudioSettings,
  type AudioTrackId,
  type AudioSettings,
} from '../game/audioSystem';
import {
  ECONOMY_STORAGE_KEY,
  FEED_PRICE,
  SEED_PRICES,
  applySettlementEarnings,
  clearEconomyState,
  consumeFeed,
  consumeSeed,
  getShippingUnitPrice,
  loadEconomyState,
  persistEconomyState,
  purchaseFeed,
  purchaseSeed,
  spendGold,
  syncProgressionMilestones,
  type EconomyMilestone,
  type EconomyState,
} from '../game/economySystem';
import {
  SHIPPING_STORAGE_KEY,
  addToShipment,
  clearShippingState,
  deductSettlementInventory,
  getPendingQuantity,
  getShippingAvailability,
  loadShippingState,
  persistShippingState,
  reconcileShipment,
  removeFromShipment,
  settleShipment,
  type ShippingItemId,
  type ShippingReceipt,
  type ShippingState,
} from '../game/shippingLoop';
import {
  TOOL_PROGRESSION_STORAGE_KEY,
  TOOL_UPGRADE_INFO,
  UPGRADE_TOOL_IDS,
  areAllToolsMaxed,
  clearToolProgressionState,
  getFishingBiteWindow,
  getMiningYieldBonus,
  getUpgradeCost,
  getWateringTargetIds,
  loadToolProgressionState,
  persistToolProgressionState,
  purchaseToolUpgrade,
  type ToolProgressionState,
  type UpgradeToolId,
} from '../game/toolProgression';
import {
  SEASON_INFO,
  SEASON_STORAGE_KEY,
  getCropGrowthMultiplier,
  getCropSeasonQualityBonus,
  getDailyDemandItems,
  getDemandPriceMultiplier,
  getSeasonalMapAsset,
  createInitialSeasonState,
  loadSeasonState,
  persistSeasonState,
  syncSeasonState,
  type SeasonState,
} from '../game/seasonSystem';
import {
  WEATHER_INFO,
  WEATHER_STORAGE_KEY,
  createInitialWeatherState,
  getWeatherAudioMix,
  loadWeatherState,
  markRainApplied,
  persistWeatherState,
  shouldApplyRain,
  syncWeatherState,
  type WeatherState,
} from '../game/weatherSystem';
import {
  FESTIVAL_INFO,
  FESTIVAL_INTERACTION_POSITION,
  FESTIVAL_NPC_POSITIONS,
  FESTIVAL_STORAGE_KEY,
  completeFestival,
  createInitialFestivalState,
  getActiveFestival,
  hasCompletedFestival,
  isFestivalLanternPassage,
  loadFestivalState,
  persistFestivalState,
  type FestivalState,
} from '../game/festivalSystem';
import {
  STORY_ASSETS,
  STORY_CUTSCENES,
  STORY_STORAGE_KEY,
  applyStoryEvent,
  createInitialStoryState,
  getStoryCalendarMarkers,
  getStoryChapterView,
  getStoryDestination,
  getStoryNpcDialogue,
  loadStoryState,
  persistStoryState,
  type StoryCutsceneId,
  type StoryEvent,
  type StoryNpcId,
  type StoryState,
} from '../game/storySystem';

type SceneId = 'outside' | 'interior';
type EntityId =
  | 'farmhouse'
  | 'workshop'
  | 'market'
  | 'barn'
  | 'hanaCottage'
  | 'junCottage'
  | 'board'
  | 'mailbox'
  | 'shippingBox'
  | 'festivalDisplay'
  | 'oldBell'
  | 'waterMarker'
  | 'coastBoatDock'
  | 'seaReturnBuoy'
  | 'mineCavernGate'
  | 'cavernReturnLift'
  | 'villageKeeper'
  | 'farmerHana'
  | 'rancherJun'
  | 'forestGuide'
  | 'mineKeeper'
  | 'farmTravelPost'
  | 'forestTravelPost'
  | 'coastTravelPost'
  | 'mineTravelPost'
  | 'cropPatch'
  | 'emptyLook'
  | InteriorActorId
  | InteriorInteractionId;
type Direction = SpriteDirection;
type MenuTab = 'map' | 'calendar' | 'journal' | 'audio' | 'setup' | 'reset';
type InventoryTab = 'bag' | 'farm' | 'ranch' | 'forage';
type SeedGroup = 'garden' | 'field';
type CommerceView = 'shipping' | 'shop' | 'ranch' | null;
type ShippingCategory = 'farm' | 'ranch' | 'bag' | 'forage';
type QuestStage = GameQuestStage;
type InventoryItemId =
  | 'field-journal'
  | 'quest-note'
  | 'tool-kit'
  | 'village-harvest'
  | 'completion-badge'
  | 'potato-harvest'
  | 'strawberry-harvest'
  | 'carrot-harvest'
  | 'tomato-harvest'
  | 'corn-harvest'
  | 'pumpkin-harvest'
  | 'fish-basket'
  | 'farm-catalog'
  | 'ranch-journal'
  | 'forage-journal'
  | 'hunting-journal'
  | 'festival-harvest-ribbon'
  | 'festival-starlight-charm'
  | 'story-letter'
  | 'story-bell-keepsake'
  | CraftId
  | `forage-${ForageItemId}`
  | `hunting-${HuntingRewardId}`
  | `product-${RanchProduct}`
  | `animal-${AnimalId}`;
type InventoryTone = 'journal' | 'quest' | 'tools' | 'harvest' | 'barn' | 'complete' | 'story' | 'potato' | 'strawberry' | 'carrot' | 'tomato' | 'corn' | 'pumpkin' | 'fish' | 'egg' | 'milk' | 'golden-egg' | 'animal' | 'forage' | 'ore' | 'crystal' | 'hunt';

type Player = {
  x: number;
  y: number;
  facing: Direction;
  walking: boolean;
  step: number;
};

type ViewportSize = {
  width: number;
  height: number;
  coarsePointer: boolean;
};

type Entity = {
  id: EntityId;
  scene: SceneId;
  name: string;
  kind: 'building' | 'prop' | 'crop' | 'npc' | 'interior' | 'door';
  x: number;
  y: number;
  w: number;
  h: number;
  range: number;
  sprite?: string;
  label: string;
  prompt: string;
  journalTitle: string;
  dialogue: string[];
  tags: string[];
  npcMotion?: 'idle' | 'walking';
  npcFrame?: number;
  npcFacing?: Direction;
};

type Dialogue = Entity & { marketReceipt?: true; lateMarketEvent?: LateMarketEvent; speakers?: string[] };

type RanchFenceTarget = {
  id: string;
  x: number;
  y: number;
  action: 'place' | 'remove';
  kind: RanchFencePieceKind;
};

const TILE = 32;
const OUTSIDE_WORLD_W = 32;
const OUTSIDE_WORLD_H = 22;
const INTRO_TITLE = 'MOSSBELL FARM';
// The DOM renderer glides the player with a CSS transition. It must never be
// shorter than the cadence: at 85ms against a 140ms step the sprite arrived and
// then stood still for 55ms every single tile, which reads as constant stutter.
// Mirrors SPRITE_FOLLOW_LAG in WorldScene.ts so both renderers move alike.
const PLAYER_STEP_GLIDE_LAG = 1.25;
const MOBILE_CAMERA_BREAKPOINT = 620;
const TABLET_CAMERA_BREAKPOINT = 980;
const OPEN_DIALOGUE_HEIGHT = 96;
const SHORT_OPEN_DIALOGUE_HEIGHT = 96;
const COMPACT_LANDSCAPE_DIALOGUE_HEIGHT = 64;
const DESKTOP_WORLD_ZOOM = 0.74;
const TABLET_WORLD_ZOOM = 0.78;
const MOBILE_WORLD_ZOOM = 0.78;
const DESKTOP_MAX_WORLD_SCALE = 1.45;
const TABLET_MAX_WORLD_SCALE = 1.24;
const MOBILE_MAX_WORLD_SCALE = 1.08;
const INVENTORY_DRAWER_MAX = 340;
const MOBILE_CONTROLS_HEIGHT = 208;
const MOBILE_LANDSCAPE_CONTROLS_HEIGHT = 56;

const keyMap: Record<string, Direction | undefined> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

const directionDelta: Record<Direction, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

const farmToolKeyMap: Record<string, FarmTool | undefined> = {
  Digit1: 'hoe',
  Digit2: 'seeds',
  Digit3: 'watering-can',
};

const fireworkBursts = [
  { x: '20%', y: '28%', delay: '0ms', color: '#ffd770' },
  { x: '50%', y: '18%', delay: '180ms', color: '#80d8df' },
  { x: '78%', y: '32%', delay: '360ms', color: '#ef7d68' },
] as const;
const fireworkRays = Array.from({ length: 12 }, (_, index) => index);

type AmbientSprite = {
  id: string;
  kind: AmbientSpriteKind;
  x: number;
  y: number;
};

const REGION_AMBIENT_SPRITES: Record<RegionId, AmbientSprite[]> = {
  'farm-village': [
    { id: 'farm-smoke', kind: 'smoke', x: 4.1, y: 1.5 },
    { id: 'shop-smoke', kind: 'smoke', x: 8.2, y: 1.5 },
    { id: 'pond-glint-a', kind: 'water', x: 14, y: 15 },
    { id: 'pond-glint-b', kind: 'water', x: 16, y: 16.5 },
    { id: 'farm-window', kind: 'window', x: 3.5, y: 3.2 },
    { id: 'shop-window', kind: 'window', x: 8.4, y: 3.3 },
  ],
  'whisper-forest': [
    { id: 'forest-water-a', kind: 'water', x: 17.5, y: 4 },
    { id: 'forest-water-b', kind: 'water', x: 3.5, y: 18 },
    { id: 'forest-flora-a', kind: 'flora', x: 8, y: 8 },
    { id: 'forest-flora-b', kind: 'flora', x: 18, y: 10 },
  ],
  'river-coast': [
    { id: 'river-water-a', kind: 'water', x: 18, y: 4 },
    { id: 'river-water-b', kind: 'water', x: 8, y: 18 },
    { id: 'coast-water-a', kind: 'water', x: 4, y: 5 },
    { id: 'coast-water-b', kind: 'water', x: 7, y: 10 },
  ],
  'mine-foothill': [
    { id: 'mine-crystal-a', kind: 'crystal', x: 26.1, y: 4.8 },
    { id: 'mine-crystal-b', kind: 'crystal', x: 27.2, y: 7.2 },
    { id: 'mine-smoke', kind: 'smoke', x: 13.4, y: 3.2 },
  ],
  'mossbell-sea': [
    { id: 'sea-current-a', kind: 'water', x: 15, y: 7 },
    { id: 'sea-current-b', kind: 'water', x: 26, y: 15 },
    { id: 'sea-current-c', kind: 'water', x: 9, y: 11 },
  ],
  'mossbell-cavern': [
    { id: 'cavern-crystal-a', kind: 'crystal', x: 6, y: 17 },
    { id: 'cavern-crystal-b', kind: 'crystal', x: 18, y: 16 },
    { id: 'cavern-crystal-c', kind: 'crystal', x: 27, y: 10 },
  ],
};

// Positions of the actual chimney caps and lit windows in the illustrated façades.
const illustratedVillageLights: Record<string, { x: number; y: number }> = {
  'farm-smoke': { x: 4.72, y: 2.54 },
  'shop-smoke': { x: 8.31, y: 3.22 },
  'farm-window': { x: 4.12, y: 5.57 },
  'shop-window': { x: 7.03, y: 5.82 },
};

function getSurfaceStoryRegion(region: RegionId): 'farm-village' | 'whisper-forest' | 'river-coast' | 'mine-foothill' {
  if (region === SEA_ROUTE_REGION_ID) return 'river-coast';
  if (region === MINE_CAVERN_REGION_ID) return 'mine-foothill';
  return region;
}

function isLandRegion(region: RegionId): region is (typeof LAND_REGION_IDS)[number] {
  return LAND_REGION_IDS.includes(region as (typeof LAND_REGION_IDS)[number]);
}

type InventoryItem = {
  id: InventoryItemId;
  name: string;
  category: string;
  description: string;
  tone: InventoryTone;
  tab: InventoryTab;
  icon?: LucideIcon;
  asset?: string;
  quantity?: number;
  crop?: CropType;
  quality?: Record<CropQuality, number>;
};

type JournalEntry = {
  id: string;
  journalTitle: string;
};

type CelebrationState = {
  id: number;
  kind: CelebrationKind;
};

type HarvestFeedback = {
  id: number;
  crop: CropType;
  quality: CropQuality;
  count: number;
  x: number;
  y: number;
};
type FarmActionFeedback = { id: number; kind: keyof typeof FARM_ACTION_EFFECTS; x: number; y: number };

function HarvestPickup({ feedback }: { feedback: HarvestFeedback }) {
  const quality = { normal: '', silver: '은별 ', gold: '금별 ' }[feedback.quality];
  return <>
    <i /><i /><i /><i /><i /><i />
    {feedback.count > 1 && <span>{feedback.count}연속 수확</span>}
    <strong>{quality}{FARM_CROP_INFO[feedback.crop].shortLabel} +1</strong>
  </>;
}

type FishingSession = {
  status: FishingStatus;
  spot: FishingSpot | null;
  targetFish: FishId | null;
};

type FishingFeedback = {
  id: number;
  tone: 'info' | 'bite' | 'success' | 'escaped';
  title: string;
  detail: string;
  fish: FishId | null;
};

type LifeFeedback = {
  id: number;
  x: number;
  y: number;
  tone: 'feed' | 'pet' | 'collect' | 'perfect';
  title: string;
  detail: string;
  asset?: string;
};

type ForageFeedback = {
  id: number;
  x: number;
  y: number;
  item: ForageItemId;
  quantity: number;
};

type EarningsFeedback = {
  id: number;
  receipt: ShippingReceipt;
};

const ECONOMY_ASSETS = {
  coin: '/assets/art-remaster-v1/economy/coin.png',
  seeds: '/assets/art-remaster-v1/economy/seed-pouch.png',
  feed: '/assets/art-remaster-v1/economy/feed.png',
  watering: '/assets/art-remaster-v1/economy/watering-upgrade.png',
  fishing: '/assets/art-remaster-v1/economy/fishing-upgrade.png',
  pickaxe: '/assets/art-remaster-v1/economy/pickaxe-upgrade.png',
  ledger: '/assets/art-remaster-v1/economy/shipping-ledger.png',
  coinBurst: '/assets/art-remaster-v1/effects/coin-burst.png',
} as const;

const ECONOMY_MILESTONE_LABELS: Record<EconomyMilestone, string> = {
  'first-shipment': '첫 배송 정산',
  'earn-1000': '누적 1,000 GOLD',
  'master-tools': '도구 3종 LV.2',
};

const TOOL_UPGRADE_ASSETS: Record<UpgradeToolId, string> = {
  'watering-can': ECONOMY_ASSETS.watering,
  'fishing-rod': ECONOMY_ASSETS.fishing,
  pickaxe: ECONOMY_ASSETS.pickaxe,
};

function getShippingItemMeta(itemId: ShippingItemId) {
  const [category, item, quality] = itemId.split(':');
  if (category === 'crop') {
    const crop = item as CropType;
    return { label: `${FARM_CROP_INFO[crop].label} · ${quality.toUpperCase()}`, asset: CROP_ITEM_SPRITES[crop], tab: 'farm' as ShippingCategory };
  }
  if (category === 'fish') {
    const fish = item as FishId;
    return { label: FISH_INFO[fish].label, asset: FISH_INFO[fish].asset, tab: 'bag' as ShippingCategory };
  }
  if (category === 'product') {
    const product = item as RanchProduct;
    return { label: PRODUCT_INFO[product].label, asset: PRODUCT_INFO[product].asset, tab: 'ranch' as ShippingCategory };
  }
  const forageItem = item as ForageItemId;
  return { label: FORAGE_ITEM_INFO[forageItem].label, asset: FORAGE_ITEM_INFO[forageItem].asset, tab: 'forage' as ShippingCategory };
}

type RegionTransitionState = {
  id: number;
  from: RegionId;
  to: RegionId;
  phase: 'out' | 'in';
};

const idleFishingSession: FishingSession = { status: 'idle', spot: null, targetFish: null };

const AUDIO_TRACK_LABELS: Record<AudioTrackId | 'silent', string> = {
  'village-day': 'Mossbell Morning',
  'forest-day': 'Whispering Leaves',
  'coast-day': 'River & Tide',
  'mine-day': 'Foothill Echoes',
  night: 'Starlight Evening',
  silent: 'Ready to Play',
};

function InventoryItemGraphic({ item, className = '' }: { item: InventoryItem; className?: string }) {
  if (item.asset) {
    return <img className={`inventory-pixel-icon ${className}`.trim()} src={item.asset} alt="" aria-hidden="true" />;
  }
  const Icon = item.icon;
  return Icon ? <Icon className={className || undefined} aria-hidden="true" strokeWidth={2.5} /> : null;
}

const farmInventoryItemIds: Record<CropType, InventoryItemId> = {
  potato: 'potato-harvest',
  strawberry: 'strawberry-harvest',
  carrot: 'carrot-harvest',
  tomato: 'tomato-harvest',
  corn: 'corn-harvest',
  pumpkin: 'pumpkin-harvest',
};

const lifeNpcEntityIds: Record<LifeNpcId, EntityId> = {
  'farmer-hana': 'farmerHana',
  'rancher-jun': 'rancherJun',
};

const entityLifeNpcIds: Partial<Record<EntityId, LifeNpcId>> = {
  farmerHana: 'farmer-hana',
  rancherJun: 'rancher-jun',
};

const lifeNpcRemasterIds = {
  'farmer-hana': 'hana',
  'rancher-jun': 'jun',
} as const;

const openWorldNpcEntityIds: Record<OpenWorldNpcId, EntityId> = {
  'forest-guide': 'forestGuide',
  'mine-keeper': 'mineKeeper',
};

const entityOpenWorldNpcIds: Partial<Record<EntityId, OpenWorldNpcId>> = {
  forestGuide: 'forest-guide',
  mineKeeper: 'mine-keeper',
};

const entityPortraitNpcIds: Partial<Record<EntityId, 'lumi' | 'hana' | 'jun' | 'sera' | 'doyun'>> = {
  villageKeeper: 'lumi',
  farmerHana: 'hana',
  rancherJun: 'jun',
  forestGuide: 'sera',
  mineKeeper: 'doyun',
};
const marketPortraits: Partial<Record<string, 'lumi' | 'hana' | 'jun'>> = { 루미: 'lumi', 하나: 'hana', 준: 'jun' };

function getDialoguePortraitExpression(dialogue: Entity): NpcPortraitExpression {
  const copy = `${dialogue.prompt} ${dialogue.dialogue.join(' ')}`;
  if (/완료|고마|축하|좋아|성공|수확/.test(copy)) return 'happy';
  if (/아직|필요|걱정|도와|주의|잃|부족/.test(copy)) return 'concerned';
  return 'neutral';
}

const openWorldNpcRemasterIds = {
  'forest-guide': 'sera',
  'mine-keeper': 'doyun',
} as const;

const travelPostEntityIds: Partial<Record<RegionId, EntityId>> = {
  'farm-village': 'farmTravelPost',
  'whisper-forest': 'forestTravelPost',
  'river-coast': 'coastTravelPost',
  'mine-foothill': 'mineTravelPost',
};

const QUICK_TOOL_LABELS = {
  hoe: FARM_TOOL_INFO.hoe.label, seeds: FARM_TOOL_INFO.seeds.label, 'watering-can': FARM_TOOL_INFO['watering-can'].label,
  'fishing-rod': '낚싯대', pickaxe: '곡괭이', 'fence-hammer': '울타리 망치',
};

const farmStageLabels: Record<FarmPlotStage, string> = {
  untilled: '갈지 않은 밭',
  tilled: '심을 준비 완료',
  planted: '씨앗 심음',
  watered: '물주기 완료',
  'growing-1': '새싹 성장 중',
  'growing-2': '성장 중',
  ready: '수확 가능',
};

// Earlier versions completed the first request without recording the crop varieties.
const LEGACY_MARKET_STOCK: readonly CropType[] = ['potato', 'strawberry', 'carrot'];

function fitDialogueLines(primary: string[] | null, ambient: string[], context?: string): string[] {
  const maxLines = 4;
  if (primary?.length) {
    return [...primary, ...ambient].slice(0, maxLines);
  }
  if (!context) return ambient.slice(0, maxLines);
  return [...ambient.slice(0, maxLines - 1), context].slice(0, maxLines);
}

const outsideEntities: Entity[] = [
  {
    id: 'farmhouse',
    scene: 'outside',
    name: 'Mossbell Farmhouse',
    kind: 'building',
    ...VILLAGE_BUILDING_LAYOUT.farmhouse,
    range: 3,
    sprite: '/assets/art-remaster-v2/runtime/buildings/farmhouse.png',
    label: 'ENTER HOUSE',
    prompt: '따뜻한 불빛이 새어 나오는 농가다.',
    journalTitle: '모스벨 농가',
    dialogue: ['문을 열면 포근한 농가 안으로 들어갈 수 있다.'],
    tags: ['Home', 'Rest', 'Storage'],
  },
  {
    id: 'workshop',
    scene: 'outside',
    name: 'Mossbell Seed Shop',
    kind: 'building',
    ...VILLAGE_BUILDING_LAYOUT.workshop,
    range: 3,
    sprite: '/assets/art-remaster-v2/runtime/buildings/shop.png',
    label: 'SEED SHOP',
    prompt: '보랏빛 차양 아래 씨앗 주머니가 진열되어 있다.',
    journalTitle: '모스벨 씨앗 가게',
    dialogue: ['문을 열면 계절 씨앗과 농사 도구를 살펴볼 수 있다.'],
    tags: ['Seeds', 'Shop', 'Village'],
  },
  {
    id: 'market',
    scene: 'outside',
    name: 'Village Market',
    kind: 'building',
    ...VILLAGE_BUILDING_LAYOUT.market,
    range: 3,
    sprite: '/assets/art-remaster-v2/runtime/buildings/market-stall.png',
    label: 'MARKET',
    prompt: '장날에 마을 사람들이 수확물을 진열하는 가판대다.',
    journalTitle: '모스벨 장터',
    dialogue: ['장터지기가 가판대에 빈 나무 상자를 올려두었다.'],
    tags: ['Produce', 'Flowers', 'Village'],
  },
  {
    id: 'barn',
    scene: 'outside',
    name: 'Mossbell Barn',
    kind: 'building',
    ...VILLAGE_BUILDING_LAYOUT.barn,
    range: 3,
    sprite: '/assets/art-remaster-v2/runtime/buildings/barn.png',
    label: 'ENTER BARN',
    prompt: '동물들이 밤에 쉬는 붉은 헛간이다.',
    journalTitle: '모스벨 헛간',
    dialogue: ['문 너머로 마른 짚과 사료 냄새가 난다.'],
    tags: ['Ranch', 'Animals', 'Feed'],
  },
  {
    id: 'hanaCottage',
    scene: 'outside',
    name: "Hana's Cottage",
    kind: 'building',
    ...VILLAGE_BUILDING_LAYOUT.hanaCottage,
    range: 3,
    sprite: '/assets/art-remaster-v2/runtime/buildings/hana-cottage.png',
    label: "HANA'S HOME",
    prompt: '초록 지붕과 꽃상자가 예쁜 하나의 집이다.',
    journalTitle: '하나의 오두막',
    dialogue: ['창가 화분마다 새싹이 고개를 내밀고 있다.'],
    tags: ['Hana', 'Flowers', 'Cottage'],
  },
  {
    id: 'junCottage',
    scene: 'outside',
    name: "Jun's Cottage",
    kind: 'building',
    ...VILLAGE_BUILDING_LAYOUT.junCottage,
    range: 3,
    sprite: '/assets/art-remaster-v2/runtime/buildings/jun-cottage.png',
    label: "JUN'S HOME",
    prompt: '작은 목장과 헛간을 함께 지키는 붉은 지붕 오두막이다.',
    journalTitle: '준의 오두막',
    dialogue: ['문 옆 우유통이 햇빛을 받아 반짝인다.'],
    tags: ['Jun', 'Ranch', 'Cottage'],
  },
  {
    id: 'board',
    scene: 'outside',
    name: '마을 게시판',
    kind: 'prop',
    ...VILLAGE_PROP_LAYOUT.board,
    range: 3,
    sprite: '/assets/art-remaster-v2/runtime/first-route/quest-board.png',
    label: '게시판',
    prompt: '오늘의 마을 심부름이 붙어 있다.',
    journalTitle: '마을 게시판',
    dialogue: ['첫 장날 안내 · 농가 우편함에 장터지기의 편지가 도착했다.'],
    tags: ['Quest', 'Village', 'Daily work'],
  },
  {
    id: 'mailbox',
    scene: 'outside',
    name: '농가 우편함',
    kind: 'prop',
    ...VILLAGE_PROP_LAYOUT.mailbox,
    range: 2,
    sprite: '/assets/art-remaster-v2/runtime/first-route/mailbox.png',
    label: '우편함',
    prompt: '빨간 우편함 안에서 편지가 바스락거린다.',
    journalTitle: '농가 우편함',
    dialogue: ['편지에는 오늘 날씨와 마을 축제 준비 소식이 적혀 있다.'],
    tags: ['Mail', 'Village news'],
  },
  {
    id: 'oldBell',
    scene: 'outside',
    name: 'The Four Seasons Bell',
    kind: 'prop',
    ...VILLAGE_PROP_LAYOUT.oldBell,
    range: 2.4,
    sprite: EXPANDED_VILLAGE_ENABLED ? EXPANDED_BELL_ASSET : STORY_ASSETS.oldBell,
    label: 'OLD BELL',
    prompt: '오랫동안 울리지 않은 마을의 오래된 종이다.',
    journalTitle: '사계절의 종',
    dialogue: ['종 표면에는 네 계절을 닮은 빈 홈이 남아 있다.'],
    tags: ['Main Story', 'Mossbell', 'Four Seasons'],
  },
  {
    id: 'shippingBox',
    scene: 'outside',
    name: 'Mossbell Shipping Box',
    kind: 'prop',
    ...VILLAGE_PROP_LAYOUT.shippingBox,
    range: 2.4,
    sprite: '/assets/art-remaster-v1/props/shipping-box.png',
    label: 'SHIP',
    prompt: '오늘 팔 물건을 담아 두면 다음 날 아침 정산된다.',
    journalTitle: '모스벨 배송 상자',
    dialogue: ['배송할 물건은 오늘 안에 다시 꺼낼 수 있다.', '잠들거나 다음 날이 시작되면 품질과 희귀도에 따라 GOLD가 지급된다.'],
    tags: ['Shipping', 'Economy', 'Farm'],
  },
  {
    id: 'villageKeeper',
    scene: 'outside',
    name: 'Lumi · Village Keeper',
    kind: 'npc',
    ...VILLAGE_NPC_PATROLS.villageKeeper.day.start,
    w: 1,
    h: 2,
    range: 2.3,
    sprite: getNpcSprite('lumi', 'down', 0),
    label: 'LUMI',
    prompt: '마을 기록가 루미가 길가에서 손을 흔든다.',
    journalTitle: '루미: 마을 기록가',
    dialogue: ['루미는 시간과 수확 기록을 정리하는 마을 안내자다.'],
    tags: ['Village NPC', 'Guide', 'Day and night'],
  },
  {
    id: 'cropPatch',
    scene: 'outside',
    name: 'Community Field',
    kind: 'crop',
    ...VILLAGE_PROP_LAYOUT.cropPatch,
    range: 2,
    label: 'FARM',
    prompt: '괭이를 들고 빈 땅을 바라본 뒤 E를 누르면 새 밭을 만들 수 있습니다.',
    journalTitle: '마을 공동 밭',
    dialogue: ['씨앗을 심고 물을 주면 날짜가 흐르며 작물이 자란다.'],
    tags: ['Crops', 'Watering', 'Harvest'],
  },
];

const farmPatchEntity = outsideEntities.find((entity) => entity.id === 'cropPatch') as Entity;

const emptyLookEntity: Entity = {
  id: 'emptyLook',
  scene: 'outside',
  name: 'Empty Field',
  kind: 'prop',
  x: 0,
  y: 0,
  w: 1,
  h: 1,
  range: 0,
  label: 'LOOK',
  prompt: '주변에 조사할 것이 없다.',
  journalTitle: '빈 공간',
  dialogue: ['조금 더 가까이 다가가서 E를 누르면 집, 물건, 게시판, 책상과 상호작용할 수 있다.'],
  tags: ['Move closer', 'Press E'],
};

function getInteriorEntities(interiorId: InteriorId): Entity[] {
  const info = INTERIOR_INFO[interiorId];
  return info.interactions.map((interaction) => ({
    id: interaction.id,
    scene: 'interior',
    name: interaction.name,
    kind: interaction.kind === 'exit' ? 'door' : 'interior',
    x: interaction.x,
    y: interaction.y,
    w: interaction.w,
    h: interaction.h,
    range: interaction.range,
    label: interaction.label,
    prompt: interaction.prompt,
    journalTitle: `${info.label}: ${interaction.name}`,
    dialogue: interaction.dialogue,
    tags: ['Interior', info.shortLabel, interaction.kind],
  }));
}

function getInteriorActorEntities(interiorId: InteriorId, phase: 'dawn' | 'day' | 'sunset' | 'night', frame: number, meetingJun: boolean): Entity[] {
  return getInteriorActors(interiorId, phase, meetingJun).map((actor) => ({
    id: actor.id,
    scene: 'interior',
    name: actor.name,
    kind: 'npc',
    x: actor.x,
    y: actor.y,
    w: actor.w,
    h: actor.h,
    range: actor.range,
    sprite: actor.spriteKind === 'chicken' || actor.spriteKind === 'cow'
      ? getAnimalRemasterSprite(actor.spriteKind, actor.animalPose ?? 'sleeping', frame)
      : getNpcSprite(actor.spriteKind, actor.facing, NPC_IDLE_FRAME),
    label: actor.label,
    prompt: actor.prompt,
    journalTitle: `${INTERIOR_INFO[interiorId].label}: ${actor.name}`,
    dialogue: actor.dialogue,
    tags: ['Interior', actor.kind, phase],
  }));
}

const allInteriorEntities = INTERIOR_IDS.flatMap(getInteriorEntities);

function addUnique(list: string[], item: string) {
  return list.includes(item) ? list : [...list, item];
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getInitialViewport(): ViewportSize {
  if (typeof window === 'undefined') return { width: 1280, height: 720, coarsePointer: false };
  return { width: window.innerWidth, height: window.innerHeight, coarsePointer: window.matchMedia('(pointer: coarse)').matches };
}

function usesTouchLayout(viewport: ViewportSize) {
  return viewport.coarsePointer || viewport.width <= MOBILE_CAMERA_BREAKPOINT;
}

function isCompactTouchLandscape(viewport: ViewportSize) {
  return usesTouchLayout(viewport) && viewport.width > viewport.height && (viewport.width <= 640 || viewport.height <= 420);
}

function getMobileControlsHeight(viewport: ViewportSize) {
  if (!usesTouchLayout(viewport)) return 0;
  return viewport.width > viewport.height ? MOBILE_LANDSCAPE_CONTROLS_HEIGHT : MOBILE_CONTROLS_HEIGHT;
}

function getDialogueBarHeight(viewport: ViewportSize, dialogueOpen: boolean) {
  if (!dialogueOpen) return 0;
  if (isCompactTouchLandscape(viewport)) return COMPACT_LANDSCAPE_DIALOGUE_HEIGHT;
  return viewport.height <= 620 ? SHORT_OPEN_DIALOGUE_HEIGHT : OPEN_DIALOGUE_HEIGHT;
}

function getSceneWorldWidth(scene: SceneId, region: RegionId = 'farm-village') {
  return scene === 'outside' ? getRegionWorldSize(region).width : INTERIOR_WORLD_WIDTH;
}

function getSceneWorldHeight(scene: SceneId, region: RegionId = 'farm-village') {
  return scene === 'outside' ? getRegionWorldSize(region).height : INTERIOR_WORLD_HEIGHT;
}

function isBlockedByEntity(
  x: number,
  y: number,
  scene: SceneId,
  region: RegionId,
  dynamicEntities: Entity[],
  interiorId: InteriorId | null,
  fencePieces: RanchFencePiece[],
  forWalking = false,
) {
  if (scene === 'interior') return interiorId ? isInteriorBlocked(interiorId, x, y, VILLAGE_ART_MODE !== 'code') : true;
  if (scene === 'outside' && (
    isRegionBlocked(region, x, y)
    || (region === 'farm-village' && isSolidRanchFenceCell(fencePieces, x, y))
  )) return true;
  return dynamicEntities.some((entity) => {
    if (entity.kind === 'crop' || entity.kind === 'door') return false;
    if (entity.id === 'festivalDisplay' && usesIllustratedFootprints(VILLAGE_ART_MODE)
      && isFestivalLanternPassage(entity.sprite, x, y)) return false;
    // Static village shapes have already been tested by isRegionBlocked.
    if (region === 'farm-village' && (
      (entity.kind === 'building' && entity.id in VILLAGE_BUILDING_LAYOUT)
      || (entity.kind === 'prop' && entity.id in VILLAGE_FIXED_PROPS)
    )) return false;
    const bounds = forWalking && region === 'farm-village' && entity.kind === 'npc'
      ? getVillageResidentWalkingBounds(VILLAGE_ART_MODE, entity) : entity;
    return x >= bounds.x && x < bounds.x + bounds.w && y >= bounds.y && y < bounds.y + bounds.h;
  });
}

function getEntityDepth(entity: Entity) {
  return 10 + (entity.y + entity.h) * 10;
}

function getPlayerDepth(player: Player) {
  return 15 + (player.y + 1) * 10;
}

function getWorldScale(viewport: ViewportSize, availableWidth: number, availableHeight: number, worldPixelW: number, worldPixelH: number) {
  const coverScale = Math.max(availableWidth / worldPixelW, availableHeight / worldPixelH);
  const zoomFactor = usesTouchLayout(viewport)
    ? MOBILE_WORLD_ZOOM
    : viewport.width <= TABLET_CAMERA_BREAKPOINT
      ? TABLET_WORLD_ZOOM
      : DESKTOP_WORLD_ZOOM;
  const maxScale = usesTouchLayout(viewport)
    ? MOBILE_MAX_WORLD_SCALE
    : viewport.width <= TABLET_CAMERA_BREAKPOINT
      ? TABLET_MAX_WORLD_SCALE
      : DESKTOP_MAX_WORLD_SCALE;
  const minScale = viewport.width <= 380 ? 0.92 : 1;

  const preferredScale = clamp(coverScale * zoomFactor, minScale, maxScale);
  return Math.max(coverScale, preferredScale);
}

function getInventoryRailWidth() {
  return 0;
}

function getGameChromeLayout(viewport: ViewportSize, dialogueOpen: boolean) {
  const inventoryRailWidth = getInventoryRailWidth();
  return {
    inventoryRailWidth,
    inventoryContentWidth: Math.min(INVENTORY_DRAWER_MAX, viewport.width * .88),
    dialogueBarHeight: getDialogueBarHeight(viewport, dialogueOpen),
  };
}

function getDomWorldCameraStyle(
  player: Player,
  viewport: ViewportSize,
  scene: SceneId,
  inventoryRailWidth: number,
  dialogueBarHeight: number,
  region: RegionId,
  mode: 'overview' | 'isometric' | 'follow',
): CSSProperties {
  const logicalWidth = getSceneWorldWidth(scene, region) * TILE;
  const logicalHeight = getSceneWorldHeight(scene, region) * TILE;
  if (mode === 'overview') {
    const width = viewport.width - inventoryRailWidth;
    const zoom = getFitCameraZoom(width, viewport.height, logicalWidth, logicalHeight);
    return {
      width: logicalWidth, height: logicalHeight,
      '--world-scale': String(zoom),
      '--camera-left': `${(width - logicalWidth * zoom) / 2}px`,
      '--camera-top': `${(viewport.height - logicalHeight * zoom) / 2}px`,
    } as CSSProperties;
  }
  const isometric = mode === 'isometric';
  const {width: worldPixelW, height: worldPixelH} = isometric
    ? getVillageProjectionSize(logicalWidth, logicalHeight)
    : {width: logicalWidth, height: logicalHeight};
  const style = {
    width: worldPixelW,
    height: worldPixelH,
  } as CSSProperties & Record<string, string | number>;

  const availableWidth = Math.max(220, viewport.width - inventoryRailWidth);
  const availableHeight = Math.max(1, viewport.height - (usesTouchLayout(viewport) ? dialogueBarHeight + getMobileControlsHeight(viewport) : 0));
  const scale = Math.max(getWorldScale(viewport, availableWidth, availableHeight, worldPixelW, worldPixelH),
    EXPANDED_VILLAGE_ENABLED && scene==='outside' && region==='farm-village' ? Math.max(1,viewport.width/1024,viewport.height/704) : 0);
  const scaledWorldW = worldPixelW * scale;
  const scaledWorldH = worldPixelH * scale;
  const feet = {x: (player.x + 0.5) * TILE, y: (player.y + 0.5) * TILE};
  const focus = isometric ? projectVillagePoint(feet.x, feet.y, logicalHeight) : feet;
  const playerCenterX = focus.x * scale;
  const playerCenterY = focus.y * scale;

  const desiredLeft = availableWidth / 2 - playerCenterX;
  const desiredTop = availableHeight / 2 - playerCenterY;
  const left = scaledWorldW <= availableWidth
    ? (availableWidth - scaledWorldW) / 2
    : clamp(desiredLeft, availableWidth - scaledWorldW, 0);
  const top = scaledWorldH <= availableHeight
    ? (availableHeight - scaledWorldH) / 2
    : clamp(desiredTop, availableHeight - scaledWorldH, 0);

  style['--world-scale'] = String(scale);
  style['--camera-left'] = `${left.toFixed(2)}px`;
  style['--camera-top'] = `${top.toFixed(2)}px`;
  return style;
}

type GameRenderer = 'dom' | 'phaser';

function parseGameRenderer(): GameRenderer {
  if (typeof window === 'undefined') return 'phaser';
  const searchParams = new URLSearchParams(window.location.search);
  return searchParams.get('renderer') === 'dom' ? 'dom' : 'phaser';
}

export function MossbellFarmGame() {
  const [gameStarted, setGameStarted] = useState(false);
  const [canContinue, setCanContinue] = useState(() => hasSavedGame([
    GAME_PROGRESS_STORAGE_KEY,
    FARM_STORAGE_KEY,
    FISHING_STORAGE_KEY,
    VILLAGE_LIFE_STORAGE_KEY,
    OPEN_WORLD_STORAGE_KEY,
    FORAGING_STORAGE_KEY,
    HUNTING_STORAGE_KEY,
    INTERIOR_STORAGE_KEY,
    ECONOMY_STORAGE_KEY,
    SHIPPING_STORAGE_KEY,
    TOOL_PROGRESSION_STORAGE_KEY,
    SEASON_STORAGE_KEY,
    WEATHER_STORAGE_KEY,
    FESTIVAL_STORAGE_KEY,
    STORY_STORAGE_KEY,
  ]));
  const [typedNameLength, setTypedNameLength] = useState(0);
  const [restoredGameProgress] = useState(() => loadGameProgress());
  const [restoredInteriorSave] = useState(() => loadInteriorSave());
  const [activeInterior, setActiveInterior] = useState<InteriorId | null>(restoredInteriorSave.currentInterior);
  const [scene, setScene] = useState<SceneId>(() => activeInterior ? 'interior' : 'outside');
  const [openWorldState, setOpenWorldState] = useState<OpenWorldState>(() => {
    const restoredWorld = loadOpenWorldState();
    if (!restoredInteriorSave.currentInterior) return restoredWorld;
    const { region, position } = restoredInteriorSave.lastOutdoor;
    return {
      ...restoredWorld,
      currentRegion: region,
      positions: { ...restoredWorld.positions, [region]: getSafeRegionPosition(region, position) },
    };
  });
  const [player, setPlayer] = useState<Player>(() => activeInterior
    ? { ...INTERIOR_INFO[activeInterior].entry, walking: false, step: 0 }
    : { ...openWorldState.positions[openWorldState.currentRegion], walking: false, step: 0 });
  const [dialogue, setDialogue] = useState<Dialogue | null>(null);
  const [dialoguePage, setDialoguePage] = useState(0);
  const [journal, setJournal] = useState<string[]>(restoredGameProgress.journal);
  const [harvestCount, setHarvestCount] = useState(restoredGameProgress.harvestCount);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeInventoryTab, setActiveInventoryTab] = useState<InventoryTab>('bag');
  const [seedGroup, setSeedGroup] = useState<SeedGroup>('garden');
  const [selectedInventoryId, setSelectedInventoryId] = useState<InventoryItemId>('field-journal');
  const [acquiredItemId, setAcquiredItemId] = useState<InventoryItemId | null>(null);
  const [activeMenuTab, setActiveMenuTab] = useState<MenuTab>('map');
  const [showLabels, setShowLabels] = useState(false);
  const [showHints, setShowHints] = useState(true);
  const [restoredPlacements] = useState(() => recoverVillagePlacements(loadFarmState(), loadVillageLifeState()));
  const [farmState, setFarmState] = useState<FarmState>(restoredPlacements.farm);
  const [savedQuestStage, setQuestStage] = useState<QuestStage>(() =>
    restoredGameProgress.marketReceiptRequired && !farmState.marketDelivery.length ? 'deliver-market' : restoredGameProgress.questStage);
  const questStage = farmState.marketDelivery.length ? 'complete' : savedQuestStage;
  const [lateMarketStage, setLateMarketStage] = useState(() =>
    questStage === 'complete' ? restoredGameProgress.lateMarketStage : 'sign');
  const meetingJun = questStage === 'complete' && lateMarketStage === 'jun';
  const marketReunion = questStage === 'complete' && lateMarketStage === 'return';
  const [lingeringMeeting, setLingeringMeeting] = useState<InteriorId | 'market' | null>(null);
  const junInRoom = meetingJun || (activeInterior !== null && activeInterior === lingeringMeeting);
  const vendorsAtStall = marketReunion || lingeringMeeting === 'market';
  const marketDisplayCrops: readonly CropType[] = questStage === 'complete' && !farmState.marketDelivery.length
    ? LEGACY_MARKET_STOCK : farmState.marketDelivery;
  const [villageLifeState, setVillageLifeState] = useState<VillageLifeState>(restoredPlacements.life);
  const [seasonState, setSeasonState] = useState<SeasonState>(() => loadSeasonState(villageLifeState.day));
  const [weatherState, setWeatherState] = useState<WeatherState>(() => loadWeatherState(seasonState));
  const [festivalState, setFestivalState] = useState<FestivalState>(() => loadFestivalState());
  const [storyState, setStoryState] = useState<StoryState>(() => loadStoryState());
  const [storyCutscene, setStoryCutscene] = useState<StoryCutsceneId | null>(null);
  const [economyState, setEconomyState] = useState<EconomyState>(() => loadEconomyState());
  const [shippingState, setShippingState] = useState<ShippingState>(() => loadShippingState(villageLifeState.day));
  const [toolProgressionState, setToolProgressionState] = useState<ToolProgressionState>(() => loadToolProgressionState());
  const [commerceView, setCommerceView] = useState<CommerceView>(null);
  const [commerceNotice, setCommerceNotice] = useState('');
  const [shippingCategory, setShippingCategory] = useState<ShippingCategory>('farm');
  const [purchaseQuantity, setPurchaseQuantity] = useState(1);
  const [earningsFeedback, setEarningsFeedback] = useState<EarningsFeedback | null>(null);
  const [lifeFrame, setLifeFrame] = useState(0);
  const [npcMotionTick, setNpcMotionTick] = useState(0);
  const [lifeFeedback, setLifeFeedback] = useState<LifeFeedback | null>(null);
  const [fishingState, setFishingState] = useState<FishingState>(() => loadFishingState());
  const [fishingRodSelected, setFishingRodSelected] = useState(false);
  const [fishingSession, setFishingSession] = useState<FishingSession>(idleFishingSession);
  const [fishingFeedback, setFishingFeedback] = useState<FishingFeedback | null>(null);
  const [fishingRippleFrame, setFishingRippleFrame] = useState(0);
  const [foragingState, setForagingState] = useState<ForagingState>(() => loadForagingState());
  const [huntingState, setHuntingState] = useState<HuntingState>(() => syncHuntingDay(loadHuntingState(), villageLifeState.day));
  const [pickaxeSelected, setPickaxeSelected] = useState(false);
  const [fenceHammerSelected, setFenceHammerSelected] = useState(false);
  const [ranchBuildPiece, setRanchBuildPiece] = useState<RanchFencePieceKind>('fence');
  const [forageFeedback, setForageFeedback] = useState<ForageFeedback | null>(null);
  const [regionTransition, setRegionTransition] = useState<RegionTransitionState | null>(null);
  const [interiorTransition, setInteriorTransition] = useState<InteriorTransitionState | null>(null);
  const [fastTravelReady, setFastTravelReady] = useState(false);
  const [timeMode, setTimeMode] = useState<TimeMode>(() => loadTimeMode());
  const [villageElapsedMs, setVillageElapsedMs] = useState(0);
  const [celebration, setCelebration] = useState<CelebrationState | null>(null);
  const [harvestFeedback, setHarvestFeedback] = useState<HarvestFeedback | null>(null);
  const [farmActionFeedback, setFarmActionFeedback] = useState<FarmActionFeedback | null>(null);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => loadAudioSettings());
  const [audioTrack, setAudioTrack] = useState<AudioTrackId | 'silent'>('silent');
  const [playerAction, setPlayerAction] = useState<{ kind: PlayerAction; frame: number } | null>(null);
  const [viewport, setViewport] = useState<ViewportSize>(getInitialViewport);
  const [requestedRenderer] = useState<GameRenderer>(parseGameRenderer);
  const useCodeBarn = USE_CODE_BARN;
  const useCodeVillage = VILLAGE_ART_MODE === 'code';
  const useFrontage = VILLAGE_ART_MODE === 'frontage';
  const [phaserReady, setPhaserReady] = useState(false);
  const [phaserRenderer, setPhaserRenderer] = useState<'webgl' | 'canvas' | 'none'>('none');
  const [phaserFallback, setPhaserFallback] = useState<string | null>(null);
  const [phaserCameraView, setPhaserCameraView] = useState<PhaserCameraViewState | null>(null);
  const [mobileInventoryOpen, setMobileInventoryOpen] = useState(false);
  const mobileInventoryToggleRef = useRef<HTMLButtonElement>(null);
  const closeMobileInventory = useCallback(() => {
    if (mobileInventoryOpen) mobileInventoryToggleRef.current?.focus({ preventScroll: true });
    setMobileInventoryOpen(false);
  }, [mobileInventoryOpen]);

  const pressedDirectionsRef = useRef<HeldMovementKey[]>([]);
  const moveFrameRef = useRef<number | null>(null);
  const lastMoveAtRef = useRef(0);
  const gameStartedRef = useRef(gameStarted);
  const knownInventoryIdsRef = useRef<Set<InventoryItemId>>(new Set(['field-journal', 'farm-catalog', 'ranch-journal', 'forage-journal', 'hunting-journal']));
  const itemPickupTimerRef = useRef<number | null>(null);
  const movePlayerRef = useRef<(direction: Direction) => void>(() => undefined);
  const interactRef = useRef<() => void>(() => undefined);
  const stopWalkingRef = useRef<() => void>(() => undefined);
  const villageClockStartedAtRef = useRef(Date.now());
  const celebrationTimerRef = useRef<number | null>(null);
  const harvestFeedbackTimerRef = useRef<number | null>(null);
  const farmActionFeedbackTimerRef = useRef<number | null>(null);
  const lastHarvestAtRef = useRef(0);
  const harvestComboCountRef = useRef(0);
  const fishingStateRef = useRef(fishingState);
  const farmStateRef = useRef(farmState);
  const fishingSessionRef = useRef<FishingSession>(idleFishingSession);
  const fishingCastTimerRef = useRef<number | null>(null);
  const fishingBiteTimerRef = useRef<number | null>(null);
  const fishingEscapeTimerRef = useRef<number | null>(null);
  const fishingResultTimerRef = useRef<number | null>(null);
  const cancelFishingRef = useRef<(reason: 'move' | 'tool' | 'scene') => void>(() => undefined);
  const selectFarmToolRef = useRef<(tool: FarmTool) => void>(() => undefined);
  const selectFishingRodRef = useRef<() => void>(() => undefined);
  const selectPickaxeRef = useRef<() => void>(() => undefined);
  const selectFenceHammerRef = useRef<() => void>(() => undefined);
  const villageLifeStateRef = useRef(villageLifeState);
  const seasonStateRef = useRef(seasonState);
  const weatherStateRef = useRef(weatherState);
  const festivalStateRef = useRef(festivalState);
  const storyStateRef = useRef(storyState);
  const economyStateRef = useRef(economyState);
  const shippingStateRef = useRef(shippingState);
  const toolProgressionStateRef = useRef(toolProgressionState);
  const commerceViewRef = useRef<CommerceView>(commerceView);
  const earningsFeedbackTimerRef = useRef<number | null>(null);
  const lifeFeedbackTimerRef = useRef<number | null>(null);
  const lastAutoDayCycleRef = useRef(0);
  const previousTimeModeRef = useRef(timeMode);
  const openWorldStateRef = useRef(openWorldState);
  const foragingStateRef = useRef(foragingState);
  const huntingStateRef = useRef(huntingState);
  const forageFeedbackTimerRef = useRef<number | null>(null);
  const regionTransitionTimerRef = useRef<number | null>(null);
  const regionTransitionPendingRef = useRef(false);
  const interiorTransitionTimerRef = useRef<number | null>(null);
  const interiorTransitionPendingRef = useRef(false);
  const lastOutdoorRef = useRef(restoredInteriorSave.lastOutdoor);
  const audioControllerRef = useRef<RegionAudioController | null>(null);
  const desiredAudioTrackRef = useRef<AudioTrackId>('village-day');
  const playerActionTimerRefs = useRef<number[]>([]);
  const storyActionSequenceRef = useRef(0);
  const storyCutsceneTimerRef = useRef<number | null>(null);
  const gameplayInputEnabled = gameStarted && !menuOpen && !commerceView && !storyCutscene && !regionTransition && !interiorTransition && !mobileInventoryOpen && !dialogue;
  const gameplayInputEnabledRef = useRef(gameplayInputEnabled);
  gameplayInputEnabledRef.current = gameplayInputEnabled;
  const advanceDialogue = useCallback(() => {
    if (!dialogue) return;
    const next = advanceDialoguePage(dialogue.dialogue, dialoguePage);
    if (next.complete) {
      const event = dialogue.lateMarketEvent;
      if (event) {
        setLateMarketStage(stage => advanceLateMarket(questStage, stage, event));
        setJournal(entries => addUnique(entries, dialogue.journalTitle));
        if (event === 'visit-market') setLingeringMeeting('market');
        else if (event === 'talk-jun') setLingeringMeeting(activeInterior);
      }
      setDialogue(null);
      setDialoguePage(0);
    } else {
      setDialoguePage(next.page);
    }
  }, [activeInterior, dialogue, dialoguePage, questStage]);

  useEffect(() => {
    setDialoguePage(0);
  }, [dialogue]);

  useEffect(() => {
    if (gameplayInputEnabled) return;
    pressedDirectionsRef.current = [];
    if (moveFrameRef.current !== null) window.cancelAnimationFrame(moveFrameRef.current);
    moveFrameRef.current = null;
    stopWalkingRef.current();
  }, [gameplayInputEnabled]);

  const villageTime = getVillageTime(timeMode, villageElapsedMs);
  const currentRegion = openWorldState.currentRegion;
  const outsideWorldSize = getRegionWorldSize(currentRegion);
  const villageOutside = gameStarted && scene === 'outside' && currentRegion === 'farm-village';
  const expandedActive = EXPANDED_VILLAGE_ENABLED && villageOutside;
  const codeVillageActive = useCodeVillage && gameStarted && (scene === 'interior' || currentRegion === 'farm-village');
  const frontageActive = useFrontage && villageOutside;
  const isometricVillage = expandedActive || frontageActive;
  const fullMapOverview = scene === 'outside' && isLandRegion(currentRegion) && !isometricVillage;
  const illustratedVillage = villageOutside && !isometricVillage && !codeVillageActive;
  const displayAsset = useCallback((asset:string,id='',pose:ActorPose={}) => {
    if(!codeVillageActive)return asset;
    // Thumbnails for other regions retain their existing artwork outside this slice.
    if(asset.includes('/maps/')&&!asset.includes('farm-village-')&&!asset.endsWith('-interior.png'))return asset;
    return getVillageImageUrl(codeAssetFromSource(asset,id,pose));
  },[codeVillageActive]);
  const discoveredLandCount = LAND_REGION_IDS.filter((region) => openWorldState.discovered.includes(region)).length;
  const phaserOutdoorRequested = requestedRenderer === 'phaser'
    && gameStarted
    && scene === 'outside';
  const usePhaserOutdoor = phaserOutdoorRequested && !phaserFallback;
  useEffect(() => {
    setPhaserReady(false);
    setPhaserCameraView(null);
  }, [usePhaserOutdoor]);
  const effectiveRenderer: GameRenderer = usePhaserOutdoor ? 'phaser' : 'dom';
  const currentInteriorInfo = activeInterior ? INTERIOR_INFO[activeInterior] : null;
  const activeFestival = getActiveFestival(seasonState);
  const todayDemandItems = getDailyDemandItems(seasonState);
  const activeFestivalCompleted = activeFestival ? hasCompletedFestival(festivalState, activeFestival.id, seasonState.year) : false;
  const storyChapterView = getStoryChapterView(storyState);
  const storyDestination = getStoryDestination(storyState);
  const storyCalendarMarkers = getStoryCalendarMarkers();
  const seasonWeatherLine = `${SEASON_INFO[seasonState.season].label} ${seasonState.day} · ${WEATHER_INFO[weatherState.weather].label}`;
  desiredAudioTrackRef.current = activeFestival && currentRegion === 'farm-village' ? 'night' : getAudioTrack(currentRegion, villageTime.isNight);
  const villageKeeperPose = useMemo(() => activeFestival && currentRegion === 'farm-village'
    ? { ...FESTIVAL_NPC_POSITIONS[0], facing: 'down' as const, frame: NPC_IDLE_FRAME, moving: false }
    : getNpcPatrolPose(VILLAGE_NPC_PATROLS.villageKeeper[villageTime.phase], npcMotionTick),
  [activeFestival, currentRegion, npcMotionTick, villageTime.phase]);
  const lifeNpcEntities = useMemo<Entity[]>(() => LIFE_NPC_IDS.map((id) => {
    const info = LIFE_NPC_INFO[id];
    const festivalIndex = id === 'farmer-hana' ? 1 : 2;
    const festivalPosition = FESTIVAL_NPC_POSITIONS[festivalIndex];
    const route = VILLAGE_NPC_PATROLS[id][villageTime.phase];
    const stall = VILLAGE_BUILDING_LAYOUT.market;
    const position = vendorsAtStall
      ? { x: id === 'farmer-hana' ? stall.x - 1 : stall.x + stall.w, y: stall.y + stall.h - 2,
        facing: id === 'farmer-hana' ? 'right' as const : 'left' as const, frame: NPC_IDLE_FRAME, moving: false }
      : activeFestival && currentRegion === 'farm-village'
      ? { ...festivalPosition, facing: 'down' as const, frame: NPC_IDLE_FRAME, moving: false }
      : getNpcPatrolPose(route, npcMotionTick,
        id === 'farmer-hana' && route.start.y === route.end.y ? [0, 1, 2, 3] : undefined);
    return {
      id: lifeNpcEntityIds[id],
      scene: 'outside',
      name: info.name,
      kind: 'npc',
      x: position.x,
      y: position.y,
      w: 1,
      h: 2,
      range: 1.8,
      sprite: getNpcSprite(lifeNpcRemasterIds[id], position.facing, position.frame, position.moving),
      label: info.role,
      prompt: `${info.name}에게 오늘의 생활 이야기를 듣는다.`,
      journalTitle: info.journalTitle,
      dialogue: [],
      tags: ['Village Life', info.role, villageTime.phase, position.moving ? 'Walking' : 'Idle'],
      npcMotion: position.moving ? 'walking' : 'idle',
      npcFrame: position.frame,
      npcFacing: position.facing,
    };
  }), [activeFestival, currentRegion, vendorsAtStall, npcMotionTick, villageTime.phase]);
  const openWorldNpcEntities = useMemo<Entity[]>(() => (Object.keys(OPEN_WORLD_NPC_INFO) as OpenWorldNpcId[])
    .filter((id) => OPEN_WORLD_NPC_INFO[id].region === currentRegion)
    .map((id) => {
      const info = OPEN_WORLD_NPC_INFO[id];
      const scheduled = getOpenWorldNpcPosition(id, villageTime.phase);
      const position = getNpcPatrolPose(createNearbyPatrol(
        scheduled,
        NPC_PHASE_FACING[villageTime.phase],
        id === 'mine-keeper' ? 8 : 0,
        id === 'mine-keeper' ? 'vertical' : 'horizontal',
      ), npcMotionTick);
      return {
        id: openWorldNpcEntityIds[id],
        scene: 'outside',
        name: `${info.name} · ${info.role}`,
        kind: 'npc',
        x: position.x,
        y: position.y,
        w: 1,
        h: 2,
        range: 1.8,
        sprite: getNpcSprite(openWorldNpcRemasterIds[id], position.facing, position.frame),
        label: info.name,
        prompt: `${info.name}에게 지역 이야기를 듣는다.`,
        journalTitle: `${info.role} ${info.name}`,
        dialogue: [],
        tags: ['Open World NPC', info.role, villageTime.phase, position.moving ? 'Walking' : 'Idle'],
        npcMotion: position.moving ? 'walking' : 'idle',
        npcFrame: position.frame,
        npcFacing: position.facing,
      };
    }), [currentRegion, npcMotionTick, villageTime.phase]);
  const travelPostEntity = useMemo<Entity | null>(() => {
    const position = FAST_TRAVEL_POSTS[currentRegion];
    const entityId = travelPostEntityIds[currentRegion];
    if (!position || !entityId) return null;
    return {
      id: entityId,
      scene: 'outside',
      name: `${REGION_INFO[currentRegion].label} Signpost`,
      kind: 'prop',
      x: position.x,
      y: position.y,
      w: 1,
      h: 1,
      range: 1.8,
      sprite: '/assets/art-remaster-v1/props/travel-sign.png',
      label: 'TRAVEL',
      prompt: '발견한 지역으로 빠르게 이동할 수 있는 표지판이다.',
      journalTitle: `${REGION_INFO[currentRegion].label} 여행 표지판`,
      dialogue: [],
      tags: ['Fast travel', currentRegion],
    };
  }, [currentRegion]);
  const seaRouteEntity = useMemo<Entity | null>(() => {
    if (currentRegion === 'river-coast') {
      return {
        id: 'coastBoatDock',
        scene: 'outside',
        name: 'Mossbell Ferry',
        kind: 'prop',
        ...RIVER_COAST_DOCK_TRIGGER,
        sprite: SEA_ROUTE_BOAT_ASSETS.up,
        label: 'BOARD',
        prompt: '작은 배를 타고 모스벨 앞바다로 나간다.',
        journalTitle: 'River Coast의 작은 선착장',
        dialogue: [],
        tags: ['Sea Route', 'Boat', 'River Coast'],
      };
    }
    if (currentRegion === SEA_ROUTE_REGION_ID) {
      return {
        id: 'seaReturnBuoy',
        scene: 'outside',
        name: 'Harbor Return Buoy',
        kind: 'prop',
        ...SEA_ROUTE_RETURN_TRIGGER,
        label: 'DOCK',
        prompt: '붉은 부표를 따라 River Coast 선착장으로 돌아간다.',
        journalTitle: 'Mossbell Sea 귀환 부표',
        dialogue: [],
        tags: ['Sea Route', 'Return', 'Harbor'],
      };
    }
    return null;
  }, [currentRegion]);
  const mineCavernEntity = useMemo<Entity | null>(() => {
    if (currentRegion === 'mine-foothill') {
      return {
        id: 'mineCavernGate',
        scene: 'outside',
        name: '지하 동굴 입구',
        kind: 'prop',
        ...MINE_FOOTHILL_CAVERN_TRIGGER,
        label: 'ENTER',
        prompt: '바위 틈 아래로 이어진 동굴 입구로 내려간다.',
        journalTitle: 'Mine Foothill의 동굴 입구',
        dialogue: [],
        tags: ['Mine', 'Cavern', 'Expedition'],
      };
    }
    if (currentRegion === MINE_CAVERN_REGION_ID) {
      return {
        id: 'cavernReturnLift',
        scene: 'outside',
        name: '지상행 승강기',
        kind: 'prop',
        ...MINE_CAVERN_RETURN_TRIGGER,
        label: 'RETURN',
        prompt: '로프 승강기를 타고 Mine Foothill로 돌아간다.',
        journalTitle: 'Mossbell Cavern 귀환 승강기',
        dialogue: [],
        tags: ['Cavern', 'Return', 'Lift'],
      };
    }
    return null;
  }, [currentRegion]);
  const festivalEntity = useMemo<Entity | null>(() => activeFestival && currentRegion === 'farm-village' ? {
    id: 'festivalDisplay',
    scene: 'outside',
    name: activeFestival.label,
    kind: 'prop',
    x: FESTIVAL_INTERACTION_POSITION.x,
    y: FESTIVAL_INTERACTION_POSITION.y,
    w: 2,
    h: 2,
    range: 2.1,
    sprite: activeFestival.propAsset,
    label: activeFestivalCompleted ? 'COMPLETE' : activeFestival.interactionLabel,
    prompt: activeFestivalCompleted ? '올해의 축제 기록이 완성됐다.' : `${activeFestival.interactionLabel}에 참여한다.`,
    journalTitle: activeFestival.journalTitle,
    dialogue: [],
    tags: ['Festival', activeFestival.id, `Year ${seasonState.year}`],
  } : null, [activeFestival, activeFestivalCompleted, currentRegion, seasonState.year]);
  const waterMarkerEntity = useMemo<Entity | null>(() => {
    if (currentRegion !== 'river-coast' || storyState.chapters.summer !== 'active' || storyState.progress.summerMarkerRestored) return null;
    const ready = storyState.progress.summerFishCaught && storyState.progress.summerForageCollected && storyState.progress.summerOreMined;
    return {
      id: 'waterMarker',
      scene: 'outside',
      name: 'Old Waterway Marker',
      kind: 'prop',
      x: 17,
      y: 10,
      w: 1,
      h: 1,
      range: 1.9,
      sprite: '/assets/art-remaster-v1/props/crystal-altar.png',
      label: ready ? 'RESTORE' : 'WATER MARKER',
      prompt: ready ? '모은 재료로 오래된 물길 표식을 복원한다.' : '희미한 홈이 남은 오래된 물길 표식이다.',
      journalTitle: 'River Coast의 오래된 물길 표식',
      dialogue: [],
      tags: ['Main Story', 'Summer', ready ? 'Ready' : 'Missing materials'],
    };
  }, [currentRegion, storyState.chapters.summer, storyState.progress]);
  const currentInteriorEntities = useMemo(
    () => activeInterior
      ? [...getInteriorEntities(activeInterior), ...getInteriorActorEntities(activeInterior, villageTime.phase, lifeFrame, junInRoom)]
      : [],
    [activeInterior, lifeFrame, junInRoom, villageTime.phase],
  );
  const currentEntities = useMemo(
    () => {
      if (scene === 'interior') return currentInteriorEntities;
      if (currentRegion === 'farm-village') {
        const villageEntities = [...outsideEntities, ...lifeNpcEntities, ...(travelPostEntity ? [travelPostEntity] : [])]
          .map((entity) => entity.id === 'villageKeeper'
            ? {
              ...entity,
              x: villageKeeperPose.x,
              y: villageKeeperPose.y,
              npcMotion: villageKeeperPose.moving ? 'walking' as const : 'idle' as const,
              npcFrame: villageKeeperPose.frame,
              npcFacing: villageKeeperPose.facing,
            }
            : entity);
        return festivalEntity ? [...villageEntities, festivalEntity] : villageEntities;
      }
      return [
        ...openWorldNpcEntities,
        ...(travelPostEntity ? [travelPostEntity] : []),
        ...(waterMarkerEntity ? [waterMarkerEntity] : []),
        ...(seaRouteEntity ? [seaRouteEntity] : []),
        ...(mineCavernEntity ? [mineCavernEntity] : []),
      ];
    },
    [currentInteriorEntities, currentRegion, festivalEntity, lifeNpcEntities, mineCavernEntity, openWorldNpcEntities, scene, seaRouteEntity, travelPostEntity, villageKeeperPose, waterMarkerEntity],
  );
  const canTillFarmCell = useCallback((x: number, y: number) => {
    if (scene !== 'outside' || currentRegion !== 'farm-village') return false;
    if (!isFarmVillageTillableTerrain(x, y) || isRanchAreaCell(x, y)) return false;
    return !isBlockedByEntity(x, y, scene, currentRegion, currentEntities, activeInterior, villageLifeState.fencePieces);
  }, [activeInterior, currentEntities, currentRegion, scene, villageLifeState.fencePieces]);
  const nearbyFarmPlot = useMemo(
    () => scene === 'outside' && currentRegion === 'farm-village' ? getFarmInteractionTarget(player, farmState.plots) : null,
    [currentRegion, farmState.plots, player, scene],
  );
  const questStock = getFirstQuestStock(farmState, shippingState.entries);
  const seedCount = Object.values(economyState.seedInventory).reduce((total, count) => total + count, 0);
  const episodeGuide = questStage === 'complete' ? getLateMarketGuide(lateMarketStage, activeInterior) : undefined;
  const questGuide = episodeGuide ?? getFirstQuestGuide(questStage, harvestCount, farmState.plots, {
    ...questStock,
    interior: activeInterior,
    nearbyPlotId: nearbyFarmPlot?.id,
    cropInfo: FARM_CROP_INFO,
    shelfVisited: currentInteriorEntities.some(entity => entity.id === 'shopSeedShelf' && journal.includes(entity.journalTitle)),
    seedCount,
    selectedSeedCount: economyState.seedInventory[farmState.selectedSeed],
  });
  const nearby = useMemo(
    () => getNearestEntity(player, currentEntities, questGuide.targetId),
    [currentEntities, player, questGuide.targetId],
  );
  const specialGateNearby = scene === 'outside' && Boolean(nearby && ['coastBoatDock', 'seaReturnBuoy', 'mineCavernGate', 'cavernReturnLift'].includes(nearby.id));
  const fenceBuildMode = scene === 'outside' && fenceHammerSelected && !specialGateNearby;
  const episodeInteraction = Boolean(!fenceBuildMode && episodeGuide && nearby && (nearby.id === episodeGuide.targetId ||
    ((meetingJun || marketReunion) && nearby.id === 'rancherJun') || (marketReunion && nearby.id === 'farmerHana')));
  const farmBuildTarget = useMemo(
    () => scene === 'outside' && currentRegion === 'farm-village' && farmState.selectedTool === 'hoe' && !fishingRodSelected && !pickaxeSelected && !fenceHammerSelected
      ? getFarmBuildTarget(player, farmState.plots, canTillFarmCell)
      : null,
    [canTillFarmCell, currentRegion, farmState.plots, farmState.selectedTool, fenceHammerSelected, fishingRodSelected, pickaxeSelected, player, scene],
  );
  const canPlaceRanchFenceCell = useCallback((x: number, y: number) => {
    if (scene !== 'outside' || currentRegion !== 'farm-village') return false;
    if (isVillageForestFootpath(x, y)) return false;
    if (x <= 0 || x >= outsideWorldSize.width - 1 || y <= 0 || y >= outsideWorldSize.height - 1) return false;
    if (x === player.x && y === player.y) return false;
    if (isFishingWaterCell(x, y, currentRegion) || isRegionBlocked(currentRegion, x, y)) return false;
    if (currentEntities.some((entity) => (
      x >= entity.x && x < entity.x + entity.w && y >= entity.y && y < entity.y + entity.h
    ))) return false;
    if (farmState.plots.some((plot) => plot.x === x && plot.y === y)) return false;
    return !ANIMAL_IDS.some((id) => {
      const position = getAnimalPosition(id, villageTime.phase, lifeFrame);
      return Math.abs(position.x - x) < 0.7 && Math.abs(position.y - y) < 0.7;
    });
  }, [currentEntities, currentRegion, farmState.plots, lifeFrame, player.x, player.y, scene, villageTime.phase]);
  const ranchFenceTarget = useMemo<RanchFenceTarget | null>(() => {
    if (!fenceHammerSelected || scene !== 'outside' || currentRegion !== 'farm-village') return null;
    const [deltaX, deltaY] = directionDelta[player.facing];
    const x = player.x + deltaX;
    const y = player.y + deltaY;
    const existing = villageLifeState.fencePieces.find((piece) => piece.x === x && piece.y === y);
    if (existing) return { id: existing.id, x, y, action: 'remove', kind: existing.kind };
    if (!canPlaceRanchFenceCell(x, y)) return null;
    return { id: `ranch-fence-${x}-${y}`, x, y, action: 'place', kind: ranchBuildPiece };
  }, [canPlaceRanchFenceCell, currentRegion, fenceHammerSelected, player.facing, player.x, player.y, ranchBuildPiece, scene, villageLifeState.fencePieces]);
  const fishingCastTarget = useMemo(
    () => scene === 'outside' && fishingRodSelected && fishingSession.status === 'idle'
      ? getFishingCastTarget(player, currentRegion)
      : null,
    [currentRegion, fishingRodSelected, fishingSession.status, player, scene],
  );
  const activeFishingSpot = fishingSession.spot;
  const fishingHasPriority = fishingSession.status !== 'idle' || Boolean(fishingCastTarget);
  const nearbyAnimal = useMemo(
    () => scene === 'outside' && currentRegion === 'farm-village' && !villageTime.isNight ? getNearestAnimal(player, villageTime.phase, lifeFrame) : null,
    [currentRegion, lifeFrame, player, scene, villageTime.isNight, villageTime.phase],
  );
  const nearbyForageNode = useMemo(
    () => scene === 'outside' ? getNearestForageNode(foragingState, currentRegion, player) : null,
    [currentRegion, foragingState, player, scene],
  );
  const canShowFarmHint = !fishingHasPriority && !fenceHammerSelected && !nearbyAnimal;
  const huntingRegion = currentRegion === 'whisper-forest' || currentRegion === MINE_CAVERN_REGION_ID
    ? currentRegion
    : null;
  const nearbyHuntingTrack = useMemo(
    () => scene === 'outside' && huntingRegion ? getNearestHuntingTrack(huntingState, huntingRegion, player) : null,
    [huntingRegion, huntingState, player, scene],
  );
  const nearbyHuntingEncounter = useMemo(
    () => scene === 'outside' && huntingRegion ? getNearestHuntingEncounter(huntingState, huntingRegion, player) : null,
    [huntingRegion, huntingState, player, scene],
  );
  const visibleHuntingTracks = useMemo(
    () => huntingRegion ? getVisibleHuntingTrackDefinitions(huntingState, huntingRegion) : [],
    [huntingRegion, huntingState],
  );
  const activeHuntingEncounter = useMemo(
    () => huntingRegion ? getActiveHuntingEncounter(huntingState, huntingRegion) : null,
    [huntingRegion, huntingState],
  );
  const typedTitle = INTRO_TITLE.slice(0, typedNameLength);
  const allOpenWorldNpcEntities = useMemo<Entity[]>(() => (Object.keys(OPEN_WORLD_NPC_INFO) as OpenWorldNpcId[]).map((id) => {
    const info = OPEN_WORLD_NPC_INFO[id];
    const position = getOpenWorldNpcPosition(id, villageTime.phase);
    return { id: openWorldNpcEntityIds[id], scene: 'outside', name: `${info.name} · ${info.role}`, kind: 'npc', x: position.x, y: position.y, w: 1, h: 2, range: 1.8, sprite: getNpcSprite(openWorldNpcRemasterIds[id], NPC_PHASE_FACING[villageTime.phase], 0), label: info.name, prompt: '', journalTitle: `${info.role} ${info.name}`, dialogue: [], tags: ['Open World NPC'] };
  }), [villageTime.phase]);
  const allEntities = useMemo(() => [...outsideEntities, ...lifeNpcEntities, ...allOpenWorldNpcEntities, ...allInteriorEntities], [allOpenWorldNpcEntities, lifeNpcEntities]);
  const entityJournalEntries = journal.map<JournalEntry>((title) => ({ id: `entity-${title}`, journalTitle: title }));
  const farmJournalEntries = FARM_CROPS
    .filter((crop) => farmState.inventory[crop] > 0)
    .map<JournalEntry>((crop) => ({ id: `farm-${crop}`, journalTitle: FARM_CROP_INFO[crop].journalTitle }));
  const fishJournalEntries = fishingState.discovered
    .map<JournalEntry>((fish) => ({ id: `fish-${fish}`, journalTitle: `${FISH_INFO[fish].habitat.toUpperCase()} 도감: ${FISH_INFO[fish].label}` }));
  const ranchJournalEntries = [
    ...villageLifeState.discoveredAnimals.map<JournalEntry>((animal) => ({ id: `animal-${animal}`, journalTitle: `목장 기록: ${ANIMAL_INFO[animal].name}` })),
    ...villageLifeState.discoveredProducts.map<JournalEntry>((product) => ({ id: `product-${product}`, journalTitle: `목장 생산품: ${PRODUCT_INFO[product].label}` })),
  ];
  const forageJournalEntries = foragingState.discovered.map<JournalEntry>((item) => ({ id: `forage-${item}`, journalTitle: `탐험 기록: ${FORAGE_ITEM_INFO[item].label}` }));
  const huntingJournalEntries = huntingState.journal.map<JournalEntry>((wildlife) => ({ id: `hunt-${wildlife}`, journalTitle: `현장 관찰: ${HUNTING_WILDLIFE_INFO[wildlife].label}` }));
  const economyJournalEntries = economyState.milestones.map<JournalEntry>((milestone) => ({ id: `economy-${milestone}`, journalTitle: `성장 기록: ${ECONOMY_MILESTONE_LABELS[milestone]}` }));
  const seasonJournalEntries = seasonState.discoveredSeasons.map<JournalEntry>((season) => ({ id: `season-${season}`, journalTitle: `계절 기록: ${SEASON_INFO[season].label}` }));
  const festivalJournalEntries = festivalState.journal.map<JournalEntry>((entry) => ({ id: `festival-${entry}`, journalTitle: entry }));
  const storyJournalEntries = storyState.journal.map<JournalEntry>((entry) => ({ id: `story-${entry}`, journalTitle: entry }));
  const journalEntries: JournalEntry[] = [...entityJournalEntries, ...farmJournalEntries, ...fishJournalEntries, ...ranchJournalEntries, ...forageJournalEntries, ...huntingJournalEntries, ...economyJournalEntries, ...seasonJournalEntries, ...festivalJournalEntries, ...storyJournalEntries];
  const totalJournalCount = journal.length + farmJournalEntries.length + fishJournalEntries.length + ranchJournalEntries.length + forageJournalEntries.length + huntingJournalEntries.length + economyJournalEntries.length + seasonJournalEntries.length + festivalJournalEntries.length + storyJournalEntries.length;
  const totalJournalEntries = allEntities.length + FARM_CROPS.length + FISH_IDS.length + ANIMAL_IDS.length + RANCH_PRODUCTS.length + FORAGE_ITEM_IDS.length + HUNTING_WILDLIFE_IDS.length + 17;
  const readyFarmPlotCount = farmState.plots.filter((plot) => plot.stage === 'ready').length;
  const totalFarmHarvest = FARM_CROPS.reduce((total, crop) => total + farmState.inventory[crop], 0);
  const playerFrames = PLAYER_WALK_SPRITES[player.facing];
  const playerFrameIndex = player.walking ? player.step % playerFrames.length : frontageActive || expandedActive ? 1 : 0;
  const playerSprite = playerAction ? PLAYER_ACTION_SPRITES[playerAction.kind][playerAction.frame] : playerFrames[playerFrameIndex];
  const isSailing = scene === 'outside' && currentRegion === SEA_ROUTE_REGION_ID;
  const worldPlayerSprite = isSailing ? SEA_ROUTE_BOAT_ASSETS[player.facing] : playerSprite;
  const dialogueOpen = dialogue !== null;
  const isMobileInventory = usesTouchLayout(viewport);
  const isTouchLandscape = isMobileInventory && viewport.width > viewport.height;
  const speaker = dialogue?.speakers?.[dialoguePage];
  const dialoguePortraitNpc = speaker
    ? marketPortraits[speaker]
    : dialogue ? entityPortraitNpcIds[dialogue.id] : undefined;
  const dialoguePortrait = dialogue && dialoguePortraitNpc
    ? NPC_PORTRAITS[dialoguePortraitNpc][getDialoguePortraitExpression(dialogue)]
    : null;
  const {
    dialogueBarHeight,
    inventoryRailWidth,
    inventoryContentWidth,
  } = getGameChromeLayout(viewport, dialogueOpen);
  const questObjective = questGuide.instruction;
  const questPlot = farmState.plots.find(plot => plot.id === questGuide.plotId);
  const questWaypoint = scene === 'outside' && currentRegion !== 'farm-village' ? undefined
    : questPlot ? { ...questPlot, w: 1, h: 1 } : currentEntities.find(entity => entity.id === questGuide.targetId);
  const storyWaypoint = !episodeGuide && questStage === 'complete' && scene === 'outside' && currentRegion === storyDestination.region
    ? currentEntities.find(entity => entity.id === storyDestination.entityId) : undefined;
  const showMarketReceipt = currentRegion === 'farm-village' && scene === 'outside'
    && marketDisplayCrops.length === 3 && dialogue?.marketReceipt;
  const guideWaypoint = showMarketReceipt ? currentEntities.find(entity => entity.id === 'market') : questWaypoint ?? storyWaypoint;
  const mapEntities = currentEntities;
  const menuTabs: MenuTab[] = ['map', 'calendar', 'journal', 'audio', 'setup', 'reset'];
  const questStageIndex = FIRST_QUEST_ORDER.indexOf(questStage);
  const fishBasketDescription = fishingState.discovered.length > 0
    ? fishingState.discovered.map((fish) => `${FISH_INFO[fish].label} ${fishingState.inventory[fish]}`).join(' · ')
    : '아직 연못에서 잡은 물고기가 없다.';
  const shippingAvailability = useMemo(() => getShippingAvailability({
    farm: farmState,
    fishing: fishingState,
    villageLife: villageLifeState,
    foraging: foragingState,
  }), [farmState, fishingState, foragingState, villageLifeState]);
  const shippingRows = useMemo(() => [...new Set([
    ...Object.keys(shippingAvailability),
    ...Object.keys(shippingState.entries),
  ])]
    .map((itemId) => itemId as ShippingItemId)
    .filter((itemId) => getShippingItemMeta(itemId).tab === shippingCategory)
    .filter((itemId) => (shippingAvailability[itemId] ?? 0) > 0 || getPendingQuantity(shippingState, itemId) > 0),
  [shippingAvailability, shippingCategory, shippingState]);
  const getTodayShippingUnitPrice = useCallback((itemId: string) => (
    Math.round(getShippingUnitPrice(itemId) * getDemandPriceMultiplier(itemId, seasonState))
  ), [seasonState]);
  const pendingShippingTotal = Object.entries(shippingState.entries).reduce((total, [itemId, quantity]) => (
    total + getTodayShippingUnitPrice(itemId) * Number(quantity ?? 0)
  ), 0);
  const inventoryItems = useMemo<InventoryItem[]>(() => {
    const items: Array<InventoryItem & { unlocked: boolean }> = [
      ...foragingState.crafted.map((id): InventoryItem & { unlocked: boolean } => ({
        id,
        name: CRAFT_RECIPES[id].label,
        category: '제작 장비 · 사용 중',
        description: CRAFT_RECIPES[id].description,
        tab: 'bag',
        tone: 'tools',
        ...(id === 'wood-basket' ? { icon: ShoppingBasket } : { asset: EFFECT_SPRITES.bobber }),
        unlocked: true,
      })),
      {
        id: 'field-journal',
        name: '농장 수첩',
        category: 'RECORD',
        description: `모스벨에서 발견한 장소와 생물 ${totalJournalCount}개가 정리되어 있다.`,
        tone: 'journal',
        tab: 'bag',
        icon: BookOpen,
        unlocked: true,
      },
      {
        id: 'quest-note',
        name: '의뢰 쪽지',
        category: 'QUEST',
        description: '장터지기의 편지. 첫 장날의 가판대를 농장에서 기른 작물 세 개로 채워 달라고 한다.',
        tone: 'quest',
        tab: 'bag',
        icon: Mail,
        unlocked: questStageIndex >= 1,
      },
      {
        id: 'tool-kit',
        name: '씨앗 꾸러미',
        category: 'FARM',
        description: '가방의 농장 탭에서 씨앗을 고른 뒤, 갈아 둔 밭에 심을 수 있어요.',
        tone: 'tools',
        tab: 'bag',
        asset: TOOL_SPRITES.seeds,
        unlocked: questStageIndex >= 2,
      },
      {
        id: 'village-harvest',
        name: '오늘의 수확물',
        category: 'QUEST',
        description: `장날을 준비하며 수확한 작물 기록. ${harvestCount}/3개 수확.`,
        tone: 'harvest',
        tab: 'bag',
        icon: Sprout,
        quantity: harvestCount,
        unlocked: harvestCount > 0,
      },
      {
        id: 'completion-badge',
        name: '첫 의뢰 완료 배지',
        category: 'MILESTONE',
        description: '장날에 첫 수확물을 납품한 농부에게 주는 작은 나무 배지.',
        tone: 'complete',
        tab: 'bag',
        icon: CheckCircle2,
        unlocked: questStage === 'complete',
      },
      {
        id: 'story-letter',
        name: '빛바랜 편지',
        category: 'MAIN STORY',
        description: '오래전 종지기가 남긴 편지. 사계절의 종과 네 인장에 관한 기록이 적혀 있다.',
        tone: 'story',
        tab: 'bag',
        asset: STORY_ASSETS.fadedLetter,
        unlocked: storyState.progress.letterRead,
      },
      {
        id: 'story-bell-keepsake',
        name: '모스벨 종 기념품',
        category: 'MOSSBELL KEEPER',
        description: '사계절의 종을 다시 울린 마을지기에게 남은 작은 종 모양 기념품.',
        tone: 'story',
        tab: 'bag',
        asset: STORY_ASSETS.bellKeepsake,
        unlocked: storyState.rewards.includes('bell-keepsake'),
      },
      {
        id: 'festival-harvest-ribbon',
        name: FESTIVAL_INFO['harvest-night'].rewardLabel,
        category: 'FESTIVAL SOUVENIR',
        description: 'Harvest Night에 수확물을 출품한 해마다 한 번 받는 붉은 리본.',
        tone: 'complete',
        tab: 'bag',
        asset: '/assets/seasons-v1/festivals/harvest-ribbon.png',
        quantity: festivalState.souvenirs['harvest-ribbon'],
        unlocked: festivalState.souvenirs['harvest-ribbon'] > 0,
      },
      {
        id: 'festival-starlight-charm',
        name: FESTIVAL_INFO['starlight-festival'].rewardLabel,
        category: 'FESTIVAL SOUVENIR',
        description: 'Starlight Festival 등불을 밝힌 해마다 한 번 받는 별빛 부적.',
        tone: 'complete',
        tab: 'bag',
        asset: '/assets/seasons-v1/festivals/starlight-charm.png',
        quantity: festivalState.souvenirs['starlight-charm'],
        unlocked: festivalState.souvenirs['starlight-charm'] > 0,
      },
      {
        id: 'farm-catalog',
        name: '씨앗 도감',
        category: 'FARM',
        description: '감자·딸기·당근·토마토·옥수수·호박의 수확 기록.',
        tone: 'harvest',
        tab: 'farm',
        icon: Sprout,
        unlocked: true,
      },
      ...FARM_CROPS.map((crop): InventoryItem & { unlocked: boolean } => ({
        id: farmInventoryItemIds[crop],
        name: FARM_CROP_INFO[crop].label,
        category: 'HARVEST',
        description: `${FARM_CROP_INFO[crop].description} · NORMAL ${farmState.qualityInventory[crop].normal} / SILVER ${farmState.qualityInventory[crop].silver} / GOLD ${farmState.qualityInventory[crop].gold}`,
        tone: FARM_CROP_INFO[crop].tone as InventoryTone,
        tab: 'farm',
        asset: CROP_ITEM_SPRITES[crop],
        quantity: farmState.inventory[crop],
        crop,
        quality: farmState.qualityInventory[crop],
        unlocked: farmState.inventory[crop] > 0,
      })),
      {
        id: 'fish-basket',
        name: '월드 어획함',
        category: 'FISHING',
        description: fishBasketDescription,
        tone: 'fish',
        tab: 'bag',
        asset: FISH_INFO[fishingState.lastCaught ?? fishingState.discovered[0] ?? 'bluegill'].asset,
        quantity: fishingState.totalCaught,
        unlocked: fishingState.totalCaught > 0,
      },
      {
        id: 'ranch-journal',
        name: '목장 일지',
        category: 'RANCH',
        description: `마을 ${villageLifeState.day}일차 · 완벽 돌봄 연속 ${villageLifeState.perfectCareStreak}일 · 동물 ${villageLifeState.discoveredAnimals.length}/${ANIMAL_IDS.length}`,
        tone: 'animal',
        tab: 'ranch',
        icon: BookOpen,
        unlocked: true,
      },
      ...RANCH_PRODUCTS.map((product): InventoryItem & { unlocked: boolean } => ({
        id: `product-${product}`,
        name: PRODUCT_INFO[product].label,
        category: 'RANCH PRODUCT',
        description: PRODUCT_INFO[product].description,
        tone: product,
        tab: 'ranch',
        asset: PRODUCT_INFO[product].asset,
        quantity: villageLifeState.products[product],
        unlocked: villageLifeState.products[product] > 0,
      })),
      ...ANIMAL_IDS.map((animal): InventoryItem & { unlocked: boolean } => ({
        id: `animal-${animal}`,
        name: ANIMAL_INFO[animal].name,
        category: ANIMAL_INFO[animal].species.toUpperCase(),
        description: `친밀도 ${villageLifeState.animals[animal].affection}/5 · ${ANIMAL_INFO[animal].species === 'chicken' ? '달걀을 낳는 닭' : '우유를 주는 소'}`,
        tone: 'animal',
        tab: 'ranch',
        asset: ANIMAL_SPRITES[ANIMAL_INFO[animal].species].idle,
        unlocked: villageLifeState.discoveredAnimals.includes(animal),
      })),
      {
        id: 'forage-journal',
        name: '탐험 채집 일지',
        category: 'FORAGE',
        description: `육지 발견 ${discoveredLandCount}/${LAND_REGION_IDS.length} · 채집 도감 ${foragingState.discovered.length}/${FORAGE_ITEM_IDS.length} · 탐험 의뢰 ${foragingState.completedNpcQuests}회 완료`,
        tone: 'forage',
        tab: 'forage',
        icon: Compass,
        unlocked: true,
      },
      {
        id: 'hunting-journal',
        name: '현장 관찰 수첩',
        category: 'HUNTING',
        description: `발견 생물 ${huntingState.journal.length}/${HUNTING_WILDLIFE_IDS.length} · 관찰 보상 ${getTotalHuntingRewards(huntingState)}개 · 발자국을 따라 조용히 관찰한다.`,
        tone: 'hunt',
        tab: 'forage',
        icon: Compass,
        unlocked: true,
      },
      ...HUNTING_REWARD_IDS.map((reward): InventoryItem & { unlocked: boolean } => ({
        id: `hunting-${reward}`,
        name: HUNTING_REWARD_INFO[reward].label,
        category: 'FIELD OBSERVATION',
        description: HUNTING_REWARD_INFO[reward].description,
        tone: 'hunt',
        tab: 'forage',
        asset: HUNTING_REWARD_INFO[reward].asset,
        quantity: huntingState.inventory[reward],
        unlocked: huntingState.inventory[reward] > 0,
      })),
      ...FORAGE_ITEM_IDS.map((item): InventoryItem & { unlocked: boolean } => ({
        id: `forage-${item}`,
        name: FORAGE_ITEM_INFO[item].label,
        category: FORAGE_ITEM_INFO[item].category === 'forest' ? 'FOREST FIND' : 'MINE FIND',
        description: FORAGE_ITEM_INFO[item].description,
        tone: FORAGE_ITEM_INFO[item].rare ? 'crystal' : FORAGE_ITEM_INFO[item].category === 'mine' ? 'ore' : 'forage',
        tab: 'forage',
        asset: FORAGE_ITEM_INFO[item].asset,
        quantity: foragingState.inventory[item],
        unlocked: foragingState.inventory[item] > 0,
      })),
    ];

    return items.filter((item) => item.unlocked);
  }, [farmState.inventory, farmState.qualityInventory, festivalState.souvenirs, fishBasketDescription, fishingState.discovered, fishingState.lastCaught, fishingState.totalCaught, foragingState, harvestCount, huntingState, openWorldState.discovered.length, questStage, questStageIndex, storyState.progress.letterRead, storyState.rewards, totalJournalCount, villageLifeState]);
  const activeInventoryItems = useMemo(
    () => inventoryItems.filter((item) => item.tab === activeInventoryTab),
    [activeInventoryTab, inventoryItems],
  );
  const inventorySlots = useMemo(
    () => Array.from({ length: Math.max(12, activeInventoryItems.length) }, (_, index) => activeInventoryItems[index] ?? null),
    [activeInventoryItems],
  );
  const selectedInventoryItem = activeInventoryItems.find((item) => item.id === selectedInventoryId) ?? activeInventoryItems[0] ?? inventoryItems[0];
  const acquiredItem = acquiredItemId ? inventoryItems.find((item) => item.id === acquiredItemId) ?? null : null;
  const VillageTimeIcon = villageTime.isNight ? Moon : Sun;
  const villageKeeperSprite = getNpcSprite('lumi', villageKeeperPose.facing, villageKeeperPose.frame);
  const celebrationCopy = celebration ? CELEBRATION_COPY[celebration.kind] : null;
  const visibleFishingTarget = activeFishingSpot ?? fishingCastTarget;
  const currentAmbientSprites = useMemo(
    () => REGION_AMBIENT_SPRITES[currentRegion].filter((sprite) => (
      sprite.kind !== 'water' && (sprite.kind !== 'window' || villageTime.isNight)
    )).filter(sprite=>!expandedActive||sprite.id.includes('farm')||sprite.id.includes('shop'))
      .map(sprite => {
        if (illustratedVillage) return { ...sprite, ...illustratedVillageLights[sprite.id] };
        if (!expandedActive) return sprite;
        return { ...sprite, x: sprite.x + (sprite.id.includes('shop') ? 38 : 6), y: sprite.y + (sprite.id.includes('shop') ? 9 : 3) };
      }),
    [currentRegion, villageTime.isNight, expandedActive, illustratedVillage],
  );
  const selectedGameTool = fenceHammerSelected ? 'fence-hammer' : pickaxeSelected ? 'pickaxe' : fishingRodSelected ? 'fishing-rod' : farmState.selectedTool;
  const sceneWorldWidth = getSceneWorldWidth(scene, currentRegion);
  const marketStallAsset = ['code-village:building:market-stall', ...marketDisplayCrops].join(':');
  const marketDecor = questStage !== 'complete' ? 'hidden'
    : lateMarketStage === 'complete' || (dialogue?.lateMarketEvent === 'visit-market' && dialoguePage > 0) ? 'complete' : 'sign';
  const sceneWorldHeight = getSceneWorldHeight(scene, currentRegion);
  const domWorldCameraStyle = useMemo(
    () => getDomWorldCameraStyle(player, viewport, scene, inventoryRailWidth, dialogueBarHeight, currentRegion,
      fullMapOverview ? 'overview' : isometricVillage ? 'isometric' : 'follow'),
    [inventoryRailWidth, player, viewport, scene, dialogueBarHeight, currentRegion, isometricVillage, fullMapOverview],
  );
  const phaserWorldCameraStyle = useMemo(() => {
    const zoom = phaserCameraView?.zoom ?? 1;
    const scrollX = phaserCameraView?.scrollX ?? 0;
    const scrollY = phaserCameraView?.scrollY ?? 0;
    const size = isometricVillage ? getVillageProjectionSize(sceneWorldWidth * TILE, sceneWorldHeight * TILE)
      : {width: sceneWorldWidth * TILE, height: sceneWorldHeight * TILE};
    return {
      width: size.width, height: size.height,
      '--world-scale': String(zoom),
      '--camera-left': `${(-scrollX * zoom).toFixed(2)}px`,
      '--camera-top': `${(-scrollY * zoom).toFixed(2)}px`,
    } as CSSProperties;
  }, [phaserCameraView, sceneWorldHeight, sceneWorldWidth, isometricVillage]);
  function worldLabelPosition(x: number, y: number, offsetY = 0) {
    const point = isometricVillage ? projectVillagePoint(x, y, sceneWorldHeight * TILE) : {x, y};
    return {left: point.x, top: point.y + offsetY};
  }
  const labels = {
    found: forageFeedback && worldLabelPosition(forageFeedback.x * TILE, forageFeedback.y * TILE, -52),
    life: lifeFeedback && worldLabelPosition(lifeFeedback.x * TILE, lifeFeedback.y * TILE, -66),
    catch: activeFishingSpot && worldLabelPosition(activeFishingSpot.bobberX * TILE, activeFishingSpot.bobberY * TILE, -112),
    harvest: harvestFeedback && worldLabelPosition(harvestFeedback.x * TILE, harvestFeedback.y * TILE, -28),
    quest: guideWaypoint && worldLabelPosition(Math.max(60, (guideWaypoint.x + guideWaypoint.w / 2) * TILE), (guideWaypoint.y + guideWaypoint.h) * TILE, showMarketReceipt ? -96 : questGuide.plotId ? -TILE * 1.5 : -8),
    forage: nearbyForageNode && worldLabelPosition((nearbyForageNode.x + 0.5) * TILE, nearbyForageNode.y * TILE),
    fishing: fishingCastTarget && worldLabelPosition((fishingCastTarget.standX + 0.5) * TILE, fishingCastTarget.standY * TILE),
  };
  const activeWorldCameraStyle = usePhaserOutdoor ? phaserWorldCameraStyle : domWorldCameraStyle;
  const phaserSnapshot = useMemo<PhaserWorldSnapshot>(() => {
    const phaserRegion = getPhaserWorldRegion(currentRegion, seasonState.season);
    const mapAsset = phaserRegion.mapAsset;
    const entitySprites = currentEntities.flatMap<PhaserSpriteSnapshot>((entity) => {
      const asset = entity.id === 'market' && !illustratedVillage ? marketStallAsset
        : entity.id === 'shippingBox' && illustratedVillage ? '/assets/village-landmarks/shipping-handcart.png'
        : entity.id === 'barn' && useCodeBarn ? CODE_BARN_ASSET
        : entity.id === 'villageKeeper' ? villageKeeperSprite : entity.sprite;
      if (!asset) return [];
      const isLifeNpc = Boolean(entityLifeNpcIds[entity.id] || entityOpenWorldNpcIds[entity.id]);
      if (entity.id === 'villageKeeper') {
        return [{ id: `entity-${entity.id}`, asset, x: entity.x * TILE - 8, y: entity.y * TILE, width: 48, height: 64, depth: getEntityDepth(entity) }];
      }
      if (isLifeNpc) {
        const frames = entity.id === 'farmerHana' && entity.npcMotion === 'walking'
          && (entity.npcFacing === 'left' || entity.npcFacing === 'right')
          ? NPC_WALK_SPRITES.hana[entity.npcFacing] : undefined;
        return [{
          id: `entity-${entity.id}`, asset, x: entity.x * TILE - 8, y: entity.y * TILE,
          width: 48, height: 64, depth: getEntityDepth(entity),
          frames,
          moveDurationMs: entity.id === 'farmerHana' ? NPC_PATROL_TICK_MS : undefined,
        }];
      }
      const entitySpriteHeight = entity.id === 'mailbox' ? 48 : entity.h * TILE;
      const sprite: PhaserSpriteSnapshot = {
        id: `entity-${entity.id}`,
        asset,
        x: entity.x * TILE,
        y: entity.y * TILE + entity.h * TILE - entitySpriteHeight,
        width: entity.w * TILE,
        height: entitySpriteHeight,
        depth: getEntityDepth(entity),
      };
      if (entity.id !== 'market') return [sprite];
      const stall = illustratedVillage ? getIllustratedMarketSprites(sprite, marketDisplayCrops) : [sprite];
      return [...stall, ...getLateMarketSprites(sprite, marketDecor)];
    });
    const visibleFencePieces = currentRegion === 'farm-village' ? villageLifeState.fencePieces : [];
    const fenceSprites = illustratedVillage ? getIllustratedFenceSprites(visibleFencePieces, TILE) : visibleFencePieces.map<PhaserSpriteSnapshot>((piece) => {
      const orientation = getRanchFenceOrientation(visibleFencePieces, piece.x, piece.y);
      const scale = orientation === 'horizontal' ? 1.24 : orientation === 'vertical' ? 1.18 : 1.12;
      const size = TILE * scale;
      return {
        id: `fence-${piece.id}`,
        asset: codeVillageActive && !isometricVillage
          ? `code-village:prop:${getVillageFenceJoint(visibleFencePieces, piece.x, piece.y, piece.kind === 'gate')}`
          : RANCH_FENCE_SPRITES[orientation],
        x: piece.x * TILE + (TILE - size) / 2,
        y: piece.y * TILE + (TILE - size) / 2,
        width: size,
        height: size,
        depth: 14 + (piece.y + 1) * 10,
      };
    });
    const visibleFarmPlots = currentRegion === 'farm-village' ? farmState.plots : [];
    const plots = visibleFarmPlots.map((plot, index) => {
      const ground: PhaserSpriteSnapshot = {
        id: `plot-${plot.id}-ground`,
        asset: illustratedVillage ? getVillageSoilAsset(visibleFarmPlots, plot) : getFarmGroundAsset(plot.stage),
        x: plot.x * TILE,
        y: plot.y * TILE,
        width: TILE,
        height: TILE,
        depth: 12 + (plot.y + 1) * 10,
      };
      const cropAsset = getFarmCropAsset(plot);
      return {
        id: `plot-${plot.id}-${index}`,
        ground,
        crop: cropAsset ? { ...ground, id: `plot-${plot.id}-crop`, asset: cropAsset, depth: ground.depth + 1 } : undefined,
      };
    });
    const animals = currentRegion !== 'farm-village' || villageTime.isNight ? [] : ANIMAL_IDS.map((animalId) => {
      const animal = villageLifeState.animals[animalId];
      const info = ANIMAL_INFO[animalId];
      const position = getAnimalPosition(animalId, villageTime.phase, lifeFrame);
      const status = getAnimalStatus(animal, villageTime.phase);
      const depth = 14 + Math.round((position.y + 1) * 10);
      const isCow = info.species === 'cow';
      return {
        id: animalId,
        body: {
          id: `animal-${animalId}`,
          asset: getAnimalSprite(animalId, villageTime.phase, lifeFrame, status),
          x: position.x * TILE + (isCow ? -3 : 0),
          y: position.y * TILE + (isCow ? -5 : 0),
          width: isCow ? 38 : 32,
          height: isCow ? 38 : 32,
          depth,
        },
        product: animal.product ? {
          id: `animal-${animalId}-product`,
          asset: PRODUCT_INFO[animal.product].asset,
          x: position.x * TILE + 19,
          y: position.y * TILE - 10,
          width: 18,
          height: 18,
          depth: depth + 2,
        } : undefined,
        mood: status === 'happy' ? {
          id: `animal-${animalId}-mood`,
          asset: EFFECT_SPRITES.heart,
          x: position.x * TILE + 7,
          y: position.y * TILE - 10,
          width: 18,
          height: 18,
          depth: depth + 1,
        } : undefined,
      };
    });
    const effects: PhaserSpriteSnapshot[] = currentAmbientSprites.map((sprite, index) => {
      const asset = sprite.kind === 'water'
        ? EFFECT_SPRITES.ripple[fishingRippleFrame]
        : sprite.kind === 'smoke'
          ? EFFECT_SPRITES.smoke
          : sprite.kind === 'crystal'
            ? EFFECT_SPRITES.crystal
            : sprite.kind === 'window'
              ? EFFECT_SPRITES.windowLight
              : '/assets/art-remaster-v1/props/wildflowers.png';
      const presentation = getAmbientSpritePresentation(sprite.kind, npcMotionTick, index);
      return {
        id: `ambient-${sprite.id}`,
        asset,
        x: sprite.x * TILE + presentation.offsetX,
        y: sprite.y * TILE + presentation.offsetY,
        width: sprite.kind === 'smoke' ? 28 : TILE,
        height: sprite.kind === 'smoke' ? 36 : TILE,
        depth: 2,
        alpha: presentation.alpha,
      };
    });
    if (farmActionFeedback) {
      effects.push({
        id: `farm-action-${farmActionFeedback.id}`,
        asset: FARM_ACTION_EFFECTS[farmActionFeedback.kind],
        x: farmActionFeedback.x * TILE,
        y: farmActionFeedback.y * TILE,
        width: TILE,
        height: TILE,
        depth: 905,
      });
    }
    if (visibleFishingTarget) {
      effects.push({
        id: `fishing-${visibleFishingTarget.id}-ripple`,
        asset: EFFECT_SPRITES.ripple[fishingRippleFrame],
        x: visibleFishingTarget.bobberX * TILE,
        y: visibleFishingTarget.bobberY * TILE,
        width: TILE,
        height: TILE,
        depth: 11 + visibleFishingTarget.bobberY * 10,
        alpha: 0.74,
      });
      if (activeFishingSpot && fishingSession.status !== 'success' && fishingSession.status !== 'escaped') {
        effects.push({
          id: `fishing-${visibleFishingTarget.id}-bobber`,
          asset: EFFECT_SPRITES.bobber,
          x: visibleFishingTarget.bobberX * TILE,
          y: visibleFishingTarget.bobberY * TILE,
          width: TILE,
          height: TILE,
          depth: 13 + visibleFishingTarget.bobberY * 10,
        });
      }
    }
    getVisibleForageNodes(foragingState, currentRegion).forEach((node) => {
      effects.push({
        id: `forage-${node.id}`,
        asset: FORAGE_ITEM_INFO[node.item].asset,
        x: node.x * TILE,
        y: node.y * TILE,
        width: TILE,
        height: TILE,
        depth: 12 + (node.y + 1) * 10,
      });
    });
    visibleHuntingTracks.forEach((track) => {
      effects.push({
        id: `hunt-track-${track.id}`,
        asset: EFFECT_SPRITES.note,
        x: track.position.x * TILE + 4,
        y: track.position.y * TILE + 5,
        width: 24,
        height: 24,
        depth: 13 + (track.position.y + 1) * 10,
      });
    });
    if (activeHuntingEncounter) {
      const wildlife = HUNTING_WILDLIFE_INFO[activeHuntingEncounter.wildlifeId];
      effects.push({
        id: `hunt-encounter-${activeHuntingEncounter.id}`,
        asset: wildlife.asset,
        x: activeHuntingEncounter.encounter.x * TILE - 8,
        y: activeHuntingEncounter.encounter.y * TILE - 32,
        width: 48,
        height: 64,
        depth: 14 + (activeHuntingEncounter.encounter.y + 1) * 10,
      });
    }

    const hints = [] as PhaserWorldSnapshot['hints'];
    const hasFocusedWorldTarget = Boolean(nearbyFarmPlot || nearbyAnimal || farmBuildTarget || ranchFenceTarget || (!specialGateNearby && (nearbyHuntingTrack || nearbyHuntingEncounter || nearbyForageNode)));
    if (gameplayInputEnabled && showHints && nearby && !hasFocusedWorldTarget && !(showMarketReceipt && nearby.id === 'market')) {
      hints.push({
        id: `nearby-${nearby.id}`,
        x: nearby.x * TILE,
        y: nearby.y * TILE,
        width: nearby.w * TILE,
        height: nearby.h * TILE,
        depth: getEntityDepth(nearby) + 3,
        tone: 'nearby',
        label: nearby.id === questGuide.targetId ? undefined : 'E',
      });
    }
    if (canShowFarmHint && nearbyFarmPlot && !farmBuildTarget) {
      hints.push({
        id: `nearby-${nearbyFarmPlot.id}`,
        x: nearbyFarmPlot.x * TILE,
        y: nearbyFarmPlot.y * TILE,
        width: TILE,
        height: TILE,
        depth: 500,
        tone: nearbyFarmPlot.stage === 'ready' ? 'ready' : 'nearby',
        label: showHints && !isCropGrowing(nearbyFarmPlot.stage) && nearbyFarmPlot.id !== questGuide.plotId ? 'E' : undefined,
      });
    }
    if (nearbyAnimal) {
      const position = getAnimalPosition(nearbyAnimal.id, villageTime.phase, lifeFrame);
      hints.push({ id: `nearby-${nearbyAnimal.id}`, x: position.x * TILE, y: position.y * TILE, width: TILE, height: TILE, depth: 500, tone: 'nearby', label: showHints ? 'E' : undefined });
    }
    if (nearbyHuntingTrack && !specialGateNearby) {
      hints.push({
        id: `nearby-hunt-track-${nearbyHuntingTrack.id}`,
        x: nearbyHuntingTrack.position.x * TILE,
        y: nearbyHuntingTrack.position.y * TILE,
        width: TILE,
        height: TILE,
        depth: 500,
        tone: 'nearby',
        label: showHints ? 'E' : undefined,
      });
    }
    if (nearbyHuntingEncounter && !specialGateNearby) {
      hints.push({
        id: `nearby-hunt-encounter-${nearbyHuntingEncounter.id}`,
        x: nearbyHuntingEncounter.encounter.x * TILE,
        y: nearbyHuntingEncounter.encounter.y * TILE,
        width: TILE,
        height: TILE,
        depth: 501,
        tone: 'nearby',
        label: showHints ? 'E' : undefined,
      });
    }
    if (canShowFarmHint && farmBuildTarget) {
      hints.push({ id: `build-${farmBuildTarget.id}`, x: farmBuildTarget.x * TILE, y: farmBuildTarget.y * TILE, width: TILE, height: TILE, depth: 500, tone: 'place', label: showHints ? 'E' : undefined });
    }
    const fenceHints: PhaserWorldSnapshot['hints'] = ranchFenceTarget ? [{
      id: `ranch-${ranchFenceTarget.id}`,
      x: ranchFenceTarget.x * TILE,
      y: ranchFenceTarget.y * TILE,
      width: TILE,
      height: TILE,
      depth: 501,
      tone: ranchFenceTarget.action === 'remove' ? 'remove' : 'place',
    }] : [];
    const playerWidth = isSailing ? 80 : playerAction ? 64 : 48;
    const playerHeight = isSailing ? 80 : 64;
    const snapshot:PhaserWorldSnapshot = {
      isometric: isometricVillage,
      revision: `${currentRegion}-${marketDecor}-${seasonState.year}-${seasonState.season}-${seasonState.day}-${villageTime.phase}-${lifeFrame}-${npcMotionTick}-${player.x}-${player.y}-${player.step}-${visibleFarmPlots.length}-${visibleFencePieces.length}-${getVisibleForageNodes(foragingState, currentRegion).length}-${visibleHuntingTracks.length}-${activeHuntingEncounter?.id ?? 'none'}-${regionTransition?.id ?? 0}-${regionTransition?.phase ?? 'idle'}`,
      region: currentRegion,
      worldWidth: phaserRegion.worldWidth,
      worldHeight: phaserRegion.worldHeight,
      compactViewport: !fullMapOverview,
      mapAsset,
      environment: {
        time: {
          mode: timeMode,
          phase: villageTime.phase,
          clock: villageTime.clock,
        },
        season: {
          year: seasonState.year,
          id: seasonState.season,
          day: seasonState.day,
        },
        weather: weatherState.weather,
      },
      inputEnabled: gameplayInputEnabled,
      transition: regionTransition,
      entities: illustratedVillage ? [...getVillageTrees(seasonState.season, TILE), ...getVillageFarmLandmarks(TILE), ...entitySprites] : entitySprites,
      fences: fenceSprites,
      plots,
      animals,
      effects,
      player: {
        id: 'player',
        asset: worldPlayerSprite,
        x: player.x * TILE - (isSailing ? 24 : playerAction ? 16 : 8),
        y: player.y * TILE - (isSailing ? 24 : 40),
        width: playerWidth,
        height: playerHeight,
        depth: getPlayerDepth(player),
        // Hand Phaser the directional walk cycle so it can animate the gait
        // between one-tile snapshots. Omitted while sailing or mid-action.
        frames: player.walking && !isSailing && !playerAction ? playerFrames : undefined,
      },
      hints: gameplayInputEnabled && !episodeInteraction ? (fenceBuildMode ? fenceHints : hints) : [],
    };
    if(expandedActive)return projectExpandedVillage(snapshot,Math.max(1,viewport.width/1024,viewport.height/704));
    if(frontageActive)return projectFarmhouseFrontage(snapshot);
    if(!codeVillageActive)return snapshot;
    const poses:Record<string,ActorPose>={player:{facing:player.facing,moving:player.walking,frame:playerAction?.frame??player.step%4,action:playerAction?.kind}};
    for(const entity of currentEntities)if(entity.kind==='npc')poses[`entity-${entity.id}`]={facing:entity.npcFacing,frame:entity.npcFrame,moving:entity.npcMotion==='walking'};
    return projectCodeVillageSnapshot(snapshot,poses);
  }, [
    activeFishingSpot,
    isometricVillage,
    fullMapOverview,
    illustratedVillage,
    marketDisplayCrops,
    marketDecor,
    episodeInteraction,
    fenceBuildMode,
    questGuide.plotId,
    showMarketReceipt,
    questGuide.targetId,
    marketStallAsset,
    activeHuntingEncounter,
    commerceView,
    currentAmbientSprites,
    codeVillageActive,
    frontageActive,
    expandedActive,
    viewport.width,
    viewport.height,
    currentEntities,
    currentRegion,
    farmActionFeedback,
    farmBuildTarget,
    canShowFarmHint,
    farmState.plots,
    fishingCastTarget,
    fishingRippleFrame,
    fishingSession.status,
    foragingState,
    gameStarted,
    gameplayInputEnabled,
    isSailing,
    isMobileInventory,
    lifeFrame,
    npcMotionTick,
    menuOpen,
    nearby,
    nearbyAnimal,
    nearbyForageNode,
    nearbyHuntingEncounter,
    nearbyHuntingTrack,
    nearbyFarmPlot,
    phaserReady,
    player,
    playerAction,
    playerFrames,
    playerSprite,
    ranchFenceTarget,
    regionTransition,
    seasonState.day,
    seasonState.season,
    seasonState.year,
    showHints,
    specialGateNearby,
    storyCutscene,
    timeMode,
    useCodeBarn,
    villageKeeperSprite,
    villageLifeState.animals,
    villageLifeState.fencePieces,
    villageTime.isNight,
    villageTime.clock,
    villageTime.phase,
    mobileInventoryOpen,
    visibleFishingTarget,
    visibleHuntingTracks,
    weatherState.weather,
    worldPlayerSprite,
  ]);
  const handleGameInputIntent = useCallback((intent: PhaserInputIntent) => {
    if (intent.type !== 'stop-moving' && !gameplayInputEnabledRef.current) return;
    if (intent.type === 'move') movePlayerRef.current(intent.direction);
    else if (intent.type === 'stop-moving') stopWalkingRef.current();
    else if (intent.type === 'interact') interactRef.current();
    else if (intent.tool === 'fishing-rod') selectFishingRodRef.current();
    else if (intent.tool === 'pickaxe') selectPickaxeRef.current();
    else if (intent.tool === 'fence-hammer') selectFenceHammerRef.current();
    else selectFarmToolRef.current(intent.tool);
  }, []);
  const handlePhaserReady = useCallback((renderer: 'webgl' | 'canvas') => {
    setPhaserReady(true);
    setPhaserRenderer(renderer);
  }, []);
  const handlePhaserError = useCallback((message: string) => {
    setPhaserReady(false);
    setPhaserRenderer('none');
    setPhaserFallback(message || 'Phaser could not start.');
  }, []);
  const miniMapExploredCells = scene === 'outside' ? openWorldState.exploredCells[currentRegion] : [];
  const miniMapMarkers = useMemo<MinimapMarker[]>(() => {
    if (scene !== 'outside') return [];
    const destination = !questGuide.targetId && currentRegion === storyDestination.region
      ? mapEntities.find(entity => entity.id === storyDestination.entityId) : undefined;
    const storyMarkers: MinimapMarker[] = destination ? [{
      id: `entity-${destination.id}`, kind: 'story', label: destination.name,
      x: destination.x + destination.w / 2, y: destination.y + destination.h / 2,
    }] : [];
    const exitMarkers = REGION_EXITS
      .filter((exit) => exit.from === currentRegion)
      .map<MinimapMarker>((exit) => ({
        id: `exit-${exit.id}`,
        kind: 'exit',
        edge: exit.edge,
        label: REGION_INFO[exit.to].label,
        x: exit.cells.reduce((total, cell) => total + cell.x, 0) / exit.cells.length + 0.5,
        y: exit.cells.reduce((total, cell) => total + cell.y, 0) / exit.cells.length + 0.5,
      }));
    const travelMarker = FAST_TRAVEL_POSTS[currentRegion]
      ? [{ id: `travel-${currentRegion}`, kind: 'fast-travel' as const, x: FAST_TRAVEL_POSTS[currentRegion].x + 0.5, y: FAST_TRAVEL_POSTS[currentRegion].y + 0.5 }]
      : [];
    const forageMarkers = getVisibleForageNodes(foragingState, currentRegion).map(getForageMapMarker);
    const huntingMarkers = [
      ...visibleHuntingTracks.map<MinimapMarker>((track) => ({
        id: `hunt-track-${track.id}`,
        kind: 'trail',
        x: track.position.x + 0.5,
        y: track.position.y + 0.5,
      })),
      ...(activeHuntingEncounter ? [{
        id: `hunt-encounter-${activeHuntingEncounter.id}`,
        kind: 'trail' as const,
        x: activeHuntingEncounter.encounter.x + 0.5,
        y: activeHuntingEncounter.encounter.y + 0.5,
      }] : []),
    ];
    const specialMarker: MinimapMarker[] = mineCavernEntity ? [{
      id: mineCavernEntity.id, kind: 'special', label: mineCavernEntity.name,
      x: mineCavernEntity.x + mineCavernEntity.w / 2,
      y: mineCavernEntity.y + mineCavernEntity.h / 2,
    }] : [];
    return getVisibleMinimapMarkers(
      [...storyMarkers, ...exitMarkers, ...travelMarker, ...forageMarkers, ...huntingMarkers, ...specialMarker],
      miniMapExploredCells,
    );
  }, [activeHuntingEncounter, currentRegion, questGuide.targetId, foragingState, mapEntities, mineCavernEntity, miniMapExploredCells, scene, storyDestination.entityId, storyDestination.region, visibleHuntingTracks]);
  const mineMapOpen = scene === 'outside' && Boolean(mineCavernEntity);
  const mineMapOres = mineMapOpen ? [...new Map(miniMapMarkers
    .filter(marker => marker.kind === 'resource' && marker.icon)
    .map(marker => [marker.icon, marker])).values()] : [];
  const miniMap = (
    <div className={`mini-map ${scene === 'outside' ? 'is-detailed' : ''}`} aria-label="Current game map" data-minimap="detailed-v1" data-mine-floor={mineMapOpen ? currentRegion : undefined} data-minimap-explored={scene === 'outside' ? miniMapExploredCells.length : undefined}>
      {scene === 'interior' && currentInteriorInfo && <img className="mini-map-image" src={displayAsset(currentInteriorInfo.mapAsset)} alt="" />}
      {scene === 'outside' && (
        <>
          <LocalMapArtwork world={phaserSnapshot} />
          {miniMapMarkers.map((marker) => (
            <i
              key={marker.id}
              className={`map-node node-${marker.kind}${marker.icon ? ' material-marker' : ''}`}
              title={marker.label}
              data-minimap-marker={marker.kind}
              data-exit-edge={marker.edge}
              data-mine-passage={marker.kind === 'special' ? marker.id : undefined}
              style={{ left: `${(marker.x / outsideWorldSize.width) * 100}%`, top: `${(marker.y / outsideWorldSize.height) * 100}%` }}
            >{marker.icon && <img src={marker.icon} alt={marker.label} />}
              {marker.edge && <span className="local-map-exit-label">{marker.label}</span>}
              {marker.kind === 'special' && <>
                {marker.id === 'mineCavernGate' ? <ArrowDownToLine aria-hidden="true" /> : <ArrowUpFromLine aria-hidden="true" />}
                <span className="local-map-exit-label">{marker.label}</span>
              </>}</i>
          ))}
        </>
      )}
      {scene !== 'outside' && mapEntities.map((entity) => (
        <i
          key={`${scene}-${entity.id}`}
          className={`map-node node-${entity.kind} ${nearby?.id === entity.id ? 'is-nearby' : ''} ${currentRegion === storyDestination.region && entity.id === storyDestination.entityId ? 'is-story-target' : ''}`}
          title={entity.name}
          data-story-target={currentRegion === storyDestination.region && entity.id === storyDestination.entityId ? 'true' : undefined}
          style={{ left: `${((entity.x + entity.w / 2) / sceneWorldWidth) * 100}%`, top: `${((entity.y + entity.h / 2) / sceneWorldHeight) * 100}%` }}
        />
      ))}
      <i
        className={`map-player ${scene === 'outside' ? classifyPlayerMarkerDirection(player.facing) : ''}`}
        role="img" aria-label="내 위치"
        data-minimap-player-direction={scene === 'outside' ? player.facing : undefined}
        style={{ left: `${((player.x + 0.5) / sceneWorldWidth) * 100}%`, top: `${((player.y + 0.5) / sceneWorldHeight) * 100}%` }}
      />
      {questWaypoint && <i className="map-node node-quest" data-quest-map-target={questGuide.targetId} title={questGuide.label} style={{ left: `${((questWaypoint.x + questWaypoint.w / 2) / sceneWorldWidth) * 100}%`, top: `${((questWaypoint.y + questWaypoint.h / 2) / sceneWorldHeight) * 100}%` }} />}
    </div>
  );

  const resetVillageClock = useCallback(() => {
    villageClockStartedAtRef.current = Date.now();
    lastAutoDayCycleRef.current = 0;
    setVillageElapsedMs(0);
  }, []);
  const beginPlay = useCallback(() => {
    resetVillageClock();
    setGameStarted(true);
  }, [resetVillageClock]);

  const continueGame = useCallback(() => {
    markGameStarted();
    setCanContinue(true);
    beginPlay();
  }, [beginPlay]);

  const newGame = useCallback(() => {
    const nextFarm = createInitialFarmState();
    const nextFishing = createInitialFishingState();
    const nextVillageLife = createInitialVillageLifeState();
    const nextEconomy = clearEconomyState();
    const nextShipping = clearShippingState(nextVillageLife.day);
    const nextToolProgression = clearToolProgressionState();
    const nextWorld = createInitialOpenWorldState();
    const nextForaging = createInitialForagingState(nextVillageLife.day);
    const nextHunting = createInitialHuntingState(nextVillageLife.day);
    const nextProgress = createInitialGameProgress();
    const nextSeason = createInitialSeasonState(nextVillageLife.day);
    const nextWeather = createInitialWeatherState(nextSeason);
    const nextFestival = createInitialFestivalState();
    const nextStory = createInitialStoryState();
    clearGameStorage([FARM_STORAGE_KEY, FISHING_STORAGE_KEY, VILLAGE_LIFE_STORAGE_KEY, OPEN_WORLD_STORAGE_KEY,
      FORAGING_STORAGE_KEY, HUNTING_STORAGE_KEY, INTERIOR_STORAGE_KEY, GAME_PROGRESS_STORAGE_KEY, GAME_STARTED_STORAGE_KEY,
      ECONOMY_STORAGE_KEY, SHIPPING_STORAGE_KEY, TOOL_PROGRESSION_STORAGE_KEY,
       SEASON_STORAGE_KEY, WEATHER_STORAGE_KEY, FESTIVAL_STORAGE_KEY, STORY_STORAGE_KEY]);
    setFarmState(nextFarm);
    farmStateRef.current = nextFarm;
    fishingStateRef.current = nextFishing;
    setFishingState(nextFishing);
    villageLifeStateRef.current = nextVillageLife;
    setVillageLifeState(nextVillageLife);
    seasonStateRef.current = nextSeason;
    setSeasonState(nextSeason);
    weatherStateRef.current = nextWeather;
    setWeatherState(nextWeather);
    festivalStateRef.current = nextFestival;
    setFestivalState(nextFestival);
    storyStateRef.current = nextStory;
    setStoryState(nextStory);
    if (storyCutsceneTimerRef.current !== null) window.clearTimeout(storyCutsceneTimerRef.current);
    storyCutsceneTimerRef.current = null;
    setStoryCutscene(null);
    economyStateRef.current = nextEconomy;
    setEconomyState(nextEconomy);
    shippingStateRef.current = nextShipping;
    setShippingState(nextShipping);
    toolProgressionStateRef.current = nextToolProgression;
    setToolProgressionState(nextToolProgression);
    commerceViewRef.current = null;
    setCommerceView(null);
    setEarningsFeedback(null);
    openWorldStateRef.current = nextWorld;
    setOpenWorldState(nextWorld);
    foragingStateRef.current = nextForaging;
    setForagingState(nextForaging);
    huntingStateRef.current = nextHunting;
    setHuntingState(nextHunting);
    setActiveInterior(null);
    setScene('outside');
    lastOutdoorRef.current = { region: 'farm-village', position: nextWorld.positions['farm-village'] };
    setPlayer({ ...nextWorld.positions['farm-village'], walking: false, step: 0 });
    setJournal(nextProgress.journal);
    setHarvestCount(nextProgress.harvestCount);
    setQuestStage(nextProgress.questStage);
    setLingeringMeeting(null);
    setLateMarketStage(nextProgress.lateMarketStage);
    setDialogue(null);
    setMenuOpen(false);
    markGameStarted();
    setCanContinue(true);
    setMobileInventoryOpen(false);
    setFishingRodSelected(false);
    setPickaxeSelected(false);
    setFenceHammerSelected(false);
    beginPlay();
  }, [beginPlay]);

  const triggerCelebration = useCallback((kind: CelebrationKind) => {
    if (celebrationTimerRef.current !== null) window.clearTimeout(celebrationTimerRef.current);
    setCelebration({ id: Date.now(), kind });
    celebrationTimerRef.current = window.setTimeout(() => {
      setCelebration(null);
      celebrationTimerRef.current = null;
    }, CELEBRATION_DURATION_MS);
  }, []);

  const closeStoryCutscene = useCallback(() => {
    if (storyCutsceneTimerRef.current !== null) window.clearTimeout(storyCutsceneTimerRef.current);
    storyCutsceneTimerRef.current = null;
    setStoryCutscene(null);
  }, []);

  const startStoryCutscene = useCallback((cutscene: StoryCutsceneId) => {
    if (storyCutsceneTimerRef.current !== null) window.clearTimeout(storyCutsceneTimerRef.current);
    pressedDirectionsRef.current = [];
    setMenuOpen(false);
    setCommerceView(null);
    commerceViewRef.current = null;
    setStoryCutscene(cutscene);
    storyCutsceneTimerRef.current = window.setTimeout(() => {
      setStoryCutscene(null);
      storyCutsceneTimerRef.current = null;
    }, STORY_CUTSCENES[cutscene].durationMs);
  }, []);

  const nextStoryActionId = useCallback((kind: string) => {
    storyActionSequenceRef.current += 1;
    return `${kind}:${Date.now()}:${storyActionSequenceRef.current}`;
  }, []);

  const dispatchStoryEvent = useCallback((event: StoryEvent) => {
    const result = applyStoryEvent(storyStateRef.current, event);
    if (!result.changed) return result;
    storyStateRef.current = result.state;
    setStoryState(result.state);
    if (result.cutscene) {
      startStoryCutscene(result.cutscene);
      triggerCelebration(result.cutscene === 'finale' ? 'starlight-festival' : 'npc-quest');
    }
    return result;
  }, [startStoryCutscene, triggerCelebration]);

  const openCommerce = useCallback((view: Exclude<CommerceView, null>) => {
    pressedDirectionsRef.current = [];
    commerceViewRef.current = view;
    setDialogue(null);
    setCommerceNotice('');
    setCommerceView(view);
    setPurchaseQuantity(1);
    setMenuOpen(false);
    if (view === 'shipping') setShippingCategory('farm');
  }, []);

  const closeCommerce = useCallback(() => {
    commerceViewRef.current = null;
    setCommerceView(null);
  }, []);

  const showEconomyMessage = useCallback((name: string, message: string, tags: string[]) => {
    if (commerceViewRef.current) {
      setCommerceNotice(message);
      return;
    }
    setDialogue({
      ...farmPatchEntity,
      name,
      label: 'ECONOMY',
      prompt: message,
      dialogue: [message],
      tags,
    });
  }, []);

  const buySeed = useCallback((crop: CropType) => {
    const result = purchaseSeed(economyStateRef.current, crop, purchaseQuantity);
    if (result.changed) {
      economyStateRef.current = result.state;
      setEconomyState(result.state);
    }
    setCommerceNotice(result.changed
      ? `${FARM_CROP_INFO[crop].label} 씨앗 ${purchaseQuantity}개를 샀어요. 가방에 ${result.state.seedInventory[crop]}개 있어요.`
      : result.message);
  }, [purchaseQuantity]);

  const buyFeed = useCallback(() => {
    const result = purchaseFeed(economyStateRef.current, purchaseQuantity);
    if (result.changed) {
      economyStateRef.current = result.state;
      setEconomyState(result.state);
    }
    showEconomyMessage('Ranch Supplies', result.message, ['Shop', 'Feed', result.changed ? 'Purchased' : 'Insufficient GOLD']);
  }, [purchaseQuantity, showEconomyMessage]);

  const upgradeTool = useCallback((tool: UpgradeToolId) => {
    const result = purchaseToolUpgrade(toolProgressionStateRef.current, tool, economyStateRef.current.gold);
    if (!result.changed) {
      showEconomyMessage('Tool Upgrade', result.message, ['Upgrade', tool, 'Unavailable']);
      return;
    }
    const paid = spendGold(economyStateRef.current, result.cost);
    if (!paid) return;
    toolProgressionStateRef.current = result.state;
    setToolProgressionState(result.state);
    const milestoneResult = syncProgressionMilestones(paid, areAllToolsMaxed(result.state));
    economyStateRef.current = milestoneResult.state;
    setEconomyState(milestoneResult.state);
    triggerCelebration('tool-upgraded');
    showEconomyMessage('TOOL UPGRADED', result.message, ['Upgrade', tool, `LV.${result.state.levels[tool]}`]);
  }, [showEconomyMessage, triggerCelebration]);

  const changeShipment = useCallback((itemId: ShippingItemId, direction: 'add' | 'remove') => {
    const result = direction === 'add'
      ? addToShipment(shippingStateRef.current, itemId, shippingAvailability[itemId] ?? 0, 1)
      : removeFromShipment(shippingStateRef.current, itemId, 1);
    if (!result.changed) return;
    shippingStateRef.current = result.state;
    setShippingState(result.state);
  }, [shippingAvailability]);

  const playPlayerAction = useCallback((kind: PlayerAction) => {
    playerActionTimerRefs.current.forEach((timer) => window.clearTimeout(timer));
    playerActionTimerRefs.current = [];
    setPlayer((current) => ({ ...current, walking: false }));
    setPlayerAction({ kind, frame: 0 });
    playerActionTimerRefs.current = [
      window.setTimeout(() => setPlayerAction({ kind, frame: 1 }), 150),
      window.setTimeout(() => setPlayerAction({ kind, frame: 2 }), 300),
      window.setTimeout(() => {
        setPlayerAction(null);
        playerActionTimerRefs.current = [];
      }, 520),
    ];
  }, []);

  const cancelPlayerAction = useCallback(() => {
    playerActionTimerRefs.current.forEach((timer) => window.clearTimeout(timer));
    playerActionTimerRefs.current = [];
    setPlayerAction(null);
  }, []);

  const showHarvestFeedback = useCallback((crop: CropType, quality: CropQuality, x: number, y: number) => {
    const now = Date.now();
    const count = getNextHarvestCombo(harvestComboCountRef.current, lastHarvestAtRef.current, now);
    harvestComboCountRef.current = count;
    lastHarvestAtRef.current = now;
    if (harvestFeedbackTimerRef.current !== null) window.clearTimeout(harvestFeedbackTimerRef.current);
    setHarvestFeedback({ id: now, crop, quality, count, x, y });
    harvestFeedbackTimerRef.current = window.setTimeout(() => {
      setHarvestFeedback(null);
      harvestFeedbackTimerRef.current = null;
    }, 1_450);
  }, []);

  const showFarmActionFeedback = useCallback((kind: FarmActionFeedback['kind'], x: number, y: number) => {
    if (farmActionFeedbackTimerRef.current !== null) window.clearTimeout(farmActionFeedbackTimerRef.current);
    setFarmActionFeedback({ id: Date.now(), kind, x, y });
    farmActionFeedbackTimerRef.current = window.setTimeout(() => {
      setFarmActionFeedback(null);
      farmActionFeedbackTimerRef.current = null;
    }, 520);
  }, []);

  const showLifeFeedback = useCallback((feedback: Omit<LifeFeedback, 'id'>) => {
    if (lifeFeedbackTimerRef.current !== null) window.clearTimeout(lifeFeedbackTimerRef.current);
    setLifeFeedback({ ...feedback, id: Date.now() });
    lifeFeedbackTimerRef.current = window.setTimeout(() => {
      setLifeFeedback(null);
      lifeFeedbackTimerRef.current = null;
    }, 1_450);
  }, []);

  const showForageFeedback = useCallback((feedback: Omit<ForageFeedback, 'id'>) => {
    if (forageFeedbackTimerRef.current !== null) window.clearTimeout(forageFeedbackTimerRef.current);
    setForageFeedback({ ...feedback, id: Date.now() });
    forageFeedbackTimerRef.current = window.setTimeout(() => {
      setForageFeedback(null);
      forageFeedbackTimerRef.current = null;
    }, 1_550);
  }, []);

  const updateFishingSession = useCallback((next: FishingSession) => {
    fishingSessionRef.current = next;
    setFishingSession(next);
  }, []);

  const clearFishingTimers = useCallback(() => {
    [fishingCastTimerRef, fishingBiteTimerRef, fishingEscapeTimerRef, fishingResultTimerRef].forEach((timerRef) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    });
  }, []);

  const showFishingDialogue = useCallback((name: string, lines: string[], tags: string[]) => {
    setDialogue({
      ...farmPatchEntity,
      name,
      label: 'FISH',
      prompt: lines[0],
      dialogue: lines,
      tags,
    });
  }, []);

  const finishFishingFailure = useCallback((reason: 'early' | 'late' | 'move' | 'tool' | 'scene') => {
    const current = fishingSessionRef.current;
    if (current.status !== 'casting' && current.status !== 'waiting' && current.status !== 'bite') return;

    clearFishingTimers();
    const reasonCopy = {
      early: ['TOO EARLY', '입질 전에 줄을 당겼습니다. 잔물결이 커질 때 E를 누르세요.'],
      late: ['ESCAPED', '입질 타이밍을 놓쳐 물고기가 빠져나갔습니다.'],
      move: ['LINE CANCELLED', '이동하면서 낚싯줄을 안전하게 거두었습니다.'],
      tool: ['TOOL CHANGED', '도구를 바꾸며 낚싯줄을 안전하게 거두었습니다.'],
      scene: ['LINE STORED', '장소를 옮기기 전에 낚싯줄을 안전하게 거두었습니다.'],
    }[reason];
    const escapedSession: FishingSession = { ...current, status: 'escaped' };
    updateFishingSession(escapedSession);
    setFishingFeedback({ id: Date.now(), tone: 'escaped', title: reasonCopy[0], detail: reasonCopy[1], fish: null });
    showFishingDialogue('Fishing', [reasonCopy[1], '잠시 후 같은 물가에서 다시 시도할 수 있습니다.'], ['Fishing', 'Escaped']);
    fishingResultTimerRef.current = window.setTimeout(() => {
      updateFishingSession(idleFishingSession);
      setFishingFeedback(null);
      fishingResultTimerRef.current = null;
    }, FISHING_RESULT_MS);
  }, [clearFishingTimers, showFishingDialogue, updateFishingSession]);

  const startFishing = useCallback((spot: FishingSpot) => {
    clearFishingTimers();
    const targetFish = chooseFish(villageTime.isNight, Math.random(), spot.habitat, seasonStateRef.current.season);
    const castingSession: FishingSession = { status: 'casting', spot, targetFish };
    updateFishingSession(castingSession);
    setPlayer((current) => ({ ...current, facing: spot.facing, walking: false }));
    playPlayerAction('fish-cast');
    setFishingFeedback({ id: Date.now(), tone: 'info', title: 'CAST', detail: `찌를 ${spot.habitat === 'pond' ? '연못' : spot.habitat === 'river' ? '강' : '해안'}에 던졌습니다.`, fish: null });
    showFishingDialogue(`${spot.habitat.toUpperCase()} Fishing`, ['찌를 던졌습니다. 움직이지 말고 잔물결을 지켜보세요.', '입질 표시가 뜨면 E 또는 모바일 E를 누르세요.'], ['Fishing', spot.habitat, villageTime.isNight ? 'Night pool' : 'Day pool']);

    fishingCastTimerRef.current = window.setTimeout(() => {
      const current = fishingSessionRef.current;
      if (current.status !== 'casting' || current.spot?.id !== spot.id) return;
      updateFishingSession({ ...current, status: 'waiting' });
      setFishingFeedback({ id: Date.now(), tone: 'info', title: 'WAIT', detail: '물결이 잠잠해집니다...', fish: null });
      fishingCastTimerRef.current = null;

      fishingBiteTimerRef.current = window.setTimeout(() => {
        const waiting = fishingSessionRef.current;
        if (waiting.status !== 'waiting' || waiting.spot?.id !== spot.id) return;
        updateFishingSession({ ...waiting, status: 'bite' });
        setDialogue(null);
        setDialoguePage(0);
        setFishingFeedback({ id: Date.now(), tone: 'bite', title: 'HIT!', detail: '지금 E를 누르세요!', fish: null });
        fishingBiteTimerRef.current = null;
        fishingEscapeTimerRef.current = window.setTimeout(() => {
          fishingEscapeTimerRef.current = null;
          finishFishingFailure('late');
        }, getFishingBiteWindow(FISHING_BITE_WINDOW_MS, toolProgressionStateRef.current.levels['fishing-rod'])
          + getCraftedBiteBonusMs(foragingStateRef.current));
      }, getBiteDelay(Math.random()));
    }, FISHING_CAST_MS);
  }, [clearFishingTimers, finishFishingFailure, playPlayerAction, showFishingDialogue, updateFishingSession, villageTime.isNight]);

  const completeFishingCatch = useCallback(() => {
    const current = fishingSessionRef.current;
    if (current.status !== 'bite' || !current.targetFish) return;

    clearFishingTimers();
    const fish = current.targetFish;
    const result = recordFishCatch(fishingStateRef.current, fish);
    fishingStateRef.current = result.state;
    setFishingState(result.state);
    dispatchStoryEvent({
      type: 'fish-caught',
      actionId: nextStoryActionId('fish-caught'),
      fish,
      region: getSurfaceStoryRegion(currentRegion),
      season: seasonStateRef.current.season,
    });
    setSelectedInventoryId('fish-basket');
    playPlayerAction('fish-reel');
    updateFishingSession({ ...current, status: 'success' });
    setFishingFeedback({ id: Date.now(), tone: 'success', title: 'CAUGHT!', detail: FISH_INFO[fish].label, fish });
    showFishingDialogue(FISH_INFO[fish].label, [
      `${FISH_INFO[fish].label}을(를) 낚았습니다. 어획함 +1`,
      result.firstOfType ? `도감 첫 발견: ${FISH_INFO[fish].description}` : `누적 ${result.state.inventory[fish]}마리 · ${FISH_INFO[fish].description}`,
    ], ['Fishing', FISH_INFO[fish].rarity, result.firstCatch ? 'First catch' : 'Catch']);
    if (result.rareCatch) triggerCelebration('rare-fish');

    fishingResultTimerRef.current = window.setTimeout(() => {
      updateFishingSession(idleFishingSession);
      setFishingFeedback(null);
      fishingResultTimerRef.current = null;
    }, FISHING_RESULT_MS);
  }, [clearFishingTimers, currentRegion, dispatchStoryEvent, nextStoryActionId, playPlayerAction, showFishingDialogue, triggerCelebration, updateFishingSession]);

  const interactWithFishing = useCallback(() => {
    const status = fishingSessionRef.current.status;
    if (status === 'casting' || status === 'waiting') {
      finishFishingFailure('early');
      return true;
    }
    if (status === 'bite') {
      completeFishingCatch();
      return true;
    }
    if (status === 'success' || status === 'escaped') return true;

    if (!fishingCastTarget) {
      if (!fishingRodSelected) return false;
      showFishingDialogue('Fishing Rod', ['물가 가까이에서 강, 연못 또는 바다를 바라보고 E를 누르세요.'], ['Fishing', 'Face water']);
      return true;
    }

    startFishing(fishingCastTarget);
    return true;
  }, [completeFishingCatch, finishFishingFailure, fishingCastTarget, fishingRodSelected, showFishingDialogue, startFishing]);

  const selectFarmTool = useCallback((tool: FarmTool) => {
    finishFishingFailure('tool');
    setFishingRodSelected(false);
    setPickaxeSelected(false);
    setFenceHammerSelected(false);
    setFarmState((current) => {
      const next = current.selectedTool === tool ? current : { ...current, selectedTool: tool };
      farmStateRef.current = next;
      return next;
    });
  }, [finishFishingFailure]);

  const selectSeed = useCallback((crop: CropType) => {
    finishFishingFailure('tool');
    setFishingRodSelected(false);
    setPickaxeSelected(false);
    setFenceHammerSelected(false);
    setFarmState((current) => {
      const next = { ...current, selectedTool: 'seeds' as const, selectedSeed: crop };
      farmStateRef.current = next;
      return next;
    });
  }, [finishFishingFailure]);

  const selectFishingRod = useCallback(() => {
    setPickaxeSelected(false);
    setFenceHammerSelected(false);
    setFishingRodSelected(true);
  }, []);

  const selectPickaxe = useCallback(() => {
    finishFishingFailure('tool');
    setFishingRodSelected(false);
    setFenceHammerSelected(false);
    setPickaxeSelected(true);
  }, [finishFishingFailure]);

  const selectFenceHammer = useCallback(() => {
    finishFishingFailure('tool');
    setFishingRodSelected(false);
    setPickaxeSelected(false);
    setFenceHammerSelected(true);
  }, [finishFishingFailure]);

  const advanceLifeToNextDay = useCallback((showSummary = false) => {
    const currentVillageLife = villageLifeStateRef.current;
    const currentSeason = seasonStateRef.current;
    const nextDay = currentVillageLife.day + 1;
    const inventorySources = {
      farm: farmStateRef.current,
      fishing: fishingStateRef.current,
      villageLife: currentVillageLife,
      foraging: foragingStateRef.current,
    };
    const available = getShippingAvailability(inventorySources);
    const reconciled = reconcileShipment(shippingStateRef.current, available);
    const shippingResult = settleShipment(reconciled, nextDay, (itemId) => (
      Math.round(getShippingUnitPrice(itemId) * getDemandPriceMultiplier(itemId, currentSeason))
    ));
    shippingStateRef.current = shippingResult.state;
    setShippingState(shippingResult.state);

    const deducted = shippingResult.settlement
      ? deductSettlementInventory(inventorySources, shippingResult.settlement)
      : inventorySources;
    const nextState = advanceVillageDay(deducted.villageLife);
    villageLifeStateRef.current = nextState;
    setVillageLifeState(nextState);
    const nextSeason = syncSeasonState(currentSeason, nextState.day);
    seasonStateRef.current = nextSeason;
    setSeasonState(nextSeason);
    let nextWeather = syncWeatherState(weatherStateRef.current, nextSeason);
    let nextFarm = deducted.farm;
    let rainLine = `${WEATHER_INFO[nextWeather.weather].label} 날씨입니다.`;
    if (shouldApplyRain(nextWeather, nextSeason)) {
      const rain = waterAllPlantedPlots(nextFarm, Date.now());
      nextFarm = rain.state;
      nextWeather = markRainApplied(nextWeather, nextSeason);
      rainLine = rain.changed
        ? `밤새 비가 내려 밭 ${rain.wateredPlotIds.length}칸에 자동으로 물이 들었습니다.`
        : '비가 내렸지만 새로 물을 줄 밭은 없었습니다.';
    }
    weatherStateRef.current = nextWeather;
    setWeatherState(nextWeather);
    farmStateRef.current = nextFarm;
    fishingStateRef.current = deducted.fishing;
    setFarmState(nextFarm);
    setFishingState(deducted.fishing);
    const nextForagingState = syncForagingDay(deducted.foraging, nextState.day);
    foragingStateRef.current = nextForagingState;
    setForagingState(nextForagingState);

    let earningsLine = '오늘은 정산할 배송품이 없습니다.';
    if (shippingResult.settlement) {
      dispatchStoryEvent({
        type: 'shipment-settled',
        actionId: `shipment:${shippingResult.settlement.day}:${shippingResult.settlement.settledAt}`,
        season: currentSeason.season,
        lines: shippingResult.settlement.lines.map((line) => ({ itemId: line.itemId, quantity: line.quantity })),
      });
      const earnings = applySettlementEarnings(economyStateRef.current, shippingResult.settlement.total);
      economyStateRef.current = earnings.state;
      setEconomyState(earnings.state);
      earningsLine = `DAY EARNINGS +${shippingResult.settlement.total} GOLD · ${shippingResult.settlement.lines.length}종 정산`;
      if (earningsFeedbackTimerRef.current !== null) window.clearTimeout(earningsFeedbackTimerRef.current);
      setEarningsFeedback({ id: Date.now(), receipt: shippingResult.settlement });
      earningsFeedbackTimerRef.current = window.setTimeout(() => {
        setEarningsFeedback(null);
        earningsFeedbackTimerRef.current = null;
      }, 3_200);
      if (earnings.unlocked.length > 0) triggerCelebration('economy-milestone');
    }
    if (!showSummary) return;
    const nextFestival = getActiveFestival(nextSeason);
    setDialogue({
      ...farmPatchEntity,
      name: `Y${nextSeason.year} · ${SEASON_INFO[nextSeason.season].label} ${nextSeason.day}`,
      label: 'NEW DAY',
      prompt: `${SEASON_INFO[nextSeason.season].label} ${nextSeason.day} 아침이 시작됐습니다.`,
      dialogue: [
        earningsLine,
        rainLine,
        nextFestival ? `${nextFestival.label}이 FARM VILLAGE 광장에서 열립니다.` : `먹이를 먹은 동물의 생산품을 확인하세요.`,
        `완벽 돌봄 연속 기록: ${nextState.perfectCareStreak}일`,
      ],
      tags: ['Village Life', 'New day', nextSeason.season, nextWeather.weather],
    });
  }, [dispatchStoryEvent, triggerCelebration]);

  const stopWalking = useCallback(() => {
    setPlayer((current) => (current.walking ? { ...current, walking: false } : current));
  }, []);

  const applyRegionChange = useCallback((nextState: OpenWorldState, from: RegionId, to: RegionId, firstVisit = false, worldExplorer = false) => {
    setLingeringMeeting(null);
    if (regionTransitionPendingRef.current) return;
    regionTransitionPendingRef.current = true;
    cancelFishingRef.current('scene');
    cancelPlayerAction();
    pressedDirectionsRef.current = [];
    setDialogue(null);
    setFastTravelReady(false);
    const transitionId = Date.now();
    setRegionTransition({ id: transitionId, from, to, phase: 'out' });
    if (regionTransitionTimerRef.current !== null) window.clearTimeout(regionTransitionTimerRef.current);
    regionTransitionTimerRef.current = window.setTimeout(() => {
      openWorldStateRef.current = nextState;
      setOpenWorldState(nextState);
      const arrival = nextState.positions[to];
      setPlayer((current) => ({ ...current, ...arrival, walking: false, step: current.step + 1 }));
      setRegionTransition({ id: transitionId, from, to, phase: 'in' });
      if (worldExplorer) triggerCelebration('world-explorer');
      else if (firstVisit) triggerCelebration('area-discovered');
      regionTransitionTimerRef.current = window.setTimeout(() => {
        setRegionTransition(null);
        regionTransitionPendingRef.current = false;
        regionTransitionTimerRef.current = null;
      }, REGION_TRANSITION_SWAP_MS);
    }, REGION_TRANSITION_SWAP_MS);
  }, [cancelPlayerAction, triggerCelebration]);

  const transitionThroughExit = useCallback((exit: RegionExit) => {
    const result = enterRegion(openWorldStateRef.current, exit);
    applyRegionChange(result.state, exit.from, exit.to, result.firstVisit, result.worldExplorer);
  }, [applyRegionChange]);

  const travelToRegion = useCallback((region: RegionId) => {
    const current = openWorldStateRef.current;
    if (!current.fastTravelUnlocked.includes(region) || region === current.currentRegion) return;
    const nextState = fastTravelTo(current, region);
    applyRegionChange(nextState, current.currentRegion, region);
    setMenuOpen(false);
  }, [applyRegionChange]);

  const movePlayer = useCallback((direction: Direction) => {
    if (!gameplayInputEnabledRef.current || regionTransitionPendingRef.current || regionTransition) return;
    cancelPlayerAction();
    cancelFishingRef.current('move');
    setFastTravelReady(false);
    setDialogue(null);
    if (scene === 'outside') {
      const exit = getRegionExit(currentRegion, player, direction);
      if (exit) {
        transitionThroughExit(exit);
        return;
      }
    }
    setPlayer((current) => {
      const worldWidth = getSceneWorldWidth(scene, currentRegion);
      const worldHeight = getSceneWorldHeight(scene, currentRegion);
      const delta = {
        up: [0, -1],
        down: [0, 1],
        left: [-1, 0],
        right: [1, 0],
      }[direction];
      const nextX = Math.max(0, Math.min(worldWidth - 1, current.x + delta[0]));
      const nextY = Math.max(0, Math.min(worldHeight - 1, current.y + delta[1]));
      if (isBlockedByEntity(nextX, nextY, scene, currentRegion, currentEntities, activeInterior, villageLifeStateRef.current.fencePieces, true)) {
        return { ...current, facing: direction, walking: false };
      }
      return {
        x: nextX,
        y: nextY,
        facing: direction,
        walking: true,
        step: current.step + 1,
      };
    });
  }, [activeInterior, cancelPlayerAction, currentEntities, currentRegion, player, regionTransition, scene, transitionThroughExit]);

  const unlock = useCallback((target: Dialogue, dialogueLines: string[] = target.dialogue) => {
    setDialogue(dialogueLines === target.dialogue ? target : { ...target, dialogue: dialogueLines });
    setJournal((current) => addUnique(current, target.journalTitle));
  }, []);

  const enterBuilding = useCallback((interiorId: InteriorId) => {
    if (currentRegion === SEA_ROUTE_REGION_ID || currentRegion === MINE_CAVERN_REGION_ID || interiorTransitionPendingRef.current) return;
    interiorTransitionPendingRef.current = true;
    cancelFishingRef.current('scene');
    cancelPlayerAction();
    pressedDirectionsRef.current = [];
    const info = INTERIOR_INFO[interiorId];
    const roomEntry = getInteriorEntities(interiorId)[0];
    lastOutdoorRef.current = {
      region: getSurfaceStoryRegion(currentRegion),
      position: getSafeRegionPosition(currentRegion, { x: player.x, y: player.y, facing: player.facing }),
    };
    const transition = createInteriorTransition(Date.now(), interiorId, 'enter');
    setInteriorTransition(transition);
    if (interiorTransitionTimerRef.current !== null) window.clearTimeout(interiorTransitionTimerRef.current);
    interiorTransitionTimerRef.current = window.setTimeout(() => {
      setActiveInterior(interiorId);
      setLingeringMeeting(null);
      setScene('interior');
      setPlayer((current) => ({ ...current, ...info.entry, walking: false, step: current.step + 1 }));
      if (interiorId === 'shop' && questStage === 'visit-seed-shop') {
        const harvested = Math.min(3, getFirstQuestStock(farmStateRef.current, shippingStateRef.current.entries).carriedCrops);
        const potatoSeeds = economyStateRef.current.seedInventory.potato;
        const next = advanceFirstQuest(questStage, 'enter-shop');
        setHarvestCount(harvested);
        setQuestStage(harvested === 3 ? advanceFirstQuest(next, 'third-harvest') : next);
        setDialogue({ ...roomEntry, name: '씨앗 가게 주인', label: '첫 장날', dialogue: harvested === 3
          ? ['“벌써 세 개나 길렀네요! 마을로 나가 초록 줄무늬 가판대에 건네주세요.”']
          : [potatoSeeds >= 3
            ? `“감자 씨앗을 ${potatoSeeds}개나 챙겨 왔네요! 장날엔 감자 세 알이면 돼요. 다른 씨앗도 왼쪽 위 선반에 있어요.”`
            : '“장날에 내놓을 작물 세 개를 부탁해요. 씨앗이 더 필요하면 왼쪽 위 선반을 보세요.”',
            '“연못 오른쪽에 새싹 팻말 보이죠? 그 앞이 당신 밭이에요.”'] });
        setJournal(current => addUnique(current, roomEntry.journalTitle));
      } else if (meetingJun && (interiorId === 'barn' || interiorId === 'jun-cottage')) {
        setDialogue(null);
      } else {
        unlock(roomEntry, [`${info.label} 안으로 들어왔다.`, ...roomEntry.dialogue]);
      }
      const incoming = advanceInteriorTransition(transition);
      setInteriorTransition(incoming);
      interiorTransitionTimerRef.current = window.setTimeout(() => {
        setInteriorTransition(incoming ? advanceInteriorTransition(incoming) : null);
        interiorTransitionPendingRef.current = false;
        interiorTransitionTimerRef.current = null;
      }, INTERIOR_TRANSITION_SWAP_MS);
    }, INTERIOR_TRANSITION_SWAP_MS);
  }, [cancelPlayerAction, currentRegion, meetingJun, player.facing, player.x, player.y, questStage, unlock]);

  const leaveBuilding = useCallback(() => {
    if (!activeInterior || interiorTransitionPendingRef.current) return;
    interiorTransitionPendingRef.current = true;
    cancelFishingRef.current('scene');
    cancelPlayerAction();
    pressedDirectionsRef.current = [];
    const returnRegion: RegionId = 'farm-village';
    // Older saves may remember the barn's former forest-side entrance.
    const barn = VILLAGE_BUILDING_LAYOUT.barn;
    const returnPosition = activeInterior === 'barn'
      ? { x: barn.x + Math.floor(barn.w / 2), y: barn.y + barn.h, facing: 'down' as const }
      : lastOutdoorRef.current.position;
    const outsideReturn = getSafeRegionPosition(returnRegion, returnPosition);
    const current = openWorldStateRef.current;
    const nextWorldState: OpenWorldState = {
      ...current,
      currentRegion: returnRegion,
      positions: {
        ...current.positions,
        [returnRegion]: outsideReturn,
      },
    };
    const transition = createInteriorTransition(Date.now(), activeInterior, 'leave');
    setInteriorTransition(transition);
    if (interiorTransitionTimerRef.current !== null) window.clearTimeout(interiorTransitionTimerRef.current);
    interiorTransitionTimerRef.current = window.setTimeout(() => {
      openWorldStateRef.current = nextWorldState;
      lastOutdoorRef.current = { region: returnRegion, position: outsideReturn };
      setOpenWorldState(nextWorldState);
      setActiveInterior(null);
      setLingeringMeeting(null);
      setScene('outside');
      setPlayer((playerState) => ({ ...playerState, ...outsideReturn, walking: false, step: playerState.step + 1 }));
      setDialogue(null);
      const incoming = advanceInteriorTransition(transition);
      setInteriorTransition(incoming);
      interiorTransitionTimerRef.current = window.setTimeout(() => {
        setInteriorTransition(incoming ? advanceInteriorTransition(incoming) : null);
        interiorTransitionPendingRef.current = false;
        interiorTransitionTimerRef.current = null;
      }, INTERIOR_TRANSITION_SWAP_MS);
    }, INTERIOR_TRANSITION_SWAP_MS);
  }, [activeInterior, cancelPlayerAction]);

  const interactWithNearbyAnimal = useCallback(() => {
    if (!nearbyAnimal) return false;
    const animalId = nearbyAnimal.id;
    const currentVillageLife = villageLifeStateRef.current;
    const animal = currentVillageLife.animals[animalId];
    if (!animal.product && !animal.fed) {
      const fedEconomy = consumeFeed(economyStateRef.current);
      if (!fedEconomy) {
        showEconomyMessage('Animal Feed', '사료가 없습니다. 준이나 씨앗 가게에서 사료를 구입하세요.', ['Ranch', 'Feed', 'Empty']);
        return true;
      }
      economyStateRef.current = fedEconomy;
      setEconomyState(fedEconomy);
    }
    const result = interactWithAnimal(currentVillageLife, animalId, villageTime.phase);
    villageLifeStateRef.current = result.state;
    setVillageLifeState(result.state);
    const info = ANIMAL_INFO[animalId];
    const status = getAnimalStatus(result.state.animals[animalId], villageTime.phase);
    const feedbackCopy = result.perfectCare
      ? { tone: 'perfect' as const, title: 'PERFECT CARE', detail: '모든 동물 돌봄 완료', asset: undefined }
      : result.action === 'collect' && result.product
        ? { tone: 'collect' as const, title: '+1 PRODUCT', detail: PRODUCT_INFO[result.product].label, asset: PRODUCT_INFO[result.product].asset }
        : result.action === 'pet'
          ? { tone: 'pet' as const, title: '♥ HAPPY', detail: info.name, asset: undefined }
          : { tone: 'feed' as const, title: 'FED', detail: info.name, asset: undefined };

    if (result.changed) {
      showLifeFeedback({ ...feedbackCopy, x: nearbyAnimal.position.x, y: nearbyAnimal.position.y });
    }
    if (result.product) {
      setActiveInventoryTab('ranch');
      setSelectedInventoryId(`product-${result.product}`);
      if (result.product === 'golden-egg') triggerCelebration('golden-egg');
    }
    setDialogue({
      ...farmPatchEntity,
      name: `${info.name} · ${status}`,
      label: 'RANCH',
      prompt: result.message,
      dialogue: [result.message, result.perfectCare ? 'PERFECT CARE! 오늘의 다섯 마리 돌봄을 모두 마쳤습니다.' : `현재 상태: ${status}`],
      tags: [animalId, info.species, result.action],
    });
    return true;
  }, [nearbyAnimal, showEconomyMessage, showLifeFeedback, triggerCelebration, villageTime.phase]);

  function handleCraft(id: CraftId) {
    const result = craftEquipment(foragingStateRef.current, id, shippingStateRef.current.entries);
    if (result.changed) {
      foragingStateRef.current = result.state;
      setForagingState(result.state);
    }
    return result.message;
  }

  const interactWithNearbyForage = useCallback(() => {
    if (!nearbyForageNode) return false;
    if (nearbyForageNode.tool === 'pickaxe') playPlayerAction('pickaxe');
    const result = collectForageNode(
      foragingStateRef.current,
      nearbyForageNode.id,
      villageLifeState.day,
      pickaxeSelected ? 'pickaxe' : 'hand',
    );
    const miningBonus = result.changed && result.item && nearbyForageNode.tool === 'pickaxe'
      ? getMiningYieldBonus(toolProgressionStateRef.current.levels.pickaxe, Math.random())
      : 0;
    const nextForagingState = result.item && miningBonus > 0
      ? { ...result.state, inventory: { ...result.state.inventory, [result.item]: result.state.inventory[result.item] + miningBonus } }
      : result.state;
    foragingStateRef.current = nextForagingState;
    setForagingState(nextForagingState);
    if (result.changed && result.item) {
      const storyEvent = FORAGE_ITEM_INFO[result.item].category === 'mine'
        ? {
          type: 'ore-mined' as const,
          actionId: nextStoryActionId('ore-mined'),
          item: result.item,
          region: getSurfaceStoryRegion(nearbyForageNode.region),
          season: seasonStateRef.current.season,
        }
        : {
          type: 'forage-collected' as const,
          actionId: nextStoryActionId('forage-collected'),
          item: result.item,
          region: getSurfaceStoryRegion(nearbyForageNode.region),
          season: seasonStateRef.current.season,
        };
      dispatchStoryEvent(storyEvent);
      showForageFeedback({ x: nearbyForageNode.x, y: nearbyForageNode.y, item: result.item, quantity: result.quantity + miningBonus });
      setActiveInventoryTab('forage');
      setSelectedInventoryId(`forage-${result.item}`);
      if (result.item === 'star-crystal') triggerCelebration('rare-crystal');
      else if (result.rare) triggerCelebration('rare-forage');
    }
    setDialogue({
      ...farmPatchEntity,
      name: result.item ? FORAGE_ITEM_INFO[result.item].label : nearbyForageNode.tool === 'pickaxe' ? '단단한 광맥' : '빈 채집 자리',
      label: nearbyForageNode.region === 'mine-foothill' ? 'MINE' : 'FORAGE',
      prompt: result.message,
      dialogue: [result.message, miningBonus > 0 ? '강화된 곡괭이가 광석을 하나 더 찾아냈습니다. +1 BONUS' : result.item ? FORAGE_ITEM_INFO[result.item].description : '도구를 확인하거나 다음 날 다시 찾아오세요.'],
      tags: ['Open World', nearbyForageNode.region, nearbyForageNode.item],
    });
    return true;
  }, [dispatchStoryEvent, nearbyForageNode, nextStoryActionId, pickaxeSelected, playPlayerAction, showForageFeedback, triggerCelebration, villageLifeState.day]);

  const interactWithHunting = useCallback(() => {
    if (!huntingRegion) return false;

    if (nearbyHuntingEncounter) {
      const result = resolveHuntingEncounter(
        huntingStateRef.current,
        nearbyHuntingEncounter.wildlifeId,
        villageLifeState.day,
      );
      huntingStateRef.current = result.state;
      setHuntingState(result.state);
      if (result.outcome !== 'captured' || !result.rewardId || !result.wildlifeId) return false;
      const wildlife = HUNTING_WILDLIFE_INFO[result.wildlifeId];
      const reward = HUNTING_REWARD_INFO[result.rewardId];
      setActiveInventoryTab('forage');
      setSelectedInventoryId(`hunting-${result.rewardId}`);
      setDialogue({
        ...farmPatchEntity,
        name: wildlife.label,
        label: 'FIELD OBSERVATION',
        prompt: `${wildlife.label}의 움직임을 조용히 기록했습니다. ${reward.label} +1`,
        dialogue: [
          wildlife.description,
          `${reward.label} +1 · 현장 관찰 수첩에 새 기록이 남았습니다.`,
        ],
        tags: ['Hunting', wildlife.label, 'Observed', reward.label],
      });
      return true;
    }

    if (!nearbyHuntingTrack) return false;
    const result = inspectHuntingTrack(huntingStateRef.current, nearbyHuntingTrack.id, villageLifeState.day);
    huntingStateRef.current = result.state;
    setHuntingState(result.state);
    if (result.outcome !== 'inspected' || !result.wildlifeId) return true;
    const wildlife = HUNTING_WILDLIFE_INFO[result.wildlifeId];
    setDialogue({
      ...farmPatchEntity,
      name: `${wildlife.label}의 흔적`,
      label: 'TRACK',
      prompt: '발자국의 방향을 따라 다음 흔적을 찾았습니다.',
      dialogue: [
        wildlife.description,
        '근처에 조용히 머무는 생물이 보입니다. E로 관찰 기록을 남기세요.',
      ],
      tags: ['Hunting', 'Track', wildlife.label],
    });
    return true;
  }, [huntingRegion, nearbyHuntingEncounter, nearbyHuntingTrack, villageLifeState.day]);

  const interactWithRanchFenceTarget = useCallback(() => {
    if (!ranchFenceTarget) return;
    const current = villageLifeStateRef.current;
    const result = ranchFenceTarget.action === 'remove'
      ? removeRanchFencePiece(current, ranchFenceTarget.x, ranchFenceTarget.y)
      : placeRanchFencePiece(current, ranchFenceTarget.x, ranchFenceTarget.y, ranchFenceTarget.kind, canPlaceRanchFenceCell);
    if (result.changed) {
      playPlayerAction('pickaxe');
      villageLifeStateRef.current = result.state;
      setVillageLifeState(result.state);
    }
  }, [canPlaceRanchFenceCell, playPlayerAction, ranchFenceTarget]);

  const interactWithFarmBuildTarget = useCallback(() => {
    if (!farmBuildTarget) return false;

    const result = createFarmPlotAt(farmStateRef.current, farmBuildTarget.x, farmBuildTarget.y, canTillFarmCell);
    if (result.changed) {
      playPlayerAction('hoe');
      showFarmActionFeedback('till', farmBuildTarget.x, farmBuildTarget.y);
      farmStateRef.current = result.state;
      setFarmState(result.state);
    }
    return true;
  }, [canTillFarmCell, farmBuildTarget, playPlayerAction, showFarmActionFeedback]);

  const interactWithNearbyFarmPlot = useCallback(() => {
    if (!nearbyFarmPlot) return false;

    const currentFarm = farmStateRef.current;
    if (nearbyFarmPlot.stage === 'tilled' && currentFarm.selectedTool === 'seeds' && economyStateRef.current.seedInventory[currentFarm.selectedSeed] <= 0) {
      showEconomyMessage('Seed Pouch', `${FARM_CROP_INFO[currentFarm.selectedSeed].label} 씨앗이 없습니다. 씨앗 가게에서 구입하세요.`, ['Farm', 'Seeds', 'Empty']);
      return true;
    }

    const hadFirstHarvest = currentFarm.firstHarvested;
    const now = Date.now();
    const growthMultiplier = (crop: CropType) => getCropGrowthMultiplier(crop, seasonStateRef.current.season);
    const seasonQualityBonus = nearbyFarmPlot.crop
      ? getCropSeasonQualityBonus(nearbyFarmPlot.crop, seasonStateRef.current.season)
      : 0;
    let result = interactWithFarmPlot(
      currentFarm,
      nearbyFarmPlot.id,
      now,
      Math.random(),
      villageLifeStateRef.current.perfectCareStreak,
      growthMultiplier,
      seasonQualityBonus,
    );
    if (result.changed && currentFarm.selectedTool === 'watering-can' && nearbyFarmPlot.stage === 'planted') {
      const targetIds = getWateringTargetIds(currentFarm.plots, nearbyFarmPlot.id, toolProgressionStateRef.current.levels['watering-can']);
      let expandedState = result.state;
      let wateredCount = 1;
      for (const plotId of targetIds.slice(1)) {
        const adjacentPlot = expandedState.plots.find((plot) => plot.id === plotId);
        const adjacent = interactWithFarmPlot(
          expandedState,
          plotId,
          now,
          Math.random(),
          villageLifeStateRef.current.perfectCareStreak,
          growthMultiplier,
          adjacentPlot?.crop ? getCropSeasonQualityBonus(adjacentPlot.crop, seasonStateRef.current.season) : 0,
        );
        expandedState = adjacent.state;
        if (adjacent.changed) wateredCount += 1;
      }
      result = { ...result, state: expandedState, message: wateredCount > 1 ? `강화된 물뿌리개로 밭 ${wateredCount}칸에 물을 주었습니다.` : result.message };
    }
    if (result.changed && nearbyFarmPlot.stage === 'tilled' && currentFarm.selectedTool === 'seeds') {
      const nextEconomy = consumeSeed(economyStateRef.current, currentFarm.selectedSeed);
      if (nextEconomy) {
        economyStateRef.current = nextEconomy;
        setEconomyState(nextEconomy);
      }
    }
    farmStateRef.current = result.state;
    setFarmState(result.state);
    if (result.changed) {
      const feedbackKind: FarmActionFeedback['kind'] = result.harvestedCrop
        ? 'harvest'
        : nearbyFarmPlot.stage === 'untilled' && currentFarm.selectedTool === 'hoe'
          ? 'till'
          : nearbyFarmPlot.stage === 'tilled' && currentFarm.selectedTool === 'seeds'
            ? 'plant'
            : 'water';
      showFarmActionFeedback(feedbackKind, nearbyFarmPlot.x, nearbyFarmPlot.y);
      if (feedbackKind === 'till') playPlayerAction('hoe');
      if (feedbackKind === 'water') playPlayerAction('water');
    }
    if (result.harvestedCrop) {
      const quality = result.harvestedQuality ?? 'normal';
      dispatchStoryEvent({
        type: 'crop-harvest',
        actionId: nextStoryActionId('crop-harvest'),
        crop: result.harvestedCrop,
        quality,
        season: seasonStateRef.current.season,
      });
      showHarvestFeedback(result.harvestedCrop, quality, nearbyFarmPlot.x, nearbyFarmPlot.y);
      if (!hadFirstHarvest && questStage !== 'harvest-village-crops') triggerCelebration('first-harvest');

      if (FARM_LIFE_CROPS.includes(result.harvestedCrop)) {
        const nextLifeState = recordCropHarvestForQuest(villageLifeStateRef.current, result.harvestedCrop);
        villageLifeStateRef.current = nextLifeState;
        setVillageLifeState(nextLifeState);
      }

      if (questStage === 'harvest-village-crops') {
        const nextHarvestCount = Math.min(harvestCount + 1, 3);
        setHarvestCount(nextHarvestCount);
        if (nextHarvestCount === 3) {
          setQuestStage(advanceFirstQuest(questStage, 'third-harvest'));
        }
      }
    }

    return true;
  }, [dispatchStoryEvent, harvestCount, nearbyFarmPlot, nextStoryActionId, playPlayerAction, questStage, showEconomyMessage, showFarmActionFeedback, showHarvestFeedback, triggerCelebration]);

  const interactWithSpecialRegionGate = useCallback(() => {
    if (scene !== 'outside' || !nearby) return false;

    if (nearby.id === 'coastBoatDock') {
      const result = enterSpecialRegion(openWorldStateRef.current, SEA_ROUTE_ENTRY.region, SEA_ROUTE_ENTRY.position);
      setJournal((current) => addUnique(current, nearby.journalTitle));
      applyRegionChange(result.state, currentRegion, SEA_ROUTE_ENTRY.region, result.firstVisit, result.worldExplorer);
      return true;
    }

    if (nearby.id === 'seaReturnBuoy') {
      const result = enterSpecialRegion(openWorldStateRef.current, SEA_ROUTE_RETURN.region, SEA_ROUTE_RETURN.position);
      setJournal((current) => addUnique(current, nearby.journalTitle));
      applyRegionChange(result.state, currentRegion, SEA_ROUTE_RETURN.region, result.firstVisit, result.worldExplorer);
      return true;
    }

    if (nearby.id === 'mineCavernGate') {
      const result = enterSpecialRegion(openWorldStateRef.current, MINE_CAVERN_ENTRY.region, MINE_CAVERN_ENTRY.position);
      setJournal((current) => addUnique(current, nearby.journalTitle));
      applyRegionChange(result.state, currentRegion, MINE_CAVERN_ENTRY.region, result.firstVisit, result.worldExplorer);
      return true;
    }

    if (nearby.id === 'cavernReturnLift') {
      const result = enterSpecialRegion(openWorldStateRef.current, MINE_CAVERN_RETURN.region, MINE_CAVERN_RETURN.position);
      setJournal((current) => addUnique(current, nearby.journalTitle));
      applyRegionChange(result.state, currentRegion, MINE_CAVERN_RETURN.region, result.firstVisit, result.worldExplorer);
      return true;
    }

    return false;
  }, [applyRegionChange, currentRegion, nearby, scene]);

  const interact = useCallback(() => {
    if (!gameplayInputEnabledRef.current || commerceViewRef.current) return;
    if (fenceBuildMode) {
      interactWithRanchFenceTarget();
      return;
    }
    const useOutdoorTool = scene === 'outside' && !episodeInteraction;
    if (useOutdoorTool && fishingHasPriority && interactWithFishing()) return;
    if (useOutdoorTool && interactWithNearbyAnimal()) return;
    if (useOutdoorTool && interactWithFarmBuildTarget()) return;
    if (useOutdoorTool && interactWithNearbyFarmPlot()) return;
    if (useOutdoorTool && interactWithSpecialRegionGate()) return;
    if (useOutdoorTool && interactWithHunting()) return;
    if (useOutdoorTool && interactWithNearbyForage()) return;

    const target = nearby;
    if (!target) {
      setDialogue({
        ...emptyLookEntity,
        scene,
        name: scene === 'outside' ? 'Empty Field' : 'Quiet Room',
      });
      return;
    }

    if (questStage === 'complete') {
      let event: LateMarketEvent | undefined;
      const jun = target.id === 'rancherJun' || target.id === 'indoorJun';
      if (target.id === 'market') event = marketReunion ? 'visit-market' : 'inspect-sign';
      else if (meetingJun && jun) event = 'talk-jun';
      else if (marketReunion && (target.id === 'rancherJun' || target.id === 'farmerHana')) event = 'visit-market';
      if (event) {
        const place = activeInterior === 'barn' ? 'barn' : activeInterior === 'jun-cottage' ? 'home' : 'outside';
        const lines = getLateMarketDialogue(questStage, lateMarketStage, event, place);
        if (lines.length) {
          const entry = { 'inspect-sign': '팻말 뒤의 발굽', 'talk-jun': '준이 남겨 둔 이름', 'visit-market': '우유통이 놓인 자리' }[event];
          setDialogue({ ...target, label: '끝물 장', lateMarketEvent: event, journalTitle: `끝물 장 · ${entry}`,
            dialogue: lines.map(line => line.text), speakers: lines.map(line => line.speaker) });
          return;
        }
      }
    }

    const interiorId = scene === 'outside' ? getInteriorIdForBuilding(target.id) : null;
    if (interiorId) {
      enterBuilding(interiorId);
      return;
    }

    if (target.id === 'oldBell' && scene === 'outside') {
      const result = dispatchStoryEvent({ type: 'bell-inspect', actionId: nextStoryActionId('bell-inspect') });
      const currentStory = result.state;
      const sealCount = currentStory.seals.length;
      const lines = result.chapterCompleted === 'prologue'
        ? ['종 표면에 네 계절 인장이 있던 자리가 드러났습니다.', 'JOURNAL에 MAIN STORY가 기록되었습니다.']
        : result.chapterCompleted === 'finale'
          ? ['네 인장이 제자리를 찾았습니다.', 'MOSSBELL KEEPER 기록과 종 기념품을 획득했습니다.']
          : currentStory.endingComplete
            ? ['맑은 종소리의 여운이 아직 광장에 남아 있습니다.', '모스벨의 생활은 사계절과 함께 계속됩니다.']
            : currentStory.chapters.prologue === 'active' && !currentStory.progress.lumiBriefed
              ? ['종에는 네 개의 빈 홈이 있지만 뜻을 알 수 없습니다.', '빛바랜 편지를 루미에게 먼저 보여 주세요.']
              : [`사계절 인장 ${sealCount}/4개가 종과 공명합니다.`, getStoryChapterView(currentStory).objectives.find((item) => !item.complete)?.label ?? 'JOURNAL에서 다음 목표를 확인하세요.'];
      unlock(target, lines);
      return;
    }

    if (target.id === 'waterMarker' && scene === 'outside') {
      const result = dispatchStoryEvent({
        type: 'water-marker-restored',
        actionId: nextStoryActionId('water-marker-restored'),
        season: seasonStateRef.current.season,
      });
      unlock(target, result.changed
        ? ['강변 채집물과 광산 광석으로 표식의 홈을 메웠습니다.', '물길이 푸르게 빛나며 물결의 인장이 모습을 드러냈습니다.']
        : ['표식의 홈이 아직 비어 있습니다.', '여름 물고기, 강변 채집물, 광산 광석을 모두 준비하세요.']);
      return;
    }

    if (target.id === 'shippingBox' && scene === 'outside') {
      unlock(target);
      openCommerce('shipping');
      return;
    }
    if (target.id === 'exitDoor' && scene === 'interior') {
      leaveBuilding();
      return;
    }
    if (target.id === 'farmhouseBed' && scene === 'interior') {
      resetVillageClock();
      advanceLifeToNextDay(true);
      return;
    }
    if (target.id === 'farmhouseChest' && scene === 'interior') {
      setActiveInventoryTab('bag');
      setSelectedInventoryId('field-journal');
      unlock(target, ['튼튼한 수납함을 열었습니다.', '오른쪽 BAG에서 도구와 기록을 확인할 수 있습니다.']);
      return;
    }
    if (target.id === 'shopSeedShelf' && scene === 'interior') {
      setActiveInventoryTab('farm');
      setSeedGroup('garden');
      setJournal(current => addUnique(current, target.journalTitle));
      openCommerce('shop');
      return;
    }
    if (target.id === 'barnProductShelf' && scene === 'interior') {
      setActiveInventoryTab('ranch');
      setSelectedInventoryId('ranch-journal');
      unlock(target, ['생산품 보관함을 열었습니다.', '오른쪽 RANCH에서 달걀과 우유 수량을 확인할 수 있습니다.']);
      return;
    }

    if (target.id === 'festivalDisplay' && activeFestival) {
      if (hasCompletedFestival(festivalStateRef.current, activeFestival.id, seasonStateRef.current.year)) {
        unlock(target, [
          `${activeFestival.label} 참여 기록은 이미 올해 JOURNAL에 남아 있습니다.`,
          `${activeFestival.rewardLabel}은 연도별 한 번만 받을 수 있습니다.`,
        ]);
        return;
      }

      let participationLine = '광장의 별빛 등불을 밝혔습니다.';
      if (activeFestival.id === 'harvest-night') {
        const submission = takeOneHarvestForFestival(farmStateRef.current);
        if (!submission) {
          unlock(target, ['출품할 수확물이 없습니다.', '밭에서 작물을 하나 수확한 뒤 다시 찾아오세요.']);
          return;
        }
        farmStateRef.current = submission.state;
        setFarmState(submission.state);
        const nextShipping = reconcileShipment(shippingStateRef.current, getShippingAvailability({
          farm: submission.state,
          fishing: fishingStateRef.current,
          villageLife: villageLifeStateRef.current,
          foraging: foragingStateRef.current,
        }));
        shippingStateRef.current = nextShipping;
        setShippingState(nextShipping);
        participationLine = `${FARM_CROP_INFO[submission.crop].label} ${submission.quality.toUpperCase()} 한 개를 출품했습니다.`;
      }

      const result = completeFestival(festivalStateRef.current, activeFestival.id, seasonStateRef.current.year);
      festivalStateRef.current = result.state;
      setFestivalState(result.state);
      dispatchStoryEvent({
        type: 'festival-complete',
        actionId: `festival:${activeFestival.id}:y${seasonStateRef.current.year}`,
        festival: activeFestival.id,
        season: seasonStateRef.current.season,
        year: seasonStateRef.current.year,
      });
      triggerCelebration(activeFestival.id);
      unlock(target, [
        participationLine,
        `${activeFestival.rewardLabel}을 받았습니다. ITEM ACQUIRED`,
        `${result.journalEntry ?? activeFestival.journalTitle} · JOURNAL 기록 완료`,
      ]);
      return;
    }

    if (target.id === 'villageKeeper') {
      const storyResult = dispatchStoryEvent({ type: 'npc-talk', actionId: nextStoryActionId('npc-lumi'), npc: 'lumi' });
      const storyLines = getStoryNpcDialogue(storyResult.state, 'lumi', seasonStateRef.current.season);
      const ambientLines = activeFestival
        ? [`${activeFestival.label} 날이에요. 광장 중심의 ${activeFestival.interactionLabel}에 참여해 보세요.`]
        : getVillageKeeperDialogue(villageTime.phase);
      const weatherLine = `${seasonWeatherLine} · ${weatherState.weather === 'rain' ? '비 덕분에 심어진 밭은 오늘 자동으로 물을 머금었어요.' : weatherState.weather === 'snow' ? '눈은 작물을 해치지 않으니 천천히 돌보면 돼요.' : '오늘의 하늘도 마을 연대기에 기록해 둘게요.'}`;
      unlock(target, fitDialogueLines(storyLines, ambientLines, weatherLine));
      return;
    }

    const lifeNpcId = entityLifeNpcIds[target.id];
    if (lifeNpcId) {
      const storyNpc: StoryNpcId = lifeNpcId === 'farmer-hana' ? 'hana' : 'jun';
      const storyResult = dispatchStoryEvent({ type: 'npc-talk', actionId: nextStoryActionId(`npc-${storyNpc}`), npc: storyNpc });
      const storyLines = getStoryNpcDialogue(storyResult.state, storyNpc, seasonStateRef.current.season);
      const result = interactWithLifeNpc(villageLifeState, lifeNpcId, villageTime.phase);
      villageLifeStateRef.current = result.state;
      setVillageLifeState(result.state);
      const ambientLines = activeFestival ? [`${activeFestival.label} 준비로 오늘은 광장에 나와 있어요.`] : result.lines;
      const weatherLine = `${seasonWeatherLine} · ${lifeNpcId === 'farmer-hana' ? '선호 계절 작물은 조금 더 빠르고 좋은 품질로 자라요.' : '계절이 바뀌어도 동물 돌봄은 매일 이어져요.'}`;
      unlock(target, fitDialogueLines(storyLines, ambientLines, weatherLine));
      if (result.completed) triggerCelebration('npc-quest');
      if (lifeNpcId === 'rancher-jun') openCommerce('ranch');
      return;
    }

    const openWorldNpcId = entityOpenWorldNpcIds[target.id];
    if (openWorldNpcId) {
      const storyNpc: StoryNpcId = openWorldNpcId === 'forest-guide' ? 'sera' : 'doyun';
      const storyResult = dispatchStoryEvent({ type: 'npc-talk', actionId: nextStoryActionId(`npc-${storyNpc}`), npc: storyNpc });
      const storyLines = getStoryNpcDialogue(storyResult.state, storyNpc, seasonStateRef.current.season);
      const result = interactWithOpenWorldNpc(foragingStateRef.current, openWorldNpcId, villageTime.phase);
      foragingStateRef.current = result.state;
      setForagingState(result.state);
      unlock(target, fitDialogueLines(storyLines, result.lines, `${seasonWeatherLine}의 채집물과 물고기는 다른 계절과 조금 달라요.`));
      if (result.completed) triggerCelebration('open-world-quest');
      return;
    }

    if (Object.values(travelPostEntityIds).includes(target.id)) {
      setFastTravelReady(true);
      setActiveMenuTab('map');
      setMenuOpen(true);
      unlock(target, [
        `${REGION_INFO[currentRegion].label} 여행 표지판을 확인했습니다.`,
        '이미 직접 발견한 지역으로만 빠르게 이동할 수 있습니다.',
      ]);
      return;
    }

    if (target.id === 'mailbox') {
      const storyResult = dispatchStoryEvent({ type: 'mailbox-read', actionId: nextStoryActionId('mailbox-letter') });
      const storyLines = storyResult.changed
        ? ['우편함 깊숙한 곳에서 빛바랜 편지 한 장을 발견했습니다.', '편지 끝에는 “종이 멈춘 날, 네 계절도 흩어졌다”라고 적혀 있습니다. 루미에게 보여 주세요.']
        : storyResult.state.progress.letterRead
          ? ['빛바랜 편지는 JOURNAL의 MAIN STORY에 보관되어 있습니다.']
          : [];
      if (questStage === 'not-started') {
        setHarvestCount(0);
        setQuestStage(advanceFirstQuest(questStage, 'read-letter'));
        unlock(target, [
          '장터지기의 편지 · “첫 장날, 빈 가판대를 네가 기른 작물 세 개로 채워 줄래?”',
          '“먼저 바로 오른쪽, 보라색 지붕의 씨앗 가게에 들러 줘. 같은 작물 세 개도 좋아!”',
        ]);
      } else if (questStage !== 'complete') {
        unlock(target, [...storyLines, `진행 중인 의뢰: ${questObjective}`]);
      } else {
        unlock(target, [...storyLines, '오늘 배달된 일반 우편은 없습니다.']);
      }
      return;
    }

    if (target.id === 'market') {
      const receipt = farmStateRef.current.marketDelivery;
      if (questStage === 'complete' || receipt.length) {
        const display = receipt.length ? receipt : marketDisplayCrops;
        unlock(target, [`장날의 가판대 · ${display.map(crop => FARM_CROP_INFO[crop].label).join(' · ')}`, '첫 장날에 내가 납품한 작물 세 개가 나무 상자에 담겨 있다.']);
      } else if (questStage === 'deliver-market') {
        const farm = deliverMarketCrops(farmStateRef.current, shippingStateRef.current.entries);
        if (!farm) {
          unlock(target, ['가판대에는 작물 세 개가 필요해요. 밭에서 더 수확하거나 출하 상자에 맡긴 작물을 꺼내 주세요.']);
          return;
        }
        farmStateRef.current = farm;
        persistFarmState(farm);
        setFarmState(farm);
        setQuestStage(advanceFirstQuest(questStage, 'stock-stall'));
        triggerCelebration('quest-complete');
        unlock({ ...target, name: '장터 상인 루미', label: '첫 장날', marketReceipt: true }, ['“이제 장을 열 수 있겠어요! 첫 장날 기념 배지를 받아 주세요. 어라, 저 팻말 뒤에 그려진 게 보이세요?”']);
      } else {
        unlock(target, [...target.dialogue, questObjective]);
      }
      return;
    }

    if (target.id === 'board' && questStage !== 'not-started') {
      unlock(target, [`${questStage === 'complete' && lateMarketStage !== 'complete' ? '끝물 장' : '첫 장날'} 안내 · ${questObjective}`]);
      return;
    }

    unlock(target);
  }, [activeFestival, activeInterior, advanceLifeToNextDay, episodeInteraction, lateMarketStage, marketReunion, meetingJun, applyRegionChange, currentEntities, currentRegion, dispatchStoryEvent, enterBuilding, fenceBuildMode, fishingHasPriority, interactWithFarmBuildTarget, interactWithFishing, interactWithHunting, interactWithNearbyAnimal, interactWithNearbyFarmPlot, interactWithNearbyForage, interactWithRanchFenceTarget, interactWithSpecialRegionGate, leaveBuilding, marketDisplayCrops, nearby, nextStoryActionId, openCommerce, questObjective, questStage, resetVillageClock, scene, seasonWeatherLine, triggerCelebration, unlock, villageLifeState, villageTime.phase, weatherState.weather]);

  useEffect(() => {
    if (typedNameLength >= INTRO_TITLE.length) return undefined;
    const timer = window.setTimeout(() => {
      setTypedNameLength((length) => Math.min(INTRO_TITLE.length, length + 1));
    }, 86);
    return () => window.clearTimeout(timer);
  }, [typedNameLength]);

  useEffect(() => {
    gameStartedRef.current = gameStarted;
  }, [gameStarted]);

  useEffect(() => {
    farmStateRef.current = farmState;
    if (gameStarted || canContinue) persistFarmState(farmState);
  }, [canContinue, farmState, gameStarted]);

  useEffect(() => {
    fishingStateRef.current = fishingState;
    if (gameStarted || canContinue) persistFishingState(fishingState);
  }, [canContinue, fishingState, gameStarted]);

  useEffect(() => {
    villageLifeStateRef.current = villageLifeState;
    if (gameStarted || canContinue) persistVillageLifeState(villageLifeState);
  }, [canContinue, gameStarted, villageLifeState]);

  useEffect(() => {
    seasonStateRef.current = seasonState;
    if (gameStarted || canContinue) persistSeasonState(seasonState);
  }, [canContinue, gameStarted, seasonState]);

  useEffect(() => {
    weatherStateRef.current = weatherState;
    if (gameStarted || canContinue) persistWeatherState(weatherState);
  }, [canContinue, gameStarted, weatherState]);

  useEffect(() => {
    festivalStateRef.current = festivalState;
    if (gameStarted || canContinue) persistFestivalState(festivalState);
  }, [canContinue, festivalState, gameStarted]);

  useEffect(() => {
    storyStateRef.current = storyState;
    if (gameStarted || canContinue) persistStoryState(storyState);
  }, [canContinue, gameStarted, storyState]);

  useEffect(() => {
    economyStateRef.current = economyState;
    if (gameStarted || canContinue) persistEconomyState(economyState);
  }, [canContinue, economyState, gameStarted]);

  useEffect(() => {
    shippingStateRef.current = shippingState;
    if (gameStarted || canContinue) persistShippingState(shippingState);
  }, [canContinue, gameStarted, shippingState]);

  useEffect(() => {
    toolProgressionStateRef.current = toolProgressionState;
    if (gameStarted || canContinue) persistToolProgressionState(toolProgressionState);
  }, [canContinue, gameStarted, toolProgressionState]);

  useEffect(() => {
    commerceViewRef.current = commerceView;
  }, [commerceView]);

  useEffect(() => {
    openWorldStateRef.current = openWorldState;
    if (gameStarted || canContinue) persistOpenWorldState(openWorldState);
  }, [canContinue, gameStarted, openWorldState]);

  useEffect(() => {
    if (gameStarted || canContinue) persistInteriorSave(activeInterior, lastOutdoorRef.current);
  }, [activeInterior, canContinue, gameStarted]);

  useEffect(() => {
    foragingStateRef.current = foragingState;
    if (gameStarted || canContinue) persistForagingState(foragingState);
  }, [canContinue, foragingState, gameStarted]);

  useEffect(() => {
    huntingStateRef.current = huntingState;
    if (gameStarted || canContinue) persistHuntingState(huntingState);
  }, [canContinue, gameStarted, huntingState]);

  useEffect(() => {
    if (!gameStarted && !canContinue) return;
    persistGameProgress({ version: 1, questStage, lateMarketStage, harvestCount, journal,
      ...(farmState.marketDelivery.length ? { marketReceiptRequired: true } : {}) });
  }, [canContinue, farmState.marketDelivery, gameStarted, harvestCount, journal, lateMarketStage, questStage]);

  useEffect(() => {
    if (scene !== 'outside' || !isRegionBlocked(currentRegion, player.x, player.y)) return;
    const safePosition = getSafeRegionPosition(currentRegion, player);
    setPlayer((current) => ({ ...current, ...safePosition, walking: false, step: current.step + 1 }));
  }, [currentRegion, player, scene]);

  useEffect(() => {
    if (scene !== 'outside') return;
    if (currentRegion !== SEA_ROUTE_REGION_ID && currentRegion !== MINE_CAVERN_REGION_ID) {
      lastOutdoorRef.current = {
        region: getSurfaceStoryRegion(currentRegion),
        position: getSafeRegionPosition(currentRegion, { x: player.x, y: player.y, facing: player.facing }),
      };
    }
    setOpenWorldState((current) => rememberRegionPosition(current, {
      x: player.x,
      y: player.y,
      facing: player.facing,
    }));
  }, [currentRegion, player.facing, player.x, player.y, scene]);

  useEffect(() => {
    setForagingState((current) => syncForagingDay(current, villageLifeState.day));
  }, [villageLifeState.day]);

  useEffect(() => {
    setHuntingState((current) => syncHuntingDay(current, villageLifeState.day));
  }, [villageLifeState.day]);

  useEffect(() => {
    setSeasonState((current) => syncSeasonState(current, villageLifeState.day));
  }, [villageLifeState.day]);

  useEffect(() => {
    setWeatherState((current) => syncWeatherState(current, seasonState));
  }, [seasonState.dateKey]);

  useEffect(() => {
    if ((!gameStarted && !canContinue) || !shouldApplyRain(weatherState, seasonState)) return;
    const rain = waterAllPlantedPlots(farmStateRef.current, Date.now());
    farmStateRef.current = rain.state;
    setFarmState(rain.state);
    setWeatherState((current) => markRainApplied(current, seasonState));
  }, [canContinue, gameStarted, seasonState, weatherState]);

  useEffect(() => {
    persistTimeMode(timeMode);
  }, [timeMode]);

  useEffect(() => {
    const controller = new RegionAudioController(audioSettings);
    audioControllerRef.current = controller;
    const unlock = () => {
      controller.unlock();
      const desired = desiredAudioTrackRef.current;
      setAudioTrack(gameStartedRef.current && controller.transition(desired) ? desired : 'silent');
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      controller.dispose();
      audioControllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    persistAudioSettings(audioSettings);
    const controller = audioControllerRef.current;
    controller?.setInterior(scene === 'interior');
    controller?.setWeatherMix(getWeatherAudioMix(weatherState.weather));
    controller?.updateSettings(audioSettings);
    const desired = desiredAudioTrackRef.current;
    setAudioTrack(gameStarted && controller?.transition(desired) ? desired : 'silent');
  }, [activeFestival?.id, audioSettings, currentRegion, gameStarted, scene, villageTime.isNight, weatherState.weather]);

  useEffect(() => {
    if (!gameStarted) return undefined;
    const updateVillageClock = () => {
      setVillageElapsedMs(Date.now() - villageClockStartedAtRef.current);
    };
    updateVillageClock();
    const timer = window.setInterval(updateVillageClock, VILLAGE_CLOCK_TICK_MS);
    return () => window.clearInterval(timer);
  }, [gameStarted]);

  useEffect(() => {
    if (!gameStarted || scene !== 'outside') return undefined;
    const timer = window.setInterval(() => {
      setNpcMotionTick((current) => (current + 1) % NPC_PATROL_CYCLE_TICKS);
    }, NPC_PATROL_TICK_MS);
    return () => window.clearInterval(timer);
  }, [gameStarted, scene]);

  useEffect(() => {
    if (!gameStarted || scene !== 'outside') return undefined;
    const timer = window.setInterval(() => {
      setLifeFrame((current) => (current + 1) % 3);
    }, 560);
    return () => window.clearInterval(timer);
  }, [gameStarted, scene]);

  useEffect(() => {
    const cycle = Math.floor(villageElapsedMs / VILLAGE_DAY_DURATION_MS);
    if (previousTimeModeRef.current !== timeMode) {
      previousTimeModeRef.current = timeMode;
      lastAutoDayCycleRef.current = cycle;
      return;
    }
    if (!gameStarted || timeMode !== 'auto' || cycle <= lastAutoDayCycleRef.current) return;
    for (let index = lastAutoDayCycleRef.current; index < cycle; index += 1) {
      advanceLifeToNextDay();
    }
    lastAutoDayCycleRef.current = cycle;
  }, [advanceLifeToNextDay, gameStarted, timeMode, villageElapsedMs]);

  useEffect(() => {
    if (!gameStarted || scene !== 'outside') return undefined;
    const timer = window.setInterval(() => {
      setFishingRippleFrame((current) => (current + 1) % 2);
    }, 520);
    return () => window.clearInterval(timer);
  }, [gameStarted, scene]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setFarmState((current) => advanceFarmState(
        current,
        Date.now(),
        (crop) => getCropGrowthMultiplier(crop, seasonStateRef.current.season),
      ));
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const newItem = inventoryItems.find((item) => !knownInventoryIdsRef.current.has(item.id));
    knownInventoryIdsRef.current = new Set(inventoryItems.map((item) => item.id));
    if (!gameStarted || !newItem) return;

    if (itemPickupTimerRef.current !== null) {
      window.clearTimeout(itemPickupTimerRef.current);
    }
    setSelectedInventoryId(newItem.id);
    setActiveInventoryTab(newItem.tab);
    const announcedInWorld = newItem.id === 'completion-badge' || newItem.id === 'village-harvest' || Boolean(newItem.crop);
    setAcquiredItemId(announcedInWorld ? null : newItem.id);
    itemPickupTimerRef.current = window.setTimeout(() => {
      setAcquiredItemId(null);
      itemPickupTimerRef.current = null;
    }, 3200);
  }, [gameStarted, inventoryItems]);

  useEffect(() => () => {
    if (itemPickupTimerRef.current !== null) {
      window.clearTimeout(itemPickupTimerRef.current);
    }
    if (celebrationTimerRef.current !== null) {
      window.clearTimeout(celebrationTimerRef.current);
    }
    if (harvestFeedbackTimerRef.current !== null) {
      window.clearTimeout(harvestFeedbackTimerRef.current);
    }
    if (farmActionFeedbackTimerRef.current !== null) {
      window.clearTimeout(farmActionFeedbackTimerRef.current);
    }
    if (lifeFeedbackTimerRef.current !== null) {
      window.clearTimeout(lifeFeedbackTimerRef.current);
    }
    if (forageFeedbackTimerRef.current !== null) {
      window.clearTimeout(forageFeedbackTimerRef.current);
    }
    if (regionTransitionTimerRef.current !== null) {
      window.clearTimeout(regionTransitionTimerRef.current);
    }
    if (interiorTransitionTimerRef.current !== null) {
      window.clearTimeout(interiorTransitionTimerRef.current);
    }
    if (earningsFeedbackTimerRef.current !== null) {
      window.clearTimeout(earningsFeedbackTimerRef.current);
    }
    if (storyCutsceneTimerRef.current !== null) {
      window.clearTimeout(storyCutsceneTimerRef.current);
    }
    playerActionTimerRefs.current.forEach((timer) => window.clearTimeout(timer));
    playerActionTimerRefs.current = [];
    clearFishingTimers();
  }, [clearFishingTimers]);

  useEffect(() => {
    const pointerQuery = window.matchMedia('(pointer: coarse)');
    const updateViewport = () => {
      setViewport(getInitialViewport());
    };
    updateViewport();
    window.addEventListener('resize', updateViewport, { passive: true });
    window.visualViewport?.addEventListener('resize', updateViewport, { passive: true });
    pointerQuery.addEventListener('change', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.visualViewport?.removeEventListener('resize', updateViewport);
      pointerQuery.removeEventListener('change', updateViewport);
    };
  }, []);

  useEffect(() => {
    if (!isMobileInventory) setMobileInventoryOpen(false);
  }, [isMobileInventory]);

  useEffect(() => {
    movePlayerRef.current = movePlayer;
  }, [movePlayer]);

  useEffect(() => {
    interactRef.current = interact;
  }, [interact]);

  useEffect(() => {
    stopWalkingRef.current = stopWalking;
  }, [stopWalking]);

  useEffect(() => {
    cancelFishingRef.current = finishFishingFailure;
  }, [finishFishingFailure]);

  useEffect(() => {
    selectFarmToolRef.current = selectFarmTool;
  }, [selectFarmTool]);

  useEffect(() => {
    selectFishingRodRef.current = selectFishingRod;
  }, [selectFishingRod]);

  useEffect(() => {
    selectPickaxeRef.current = selectPickaxe;
  }, [selectPickaxe]);

  useEffect(() => {
    selectFenceHammerRef.current = selectFenceHammer;
  }, [selectFenceHammer]);

  useEffect(() => {
    const stopMoveLoop = () => {
      if (moveFrameRef.current !== null) {
        window.cancelAnimationFrame(moveFrameRef.current);
        moveFrameRef.current = null;
      }
      lastMoveAtRef.current = 0;
    };

    const tick = (time: number) => {
      const direction = getActiveMovementDirection(pressedDirectionsRef.current);
      if (!gameplayInputEnabledRef.current || !direction) {
        stopMoveLoop();
        stopWalkingRef.current();
        return;
      }

      if (isMoveStepDue(time, lastMoveAtRef.current)) {
        movePlayerRef.current(direction);
        lastMoveAtRef.current = time;
      }
      moveFrameRef.current = window.requestAnimationFrame(tick);
    };

    const ensureMoveLoop = () => {
      if (moveFrameRef.current === null) {
        moveFrameRef.current = window.requestAnimationFrame(tick);
      }
    };

    const clearDirections = () => {
      pressedDirectionsRef.current = [];
      stopMoveLoop();
      stopWalkingRef.current();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Escape' && shouldUseNativeKeyboard(event.code, event.target as HTMLElement | null)) return;
      if (!gameStartedRef.current) {
        if (event.code === 'Enter' || event.code === 'Space' || event.code === 'KeyE') {
          event.preventDefault();
          if (canContinue) continueGame();
          else newGame();
        }
        return;
      }

      if (storyCutscene) {
        if (event.code === 'Escape' || event.code === 'KeyE' || event.code === 'Space') {
          event.preventDefault();
          clearDirections();
          closeStoryCutscene();
        }
        return;
      }

      if (event.code === 'Escape') {
        event.preventDefault();
        clearDirections();
        setMenuOpen(false);
        closeMobileInventory();
        setDialogue(null);
        commerceViewRef.current = null;
        setCommerceView(null);
        return;
      }

      if (dialogue) {
        if (event.code === 'KeyE' || event.code === 'Space' || event.code === 'Enter') {
          event.preventDefault();
          if (!event.repeat) advanceDialogue();
        } else if (keyMap[event.code]) {
          event.preventDefault();
        }
        return;
      }

      if (!gameplayInputEnabledRef.current) return;
      if (usePhaserOutdoor) return;

      const farmTool = farmToolKeyMap[event.code];
      if (farmTool) {
        event.preventDefault();
        selectFarmToolRef.current(farmTool);
        return;
      }

      if (event.code === 'Digit4') {
        event.preventDefault();
        selectFishingRodRef.current();
        return;
      }

      if (event.code === 'Digit5') {
        event.preventDefault();
        selectPickaxeRef.current();
        return;
      }

      if (event.code === 'Digit6') {
        event.preventDefault();
        selectFenceHammerRef.current();
        return;
      }

      const direction = keyMap[event.code];
      if (direction) {
        event.preventDefault();
        if (event.repeat) return;
        pressedDirectionsRef.current = pressMovementKey(pressedDirectionsRef.current, { code: event.code, direction });
        movePlayerRef.current(direction);
        lastMoveAtRef.current = performance.now();
        ensureMoveLoop();
        return;
      }

      if (event.code === 'KeyE') {
        event.preventDefault();
        if (event.repeat) return;
        interactRef.current();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (usePhaserOutdoor) return;
      const direction = keyMap[event.code];
      if (!direction) return;
      const release = resolveMovementKeyRelease(pressedDirectionsRef.current, event.code);
      pressedDirectionsRef.current = release.keys;
      if (release.shouldMoveImmediately && release.activeDirection) {
        movePlayerRef.current(release.activeDirection);
        lastMoveAtRef.current = performance.now();
        return;
      }

      if (release.keys.length === 0) {
        stopMoveLoop();
        stopWalkingRef.current();
      }
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp, { passive: true });
    window.addEventListener('blur', clearDirections, { passive: true });
    window.addEventListener('pagehide', clearDirections, { passive: true });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearDirections);
      window.removeEventListener('pagehide', clearDirections);
      stopMoveLoop();
    };
  }, [advanceDialogue, canContinue, closeMobileInventory, closeStoryCutscene, continueGame, dialogue, newGame, storyCutscene, usePhaserOutdoor]);

  const interactionFocus = episodeInteraction ? 'entity' : fishingHasPriority
    ? 'fishing'
    : fenceBuildMode
      ? 'ranch-fence'
    : nearbyAnimal
      ? 'animal'
      : farmBuildTarget
        ? 'farm-build'
        : nearbyFarmPlot
          ? 'farm'
          : specialGateNearby
            ? 'entity'
          : nearbyHuntingEncounter || nearbyHuntingTrack
            ? 'hunting'
          : nearbyForageNode
            ? 'forage'
            : nearby
              ? 'entity'
              : 'none';
  const focusedNearbyId = interactionFocus === 'fishing'
    ? visibleFishingTarget?.id ?? 'shoreline-search'
    : interactionFocus === 'ranch-fence'
      ? ranchFenceTarget?.id ?? 'ranch-fence-search'
    : interactionFocus === 'animal'
      ? nearbyAnimal?.id
      : interactionFocus === 'farm-build'
        ? farmBuildTarget?.id
          : interactionFocus === 'farm'
            ? nearbyFarmPlot?.id
            : interactionFocus === 'hunting'
              ? nearbyHuntingEncounter?.id ?? nearbyHuntingTrack?.id
            : interactionFocus === 'forage'
            ? nearbyForageNode?.id
            : nearby?.id;
  const fenceActionLabel = !ranchFenceTarget ? (currentRegion === 'farm-village' ? '설치 불가' : '마을에서 설치')
    : ranchFenceTarget.action === 'remove' ? '울타리 철거' : ranchFenceTarget.kind === 'gate' ? '문 설치' : '울타리 설치';
  const actionLabel = interactionFocus === 'farm' && nearbyFarmPlot ? getFarmActionLabel(nearbyFarmPlot.stage, farmState.selectedTool)
    : interactionFocus === 'fishing' ? fishingSession.status === 'bite' ? '지금 당기기' : '낚시'
      : interactionFocus === 'farm-build' ? '밭 만들기'
        : interactionFocus === 'ranch-fence' ? fenceActionLabel
          : interactionFocus === 'animal' ? '돌보기'
            : interactionFocus === 'forage' ? nearbyForageNode?.tool === 'pickaxe' ? '채굴' : '채집'
              : interactionFocus === 'hunting' ? '관찰' : scene === 'interior' && nearby?.id === 'exitDoor' ? '나가기'
                : nearby?.id === 'mineCavernGate' ? '갱도 들어가기' : nearby?.id === 'cavernReturnLift' ? '승강기 타기'
                : nearby?.id === 'mailbox' ? '편지 읽기' : nearby?.id === 'shopSeedShelf' ? '씨앗 보기'
                  : nearby?.id === 'market' ? (questStage === 'deliver-market' ? '작물 납품' : marketReunion ? '함께 장 열기' : questStage === 'complete' ? '팻말 뒤집기' : '가판대 보기')
                    : nearby?.kind === 'building' ? '들어가기' : nearby?.kind === 'npc' ? '말 걸기' : '조사하기';
  const atQuestTarget = guideWaypoint !== undefined && focusedNearbyId === guideWaypoint.id;
  const waitingOnCrop = interactionFocus === 'farm' && nearbyFarmPlot !== null && isCropGrowing(nearbyFarmPlot.stage);
  const reachableHintTop = labels.quest && Math.min(labels.quest.top, worldLabelPosition(player.x * TILE, player.y * TILE, -48).top);
  const changeToTool = questGuide.tool && questGuide.tool !== selectedGameTool ? questGuide.tool : undefined;
  const destinationName = showMarketReceipt ? '장터 가판대' : questGuide.targetId ? questGuide.label : storyDestination.label;
  const currentInstruction = showMarketReceipt ? '첫 의뢰 완료 · 장터가 열렸어요.' : !questGuide.targetId
    ? (storyChapterView.chapterId === 'prologue' ? storyChapterView.objectives.find(item => !item.complete)?.label : undefined) ?? storyDestination.label
    : currentRegion === 'farm-village' ? questObjective : '지도를 열고 농장 마을로 돌아가세요.';

  return (
    <section
      className={`farm-game scene-${scene} ${gameStarted ? 'is-playing' : 'is-intro'} ${commerceView ? 'commerce-open' : ''} ${storyCutscene ? 'story-scene-open' : ''} ${selectedGameTool === 'hoe' ? 'farm-mode-active' : ''} ${fenceHammerSelected ? 'ranch-build-mode-active' : ''}`}
      style={{
        '--dialogue-bar-height': `${dialogueBarHeight.toFixed(2)}px`,
        '--inventory-rail-width': `${inventoryRailWidth.toFixed(2)}px`,
        // Drives the DOM renderer's player glide. Derived from the move cadence
        // (never shorter, or the sprite lands early and stands still between
        // tiles) and matched to the Phaser follower's lag so both feel the same.
        '--player-step-duration': `${(MOVE_INTERVAL_MS * PLAYER_STEP_GLIDE_LAG).toFixed(0)}ms`,
        '--npc-step-duration': `${NPC_PATROL_TICK_MS}ms`,
        '--inventory-content-width': `${inventoryContentWidth.toFixed(2)}px`,
        '--mobile-controls-height': `${getMobileControlsHeight(viewport)}px`,
      } as CSSProperties}
      data-ui-pass="mossbell-farm-game"
      data-ui-theme="mossbell-shadcn"
      data-control-layout={isMobileInventory ? isTouchLandscape ? 'touch-landscape' : 'touch-portrait' : 'desktop'}
      data-game-world="playable-cozy-farm-rpg"
      data-game-renderer={effectiveRenderer}
      data-barn-style={useCodeBarn ? 'code' : 'original'}
      data-village-art={codeVillageActive ? 'code' : illustratedVillage ? 'illustrated' : 'original'}
      data-frontage-preview={frontageActive ? 'active' : undefined}
      data-expanded-village={EXPANDED_VILLAGE_ENABLED ? 'true' : undefined}
      data-game-renderer-request={requestedRenderer}
      data-phaser-ready={phaserReady ? 'true' : 'false'}
      data-phaser-runtime={phaserRenderer}
      data-phaser-fallback={phaserFallback ?? 'none'}
      data-phaser-edge-fit={fullMapOverview ? 'contain' : 'readable-follow'}
      data-input-owner={usePhaserOutdoor ? 'phaser-bridge' : 'react-dom'}
      data-economy-system="v1"
      data-season-system="v1"
      data-weather-system="v1"
      data-festival-system="v1"
      data-story-system="v1"
      data-story-storage-key={STORY_STORAGE_KEY}
      data-story-chapter={storyChapterView.chapterId}
      data-story-destination={storyDestination.region}
      data-story-ending={storyState.endingComplete ? 'complete' : 'active'}
      data-season-date={`${seasonState.year}-${seasonState.season}-${seasonState.day}`}
      data-season-storage-key={SEASON_STORAGE_KEY}
      data-weather-storage-key={WEATHER_STORAGE_KEY}
      data-festival-storage-key={FESTIVAL_STORAGE_KEY}
      data-season-year={seasonState.year}
      data-season={seasonState.season}
      data-today-weather={weatherState.weather}
      data-season-demand-count="3"
      data-active-festival={activeFestival?.id ?? 'none'}
      data-festival-completed={activeFestivalCompleted ? 'true' : 'false'}
      data-screen-mode="fullscreen-game-shell"
      data-scroll-policy="viewport-contained"
      data-inventory-rail-width={inventoryRailWidth}
      data-inventory-content-width={inventoryContentWidth}
      data-inventory-layout="single-column"
      data-inventory-mode="overlay-drawer"
      data-mobile-inventory-open={mobileInventoryOpen ? 'true' : 'false'}
      data-dialogue-bar-height={dialogueBarHeight}
      data-layout-mode="full-screen-world-with-overlay-drawer"
      data-topbar-visible="false"
      data-sidebar-visible="false"
      data-hud-contract="world-first-compact"
      data-overlay-layer="dialogue-and-menu"
      data-dialogue-mode="bottom-bar"
      data-dialogue-height-mode="overlay-dynamic"
      data-dialogue-page={dialogue ? dialoguePage + 1 : 0}
      data-dialogue-page-count={dialogue?.dialogue.length ?? 0}
      data-game-phase={gameStarted ? 'playing' : 'intro'}
      data-game-input-enabled={gameplayInputEnabled ? 'true' : 'false'}
      data-art-remaster="v1"
      data-visual-source="gpt-image"
      data-animation-catalog="directional-gpt-sprites"
      data-audio-system="region-crossfade"
      data-music-muted={audioSettings.muted ? 'true' : 'false'}
      data-music-volume={audioSettings.volume.toFixed(2)}
      data-audio-track={audioTrack}
      data-intro-title={INTRO_TITLE}
      data-typed-title={typedTitle}
      data-current-scene={scene}
      data-current-interior={activeInterior ?? 'outside'}
      data-interior-count={INTERIOR_IDS.length}
      data-interior-storage-key={INTERIOR_STORAGE_KEY}
      data-player-x={player.x}
      data-player-y={player.y}
      data-player-facing={player.facing}
      data-player-walking={player.walking ? 'true' : 'false'}
      data-player-frame={playerFrameIndex}
      data-walk-cycle="coherent-generated-frames"
      data-sprite-normalization="bottom-centered-transparent-canvas"
      data-movement-mode="pressed-key-raf-loop"
      data-world-scale-mode="pixel-locked-fit"
      data-map-grid={`${sceneWorldWidth}x${sceneWorldHeight}`}
      data-mobile-fit-mode="camera-fullscreen-safe-area"
      data-camera-mode={fullMapOverview ? 'fixed-overview' : 'follow-player'}
      data-collision-mode="entity-and-water-bounds"
      data-depth-sorting="y-axis-feet"
      data-right-inventory-bar="overlay-drawer"
      data-settings-open={menuOpen ? 'true' : 'false'}
      data-settings-tab={activeMenuTab}
      data-inventory-open={mobileInventoryOpen ? 'true' : 'false'}
      data-inventory-count={inventoryItems.length}
      data-inventory-tab={activeInventoryTab}
      data-inventory-tab-control="bag-farm-ranch-forage"
      data-selected-inventory-item={selectedInventoryItem?.id ?? ''}
      data-item-pickup={acquiredItemId ?? ''}
      data-item-pickup-visible={acquiredItem ? 'true' : 'false'}
      data-farm-loop="v1"
      data-farm-storage="localStorage"
      data-farm-storage-key={FARM_STORAGE_KEY}
      data-farm-plot-count={farmState.plots.length}
      data-farm-build-mode="freeform"
      data-farm-plot-capacity="world-bounds"
      data-farm-mode={selectedGameTool === 'hoe' ? 'active' : 'inactive'}
      data-farm-build-target={farmBuildTarget?.id ?? ''}
      data-selected-farm-tool={farmState.selectedTool}
      data-selected-game-tool={selectedGameTool}
      data-selected-seed={farmState.selectedSeed}
      data-farm-ready-count={readyFarmPlotCount}
      data-farm-harvest-total={totalFarmHarvest}
      data-farm-first-harvest={farmState.firstHarvested ? 'true' : 'false'}
      data-farm-action-feedback={farmActionFeedback?.kind ?? 'none'}
      data-farm-growth="v2"
      data-farm-crop-count="6"
      data-crop-quality={harvestFeedback?.quality ?? 'none'}
      data-watering-streak={farmState.wateringStreak}
      data-fishing-loop="v1"
      data-fishing-storage="localStorage"
      data-fishing-storage-key={FISHING_STORAGE_KEY}
      data-fishing-mode="shoreline-casting"
      data-fishing-water={visibleFishingTarget?.habitat ?? 'none'}
      data-fishing-cast-ready={fishingCastTarget ? 'true' : 'false'}
      data-fishing-cast-target={visibleFishingTarget?.id ?? ''}
      data-fishing-species={FISH_IDS.join(',')}
      data-fishing-state={fishingSession.status}
      data-fishing-catch-total={fishingState.totalCaught}
      data-fishing-discovered={fishingState.discovered.join(',')}
      data-fishing-pool={getFishingPool(villageTime.isNight, visibleFishingTarget?.habitat ?? 'pond', seasonState.season).join(',')}
      data-fishing-feedback={fishingFeedback?.tone ?? 'none'}
      data-village-pulse="v1"
      data-time-mode={timeMode}
      data-day-phase={villageTime.phase}
      data-village-clock={villageTime.clock}
      data-npc-count="5"
      data-village-life="v2"
      data-village-day={villageLifeState.day}
      data-village-life-storage="localStorage"
      data-village-life-storage-key={VILLAGE_LIFE_STORAGE_KEY}
      data-life-npc-count="2"
      data-life-npc-schedule={villageTime.phase}
      data-ranch-animal-count="5"
      data-ranch-product-total={getTotalRanchProducts(villageLifeState)}
      data-perfect-care-streak={villageLifeState.perfectCareStreak}
      data-farmer-quest={villageLifeState.farmerQuest.status}
      data-rancher-quest={villageLifeState.rancherQuest.status}
      data-ranch-fence-system="editable-v1"
      data-ranch-fence-count={villageLifeState.fencePieces.length}
      data-ranch-fence-mode={fenceHammerSelected ? 'active' : 'inactive'}
      data-ranch-fence-selection={ranchBuildPiece}
      data-ranch-fence-target={ranchFenceTarget?.id ?? ''}
      data-open-world="v1"
      data-current-region={currentRegion}
      data-world-region-count="4"
      data-sea-route="v1"
      data-sea-route-region={SEA_ROUTE_REGION_ID}
      data-sailing={isSailing ? 'true' : 'false'}
      data-world-graph="explicit"
      data-world-neighbors={WORLD_GRAPH[currentRegion].join(',')}
      data-open-world-storage-key={OPEN_WORLD_STORAGE_KEY}
      data-region-transition={regionTransition ? `${regionTransition.from}->${regionTransition.to}` : 'idle'}
      data-region-transition-phase={regionTransition?.phase ?? 'idle'}
      data-interior-transition={interiorTransition ? `${interiorTransition.direction}:${interiorTransition.interiorId}` : 'idle'}
      data-interior-transition-phase={interiorTransition?.phase ?? 'idle'}
      data-ambient-motion="pixel-cycle-v1"
      data-region-discovered={openWorldState.discovered.join(',')}
      data-fast-travel={fastTravelReady ? 'ready' : 'locked'}
      data-near-fast-travel={isNearFastTravelPost(currentRegion, player) ? 'true' : 'false'}
      data-open-world-npc-count="2"
      data-foraging-loop="v1"
      data-foraging-storage="localStorage"
      data-foraging-storage-key={FORAGING_STORAGE_KEY}
      data-forage-node-count={FORAGE_NODES.length}
      data-forage-visible={getVisibleForageNodes(foragingState, currentRegion).length}
      data-forage-inventory-total={getTotalForageInventory(foragingState)}
      data-forage-quest={foragingState.forageQuest.status}
      data-mine-quest={foragingState.mineQuest.status}
      data-hunting-loop="track-observe-v1"
      data-hunting-storage="localStorage"
      data-hunting-storage-key={HUNTING_STORAGE_KEY}
      data-hunting-day={huntingState.day}
      data-hunting-tracks={visibleHuntingTracks.map((track) => track.id).join(',')}
      data-hunting-active={activeHuntingEncounter?.wildlifeId ?? 'none'}
      data-hunting-journal={huntingState.journal.join(',')}
      data-celebration={celebration?.kind ?? 'none'}
      data-harvest-combo={harvestFeedback?.count ?? 0}
      data-labels-visible={showLabels ? 'true' : 'false'}
      data-label-display-mode="nearby-only-default"
      data-hints-visible={showHints ? 'true' : 'false'}
      data-interaction-focus={interactionFocus}
      data-nearby-object={focusedNearbyId ?? ''}
      data-active-dialogue={dialogue?.id ?? ''}
      data-dialogue-open={dialogueOpen ? 'true' : 'false'}
      data-market-crops={marketDisplayCrops.join(',')}
      data-world-projection={isometricVillage ? 'isometric' : 'orthographic'}
      data-market-stock={marketDisplayCrops.length}
      data-quest-stage={questStage}
      data-late-market-stage={questStage === 'complete' ? lateMarketStage : undefined}
      data-quest-objective={questObjective}
      data-journal-count={totalJournalCount}
      data-harvest-count={harvestCount}
      data-generated-assets={codeVillageActive ? 'pixel-drawing' : 'gpt-image-remaster-packs'}
      data-font="Pretendard"
    >
      <div className="game-shell">
        <main className="game-viewport" aria-label="Playable cozy farming RPG map" data-game-surface="full-screen-map">
          {usePhaserOutdoor && !phaserReady && <div className="world-loading" role="status"><Sprout aria-hidden="true" /><strong>마을을 준비하고 있어요</strong><span>길과 주민을 불러오는 중…</span></div>}
          {usePhaserOutdoor || villageOutside ? (
            <>
              {usePhaserOutdoor ? <PhaserGameHost
                snapshot={phaserSnapshot}
                onInputIntent={handleGameInputIntent}
                onReady={handlePhaserReady}
                onError={handlePhaserError}
                onCameraChange={setPhaserCameraView}
              /> : <VillageFallback snapshot={phaserSnapshot} camera={domWorldCameraStyle} />}
              <div className="region-nameplate phaser-region-nameplate" data-region-nameplate={currentRegion}>
                <span>{REGION_INFO[currentRegion].shortLabel}</span>
                <strong>{REGION_INFO[currentRegion].label}</strong>
              </div>
              <div className="world-hint-layer phaser-world-ui" style={{ width: activeWorldCameraStyle.width, height: activeWorldCameraStyle.height, '--world-scale': activeWorldCameraStyle['--world-scale' as keyof CSSProperties], '--camera-left': activeWorldCameraStyle['--camera-left' as keyof CSSProperties], '--camera-top': activeWorldCameraStyle['--camera-top' as keyof CSSProperties] } as CSSProperties} aria-hidden="true">
                {forageFeedback && (
                  <div className="forage-feedback" style={{ left: labels.found?.left, top: labels.found?.top, zIndex: 916 }} data-forage-feedback={forageFeedback.item}>
                    <img src={FORAGE_ITEM_INFO[forageFeedback.item].asset} alt="" />
                    <span>+{forageFeedback.quantity} FOUND</span>
                    <strong>{FORAGE_ITEM_INFO[forageFeedback.item].label}</strong>
                  </div>
                )}
                {lifeFeedback && (
                  <div key={lifeFeedback.id} className={`life-feedback tone-${lifeFeedback.tone}`} style={{ left: labels.life?.left, top: labels.life?.top, zIndex: 915 }} data-life-feedback={lifeFeedback.tone}>
                    {lifeFeedback.asset && <img src={lifeFeedback.asset} alt="" />}
                    <span>{lifeFeedback.title}</span>
                    <strong>{lifeFeedback.detail}</strong>
                  </div>
                )}
                {fishingFeedback && activeFishingSpot && (
                  <div key={fishingFeedback.id} className={`fishing-feedback tone-${fishingFeedback.tone}`} style={{ left: labels.catch?.left, top: labels.catch?.top, zIndex: 910 }} data-fishing-feedback={fishingFeedback.tone}>
                    {fishingFeedback.fish && <img src={FISH_INFO[fishingFeedback.fish].asset} alt="" />}
                    <span>{fishingFeedback.title}</span>
                    <strong>{fishingFeedback.detail}</strong>
                  </div>
                )}
                {harvestFeedback && (
                  <div key={harvestFeedback.id} className={`harvest-feedback crop-${harvestFeedback.crop}`} style={{ left: labels.harvest?.left, top: labels.harvest?.top, zIndex: 900 }} data-harvest-feedback="combo-pop" data-crop-quality={harvestFeedback.quality}>
                    <HarvestPickup feedback={harvestFeedback} />
                  </div>
                )}
              </div>
            </>
          ) : scene === 'outside' ? (
            <div className={`tile-world outside-world region-${currentRegion}`} style={{ width: domWorldCameraStyle.width, height: domWorldCameraStyle.height, '--world-scale': domWorldCameraStyle['--world-scale' as keyof CSSProperties], '--camera-left': domWorldCameraStyle['--camera-left' as keyof CSSProperties], '--camera-top': domWorldCameraStyle['--camera-top' as keyof CSSProperties] } as CSSProperties} data-map-renderer="single-generated-map-image" data-world-region={currentRegion}>
              {frontageActive && <img className="farmhouse-entrance-ground" src={FRONTAGE_ASSET} alt="" aria-hidden="true" style={{left:FRONTAGE_APRON.x,top:FRONTAGE_APRON.y,width:FRONTAGE_APRON.width,height:FRONTAGE_APRON.height}} />}
              {expandedActive && EXPANDED_VILLAGE_PLAN.buildings.filter(b=>['farmhouse','hanaCottage','junCottage','barn'].includes(b.id)).map(b=><img key={`entrance-${b.id}`} className="farmhouse-entrance-ground" src={FRONTAGE_ASSET} alt="" aria-hidden="true" style={{left:(b.door[0]+.5)*32-48,top:b.door[1]*32-12,width:96,height:54}} />)}
              {expandedActive && EXPANDED_SCENERY.map(item=><img key={item.id} className="expanded-scenery" src={item.asset} alt="" aria-hidden="true" style={{left:item.x,top:item.y,width:item.width,height:item.height,zIndex:item.depth}} />)}
              <img className="world-map-image" src={displayAsset(getSeasonalMapAsset(currentRegion, seasonState.season))} alt={`${REGION_INFO[currentRegion].label} ${SEASON_INFO[seasonState.season].label} pixel map`} aria-hidden="true" data-world-map-image={`${currentRegion}-${seasonState.season}`} />
              <div className="ambient-world-layer" data-ambient-layer="gpt-pixel-effects" aria-hidden="true">
                {currentAmbientSprites.map((sprite) => {
                  const asset = sprite.kind === 'water'
                    ? EFFECT_SPRITES.ripple[fishingRippleFrame]
                    : sprite.kind === 'smoke'
                      ? EFFECT_SPRITES.smoke
                      : sprite.kind === 'crystal'
                        ? EFFECT_SPRITES.crystal
                        : sprite.kind === 'window'
                          ? EFFECT_SPRITES.windowLight
                          : '/assets/art-remaster-v1/props/wildflowers.png';
                  return <img key={sprite.id} className={`ambient-sprite kind-${sprite.kind}`} src={displayAsset(asset)} style={{ left: sprite.x * TILE, top: sprite.y * TILE }} alt="" data-ambient-sprite={sprite.kind} />;
                })}
              </div>
              <div className="region-nameplate" data-region-nameplate={currentRegion}>
                <span>{REGION_INFO[currentRegion].shortLabel}</span>
                <strong>{REGION_INFO[currentRegion].label}</strong>
              </div>
              {currentRegion === 'farm-village' && villageLifeState.fencePieces.map((piece) => {
                const orientation = getRanchFenceOrientation(villageLifeState.fencePieces, piece.x, piece.y);
                return (
                  <div
                    key={piece.id}
                    className={`ranch-fence-piece orientation-${orientation}`}
                    style={{ left: piece.x * TILE, top: piece.y * TILE, zIndex: 14 + (piece.y + 1) * 10 }}
                    data-ranch-fence-piece={piece.id}
                    data-ranch-fence-kind={piece.kind}
                    data-ranch-fence-orientation={orientation}
                  >
                    <img src={displayAsset(RANCH_FENCE_SPRITES[orientation])} alt="" aria-hidden="true" />
                  </div>
                );
              })}
              {currentEntities.map((entity) => {
                const entitySprite = entity.id === 'villageKeeper' ? villageKeeperSprite : entity.sprite;
                const lifeNpcId = entityLifeNpcIds[entity.id];
                const openWorldNpcId = entityOpenWorldNpcIds[entity.id];
                return (
                  <div key={entity.id} className={`game-entity entity-${entity.id} ${lifeNpcId || openWorldNpcId ? 'entity-life-npc' : ''} ${nearby?.id === entity.id ? 'is-nearby' : ''}`} style={{ left: entity.x * TILE, top: entity.y * TILE, width: entity.w * TILE, height: entity.h * TILE, zIndex: getEntityDepth(entity) }} data-entity-id={entity.id} data-npc-id={entity.id === 'villageKeeper' ? 'village-keeper' : undefined} data-life-npc-id={lifeNpcId} data-open-world-npc-id={openWorldNpcId} data-life-npc-schedule={lifeNpcId || openWorldNpcId ? villageTime.phase : undefined} data-npc-motion={entity.npcMotion} data-npc-facing={entity.npcFacing}>
                    {entity.id === 'barn' && useCodeBarn && !codeVillageActive ? <CodeBarnSprite />
                      : entitySprite && <img className="sprite generated-sprite" src={displayAsset(entitySprite,entity.id,{facing:entity.npcFacing,frame:entity.npcFrame,moving:entity.npcMotion==='walking'})} alt="" aria-hidden="true" data-npc-frame={entity.npcFrame} />}
                    <b>{entity.label}</b>
                  </div>
                );
              })}
              {currentRegion === 'farm-village' && ranchFenceTarget && (
                <div
                  className={`ranch-fence-target action-${ranchFenceTarget.action}`}
                  style={{ left: ranchFenceTarget.x * TILE, top: ranchFenceTarget.y * TILE, zIndex: 18 + (ranchFenceTarget.y + 1) * 10 }}
                  aria-label={ranchFenceTarget.action === 'remove' ? 'E로 울타리 철거' : 'E로 울타리 설치'}
                  data-ranch-fence-target={ranchFenceTarget.id}
                  data-ranch-fence-action={ranchFenceTarget.action}
                >
                  <Hammer aria-hidden="true" />
                </div>
              )}
              {currentRegion === 'farm-village' && farmBuildTarget && (
                <div
                  className="farm-build-target"
                  style={{ left: farmBuildTarget.x * TILE, top: farmBuildTarget.y * TILE, zIndex: 12 + (farmBuildTarget.y + 1) * 10 }}
                  aria-label="FARM MODE: E로 새 밭 만들기"
                  data-farm-build-cell={farmBuildTarget.id}
                >
                  <img src={displayAsset(TOOL_SPRITES.hoe)} alt="" aria-hidden="true" />
                  <kbd>E</kbd>
                </div>
              )}
              {currentRegion === 'farm-village' && farmState.plots.map((plot, index) => {
                const cropAsset = getFarmCropAsset(plot);
                return (
                  <div
                    key={plot.id}
                    className={`farm-plot stage-${plot.stage} crop-${plot.crop ?? 'empty'} ${!farmBuildTarget && nearbyFarmPlot?.id === plot.id ? 'is-nearby' : ''}`}
                    style={{ left: plot.x * TILE, top: plot.y * TILE, zIndex: 12 + (plot.y + 1) * 10 }}
                    aria-label={`밭 ${index + 1}: ${farmStageLabels[plot.stage]}`}
                    data-farm-plot-id={plot.id}
                    data-farm-stage={plot.stage}
                    data-farm-crop={plot.crop ?? ''}
                    data-farm-nearby={!farmBuildTarget && nearbyFarmPlot?.id === plot.id ? 'true' : 'false'}
                  >
                    <img className="farm-plot-ground" src={displayAsset(getFarmGroundAsset(plot.stage))} alt="" aria-hidden="true" />
                    {cropAsset && <img className="farm-crop-sprite" src={displayAsset(cropAsset)} alt="" aria-hidden="true" />}
                    <span>{index + 1}</span>
                  </div>
                );
              })}
              {visibleFishingTarget && (
                <div
                  key={visibleFishingTarget.id}
                  className={`fishing-spot ${fishingCastTarget ? 'is-nearby' : ''} ${activeFishingSpot ? 'is-active' : ''} status-${activeFishingSpot ? fishingSession.status : 'idle'}`}
                  style={{
                    left: visibleFishingTarget.bobberX * TILE,
                    top: visibleFishingTarget.bobberY * TILE,
                    zIndex: 11 + visibleFishingTarget.bobberY * 10,
                    '--fishing-line-length': `${Math.max(TILE, Math.hypot(visibleFishingTarget.bobberX - visibleFishingTarget.standX, visibleFishingTarget.bobberY - visibleFishingTarget.standY) * TILE - 8)}px`,
                  } as CSSProperties}
                  aria-label={`${visibleFishingTarget.habitat} 물가: ${fishingCastTarget ? 'E로 캐스팅' : '낚시 중'}`}
                  data-fishing-cast-target={visibleFishingTarget.id}
                  data-fishing-habitat={visibleFishingTarget.habitat}
                >
                  <img className="fishing-ripple" src={displayAsset(EFFECT_SPRITES.ripple[fishingRippleFrame])} alt="" aria-hidden="true" />
                  {activeFishingSpot && fishingSession.status !== 'success' && fishingSession.status !== 'escaped' && (
                    <>
                      <i className={`fishing-line facing-${visibleFishingTarget.facing}`} aria-hidden="true" />
                      <img className="fishing-bobber" src={displayAsset(EFFECT_SPRITES.bobber)} alt="" aria-hidden="true" />
                    </>
                  )}
                </div>
              )}
              {currentRegion === 'farm-village' && !villageTime.isNight && ANIMAL_IDS.map((animalId) => {
                const animal = villageLifeState.animals[animalId];
                const info = ANIMAL_INFO[animalId];
                const position = getAnimalPosition(animalId, villageTime.phase, lifeFrame);
                const status = getAnimalStatus(animal, villageTime.phase);
                const isNearby = nearbyAnimal?.id === animalId;
                return (
                  <div
                    key={animalId}
                    className={`ranch-animal species-${info.species} status-${status} ${isNearby ? 'is-nearby' : ''}`}
                    style={{ left: position.x * TILE, top: position.y * TILE, zIndex: 14 + Math.round((position.y + 1) * 10) }}
                    aria-label={`${info.name}: ${status}`}
                    data-animal-id={animalId}
                    data-animal-species={info.species}
                    data-animal-status={status}
                  >
                    <img src={displayAsset(getAnimalSprite(animalId, villageTime.phase, lifeFrame, status))} alt="" aria-hidden="true" />
                    {animal.product && <img className="animal-product-ready" src={displayAsset(PRODUCT_INFO[animal.product].asset)} alt="" aria-hidden="true" />}
                    {status === 'happy' && <img className="animal-mood-sprite" src={displayAsset(EFFECT_SPRITES.heart)} alt="" aria-hidden="true" />}
                    {showHints && isNearby && <kbd>E</kbd>}
                  </div>
                );
              })}
              {getVisibleForageNodes(foragingState, currentRegion).map((node) => {
                const itemInfo = FORAGE_ITEM_INFO[node.item];
                const isNearby = nearbyForageNode?.id === node.id;
                return (
                  <div
                    key={node.id}
                    className={`forage-node category-${itemInfo.category} ${isNearby ? 'is-nearby' : ''}`}
                    style={{ left: node.x * TILE, top: node.y * TILE, zIndex: 12 + (node.y + 1) * 10 }}
                    aria-label={`${itemInfo.label}: ${node.tool === 'pickaxe' ? '곡괭이로 채굴' : 'E로 채집'}`}
                    data-forage-node-id={node.id}
                    data-forage-item={node.item}
                    data-forage-tool={node.tool}
                  >
                    <img src={itemInfo.asset} alt="" aria-hidden="true" />
                    {showHints && isNearby && interactionFocus === 'forage' && <kbd className="forage-key-hint">E</kbd>}
                  </div>
                );
              })}
              {visibleHuntingTracks.map((track) => {
                const wildlife = HUNTING_WILDLIFE_INFO[track.wildlifeId];
                const isNearby = nearbyHuntingTrack?.id === track.id;
                return (
                  <div
                    key={`track-${track.id}`}
                    className={`hunting-track ${isNearby ? 'is-nearby' : ''}`}
                    style={{ left: track.position.x * TILE, top: track.position.y * TILE, zIndex: 13 + (track.position.y + 1) * 10 }}
                    aria-label={`${wildlife.label} 발자국: E로 조사`}
                    data-hunting-track={track.id}
                    data-hunting-wildlife={track.wildlifeId}
                  >
                    <img src={displayAsset(EFFECT_SPRITES.note)} alt="" aria-hidden="true" />
                    <span>TRACK</span>
                    {showHints && isNearby && <kbd>E</kbd>}
                  </div>
                );
              })}
              {activeHuntingEncounter && (() => {
                const wildlife = HUNTING_WILDLIFE_INFO[activeHuntingEncounter.wildlifeId];
                const isNearby = nearbyHuntingEncounter?.id === activeHuntingEncounter.id;
                return (
                  <div
                    className={`hunting-encounter wildlife-${activeHuntingEncounter.wildlifeId} ${isNearby ? 'is-nearby' : ''}`}
                    style={{ left: activeHuntingEncounter.encounter.x * TILE - 8, top: activeHuntingEncounter.encounter.y * TILE - 32, zIndex: 14 + (activeHuntingEncounter.encounter.y + 1) * 10 }}
                    aria-label={`${wildlife.label}: E로 현장 관찰`}
                    data-hunting-encounter={activeHuntingEncounter.id}
                    data-hunting-wildlife={activeHuntingEncounter.wildlifeId}
                  >
                    <img src={wildlife.asset} alt="" aria-hidden="true" />
                    <span>OBSERVE</span>
                    {showHints && isNearby && <kbd>E</kbd>}
                  </div>
                );
              })()}
              <img className={`player-sprite facing-${player.facing} ${isSailing ? 'is-sea-vessel' : playerAction ? 'is-action' : player.walking ? 'is-walking' : 'is-idle'}`} src={displayAsset(worldPlayerSprite,'player',{facing:player.facing,moving:player.walking,frame:playerAction?.frame??player.step%4,action:playerAction?.kind})} style={{ left: player.x * TILE, top: player.y * TILE, zIndex: getPlayerDepth(player) - (expandedActive ? 10 : 0) }} alt={isSailing ? '조종 중인 모스벨 작은 배' : '움직일 수 있는 픽셀 농부'} data-player-sprite={worldPlayerSprite} data-player-action={isSailing ? 'sailing' : playerAction?.kind ?? 'idle'} data-player-action-frame={playerAction?.frame ?? 0} data-sprite-normalization="bottom-centered-transparent-canvas" />
              {forageFeedback && (
                <div className="forage-feedback" style={{ left: forageFeedback.x * TILE, top: forageFeedback.y * TILE - 52, zIndex: 916 }} role="status" data-forage-feedback={forageFeedback.item}>
                  <img src={FORAGE_ITEM_INFO[forageFeedback.item].asset} alt="" aria-hidden="true" />
                  <span>+{forageFeedback.quantity} FOUND</span>
                  <strong>{FORAGE_ITEM_INFO[forageFeedback.item].label}</strong>
                </div>
              )}
              {lifeFeedback && (
                <div
                  key={lifeFeedback.id}
                  className={`life-feedback tone-${lifeFeedback.tone}`}
                  style={{ left: lifeFeedback.x * TILE, top: lifeFeedback.y * TILE - 66, zIndex: 915 }}
                  role="status"
                  data-life-feedback={lifeFeedback.tone}
                >
                  {lifeFeedback.asset && <img src={lifeFeedback.asset} alt="" aria-hidden="true" />}
                  <span>{lifeFeedback.title}</span>
                  <strong>{lifeFeedback.detail}</strong>
                </div>
              )}
              {fishingFeedback && activeFishingSpot && (
                <div
                  key={fishingFeedback.id}
                  className={`fishing-feedback tone-${fishingFeedback.tone}`}
                  style={{ left: activeFishingSpot.bobberX * TILE, top: activeFishingSpot.bobberY * TILE - 112, zIndex: 910 }}
                  role="status"
                  data-fishing-feedback={fishingFeedback.tone}
                >
                  {fishingFeedback.fish && <img src={FISH_INFO[fishingFeedback.fish].asset} alt="" aria-hidden="true" />}
                  <span>{fishingFeedback.title}</span>
                  <strong>{fishingFeedback.detail}</strong>
                </div>
              )}
              {harvestFeedback && (
                <div
                  key={harvestFeedback.id}
                  className={`harvest-feedback crop-${harvestFeedback.crop}`}
                  style={{ left: harvestFeedback.x * TILE, top: harvestFeedback.y * TILE - 28, zIndex: 900 }}
                  role="status"
                  data-harvest-feedback="combo-pop"
                  data-crop-quality={harvestFeedback.quality}
                >
                  <HarvestPickup feedback={harvestFeedback} />
                </div>
              )}
            </div>
          ) : (
            <div className="tile-world interior-world" style={{ width: domWorldCameraStyle.width, height: domWorldCameraStyle.height, '--world-scale': domWorldCameraStyle['--world-scale' as keyof CSSProperties], '--camera-left': domWorldCameraStyle['--camera-left' as keyof CSSProperties], '--camera-top': domWorldCameraStyle['--camera-top' as keyof CSSProperties] } as CSSProperties}>
              {currentInteriorInfo && <img className="interior-room-bg" src={displayAsset(currentInteriorInfo.mapAsset)} alt={`${currentInteriorInfo.label} pixel interior`} />}
              {currentInteriorEntities.map((entity) => (
                <div key={entity.id} className={`game-entity interior-hotspot entity-${entity.id} ${entity.sprite ? 'interior-actor' : ''} ${nearby?.id === entity.id && guideWaypoint?.id !== entity.id ? 'is-nearby' : ''}`} style={{ left: entity.x * TILE, top: entity.y * TILE, width: entity.w * TILE, height: entity.h * TILE, zIndex: getEntityDepth(entity) }} data-entity-id={entity.id}>
                  {entity.sprite ? <img src={displayAsset(entity.sprite,entity.id)} alt="" aria-hidden="true" /> : codeVillageActive && <img className="code-furniture" src={codeFurnitureDataUrl(entity.id,entity.w*16,entity.h*16)} alt="" aria-hidden="true" />}
                  <b>{entity.label}</b>
                </div>
              ))}
              <img className={`player-sprite facing-${player.facing} ${playerAction ? 'is-action' : player.walking ? 'is-walking' : 'is-idle'}`} src={displayAsset(playerSprite,'player',{facing:player.facing,moving:player.walking,frame:playerAction?.frame??player.step%4,action:playerAction?.kind})} style={{ left: player.x * TILE, top: player.y * TILE }} alt="실내를 걷는 픽셀 농부" data-player-sprite={playerSprite} data-player-action={playerAction?.kind ?? 'idle'} data-player-action-frame={playerAction?.frame ?? 0} data-sprite-normalization="bottom-centered-transparent-canvas" />
            </div>
          )}
          {((gameplayInputEnabled && showHints) || (showMarketReceipt && !menuOpen)) && guideWaypoint && (
            <div className="world-hint-layer quest-guidance-layer" style={{ width: activeWorldCameraStyle.width, height: activeWorldCameraStyle.height, '--world-scale': activeWorldCameraStyle['--world-scale' as keyof CSSProperties], '--camera-left': activeWorldCameraStyle['--camera-left' as keyof CSSProperties], '--camera-top': activeWorldCameraStyle['--camera-top' as keyof CSSProperties] } as CSSProperties}>
              {showMarketReceipt ? (
                <div className="quest-waypoint market-stock-receipt" role="status" data-market-receipt="true"
                  style={{ left: labels.quest?.left, top: labels.quest?.top }}>
                  <CheckCircle2 aria-hidden="true" />
                  {FARM_CROPS.filter(crop => marketDisplayCrops.includes(crop)).map(crop =>
                    `${FARM_CROP_INFO[crop].label} ${marketDisplayCrops.filter(item => item === crop).length}개`).join(' · ')} 진열
                </div>
              ) : atQuestTarget && !waitingOnCrop ? <button type="button" className="quest-waypoint is-reachable" data-quest-waypoint={questGuide.targetId ?? undefined} data-story-waypoint={storyWaypoint?.id} style={{ left: labels.quest?.left, top: reachableHintTop }}
                onClick={() => changeToTool ? handleGameInputIntent({ type: 'select-tool', tool: changeToTool }) : handleGameInputIntent({ type: 'interact' })}>
                <kbd>{changeToTool ? FARM_TOOL_INFO[changeToTool].shortcut : 'E'}</kbd>
                {changeToTool ? `${FARM_TOOL_INFO[changeToTool].label} 선택` : actionLabel}
              </button> : <div className="quest-waypoint" data-quest-waypoint={questGuide.targetId ?? undefined} data-story-waypoint={storyWaypoint?.id} style={{ left: labels.quest?.left, top: atQuestTarget ? reachableHintTop : labels.quest?.top }}>
                <MapPin aria-hidden="true" />{destinationName}
              </div>}
            </div>
          )}
        </main>

        <div className="game-overlay-layer" data-layer="game-overlay-ui">
          {regionTransition && (
            <div className={`region-transition-overlay phase-${regionTransition.phase}`} aria-hidden="true" data-region-transition-overlay={`${regionTransition.from}-${regionTransition.to}`}>
              <span>{REGION_INFO[regionTransition.to].shortLabel}</span>
            </div>
          )}
          {interiorTransition && (
            <div className={`region-transition-overlay interior-transition-overlay phase-${interiorTransition.phase}`} aria-hidden="true" data-interior-transition-overlay={`${interiorTransition.direction}-${interiorTransition.interiorId}`}>
              <span>
                <small>{interiorTransition.direction === 'enter' ? 'ENTERING' : 'RETURNING'}</small>
                <strong>{interiorTransition.direction === 'enter' ? INTERIOR_INFO[interiorTransition.interiorId].label : 'FARM VILLAGE'}</strong>
              </span>
            </div>
          )}
          {scene === 'outside' && (
            <div className={`village-lighting phase-${villageTime.phase}`} aria-hidden="true" data-village-lighting={villageTime.phase}>
              <i /><i /><i /><i /><i /><i />
            </div>
          )}
          {scene === 'outside' && showHints && interactionFocus === 'forage' && nearbyForageNode && (
            <div className="world-hint-layer" style={{ width: activeWorldCameraStyle.width, height: activeWorldCameraStyle.height, '--world-scale': activeWorldCameraStyle['--world-scale' as keyof CSSProperties], '--camera-left': activeWorldCameraStyle['--camera-left' as keyof CSSProperties], '--camera-top': activeWorldCameraStyle['--camera-top' as keyof CSSProperties] } as CSSProperties} aria-hidden="true">
              <div
                className="forage-action-hint"
                style={{ left: labels.forage?.left, top: labels.forage?.top }}
                data-forage-action-hint={nearbyForageNode.id}
              >
                <kbd>E</kbd>
                <span>{FORAGE_ITEM_INFO[nearbyForageNode.item].label}</span>
                <strong>{nearbyForageNode.tool === 'pickaxe' ? '곡괭이로 채굴' : '바로 채집'}</strong>
              </div>
            </div>
          )}
          {scene === 'outside' && showHints && fishingCastTarget && fishingSession.status === 'idle' && (
            <div className="world-hint-layer" style={{ width: activeWorldCameraStyle.width, height: activeWorldCameraStyle.height, '--world-scale': activeWorldCameraStyle['--world-scale' as keyof CSSProperties], '--camera-left': activeWorldCameraStyle['--camera-left' as keyof CSSProperties], '--camera-top': activeWorldCameraStyle['--camera-top' as keyof CSSProperties] } as CSSProperties} aria-hidden="true">
              <div
                className={`forage-action-hint fishing-action-hint ${fishingCastTarget.standY <= 3 ? 'is-below-player' : ''}`}
                style={{ left: labels.fishing?.left, top: labels.fishing?.top }}
                data-fishing-action-hint={fishingCastTarget.id}
              >
                <kbd>E</kbd>
                <span>{fishingCastTarget.habitat === 'pond' ? '연못 낚시' : fishingCastTarget.habitat === 'river' ? '강 낚시' : '바다 낚시'}</span>
                <strong>여기서 캐스팅</strong>
              </div>
            </div>
          )}
          {scene === 'outside' && weatherState.weather !== 'sunny' && (
            <div className={`weather-layer weather-${weatherState.weather}`} aria-hidden="true" data-weather-atlas="gpt-image-particles">
              {Array.from({ length: 16 }, (_, index) => {
                const row = weatherState.weather === 'rain' ? 0 : weatherState.weather === 'snow' ? 1 : 2;
                return <i key={`${weatherState.dateKey}-${index}`} style={{ '--particle-column': index % 4, '--particle-row': row, '--particle-index': index } as CSSProperties} />;
              })}
            </div>
          )}
          {storyCutscene && <StoryCutsceneOverlay cutscene={storyCutscene} onSkip={closeStoryCutscene} />}
          {scene === 'outside' && activeFestival && currentRegion === 'farm-village' && (
            <div className={`festival-day-banner festival-${activeFestival.id} ${activeFestivalCompleted ? 'is-complete' : ''}`} role="status" data-festival-banner={activeFestival.id}>
              <img src={activeFestival.propAsset} alt="" aria-hidden="true" />
              <p><span>Y{seasonState.year} · {SEASON_INFO[seasonState.season].shortLabel} {seasonState.day}</span><strong>{activeFestival.label}</strong></p>
              <small>{activeFestivalCompleted ? 'JOURNAL COMPLETE' : `E · ${activeFestival.interactionLabel}`}</small>
            </div>
          )}
          {celebration && celebration.kind !== 'quest-complete' && celebrationCopy && (
            <div className="celebration-layer" role="status" data-fireworks-layer="milestone-celebration" data-celebration={celebration.kind}>
              <div className="firework-stage" aria-hidden="true">
                {fireworkBursts.map((burst, burstIndex) => (
                  <span
                    key={`${celebration.id}-${burstIndex}`}
                    className="firework-burst"
                    style={{ '--burst-x': burst.x, '--burst-y': burst.y, '--burst-delay': burst.delay, '--burst-color': burst.color } as CSSProperties}
                  >
                    {fireworkRays.map((ray) => <i key={ray} style={{ '--ray': ray } as CSSProperties} />)}
                  </span>
                ))}
              </div>
              <div className="celebration-banner">
                <PartyPopper aria-hidden="true" />
                <p><span>{celebrationCopy.eyebrow}</span><strong>{celebrationCopy.title}</strong></p>
              </div>
            </div>
          )}
          {earningsFeedback && (
            <div className="earnings-feedback" role="status" data-day-earnings={earningsFeedback.receipt.total}>
              <img src={ECONOMY_ASSETS.coinBurst} alt="" aria-hidden="true" />
              <p><span>DAY EARNINGS</span><strong>+{earningsFeedback.receipt.total} GOLD</strong></p>
              <small>{earningsFeedback.receipt.lines.map((line) => `${getShippingItemMeta(line.itemId).label} x${line.quantity}`).join(' · ')}</small>
            </div>
          )}

          {commerceView && (
            <section className={`commerce-window view-${commerceView}`} role="dialog" aria-modal="true" aria-label={commerceView === 'shipping' ? 'Shipping box' : commerceView === 'shop' ? 'Seed shop' : 'Ranch supplies'} data-commerce-window={commerceView}>
              <header className="commerce-header">
                <img src={commerceView === 'shipping' ? ECONOMY_ASSETS.ledger : commerceView === 'ranch' ? ECONOMY_ASSETS.feed : ECONOMY_ASSETS.seeds} alt="" aria-hidden="true" />
                <div>
                  {commerceView !== 'shop' && <span>{commerceView === 'shipping' ? 'MOSSBELL SHIPPING' : "JUN'S SUPPLIES"}</span>}
                  <strong>{commerceView === 'shipping' ? '내일 아침 정산' : commerceView === 'shop' ? '씨앗 가게' : '농장 준비물'}</strong>
                </div>
                <div className="commerce-gold" data-gold={economyState.gold}>
                  <img src={ECONOMY_ASSETS.coin} alt="" aria-hidden="true" />
                  <b>{economyState.gold}</b>
                </div>
                <button type="button" className="commerce-close" aria-label="Close commerce window" onClick={closeCommerce}><X aria-hidden="true" /></button>
              </header>

              {commerceView !== 'shipping' && <p className="commerce-notice" role="status">{commerceNotice ||
                (commerceView === 'shop' && questStage === 'harvest-village-crops' && seedCount > 0
                  ? '가방에 든 씨앗은 바로 심을 수 있어요. 더 필요한 만큼만 고르세요.' : '')}</p>}
              {commerceView === 'shipping' && (
                <>
                  <nav className="commerce-tabs" role="tablist" aria-label="Shipping inventory categories">
                    {(['farm', 'ranch', 'bag', 'forage'] as ShippingCategory[]).map((tab) => (
                      <button key={tab} type="button" role="tab" className={shippingCategory === tab ? 'is-active' : ''} aria-selected={shippingCategory === tab} onClick={() => setShippingCategory(tab)}>{tab.toUpperCase()}</button>
                    ))}
                  </nav>
                  <div className="season-demand-strip" data-season-demand-count="3">
                    <header><span>SEASON DEMAND</span><strong>+20%</strong></header>
                    <div>
                      {todayDemandItems.map((itemId) => {
                        const meta = getShippingItemMeta(itemId as ShippingItemId);
                        return <span key={itemId} data-demand-item={itemId}><img src={meta.asset} alt="" aria-hidden="true" /><b>{meta.label}</b></span>;
                      })}
                    </div>
                  </div>
                  <div className="commerce-list shipping-list">
                    {shippingRows.map((itemId) => {
                      const meta = getShippingItemMeta(itemId);
                      const available = shippingAvailability[itemId] ?? 0;
                      const pending = getPendingQuantity(shippingState, itemId);
                      return (
                        <div className="commerce-row" key={itemId} data-shipping-item={itemId}>
                          <img src={meta.asset} alt="" aria-hidden="true" />
                          <div><strong>{meta.label}{todayDemandItems.includes(itemId) && <em> +20%</em>}</strong><span>{getTodayShippingUnitPrice(itemId)} GOLD · 보유 {available}</span></div>
                          <div className="quantity-stepper">
                            <button type="button" aria-label={`${meta.label} 배송에서 빼기`} disabled={pending <= 0} onClick={() => changeShipment(itemId, 'remove')}><Minus aria-hidden="true" /></button>
                            <b>{pending}</b>
                            <button type="button" aria-label={`${meta.label} 배송에 넣기`} disabled={pending >= available} onClick={() => changeShipment(itemId, 'add')}><Plus aria-hidden="true" /></button>
                          </div>
                        </div>
                      );
                    })}
                    {shippingRows.length === 0 && <p className="commerce-empty">이 카테고리에 배송할 물건이 없습니다.</p>}
                  </div>
                  {shippingState.lastSettlement && (
                    <div className="shipping-receipt" data-shipping-receipt={shippingState.lastSettlement.day}>
                      <header><span>LAST RECEIPT · DAY {shippingState.lastSettlement.day}</span><strong>{shippingState.lastSettlement.total} GOLD</strong></header>
                      {shippingState.lastSettlement.lines.map((line) => (
                        <span key={`${shippingState.lastSettlement?.day}-${line.itemId}`}>
                          <b>{getShippingItemMeta(line.itemId).label} x{line.quantity}</b>
                          <em>{line.unitPrice} × {line.quantity} = {line.subtotal}</em>
                        </span>
                      ))}
                    </div>
                  )}
                  <footer className="shipping-total">
                    <span><ShoppingBasket aria-hidden="true" /> PENDING</span>
                    <strong>{Object.values(shippingState.entries).reduce((total, quantity) => total + Number(quantity ?? 0), 0)} ITEMS · {pendingShippingTotal} GOLD</strong>
                  </footer>
                </>
              )}

              {(commerceView === 'shop' || commerceView === 'ranch') && (
                <>
                  <div className="purchase-stepper" aria-label="Purchase quantity">
                    <span>구매 수량</span>
                    <button type="button" aria-label="Decrease purchase quantity" disabled={purchaseQuantity <= 1} onClick={() => setPurchaseQuantity((quantity) => Math.max(1, quantity - 1))}><Minus aria-hidden="true" /></button>
                    <b>{purchaseQuantity}</b>
                    <button type="button" aria-label="Increase purchase quantity" disabled={purchaseQuantity >= 9} onClick={() => setPurchaseQuantity((quantity) => Math.min(9, quantity + 1))}><Plus aria-hidden="true" /></button>
                  </div>
                  <div className="commerce-list shop-list">
                    {commerceView === 'shop' && FARM_CROPS.map((crop) => (
                      <div className="commerce-row" key={crop} data-shop-seed={crop}>
                        <img src={CROP_ITEM_SPRITES[crop]} alt="" aria-hidden="true" />
                        <div><strong>{FARM_CROP_INFO[crop].label} 씨앗</strong><span>보유 {economyState.seedInventory[crop]} · {SEED_PRICES[crop]} GOLD</span></div>
                        <button type="button" className="buy-button" disabled={economyState.gold < SEED_PRICES[crop] * purchaseQuantity} onClick={() => buySeed(crop)}>구매 {SEED_PRICES[crop] * purchaseQuantity}G</button>
                      </div>
                    ))}
                    <div className="commerce-row" data-shop-feed="animal-feed">
                      <img src={ECONOMY_ASSETS.feed} alt="" aria-hidden="true" />
                      <div><strong>동물 사료</strong><span>보유 {economyState.feed} · {FEED_PRICE} GOLD</span></div>
                      <button type="button" className="buy-button" disabled={economyState.gold < FEED_PRICE * purchaseQuantity} onClick={buyFeed}>구매 {FEED_PRICE * purchaseQuantity}G</button>
                    </div>
                  </div>
                  {commerceView === 'shop' && (
                    <div className="tool-upgrade-list" data-tool-upgrades="three-tools-two-levels">
                      <h3>도구 강화</h3>
                      {UPGRADE_TOOL_IDS.map((tool) => {
                        const level = toolProgressionState.levels[tool];
                        const cost = getUpgradeCost(toolProgressionState, tool);
                        return (
                          <div className="commerce-row" key={tool} data-upgrade-tool={tool}>
                            <img src={TOOL_UPGRADE_ASSETS[tool]} alt="" aria-hidden="true" />
                            <div><strong>{TOOL_UPGRADE_INFO[tool].label} · LV.{level}</strong><span>{TOOL_UPGRADE_INFO[tool].effects[level]}</span></div>
                            <button type="button" className="buy-button" disabled={level >= 2 || economyState.gold < cost} onClick={() => upgradeTool(tool)}>{level >= 2 ? '최고 단계' : `강화 ${cost}G`}</button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </section>
          )}
          <Button
            type="button"
            control="menu" variant="secondary" size="icon"
            aria-label="Open game menu"
            data-settings-toggle="gear"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Settings2 aria-hidden="true" />
          </Button>

          {menuOpen && (
            <section className="settings-window" role="dialog" aria-modal="false" aria-label="Game menu" data-settings-window="game-menu" data-active-menu-tab={activeMenuTab}>
              <header className="settings-header">
                <div>
                  <span>GAME MENU</span>
                  <strong>{activeMenuTab.toUpperCase()}</strong>
                </div>
                <Button control="menuClose" variant="ghost" size="icon" aria-label="Close menu" onClick={() => setMenuOpen(false)}><X aria-hidden="true" /></Button>
              </header>

              <nav className="settings-tabs" aria-label="Game menu tabs">
                {menuTabs.map((tab) => (
                  <Button key={tab} control="menuTab" size="sm" variant={activeMenuTab === tab ? 'primary' : 'ghost'} selected={activeMenuTab === tab} aria-pressed={activeMenuTab === tab} onClick={() => setActiveMenuTab(tab)}>
                    {tab.toUpperCase()}
                  </Button>
                ))}
              </nav>

              {activeMenuTab === 'map' && (
                <div className="map-panel" data-map-panel="mossbell-world-map">
                  <div className="map-title-row">
                    <span><small>CURRENT AREA</small>{scene === 'outside' ? REGION_INFO[currentRegion].label : currentInteriorInfo?.label ?? 'Interior'}</span>
                    <b>X {player.x} · Y {player.y}</b>
                  </div>
                  {scene === 'outside' && (
                    <>
                    <div className="open-world-map" data-world-map="four-connected-regions" data-fast-travel={fastTravelReady ? 'ready' : 'locked'}>
                      {WORLD_MAP_REGION_ORDER.map((region) => {
                        const discovered = openWorldState.discovered.includes(region);
                        const RegionIcon = region === 'farm-village' ? MapPin : region === 'whisper-forest' ? TreePine : region === 'river-coast' ? Waves : Mountain;
                        return (
                          <button
                            key={region}
                            type="button"
                            className={`${currentRegion === region ? 'is-current' : ''} ${discovered ? 'is-discovered' : 'is-hidden'} ${(episodeGuide ? region === 'farm-village' : storyDestination.region === region) ? 'is-story-target' : ''}`}
                            disabled={!fastTravelReady || !discovered || currentRegion === region}
                            onClick={() => travelToRegion(region)}
                            data-world-region-node={region}
                            data-region-discovered={discovered ? 'true' : 'false'}
                            data-story-region={(episodeGuide ? region === 'farm-village' : storyDestination.region === region) ? 'target' : undefined}
                            aria-current={currentRegion === region ? 'location' : undefined}
                          >
                            {discovered && <img className="world-region-thumb" src={displayAsset(getSeasonalMapAsset(region, seasonState.season))} alt="" aria-hidden="true" />}
                            <i className="world-region-shade" aria-hidden="true" />
                            <RegionIcon className="world-region-icon" aria-hidden="true" />
                            <span className="world-region-kicker">{discovered ? REGION_INFO[region].shortLabel : 'UNKNOWN'}</span>
                            <strong>{discovered ? REGION_INFO[region].label : '???'}</strong>
                            <em>{currentRegion === region ? 'YOU ARE HERE' : discovered && fastTravelReady ? 'FAST TRAVEL' : discovered ? 'VISITED' : 'FOG'}</em>
                          </button>
                        );
                      })}
                      <i className="world-link link-coast-mine" aria-hidden="true" />
                      <i className="world-link link-mine-village" aria-hidden="true" />
                      <i className="world-link link-forest-village" aria-hidden="true" />
                      <i className="world-link link-coast-forest" aria-hidden="true" />
                    </div>
                    <div
                      className={`sea-route-map-card ${openWorldState.discovered.includes(SEA_ROUTE_REGION_ID) ? 'is-discovered' : 'is-hidden'} ${currentRegion === SEA_ROUTE_REGION_ID ? 'is-current' : ''}`}
                      data-sea-route={openWorldState.discovered.includes(SEA_ROUTE_REGION_ID) ? 'discovered' : 'hidden'}
                    >
                      {openWorldState.discovered.includes(SEA_ROUTE_REGION_ID) && <img src={getSeasonalMapAsset(SEA_ROUTE_REGION_ID, seasonState.season)} alt="" aria-hidden="true" />}
                      <i aria-hidden="true"><Waves /></i>
                      <span><small>{openWorldState.discovered.includes(SEA_ROUTE_REGION_ID) ? 'SEA ROUTE' : 'UNKNOWN ROUTE'}</small><strong>{openWorldState.discovered.includes(SEA_ROUTE_REGION_ID) ? 'Mossbell Sea' : '???'}</strong></span>
                      <em>{currentRegion === SEA_ROUTE_REGION_ID ? 'YOU ARE SAILING' : openWorldState.discovered.includes(SEA_ROUTE_REGION_ID) ? 'RIVER COAST DOCK' : 'FOG'}</em>
                    </div>
                    <div
                      className={`sea-route-map-card ${openWorldState.discovered.includes(MINE_CAVERN_REGION_ID) ? 'is-discovered' : 'is-hidden'} ${currentRegion === MINE_CAVERN_REGION_ID ? 'is-current' : ''}`}
                      data-mine-cavern={openWorldState.discovered.includes(MINE_CAVERN_REGION_ID) ? 'discovered' : 'hidden'}
                    >
                      {openWorldState.discovered.includes(MINE_CAVERN_REGION_ID) && <img src={getSeasonalMapAsset(MINE_CAVERN_REGION_ID, seasonState.season)} alt="" aria-hidden="true" />}
                      <i aria-hidden="true"><Mountain /></i>
                      <span><small>{openWorldState.discovered.includes(MINE_CAVERN_REGION_ID) ? 'CAVERN' : 'UNKNOWN DEPTH'}</small><strong>{openWorldState.discovered.includes(MINE_CAVERN_REGION_ID) ? 'Mossbell Cavern' : '???'}</strong></span>
                      <em>{currentRegion === MINE_CAVERN_REGION_ID ? 'YOU ARE BELOW' : openWorldState.discovered.includes(MINE_CAVERN_REGION_ID) ? 'MINE FOOTHILL GATE' : 'FOG'}</em>
                    </div>
                    </>
                  )}
                  <div className="map-local-heading" data-mine-heading={mineMapOpen || undefined}>
                    <span>{mineMapOpen ? currentRegion === MINE_CAVERN_REGION_ID ? '광산 지하 지도' : '광산 지상 지도' : 'LOCAL MAP'}</span>
                    <small>{scene === 'outside' ? `${SEASON_INFO[seasonState.season].shortLabel} · ${WEATHER_INFO[weatherState.weather].label}` : 'INDOOR'}</small>
                  </div>
                  {miniMap}
                  {mineMapOres.length > 0 && <ul className="mine-map-ore-key" aria-label="발견한 광석">
                    {mineMapOres.map(ore => <li key={ore.icon}><img src={ore.icon} alt="" />{ore.label}</li>)}
                  </ul>}
                  <div className="map-fast-travel-note">
                    <MapPin aria-hidden="true" />
                    <p>{questGuide.targetId ? `${episodeGuide ? '끝물 장' : '첫 장날'} · ${questGuide.label} · ${questObjective}` : `다음 이야기 · ${storyDestination.label} · ${REGION_INFO[storyDestination.region].label}`}</p>
                  </div>
                </div>
              )}

              {activeMenuTab === 'calendar' && (
                <SeasonCalendarPanel
                  seasonState={seasonState}
                  weatherState={weatherState}
                  festivalState={festivalState}
                  storyMarkers={storyCalendarMarkers}
                />
              )}

              {activeMenuTab === 'journal' && (
                <div className="journal-panel" data-journal-panel="mossbell-journal">
                  <MainStoryPanel storyState={storyState} />
                  <h3>현재 의뢰</h3>
                  <p><strong>{episodeGuide ? '끝물 장 · ' + episodeGuide.label : FIRST_QUEST[questStage].label}</strong><br />{questObjective}</p>
                  <h3>완료한 의뢰</h3>
                  <ul>
                    {questStage === 'complete' && <li>첫 마을 의뢰</li>}
                    {lateMarketStage === 'complete' && <li>끝물 장 · 우유통이 놓인 자리</li>}
                    {villageLifeState.farmerQuest.status === 'complete' && <li>하나의 작물 의뢰</li>}
                    {villageLifeState.rancherQuest.status === 'complete' && <li>준의 목장 의뢰</li>}
                    {foragingState.forageQuest.status === 'complete' && <li>숲 채집 의뢰</li>}
                    {foragingState.mineQuest.status === 'complete' && <li>광산 채굴 의뢰</li>}
                    {questStage !== 'complete'
                      && villageLifeState.farmerQuest.status !== 'complete'
                      && villageLifeState.rancherQuest.status !== 'complete'
                      && foragingState.forageQuest.status !== 'complete'
                      && foragingState.mineQuest.status !== 'complete'
                      && <li>아직 완료한 의뢰가 없습니다.</li>}
                  </ul>
                  <dl>
                    <div><dt>현재 위치</dt><dd>{scene === 'outside' ? REGION_INFO[currentRegion].label : currentInteriorInfo?.label ?? '실내'}</dd></div>
                    <div><dt>월드 탐험</dt><dd>{discoveredLandCount}/{LAND_REGION_IDS.length} 육지 · {openWorldState.discovered.includes(SEA_ROUTE_REGION_ID) ? '항로 발견' : '항로 미발견'}</dd></div>
                    <div><dt>발견 기록</dt><dd>{totalJournalCount}/{totalJournalEntries}</dd></div>
                    <div><dt>의뢰 수확</dt><dd>{harvestCount}/3</dd></div>
                    <div><dt>총 수확</dt><dd>{totalFarmHarvest}</dd></div>
                    <div><dt>낚시 도감</dt><dd>{fishingState.totalCaught}마리 · {fishingState.discovered.length}/{FISH_IDS.length}</dd></div>
                    <div><dt>마을 날짜</dt><dd>Y{seasonState.year} {SEASON_INFO[seasonState.season].shortLabel} {seasonState.day} · {WEATHER_INFO[weatherState.weather].label}</dd></div>
                    <div><dt>채집 도감</dt><dd>{getTotalForageInventory(foragingState)}개 · {foragingState.discovered.length}/{FORAGE_ITEM_IDS.length}</dd></div>
                  </dl>
                  <h3>발견한 지역</h3>
                  <ul>
                    {openWorldState.discovered.map((region) => <li key={`region-${region}`}>{REGION_INFO[region].label}</li>)}
                  </ul>
                  <h3>마을 성장 기록</h3>
                  <ul data-economy-milestones={economyState.milestones.length}>
                    {economyState.milestones.map((milestone) => <li key={milestone}>{ECONOMY_MILESTONE_LABELS[milestone]}</li>)}
                    {economyState.milestones.length === 0 && <li>첫 배송을 기다리고 있습니다.</li>}
                  </ul>
                  <h3>계절과 축제</h3>
                  <ul data-festival-journal={festivalState.journal.length}>
                    {seasonState.discoveredSeasons.map((season) => <li key={`season-record-${season}`}>{SEASON_INFO[season].label} 발견</li>)}
                    {festivalState.journal.map((entry) => <li key={entry}>{entry}</li>)}
                    {festivalState.journal.length === 0 && <li>축제 기념품은 계절 7일에 기록됩니다.</li>}
                  </ul>
                  <h3>최근 발견</h3>
                  <ul>
                    {journalEntries.slice(-6).reverse().map((entry) => (
                      <li key={`menu-${entry.id}`}>{entry.journalTitle}</li>
                    ))}
                    {journalEntries.length === 0 && <li>아직 발견 기록이 없습니다.</li>}
                  </ul>
                </div>
              )}

              {activeMenuTab === 'audio' && (
                <div className="settings-panel audio-panel" data-audio-panel="game-audio">
                  <div className="audio-now-playing">
                    {audioSettings.muted || audioTrack === 'silent' ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
                    <p>
                      <span>NOW PLAYING</span>
                      <strong>{AUDIO_TRACK_LABELS[audioTrack]}</strong>
                      <small>{scene === 'outside' ? REGION_INFO[currentRegion].label : currentInteriorInfo?.label ?? 'Interior'} · {WEATHER_INFO[weatherState.weather].label}</small>
                    </p>
                    <img src={WEATHER_INFO[weatherState.weather].icon} alt="" aria-hidden="true" />
                  </div>
                  <div className="music-setting" data-music-setting="persistent-volume">
                    <button
                      type="button"
                      aria-label={audioSettings.muted ? 'Unmute background music' : 'Mute background music'}
                      aria-pressed={audioSettings.muted}
                      onClick={() => setAudioSettings((current) => ({ ...current, muted: !current.muted }))}
                    >
                      {audioSettings.muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
                      <span>{audioSettings.muted ? 'MUSIC OFF' : 'MUSIC ON'}</span>
                    </button>
                    <label>
                      <span>Volume {Math.round(audioSettings.volume * 100)}</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value={Math.round(audioSettings.volume * 100)}
                        aria-label="Background music volume"
                        onChange={(event) => {
                          const volume = parseAudioVolumePercent(event.currentTarget.value);
                          setAudioSettings((current) => ({ ...current, volume }));
                        }}
                      />
                    </label>
                    <small>{Object.values(AUDIO_TRACKS).some((track) => track.available) ? '볼륨과 음소거 설정은 자동 저장됩니다.' : 'BGM FILES MISSING · SILENT MODE'}</small>
                  </div>
                </div>
              )}

              {activeMenuTab === 'setup' && (
                <div className="settings-panel setup-panel" data-setup-panel="display-and-time">
                  <div className="settings-section-title">
                    <span>DISPLAY</span>
                    <small>화면 표시</small>
                  </div>
                  <label>
                    <input type="checkbox" checked={showLabels} onChange={(event) => setShowLabels(event.currentTarget.checked)} />
                    <span>오브젝트 이름 표시</span>
                  </label>
                  <label>
                    <input type="checkbox" checked={showHints} onChange={(event) => setShowHints(event.currentTarget.checked)} />
                    <span>상호작용 힌트 표시</span>
                  </label>
                  <div className="settings-section-title">
                    <span>VILLAGE TIME</span>
                    <small>조명과 날짜</small>
                  </div>
                  <div className="time-mode-setting">
                    <span>마을 조명</span>
                    <div role="group" aria-label="Village lighting mode" data-time-mode-control="auto-day-night">
                      {(['auto', 'day', 'night'] as TimeMode[]).map((mode) => {
                        const ModeIcon = mode === 'auto' ? Clock3 : mode === 'day' ? Sun : Moon;
                        return (
                          <button
                            key={mode}
                            type="button"
                            className={timeMode === mode ? 'is-active' : ''}
                            aria-pressed={timeMode === mode}
                            onClick={() => setTimeMode(mode)}
                          >
                            <ModeIcon aria-hidden="true" />
                            <span>{TIME_MODE_LABELS[mode]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="next-day-button"
                    data-advance-village-day="manual-rest"
                    onClick={() => advanceLifeToNextDay(true)}
                  >
                    <Moon aria-hidden="true" />
                    <span>REST TO NEXT DAY</span>
                  </button>
                </div>
              )}

              {activeMenuTab === 'reset' && (
                <div className="settings-panel reset-panel" data-reset-panel="isolated-game-resets">
                  <div className="reset-warning">
                    <RotateCcw aria-hidden="true" />
                    <p><span>SAVE DATA</span><strong>선택한 기록만 초기화됩니다.</strong></p>
                  </div>
                  <button
                    type="button"
                    className="farm-reset-button"
                    data-reset-farm="farm-state-only"
                    onClick={() => {
                      const resetState = clearFarmState(farmStateRef.current.marketDelivery);
                      farmStateRef.current = resetState;
                      setFarmState(resetState);
                      const nextShipping = reconcileShipment(shippingStateRef.current, getShippingAvailability({ farm: resetState, fishing: fishingStateRef.current, villageLife: villageLifeStateRef.current, foraging: foragingStateRef.current }));
                      shippingStateRef.current = nextShipping;
                      setShippingState(nextShipping);
                      setDialogue({
                        ...farmPatchEntity,
                        name: 'Farm Reset',
                        prompt: '농장 상태만 초기화했습니다.',
                        dialogue: ['6개 밭, 6종 작물 재고, 품질과 물주기 기록을 초기화했습니다.', '목장, 낚시, 기존 퀘스트와 마을 시간 설정은 유지됩니다.'],
                        tags: ['Farm Loop', 'Reset'],
                      });
                    }}
                  >
                    <RotateCcw aria-hidden="true" />
                    <span>RESET FARM</span>
                  </button>
                  <button
                    type="button"
                    className="ranch-reset-button"
                    data-reset-ranch="ranch-state-only"
                    onClick={() => {
                      const resetState = clearRanchState(villageLifeStateRef.current);
                      villageLifeStateRef.current = resetState;
                      setVillageLifeState(resetState);
                      const nextShipping = reconcileShipment(shippingStateRef.current, getShippingAvailability({ farm: farmStateRef.current, fishing: fishingStateRef.current, villageLife: resetState, foraging: foragingStateRef.current }));
                      shippingStateRef.current = nextShipping;
                      setShippingState(nextShipping);
                      setLifeFeedback(null);
                      if (activeInventoryTab === 'ranch') setSelectedInventoryId('ranch-journal');
                      setDialogue({
                        ...farmPatchEntity,
                        name: 'Ranch Reset',
                        prompt: '목장 상태만 초기화했습니다.',
                        dialogue: ['동물 돌봄, 친밀도, 생산품과 울타리 배치를 기본 상태로 초기화했습니다.', '밭, 낚시, 퀘스트, 날짜와 조명 설정은 유지됩니다.'],
                        tags: ['Village Life', 'Ranch Reset'],
                      });
                    }}
                  >
                    <RotateCcw aria-hidden="true" />
                    <span>RESET RANCH</span>
                  </button>
                  <button
                    type="button"
                    className="fishing-reset-button"
                    data-reset-fishing="fishing-state-only"
                    onClick={() => {
                      clearFishingTimers();
                      updateFishingSession(idleFishingSession);
                      setFishingFeedback(null);
                      const resetState = clearFishingState();
                      fishingStateRef.current = resetState;
                      setFishingState(resetState);
                      const nextShipping = reconcileShipment(shippingStateRef.current, getShippingAvailability({ farm: farmStateRef.current, fishing: resetState, villageLife: villageLifeStateRef.current, foraging: foragingStateRef.current }));
                      shippingStateRef.current = nextShipping;
                      setShippingState(nextShipping);
                      if (selectedInventoryId === 'fish-basket') setSelectedInventoryId('field-journal');
                      showFishingDialogue('Fishing Reset', ['낚시 도감과 어획 수량만 초기화했습니다.', '농장, 퀘스트, 마을 조명과 탐험 기록은 유지됩니다.'], ['Fishing', 'Reset']);
                    }}
                  >
                    <RotateCcw aria-hidden="true" />
                    <span>RESET FISHING</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {acquiredItem && !dialogueOpen && !commerceView && (
            <div
              className="item-pickup-toast"
              role="status"
              aria-live="polite"
              data-item-pickup-toast="inventory-unlock"
            >
              <div data-item-tone={acquiredItem.tone}>
                <InventoryItemGraphic item={acquiredItem} />
              </div>
              <p>
                <span>ITEM ACQUIRED</span>
                <strong>{acquiredItem.name}</strong>
              </p>
            </div>
          )}

          <Button
            type="button"
            control="bag" variant="secondary" size="icon"
            ref={mobileInventoryToggleRef}
            aria-label={mobileInventoryOpen ? '인벤토리 닫기' : '인벤토리 열기'}
            aria-controls="mossbell-inventory"
            aria-expanded={mobileInventoryOpen}
            onClick={() => mobileInventoryOpen ? closeMobileInventory() : setMobileInventoryOpen(true)}
          >
            <Backpack aria-hidden="true" />
            <span>BAG</span>
          </Button>

          {mobileInventoryOpen && (
            <button
              type="button"
              className="mobile-inventory-scrim"
              aria-label="인벤토리 닫기"
              onClick={closeMobileInventory}
            />
          )}

          <aside
            id="mossbell-inventory"
            className={`inventory-rail ${mobileInventoryOpen ? 'is-mobile-open' : ''}`}
            aria-label="Inventory drawer"
            aria-hidden={!mobileInventoryOpen ? true : undefined}
            inert={!mobileInventoryOpen}
            data-inventory-panel="right-game-bar"
          >
            <div className="inventory-rail-inner">
              <header className="inventory-header">
                <Backpack className="inventory-header-icon" aria-hidden="true" strokeWidth={2.5} />
                <div>
                  <span>FARM BAG</span>
                  <strong>INVENTORY</strong>
                </div>
                <Button control="bagClose" variant="ghost" size="icon" aria-label="인벤토리 닫기" onClick={closeMobileInventory}>
                  <X aria-hidden="true" />
                </Button>
              </header>

              <div className="inventory-resources" data-inventory-resources="gold-clock-weather">
              <div className="inventory-gold" data-gold={economyState.gold}>
                <img src={ECONOMY_ASSETS.coin} alt="" aria-hidden="true" />
                <span>GOLD</span>
                <strong>{economyState.gold.toLocaleString()}</strong>
              </div>

              <div className="village-clock" data-village-clock={villageTime.clock} data-day-phase={villageTime.phase}>
                <VillageTimeIcon aria-hidden="true" />
                <span>DAY {villageLifeState.day} · {DAY_PHASE_LABELS[villageTime.phase]}</span>
                <strong>{villageTime.clock}</strong>
              </div>

              <div className="season-weather-status" data-season-date={`${seasonState.year}-${seasonState.season}-${seasonState.day}`} data-today-weather={weatherState.weather}>
                <img src={SEASON_INFO[seasonState.season].icon} alt="" aria-hidden="true" />
                <p><span>YEAR {seasonState.year}</span><strong>{SEASON_INFO[seasonState.season].shortLabel} {seasonState.day}/7</strong></p>
                <img src={WEATHER_INFO[weatherState.weather].icon} alt="" aria-hidden="true" />
                <small>{WEATHER_INFO[weatherState.weather].label.toUpperCase()}</small>
              </div>

              </div>
              <nav className="inventory-tabs" role="tablist" aria-label="Inventory categories" data-inventory-tab-control="bag-farm-ranch-forage">
                {(['bag', 'farm', 'ranch', 'forage'] as InventoryTab[]).map((tab) => (
                  <Button
                    key={tab}
                    type="button"
                    role="tab"
                    control="category" size="sm" variant={activeInventoryTab === tab ? 'primary' : 'ghost'} selected={activeInventoryTab === tab}
                    aria-selected={activeInventoryTab === tab}
                    data-inventory-tab={tab}
                    onClick={() => {
                      setActiveInventoryTab(tab);
                      const firstItem = inventoryItems.find((item) => item.tab === tab);
                      if (firstItem) setSelectedInventoryId(firstItem.id);
                    }}
                  >
                    {tab.toUpperCase()}
                  </Button>
                ))}
              </nav>

              <CraftingNotebook foraging={foragingState} reserved={shippingState.entries} onCraft={handleCraft} />

              <div className="inventory-summary">
                <span>{activeInventoryItems.length}/{inventorySlots.length} SLOTS</span>
                <strong>{activeInventoryTab === 'bag' ? FIRST_QUEST[questStage].label : activeInventoryTab === 'farm' ? 'CROP QUALITY' : activeInventoryTab === 'ranch' ? `CARE x${villageLifeState.perfectCareStreak}` : `${openWorldState.discovered.length}/4 AREAS`}</strong>
              </div>

              <div className="inventory-grid" aria-label="Inventory slots">
                {inventorySlots.map((item, index) => {
                  if (!item) {
                    return <span key={`empty-${index}`} className="inventory-slot is-empty" data-inventory-slot={`empty-${index + 1}`} aria-hidden="true" />;
                  }

                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`inventory-slot ${selectedInventoryItem.id === item.id ? 'is-selected' : ''} ${acquiredItemId === item.id ? 'is-acquired' : ''}`}
                      aria-label={`${item.name} 선택`}
                      aria-pressed={selectedInventoryItem.id === item.id}
                      data-inventory-slot={item.id}
                      data-item-tone={item.tone}
                      data-crop-quality={item.quality ? `normal:${item.quality.normal},silver:${item.quality.silver},gold:${item.quality.gold}` : undefined}
                      onClick={() => setSelectedInventoryId(item.id)}
                    >
                      <InventoryItemGraphic item={item} />
                      {item.quantity !== undefined && <span className="inventory-quantity">{item.quantity}</span>}
                    </button>
                  );
                })}
              </div>

              {activeInventoryItems.length > 0 ? <div className="inventory-detail" data-inventory-detail={selectedInventoryItem.id}>
                <InventoryItemGraphic item={selectedInventoryItem} />
                <div>
                  <span>{selectedInventoryItem.category}</span>
                  <strong>{selectedInventoryItem.name}</strong>
                  <p>{selectedInventoryItem.description}</p>
                </div>
              </div> : <p className="inventory-empty" role="status">아직 모은 아이템이 없어요. 마을에서 찾은 물건이 여기에 모여요.</p>}

              <details className="inventory-extra" open={activeInventoryTab === 'farm'}>
                <summary>도구와 농장 현황</summary>
              <section className="quest-tracker" aria-label="Current quest route" data-quest-tracker={questStage}>
                <header>
                  <span>ACTIVE ROUTE</span>
                  <strong>{episodeGuide ? '끝물 장 · ' + episodeGuide.label : FIRST_QUEST[questStage].label}</strong>
                </header>
                {!episodeGuide && <ol>
                  {FIRST_QUEST_ORDER.slice(1, -1).map((step, index) => {
                    const isComplete = questStage === 'complete' || questStageIndex > index + 1;
                    const isActive = questStage === step;
                    return (
                      <li key={step} className={(isComplete ? 'is-complete ' : '') + (isActive ? 'is-active' : '')} data-quest-step={step}>
                        <span>{isComplete ? '✓' : index + 1}</span>
                        <strong>{FIRST_QUEST[step].label}</strong>
                      </li>
                    );
                  })}
                </ol>}
                <p>{questObjective}</p>
              </section>
              <section className="farm-toolbelt" aria-label="Farm, fishing, ranch building, and exploration toolbelt" data-farm-toolbelt="six-tools">
                <header>
                  <span>TOOLBELT</span>
                  <strong>{fenceHammerSelected ? '울타리 망치 · RANCH BUILD' : pickaxeSelected ? '곡괭이' : fishingRodSelected ? '낚싯대' : farmState.selectedTool === 'hoe' ? '괭이 · FARM MODE' : FARM_TOOL_INFO[farmState.selectedTool].label}</strong>
                </header>
                <div className="farm-tool-row" role="toolbar" aria-label="Farm and fishing tools">
                  {FARM_TOOLS.map((tool) => (
                    <button
                      key={tool}
                      type="button"
                      className={!fishingRodSelected && !pickaxeSelected && !fenceHammerSelected && farmState.selectedTool === tool ? 'is-active' : ''}
                      aria-label={`${FARM_TOOL_INFO[tool].shortcut} · ${FARM_TOOL_INFO[tool].label}`}
                      aria-pressed={!fishingRodSelected && !pickaxeSelected && !fenceHammerSelected && farmState.selectedTool === tool}
                      title={`${FARM_TOOL_INFO[tool].shortcut} · ${FARM_TOOL_INFO[tool].label}`}
                      data-farm-tool={tool}
                      onClick={() => selectFarmTool(tool)}
                    >
                      <img src={FARM_TOOL_INFO[tool].asset} alt="" aria-hidden="true" />
                      <kbd>{FARM_TOOL_INFO[tool].shortcut}</kbd>
                      {tool === 'watering-can' && <small>LV.{toolProgressionState.levels['watering-can']}</small>}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={fishingRodSelected ? 'is-active' : ''}
                    aria-label="4 · 낚싯대"
                    aria-pressed={fishingRodSelected}
                    title="4 · 낚싯대"
                    data-game-tool="fishing-rod"
                    onClick={selectFishingRod}
                  >
                    <img src={TOOL_SPRITES['fishing-rod']} alt="" aria-hidden="true" />
                    <kbd>4</kbd>
                    <small>LV.{toolProgressionState.levels['fishing-rod']}</small>
                  </button>
                  <button
                    type="button"
                    className={pickaxeSelected ? 'is-active' : ''}
                    aria-label="5 · 곡괭이"
                    aria-pressed={pickaxeSelected}
                    title="5 · 곡괭이"
                    data-game-tool="pickaxe"
                    onClick={selectPickaxe}
                  >
                    <img src={TOOL_SPRITES.pickaxe} alt="" aria-hidden="true" />
                    <kbd>5</kbd>
                    <small>LV.{toolProgressionState.levels.pickaxe}</small>
                  </button>
                  <button
                    type="button"
                    className={fenceHammerSelected ? 'is-active' : ''}
                    aria-label="6 · 울타리 망치"
                    aria-pressed={fenceHammerSelected}
                    title="6 · 울타리 망치"
                    data-game-tool="fence-hammer"
                    onClick={selectFenceHammer}
                  >
                    <img src={TOOL_SPRITES['fence-hammer']} alt="" aria-hidden="true" />
                    <kbd>6</kbd>
                  </button>
                </div>
                {fenceHammerSelected ? (
                  <div className="ranch-build-selector" role="group" aria-label="Ranch piece type" data-ranch-build-piece={ranchBuildPiece}>
                    {(['fence', 'gate'] as RanchFencePieceKind[]).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        className={ranchBuildPiece === kind ? 'is-active' : ''}
                        aria-pressed={ranchBuildPiece === kind}
                        onClick={() => setRanchBuildPiece(kind)}
                      >
                        <img src={kind === 'gate' ? RANCH_FENCE_SPRITES.gate : RANCH_FENCE_SPRITES.horizontal} alt="" aria-hidden="true" />
                        <span>{kind === 'gate' ? '문' : '울타리'}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="seed-group-tabs" role="tablist" aria-label="Seed group">
                      {(['garden', 'field'] as SeedGroup[]).map((group) => (
                        <button key={group} type="button" role="tab" className={seedGroup === group ? 'is-active' : ''} aria-selected={seedGroup === group} onClick={() => setSeedGroup(group)}>
                          {group.toUpperCase()}
                        </button>
                      ))}
                    </div>
                    <div className="farm-seed-selector" aria-label="Seed type" data-selected-seed={farmState.selectedSeed} data-seed-group={seedGroup}>
                      {(seedGroup === 'garden' ? FARM_GARDEN_CROPS : FARM_LIFE_CROPS).map((crop) => (
                        <button
                          key={crop}
                          type="button"
                          className={farmState.selectedSeed === crop ? 'is-active' : ''}
                          aria-label={`${FARM_CROP_INFO[crop].label} 선택`}
                          aria-pressed={farmState.selectedSeed === crop}
                          data-seed-type={crop}
                          onClick={() => selectSeed(crop)}
                        >
                          {FARM_CROP_INFO[crop].shortLabel}
                          <small>{economyState.seedInventory[crop]}</small>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </section>

              </details>
              {activeInventoryTab === 'bag' && <section className="fish-catalog" aria-label="Fishing collection" data-fishing-catalog={fishingState.discovered.length}>
                <header>
                  <span>FISH CATALOG</span>
                  <b>{fishingState.discovered.length}/{FISH_IDS.length}</b>
                </header>
                <div>
                  {FISH_IDS.map((fish) => {
                    const discovered = fishingState.discovered.includes(fish);
                    return (
                      <span key={fish} className={discovered ? 'is-discovered' : 'is-unknown'} data-fish-id={fish} data-fish-count={fishingState.inventory[fish]}>
                        <img src={FISH_INFO[fish].asset} alt="" aria-hidden="true" />
                        <strong>{discovered ? FISH_INFO[fish].shortLabel : '????'}</strong>
                        <b>{discovered ? fishingState.inventory[fish] : '·'}</b>
                      </span>
                    );
                  })}
                </div>
              </section>}

              {activeInventoryTab === 'farm' && (
                <section className="farm-quality-ledger" aria-label="Crop quality ledger" data-farm-quality-ledger="normal-silver-gold">
                  {FARM_CROPS.map((crop) => (
                    <span key={crop} data-crop-quality={crop}>
                      <strong>{FARM_CROP_INFO[crop].shortLabel}</strong>
                      <b>N{farmState.qualityInventory[crop].normal} · S{farmState.qualityInventory[crop].silver} · G{farmState.qualityInventory[crop].gold}</b>
                    </span>
                  ))}
                </section>
              )}

              {activeInventoryTab === 'ranch' && (
                <section className="ranch-ledger" aria-label="Ranch care ledger" data-ranch-ledger={villageLifeState.discoveredAnimals.length}>
                  <header><span>DAILY CARE</span><b>{villageLifeState.discoveredAnimals.length}/{ANIMAL_IDS.length}</b></header>
                  <p>하나: {getNpcQuest(villageLifeState, 'farmer-hana').status} · 준: {getNpcQuest(villageLifeState, 'rancher-jun').status}</p>
                  <strong>PERFECT CARE x{villageLifeState.perfectCareStreak} · FEED {economyState.feed}</strong>
                </section>
              )}

              {activeInventoryTab === 'forage' && (
                <section className="forage-ledger" aria-label="Open world collection ledger" data-forage-ledger={foragingState.discovered.length}>
                  <header><span>EXPEDITION</span><b>{discoveredLandCount}/{LAND_REGION_IDS.length}</b></header>
                  <p>숲: {foragingState.forageQuest.status} · 광산: {foragingState.mineQuest.status}</p>
                  <strong>{foragingState.discovered.length}/{FORAGE_ITEM_IDS.length} FINDS</strong>
                </section>
              )}

              {activeInventoryTab === 'bag' && <section className="inventory-rail-journal" aria-label="Discovered world records" data-inventory-journal={journalEntries.length}>
                <header>
                  <span>DISCOVERED RECORDS</span>
                  <b>{journalEntries.length}</b>
                </header>
                {journalEntries.length > 0 ? (
                  <ul>
                    {journalEntries.slice(-4).reverse().map((entry) => (
                      <li key={`inventory-${entry.id}`}>{entry.journalTitle}</li>
                    ))}
                  </ul>
                ) : (
                  <p>장소와 가구, 생물을 조사하면 발견 기록이 여기에 쌓입니다.</p>
                )}
              </section>}
            </div>
          </aside>

          {dialogue?.lateMarketEvent === 'inspect-sign' && <LateMarketSign side={lateMarketStage === 'sign' && dialoguePage === 0 ? 'front' : 'back'} />}
          {dialogue && <div
            className={`dialogue-box is-open ${dialoguePortrait ? 'has-portrait' : ''} bottom-dialogue-bar`}
            role="status"
            aria-live="polite"
            data-dialogue-box="game-dialogue"
            data-bottom-dialogue-bar="game-chat"
            data-dialogue-mode="bottom-bar"
          >
            {dialoguePortrait && <img className="dialogue-portrait" src={displayAsset(dialoguePortrait)} alt="" aria-hidden="true" data-dialogue-portrait={dialoguePortraitNpc} />}
            <span>{dialogue.label}</span>
            <strong>{speaker ?? dialogue.name}</strong>
            <p key={dialoguePage}>{getDialoguePage(dialogue.dialogue, dialoguePage)}</p>
            {dialogue.dialogue.length > 1 && <small className="dialogue-page-count">{dialoguePage + 1}/{dialogue.dialogue.length}</small>}
            {!isMobileInventory && <button type="button" className="dialogue-advance" onClick={advanceDialogue}>
              <kbd>E</kbd>{dialoguePage + 1 < dialogue.dialogue.length ? '다음' : '닫기'}
            </button>}
          </div>}

          <div className="mobile-tool-strip" role="toolbar" aria-label="빠른 도구 선택">
            {([...FARM_TOOLS, 'fishing-rod', 'pickaxe', 'fence-hammer'] as const).map((tool, index) => (
              <Button key={tool} control="tool" variant={selectedGameTool === tool ? 'primary' : 'ghost'} size="icon" data-quick-tool={tool} data-guide-tool={questGuide.tool === tool && showHints ? tool : undefined} disabled={!gameplayInputEnabled} aria-label={`${index + 1} · ${QUICK_TOOL_LABELS[tool]}`} title={`${index + 1} · ${QUICK_TOOL_LABELS[tool]}`} aria-pressed={selectedGameTool === tool} onClick={() => handleGameInputIntent({ type: 'select-tool', tool })}>
                <img src={displayAsset(TOOL_SPRITES[tool])} alt="" /><kbd>{index + 1}</kbd>
              </Button>
            ))}
          </div>
          <Button control="objective" variant="secondary" disabled={!gameplayInputEnabled} aria-label={`지도에서 목적지 보기: ${destinationName}. ${currentInstruction}`} onClick={() => { setActiveMenuTab('map'); setMenuOpen(true); }}>
            <MapPin aria-hidden="true" />
            <span className="game-objective-copy">
              <small>{episodeGuide && !showMarketReceipt ? '끝물 장' : questGuide.targetId || showMarketReceipt ? '첫 장날' : '다음 이야기'} · {destinationName}{questGuide.progress && ` · ${questGuide.progress}`}</small>
              <strong data-quest-instruction={questGuide.targetId ?? undefined}>{currentInstruction}</strong>
            </span>
            <span className="game-status-meta" aria-hidden="true"><b>DAY {villageLifeState.day}</b><b>{villageTime.clock}</b><b>{economyState.gold}G</b></span>
          </Button>
          <TouchControls isometric={isometricVillage} disabled={!gameplayInputEnabled || (usePhaserOutdoor && !phaserReady)} actionDisabled={!dialogueOpen && (waitingOnCrop || (fenceBuildMode && !ranchFenceTarget) || !gameplayInputEnabled || (usePhaserOutdoor && !phaserReady))} actionLabel={dialogue ? dialoguePage + 1 < dialogue.dialogue.length ? '다음' : '닫기' : actionLabel}
            onMove={direction => handleGameInputIntent({ type: 'move', direction })}
            onStop={() => handleGameInputIntent({ type: 'stop-moving' })}
            onInteract={() => dialogueOpen ? advanceDialogue() : handleGameInputIntent({ type: 'interact' })} />
        </div>
      </div>

      {!gameStarted && (
        <div className="intro-screen" data-intro-screen="pixel-title">
          <div className="intro-card">
            <span className="intro-brand-mark" aria-hidden="true"><i /></span>
            <span className="intro-kicker">WELCOME TO MOSSBELL</span>
            <h1 className="pixel-title" aria-label={INTRO_TITLE}>
              <span>{typedTitle}</span>
              {typedTitle !== INTRO_TITLE && <i aria-hidden="true">▌</i>}
            </h1>
            <p className="intro-tagline">작은 농장을 돌보고, 마을의 하루를 살아보세요.</p>
            <div className="intro-actions">
              <button type="button" className="intro-start" onClick={newGame}>NEW GAME</button>
              <button type="button" className="intro-start is-continue" onClick={continueGame} disabled={!canContinue}>CONTINUE</button>
            </div>
            <div className="intro-controls" aria-label="Game controls">
              <span><kbd>{isMobileInventory ? '방향 패드' : 'WASD'}</kbd><strong>이동</strong></span>
              <span><kbd>E</kbd><strong>상호작용</strong></span>
              <span><kbd>{isMobileInventory ? '도구 바' : '1–6'}</kbd><strong>도구 선택</strong></span>
            </div>
          </div>
        </div>
      )}
      {isMobileInventory && !isTouchLandscape && !menuOpen && !mobileInventoryOpen && !commerceView && !storyCutscene && (
        <div className="orientation-hint" data-orientation-hint="landscape-recommended" role="status">
          <RotateCcw aria-hidden="true" /><span>화면을 가로로 돌리면 양손으로 더 넓게 플레이할 수 있어요.</span>
        </div>
      )}
    </section>
  );
}
