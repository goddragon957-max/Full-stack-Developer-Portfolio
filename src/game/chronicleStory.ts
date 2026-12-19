import type { JobId } from './jobSystem';
import type { Season } from './seasonSystem';

export type ChronicleChapterId =
  | 'guild-awakening'
  | 'plaza-artisans'
  | 'orchard-windmill'
  | 'hotspring-pulse'
  | 'summit-stars'
  | 'chronicle-finale';

export type ChronicleEchoId = 'wind' | 'spring' | 'star';
export type ChronicleAreaId =
  | 'sunmeadow-plaza'
  | 'sunlit-orchard'
  | 'lantern-hotsprings'
  | 'starfall-summit'
  | 'guild-hall'
  | 'bakery'
  | 'blacksmith'
  | 'observatory-dome';

export type ChronicleProgress = {
  guildVisited: boolean;
  theoTalked: boolean;
  bakeryBreadReceived: boolean;
  blacksmithPinForged: boolean;
  ellieMet: boolean;
  windmillRestored: boolean;
  soraMet: boolean;
  hotspringCleared: boolean;
  kaelMet: boolean;
  domeEntered: boolean;
  telescopeAligned: boolean;
};

export type ChronicleState = {
  version: 1;
  chapter: ChronicleChapterId;
  progress: ChronicleProgress;
  echoes: ChronicleEchoId[];
  keepsakes: string[];
  dailyBreadDay: number;
  dailyForgeDay: number;
  dailySpringDay: number;
  completed: boolean;
  journal: string[];
  processedIds: string[];
};

export type ChronicleEvent =
  | { type: 'visit-interior'; interior: 'guild-hall' | 'bakery' | 'blacksmith' | 'observatory-dome'; actionId: string }
  | { type: 'visit-region'; region: 'sunlit-orchard' | 'lantern-hotsprings' | 'starfall-summit'; actionId: string }
  | { type: 'npc-talk'; npc: 'theo' | 'mina' | 'gordon' | 'ellie' | 'sora' | 'kael'; actionId: string }
  | { type: 'interact-station'; station: 'guildChronicle' | 'bakeryOven' | 'blacksmithAnvil' | 'orchardWindmill' | 'hotspringShrine' | 'observatoryTelescope'; actionId: string };

export type ChronicleEventResult = {
  state: ChronicleState;
  changed: boolean;
  chapterAdvancedTo: ChronicleChapterId | null;
  echoAwarded: ChronicleEchoId | null;
  rewardGold: number;
  rewardXp: number;
  cutsceneTitle: string | null;
  cutsceneSubtitle: string | null;
  cutsceneLines: string[];
  cutsceneAsset: string | null;
};

export type ChronicleObjective = {
  chapter: ChronicleChapterId;
  eyebrow: string;
  title: string;
  instruction: string;
  targetArea: ChronicleAreaId;
  targetLabel: string;
  steps: Array<{ id: string; label: string; done: boolean }>;
};

export const CHRONICLE_STORAGE_KEY = 'mossbell-chronicle-v1';
export const CHRONICLE_SAVE_VERSION = 1;
export const CHRONICLE_CHAPTER_ORDER: ChronicleChapterId[] = [
  'guild-awakening',
  'plaza-artisans',
  'orchard-windmill',
  'hotspring-pulse',
  'summit-stars',
  'chronicle-finale',
];

export const CHRONICLE_ECHO_INFO: Record<ChronicleEchoId, { label: string; shortLabel: string; area: string }> = {
  wind: { label: '바람의 메아리', shortLabel: 'WIND', area: '햇살 과수원 풍차' },
  spring: { label: '온천의 메아리', shortLabel: 'SPRING', area: '등불 온천 계곡' },
  star: { label: '별빛의 메아리', shortLabel: 'STAR', area: '별빛 천문대 돔' },
};

const EMPTY_PROGRESS: ChronicleProgress = {
  guildVisited: false,
  theoTalked: false,
  bakeryBreadReceived: false,
  blacksmithPinForged: false,
  ellieMet: false,
  windmillRestored: false,
  soraMet: false,
  hotspringCleared: false,
  kaelMet: false,
  domeEntered: false,
  telescopeAligned: false,
};

