import type { GameQuestStage } from './questGuide';

export type LateMarketStage = 'sign' | 'jun' | 'return' | 'complete';
export type LateMarketEvent = 'inspect-sign' | 'talk-jun' | 'visit-market';
export type LateMarketPlace = 'barn' | 'home' | 'outside';
export type LateMarketLine = { speaker: string; text: string };

export function normalizeLateMarketStage(value: unknown, questStage: GameQuestStage): LateMarketStage {
  if (questStage === 'complete' && (value === 'jun' || value === 'return' || value === 'complete')) return value;
  return 'sign';
}

export function advanceLateMarket(questStage: GameQuestStage, stage: LateMarketStage, event: LateMarketEvent): LateMarketStage {
  if (questStage !== 'complete') return stage;
  if (stage === 'sign' && event === 'inspect-sign') return 'jun';
  if (stage === 'jun' && event === 'talk-jun') return 'return';
  if (stage === 'return' && event === 'visit-market') return 'complete';
  return stage;
}

export function getLateMarketDialogue(
  questStage: GameQuestStage,
  stage: LateMarketStage,
  event: LateMarketEvent,
  place: LateMarketPlace = 'outside',
): LateMarketLine[] {
  if (questStage !== 'complete') return [];

  if (event === 'inspect-sign') {
    if (stage === 'sign') return [
      { speaker: '루미', text: '팻말 좀 잡아 줄래요? 이쪽엔 값을 쓰고, 뒤쪽엔 누구 몫인지 그렸어요.' },
      { speaker: '나', text: '끝이 세 갈래네. 발굽인가요? 소도 장을 봤어요?' },
      { speaker: '루미', text: '그걸 그린 애가 준이에요. 붉은 헛간에서 송아지를 돌봐요. 만나면 물어봐요.' },
    ];
    if (stage === 'jun') return [{ speaker: '루미', text: '세 갈래 발굽요? 붉은 헛간의 준이 그렸어요.' }];
    if (stage === 'complete') return [
      { speaker: '나', text: '오늘 내놓은 작물과 우유통 옆에 똑같은 세 갈래 발굽이 있다. 준의 몫이다.' },
    ];
  }
  if (stage === 'jun' && event === 'talk-jun') {
    const lastBite = {
      barn: '잠깐만. 이 녀석 아직 씹고 있어. 마지막 한 입만 삼키면 우유통 들고 갈게.',
      home: '마지막 한 입까지 먹이고 오는 길이야. 우유통 챙겨 갈 테니 한 자리 남겨 줘.',
      outside: '송아지가 마지막 한 입을 삼켜야 내 일도 끝나거든. 우유통 챙겨서 뒤따라갈게.',
    }[place];
    return [
      { speaker: '준', text: '발가락 셋짜리? 어릴 땐 내 이름을 못 썼거든. 그건 기막히게 잘 그렸지.' },
      { speaker: '나', text: '그럼 오늘도 장터에 한 자리 남겨 둘까요?' },
      { speaker: '준', text: lastBite },
    ];
  }
  if (stage === 'return' && event === 'visit-market') return [
    { speaker: '하나', text: '준아, 여기 비워 뒀어. 그 우유통은 내 작물 옆에 놓자.' },
    { speaker: '준', text: '우유는 네가, 작물은 내가. 자, 양쪽에 내 이름도 그렸어.' },
    { speaker: '하나', text: '네 발굽, 아직도 발가락이 세 개네.' },
    { speaker: '준', text: '고쳐 그리면 내 건 줄 모르잖아.' },
  ];
  return [];
}
