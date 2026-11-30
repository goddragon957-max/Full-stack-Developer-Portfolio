import { LATE_MARKET_SIGN } from '../../game/lateMarketVisuals';
import './lateMarketSign.css';

export function LateMarketSign({ side }: { side: keyof typeof LATE_MARKET_SIGN }) {
  return (
    <div
      className="late-market-sign-detail"
      data-late-market-sign={side}
      role="img"
      aria-label={side === 'back' ? '나무 팻말 뒷면에 삐뚤게 긁힌 세 갈래 발굽 그림' : '초록 새싹과 동전 옆에 값을 적는 칸이 있는 나무 팻말'}
    >
      <div className="late-market-sign-turn">
        <img src={LATE_MARKET_SIGN.front} className="late-market-sign-front" alt="" />
        <img src={LATE_MARKET_SIGN.back} className="late-market-sign-back" alt="" />
      </div>
    </div>
  );
}