export function createInitialChronicleState(): ChronicleState {
  return {
    version: CHRONICLE_SAVE_VERSION,
    chapter: 'guild-awakening',
    progress: { ...EMPTY_PROGRESS },
    echoes: [],
    keepsakes: [],
    dailyBreadDay: 0,
    dailyForgeDay: 0,
    dailySpringDay: 0,
    completed: false,
    journal: ['동쪽 연대기 · 길드관의 초대'],
    processedIds: [],
  };
}

export function normalizeChronicleState(value: unknown): ChronicleState {
  const initial = createInitialChronicleState();
  if (!value || typeof value !== 'object') return initial;
  const candidate = value as Partial<ChronicleState>;
  const p: Partial<ChronicleProgress> = candidate.progress && typeof candidate.progress === 'object' ? candidate.progress : {};
  const progress: ChronicleProgress = {
    guildVisited: p.guildVisited === true,
    theoTalked: p.theoTalked === true,
    bakeryBreadReceived: p.bakeryBreadReceived === true,
    blacksmithPinForged: p.blacksmithPinForged === true,
    ellieMet: p.ellieMet === true,
    windmillRestored: p.windmillRestored === true,
    soraMet: p.soraMet === true,
    hotspringCleared: p.hotspringCleared === true,
    kaelMet: p.kaelMet === true,
    domeEntered: p.domeEntered === true,
    telescopeAligned: p.telescopeAligned === true,
  };
  const completed = candidate.completed === true || progress.telescopeAligned;
  const echoes: ChronicleEchoId[] = [];
  if (progress.windmillRestored || candidate.echoes?.includes('wind')) echoes.push('wind');
  if (progress.hotspringCleared || candidate.echoes?.includes('spring')) echoes.push('spring');
  if (progress.telescopeAligned || candidate.echoes?.includes('star')) echoes.push('star');
  const chapter = deriveChronicleChapter(progress, completed);
  return {
    version: CHRONICLE_SAVE_VERSION,
    chapter,
    progress,
    echoes,
    keepsakes: Array.isArray(candidate.keepsakes)
      ? [...new Set(candidate.keepsakes.filter((id): id is string => typeof id === 'string'))]
      : completed ? ['sky-compass'] : [],
    dailyBreadDay: Math.max(0, Math.floor(Number(candidate.dailyBreadDay) || 0)),
    dailyForgeDay: Math.max(0, Math.floor(Number(candidate.dailyForgeDay) || 0)),
    dailySpringDay: Math.max(0, Math.floor(Number(candidate.dailySpringDay) || 0)),
    completed,
    journal: Array.isArray(candidate.journal) && candidate.journal.length > 0
      ? [...new Set(candidate.journal.filter((item): item is string => typeof item === 'string'))]
      : initial.journal,
    processedIds: Array.isArray(candidate.processedIds)
      ? [...new Set(candidate.processedIds.filter((item): item is string => typeof item === 'string'))].slice(-64)
      : [],
  };
}

export function loadChronicleState(): ChronicleState {
  if (typeof window === 'undefined') return createInitialChronicleState();
  try {
    const raw = window.localStorage.getItem(CHRONICLE_STORAGE_KEY);
    return raw ? normalizeChronicleState(JSON.parse(raw)) : createInitialChronicleState();
  } catch {
    return createInitialChronicleState();
  }
}

export function persistChronicleState(state: ChronicleState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CHRONICLE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Persistence must stay non-fatal.
  }
}

function deriveChronicleChapter(p: ChronicleProgress, completed: boolean): ChronicleChapterId {
  if (completed || p.telescopeAligned) return 'chronicle-finale';
  if (p.domeEntered && p.hotspringCleared) return 'chronicle-finale';
  if (p.hotspringCleared) return 'summit-stars';
  if (p.windmillRestored) return 'hotspring-pulse';
  if (p.bakeryBreadReceived && p.blacksmithPinForged) return 'orchard-windmill';
  if (p.guildVisited && p.theoTalked) return 'plaza-artisans';
  return 'guild-awakening';
}

