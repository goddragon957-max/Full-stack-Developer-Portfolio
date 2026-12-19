import { LATE_MARKET_SIGN } from '../../game/lateMarketVisuals';
import type { CSSProperties } from 'react';
import './lateMarketSign.css';

type SignProps = {
  side: keyof typeof LATE_MARKET_SIGN;
  anchor?: { x: number; y: number; width: number };
  inspecting: boolean;
  onAction?: () => void;
};

export function LateMarketSign({ side, anchor, inspecting, onAction }: SignProps) {
  const style = anchor && {
    '--sign-x': `${anchor.x}px`, '--sign-y': `${anchor.y}px`, '--native-width': `${anchor.width}px`,
  } as CSSProperties;
  const description = side === 'back' ? '나무 팻말 뒷면에 삐뚤게 긁힌 세 갈래 발굽 그림' : '새싹과 동전이 그려진 나무 팻말';
  const board = <span className="late-market-sign-turn">
    <img src={LATE_MARKET_SIGN.front} className="late-market-sign-front" alt="" />
    <img src={LATE_MARKET_SIGN.back} className="late-market-sign-back" alt="" />
  </span>;
  return <div className={`late-market-sign-detail${anchor ? ' is-anchored' : ''}${inspecting ? ' is-held' : ' is-hanging'}`}
    style={style} data-late-market-sign={inspecting ? side : undefined} data-market-sign-side={side}>
    {onAction ? <button type="button" className="late-market-sign-action" onClick={onAction}
      aria-label={inspecting ? '나무 팻말 뒤집기' : '가판대 팻말 살펴보기'}>{board}</button>
      : <span role="img" aria-label={description}>{board}</span>}
  </div>;
}
