import type { JobId } from './jobSystem';
import type { NpcPatrolRoute } from './npcMotion';
import type { Season } from './seasonSystem';
import type { VillagePhase } from './villageLayout';
import type { SUNMEADOW_REGION_ID, WorldGlowSpot } from './sunmeadowExpansion';
import { getChronicleJobBonusLine, type ChronicleState } from './chronicleStory';

export type SunmeadowRegionId = typeof SUNMEADOW_REGION_ID;

export type FrontierRegionId = 'sunlit-orchard' | 'lantern-hotsprings' | 'starfall-summit';
export type AnyExpansionRegionId = SunmeadowRegionId | FrontierRegionId;

export interface FrontierLandmark {
  id: string;
  region: FrontierRegionId;
  name: string;
  label: string;
  doorX: number;
  doorY: number;
  range: number;
  station?: 'orchardWindmill' | 'hotspringShrine';
  entersInterior?: 'observatory-dome';
  dialogue: string[];
}

export interface FrontierNpcProfile {
  id: 'ellie' | 'sora' | 'kael';
  entityId: string;
  name: string;
  role: string;
  label: string;
  region: FrontierRegionId;
  spriteBase: string;
  portrait: string;
  patrol: Record<VillagePhase, NpcPatrolRoute>;
  greeting: (phase: VillagePhase, season: Season, job: JobId, chronicle: ChronicleState) => string[];
}

export type FrontierGateway = {
  from: AnyExpansionRegionId;
  to: AnyExpansionRegionId;
  edge: 'left' | 'right' | 'up' | 'down';
  arrival: { x: number; y: number; facing: 'left' | 'right' | 'up' | 'down' };
  matches: (x: number, y: number, dir: 'left' | 'right' | 'up' | 'down') => boolean;
};

export const FRONTIER_REGION_IDS: readonly FrontierRegionId[] = [
  'sunlit-orchard',
  'lantern-hotsprings',
  'starfall-summit',
];

export const EXPANSION_DISCOVERY_STORAGE_KEY = 'mossbell-frontier-v2';

export const FRONTIER_REGION_INFO: Record<FrontierRegionId, {
  label: string;
  koName: string;
  shortLabel: string;
  description: string;
}> = {
  'sunlit-orchard': {
    label: 'Sunlit Orchard',
    koName: '햇살 과수원',
    shortLabel: 'ORCHARD',
    description: '해바라기 광장 동쪽 나무 다리 너머의 사과·귤 과수원과 붉은 지붕 풍차 언덕.',
  },
  'lantern-hotsprings': {
    label: 'Lantern Hot Springs',
    koName: '등불 온천 계곡',
    shortLabel: 'SPRINGS',
    description: '맑은 수정 수원에서 김이 피어오르는 편백나무 노천 온천과 등불 계곡.',
  },
  'starfall-summit': {
    label: 'Starfall Observatory',
    koName: '별빛 천문대 정상',
    shortLabel: 'SUMMIT',
    description: '구름 위 은빛 소나무 언덕 위에 세워진 고대 해시계 광장과 황동 천문대 돔.',
  },
};

export function isFrontierRegionId(region: string): region is FrontierRegionId {
  return FRONTIER_REGION_IDS.includes(region as FrontierRegionId);
}

export function isAnyExpansionRegionId(region: string): region is AnyExpansionRegionId {
  return region === 'sunmeadow-plaza' || isFrontierRegionId(region);
}

export function getFrontierMapAsset(region: AnyExpansionRegionId, season: Season): string {
  if (region === 'sunmeadow-plaza') return `/assets/expansion-v1/maps/sunmeadow-plaza-${season}.png`;
  return `/assets/expansion-v2/maps/${region}-${season}.png`;
}

/**
 * 32x22 tile masks carefully audited against scripts/_grid-*.png (1024x704).
 * '#' = solid obstacle/tree/cliff/building, '~' = water, '.' = walkable.
 */
