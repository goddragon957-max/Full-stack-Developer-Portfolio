export type JobId = 'farmer' | 'angler' | 'miner' | 'rancher' | 'explorer';

export type JobActionKind = 'harvest' | 'fish' | 'mine' | 'ranch' | 'explore' | 'chat';

export interface JobDefinition {
  id: JobId;
  name: string;
  title: string;
  shortLabel: string;
  tagline: string;
  perks: readonly string[];
  preferredAction: JobActionKind;
  rankTitles: readonly [string, string, string, string, string];
  tone: 'emerald' | 'aqua' | 'amber' | 'terracotta' | 'gold';
}

export interface JobState {
  version: 1;
  activeJob: JobId;
  xpByJob: Record<JobId, number>;
  jobChanges: number;
}

export const JOB_STORAGE_KEY = 'mossbell-job-v1';
export const JOB_IDS: readonly JobId[] = ['farmer', 'angler', 'miner', 'rancher', 'explorer'] as const;
export const JOB_LEVEL_THRESHOLDS = [0, 50, 120, 220, 360] as const;

export const JOB_DEFINITIONS: Record<JobId, JobDefinition> = {
  farmer: {
    id: 'farmer',
    name: '농부',
    title: '대지의 손길',
    shortLabel: 'FARMER',
    tagline: '작물을 가장 잘 키우고 높은 품질로 수확하는 농사 전문가',
    perks: [
      '수확 시 실버·골드 등급 승급 보너스 +25%',
      '작물 수확마다 장인 수당 +12 GOLD 지급',
      '씨앗 재배 및 수확 시 농부 경험치 2배',
    ],
    preferredAction: 'harvest',
    rankTitles: ['새싹 농부', '들판 농부', '수확 장인', '대지의 명인', '모스벨 대농'],
    tone: 'emerald',
  },
  angler: {
    id: 'angler',
    name: '낚시꾼',
    title: '물결의 달인',
    shortLabel: 'ANGLER',
    tagline: '연못·강·바다의 물결을 읽어 희귀 어종을 낚아 올리는 어부',
    perks: [
      '입질(HIT) 판정 여유 시간 +650ms 연장',
      '물고기를 낚을 때마다 어획 수당 +18 GOLD',
      '낚시 성공 시 낚시꾼 경험치 2배',
    ],
    preferredAction: 'fish',
    rankTitles: ['물가 낚시꾼', '강태공 견습', '은빛 어부', '파도의 달인', '전설의 강태공'],
    tone: 'aqua',
  },
  miner: {
    id: 'miner',
    name: '광부',
    title: '별빛 채굴가',
    shortLabel: 'MINER',
    tagline: '절벽과 깊은 동굴에서 광석과 별빛 수정을 캐내는 채굴 전문가',
    perks: [
      '광맥 채굴 시 추가 광석 +1 획득 확률 +45%',
      '채굴마다 광산 조합 수당 +15 GOLD 지급',
      '채굴 및 동굴 탐사 시 광부 경험치 2배',
    ],
    preferredAction: 'mine',
    rankTitles: ['곡괭이 견습', '광맥 탐색가', '수정 채굴가', '심층 광부', '별빛 광산장'],
    tone: 'amber',
  },
  rancher: {
    id: 'rancher',
    name: '목장지기',
    title: '숲의 돌봄이',
    shortLabel: 'RANCHER',
    tagline: '닭과 소를 정성껏 돌봐 최상급 목장 생산품을 얻는 목동',
    perks: [
      '동물 돌봄 및 생산품 수확 시 보너스 +15 GOLD',
      '달걀·우유 수확 시 황금 보너스 수당 추가',
      '동물 돌봄 시 목장지기 경험치 2배',
    ],
    preferredAction: 'ranch',
    rankTitles: ['초원 견습생', '목장 지킴이', '황금 목동', '동물들의 벗', '초원의 대목장주'],
    tone: 'terracotta',
  },
  explorer: {
    id: 'explorer',
    name: '탐험가',
    title: '바람의 길잡이',
    shortLabel: 'EXPLORER',
    tagline: '모스벨 전역과 해바라기 광장을 자유롭게 누비는 개척자',
    perks: [
      '월드맵에서 모든 육지·확장 지역 즉시 빠른 이동 해금',
      '야생 채집 시 추가 채집물 +1 확률 +40%',
      '지역 이동·주민 대화·채집 시 탐험 수당 +10 GOLD',
    ],
    preferredAction: 'explore',
    rankTitles: ['길 위의 여행자', '지도 제작가', '바람의 척후', '대륙 탐험가', '모스벨 개척자'],
    tone: 'gold',
  },
};