export function applyChronicleEvent(state: ChronicleState, event: ChronicleEvent): ChronicleEventResult {
  if (state.processedIds.includes(event.actionId)) {
    return {
      state,
      changed: false,
      chapterAdvancedTo: null,
      echoAwarded: null,
      rewardGold: 0,
      rewardXp: 0,
      cutsceneTitle: null,
      cutsceneSubtitle: null,
      cutsceneLines: [],
      cutsceneAsset: null,
    };
  }

  const p: ChronicleProgress = { ...state.progress };
  const journal = [...state.journal];
  const echoes = [...state.echoes];
  const keepsakes = [...state.keepsakes];
  let rewardGold = 0;
  let rewardXp = 0;
  let echoAwarded: ChronicleEchoId | null = null;
  let cutsceneTitle: string | null = null;
  let cutsceneSubtitle: string | null = null;
  let cutsceneLines: string[] = [];
  let cutsceneAsset: string | null = null;

  const pushJournal = (entry: string) => {
    if (!journal.includes(entry)) journal.push(entry);
  };

  if (event.type === 'visit-interior') {
    if (event.interior === 'guild-hall' && !p.guildVisited) {
      p.guildVisited = true;
      rewardXp += 15;
      pushJournal('모험가 길드관 내부 탐방');
    }
    if (event.interior === 'bakery' && p.guildVisited && p.theoTalked && !p.bakeryBreadReceived) {
      // Entering bakery starts readiness; oven or Mina seals it.
      pushJournal('해바라기 제빵소 방문');
    }
    if (event.interior === 'observatory-dome' && p.hotspringCleared && !p.domeEntered) {
      p.domeEntered = true;
      rewardGold += 60;
      rewardXp += 35;
      pushJournal('EP 5 · 별빛 천문대 돔 진입');
    }
  }

  if (event.type === 'visit-region') {
    if (event.region === 'sunlit-orchard') pushJournal('동쪽 변경 · 햇살 과수원 발견');
    if (event.region === 'lantern-hotsprings') pushJournal('동쪽 변경 · 등불 온천 계곡 발견');
    if (event.region === 'starfall-summit') pushJournal('동쪽 변경 · 별빛 천문대 정상 도착');
  }

  if (event.type === 'npc-talk') {
    if (event.npc === 'theo' && !p.theoTalked) {
      p.guildVisited = true;
      p.theoTalked = true;
      rewardGold += 50;
      rewardXp += 30;
      pushJournal('EP 1 · 테오의 황금 바람 연대기 수락');
    }
    if (event.npc === 'mina' && p.theoTalked && !p.bakeryBreadReceived) {
      p.bakeryBreadReceived = true;
      rewardGold += 35;
      rewardXp += 20;
      pushJournal('EP 2 · 미나의 해바라기 브리오슈 획득');
    }
    if (event.npc === 'gordon' && p.theoTalked && !p.blacksmithPinForged) {
      p.blacksmithPinForged = true;
      rewardGold += 45;
      rewardXp += 25;
      pushJournal('EP 2 · 고든의 황동 바람핀 완성');
    }
    if (event.npc === 'ellie' && !p.ellieMet) {
      p.ellieMet = true;
      rewardXp += 20;
      pushJournal('EP 3 · 과수원 풍차지기 엘리 만남');
    }
    if (event.npc === 'sora' && !p.soraMet) {
      p.soraMet = true;
      rewardXp += 20;
      pushJournal('EP 4 · 온천지기 소라 만남');
    }
    if (event.npc === 'kael' && !p.kaelMet) {
      p.kaelMet = true;
      rewardXp += 25;
      pushJournal('EP 5 · 천문학자 카엘의 별자리 안내');
    }
  }

  if (event.type === 'interact-station') {
    if (event.station === 'guildChronicle' && !p.theoTalked) {
      p.guildVisited = true;
      p.theoTalked = true;
      rewardGold += 50;
      rewardXp += 30;
      pushJournal('EP 1 · 길드 연대기 서판 해독');
    }
    if (event.station === 'bakeryOven' && p.theoTalked && !p.bakeryBreadReceived) {
      p.bakeryBreadReceived = true;
      rewardGold += 40;
      rewardXp += 20;
      pushJournal('EP 2 · 제빵소 화덕에서 해바라기 브리오슈 구움');
    }
    if (event.station === 'blacksmithAnvil' && p.theoTalked && !p.blacksmithPinForged) {
      p.blacksmithPinForged = true;
      rewardGold += 45;
      rewardXp += 25;
      pushJournal('EP 2 · 대장간 모루에서 황동 바람핀 벼림');
    }
    if (event.station === 'orchardWindmill' && p.bakeryBreadReceived && p.blacksmithPinForged && !p.windmillRestored) {
      p.ellieMet = true;
      p.windmillRestored = true;
      if (!echoes.includes('wind')) echoes.push('wind');
      echoAwarded = 'wind';
      rewardGold += 100;
      rewardXp += 60;
      pushJournal('EP 3 · 햇살 과수원 풍차 복구 — 바람의 메아리');
      cutsceneTitle = '바람의 메아리';
      cutsceneSubtitle = 'FIRST ECHO · SUNLIT ORCHARD';
      cutsceneLines = [
        '고든의 황동 바람핀이 맞물리자 거대한 풍차 날개가 맑은 소리를 내며 돌기 시작했습니다.',
        '과수원의 황금빛 잎사귀를 싣고 불어온 바람이 동쪽 계곡과 산 정상을 향해 울려 퍼집니다.',
      ];
      cutsceneAsset = '/assets/story-v1/runtime/seal-sprout.png';
    }
    if (event.station === 'hotspringShrine' && p.windmillRestored && !p.hotspringCleared) {
      p.soraMet = true;
      p.hotspringCleared = true;
      if (!echoes.includes('spring')) echoes.push('spring');
      echoAwarded = 'spring';
      rewardGold += 120;
      rewardXp += 70;
      pushJournal('EP 4 · 등불 온천 수로 개방 — 온천의 메아리');
      cutsceneTitle = '온천의 메아리';
      cutsceneSubtitle = 'SECOND ECHO · LANTERN HOT SPRINGS';
      cutsceneLines = [
        '막혀 있던 수정을 걷어 내자 푸른 광맥의 따뜻한 온천수가 폭포처럼 차올랐습니다.',
        '등불 계곡 위로 피어오른 맑은 수증기가 별빛 산 정상을 향해 은은히 올라갑니다.',
      ];
      cutsceneAsset = '/assets/story-v1/runtime/seal-tide.png';
    }
    if (event.station === 'observatoryTelescope' && p.hotspringCleared && !p.telescopeAligned) {
      p.kaelMet = true;
      p.domeEntered = true;
      p.telescopeAligned = true;
      if (!echoes.includes('star')) echoes.push('star');
      echoAwarded = 'star';
      if (!keepsakes.includes('sky-compass')) keepsakes.push('sky-compass');
      rewardGold += 300;
      rewardXp += 150;
      pushJournal('FINALE · 하늘의 별빛 나침반 완성');
      cutsceneTitle = '쌍둥이 종과 하늘의 나침반';
      cutsceneSubtitle = 'CHRONICLE FINALE · STARFALL OBSERVATORY';
      cutsceneLines = [
        '천문대의 황동 망원경이 성좌와 맞물리자, 모스벨의 종과 천문대 별시계가 동시에 맑은 화음을 울렸습니다.',
        '농장 마을에서 광장, 과수원, 등불 온천, 그리고 구름 위 정상까지 황금 바람이 하나로 이어졌습니다.',
      ];
      cutsceneAsset = '/assets/story-v1/runtime/seal-starlight.png';
    }
  }

  const completed = state.completed || p.telescopeAligned;
  const nextChapter = deriveChronicleChapter(p, completed);
  const changed = nextChapter !== state.chapter
    || rewardGold > 0
    || rewardXp > 0
    || echoes.length !== state.echoes.length
    || JSON.stringify(p) !== JSON.stringify(state.progress);

  const nextState: ChronicleState = {
    ...state,
    chapter: nextChapter,
    progress: p,
    echoes,
    keepsakes,
    completed,
    journal,
    processedIds: [...state.processedIds, event.actionId].slice(-64),
  };

  return {
    state: nextState,
    changed,
    chapterAdvancedTo: nextChapter !== state.chapter ? nextChapter : null,
    echoAwarded,
    rewardGold,
    rewardXp,
    cutsceneTitle,
    cutsceneSubtitle,
    cutsceneLines,
    cutsceneAsset,
  };
}

