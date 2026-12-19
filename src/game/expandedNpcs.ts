import type { JobId } from './jobSystem';
import type { NpcPatrolRoute } from './npcMotion';
import type { Season } from './seasonSystem';
import type { VillagePhase } from './villageLayout';

export type ExpandedNpcId =
  | 'theo'
  | 'mina'
  | 'gordon'
  | 'arin'
  | 'pippin'
  | 'marina'
  | 'bram'
  | 'noa';

export type ExpandedNpcRegion =
  | 'farm-village'
  | 'sunmeadow-plaza'
  | 'whisper-forest'
  | 'river-coast'
  | 'mine-foothill';

export interface ExpandedNpcProfile {
  id: ExpandedNpcId;
  entityId: string;
  name: string;
  role: string;
  label: string;
  region: ExpandedNpcRegion;
  opensJobGuild?: boolean;
  spriteBase: string;
  portrait: string;
  patrol: Record<VillagePhase, NpcPatrolRoute>;
  greeting: (phase: VillagePhase, season: Season, job: JobId) => string[];
}

const NPC_ASSET_ROOT = '/assets/expansion-v1/npcs';

const SEASON_KO: Record<Season, string> = {
  spring: '봄',
  summer: '여름',
  autumn: '가을',
  winter: '겨울',
};