export function createInitialJobState(): JobState {
  return {
    version: 1,
    activeJob: 'farmer',
    xpByJob: {
      farmer: 0,
      angler: 0,
      miner: 0,
      rancher: 0,
      explorer: 0,
    },
    jobChanges: 0,
  };
}

export function normalizeJobState(raw: unknown): JobState {
  const base = createInitialJobState();
  if (!raw || typeof raw !== 'object') return base;
  const candidate = raw as Partial<JobState>;
  const activeJob = typeof candidate.activeJob === 'string' && JOB_IDS.includes(candidate.activeJob as JobId)
    ? (candidate.activeJob as JobId)
    : base.activeJob;
  const xpByJob = { ...base.xpByJob };
  if (candidate.xpByJob && typeof candidate.xpByJob === 'object') {
    for (const id of JOB_IDS) {
      const value = Number((candidate.xpByJob as Record<string, unknown>)[id]);
      if (Number.isFinite(value) && value >= 0) xpByJob[id] = Math.floor(value);
    }
  }
  const jobChanges = Number.isFinite(candidate.jobChanges) && (candidate.jobChanges ?? 0) >= 0
    ? Math.floor(candidate.jobChanges!)
    : 0;
  return { version: 1, activeJob, xpByJob, jobChanges };
}

export function loadJobState(): JobState {
  if (typeof window === 'undefined') return createInitialJobState();
  try {
    const raw = window.localStorage.getItem(JOB_STORAGE_KEY);
    return raw ? normalizeJobState(JSON.parse(raw)) : createInitialJobState();
  } catch {
    return createInitialJobState();
  }
}

export function persistJobState(state: JobState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(JOB_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted contexts.
  }
}

export function getJobLevelInfo(xp: number, jobId: JobId) {
  let level = 1;
  for (let i = JOB_LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= JOB_LEVEL_THRESHOLDS[i]) {
      level = i + 1;
      break;
    }
  }
  const currentThreshold = JOB_LEVEL_THRESHOLDS[level - 1] ?? 0;
  const nextThreshold = JOB_LEVEL_THRESHOLDS[level] ?? null;
  const progress = nextThreshold === null
    ? 1
    : Math.min(1, Math.max(0, (xp - currentThreshold) / Math.max(1, nextThreshold - currentThreshold)));
  const rankTitle = JOB_DEFINITIONS[jobId].rankTitles[Math.min(4, level - 1)];
  return { level, xp, currentThreshold, nextThreshold, progress, rankTitle };
}

export function switchJob(state: JobState, nextJob: JobId): JobState {
  if (state.activeJob === nextJob) return state;
  return {
    ...state,
    activeJob: nextJob,
    jobChanges: state.jobChanges + 1,
  };
}

export function awardJobXp(
  state: JobState,
  action: JobActionKind,
  baseXp = 12,
): { state: JobState; gainedXp: number; leveledUp: boolean; bonusGold: number } {
  const def = JOB_DEFINITIONS[state.activeJob];
  const matched = def.preferredAction === action || (state.activeJob === 'explorer' && action === 'chat');
  const gainedXp = matched ? baseXp * 2 : Math.max(4, Math.floor(baseXp * 0.5));
  const before = getJobLevelInfo(state.xpByJob[state.activeJob], state.activeJob);
  const nextXp = state.xpByJob[state.activeJob] + gainedXp;
  const after = getJobLevelInfo(nextXp, state.activeJob);

  const bonusGold =
    state.activeJob === 'farmer' && action === 'harvest'
      ? 12 + (after.level - 1) * 3
      : state.activeJob === 'angler' && action === 'fish'
        ? 18 + (after.level - 1) * 4
        : state.activeJob === 'miner' && action === 'mine'
          ? 15 + (after.level - 1) * 4
          : state.activeJob === 'rancher' && action === 'ranch'
            ? 15 + (after.level - 1) * 3
            : state.activeJob === 'explorer' && (action === 'explore' || action === 'chat')
              ? 10 + (after.level - 1) * 2
              : 0;

  return {
    state: {
      ...state,
      xpByJob: {
        ...state.xpByJob,
        [state.activeJob]: nextXp,
      },
    },
    gainedXp,
    leveledUp: after.level > before.level,
    bonusGold,
  };
}

export function getJobFishingBiteBonusMs(jobId: JobId): number {
  return jobId === 'angler' ? 650 : 0;
}

export function getJobMiningBonusYield(jobId: JobId, roll: number): number {
  return jobId === 'miner' && roll < 0.45 ? 1 : 0;
}

export function getJobForageBonusYield(jobId: JobId, roll: number): number {
  return jobId === 'explorer' && roll < 0.4 ? 1 : 0;
}
