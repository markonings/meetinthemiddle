import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  timeMidpoint, transitHub, decodePolyline, parseOpeningHours, isOpenAt,
  sortVenues, dedupeVenues, encodeState, decodeState, normalizeVenue, passesFilters
} from '../src/core.js';

test('timeMidpoint volgt reistijd, niet afstand', () => {
  // Drie punten op een lijn; eerste stuk duurt 30 s, tweede 10 s → helft (20 s) ligt op 2/3 van het eerste stuk.
  const mid = timeMidpoint([[0, 0], [3, 0], [4, 0]], [30, 10]);
  assert.equal(mid.lat, 0);
  assert.ok(Math.abs(mid.lon - 2) < 1e-9);
});

test('transitHub kiest de halte rond de halve reistijd', () => {
  const t = m => new Date(Date.UTC(2026, 0, 1, 12, m)).toISOString();
  const it = {
    startTime: t(0), endTime: t(60),
    legs: [
      { mode: 'WALK' },
      { mode: 'RAIL', from: { name: 'A-stad', lat: 1, lon: 1, departure: t(5) },
        intermediateStops: [{ name: 'Tussen', lat: 2, lon: 2, arrival: t(20) }, { name: 'Midden', lat: 3, lon: 3, arrival: t(31), importance: 0.5 }],
        to: { name: 'B-stad', lat: 4, lon: 4, arrival: t(55) } }
    ]
  };
  assert.equal(transitHub(it).name, 'Midden');
});

test('decodePolyline (Google-voorbeeld)', () => {
  const pts = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@', 5);
  assert.deepEqual(pts.map(p => p.map(n => Math.round(n * 1000) / 1000)), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
});

test('openingstijden: gangbare notaties', () => {
  // 2026-12-26 is een zaterdag.
  const sat = (h, m = 0) => new Date(2026, 11, 26, h, m);
  assert.equal(isOpenAt('Mo-Fr 09:00-17:00; Sa 10:00-16:00; Su off', sat(12)), true);
  assert.equal(isOpenAt('Mo-Fr 09:00-17:00; Sa 10:00-16:00', sat(17)), false);
  assert.equal(isOpenAt('Mo-Fr 09:00-17:00', sat(12)), false);
  assert.equal(isOpenAt('24/7', sat(3)), true);
  assert.equal(isOpenAt('Tu-Su 11:00-14:30,17:00-22:00', sat(18)), true);
  assert.equal(isOpenAt('Tu-Su 11:00-14:30,17:00-22:00', sat(15)), false);
  // Over middernacht: vrijdag 20:00-02:00 → zaterdag 01:00 open.
  assert.equal(isOpenAt('Fr 20:00-02:00', sat(1)), true);
  assert.equal(isOpenAt('Mo-Th 10:00-18:00, Fr-Sa 10:00-23:00', sat(22)), true);
  assert.equal(isOpenAt('Mo-Su 10:00-22:00; PH off', sat(12)), true);
  assert.equal(isOpenAt('Sa,Su 12:00-18:00', sat(13)), true);
  assert.equal(isOpenAt('Fr-Mo 12:00-18:00', sat(13)), true);
  // Onbekend bij seizoenen, zonsondergang of onzin.
  assert.equal(isOpenAt('Apr-Sep Mo-Su 10:00-22:00', sat(12)), null);
  assert.equal(isOpenAt('sunset-23:00', sat(20)), null);
  assert.equal(isOpenAt('op afspraak', sat(12)), null);
  assert.equal(isOpenAt('', sat(12)), null);
  assert.equal(parseOpeningHours('Mo 10:00-12:00')[1].length, 0);
});

test('sortVenues: eerlijkst, snelst, dichtst bij', () => {
  const v = [
    { id: 1, diff: 2, total: 80, distToMid: 900 },
    { id: 2, diff: 10, total: 50, distToMid: 100 },
    { id: 3, diff: Infinity, total: Infinity, distToMid: 50, timeA: null, timeB: 5 }
  ].map(x => ({ timeA: 1, timeB: 1, ...x }));
  assert.deepEqual(sortVenues(v, 'fair').map(x => x.id), [1, 2, 3]);
  assert.deepEqual(sortVenues(v, 'fast').map(x => x.id), [2, 1, 3]);
  assert.deepEqual(sortVenues(v, 'distance').map(x => x.id), [3, 2, 1]);
});

test('zoekopdracht in de URL heen en terug', () => {
  const s = {
    a: { lat: 53.2194, lon: 6.5665, label: 'Groningen, Nederland' },
    b: { lat: 50.8514, lon: 5.691, label: 'Maastricht' },
    mode: 'transit', types: new Set(['cafe', 'pub']), filters: new Set(['terrace']), radius: 3000, when: '2026-12-27T19:00'
  };
  const back = decodeState('#' + encodeState(s));
  assert.equal(back.a.label, 'Groningen, Nederland');
  assert.equal(back.mode, 'transit');
  assert.deepEqual([...back.types], ['cafe', 'pub']);
  assert.deepEqual([...back.filters], ['terrace']);
  assert.equal(back.radius, 3000);
  assert.equal(back.when, '2026-12-27T19:00');
  // Ongeldige invoer wordt genegeerd.
  const bad = decodeState('#a=999,1,x&m=raket&t=casino&r=7');
  assert.equal(bad.a, null); assert.equal(bad.mode, null); assert.equal(bad.types.size, 0); assert.equal(bad.radius, null);
});

test('normalizeVenue en filters', () => {
  const v = normalizeVenue({ type: 'way', id: 5, center: { lat: 52, lon: 5 }, tags: { name: 'De Zon', amenity: 'cafe', outdoor_seating: 'yes', 'diet:vegetarian': 'yes', wheelchair: 'limited', 'addr:street': 'Markt', 'addr:housenumber': '1', 'addr:city': 'Utrecht' } });
  assert.equal(v.address, 'Markt 1, Utrecht');
  assert.equal(passesFilters(v, new Set(['terrace', 'veg']), new Date()), true);
  assert.equal(passesFilters(v, new Set(['wheelchair']), new Date()), false);
  assert.equal(normalizeVenue({ type: 'node', id: 1, lat: 1, lon: 1, tags: {} }), null);
});

test('dedupeVenues houdt de rijkste variant', () => {
  const a = { name: 'De Versnapering', lat: 52.5, lon: 5.4 };
  const b = { name: 'de versnapering ', lat: 52.5003, lon: 5.4, website: 'https://x.nl', address: 'Dijk 1' };
  const c = { name: 'De Versnapering', lat: 52.6, lon: 5.4 };
  const out = dedupeVenues([a, b, c]);
  assert.equal(out.length, 2);
  assert.equal(out[0].website, 'https://x.nl');
});
