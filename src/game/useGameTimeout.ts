import { useLayoutEffect, useState } from 'react';

// One pending gameplay deadline. Preserve the player's remaining reaction time
// across background suspension, even when a callback schedules the next stage.
export function useGameTimeout() {
  const [timer] = useState(() => {
    let handle: number | undefined;
    let callback: (() => void) | undefined;
    let remaining = 0;
    let started = 0;
    let paused = false;

    function cancel() {
      window.clearTimeout(handle);
      handle = undefined;
      callback = undefined;
    }

    function start() {
      if (paused || !callback || handle !== undefined) return;
      started = performance.now();
      handle = window.setTimeout(() => {
        const run = callback;
        cancel();
        run?.();
      }, remaining);
    }

    return {
      cancel,
      schedule(run: () => void, delay: number) {
        cancel();
        callback = run;
        remaining = delay;
        start();
      },
      setPaused(value: boolean) {
        paused = value;
        if (paused && handle !== undefined) {
          remaining = Math.max(0, remaining - (performance.now() - started));
          window.clearTimeout(handle);
          handle = undefined;
        } else if (!paused) {
          start();
        }
      },
    };
  });

  useLayoutEffect(() => timer.cancel, [timer]);
  return timer;
}
