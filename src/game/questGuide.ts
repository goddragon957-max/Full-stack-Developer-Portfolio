import type { CropQuality, CropType, FarmPlot, FarmPlotStage, FarmState, FarmTool } from './farmLoop';
import type { InteriorId } from './interiorWorld';
import type { LateMarketStage } from './lateMarket';
import type { ShippingState } from './shippingLoop';

export const FIRST_QUEST = {
  'not-started': {
    label: '장날의 편지', targetId: 'mailbox', place: '농가 우편함',
    instruction: '파란 농가 왼쪽, 빨간 우편함을 여세요.',
    event: 'read-letter', next: 'visit-seed-shop',
  },
  'visit-seed-shop': {
    label: '씨앗 가게 방문', targetId: 'workshop', place: '씨앗 가게',
    instruction: '농가 오른쪽 보라색 지붕 가게로 들어가세요.',
    event: 'enter-shop', next: 'harvest-village-crops',
  },
  'harvest-village-crops': {
    label: '작물 3개 수확', targetId: 'cropPatch', place: '마을 텃밭',
    instruction: '장터에 보낼 작물 세 개를 길러 수확하세요.',
    event: 'third-harvest', next: 'deliver-market',
  },
  'deliver-market': {
    label: '가판대에 3개 납품', targetId: 'market', place: '장터 가판대',
    instruction: '초록 줄무늬 가판대 앞에서 작물 3개를 건네세요.',
    event: 'stock-stall', next: 'complete',
  },
  complete: {
    label: '첫 장날 완료', targetId: null, place: '장터 개장',
    instruction: '내 작물이 장터에 진열됐어요. 가판대에서 살펴보세요.',
    event: null, next: 'complete',
  },
} as const;

export type GameQuestStage = keyof typeof FIRST_QUEST;
type FirstQuestEvent = Exclude<(typeof FIRST_QUEST)[GameQuestStage]['event'], null>;
export const FIRST_QUEST_ORDER = Object.keys(FIRST_QUEST) as GameQuestStage[];

export function advanceFirstQuest(stage: GameQuestStage, event: FirstQuestEvent): GameQuestStage {
  const step = FIRST_QUEST[stage];
  return step.event === event ? step.next : stage;
}

type QuestGuide = {
  targetId: (typeof FIRST_QUEST)[GameQuestStage]['targetId'] | 'shopSeedShelf' | 'exitDoor' | 'shippingBox' | 'barn' | 'indoorJun';
  label: string;
  instruction: string;
  plotId?: string;
  tool?: FarmTool;
  progress?: string;
};

export function getLateMarketGuide(stage: LateMarketStage, interior: InteriorId | null): QuestGuide | undefined {
  if (stage === 'complete') return undefined;
  if (stage === 'jun' && (interior === 'barn' || interior === 'jun-cottage')) {
    return { targetId: 'indoorJun', label: '준', instruction: '준에게 팻말 뒤의 발굽을 물어보세요.' };
  }
  if (interior) return { targetId: 'exitDoor', label: '마을로 나가는 문', instruction: stage === 'jun'
    ? '아래쪽 문으로 나가 붉은 헛간에서 준을 찾으세요.'
    : '아래쪽 문으로 나가 장터 가판대로 가세요.' };
  if (stage === 'jun') return { targetId: 'barn', label: '붉은 헛간', instruction: '붉은 헛간에서 준에게 발굽 그림을 물어보세요.' };
  if (stage === 'return') return { targetId: 'market', label: '장터 가판대', instruction: '광장 종에서 오른쪽으로, 줄무늬 가판대 앞에서 만나요.' };
  return { targetId: 'market', label: '가판대 팻말', instruction: '작물을 놓은 장터 가판대에서 팻말 뒤를 살펴보세요.' };
}

type QuestContext = {
  interior?: InteriorId | null;
  shelfVisited?: boolean;
  seedCount?: number;
  selectedSeedCount?: number;
  cropInfo?: Readonly<Record<CropType, { label: string }>>;
  nearbyPlotId?: string;
  carriedCrops?: number;
  reservedCrops?: number;
};

export function getFirstQuestStock(
  farm: Pick<FarmState, 'inventory' | 'qualityInventory'>,
  reservations: ShippingState['entries'],
) {
  let carriedCrops = 0;
  let reservedCrops = 0;
  for (const crop of Object.keys(farm.inventory) as CropType[]) {
    const carried = farm.inventory[crop];
    const grades = farm.qualityInventory[crop];
    const available = (Object.keys(grades) as CropQuality[]).reduce((sum, quality) =>
      sum + Math.max(0, grades[quality] - (reservations[`crop:${crop}:${quality}`] ?? 0)), 0);
    carriedCrops += carried;
    reservedCrops += Math.max(0, carried - available);
  }
  return { carriedCrops, reservedCrops };
}

export function isCropGrowing(stage: FarmPlotStage): boolean {
  return stage === 'watered' || stage === 'growing-1' || stage === 'growing-2';
}