export const FRONTIER_TERRAIN_MASKS: Record<FrontierRegionId, readonly string[]> = {
  'sunlit-orchard': [
    '###############..###############',
    '###############..###############',
    '###############..###############',
    '###############..###############',
    '###############..#.#########..##',
    '####.########.#..#.#########..##',
    '###..########.#..#.#########..##',
    '##...########.#..#.#########..##',
    '##...####.###......#########..##',
    '##.............##.............##',
    '...............##...............',
    '................................',
    '##..............................',
    '###.###########....~~~~~~~~..###',
    '###.###########...~~~~~~~~~~..##',
    '###.###########...~~~~~~~~~~..##',
    '###.###########...~~~~~~~~~~..##',
    '###.###########....~~~~~~~~...##',
    '###.###########...............##',
    '################################',
    '################################',
    '################################',
  ],
  'lantern-hotsprings': [
    '################################',
    '################################',
    '################################',
    '################################',
    '################################',
    '################################',
    '######......###~~~#......#######',
    '#######....####~~~##....########',
    '#######....###~~~~~#....########',
    '#######....#~~~~~~~~....########',
    '...........#~~~~~~~.............',
    '...........~~~~~~~~.............',
    '#######....~~~~~~..###........##',
    '#######....~~~~~~..~~~#.......##',
    '#######..........#~~~~~.......##',
    '#######..........#~~~~~~~.....##',
    '#######..........#~~~~~~~.....##',
    '#######..........#~~~~~~......##',
    '################################',
    '################################',
    '################################',
    '################################',
  ],
  'starfall-summit': [
    '################################',
    '################################',
    '################################',
    '################################',
    '################################',
    '###..........######...........##',
    '###..........######..........###',
    '###..........######..........###',
    '####..#......######......#..####',
    '####..##................##..####',
    '####..##................##..####',
    '####........................####',
    '####........................####',
    '#####......................#####',
    '#####......................#####',
    '#######...#..........#...#######',
    '############........############',
    '#############......#############',
    '##############....##############',
    '##############....##############',
    '##############....##############',
    '##############....##############',
  ],
};

export function isFrontierWater(region: FrontierRegionId, x: number, y: number): boolean {
  const row = FRONTIER_TERRAIN_MASKS[region]?.[y];
  return row ? row[x] === '~' : false;
}

export function isFrontierBlocked(region: FrontierRegionId, x: number, y: number): boolean {
  if (x < 0 || x >= 32 || y < 0 || y >= 22) return true;
  if (region === 'sunlit-orchard') {
    if (y >= 10 && y <= 11 && (x <= 2 || x >= 29)) return false;
    if (y <= 1 && x >= 15 && x <= 16) return false;
    // Windmill roof & wall silhouette (`x=5..12, y=2..8`) except threshold `(9,8)`
    if (y >= 2 && y <= 8 && x >= 5 && x <= 12 && !(x === 9 && y === 8)) return true;
    // Upper woods & trees except north stone stair corridor (x=15..16)
    if (y === 2 && (x < 15 || x > 16)) return true;
  }
  if (region === 'lantern-hotsprings') {
    if (y >= 10 && y <= 11 && x <= 2) return false;
    // Curved cedar bridge across center pools + east landing step
    if (
      (x === 17 && y === 14)
      || (x === 17 && y === 13)
      || (x === 18 && y === 13)
      || (x === 18 && y === 12)
      || (x === 19 && y === 12)
      || (x === 20 && y === 12)
      || (x === 21 && y === 12)
    ) return false;
    // Block outer rail & barrel edge on lower deck (`y=16..17` rail except inside deck)
    if (y === 17 && (x < 11 || x > 17)) return true;
  }
  if (region === 'starfall-summit') {
    if (y >= 18 && x >= 14 && x <= 17) return false;
  }
  const cell = FRONTIER_TERRAIN_MASKS[region]?.[y]?.[x];
  return !cell || cell === '#' || cell === '~';
}

