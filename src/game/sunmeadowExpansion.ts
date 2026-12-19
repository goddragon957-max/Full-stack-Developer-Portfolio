import type { Season } from './seasonSystem';
import type { RegionId } from './openWorld';

export const SUNMEADOW_REGION_ID = 'sunmeadow-plaza' as const;
export const SUNMEADOW_STORAGE_KEY = 'mossbell-sunmeadow-v1';

export interface SunmeadowLandmark {
  id: 'guild-hall' | 'bakery' | 'blacksmith' | 'fountain' | 'east-terrace';
  name: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  doorX: number;
  doorY: number;
  opensJobGuild?: boolean;
  dialogue: string[];
}

export interface WorldRoadSign {
  id: string;
  region: RegionId | typeof SUNMEADOW_REGION_ID;
  x: number;
  y: number;
  label: string;
  direction: 'left' | 'right' | 'up' | 'down';
}

export interface WorldGlowSpot {
  id: string;
  x: number;
  y: number;
  tone?: 'warm' | 'crystal';
}

export function getSunmeadowMapAsset(season: Season): string {
  return `/assets/expansion-v1/maps/sunmeadow-plaza-${season}.png`;
}

export const SUNMEADOW_LANDMARKS: readonly SunmeadowLandmark[] = [
  {
    id: 'guild-hall',
    name: '모험가 길드관',
    label: 'GUILD HALL',
    x: 6,
    y: 2,
    w: 8,
    h: 7,
    doorX: 9,
    doorY: 9,
    opensJobGuild: true,
    dialogue: [
      '모스벨 모험가 길드관입니다. 농부·낚시꾼·광부·목장지기·탐험가 중 원하는 직업을 자유롭게 선택할 수 있어요.',
      '각 직업은 고유 보너스와 숙련도(Lv.1~Lv.5)를 지니며, 전직해도 기존 숙련도는 안전하게 보관됩니다.',
    ],
  },
  {
    id: 'bakery',
    name: '해바라기 제빵소',
    label: 'BAKERY',
    x: 19,
    y: 2,
    w: 6,
    h: 7,
    doorX: 21,
    doorY: 9,
    dialogue: [
      '따뜻한 버터와 구운 호밀빵 향기가 창문 너머로 퍼집니다.',
      '제빵사 미나가 농장의 제철 작물과 신선한 우유로 매일 아침 빵을 굽는 곳입니다.',
    ],
  },
  {
    id: 'blacksmith',
    name: '광장 대장간',
    label: 'BLACKSMITH',
    x: 20,
    y: 12,
    w: 5,
    h: 6,
    doorX: 22,
    doorY: 18,
    dialogue: [
      '화로에서 붉은 불씨가 타오르고, 튼튼한 모루가 단정히 놓여 있습니다.',
      '광부 직업으로 광산 언덕에서 구리·철광석과 별빛 수정을 캐 오면 대장장이 고든이 반겨 줍니다.',
    ],
  },
  {
    id: 'fountain',
    name: '해바라기 중앙 분수대',
    label: 'FOUNTAIN',
    x: 15,
    y: 10,
    w: 2,
    h: 2,
    doorX: 15,
    doorY: 12,
    dialogue: [
      '맑은 물줄기가 햇빛을 받아 반짝이는 해바라기 광장의 중심 분수대입니다.',
      '서쪽으로 돌아가면 모스벨 농장 마을이, 동쪽 나무 다리를 건너면 조용한 꽃 테라스가 펼쳐집니다.',
    ],
  },
  {
    id: 'east-terrace',
    name: '동쪽 꽃 테라스',
    label: 'TERRACE',
    x: 29,
    y: 8,
    w: 2,
    h: 5,
    doorX: 29,
    doorY: 10,
    dialogue: [
      '시냇물 너머 아치형 나무 다리를 건너면 나오는 조용한 화단 전망대입니다.',
      '봄바람과 물소리를 들으며 잠시 쉬어 가기 좋은 마을 동쪽 끝 쉼터입니다.',
    ],
  },
] as const;

/**
 * 32x22 tile collision mask precisely audited against sunmeadow-plaza-spring.png (1024x704).
 * '#' = blocked (trees, buildings, lanterns, sunflower fences, fountain, anvil), '~' = brook water, '.' = walkable.
 */
export const SUNMEADOW_TERRAIN_MASK: readonly string[] = [
  '###########################~~###',
  '###########################~~###',
  '#####.#########...#########~~###',
  '#####.#########...#########~~###',
  '#####.#########...#########~~###',
  '####..#########...#########~~###',
  '###...#########..##########~~###',
  '##....#########...#########~~###',
  '##....#######......########~~###',
  '##........................#~~###',
  '...............##.........#~~..#',
  '...............##.........#~~..#',
  '##..........#......######.#~~###',
  '##...#####.........######.#~~###',
  '##...#####.........######.#~~###',
  '##...#####........#######.#~~###',
  '##...##########...#######.#~~###',
  '##.......######....######.#~~###',
  '##.......######........####~~###',
  '###########################~~###',
  '###########################~~###',
  '###########################~~###',
];

export function isSunmeadowWater(x: number, y: number): boolean {
  const row = SUNMEADOW_TERRAIN_MASK[y];
  return row ? row[x] === '~' : false;
}

export function isSunmeadowBlocked(x: number, y: number): boolean {
  if (x < 0 || x >= 32 || y < 0 || y >= 22) return true;
  // Allow walking smoothly onto the arched east wooden bridge all the way to east gateway (x=26..30, y=10..11)
  if (y >= 10 && y <= 11 && x >= 26 && x <= 30) return false;
  // Allow entering west road smoothly all the way to x=0 on y=10..11
  if (y >= 10 && y <= 11 && x <= 2) return false;
  const cell = SUNMEADOW_TERRAIN_MASK[y]?.[x];
  return !cell || cell === '#' || cell === '~';
}

