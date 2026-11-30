export function getPhaserScene(page) {
  return page.locator('[data-phaser-host]').evaluateHandle(host => {
    const fiberKey = Object.keys(host).find(key => key.startsWith('__reactFiber$'));
    for (let fiber = host[fiberKey]; fiber; fiber = fiber.return) {
      for (let hook = fiber.memoizedState; hook; hook = hook.next) {
        const game = hook.memoizedState?.current;
        if (game?.scene?.getScene && game.canvas) return game.scene.getScene('WorldScene');
      }
    }
    throw new Error('Cannot inspect the mounted Phaser world');
  });
}
