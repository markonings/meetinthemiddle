import test from 'node:test';
import assert from 'node:assert/strict';
import { outdated, expected } from '../scripts/versie.mjs';

test('versienummers kloppen met de inhoud (anders: npm run versie)', () => {
  assert.deepEqual(outdated(), []);
  const all = expected().map(([, s]) => s).join('\n');
  assert.equal((all.match(/\?v=[0-9a-f]{8}/g) || []).length, 6); // stijl, app, en vier imports
});
