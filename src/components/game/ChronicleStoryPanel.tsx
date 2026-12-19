import { Check, Compass, LockKeyhole, MapPin, Sparkles, Wind, Waves } from 'lucide-react';
import {
  CHRONICLE_ECHO_INFO,
  getChronicleObjective,
  type ChronicleEchoId,
  type ChronicleState,
} from '../../game/chronicleStory';

const CHRONICLE_ECHO_IDS: ChronicleEchoId[] = ['wind', 'spring', 'star'];

const areaKoreanLabels: Record<string, string> = {
  'sunmeadow-plaza': '해바라기 광장',
  'guild-hall': '모험가 길드관 (실내)',
  bakery: '해바라기 제빵소 (실내)',
  blacksmith: '광장 대장간 (실내)',
  'sunlit-orchard': '햇살 과수원',
  'lantern-hotsprings': '등불 온천 계곡',
  'starfall-summit': '별빛 천문대 정상',
  'observatory-dome': '별빛 천문대 돔 (실내)',
};

type ChronicleStoryPanelProps = {
  chronicleState: ChronicleState;
};

export function ChronicleStoryPanel({ chronicleState }: ChronicleStoryPanelProps) {
  const objective = getChronicleObjective(chronicleState);

  return (
    <section
      className="main-story-panel chronicle-story-panel"
      aria-labelledby="chronicle-story-title"
      data-chronicle-story={chronicleState.chapter}
    >
      <header>
        <i className="chronicle-crest-badge" aria-hidden="true">
          <Compass aria-hidden="true" />
        </i>
        <div>
          <span>EASTERN CHRONICLE · {objective.eyebrow}</span>
          <h3 id="chronicle-story-title">{objective.title}</h3>
          <small>{chronicleState.completed ? '모든 메아리 완성' : objective.targetLabel}</small>
        </div>
        <b>{chronicleState.echoes.length}/3</b>
      </header>

      <div className="story-seal-track" aria-label="동쪽 변경 메아리">
        {CHRONICLE_ECHO_IDS.map((echoId) => {
          const acquired = chronicleState.echoes.includes(echoId);
          const EchoIcon = echoId === 'wind' ? Wind : echoId === 'spring' ? Waves : Sparkles;
          return (
            <span
              key={echoId}
              className={acquired ? 'is-acquired' : 'is-locked'}
              title={CHRONICLE_ECHO_INFO[echoId].label}
            >
              <EchoIcon aria-hidden="true" />
              <small>{CHRONICLE_ECHO_INFO[echoId].label.replace('의 메아리', '')}</small>
              {!acquired && <LockKeyhole aria-hidden="true" />}
            </span>
          );
        })}
      </div>

      <ol className="story-objective-list">
        {objective.steps.map((step) => (
          <li key={step.id} className={step.done ? 'is-complete' : ''}>
            <i>{step.done ? <Check aria-hidden="true" /> : <span />}</i>
            <p>
              <strong>{step.label}</strong>
              <small>{step.done ? '완료' : '진행 중'}</small>
            </p>
          </li>
        ))}
      </ol>

      <footer data-chronicle-destination={objective.targetArea}>
        <MapPin aria-hidden="true" />
        <p>
          <span>NEXT DESTINATION</span>
          <strong>{areaKoreanLabels[objective.targetArea] ?? objective.targetLabel}</strong>
        </p>
        <small>{chronicleState.completed ? 'COMPLETE' : 'EXPLORE'}</small>
      </footer>
    </section>
  );
}
