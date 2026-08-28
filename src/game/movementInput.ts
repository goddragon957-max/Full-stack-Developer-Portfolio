export type MovementDirection = 'up' | 'down' | 'left' | 'right';

export type HeldMovementKey = {
  code: string;
  direction: MovementDirection;
};

// A shared cadence keeps DOM and Phaser movement visually and logically aligned.
export const MOVE_INTERVAL_MS = 140;

export function shouldUseNativeKeyboard(code: string, target: { tagName?: string; isContentEditable?: boolean } | null): boolean {
  const tag = target?.tagName?.toUpperCase();
  return Boolean(target?.isContentEditable || (tag && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag))
    || (tag === 'BUTTON' && (code === 'Space' || code === 'Enter')));
}

export function pressMovementKey(
  keys: readonly HeldMovementKey[],
  key: HeldMovementKey,
  isRepeat = false,
) {
  if (isRepeat || keys.some((item) => item.code === key.code)) return [...keys];
  return [...keys, key];
}

export function releaseMovementKey(keys: readonly HeldMovementKey[], code: string) {
  return keys.filter((item) => item.code !== code);
}

export type MovementKeyRelease = {
  keys: HeldMovementKey[];
  activeDirection: MovementDirection | undefined;
  shouldMoveImmediately: boolean;
};

export function resolveMovementKeyRelease(
  keys: readonly HeldMovementKey[],
  code: string,
): MovementKeyRelease {
  const releasedKey = keys.find((item) => item.code === code);
  const remainingKeys = releaseMovementKey(keys, code);
  const activeDirection = getActiveMovementDirection(remainingKeys);

  return {
    keys: remainingKeys,
    activeDirection,
    shouldMoveImmediately:
      keys[keys.length - 1]?.code === code
      && activeDirection !== undefined
      && activeDirection !== releasedKey?.direction,
  };
}

export function getActiveMovementDirection(keys: readonly HeldMovementKey[]) {
  return keys[keys.length - 1]?.direction;
}

export function isMoveStepDue(time: number, lastMoveAt: number) {
  return time - lastMoveAt >= MOVE_INTERVAL_MS;
}
