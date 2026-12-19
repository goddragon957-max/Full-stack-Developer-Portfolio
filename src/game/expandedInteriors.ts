import type { InteriorDayPhase } from './interiorWorld';

export type ExpandedInteriorId = 'guild-hall' | 'bakery' | 'blacksmith' | 'observatory-dome';

export type ExpandedInteriorInteractionId =
  | 'exitDoor'
  | 'guildBoard'
  | 'guildChronicle'
  | 'guildTrophies'
  | 'bakeryOven'
  | 'bakeryCounter'
  | 'bakeryPantry'
  | 'blacksmithForge'
  | 'blacksmithAnvil'
  | 'blacksmithBench'
  | 'observatoryTelescope'
  | 'observatoryConduit'
  | 'observatoryBookshelf';

export type ExpandedInteriorInteraction = {
  id: ExpandedInteriorInteractionId;
  kind: 'exit' | 'job-board' | 'chronicle' | 'bakery' | 'blacksmith' | 'telescope' | 'inspect';
  name: string;
  label: string;
  prompt: string;
  dialogue: string[];
  x: number;
  y: number;
  w: number;
  h: number;
  range: number;
  solid: boolean;
};

export type ExpandedInteriorActor = {
  id: 'indoorTheo' | 'indoorMina' | 'indoorGordon' | 'indoorKael';
  npcKey: 'theo' | 'mina' | 'gordon' | 'kael';
  name: string;
  label: string;
  prompt: string;
  dialogue: string[];
  sprite: string;
  portrait: string;
  x: number;
  y: number;
  w: number;
  h: number;
  range: number;
};

export type ExpandedInteriorInfo = {
  id: ExpandedInteriorId;
  label: string;
  shortLabel: string;
  mapAsset: string;
  returnRegion: 'sunmeadow-plaza' | 'starfall-summit';
  returnPosition: { x: number; y: number; facing: 'down' };
  entry: { x: number; y: number; facing: 'up' };
  blockedRects: Array<{ x: number; y: number; w: number; h: number }>;
  interactions: ExpandedInteriorInteraction[];
  actor: ExpandedInteriorActor;
};

export const EXPANDED_INTERIOR_IDS: ExpandedInteriorId[] = [
  'guild-hall',
  'bakery',
  'blacksmith',
  'observatory-dome',
];

const COMMON_WALL_RECTS = [
  { x: 0, y: 0, w: 24, h: 3 },
  { x: 0, y: 3, w: 2, h: 13 },
  { x: 22, y: 3, w: 2, h: 13 },
  { x: 0, y: 14, w: 10, h: 2 },
  { x: 14, y: 14, w: 10, h: 2 },
];