export const EXPANDED_NPCS: readonly ExpandedNpcProfile[] = [
  {
    id: 'theo',
    entityId: 'npc-theo',
    name: '테오',
    role: '모험가 길드장',
    label: 'GUILD MASTER',
    region: 'sunmeadow-plaza',
    opensJobGuild: true,
    spriteBase: `${NPC_ASSET_ROOT}/theo`,
    portrait: `${NPC_ASSET_ROOT}/theo/portrait.png`,
    patrol: {
      dawn: { start: { x: 8, y: 10 }, end: { x: 9, y: 10 }, idleFacing: 'down', tickOffset: 2 },
      day: { start: { x: 8, y: 11 }, end: { x: 10, y: 11 }, idleFacing: 'down', tickOffset: 2 },
      sunset: { start: { x: 9, y: 11 }, end: { x: 10, y: 11 }, idleFacing: 'down', tickOffset: 2 },
      night: { start: { x: 8, y: 10 }, end: { x: 9, y: 10 }, idleFacing: 'down', tickOffset: 2 },
    },
    greeting: (phase, _season, job) => [
      phase === 'night'
        ? '별빛이 내린 해바라기 광장에 잘 오셨습니다. 길드 등불은 밤에도 꺼지지 않지요.'
        : '해바라기 광장 모험가 길드에 오신 걸 환영합니다! 여기서 언제든 직업을 선택하고 성장시킬 수 있어요.',
      job === 'explorer'
        ? '탐험가 배지를 달고 계시군요! 월드맵 어디든 바로 이동할 수 있으니 구석구석 누벼 보세요.'
        : '농부·낚시꾼·광부·목장지기·탐험가 중 원하는 길을 골라 보세요. 직업을 바꿔도 쌓은 숙련도는 그대로 남습니다.',
    ],
  },
  {
    id: 'mina',
    entityId: 'npc-mina',
    name: '미나',
    role: '해바라기 제빵사',
    label: 'BAKERY',
    region: 'sunmeadow-plaza',
    spriteBase: `${NPC_ASSET_ROOT}/mina`,
    portrait: `${NPC_ASSET_ROOT}/mina/portrait.png`,
    patrol: {
      dawn: { start: { x: 20, y: 10 }, end: { x: 21, y: 10 }, idleFacing: 'down', tickOffset: 5 },
      day: { start: { x: 20, y: 11 }, end: { x: 22, y: 11 }, idleFacing: 'down', tickOffset: 5 },
      sunset: { start: { x: 21, y: 11 }, end: { x: 22, y: 11 }, idleFacing: 'left', tickOffset: 5 },
      night: { start: { x: 20, y: 10 }, end: { x: 21, y: 10 }, idleFacing: 'down', tickOffset: 5 },
    },
    greeting: (phase, season, job) => [
      phase === 'dawn'
        ? '오븐 예열이 막 끝났어요! 새벽 빵 굽는 냄새가 광장까지 퍼지죠?'
        : `어서 오세요! ${SEASON_KO[season]} 햇살에 어울리는 따뜻한 호밀빵과 과일 타르트를 굽고 있어요.`,
      job === 'farmer'
        ? '농부님이 키우신 신선한 딸기와 감자라면 최고의 파이 재료가 될 거예요!'
        : job === 'rancher'
          ? '목장지기님 덕분에 신선한 우유와 달걀이 늘 넉넉해서 빵 반죽이 폭신폭신해요.'
          : '서쪽 길로 돌아가면 모스벨 농장 마을이 바로 이어져요. 들를 때마다 반갑습니다!',
    ],
  },
  {
    id: 'gordon',
    entityId: 'npc-gordon',
    name: '고든',
    role: '광장 대장장이',
    label: 'BLACKSMITH',
    region: 'sunmeadow-plaza',
    spriteBase: `${NPC_ASSET_ROOT}/gordon`,
    portrait: `${NPC_ASSET_ROOT}/gordon/portrait.png`,
    patrol: {
      dawn: { start: { x: 16, y: 16 }, end: { x: 17, y: 17 }, idleFacing: 'down', tickOffset: 1 },
      day: { start: { x: 16, y: 16 }, end: { x: 18, y: 17 }, idleFacing: 'right', tickOffset: 1 },
      sunset: { start: { x: 17, y: 17 }, end: { x: 18, y: 17 }, idleFacing: 'right', tickOffset: 1 },
      night: { start: { x: 16, y: 17 }, end: { x: 17, y: 17 }, idleFacing: 'down', tickOffset: 1 },
    },
    greeting: (phase, _season, job) => [
      phase === 'night'
        ? '화로 불씨가 밤공기를 덥혀 주지. 모루 두드리는 소리도 밤엔 좀 더 차분하거든.'
        : '허허, 반갑네! 튼튼한 도구 하나가 농사든 채굴이든 하루 피로를 반으로 줄여 주지.',
      job === 'miner'
        ? '광부답게 손에 쥔 곡괭이 균형이 좋군! 광산 언덕과 깊은 동굴에 희귀 수정이 숨어 있다네.'
        : '북쪽 광산 언덕에서 구리나 철광석을 캐 오면 농장 수레나 도구 제작에 아주 요긴할 걸세.',
    ],
  },
  {
    id: 'arin',
    entityId: 'npc-arin',
    name: '아린',
    role: '마을 원예가',
    label: 'FLORIST',
    region: 'farm-village',
    spriteBase: `${NPC_ASSET_ROOT}/arin`,
    portrait: `${NPC_ASSET_ROOT}/arin/portrait.png`,
    patrol: {
      dawn: { start: { x: 27, y: 8 }, end: { x: 28, y: 8 }, idleFacing: 'down', tickOffset: 3 },
      day: { start: { x: 27, y: 9 }, end: { x: 29, y: 9 }, idleFacing: 'left', tickOffset: 3 },
      sunset: { start: { x: 26, y: 10 }, end: { x: 28, y: 10 }, idleFacing: 'down', tickOffset: 3 },
      night: { start: { x: 25, y: 8 }, end: { x: 26, y: 8 }, idleFacing: 'down', tickOffset: 3 },
    },
    greeting: (_phase, season, job) => [
      `${SEASON_KO[season]} 바람이 기분 좋네요! 이 동쪽 길 끝으로 조금만 더 걸어가면 새로 열린 해바라기 광장이 나와요.`,
      job === 'farmer'
        ? '같은 흙을 만지는 농부시라니 반가워요! 계절에 맞는 작물을 심으면 품질이 훨씬 잘 올라가요.'
        : '해바라기 광장 길드에서 직업을 고를 수도 있대요. 마을이 점점 더 활기차져서 좋아요!',
    ],
  },
  {
    id: 'pippin',
    entityId: 'npc-pippin',
    name: '피핀',
    role: '여행 음유시인',
    label: 'BARD',
    region: 'farm-village',
    spriteBase: `${NPC_ASSET_ROOT}/pippin`,
    portrait: `${NPC_ASSET_ROOT}/pippin/portrait.png`,
    patrol: {
      dawn: { start: { x: 10, y: 11 }, end: { x: 11, y: 11 }, idleFacing: 'down', tickOffset: 7 },
      day: { start: { x: 17, y: 11 }, end: { x: 18, y: 11 }, idleFacing: 'down', tickOffset: 7 },
      sunset: { start: { x: 16, y: 12 }, end: { x: 17, y: 12 }, idleFacing: 'down', tickOffset: 7 },
      night: { start: { x: 13, y: 11 }, end: { x: 14, y: 11 }, idleFacing: 'down', tickOffset: 7 },
    },
    greeting: (phase, _season, job) => [
      phase === 'night'
        ? '반딧불이가 연못 위를 맴도는 밤엔 류트 음색도 더 따뜻해져요. 잠시 쉬어 가실래요?'
        : '서쪽 다리 너머엔 속삭임 숲, 북쪽 길엔 광산 언덕, 동쪽엔 해바라기 광장! 노래할 거리가 끝없어요.',
      job === 'explorer'
        ? '오, 바람의 길잡이 탐험가시군요! 다음엔 강변 해안에서 배를 타고 바다 항로까지 다녀와 보세요.'
        : '좌상단 빠른 버튼으로 낮과 밤, 사계절 풍경을 언제든 바꿔 보며 마을을 산책할 수도 있답니다!',
    ],
  },
  {
    id: 'marina',
    entityId: 'npc-marina',
    name: '마리나',
    role: '해안 등대지기',
    label: 'COAST KEEPER',
    region: 'river-coast',
    spriteBase: `${NPC_ASSET_ROOT}/marina`,
    portrait: `${NPC_ASSET_ROOT}/marina/portrait.png`,
    patrol: {
      dawn: { start: { x: 11, y: 10 }, end: { x: 12, y: 10 }, idleFacing: 'left', tickOffset: 4 },
      day: { start: { x: 11, y: 11 }, end: { x: 12, y: 11 }, idleFacing: 'left', tickOffset: 4 },
      sunset: { start: { x: 11, y: 10 }, end: { x: 12, y: 10 }, idleFacing: 'left', tickOffset: 4 },
      night: { start: { x: 11, y: 11 }, end: { x: 12, y: 11 }, idleFacing: 'left', tickOffset: 4 },
    },
    greeting: (phase, _season, job) => [
      phase === 'night'
        ? '밤바다 물결이 잔잔하네요. 이 시간엔 달빛에 이끌린 밤장어와 희귀 어종이 자주 올라와요.'
        : '강물과 바다가 만나는 모스벨 해안이에요. 왼쪽 선착장에서 배를 타고 바다 항로로 나갈 수도 있어요!',
      job === 'angler'
        ? '낚시꾼 배지가 멋지네요! 강가와 바다 양쪽에서 캐스팅해 보면 어종 도감이 금세 채워질 거예요.'
        : '낚싯대(4번)를 들고 물가를 바라본 뒤 E를 누르면 어디서든 낚시를 시작할 수 있답니다.',
    ],
  },
  {
    id: 'bram',
    entityId: 'npc-bram',
    name: '브람',
    role: '속삭임 숲 나무꾼',
    label: 'WOODCUTTER',
    region: 'whisper-forest',
    spriteBase: `${NPC_ASSET_ROOT}/bram`,
    portrait: `${NPC_ASSET_ROOT}/bram/portrait.png`,
    patrol: {
      dawn: { start: { x: 24, y: 8 }, end: { x: 25, y: 8 }, idleFacing: 'down', tickOffset: 6 },
      day: { start: { x: 23, y: 8 }, end: { x: 25, y: 8 }, idleFacing: 'down', tickOffset: 6 },
      sunset: { start: { x: 24, y: 8 }, end: { x: 25, y: 8 }, idleFacing: 'left', tickOffset: 6 },
      night: { start: { x: 25, y: 8 }, end: { x: 26, y: 8 }, idleFacing: 'down', tickOffset: 6 },
    },
    greeting: (_phase, season, job) => [
      `속삭임 숲의 ${SEASON_KO[season]} 향기는 언제 맡아도 맑지. 개울 다리 건너편에 약초와 버섯이 잘 자라네.`,
      job === 'explorer'
        ? '탐험가라면 숲길 발자국도 놓치지 않겠군! 북쪽 길로 올라가면 시원한 강변 해안이 바로 나와.'
        : '마을로 돌아가려면 오른쪽 다리를 건너면 돼. 나무와 약초는 매일 새로 자라니 자주 들르게!',
    ],
  },
  {
    id: 'noa',
    entityId: 'npc-noa',
    name: '노아',
    role: '광물 학자',
    label: 'SCHOLAR',
    region: 'mine-foothill',
    spriteBase: `${NPC_ASSET_ROOT}/noa`,
    portrait: `${NPC_ASSET_ROOT}/noa/portrait.png`,
    patrol: {
      dawn: { start: { x: 14, y: 8 }, end: { x: 15, y: 8 }, idleFacing: 'down', tickOffset: 3 },
      day: { start: { x: 14, y: 8 }, end: { x: 15, y: 8 }, idleFacing: 'down', tickOffset: 3 },
      sunset: { start: { x: 15, y: 7 }, end: { x: 16, y: 7 }, idleFacing: 'up', tickOffset: 3 },
      night: { start: { x: 14, y: 8 }, end: { x: 15, y: 8 }, idleFacing: 'down', tickOffset: 3 },
    },
    greeting: (phase, _season, job) => [
      phase === 'night'
        ? '밤이 되면 절벽의 푸른 별빛 수정이 은은하게 빛나요. 정말 신비롭죠?'
        : '이 광산 언덕은 지층마다 구리, 철, 별빛 수정이 고루 분포해 있어요. 위쪽 갱도 입구로 들어가면 깊은 동굴도 있답니다!',
      job === 'miner'
        ? '광부님과 함께 조사할 수 있어 기뻐요! 곡괭이(5번)로 수정 광맥을 캐면 보너스 원석을 더 자주 얻으실 거예요.'
        : '서쪽 길은 강변 해안, 남쪽 다리는 모스벨 농장 마을로 이어져요. 지도를 열면 한눈에 보입니다.',
    ],
  },
];

export function getExpandedNpcsForRegion(region: string): ExpandedNpcProfile[] {
  return EXPANDED_NPCS.filter((npc) => npc.region === region);
}
