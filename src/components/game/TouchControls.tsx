import { useCallback, useEffect, useRef, type PointerEvent } from 'react';
import { MOVE_INTERVAL_MS, type MovementDirection } from '../../game/movementInput';
import { Button } from '../ui/button';

type Props = {
  disabled: boolean;
  isometric?: boolean;
  actionDisabled?: boolean;
  actionLabel: string;
  onMove: (direction: MovementDirection) => void;
  onStop: () => void;
  onInteract: () => void;
};

const directions = [
  { direction: 'up', symbol: '↑', label: '위로 이동', diagonal: '↗', diagonalLabel: '오른쪽 위로 이동' },
  { direction: 'left', symbol: '←', label: '왼쪽으로 이동', diagonal: '↖', diagonalLabel: '왼쪽 위로 이동' },
  { direction: 'right', symbol: '→', label: '오른쪽으로 이동', diagonal: '↘', diagonalLabel: '오른쪽 아래로 이동' },
  { direction: 'down', symbol: '↓', label: '아래로 이동', diagonal: '↙', diagonalLabel: '왼쪽 아래로 이동' },
] as const;

export function TouchControls({ disabled, isometric = false, actionDisabled = disabled, actionLabel, onMove, onStop, onInteract }: Props) {
  const timer = useRef<number | null>(null);
  const pointer = useRef<number | null>(null);
  const callbacks = useRef({ onMove, onStop });
  callbacks.current = { onMove, onStop };
  const stop = useCallback(() => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    pointer.current = null;
    callbacks.current.onStop();
  }, []);

  const start = (event: PointerEvent<HTMLButtonElement>, direction: MovementDirection) => {
    if (disabled) return;
    event.preventDefault();
    stop();
    pointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    callbacks.current.onMove(direction);
    timer.current = window.setInterval(() => callbacks.current.onMove(direction), MOVE_INTERVAL_MS);
  };
  const release = (event: PointerEvent<HTMLButtonElement>) => {
    if (pointer.current === event.pointerId) stop();
  };

  useEffect(() => { if (disabled) stop(); }, [disabled, stop]);
  useEffect(() => {
    window.addEventListener('blur', stop);
    window.addEventListener('pagehide', stop);
    window.addEventListener('resize', stop);
    return () => {
      window.removeEventListener('blur', stop);
      window.removeEventListener('pagehide', stop);
      window.removeEventListener('resize', stop);
      if (timer.current !== null) window.clearInterval(timer.current);
    };
  }, [stop]);

  return (
    <nav className="touch-pad" aria-label="Mobile game controls" data-touch-controls="held-dpad">
      <div className="touch-directions">
        {directions.map(({ direction, symbol, label, diagonal, diagonalLabel }) => (
          <Button key={direction} control="direction" variant="secondary" size="icon" data-direction={direction} aria-label={isometric ? diagonalLabel : label} disabled={disabled}
            onPointerDown={event => start(event, direction)} onPointerUp={release}
            onPointerCancel={release} onLostPointerCapture={release}
            onClick={event => {
              // Keyboard and assistive activation have no pointer-down event.
              if (event.detail !== 0 || disabled) return;
              stop();
              callbacks.current.onMove(direction);
              timer.current = window.setTimeout(stop, MOVE_INTERVAL_MS);
            }}>
            {isometric ? diagonal : symbol}
          </Button>
        ))}
      </div>
      <Button control="interact" data-action="interact" disabled={actionDisabled} aria-label={`E · ${actionLabel}`} onClick={onInteract}>
        <kbd>E</kbd><span>{actionLabel}</span>
      </Button>
    </nav>
  );
}
