import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../src/core.js';
import * as api from '../src/api.js';

const { isOpenAt, passesFilters, decodeState, encodeState, rankTowns } = core;
const at = (d, t = '12:00') => new Date(`${d}T${t}:00`); // 2027-01-11 is een maandag

/* ── Openingstijden ── */
test('Eet.nu-openingstijden: dag 0 is maandag', () => {
  const s = core.eetHours([
    { day: 0, closed: true }, { day: 1, closed: false, lunch_from: '10:00', lunch_till: '14:00', dinner_from: '17:00', dinner_till: '22:00' },
    { day: 2, closed: false, dinner_from: '17:00' }, { day: 3, closed: false }, { day: 4, closed: false, dinner_from: '17:00', dinner_till: '01:00' }, { day: 5, closed: true }, { day: 6, closed: true }]);
  assert.equal(isOpenAt(s, at('2027-01-11', '18:00')), false);
  assert.equal(isOpenAt(s, at('2027-01-12', '18:00')), true);
  assert.equal(isOpenAt(s, at('2027-01-12', '15:00')), false);
  assert.equal(isOpenAt(s, at('2027-01-13', '18:00')), true);
  assert.equal(isOpenAt(s, at('2027-01-13', '22:30')), null, 'geen sluitingstijd bekend');
  assert.equal(isOpenAt(s, at('2027-01-14', '18:00')), null, 'open, maar tijden onbekend');
  assert.equal(isOpenAt(s, at('2027-01-16', '00:30')), true, 'na middernacht');
  assert.equal(core.eetHours([]), '');
  assert.equal(core.eetHours(null), '');
});

test('open einde: na vier uur onbekend in plaats van dicht', () => {
  assert.equal(isOpenAt('10:00+', at('2027-01-11', '13:00')), true);
  assert.equal(isOpenAt('10:00+', at('2027-01-11', '16:00')), null);
  assert.equal(isOpenAt('10:00+', at('2027-01-11', '09:00')), false);
});

test('komma voegt tijden toe, puntkomma vervangt', () => {
  const s = 'Mo-Fr 09:00-12:00, Mo-Fr 13:00-22:00';
  assert.equal(isOpenAt(s, at('2027-01-11', '10:00')), true);
  assert.equal(isOpenAt(s, at('2027-01-11', '12:30')), false);
  assert.equal(isOpenAt(s, at('2027-01-11', '14:00')), true);
  assert.equal(isOpenAt('Mo-Fr 09:00-12:00; Mo 13:00-22:00', at('2027-01-11', '10:00')), false);
});

test('feestdagen: PH off is dicht, zonder regel onbekend', () => {
  for (const d of ['2026-12-25', '2026-12-26', '2027-01-01', '2027-03-28', '2027-03-29', '2027-04-27', '2027-05-06', '2027-05-17']) assert.equal(core.isHoliday(at(d)), true, d);
  assert.equal(core.isHoliday(at('2027-01-11')), false);
  assert.equal(isOpenAt('Mo-Su 10:00-22:00; PH off', at('2026-12-25')), false);
  assert.equal(isOpenAt('Mo-Su 10:00-22:00; PH 11:00-15:00', at('2026-12-25')), true);
  assert.equal(isOpenAt('Mo-Su,PH 10:00-22:00', at('2026-12-25')), true);
  assert.equal(isOpenAt('Mo-Su 10:00-22:00', at('2026-12-25')), null);
  assert.equal(isOpenAt('24/7', at('2026-12-25')), true);
});

test('twee bronnen die elkaar tegenspreken: onbekend', () => {
  const when = at('2027-01-11');
  assert.equal(core.venueOpen({ openingHours: 'Mo 10:00-22:00', eetHours: '' }, when), true);
  assert.equal(core.venueOpen({ openingHours: '', eetHours: 'Mo off; Tu 10:00-12:00' }, when), false);
  assert.equal(core.venueOpen({ openingHours: 'Mo 10:00-22:00', eetHours: 'Mo off; Tu 10:00-12:00' }, when), null);
  assert.equal(core.venueOpen({ openingHours: '' }, when), null);
});

/* ── Details en wensen ── */
test('details van Eet.nu: tijden, prijs en kenmerken', () => {
  const v = core.applyDetail({ name: 'X', veg: false }, { status: 'active', opening_hours: [{ day: 0, closed: true }], prices: { price_range: '€€' }, tags: ['vegetarian', 'accessible', 'allows-dogs', 'glutenfree', 'halal', 'vegan', 'romantic', 'high-tea', 'terrace'] });
  assert.equal(v.price, '€€'); assert.equal(v.detailed, true); assert.equal(v.wheelchair, 'yes');
  for (const k of ['veg', 'vegan', 'glutenfree', 'halal', 'dogs', 'romantic', 'highTea', 'terrace']) assert.equal(v[k], true, k);
  assert.equal(core.applyDetail({ name: 'X' }, { status: 'closed' }).gone, true);
  assert.equal(core.applyDetail({ name: 'X' }, null).detailed, undefined);
});