export function getFirstQuestGuide(
  stage: GameQuestStage,
  harvestCount: number,
  plots: readonly (Pick<FarmPlot, 'id' | 'stage'> & Partial<Pick<FarmPlot, 'crop'>>)[],
  context: QuestContext = {},
): QuestGuide {
  const step = FIRST_QUEST[stage];
  const carried = context.carriedCrops ?? harvestCount;
  const available = Math.max(0, carried - (context.reservedCrops ?? 0));
  const progress = stage === 'harvest-village-crops' ? `수확 ${harvestCount}/3`
    : stage === 'deliver-market' ? `납품 준비 ${Math.min(3, available)}/3` : undefined;
  const destination = { targetId: step.targetId, label: step.place, instruction: step.instruction, progress };
  if (stage === 'complete') return destination;

  const needsStock = stage === 'harvest-village-crops' || (stage === 'deliver-market' && carried < 3);
  if (context.interior) {
    const needsSeeds = context.seedCount === 0 && plots.every(plot => plot.stage === 'untilled' || plot.stage === 'tilled');
    if (context.interior === 'shop' && needsStock && (!context.shelfVisited || needsSeeds)) {
      return { targetId: 'shopSeedShelf', label: '씨앗 진열대', progress, instruction: needsSeeds
        ? '왼쪽 위 선반에서 심을 씨앗을 사세요.' : '왼쪽 위 선반에서 씨앗을 살펴보세요.' };
    }
    return { targetId: 'exitDoor', label: '마을로 나가는 문', progress, instruction: '아래쪽 가운데 문으로 나가세요.' };
  }
  if (stage === 'not-started' || stage === 'visit-seed-shop') return destination;
  if (stage === 'deliver-market' && available >= 3) return destination;
  if (stage === 'deliver-market' && carried >= 3) {
    return { targetId: 'shippingBox', label: '목장 왼쪽 출하 상자', progress,
      instruction: `출하할 작물 ${3 - available}개를 빼서 가방에 남겨 두세요.` };
  }

  const count = stage === 'deliver-market' ? carried : harvestCount;
  const nearby = plots.find(plot => plot.id === context.nearbyPlotId);
  const findStage = (stage: FarmPlotStage) => nearby?.stage === stage ? nearby : plots.find(plot => plot.stage === stage);
  const fieldGuide = (plot: (typeof plots)[number] | undefined, label: string, instruction: string, tool?: FarmTool): QuestGuide => ({
    targetId: 'cropPatch', plotId: plot?.id, label, instruction, tool, progress,
  });
  const cropName = (plot: (typeof plots)[number]) => plot.crop && context.cropInfo ? context.cropInfo[plot.crop].label : '작물';
  const ripe = findStage('ready');
  if (ripe) return fieldGuide(ripe, `익은 ${cropName(ripe)}`, `표시된 밭에서 ${cropName(ripe)} 한 개를 수확하세요.`);
  const dry = findStage('planted');
  if (dry) return fieldGuide(dry, '물을 줄 작물', '물뿌리개로 심은 씨앗에 물을 주세요.', 'watering-can');
  const growing = plots.filter(plot => isCropGrowing(plot.stage));
  const tilled = findStage('tilled');
  const resting = findStage('untilled');
  const tended = growing.find(plot => plot.id === nearby?.id);
  const growingPlot = tended ?? growing[0];
  if (growingPlot && (tended || count + growing.length >= 3 || context.seedCount === 0 || !tilled)) {
    const crop = cropName(growingPlot);
    return fieldGuide(growingPlot, `자라는 ${crop}`, `${crop} 자라는 중 · 잠시 뒤 이 밭에서 수확하세요.`);
  }
  if (context.seedCount === 0) {
    return { targetId: 'workshop', label: '씨앗 가게', progress, instruction: '보라색 가게에서 씨앗을 보충하세요.' };
  }
  if (tilled && context.selectedSeedCount === 0) {
    return fieldGuide(tilled, '씨앗을 심을 밭', '가방의 FARM에서 남은 씨앗을 고르세요.');
  }
  if (tilled) return fieldGuide(tilled, '씨앗을 심을 밭', count > 0
    ? '다음 작물도 이 칸에 씨앗을 심어 기르세요.' : '씨앗을 골라 갈아 둔 칸에 심으세요.', 'seeds');
  return fieldGuide(resting, '마을 텃밭', '새싹 팻말 옆 흙을 괭이로 일구세요.', 'hoe');
}

export function getFarmActionLabel(stage: FarmPlotStage, tool: FarmTool): string {
  if (stage === 'ready') return '수확';
  if (stage === 'untilled' && tool === 'hoe') return '땅 갈기';
  if (stage === 'tilled' && tool === 'seeds') return '씨앗 심기';
  if (stage === 'planted' && tool === 'watering-can') return '물주기';
  if (isCropGrowing(stage)) return '자라는 중';
  return '밭 확인';
}