export const EXPANSION_GATEWAYS: readonly FrontierGateway[] = [
  {
    from: 'sunmeadow-plaza',
    to: 'sunlit-orchard',
    edge: 'right',
    arrival: { x: 1, y: 10, facing: 'right' },
    matches: (x, y, dir) => dir === 'right' && x >= 30 && y >= 9 && y <= 12,
  },
  {
    from: 'sunlit-orchard',
    to: 'sunmeadow-plaza',
    edge: 'left',
    arrival: { x: 29, y: 10, facing: 'left' },
    matches: (x, y, dir) => dir === 'left' && x <= 0 && y >= 9 && y <= 12,
  },
  {
    from: 'sunlit-orchard',
    to: 'lantern-hotsprings',
    edge: 'right',
    arrival: { x: 1, y: 10, facing: 'right' },
    matches: (x, y, dir) => dir === 'right' && x >= 31 && y >= 9 && y <= 12,
  },
  {
    from: 'lantern-hotsprings',
    to: 'sunlit-orchard',
    edge: 'left',
    arrival: { x: 30, y: 10, facing: 'left' },
    matches: (x, y, dir) => dir === 'left' && x <= 0 && y >= 9 && y <= 12,
  },
  {
    from: 'sunlit-orchard',
    to: 'starfall-summit',
    edge: 'up',
    arrival: { x: 15, y: 19, facing: 'up' },
    matches: (x, y, dir) => dir === 'up' && y <= 0 && x >= 14 && x <= 17,
  },
  {
    from: 'starfall-summit',
    to: 'sunlit-orchard',
    edge: 'down',
    arrival: { x: 15, y: 2, facing: 'down' },
    matches: (x, y, dir) => dir === 'down' && y >= 20 && x >= 14 && x <= 17,
  },
];

export function getExpansionGateway(
  region: AnyExpansionRegionId,
  x: number,
  y: number,
  dir: 'left' | 'right' | 'up' | 'down',
): FrontierGateway | null {
  return EXPANSION_GATEWAYS.find((gw) => gw.from === region && gw.matches(x, y, dir)) ?? null;
}

export const FRONTIER_LANDMARKS: readonly FrontierLandmark[] = [
  {
    id: 'orchard-windmill',
    region: 'sunlit-orchard',
    name: '과수원 붉은 풍차',
    label: 'WINDMILL',
    doorX: 9,
    doorY: 9,
    range: 2.1,
    station: 'orchardWindmill',
    dialogue: [
      '커다란 크림색 날개가 달린 돌풍차입니다. 안에서 맑은 바람 소리가 들려옵니다.',
      '햇살 과수원의 황금 사과와 꽃꿀이 이곳에서 마을과 제빵소로 전해집니다.',
    ],
  },
  {
    id: 'orchard-well',
    region: 'sunlit-orchard',
    name: '돌광장 우물',
    label: 'WELL',
    doorX: 15,
    doorY: 11,
    range: 2.1,
    dialogue: [
      '둥근 돌바닥 광장 한가운데 자리한 시원한 우물입니다.',
      '북쪽 돌계단으로는 구름 위 별빛 천문대가, 동쪽 길로는 등불 온천 계곡이 이어집니다.',
    ],
  },
  {
    id: 'hotspring-shrine',
    region: 'lantern-hotsprings',
    name: '수정 온천 수원',
    label: 'SPRING',
    doorX: 10,
    doorY: 10,
    range: 2.4,
    station: 'hotspringShrine',
    dialogue: [
      '푸른 광맥 수정 사이로 따뜻한 온천수가 폭포처럼 쏟아져 내립니다.',
      '온천 수증기가 붉은 다리와 등불 계곡 위로 포근히 피어오릅니다.',
    ],
  },
  {
    id: 'summit-observatory-door',
    region: 'starfall-summit',
    name: '별빛 천문대 입구',
    label: 'DOME ENTRY',
    doorX: 15,
    doorY: 9,
    range: 2.1,
    entersInterior: 'observatory-dome',
    dialogue: [
      '구릿빛 돔이 햇살과 별빛을 함께 머금은 천문대 입구입니다.',
    ],
  },
  {
    id: 'summit-sundial',
    region: 'starfall-summit',
    name: '해와 달의 석조 해시계',
    label: 'SUNDIAL',
    doorX: 15,
    doorY: 12,
    range: 2.4,
    dialogue: [
      '모스벨 마을의 사계절 종과 같은 시기에 새겨진 고대 해와 달의 문양입니다.',
      '양쪽 절벽의 푸른 수정 오벨리스크가 정상을 조용히 수호하고 있습니다.',
    ],
  },
];

