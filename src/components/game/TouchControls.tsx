import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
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
  const [held, setHeld] = useState<MovementDirection | null>(null);
  const heading = useRef<MovementDirection | null>(null);
  const callbacks = useRef({ onMove, onStop });
  callbacks.current = { onMove, onStop };
  const stop = useCallback(() => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    pointer.current = null;
    heading.current = null;
    setHeld(null);
    callbacks.current.onStop();
  }, []);

  const start = (event: PointerEvent<HTMLButtonElement>, direction: MovementDirection) => {
    if (disabled || pointer.current !== null) return;
    event.preventDefault();
    stop();
    pointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    heading.current = direction;
    setHeld(direction);
    callbacks.current.onMove(direction);
    timer.current = window.setInterval(() => {
      if (heading.current) callbacks.current.onMove(heading.current);
    }, MOVE_INTERVAL_MS);
  };
  const steer = (event: PointerEvent<HTMLButtonElement>) => {
    if (pointer.current !== event.pointerId) return;
    // Capture stays on the first arrow. Slide to another without lifting the
    // thumb or restarting the movement cadence on every pointer event.
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-direction]');
    if (!target || target.parentElement !== event.currentTarget.parentElement) return;
    const next = directions.find(item => item.direction === target.getAttribute('data-direction'));
    if (!next || next.direction === heading.current) return;
    heading.current = next.direction;
    setHeld(next.direction);
  };
  const release = (event: PointerEvent<HTMLButtonElement>) => {
    if (pointer.current === event.pointerId) stop();
  };

  useEffect(() => { if (disabled) stop(); }, [disabled, stop]);
  useEffect(() => {
    window.addEventListener('blur', stop);
    window.addEventListener('pagehide', stop);
    window.addEventListener('resize', stop);
    document.addEventListener('visibilitychange', stop);
    return () => {
      window.removeEventListener('blur', stop);
      window.removeEventListener('pagehide', stop);
      window.removeEventListener('resize', stop);
      document.removeEventListener('visibilitychange', stop);
      if (timer.current !== null) window.clearInterval(timer.current);
    };
  }, [stop]);

  return (
    <nav className="touch-pad" aria-label="Mobile game controls" data-touch-controls="held-dpad">
      <div className="touch-directions">
        {directions.map(({ direction, symbol, label, diagonal, diagonalLabel }) => (
          <Button key={direction} control="direction" variant="secondary" size="icon" data-direction={direction} aria-label={isometric ? diagonalLabel : label} disabled={disabled}
            data-held={held === direction} onPointerMove={steer}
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
