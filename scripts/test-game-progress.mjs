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
const lateMarket = loadGameModule('src/game/lateMarket.ts');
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
assert(legacy.questStage === 'deliver-market', 'A legacy player who already harvested must be able to deliver immediately');
assert(legacy.harvestCount === 3, 'Quest harvest progress must survive migration');
assert(JSON.stringify(legacy.journal) === JSON.stringify(['모스벨 농가']), 'Journal entries must normalize and deduplicate');

const invalid = progress.normalizeGameProgress({ version: 1, questStage: 'unknown', harvestCount: 99 });
assert(invalid.questStage === 'not-started' && invalid.harvestCount === 3, 'Invalid progress must recover safely');

test('existing saves keep their two harvests or move directly from the old final errands to the market', () => {
  for (const [savedStage, count, expectedStage] of [
    ['harvest-project-crops', 2, 'harvest-village-crops'],
    ['harvest-village-crops', 2, 'harvest-village-crops'],
    ['inspect-barn', 3, 'deliver-market'],
    ['return-to-board', 3, 'deliver-market'],
    ['complete', 3, 'complete'],
  ]) {
    const oldSave = { version: 1, questStage: savedStage, harvestCount: count, journal: ['마을의 기록'] };
    const storage = createStorage([[progress.GAME_PROGRESS_STORAGE_KEY, JSON.stringify(oldSave)]]);
    withWindow({ localStorage: storage }, () => {
      const restored = progress.loadGameProgress();
      assert.equal(restored.questStage, expectedStage);
      assert.equal(restored.harvestCount, count);
      assert.deepEqual(restored.journal, oldSave.journal);
    });
  }
});

test('the late market begins at the sign on legacy completed saves and cannot start before delivery', () => {
  assert.equal(progress.normalizeGameProgress({ questStage: 'complete' }).lateMarketStage, 'sign');
  assert.equal(progress.normalizeGameProgress({ questStage: 'complete', lateMarketStage: 'unknown' }).lateMarketStage, 'sign');
  for (const quest of ['not-started', 'visit-seed-shop', 'harvest-village-crops', 'deliver-market']) {
    assert.equal(progress.normalizeGameProgress({ questStage: quest, lateMarketStage: 'complete' }).lateMarketStage, 'sign');
    for (const event of ['inspect-sign', 'talk-jun', 'visit-market']) {
      assert.equal(lateMarket.advanceLateMarket(quest, 'sign', event), 'sign');
      assert.deepEqual(lateMarket.getLateMarketDialogue(quest, 'sign', event), []);
    }
  }
});

test('each late market encounter advances once in order and survives saving without another delivery', () => {
  const oldSave = { version: 1, questStage: 'complete', harvestCount: 3, journal: ['첫 장날'], marketReceiptRequired: true };
  const farmSave = farm.createInitialFarmState();
  farmSave.marketDelivery = ['carrot', 'potato', 'potato'];
  farmSave.inventory.potato = 9;
  const storage = createStorage([
    [progress.GAME_PROGRESS_STORAGE_KEY, JSON.stringify(oldSave)],
    [farm.FARM_STORAGE_KEY, JSON.stringify(farmSave)],
  ]);
  withWindow({ localStorage: storage }, () => {
    let saved = progress.loadGameProgress();
    for (const [expected, event, next] of [
      ['sign', 'inspect-sign', 'jun'],
      ['jun', 'talk-jun', 'return'],
      ['return', 'visit-market', 'complete'],
    ]) {
      assert.equal(saved.lateMarketStage, expected);
      for (const other of ['inspect-sign', 'talk-jun', 'visit-market'].filter(candidate => candidate !== event)) {
        assert.equal(lateMarket.advanceLateMarket(saved.questStage, expected, other), expected);
      }
      const advanced = lateMarket.advanceLateMarket(saved.questStage, expected, event);
      assert.equal(advanced, next);
      assert.equal(lateMarket.advanceLateMarket(saved.questStage, advanced, event), next);
      progress.persistGameProgress({ ...saved, lateMarketStage: advanced });
      saved = progress.loadGameProgress();
      assert.deepEqual(saved, { ...oldSave, lateMarketStage: next });
    }
    for (const event of ['inspect-sign', 'talk-jun', 'visit-market']) {
      assert.equal(lateMarket.advanceLateMarket('complete', saved.lateMarketStage, event), 'complete');
    }
    assert.equal(storage.getItem(farm.FARM_STORAGE_KEY), JSON.stringify(farmSave));
    progress.clearGameStorage([progress.GAME_PROGRESS_STORAGE_KEY]);
    assert.equal(progress.loadGameProgress().lateMarketStage, 'sign');
  });
});

test('the sign indicates the red barn, Jun responds to his location, and the final sign can be reread', () => {
  const dialogue = (stage, event, place) => lateMarket.getLateMarketDialogue('complete', stage, event, place);
  const sign = dialogue('sign', 'inspect-sign');
  assert.equal(sign[0].speaker, '루미');
  assert.match(sign.map(line => line.text).join(' '), /세 갈래.*붉은 헛간/);
  assert.match(dialogue('jun', 'inspect-sign')[0].text, /준/);
  const junLines = ['barn', 'home', 'outside'].map(place => dialogue('jun', 'talk-jun', place));
  assert.ok(junLines.every(lines => lines.at(-1).speaker === '준'));
  assert.equal(new Set(junLines.map(lines => lines.at(-1).text)).size, 3);
  assert.deepEqual(dialogue('return', 'visit-market').map(line => line.speaker), ['하나', '준', '하나', '준']);
  assert.match(dialogue('complete', 'inspect-sign')[0].text, /세 갈래 발굽/);
  assert.deepEqual(dialogue('complete', 'visit-market'), []);
});