export function getFrontierGlowSpots(region: FrontierRegionId, tileSize: number): WorldGlowSpot[] {
  if (region === 'sunlit-orchard') {
    return [
      { id: 'orch-win-1', x: 7 * tileSize, y: 6.7 * tileSize, tone: 'warm' },
      { id: 'orch-door', x: 9.2 * tileSize, y: 7.4 * tileSize, tone: 'warm' },
      { id: 'orch-win-2', x: 11.7 * tileSize, y: 6.7 * tileSize, tone: 'warm' },
      { id: 'orch-pond', x: 23 * tileSize, y: 16 * tileSize, tone: 'crystal' },
    ];
  }
  if (region === 'lantern-hotsprings') {
    return [
      { id: 'hs-pav-l1', x: 7.8 * tileSize, y: 4.8 * tileSize, tone: 'warm' },
      { id: 'hs-pav-l2', x: 10.6 * tileSize, y: 4.8 * tileSize, tone: 'warm' },
      { id: 'hs-pav-r1', x: 20.6 * tileSize, y: 4.8 * tileSize, tone: 'warm' },
      { id: 'hs-pav-r2', x: 23.4 * tileSize, y: 4.8 * tileSize, tone: 'warm' },
      { id: 'hs-lamp-1', x: 7.5 * tileSize, y: 9.6 * tileSize, tone: 'warm' },
      { id: 'hs-lamp-2', x: 7.5 * tileSize, y: 12.6 * tileSize, tone: 'warm' },
      { id: 'hs-lamp-3', x: 12.4 * tileSize, y: 16.5 * tileSize, tone: 'warm' },
      { id: 'hs-lamp-4', x: 17.5 * tileSize, y: 16.5 * tileSize, tone: 'warm' },
      { id: 'hs-crystal', x: 15.8 * tileSize, y: 3.8 * tileSize, tone: 'crystal' },
    ];
  }
  return [
    { id: 'st-dome-win', x: 15.8 * tileSize, y: 5.1 * tileSize, tone: 'warm' },
    { id: 'st-lamp-l', x: 14.1 * tileSize, y: 8.3 * tileSize, tone: 'warm' },
    { id: 'st-lamp-r', x: 17.7 * tileSize, y: 8.3 * tileSize, tone: 'warm' },
    { id: 'st-cry-l', x: 7.1 * tileSize, y: 9.7 * tileSize, tone: 'crystal' },
    { id: 'st-cry-r', x: 24.8 * tileSize, y: 9.7 * tileSize, tone: 'crystal' },
  ];
}

const NPC_V2_ROOT = '/assets/expansion-v2/npcs';