export const EXPANDED_INTERIOR_INFO: Record<ExpandedInteriorId, ExpandedInteriorInfo> = {
  'guild-hall': {
    id: 'guild-hall',
    label: '모험가 길드관 내부',
    shortLabel: 'GUILD HALL',
    mapAsset: '/assets/expansion-v2/interiors/guild-hall-interior.png',
    returnRegion: 'sunmeadow-plaza',
    returnPosition: { x: 9, y: 9, facing: 'down' },
    entry: { x: 11, y: 13, facing: 'up' },
    blockedRects: [
      ...COMMON_WALL_RECTS,
      { x: 2, y: 3, w: 20, h: 2 },
      { x: 8, y: 6, w: 8, h: 2 },
      { x: 1, y: 9, w: 3, h: 5 },
      { x: 17, y: 9, w: 5, h: 5 },
    ],
    interactions: [
      {
        id: 'exitDoor',
        kind: 'exit',
        name: '광장으로 나가는 문',
        label: '나가기',
        prompt: '해바라기 광장으로 나가는 문입니다.',
        dialogue: ['따뜻한 햇살이 가득한 해바라기 광장으로 돌아갑니다.'],
        x: 10,
        y: 14,
        w: 4,
        h: 2,
        range: 2.2,
        solid: false,
      },
      {
        id: 'guildBoard',
        kind: 'job-board',
        name: '길드 직업 게시판',
        label: '직업 선택',
        prompt: 'E를 눌러 직업 길드 현황과 전직 게시판을 엽니다.',
        dialogue: ['다섯 직업의 계약서와 공고가 깔끔히 꽂혀 있습니다.'],
        x: 6,
        y: 3,
        w: 5,
        h: 2,
        range: 3.6,
        solid: true,
      },
      {
        id: 'guildChronicle',
        kind: 'chronicle',
        name: '황금 바람 연대기 서판',
        label: '연대기 기록',
        prompt: '테오가 펼쳐 둔 오래된 지도와 연대기 기록을 읽습니다.',
        dialogue: [
          '지도에는 해바라기 광장 동쪽 나무 다리 너머 과수원 풍차, 등불 온천, 그리고 구름 위 별빛 천문대가 그려져 있습니다.',
          '세 곳의 메아리가 다시 모이면 모스벨 마을의 사계절 종과 천문대가 공명한다고 적혀 있습니다.',
        ],
        x: 8,
        y: 6,
        w: 8,
        h: 2,
        range: 2.3,
        solid: true,
      },
      {
        id: 'guildTrophies',
        kind: 'inspect',
        name: '영예의 훈장 진열대',
        label: '훈장 살펴보기',
        prompt: '역대 모스벨 모험가들의 트로피와 검이 전시되어 있습니다.',
        dialogue: ['오래전 천문대 별빛 조사단이 남긴 황동 방패도 은은하게 빛나고 있습니다.'],
        x: 17,
        y: 3,
        w: 4,
        h: 3,
        range: 2.6,
        solid: true,
      },
    ],
    actor: {
      id: 'indoorTheo',
      npcKey: 'theo',
      name: '길드장 테오',
      label: '테오',
      prompt: '테오가 길드 접수대 옆에서 모험가들을 맞이합니다.',
      dialogue: [
        '길드관 안에 직접 오셨군요! 왼쪽 벽 직업 게시판에서는 언제든 다섯 직업을 바꿀 수 있습니다.',
        '책상 위 연대기 기록을 확인하고, 제빵소와 대장간을 거쳐 동쪽 과수원으로 모험을 떠나 보세요.',
      ],
      sprite: '/assets/expansion-v1/npcs/theo/idle.png',
      portrait: '/assets/expansion-v1/npcs/theo/portrait.png',
      x: 7,
      y: 7,
      w: 1,
      h: 1,
      range: 2.2,
    },
  },
  bakery: {
    id: 'bakery',
    label: '해바라기 제빵소 내부',
    shortLabel: 'BAKERY',
    mapAsset: '/assets/expansion-v2/interiors/bakery-interior.png',
    returnRegion: 'sunmeadow-plaza',
    returnPosition: { x: 21, y: 9, facing: 'down' },
    entry: { x: 11, y: 13, facing: 'up' },
    blockedRects: [
      ...COMMON_WALL_RECTS,
      { x: 2, y: 3, w: 20, h: 2 },
      { x: 2, y: 3, w: 5, h: 3 },
      { x: 2, y: 7, w: 4, h: 2 },
      { x: 8, y: 5, w: 8, h: 3 },
      { x: 18, y: 9, w: 4, h: 4 },
      { x: 1, y: 11, w: 3, h: 3 },
    ],
    interactions: [
      {
        id: 'exitDoor',
        kind: 'exit',
        name: '광장으로 나가는 문',
        label: '나가기',
        prompt: '해바라기 광장으로 돌아갑니다.',
        dialogue: ['고소한 빵 냄새를 뒤로하고 광장으로 나갑니다.'],
        x: 10,
        y: 14,
        w: 4,
        h: 2,
        range: 2.2,
        solid: false,
      },
      {
        id: 'bakeryOven',
        kind: 'bakery',
        name: '해바라기 벽돌 화덕',
        label: '갓 구운 빵',
        prompt: '따뜻한 벽돌 화덕에서 갓 구워진 해바라기 브리오슈를 살펴봅니다.',
        dialogue: ['황금빛 크러스트 사이로 달콤한 버터와 허브 향이 퍼집니다.'],
        x: 3,
        y: 3,
        w: 4,
        h: 3,
        range: 2.8,
        solid: true,
      },
      {
        id: 'bakeryCounter',
        kind: 'bakery',
        name: '페이스트리 진열대',
        label: '빵 살펴보기',
        prompt: '크루아상, 베리 타르트, 호밀빵이 가지런히 진열되어 있습니다.',
        dialogue: ['모스벨 농장의 딸기와 신선한 우유로 만든 오늘의 특별 메뉴들입니다.'],
        x: 8,
        y: 5,
        w: 8,
        h: 3,
        range: 2.3,
        solid: true,
      },
      {
        id: 'bakeryPantry',
        kind: 'inspect',
        name: '밀가루와 꿀 저장 선반',
        label: '재료 선반',
        prompt: '햇살 과수원에서 온 야생 꽃꿀 병이 선반 가득 놓여 있습니다.',
        dialogue: ['엘리 씨가 직접 보내온 황금 사과와 꽃꿀 덕분에 제빵소가 늘 달콤합니다.'],
        x: 17,
        y: 3,
        w: 5,
        h: 3,
        range: 2.6,
        solid: true,
      },
    ],
    actor: {
      id: 'indoorMina',
      npcKey: 'mina',
      name: '제빵사 미나',
      label: '미나',
      prompt: '미나가 오븐 앞 식힘 선반을 정리하고 있습니다.',
      dialogue: [
        '화덕 열기까지 함께 느껴 보러 안으로 들어오셨군요! 마침 따끈한 해바라기 브리오슈가 다 구워졌어요.',
        '과수원 풍차지기 엘리 씨가 이 빵을 정말 좋아해요. 동쪽 다리 너머 갈 때 꼭 하나 챙겨 가세요!',
      ],
      sprite: '/assets/expansion-v1/npcs/mina/idle.png',
      portrait: '/assets/expansion-v1/npcs/mina/portrait.png',
      x: 16,
      y: 7,
      w: 1,
      h: 1,
      range: 2.3,
    },
  },
  blacksmith: {
    id: 'blacksmith',
    label: '광장 대장간 내부',
    shortLabel: 'BLACKSMITH',
    mapAsset: '/assets/expansion-v2/interiors/blacksmith-interior.png',
    returnRegion: 'sunmeadow-plaza',
    returnPosition: { x: 22, y: 18, facing: 'down' },
    entry: { x: 11, y: 13, facing: 'up' },
    blockedRects: [
      ...COMMON_WALL_RECTS,
      { x: 2, y: 3, w: 20, h: 2 },
      { x: 2, y: 3, w: 6, h: 4 },
      { x: 10, y: 5, w: 5, h: 3 },
      { x: 16, y: 4, w: 6, h: 4 },
      { x: 19, y: 8, w: 3, h: 6 },
      { x: 1, y: 11, w: 4, h: 3 },
    ],
    interactions: [
      {
        id: 'exitDoor',
        kind: 'exit',
        name: '광장으로 나가는 문',
        label: '나가기',
        prompt: '해바라기 광장으로 돌아갑니다.',
        dialogue: ['대장간 화로의 열기를 뒤로하고 광장으로 나옵니다.'],
        x: 10,
        y: 14,
        w: 4,
        h: 2,
        range: 2.2,
        solid: false,
      },
      {
        id: 'blacksmithForge',
        kind: 'inspect',
        name: '타오르는 돌 용광로',
        label: '용광로',
        prompt: '검붉은 석탄과 풀무 바람으로 쇠를 달구는 용광로입니다.',
        dialogue: ['고든의 땀이 배어든 화로 앞은 한겨울에도 포근할 만큼 따뜻합니다.'],
        x: 3,
        y: 3,
        w: 5,
        h: 4,
        range: 2.8,
        solid: true,
      },
      {
        id: 'blacksmithAnvil',
        kind: 'blacksmith',
        name: '황동 제련 모루',
        label: '모루·제련',
        prompt: '무쇠 모루 위에서 황동 바람핀을 벼리거나 광석을 정제합니다.',
        dialogue: ['묵직한 망치 소리가 울릴 때마다 반짝이는 불꽃이 흩어집니다.'],
        x: 10,
        y: 5,
        w: 5,
        h: 3,
        range: 2.5,
        solid: true,
      },
      {
        id: 'blacksmithBench',
        kind: 'blacksmith',
        name: '광물·수정 감정 작업대',
        label: '광물 감정',
        prompt: '가방 속 구리·철광석이나 별빛 수정을 고든과 함께 감정·정제합니다.',
        dialogue: ['구리와 철광석, 푸른 수정 조각들이 작업대 위에 빛나고 있습니다.'],
        x: 16,
        y: 4,
        w: 6,
        h: 4,
        range: 2.4,
        solid: true,
      },
    ],
    actor: {
      id: 'indoorGordon',
      npcKey: 'gordon',
      name: '대장장이 고든',
      label: '고든',
      prompt: '고든이 모루 곁에서 망치를 손보고 있습니다.',
      dialogue: [
        '대장간 안쪽까지 들어왔으니 제대로 된 물건 하나 만들어 가야지!',
        '광산 언덕이나 동굴에서 캐 온 구리·철광석이 있다면 작업대에서 값을 쳐 주고 다듬어 주겠네.',
      ],
      sprite: '/assets/expansion-v1/npcs/gordon/idle.png',
      portrait: '/assets/expansion-v1/npcs/gordon/portrait.png',
      x: 9,
      y: 7,
      w: 1,
      h: 1,
      range: 2.4,
    },
  },
  'observatory-dome': {
    id: 'observatory-dome',
    label: '별빛 천문대 돔 내부',
    shortLabel: 'OBSERVATORY',
    mapAsset: '/assets/expansion-v2/interiors/observatory-dome-interior.png',
    returnRegion: 'starfall-summit',
    returnPosition: { x: 15, y: 9, facing: 'down' },
    entry: { x: 11, y: 13, facing: 'up' },
    blockedRects: [
      ...COMMON_WALL_RECTS,
      { x: 2, y: 3, w: 20, h: 2 },
      { x: 2, y: 3, w: 6, h: 3 },
      { x: 9, y: 4, w: 6, h: 4 },
      { x: 16, y: 4, w: 4, h: 3 },
      { x: 1, y: 6, w: 2, h: 7 },
      { x: 19, y: 7, w: 4, h: 5 },
    ],
    interactions: [
      {
        id: 'exitDoor',
        kind: 'exit',
        name: '천문대 정상으로 나가는 문',
        label: '정상 나가기',
        prompt: '별빛 천문대 정상 광장으로 나갑니다.',
        dialogue: ['구름 위의 맑은 바람이 부는 정상 해시계 광장으로 나갑니다.'],
        x: 10,
        y: 14,
        w: 4,
        h: 2,
        range: 2.2,
        solid: false,
      },
      {
        id: 'observatoryTelescope',
        kind: 'telescope',
        name: '황동 천체 망원경',
        label: '성좌 관측',
        prompt: '대리석 단상 위 거대한 황동 망원경으로 하늘의 성좌를 맞춥니다.',
        dialogue: ['렌즈 너머로 계절을 수놓는 은하수와 오래된 별시계의 궤적이 선명히 비칩니다.'],
        x: 9,
        y: 4,
        w: 6,
        h: 4,
        range: 2.4,
        solid: true,
      },
      {
        id: 'observatoryConduit',
        kind: 'inspect',
        name: '별빛 수정 공명 제단',
        label: '수정 제단',
        prompt: '온천 계곡과 이어진 푸른 수정 구슬이 잔잔히 맥동합니다.',
        dialogue: ['등불 온천의 따뜻한 수맥과 공명하며 돔 전체에 차분한 별빛을 비춥니다.'],
        x: 16,
        y: 4,
        w: 4,
        h: 3,
        range: 2.5,
        solid: true,
      },
      {
        id: 'observatoryBookshelf',
        kind: 'inspect',
        name: '천문 서고와 혼천의',
        label: '성도 서고',
        prompt: '사계절 별자리와 모스벨 종의 공명을 기록한 고서들입니다.',
        dialogue: ['수백 년 전에도 모스벨의 종소리가 울릴 때 이 돔의 기어가 함께 돌아갔다고 적혀 있습니다.'],
        x: 2,
        y: 3,
        w: 6,
        h: 3,
        range: 2.6,
        solid: true,
      },
    ],
    actor: {
      id: 'indoorKael',
      npcKey: 'kael',
      name: '천문학자 카엘',
      label: '카엘',
      prompt: '카엘이 황동 망원경 단상 옆에서 성도를 확인합니다.',
      dialogue: [
        '천문대 돔 안까지 무사히 올라오셨군요! 중앙 대리석 단상의 황동 망원경을 살펴보세요.',
        '과수원 풍차와 온천 계곡의 메아리가 모였으니 이제 성좌만 정렬하면 됩니다.',
      ],
      sprite: '/assets/expansion-v2/npcs/kael/idle.png',
      portrait: '/assets/expansion-v2/npcs/kael/portrait.png',
      x: 15,
      y: 8,
      w: 1,
      h: 1,
      range: 2.4,
    },
  },
};