test('a market delivery preserves reserved crops, debits exactly three real units, and cannot be repeated after reload', () => {
  const state = farm.createInitialFarmState();
  state.inventory.potato = 2;
  state.inventory.carrot = 2;
  state.qualityInventory.potato = { normal: 1, silver: 1, gold: 0 };
  state.qualityInventory.carrot = { normal: 0, silver: 1, gold: 1 };
  const reserved = { 'crop:potato:normal': 1 };
  const delivered = farm.deliverMarketCrops(state, reserved);
  assert.ok(delivered);
  assert.deepEqual([...delivered.marketDelivery].sort(), ['carrot', 'carrot', 'potato']);
  assert.equal(delivered.inventory.potato, 1);
  assert.equal(delivered.inventory.carrot, 0);
  assert.deepEqual(delivered.qualityInventory.potato, { normal: 1, silver: 0, gold: 0 });
  assert.deepEqual(delivered.qualityInventory.carrot, { normal: 0, silver: 0, gold: 0 });
  assert.equal(state.inventory.potato, 2);
  assert.equal(state.inventory.carrot, 2);
  assert.equal(farm.deliverMarketCrops(state, { ...reserved, 'crop:carrot:gold': 1 }), null);
  withWindow({ localStorage: createStorage() }, () => {
    farm.persistFarmState(delivered);
    const restored = farm.loadFarmState();
    assert.deepEqual(restored.marketDelivery, delivered.marketDelivery);
    // A later harvest must remain available even if the player revisits a fully stocked stall.
    restored.inventory.carrot += 3;
    restored.qualityInventory.carrot.normal += 3;
    assert.equal(farm.deliverMarketCrops(restored), null);
    assert.equal(restored.inventory.carrot, 3);
  });
});

test('Hana uses one market potato the day after delivery, without changing the receipt or farm inventory', () => {
  const state = farm.normalizeFarmState({ version: 4, inventory: { potato: 5 } });
  const delivered = farm.deliverMarketCrops(state, {}, 8);
  assert.equal(delivered.marketDeliveryDay, 8);
  const receipt = ['potato', 'potato', 'potato'];
  const before = structuredClone(delivered);
  for (const day of [7, 8, 9, 9, 10, 40]) {
    assert.equal(farm.isPotatoSoupDay(delivered, day), day === 9);
    assert.deepEqual(farm.getMarketDisplayCrops(delivered, day), day < 9 ? receipt : ['potato', 'potato']);
  }
  assert.deepEqual(delivered, before);
  assert.equal(delivered.inventory.potato, 2);
  withWindow({ localStorage: createStorage() }, () => {
    farm.persistFarmState(delivered);
    const restored = farm.loadFarmState();
    assert.equal(farm.isPotatoSoupDay(restored, 9), true);
    farm.clearFarmState(restored.marketDelivery, restored.marketDeliveryDay);
    const reset = farm.loadFarmState();
    assert.deepEqual(reset.marketDelivery, receipt);
    assert.equal(reset.marketDeliveryDay, 8);
    assert.equal(farm.isPotatoSoupDay(reset, 10), false);
    assert.deepEqual(farm.getMarketDisplayCrops(reset, 10), ['potato', 'potato']);
    assert.equal(farm.deliverMarketCrops(restored, {}, 10), null);
  });
});

test('mixed displays keep their other crops and soup requires a real, dated potato delivery', () => {
  const mixed = ['carrot', 'potato', 'corn'];
  const saved = { version: 4, marketDelivery: mixed, marketDeliveryDay: 1 };
  const state = farm.normalizeFarmState(saved);
  assert.equal(farm.isPotatoSoupDay(state, 2), true);
  assert.deepEqual(farm.getMarketDisplayCrops(state, 2), ['carrot', 'corn']);
  const other = ['carrot', 'carrot', 'corn'];
  const noPotato = farm.normalizeFarmState({ ...saved, marketDelivery: other });
  assert.equal(farm.isPotatoSoupDay(noPotato, 2), false);
  assert.deepEqual(farm.getMarketDisplayCrops(noPotato, 2), other);
  for (const marketDeliveryDay of [undefined, null, 0, -1, 1.5, '1', Infinity]) {
    const undated = farm.normalizeFarmState({ ...saved, marketDeliveryDay });
    assert.equal(undated.marketDeliveryDay, undefined);
    assert.equal(farm.isPotatoSoupDay(undated, 2), false);
    assert.deepEqual(farm.getMarketDisplayCrops(undated, 2), mixed);
  }
  for (const marketDelivery of [undefined, [], ['potato'], ['potato', 'potato', 'unknown']]) {
    const invalid = farm.normalizeFarmState({ ...saved, marketDelivery });
    assert.equal(invalid.marketDeliveryDay, undefined);
    assert.equal(farm.isPotatoSoupDay(invalid, 2), false);
    assert.deepEqual(farm.getMarketDisplayCrops(invalid, 2), []);
  }
});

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