export const FRONTIER_NPCS: readonly FrontierNpcProfile[] = [
  {
    id: 'ellie',
    entityId: 'npc-ellie',
    name: '엘리',
    role: '과수원 풍차지기',
    label: 'ORCHARD',
    region: 'sunlit-orchard',
    spriteBase: `${NPC_V2_ROOT}/ellie`,
    portrait: `${NPC_V2_ROOT}/ellie/portrait.png`,
    patrol: {
      dawn: { start: { x: 8, y: 9 }, end: { x: 11, y: 9 }, idleFacing: 'down', tickOffset: 1 },
      day: { start: { x: 10, y: 10 }, end: { x: 13, y: 10 }, idleFacing: 'down', tickOffset: 1 },
      sunset: { start: { x: 12, y: 9 }, end: { x: 12, y: 12 }, idleFacing: 'left', tickOffset: 1 },
      night: { start: { x: 8, y: 9 }, end: { x: 10, y: 9 }, idleFacing: 'down', tickOffset: 1 },
    },
    greeting: (_phase, _season, job, chronicle) => {
      if (chronicle.progress.windmillRestored) {
        return [
          '방금 들으셨죠? 풍차가 다시 돌면서 과수원 전체에 기분 좋은 산들바람이 살아났어요!',
          '이제 동쪽 길로 등불 온천 계곡을 방문하거나, 북쪽 돌계단으로 천문대 정상에 올라가 보세요.',
        ];
      }
      if (chronicle.progress.bakeryBreadReceived && chronicle.progress.blacksmithPinForged) {
        return [
          '어머, 미나 씨의 따뜻한 브리오슈와 고든 씨의 황동 바람핀을 모두 가져오셨군요!',
          '바로 왼쪽 붉은 풍차 문 앞에서 [E]를 눌러 바람핀을 끼우면 풍차가 다시 힘차게 돌 거예요!',
        ];
      }
      return [
        '햇살 과수원에 잘 오셨어요! 저는 이곳의 사과·귤과 오래된 풍차를 돌보는 엘리예요.',
        job === 'farmer' || job === 'rancher'
          ? `${getChronicleJobBonusLine(job)} 해바라기 제빵소와 대장간을 들러 오시면 멈춘 풍차도 고칠 수 있답니다.`
          : '해바라기 광장의 길드관, 제빵소, 대장간에 들러 준비물을 받으면 이 풍차를 다시 돌릴 수 있어요.',
      ];
    },
  },
  {
    id: 'sora',
    entityId: 'npc-sora',
    name: '소라',
    role: '온천지기',
    label: 'HOT SPRINGS',
    region: 'lantern-hotsprings',
    spriteBase: `${NPC_V2_ROOT}/sora`,
    portrait: `${NPC_V2_ROOT}/sora/portrait.png`,
    patrol: {
      dawn: { start: { x: 8, y: 11 }, end: { x: 8, y: 14 }, idleFacing: 'right', tickOffset: 4 },
      day: { start: { x: 9, y: 14 }, end: { x: 15, y: 14 }, idleFacing: 'down', tickOffset: 4 },
      sunset: { start: { x: 12, y: 15 }, end: { x: 16, y: 15 }, idleFacing: 'up', tickOffset: 4 },
      night: { start: { x: 8, y: 12 }, end: { x: 10, y: 14 }, idleFacing: 'right', tickOffset: 4 },
    },
    greeting: (_phase, _season, job, chronicle) => {
      if (chronicle.progress.hotspringCleared) {
        return [
          '하얀 김이 계곡 위로 피어오르는 모습, 정말 평화롭지 않나요? 이제 언제든 편히 쉬어 가세요.',
          '온천의 따뜻한 맥박이 북쪽 별빛 천문대 돔의 수정 제단까지 전해졌을 거예요!',
        ];
      }
      if (chronicle.progress.windmillRestored) {
        return [
          '과수원에서 맑은 바람이 불어온 덕분에 온천 수맥도 반응하고 있어요!',
          '데크 앞 바위 수로(수정 온천 수원)를 살펴 수정을 정리해 주시면 온천이 완전히 살아날 거예요.',
        ];
      }
      return [
        '등불 온천 계곡에 오신 걸 환영해요. 저는 따뜻한 물을 가꾸는 온천지기 소라입니다.',
        `${getChronicleJobBonusLine(job)} 먼저 서쪽 과수원의 풍차가 다시 돌아야 이곳 지하 수로도 깨어날 거예요.`,
      ];
    },
  },
  {
    id: 'kael',
    entityId: 'npc-kael',
    name: '카엘',
    role: '별빛 천문학자',
    label: 'ASTRONOMER',
    region: 'starfall-summit',
    spriteBase: `${NPC_V2_ROOT}/kael`,
    portrait: `${NPC_V2_ROOT}/kael/portrait.png`,
    patrol: {
      dawn: { start: { x: 14, y: 10 }, end: { x: 17, y: 10 }, idleFacing: 'down', tickOffset: 6 },
      day: { start: { x: 13, y: 10 }, end: { x: 18, y: 10 }, idleFacing: 'down', tickOffset: 6 },
      sunset: { start: { x: 12, y: 13 }, end: { x: 18, y: 13 }, idleFacing: 'up', tickOffset: 6 },
      night: { start: { x: 14, y: 10 }, end: { x: 17, y: 10 }, idleFacing: 'up', tickOffset: 6 },
    },
    greeting: (_phase, season, job, chronicle) => {
      if (chronicle.completed) {
        return [
          '당신이 맞춘 성좌 덕분에 밤하늘과 모스벨의 종소리가 하나의 선율로 이어졌습니다.',
          `${season.toUpperCase()}의 하늘도 정말 아름답군요. 언제든 천문대 돔 망원경으로 별자리를 구경하세요!`,
        ];
      }
      if (chronicle.progress.hotspringCleared) {
        return [
          '과수원의 바람과 등불 온천의 수맥이 정상 오벨리스크까지 울리고 있습니다!',
          '이제 바로 위 황동 돔 문 안으로 들어가, 중앙 망원경을 정렬하면 연대기의 마지막 장이 열립니다.',
        ];
      }
      return [
        '구름 위 별빛 천문대 정상에 올라오셨군요! 이곳에서는 모스벨 마을의 별빛이 한눈에 보입니다.',
        `${getChronicleJobBonusLine(job)} 과수원 풍차와 온천 계곡을 되살리면 천문대 돔이 진정한 힘을 되찾을 거예요.`,
      ];
    },
  },
];

export function getFrontierNpcsForRegion(region: FrontierRegionId): FrontierNpcProfile[] {
  return FRONTIER_NPCS.filter((npc) => npc.region === region);
}
