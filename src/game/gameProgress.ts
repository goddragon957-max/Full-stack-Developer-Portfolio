import { FIRST_QUEST_ORDER, type GameQuestStage } from './questGuide';
import { normalizeLateMarketStage, type LateMarketStage } from './lateMarket';
export type { GameQuestStage } from './questGuide';

export type GameProgress = {
  version: 1;
  questStage: GameQuestStage;
  lateMarketStage: LateMarketStage;
  harvestCount: number;
  journal: string[];
  // New completions are backed by the receipt saved with the inventory debit.
  marketReceiptRequired?: true;
};

export const GAME_PROGRESS_STORAGE_KEY = 'mossbell-progress-v1';
export const GAME_STARTED_STORAGE_KEY = 'mossbell-started-v1';

const LEGACY_QUEST_STAGES = new Map<string, GameQuestStage>([
  ['visit-workshop', 'visit-seed-shop'],
  ['harvest-project-crops', 'harvest-village-crops'],
  ['inspect-server-barn', 'deliver-market'],
  ['inspect-barn', 'deliver-market'],
  ['return-to-board', 'deliver-market'],
]);

export function createInitialGameProgress(): GameProgress {
  return { version: 1, questStage: 'not-started', lateMarketStage: 'sign', harvestCount: 0, journal: [] };
}

export function normalizeGameProgress(value: unknown): GameProgress {
  const initial = createInitialGameProgress();
  if (!value || typeof value !== 'object') return initial;
  const candidate = value as Partial<GameProgress>;
  const savedStage = String(candidate.questStage ?? '');
  const mappedStage = FIRST_QUEST_ORDER.includes(savedStage as GameQuestStage)
    ? savedStage as GameQuestStage
    : LEGACY_QUEST_STAGES.get(savedStage) ?? initial.questStage;
  const harvestCount = Math.max(0, Math.min(3, Math.floor(Number(candidate.harvestCount) || 0)));
  const questStage = mappedStage === 'harvest-village-crops' && harvestCount === 3 ? 'deliver-market' : mappedStage;
  const journal = Array.isArray(candidate.journal)
    ? [...new Set(candidate.journal.filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0))]
    : [];
  return {
    version: 1,
    questStage,
    lateMarketStage: normalizeLateMarketStage(candidate.lateMarketStage, questStage),
    harvestCount: questStage === 'deliver-market' || questStage === 'complete' ? 3 : harvestCount,
    journal,
    ...(questStage === 'complete' && candidate.marketReceiptRequired === true ? { marketReceiptRequired: true } : {}),
  };
}

export function loadGameProgress(): GameProgress {
  if (typeof window === 'undefined') return createInitialGameProgress();
  try {
    const saved = window.localStorage.getItem(GAME_PROGRESS_STORAGE_KEY);
    return saved ? normalizeGameProgress(JSON.parse(saved)) : createInitialGameProgress();
  } catch {
    return createInitialGameProgress();
  }
}

export function persistGameProgress(progress: GameProgress) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GAME_PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Progress persistence never blocks the current play session.
  }
}

export function markGameStarted() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GAME_STARTED_STORAGE_KEY, 'true');
  } catch {
    // Starting the current session does not depend on saving its marker.
  }
}

export function hasSavedGame(storageKeys: string[]) {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(GAME_STARTED_STORAGE_KEY) === 'true'
      || storageKeys.some((key) => window.localStorage.getItem(key) !== null);
  } catch {
    return false;
  }
}

export function clearGameStorage(storageKeys: string[]) {
  if (typeof window === 'undefined') return;
  for (const key of storageKeys) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Keep clearing the remaining game saves if one removal fails.
    }
  }
}