const f = (...x) => new Set(x);
test('wensen: open, prijs, dieet, hond', () => {
  const mon = at('2027-01-11');
  assert.equal(passesFilters({ eetHours: 'Mo off; Tu 10:00-12:00' }, f('openOnly'), mon), false);
  assert.equal(passesFilters({ openingHours: '' }, f('openOnly'), mon), true);
  assert.equal(passesFilters({ price: '€€' }, f('price1'), mon), false);
  assert.equal(passesFilters({ price: '€€' }, f('price1', 'price2'), mon), true);
  assert.equal(passesFilters({ price: '€€€€' }, f('price3'), mon), true);
  assert.equal(passesFilters({ detailed: true }, f('price1'), mon), false, 'prijs opgezocht en onbekend');
  assert.equal(passesFilters({}, f('price1'), mon), true, 'nog niet opgezocht');
  for (const k of ['vegan', 'glutenfree', 'halal', 'dogs', 'romantic']) {
    assert.equal(passesFilters({}, f(k), mon), false, k);
    assert.equal(passesFilters({ [k]: true }, f(k), mon), true, k);
  }
  assert.equal(passesFilters({ gone: true }, f(), mon), false);
  assert.equal(passesFilters({}, f(), mon, { what: 'hightea' }), false);
  assert.equal(passesFilters({ highTea: true }, f(), mon, { what: 'hightea' }), true);
});

test('uitjes: kinderen vragen een speelplek of dieren, beoordeling telt niet', () => {
  const act = (tags, id = 1) => core.normalizeActivity({ type: 'node', id, lat: 52, lon: 5, tags });
  assert.equal(act({ leisure: 'playground' }), null, 'naamloos');
  const zoo = act({ tourism: 'zoo', name: 'Dierenpark' }), museum = act({ tourism: 'museum', name: 'Museum' }), play = act({ leisure: 'playground', name: 'Speelbos' });
  assert.equal(zoo.sub, 'Dierentuin'); assert.equal(museum.sub, 'Museum');
  const ok = (v, kids) => passesFilters(v, f('topRated', 'noChains', 'openOnly', 'price1'), at('2027-01-11'), { what: 'activity', kids });
  assert.deepEqual([ok(zoo, true), ok(museum, true), ok(play, true)], [true, false, true]);
  assert.deepEqual([ok(zoo, false), ok(museum, false), ok(play, false)], [true, true, false]);
});

/* ── Reistijdgrens ── */
test('reistijdgrens: plaatsen binnen de grens gaan voor, anders de kleinste overschrijding', () => {
  const t = (name, lat, times) => ({ name, lat, lon: 5, kind: 'city', times });
  const towns = [t('Eerlijk', 52, [60, 60]), t('Kort voor B', 52.5, [80, 40])];
  assert.equal(rankTowns(towns, 4)[0].name, 'Eerlijk');
  assert.equal(rankTowns(towns, 4, [null, 45])[0].name, 'Kort voor B');
  assert.equal(rankTowns(towns, 4, [null, 45])[0].over, 0);
  assert.equal(rankTowns(towns, 4, [null, 30])[0].over, 10);
});
test('reistijdgrens schuift het zoekgebied', () => {
  const a = { lat: 53.22, lon: 6.57 }, b = { lat: 51.92, lon: 4.48 };
  const free = core.groupCenter([a, b], ['car', 'car']), lim = core.groupCenter([a, b], ['car', 'car'], [null, 30]);
  assert.ok(core.haversine(b, lim) < 40000);
  assert.ok(core.haversine(b, lim) < core.haversine(b, free) / 2);
});

/* ── Links ── */
test('rare links zijn onschadelijk', () => {
  for (const h of ['o=constructor', 'o=toString', 'c=constructor', 'f=toString,constructor', 'm=__proto__', 'x=abc,-5,99999']) {
    const s = decodeState(h);
    assert.equal(s.occasion, null); assert.equal(s.who, null); assert.equal(s.filters?.size || 0, 0);
    assert.ok(s.limits.every(l => l === null), h);
  }
});
test('link bewaart reistijdgrens en stemlijst', () => {
  const p = (label, lat) => ({ lat, lon: 5, label });
  const base = { persons: [p('A', 52), p('B', 53)], modes: ['car', 'car'], occasion: 'dinner', filters: new Set() };
  const s = decodeState(encodeState({ ...base, limits: [null, 45], ballot: [{ name: 'Een, twee', lat: 52, lon: 5 }, { name: 'Drie', lat: 52.1, lon: 5 }] }));
  assert.deepEqual(s.limits, [null, 45]);
  assert.deepEqual(s.ballot.map(b => b.label), ['Een, twee', 'Drie']);
  assert.ok(!encodeState({ ...base, limits: [null, null] }).includes('x='));
  assert.deepEqual(decodeState('').ballot, []);
});
test('geen javascript:-links van Eet.nu', () => {
  const v = core.normalizeEetVenue({ id: 1, name: 'X', url: 'javascript:alert(1)', website_url: 'javascript:alert(1)', geolocation: { latitude: 52, longitude: 5 } });
  assert.equal(v.eetUrl, ''); assert.equal(v.website, '');
});