export function getChronicleObjective(state: ChronicleState): ChronicleObjective {
  const { progress } = state;
  if (state.chapter === 'guild-awakening') {
    return {
      chapter: 'guild-awakening',
      eyebrow: 'CHRONICLE EP 1',
      title: '길드관의 오래된 바람',
      instruction: '해바라기 광장의 모험가 길드관 안으로 들어가 길드장 테오에게 연대기 이야기를 들으세요.',
      targetArea: progress.guildVisited ? 'guild-hall' : 'sunmeadow-plaza',
      targetLabel: progress.guildVisited ? '길드관 · 테오 / 연대기 서판' : '해바라기 광장 · 모험가 길드관',
      steps: [
        { id: 'guild', label: '모험가 길드관 들어가기', done: progress.guildVisited },
        { id: 'theo', label: '테오와 연대기 전설 확인하기', done: progress.theoTalked },
      ],
    };
  }
  if (state.chapter === 'plaza-artisans') {
    const needBakery = !progress.bakeryBreadReceived;
    return {
      chapter: 'plaza-artisans',
      eyebrow: 'CHRONICLE EP 2',
      title: '화덕의 온기와 황동 핀',
      instruction: needBakery
        ? '해바라기 제빵소 안으로 들어가 미나(또는 화덕)에게서 해바라기 브리오슈를 받으세요.'
        : '광장 대장간 안으로 들어가 고든(또는 모루)에게서 황동 바람핀을 벼려 받으세요.',
      targetArea: needBakery ? 'bakery' : 'blacksmith',
      targetLabel: needBakery ? '해바라기 제빵소 (실내)' : '광장 대장간 (실내)',
      steps: [
        { id: 'bakery', label: '제빵소 · 미나의 브리오슈 받기', done: progress.bakeryBreadReceived },
        { id: 'forge', label: '대장간 · 고든의 바람핀 벼리기', done: progress.blacksmithPinForged },
      ],
    };
  }
  if (state.chapter === 'orchard-windmill') {
    return {
      chapter: 'orchard-windmill',
      eyebrow: 'CHRONICLE EP 3',
      title: '멈춘 풍차와 과수원의 노래',
      instruction: '해바라기 광장 동쪽 나무 다리를 건너 햇살 과수원의 풍차 앞을 살펴보세요.',
      targetArea: 'sunlit-orchard',
      targetLabel: '햇살 과수원 · 붉은 풍차',
      steps: [
        { id: 'ellie', label: '풍차지기 엘리 만나기', done: progress.ellieMet },
        { id: 'windmill', label: '오래된 풍차에 바람핀 끼우기', done: progress.windmillRestored },
      ],
    };
  }
  if (state.chapter === 'hotspring-pulse') {
    return {
      chapter: 'hotspring-pulse',
      eyebrow: 'CHRONICLE EP 4',
      title: '등불 온천 계곡의 맥박',
      instruction: '햇살 과수원 동쪽 길로 등불 온천 계곡에 들어가 막힌 수정 수원을 열어 주세요.',
      targetArea: 'lantern-hotsprings',
      targetLabel: '등불 온천 계곡 · 수정 수원',
      steps: [
        { id: 'sora', label: '온천지기 소라와 대화하기', done: progress.soraMet },
        { id: 'shrine', label: '수정 온천 수원 열기', done: progress.hotspringCleared },
      ],
    };
  }
  if (state.chapter === 'summit-stars') {
    return {
      chapter: 'summit-stars',
      eyebrow: 'CHRONICLE EP 5',
      title: '별빛 천문대와 돔의 초대',
      instruction: '과수원 북쪽 돌계단을 올라 별빛 천문대 정상으로 가 천문대 돔 안으로 들어가세요.',
      targetArea: 'starfall-summit',
      targetLabel: '별빛 천문대 정상 · 돔 입구',
      steps: [
        { id: 'kael', label: '천문학자 카엘 만나기', done: progress.kaelMet },
        { id: 'dome', label: '별빛 천문대 돔 들어가기', done: progress.domeEntered },
      ],
    };
  }
  if (!state.completed) {
    return {
      chapter: 'chronicle-finale',
      eyebrow: 'CHRONICLE FINALE',
      title: '쌍둥이 종과 하늘의 나침반',
      instruction: '별빛 천문대 돔 중앙의 황동 망원경을 살펴 하늘의 세 메아리를 하나로 정렬하세요.',
      targetArea: 'observatory-dome',
      targetLabel: '천문대 돔 · 황동 천체 망원경',
      steps: [
        { id: 'align', label: '황동 천체 망원경 성좌 정렬', done: progress.telescopeAligned },
      ],
    };
  }
  return {
    chapter: 'chronicle-finale',
    eyebrow: 'CHRONICLE COMPLETE',
    title: '황금 바람의 수호자',
    instruction: '모스벨 마을과 동쪽 변경의 세 메아리가 모두 울려 퍼집니다. 모든 실내와 정상을 자유롭게 누벼 보세요!',
    targetArea: 'observatory-dome',
    targetLabel: '하늘의 나침반 소장 완료',
    steps: [
      { id: 'wind', label: '바람의 메아리 (과수원 풍차)', done: true },
      { id: 'spring', label: '온천의 메아리 (등불 온천)', done: true },
      { id: 'star', label: '별빛의 메아리 (천문대 돔)', done: true },
    ],
  };
}