export function isFarmVillageEastGateway(x: number, y: number, direction: 'up' | 'down' | 'left' | 'right'): boolean {
  return direction === 'right' && x >= 30 && y >= 7 && y <= 10;
}

export function isSunmeadowWestGateway(x: number, y: number, direction: 'up' | 'down' | 'left' | 'right'): boolean {
  return direction === 'left' && x <= 0 && y >= 9 && y <= 12;
}

export const WORLD_ROAD_SIGNS: readonly WorldRoadSign[] = [
  // Farm Village exits
  { id: 'sign-fv-west', region: 'farm-village', x: 1.4, y: 7.4, label: '← 속삭임 숲', direction: 'left' },
  { id: 'sign-fv-north', region: 'farm-village', x: 12.5, y: 2.3, label: '↑ 광산 언덕', direction: 'up' },
  { id: 'sign-fv-east', region: 'farm-village', x: 29.8, y: 8.2, label: '해바라기 광장 →', direction: 'right' },
  // Sunmeadow Plaza exit back west
  { id: 'sign-sm-west', region: 'sunmeadow-plaza', x: 1.6, y: 9.6, label: '← 모스벨 마을', direction: 'left' },
  // Whisper Forest exits
  { id: 'sign-wf-east', region: 'whisper-forest', x: 29.8, y: 7.6, label: '모스벨 마을 →', direction: 'right' },
  { id: 'sign-wf-north', region: 'whisper-forest', x: 13.5, y: 2.3, label: '↑ 강변 해안', direction: 'up' },
  // River Coast exits
  { id: 'sign-rc-south', region: 'river-coast', x: 13.5, y: 20.6, label: '↓ 속삭임 숲', direction: 'down' },
  { id: 'sign-rc-east', region: 'river-coast', x: 29.8, y: 13.8, label: '광산 언덕 →', direction: 'right' },
  // Mine Foothill exits
  { id: 'sign-mf-south', region: 'mine-foothill', x: 12.5, y: 20.6, label: '↓ 모스벨 마을', direction: 'down' },
  { id: 'sign-mf-west', region: 'mine-foothill', x: 1.6, y: 13.8, label: '← 강변 해안', direction: 'left' },
];

export function getRoadSignsForRegion(region: RegionId | typeof SUNMEADOW_REGION_ID): WorldRoadSign[] {
  return WORLD_ROAD_SIGNS.filter((sign) => sign.region === region);
}

/**
 * World-coordinate night/sunset glowing lights for Sunmeadow Plaza & outer regions.
 * Coordinates are in 32px world pixels.
 */
export function getRegionGlowSpots(
  region: RegionId | typeof SUNMEADOW_REGION_ID,
  tileSize: number,
): WorldGlowSpot[] {
  if (region === 'sunmeadow-plaza') {
    return [
      { id: 'sm-guild-l', x: 9.5 * tileSize, y: 6.8 * tileSize, tone: 'warm' },
      { id: 'sm-guild-r', x: 13 * tileSize, y: 6.4 * tileSize, tone: 'warm' },
      { id: 'sm-bakery', x: 21.8 * tileSize, y: 6.9 * tileSize, tone: 'warm' },
      { id: 'sm-forge', x: 23.8 * tileSize, y: 16.5 * tileSize, tone: 'warm' },
      { id: 'sm-lamp-nw', x: 12.2 * tileSize, y: 8.6 * tileSize, tone: 'warm' },
      { id: 'sm-lamp-ne', x: 19.6 * tileSize, y: 8.6 * tileSize, tone: 'warm' },
      { id: 'sm-lamp-sw', x: 12.2 * tileSize, y: 12.6 * tileSize, tone: 'warm' },
      { id: 'sm-lamp-se', x: 19.6 * tileSize, y: 12.6 * tileSize, tone: 'warm' },
    ];
  }
  if (region === 'mine-foothill') {
    return [
      { id: 'mf-mouth-l', x: 15.6 * tileSize, y: 3.9 * tileSize, tone: 'warm' },
      { id: 'mf-mouth-r', x: 17.8 * tileSize, y: 3.9 * tileSize, tone: 'warm' },
      { id: 'mf-cry-1', x: 7.1 * tileSize, y: 8.2 * tileSize, tone: 'crystal' },
      { id: 'mf-cry-2', x: 23.9 * tileSize, y: 6.4 * tileSize, tone: 'crystal' },
      { id: 'mf-cry-3', x: 26.7 * tileSize, y: 12.6 * tileSize, tone: 'crystal' },
    ];
  }
  if (region === 'river-coast') {
    return [
      { id: 'rc-pier-lamp', x: 7.1 * tileSize, y: 7.4 * tileSize, tone: 'warm' },
      { id: 'rc-stone-lamp', x: 19.0 * tileSize, y: 11.7 * tileSize, tone: 'warm' },
      { id: 'rc-bridge', x: 13.1 * tileSize, y: 13.4 * tileSize, tone: 'warm' },
    ];
  }
  if (region === 'whisper-forest') {
    return [
      { id: 'wf-lamp-l', x: 13.7 * tileSize, y: 7.7 * tileSize, tone: 'warm' },
      { id: 'wf-lamp-r', x: 17.5 * tileSize, y: 7.7 * tileSize, tone: 'warm' },
      { id: 'wf-bridge', x: 8.8 * tileSize, y: 13.0 * tileSize, tone: 'warm' },
    ];
  }
  return [];
}
