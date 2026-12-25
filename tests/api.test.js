import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchRetry, makeQueue, ServiceError } from '../src/api.js';

const withFetch = async (replies, fn) => {
  const real = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => { const r = replies[Math.min(calls++, replies.length - 1)]; if (r instanceof Error) throw r; return { ok: r === 200, status: r, json: async () => ({ fine: true }) }; };
  try { return await fn(() => calls); } finally { globalThis.fetch = real; }
};
const opts = { waits: [1, 1] };

test('een hapering of 429 wordt opnieuw geprobeerd', async () => {
  await withFetch([new TypeError('Load failed'), 429, 200], async calls => {
    assert.deepEqual(await fetchRetry('De routeserver', 'x', opts), { fine: true });
    assert.equal(calls(), 3);
  });
});

test('blijft het misgaan, dan noemt de fout de dienst en de oorzaak', async () => {
  await withFetch([429], () => assert.rejects(fetchRetry('De routeserver', 'x', opts), e => e instanceof ServiceError && /^De routeserver is even te druk/.test(e.message)));
  await withFetch([new TypeError('Load failed')], () => assert.rejects(fetchRetry('De OV-planner', 'x', opts), /^ServiceError|De OV-planner is niet bereikbaar/));
  await withFetch([400], async calls => {
    await assert.rejects(fetchRetry('De routeserver', 'x', opts), /geeft een fout \(400\)/);
    assert.equal(calls(), 1);
  });
});

test('wachtrij: nooit twee tegelijk, met tussenpozen, en een fout blokkeert de rest niet', async () => {
  const q = makeQueue(30); const starts = []; let active = 0, most = 0;
  const job = fail => q(async () => { starts.push(Date.now()); most = Math.max(most, ++active); await new Promise(r => setTimeout(r, 5)); active--; if (fail) throw new Error('x'); return 'ok'; });
  const res = await Promise.allSettled([job(), job(true), job()]);
  assert.deepEqual(res.map(r => r.status), ['fulfilled', 'rejected', 'fulfilled']);
  assert.equal(most, 1);
  assert.ok(starts[2] - starts[0] >= 55);
});