export function getSeasonalConstellationLore(season: Season): string[] {
  switch (season) {
    case 'spring':
      return ['황동 렌즈 너머로 봄철 “새싹양 자리”의 연둣빛 별무리가 반짝입니다.', '전설에 따르면 새싹 별자리가 밝은 해에는 첫 씨앗이 유난히 달콤하게 영근다고 합니다.'];
    case 'summer':
      return ['여름 밤의 “파도고래 자리”가 은하수 위로 힘차게 헤엄치고 있습니다.', '강변 선착장과 해안 물고기들이 별빛을 따라 모여든다는 항해사들의 길잡이입니다.'];
    case 'autumn':
      return ['가을 하늘 높은 곳에 황금빛 “수확의 방앗간 자리”가 걸려 있습니다.', '과수원 풍차가 회전할 때마다 별빛이 곡식 창고처럼 은은히 차오릅니다.'];
    case 'winter':
      return ['차갑고 투명한 겨울밤에 “별빛 수정관 자리”가 가장 선명히 모습을 드러냅니다.', '등불 온천의 수증기 너머로 올려다보면 다이아몬드처럼 일곱 개의 빛이 맺힙니다.'];
  }
}

export function getChronicleJobBonusLine(job: JobId): string {
  switch (job) {
    case 'farmer': return '농부의 손길이 닿은 과수원과 제빵소는 늘 황금빛 향기로 가득하죠.';
    case 'angler': return '강과 온천, 바다까지 물길을 읽는 낚시꾼의 눈은 별빛과 닮아 있어요.';
    case 'miner': return '수정과 광맥을 다루는 광부의 솜씨가 이 동쪽 변경을 다시 깨우는 열쇠예요.';
    case 'rancher': return '동물과 자연을 돌보는 따뜻한 마음이 바람의 메아리를 더 멀리 실어 날라요.';
    case 'explorer': return '지도 밖의 낯선 길을 주저 없이 걷는 탐험가 덕분에 새 길들이 열렸어요!';
  }
}
