import assert from 'node:assert/strict';
import { advanceDialoguePage, clampDialoguePage, getDialoguePage } from '../src/game/dialoguePaging.ts';

const lines = ['첫 문장', '두 번째 문장', '마지막 문장'];
assert.equal(clampDialoguePage(lines, -2), 0);
assert.equal(clampDialoguePage(lines, 99), 2);
assert.equal(getDialoguePage(lines, 1), '두 번째 문장');
assert.deepEqual(advanceDialoguePage(lines, 0), { page: 1, complete: false });
assert.deepEqual(advanceDialoguePage(lines, 2), { page: 2, complete: true });
assert.deepEqual(advanceDialoguePage([], 0), { page: 0, complete: true });
console.log('dialogue paging test passed: clamped single-page progression and explicit completion');