export function isExpandedInteriorId(id: string | null | undefined): id is ExpandedInteriorId {
  return EXPANDED_INTERIOR_IDS.includes(id as ExpandedInteriorId);
}

export function isExpandedInteriorBlocked(id: ExpandedInteriorId, x: number, y: number): boolean {
  if (x < 0 || x >= 24 || y < 0 || y >= 16) return true;
  return EXPANDED_INTERIOR_INFO[id].blockedRects.some(
    (r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h,
  );
}

export function getExpandedInteriorIdForLandmark(landmarkId: string): ExpandedInteriorId | null {
  if (landmarkId === 'sunmeadow-guild-hall') return 'guild-hall';
  if (landmarkId === 'sunmeadow-bakery') return 'bakery';
  if (landmarkId === 'sunmeadow-blacksmith') return 'blacksmith';
  if (landmarkId === 'summit-observatory-door') return 'observatory-dome';
  return null;
}

export function getExpandedInteriorPhaseNote(phase: InteriorDayPhase): string {
  if (phase === 'night') return '밤등불이 실내를 은은하게 밝히고 있습니다.';
  if (phase === 'sunset') return '노을빛이 창문 너머로 길게 스며듭니다.';
  if (phase === 'dawn') return '이른 아침의 상쾌한 공기가 감돕니다.';
  return '따스한 햇살이 실내 바닥까지 비춥니다.';
}
