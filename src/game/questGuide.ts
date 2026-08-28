import type { FarmPlot, FarmPlotStage, FarmTool } from './farmLoop';
import type { GameQuestStage } from './gameProgress';

type QuestGuide = {
  targetId: 'mailbox' | 'workshop' | 'cropPatch' | 'barn' | 'board' | null;
  label: string;
  instruction: string;
  plotId?: string;
};

export function getFirstQuestGuide(stage: GameQuestStage, harvestCount: number, plots: readonly Pick<FarmPlot, 'id' | 'stage'>[]): QuestGuide {
  if (stage === 'not-started') return { targetId: 'mailbox', label: '농가 우편함', instruction: '농가 왼쪽 빨간 우편함을 바라보고 E로 편지를 읽으세요.' };
  if (stage === 'visit-seed-shop') return { targetId: 'workshop', label: '씨앗 가게', instruction: '보라색 지붕 씨앗 가게의 문 앞에서 E를 누르세요.' };
  if (stage === 'inspect-barn') return { targetId: 'barn', label: '남서쪽 헛간', instruction: '목장 아래 붉은 헛간을 E로 살펴보세요.' };
  if (stage === 'return-to-board') return { targetId: 'board', label: '연못 옆 게시판', instruction: '연못 북서쪽 게시판에서 E로 완료 보고를 남기세요.' };
  if (stage === 'complete') return { targetId: null, label: '자유로운 농장 생활', instruction: '첫 의뢰 완료! 루미의 이야기와 숲·강·광산 탐험을 이어 가세요.' };

  const stages: FarmPlotStage[] = ['ready', 'planted', 'watered', 'growing-1', 'growing-2', 'tilled', 'untilled'];
  const plot = stages.map(candidate => plots.find(item => item.stage === candidate)).find(Boolean);
  const progress = `수확 ${harvestCount}/3`;
  const instruction = plot?.stage === 'ready' ? `잘 익은 작물을 E로 수확하세요. ${progress}`
    : plot?.stage === 'planted' ? `물뿌리개 [3]를 골라 심은 씨앗에 E로 물을 주세요. ${progress}`
      : plot && ['watered', 'growing-1', 'growing-2'].includes(plot.stage) ? `작물이 자라는 중입니다. 익으면 E로 수확하세요. ${progress}`
        : plot?.stage === 'tilled' ? `씨앗 [2]를 골라 갈아 둔 밭에 E로 심으세요. ${progress}`
          : `동쪽 텃밭에서 괭이 [1]를 들고 E로 땅을 가세요. ${progress}`;
  return { targetId: 'cropPatch', label: plot?.stage === 'ready' ? '수확할 작물' : '동쪽 텃밭', instruction, plotId: plot?.id };
}

export function getFarmActionLabel(stage: FarmPlotStage, tool: FarmTool): string {
  if (stage === 'ready') return '수확';
  if (stage === 'untilled' && tool === 'hoe') return '땅 갈기';
  if (stage === 'tilled' && tool === 'seeds') return '씨앗 심기';
  if (stage === 'planted' && tool === 'watering-can') return '물주기';
  if (['watered', 'growing-1', 'growing-2'].includes(stage)) return '성장 확인';
  return '밭 확인';
}