/* ── Netwerk ── */
const stub = async (fn, body) => { const real = globalThis.fetch; globalThis.fetch = fn; api.resetNetwork(); try { return await body(); } finally { globalThis.fetch = real; api.resetNetwork(); } };
const json = d => ({ ok: true, status: 200, json: async () => d });
const C = n => ({ lat: 52 + n / 100, lon: 5 });

test('Eet.nu: hooguit vier verzoeken tegelijk', async () => {
  let now = 0, most = 0;
  await stub(async () => { most = Math.max(most, ++now); await new Promise(r => setTimeout(r, 5)); now--; return json({ results: [], pagination: { total_pages: 4 } }); },
    () => Promise.all([1, 2, 3, 4, 5].map(n => api.fetchEetnu(C(n), 1500))));
  assert.equal(most, 4);
});
test('Eet.nu: na twee storingen op rij even geen verzoeken meer', async () => {
  let n = 0;
  await stub(async () => { n++; return { ok: false, status: 503 }; }, async () => {
    for (let i = 10; i < 16; i++) await assert.rejects(api.fetchEetnu(C(i), 1500), /^Error: Eet\.nu|Eet\.nu/);
  });
  assert.equal(n, 2);
});
test('Overpass: een time-out met status 200 is een storing, geen leeg antwoord', async () => {
  await stub(async () => json({ elements: [], remark: 'runtime error: Query timed out in "query" at line 1' }),
    () => assert.rejects(api.fetchVenues(['cafe'], C(30), 1500, { deadline: 2000 })));
});
test('stoppen breekt lopende en wachtende routeverzoeken af', async () => {
  let n = 0;
  await stub((_, { signal }) => { n++; return new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason))); }, async () => {
    const a = api.osrmTable('car', [C(40)], [C(41)]), b = api.osrmTable('car', [C(42)], [C(43)]);
    setTimeout(api.cancelPending, 20);
    const t = Date.now();
    const r = await Promise.allSettled([a, b]);
    assert.deepEqual(r.map(x => x.status), ['rejected', 'rejected']);
    assert.ok(Date.now() - t < 1500); assert.equal(n, 1);
  });
});
test('net over de grens: ook OpenStreetMap vragen als onze lijst daar niets heeft', async () => {
  await stub(async url => (String(url).includes('places.json') ? json({ places: [['Venlo', 51.37, 6.17, 60000]] })
    : json({ elements: [{ lat: 51.23, lon: 6.78, tags: { name: 'Düsseldorf', place: 'city', population: '600000' } }] })), async () => {
    assert.ok((await api.fetchTowns({ lat: 51.2, lon: 6.8 }, 20000)).some(t => t.name === 'Düsseldorf'));
  });
});
test('OV terug: de laatste reis van die nacht', () => {
  const it = s => ({ startTime: s });
  const after = new Date('2027-01-11T20:00:00Z');
  assert.equal(core.pickLast([it('2027-01-11T22:36:00Z'), it('2027-01-11T23:06:00Z'), it('2027-01-11T22:40:00Z')], after).toISOString(), '2027-01-11T23:06:00.000Z');
  assert.equal(core.pickLast([it('2027-01-11T19:00:00Z')], after), null, 'vertrekt al voor het einde van de afspraak');
  assert.deepEqual(core.nightEnd(new Date(2027, 0, 11, 18, 30)), new Date(2027, 0, 12, 4));
  assert.deepEqual(core.nightEnd(new Date(2027, 0, 12, 1, 0)), new Date(2027, 0, 12, 4));
});
test('OV: een inhoudelijke weigering is geen storing', async () => {
  for (const [status, outage] of [[400, false], [404, false], [429, true], [503, true]]) {
    const err = new api.ServiceError('OV', new Error(`HTTP ${status}`));
    assert.equal(err.outage, outage, String(status));
  }
  assert.equal(new api.ServiceError('OV', new Error('Time-out')).outage, true);
});
test('details van Eet.nu worden bewaard en falen stil', async () => {
  let n = 0;
  await stub(async () => { n++; return json({ id: 7, status: 'active' }); }, async () => {
    assert.equal((await api.fetchDetail(7)).id, 7); await api.fetchDetail(7);
  });
  assert.equal(n, 1);
  await stub(async () => ({ ok: false, status: 500 }), async () => assert.equal(await api.fetchDetail(8), null));
});
test('uitjes: alleen zaken met een naam, ontdubbeld', async () => {
  const e = (id, tags) => ({ type: 'node', id, lat: 52, lon: 5, tags });
  await stub(async () => json({ elements: [e(1, { tourism: 'zoo', name: 'Dierenpark' }), e(2, { tourism: 'zoo', name: 'Dierenpark' }), e(3, { leisure: 'playground' })] }),
    async () => assert.deepEqual((await api.fetchActivities({ lat: 52, lon: 5 }, 5000)).map(v => v.name), ['Dierenpark']));
});
