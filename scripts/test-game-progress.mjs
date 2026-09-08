import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

// Load the real domain modules and their local dependencies without a browser.
const modules = new Map();
function loadGameModule(path) {
  const filename = resolve(path);
  if (filename.endsWith('villageExpansion.ts')) return { EXPANDED_VILLAGE_ENABLED: false };
  if (modules.has(filename)) return modules.get(filename).exports;
  const module = { exports: {} };
  modules.set(filename, module);
  const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: filename,
  }).outputText;
  new Function('module', 'exports', 'require', compiled)(
    module,
    module.exports,
    (specifier) => loadGameModule(resolve(dirname(filename), `${specifier}.ts`)),
  );
  return module.exports;
}

function withWindow(value, run) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, writable: true, value });
  try {
    return run();
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else delete globalThis.window;
  }
}

function createStorage(entries = []) {
  const values = new Map(entries);
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

const unavailableWindow = {
  get localStorage() { throw new DOMException('Storage access denied', 'SecurityError'); },
};
const progress = loadGameModule('src/game/gameProgress.ts');
const farm = loadGameModule('src/game/farmLoop.ts');
const fishing = loadGameModule('src/game/fishingLoop.ts');
const village = loadGameModule('src/game/villageLife.ts');
const economy = loadGameModule('src/game/economySystem.ts');
const shipping = loadGameModule('src/game/shippingLoop.ts');
const tools = loadGameModule('src/game/toolProgression.ts');

const legacy = progress.normalizeGameProgress({
  version: 1,
  questStage: 'inspect-server-barn',
  harvestCount: 3,
  journal: ['모스벨 농가', '모스벨 농가', 42],
});
assert(legacy.questStage === 'inspect-barn', 'Legacy quest stages must migrate to pure in-world IDs');
assert(legacy.harvestCount === 3, 'Quest harvest progress must survive migration');
assert(JSON.stringify(legacy.journal) === JSON.stringify(['모스벨 농가']), 'Journal entries must normalize and deduplicate');

const invalid = progress.normalizeGameProgress({ version: 1, questStage: 'unknown', harvestCount: 99 });
assert(invalid.questStage === 'not-started' && invalid.harvestCount === 3, 'Invalid progress must recover safely');

test('save detection preserves started-marker and legacy-domain save support', () => {
  const storage = createStorage();
  withWindow({ localStorage: storage }, () => {
    assert.equal(progress.hasSavedGame([farm.FARM_STORAGE_KEY]), false);
    storage.setItem(farm.FARM_STORAGE_KEY, '{}');
    assert.equal(progress.hasSavedGame([farm.FARM_STORAGE_KEY]), true);
    storage.removeItem(farm.FARM_STORAGE_KEY);
    progress.markGameStarted();
    assert.equal(storage.getItem(progress.GAME_STARTED_STORAGE_KEY), 'true');
    assert.equal(progress.hasSavedGame([]), true);
  });
});

test('save detection tolerates an unavailable getter and denied reads', () => {
  for (const value of [undefined, unavailableWindow, {
    localStorage: { getItem() { throw new DOMException('Read denied', 'SecurityError'); } },
  }]) {
    withWindow(value, () => assert.equal(progress.hasSavedGame([farm.FARM_STORAGE_KEY]), false));
  }
});

test('starting a session tolerates an unavailable getter and quota failures', () => {
  for (const value of [undefined, unavailableWindow, {
    localStorage: { setItem() { throw new DOMException('Storage full', 'QuotaExceededError'); } },
  }]) {
    withWindow(value, () => assert.doesNotThrow(() => progress.markGameStarted()));
  }
});

test('clearGameStorage removes only supplied game keys', () => {
  const storage = createStorage([
    [progress.GAME_STARTED_STORAGE_KEY, 'true'],
    [farm.FARM_STORAGE_KEY, 'old farm'],
    ['audio-preference', 'keep'],
  ]);
  withWindow({ localStorage: storage }, () => {
    progress.clearGameStorage([progress.GAME_STARTED_STORAGE_KEY, farm.FARM_STORAGE_KEY]);
    assert.equal(progress.hasSavedGame([farm.FARM_STORAGE_KEY]), false);
    assert.equal(storage.getItem('audio-preference'), 'keep');
  });
});

test('clearGameStorage continues after one key cannot be removed', () => {
  const storage = createStorage([['blocked', 'old'], ['removable', 'old'], ['unrelated', 'keep']]);
  const removeItem = storage.removeItem;
  storage.removeItem = (key) => {
    if (key === 'blocked') throw new DOMException('Removal denied', 'SecurityError');
    removeItem(key);
  };
  withWindow({ localStorage: storage }, () => progress.clearGameStorage(['blocked', 'removable']));
  assert.equal(storage.getItem('blocked'), 'old');
  assert.equal(storage.getItem('removable'), null);
  assert.equal(storage.getItem('unrelated'), 'keep');
});

test('clearGameStorage is safe without a browser or accessible storage', () => {
  for (const value of [undefined, unavailableWindow]) {
    withWindow(value, () => assert.doesNotThrow(() => progress.clearGameStorage(['save-a', 'save-b'])));
  }
});

const farmSave = farm.createInitialFarmState();
farmSave.inventory.potato = 3;
farmSave.qualityInventory.potato = { normal: 1, silver: 1, gold: 1 };
farmSave.firstHarvested = true;
const fishingSave = {
  ...fishing.createInitialFishingState(),
  inventory: { ...fishing.createInitialFishingState().inventory, carp: 2 },
  discovered: ['carp'], totalCaught: 2, firstCaught: true, lastCaught: 'carp',
};
const villageSave = {
  ...village.createInitialVillageLifeState(),
  products: { egg: 2, milk: 1, 'golden-egg': 0 }, discoveredProducts: ['egg', 'milk'],
};
const domains = [
  { name: 'progress', key: progress.GAME_PROGRESS_STORAGE_KEY, initial: progress.createInitialGameProgress, load: progress.loadGameProgress, persist: progress.persistGameProgress, state: legacy },
  { name: 'farm', key: farm.FARM_STORAGE_KEY, initial: farm.createInitialFarmState, load: farm.loadFarmState, persist: farm.persistFarmState, clear: farm.clearFarmState, state: farmSave },
  { name: 'fishing', key: fishing.FISHING_STORAGE_KEY, initial: fishing.createInitialFishingState, load: fishing.loadFishingState, persist: fishing.persistFishingState, clear: fishing.clearFishingState, state: fishingSave },
  { name: 'village', key: village.VILLAGE_LIFE_STORAGE_KEY, initial: village.createInitialVillageLifeState, load: village.loadVillageLifeState, persist: village.persistVillageLifeState, state: villageSave },
  { name: 'economy', key: economy.ECONOMY_STORAGE_KEY, initial: economy.createInitialEconomyState, load: economy.loadEconomyState, persist: economy.persistEconomyState, clear: economy.clearEconomyState, state: { ...economy.createInitialEconomyState(), gold: 720, feed: 8 } },
  { name: 'shipping', key: shipping.SHIPPING_STORAGE_KEY, initial: () => shipping.createInitialShippingState(4), load: () => shipping.loadShippingState(4), persist: shipping.persistShippingState, clear: () => shipping.clearShippingState(4), state: { ...shipping.createInitialShippingState(4), entries: { 'crop:potato:gold': 2, 'fish:carp': 1 } } },
  { name: 'tools', key: tools.TOOL_PROGRESSION_STORAGE_KEY, initial: tools.createInitialToolProgressionState, load: tools.loadToolProgressionState, persist: tools.persistToolProgressionState, clear: tools.clearToolProgressionState, state: { version: 1, levels: { 'watering-can': 1, 'fishing-rod': 0, pickaxe: 2 } } },
];

for (const domain of domains) {
  test(`${domain.name}: save and restore preserve the schema and earned progress`, () => {
    const storage = createStorage();
    withWindow({ localStorage: storage }, () => {
      domain.persist(domain.state);
      assert.equal(storage.getItem(domain.key), JSON.stringify(domain.state));
      assert.deepEqual(domain.load(), domain.state);
    });
  });

  test(`${domain.name}: unavailable storage does not interrupt the live session`, () => {
    for (const value of [undefined, unavailableWindow]) {
      withWindow(value, () => {
        assert.deepEqual(domain.load(), domain.initial());
        assert.doesNotThrow(() => domain.persist(domain.state));
      });
    }
  });

  test(`${domain.name}: denied reads fall back to the existing initial state`, () => {
    withWindow({
      localStorage: { getItem() { throw new DOMException('Read denied', 'SecurityError'); } },
    }, () => assert.deepEqual(domain.load(), domain.initial()));
  });

  test(`${domain.name}: quota failures preserve the previous save and in-memory inventory`, () => {
    const oldSave = JSON.stringify(domain.initial());
    const storage = createStorage([[domain.key, oldSave]]);
    storage.setItem = () => { throw new DOMException('Storage full', 'QuotaExceededError'); };
    const before = structuredClone(domain.state);
    withWindow({ localStorage: storage }, () => assert.doesNotThrow(() => domain.persist(domain.state)));
    assert.equal(storage.getItem(domain.key), oldSave);
    assert.deepEqual(domain.state, before);
  });

  if (domain.clear) {
    test(`${domain.name}: reset removes only its save and retains the existing reset defaults`, () => {
      const storage = createStorage([[domain.key, 'old'], ['unrelated', 'keep']]);
      withWindow({ localStorage: storage }, () => assert.deepEqual(domain.clear(), domain.initial()));
      assert.equal(storage.getItem(domain.key), null);
      assert.equal(storage.getItem('unrelated'), 'keep');
    });

    test(`${domain.name}: reset returns fresh state even if removal is denied`, () => {
      for (const value of [undefined, unavailableWindow, {
        localStorage: { removeItem() { throw new DOMException('Removal denied', 'SecurityError'); } },
      }]) {
        withWindow(value, () => assert.deepEqual(domain.clear(), domain.initial()));
      }
    });
  }
}
