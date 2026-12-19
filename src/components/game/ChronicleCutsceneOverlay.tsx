import { Compass, X } from 'lucide-react';
import { NPC_WALK_SPRITES } from '../../game/animationCatalog';

export type ChronicleCutsceneData = {
  id: string;
  eyebrow: string;
  title: string;
  lines: string[];
  asset: string | null;
  isFinale: boolean;
};

type ChronicleCutsceneOverlayProps = {
  cutscene: ChronicleCutsceneData;
  onSkip: () => void;
};

export function ChronicleCutsceneOverlay({ cutscene, onSkip }: ChronicleCutsceneOverlayProps) {
  return (
    <section
      className={`story-cutscene chronicle-cutscene ${cutscene.isFinale ? 'story-cutscene-finale' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={cutscene.title}
      data-chronicle-cutscene={cutscene.id}
    >
      <button type="button" onClick={onSkip} aria-label="스토리 장면 건너뛰기" title="건너뛰기">
        <X aria-hidden="true" />
      </button>
      <div className="story-cutscene-stage" aria-hidden="true">
        <i className="story-season-light light-spring" />
        <i className="story-season-light light-summer" />
        <i className="story-season-light light-autumn" />
        <i className="story-season-light light-winter" />
        {cutscene.asset
          ? <img className="story-cutscene-art" src={cutscene.asset} alt="" />
          : <Compass className="story-cutscene-art" />}
        {cutscene.isFinale && (
          <div className="story-finale-cast">
            <img src="/assets/expansion-v1/npcs/theo/idle.png" alt="" />
            <img src="/assets/expansion-v1/npcs/mina/idle.png" alt="" />
            <img src="/assets/expansion-v1/npcs/gordon/idle.png" alt="" />
            <img src="/assets/expansion-v2/npcs/ellie/idle.png" alt="" />
            <img src="/assets/expansion-v2/npcs/sora/idle.png" alt="" />
            <img src="/assets/expansion-v2/npcs/kael/idle.png" alt="" />
            <img src={NPC_WALK_SPRITES.lumi.up[0]} alt="" />
          </div>
        )}
      </div>
      <div className="story-cutscene-copy">
        <span>{cutscene.eyebrow}</span>
        <strong>{cutscene.title}</strong>
        {cutscene.lines.map((line) => <p key={line}>{line}</p>)}
        <em>ESC / 클릭하여 닫기</em>
      </div>
    </section>
  );
}
