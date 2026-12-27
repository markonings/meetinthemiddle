import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  timeMidpoint, transitHub, decodePolyline, parseOpeningHours, isOpenAt,
  sortVenues, dedupeVenues, encodeState, decodeState, normalizeVenue, passesFilters,
  fairness, rankTowns, qualityScore, kidSignals, buildIcs, mergeSources, normalizeEetVenue, adjustedRating, normName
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
  // 2027-01-09 is een gewone zaterdag.
  const sat = (h, m = 0) => new Date(2027, 0, 9, h, m);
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

test('sortVenues: aanbevolen, eerlijkst, snelst; onvolledig achteraan', () => {
  const v = [
    { id: 1, fair: fairness([40, 42]), rec: 5, distToMid: 900 },
    { id: 2, fair: fairness([30, 45]), rec: 9, distToMid: 100 },
    { id: 3, fair: null, rec: -Infinity, distToMid: 50 }
  ];
  assert.deepEqual(sortVenues(v, 'recommended').map(x => x.id), [2, 1, 3]);
  assert.deepEqual(sortVenues(v, 'fair').map(x => x.id), [1, 2, 3]);
  assert.deepEqual(sortVenues(v, 'fast').map(x => x.id), [1, 2, 3]);
});

test('rankTowns: kortste maximum wint, stad krijgt voorrang, geen dubbele plaatsen', () => {
  const towns = [
    { name: 'Dorp', kind: 'town', lat: 52.0, lon: 5.0, times: [50, 52] },
    { name: 'Stad', kind: 'city', lat: 52.3, lon: 5.3, times: [55, 56] },     // 56 - 12 bonus wint
    { name: 'Stad-Noord', kind: 'town', lat: 52.301, lon: 5.301, times: [54, 55] }, // te dichtbij Stad
    { name: 'Scheef', kind: 'city', lat: 51.5, lon: 4.5, times: [20, 90] },
    { name: 'Onbereikbaar', kind: 'city', lat: 50, lon: 4, times: [10, null] }
  ];
  assert.deepEqual(rankTowns(towns).map(t => t.name), ['Stad', 'Dorp', 'Scheef']);
});

test('qualityScore: goed beoordeeld gaat voor, keten weegt mee', () => {
  const base = { website: 'x', openingHours: 'x', cuisine: 'x', address: 'x' };
  const rated = { ...base, rating: 88, reviews: 40 };
  const unrated = { ...base, notable: true, description: 'x' };
  assert.ok(qualityScore(rated) > qualityScore(unrated));
  assert.ok(qualityScore(unrated) <= 5);
  assert.ok(qualityScore({ ...base, chain: true }) < qualityScore(base));
  // Eén review van 100 telt minder dan veertig van 88.
  assert.ok(adjustedRating({ rating: 100, reviews: 1 }) < adjustedRating(rated));
});

test('kidSignals: speeltuin, pannenkoeken en Eet.nu-labels', () => {
  const v = { lat: 52, lon: 5, pancake: true, eetId: 7 };
  const near = [{ lat: 52.001, lon: 5 }];
  assert.deepEqual(kidSignals(v, near, [], new Set([7])), ['Kindvriendelijk', 'Speeltuin vlakbij', 'Pannenkoeken']);
  assert.deepEqual(kidSignals({ lat: 52, lon: 5 }, [{ lat: 52.01, lon: 5 }]), []);
  const kidsOnly = { kids: [], kind: 'restaurant' };
  assert.equal(passesFilters(kidsOnly, new Set(), new Date(), { kids: true }), false);
  assert.equal(passesFilters({ kids: ['Speeltuin vlakbij'], kind: 'pub' }, new Set(), new Date(), { kids: true }), false);
  // Een speeltuin in de buurt zegt niets over de zaak zelf.
  assert.equal(passesFilters({ kids: ['Speeltuin vlakbij'], kind: 'cafe' }, new Set(), new Date(), { kids: true }), false);
  assert.equal(passesFilters({ kids: ['Speeltuin naast de deur'], kind: 'cafe' }, new Set(), new Date(), { kids: true }), true);
});

test('Eet.nu samenvoegen met OSM op kernnaam en afstand', () => {
  const osm = [{ id: 'node/1', name: 'Eetcafé De Kleine', lat: 52.5, lon: 6.08 }];
  const eet = [
    normalizeEetVenue({ id: 9, name: 'De Kleine', category: 'Dutch', rating: 84, counters: { reviews: 225 }, geolocation: { latitude: 52.5004, longitude: 6.0801 }, url: 'https://u' }),
    normalizeEetVenue({ id: 10, name: 'De Kleine', category: 'Dutch', rating: 70, counters: { reviews: 3 }, geolocation: { latitude: 52.6, longitude: 6.2 } }),
    normalizeEetVenue({ id: 11, name: 'Os en Peper', category: 'French', rating: 91, counters: { reviews: 28 }, geolocation: { latitude: 52.51, longitude: 6.09 } })
  ];
  const out = mergeSources(osm, eet);
  assert.equal(out.length, 3);
  assert.equal(out[0].rating, 84);
  assert.equal(out[0].eetUrl, 'https://u');
  assert.equal(normName('Grand Café de Kroon'), 'kroon');
  assert.equal(normalizeEetVenue({ id: 1, name: 'x', geolocation: {} }), null);
});

test('buildIcs maakt een geldig agenda-item', () => {
  const ics = buildIcs({ title: 'Koffie, bij X; ja', location: 'Markt 1, Utrecht', start: new Date(Date.UTC(2026, 11, 27, 18)), uid: 'a' });
  assert.match(ics, /DTSTART:20261227T180000Z/);
  assert.match(ics, /DTEND:20261227T200000Z/);
  assert.match(ics, /SUMMARY:Koffie\\, bij X\\; ja/);
  assert.ok(ics.includes('\r\n'));
});

test('zoekopdracht in de URL heen en terug, ook oude links', () => {
  const s = {
    persons: [{ lat: 53.2194, lon: 6.5665, label: 'Groningen, Nederland' }, { lat: 50.8514, lon: 5.691, label: 'Maastricht' }, null],
    modes: ['transit', 'transit', 'transit'], occasion: 'lunch', who: 'kids', filters: new Set(['terrace']), when: '2026-12-27T19:00', invite: true
  };
  const back = decodeState('#' + encodeState(s));
  assert.equal(back.persons.length, 3);
  assert.equal(back.persons[0].label, 'Groningen, Nederland');
  assert.equal(back.persons[2], null);
  assert.deepEqual(back.modes, ['transit', 'transit', 'transit']);
  assert.equal(back.occasion, 'lunch'); assert.equal(back.who, 'kids');
  assert.deepEqual([...back.filters], ['terrace']);
  assert.equal(back.when, '2026-12-27T19:00');
  assert.equal(back.invite, true);
  const old = decodeState('#a=52.1,5.1,Utrecht&b=51.9,4.5,Rotterdam&m=car');
  assert.equal(old.persons[1].label, 'Rotterdam');
  const bad = decodeState('#p=999,1,x&m=raket&o=casino');
  assert.equal(bad.persons[0], null); assert.equal(bad.modes, null); assert.equal(bad.occasion, null); assert.equal(bad.filters, null);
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

test('arcPoints: begint en eindigt op de punten en buigt naar het noorden', async () => {
  const { arcPoints } = await import('../src/core.js');
  const west = { lat: 52, lon: 4 }, east = { lat: 52, lon: 7 };
  for (const [a, b] of [[west, east], [east, west]]) {
    const pts = arcPoints(a, b);
    assert.deepEqual(pts[0], [a.lat, a.lon]);
    assert.deepEqual(pts.at(-1), [b.lat, b.lon]);
    assert.ok(pts[20][0] > 52);
  }
  assert.ok(arcPoints(west, west).flat().every(Number.isFinite));
});

test('zakelijk: hotel bij de afrit wint met de auto, hotel bij het station met OV', async () => {
  const { accessSignals, businessScore, normalizeVenue } = await import('../src/core.js');
  const at = (id, name, lat, tags = {}) => normalizeVenue({ type: 'node', id, lat, lon: 5, tags: { name, tourism: 'hotel', ...tags } });
  const junctions = [{ lat: 52.05, lon: 5 }], stations = [{ lat: 52.2, lon: 5 }];
  const valk = at(1, 'Van der Valk Hotel Voorbeeld', 52.055, { brand: 'Van der Valk', stars: '4' });
  const city = at(2, 'Stadshotel', 52.203);
  assert.equal(valk.kind, 'hotel');
  valk.access = accessSignals(valk, junctions, stations);
  city.access = accessSignals(city, junctions, stations);
  assert.deepEqual(valk.access, ['Snelweg vlakbij']);
  assert.deepEqual(city.access, ['Station op loopafstand']);
  assert.ok(businessScore(valk, ['car']) > businessScore(city, ['car']));
  assert.ok(businessScore({ ...city, stars: 4 }, ['transit']) > businessScore({ ...valk }, ['transit']));
  const room = at(3, 'Zalenhotel', 52.5, { conference_centre: 'yes' });
  assert.deepEqual(accessSignals(room, [], []), ['Vergaderzalen']);
});

test('zakelijk: ketens en hotels zonder cijfer mogen, slecht beoordeeld niet', () => {
  const filters = new Set(['topRated', 'noChains']), now = new Date();
  const ok = v => passesFilters({ kind: 'hotel', ...v }, filters, now, { business: true });
  assert.equal(ok({ chain: true }), true);
  assert.equal(ok({ rating: 50, reviews: 40 }), false);
  assert.equal(ok({ rating: 82, reviews: 40 }), true);
  assert.equal(passesFilters({ kind: 'hotel', chain: true }, filters, now), false); // andere gelegenheden: ongewijzigd
  // Voor een restaurant (geen hotel) gelden de gewone wensen, ook zakelijk.
  assert.equal(passesFilters({ kind: 'restaurant', chain: true }, filters, now, { business: true }), false);
});

test('wat en met wie: combineren, oude links, zonder kids', async () => {
  const { composeOccasion, OCCASIONS, COMPANY } = await import('../src/core.js');
  assert.deepEqual(Object.values(OCCASIONS).map(o => o.label), ['Ontbijt', 'Koffie', 'Lunch', 'High tea', 'Terras', 'Borrel', 'Diner', 'Cocktails', 'Uitje']);
  assert.deepEqual(Object.values(COMPANY).map(o => o.label), ['Zakelijk', 'Kidsproof', 'Zonder kids']);
  assert.equal(composeOccasion('dinner').title, 'Diner');
  assert.equal(composeOccasion('dinner', 'business').title, 'Zakelijk diner');
  assert.equal(composeOccasion('lunch', 'business').title, 'Zakelijke lunch');
  assert.ok(composeOccasion('coffee', 'kids').types.includes('ice_cream'));
  // Oude deellinks blijven werken.
  const old = o => { const s = decodeState(`o=${o}`); return [s.occasion, s.who]; };
  assert.deepEqual(old('food'), ['dinner', null]);
  assert.deepEqual(old('drinks'), ['drinks', null]);
  assert.deepEqual(old('kids'), ['lunch', 'kids']);
  assert.deepEqual(old('icecream'), ['coffee', null]);
  const adults = v => passesFilters(v, new Set(), new Date(), { adults: true });
  assert.equal(adults({ kind: 'restaurant', kids: ['Kindvriendelijk'] }), false);
  assert.equal(adults({ kind: 'restaurant', kids: ['Speeltuin vlakbij', 'Kinderstoel'] }), true);
});

test('Eet.nu-categorie: steakhouse is geen theehuis, rijsttafel geen ijs', async () => {
  const { OCCASIONS } = await import('../src/core.js');
  const kind = category => normalizeEetVenue({ id: 1, name: 'x', category, geolocation: { latitude: 52, longitude: 5 } }).kind;
  assert.equal(kind('Steakhouse'), 'restaurant');
  assert.equal(kind('Rijsttafel'), 'restaurant');
  assert.equal(kind('Ice cream'), 'ice_cream');
  assert.ok(OCCASIONS.dinner.eet.test('Steakhouse'));
  assert.ok(!OCCASIONS.coffee.eet.test('Steakhouse'));
  assert.ok(!OCCASIONS.dinner.eet.test('Lunchroom'));
});

test('ontbijt, terras en borrel', async () => {
  const { composeOccasion, normalizeVenue } = await import('../src/core.js');
  const nine = new Date(2026, 11, 26, 9, 0); // zaterdag
  const pass = (what, tags) => passesFilters(normalizeVenue({ type: 'node', id: 1, lat: 52, lon: 5, tags: { name: 'x', amenity: 'cafe', ...tags } }), new Set(), nine, { what });
  assert.equal(pass('breakfast', { opening_hours: 'Mo-Su 10:00-18:00' }), false);
  assert.equal(pass('breakfast', { opening_hours: 'Mo-Su 08:00-18:00' }), true);
  assert.equal(pass('breakfast', {}), true);
  assert.equal(pass('coffee', { opening_hours: 'Mo-Su 10:00-18:00' }), true);
  assert.equal(pass('terrace', {}), false);
  assert.equal(pass('terrace', { outdoor_seating: 'no' }), false);
  assert.equal(pass('terrace', { outdoor_seating: 'garden' }), true);
  assert.equal(pass('terrace', { amenity: 'biergarten' }), true);
  assert.ok(composeOccasion('drinks').types.includes('pub'));
  assert.ok(composeOccasion('drinks', 'kids').types.includes('cafe'));
  assert.equal(composeOccasion('drinks', 'business').title, 'Zakelijke borrel');
  assert.equal(composeOccasion('breakfast', 'business').title, 'Zakelijk ontbijt');
});

test('sortVenues: een zaak die dan dicht is komt nooit bovenaan', () => {
  const sat = new Date(2026, 11, 26, 19, 0);
  const v = [
    { id: 'dicht', fair: fairness([30, 30]), rec: 20, distToMid: 1, openingHours: 'Mo-Fr 09:00-22:00' },
    { id: 'open', fair: fairness([40, 42]), rec: 5, distToMid: 1, openingHours: 'Mo-Su 09:00-22:00' },
    { id: 'onbekend', fair: fairness([40, 44]), rec: 4, distToMid: 1, openingHours: '' }
  ];
  for (const mode of ['recommended', 'fair', 'fast']) assert.deepEqual(sortVenues(v, mode, sat).map(x => x.id), ['open', 'onbekend', 'dicht']);
});

test('deellink bewaart plaats en voorgestelde zaak', () => {
  const s = { persons: [null, null], modes: ['car', 'car'], occasion: 'dinner', filters: new Set(), when: '', town: { name: 'Zwolle', lat: 52.5, lon: 6.1 }, venue: { name: 'Café A, B & C', lat: 52.51, lon: 6.11 } };
  const back = decodeState(encodeState(s));
  assert.deepEqual([back.town.label, back.town.lat], ['Zwolle', 52.5]);
  assert.deepEqual([back.venue.label, back.venue.lon], ['Café A, B & C', 6.11]);
  assert.equal(decodeState('o=dinner').town, null);
});

test('vervoer per persoon: in de link, ook bij oude en kapotte links', () => {
  const p = [{ lat: 53.2, lon: 6.5, label: 'A' }, { lat: 51.9, lon: 4.4, label: 'B' }];
  const s = { persons: p, modes: ['car', 'transit'], occasion: 'dinner', filters: new Set(), when: '' };
  assert.deepEqual(decodeState(encodeState(s)).modes, ['car', 'transit']);
  assert.match(encodeState({ ...s, modes: ['bike', 'bike'] }), /m=bike&/);
  assert.deepEqual(decodeState('#p=53,6,A&p=52,5,B&p=51,5,C&m=transit').modes, ['transit', 'transit', 'transit']);
  assert.deepEqual(decodeState('#p=53,6,A&p=52,5,B&p=51,5,C&m=bike,raket').modes, ['bike', 'car', 'car']);
  assert.deepEqual(decodeState('#p=53,6,A&p=52,5,B&m=constructor').modes, null);
});

test('middelpunt schuift naar wie langzamer reist', async () => {
  const { splitFraction, weightedCenter, haversine } = await import('../src/core.js');
  assert.equal(splitFraction('car', 'car', 100000), 0.5);
  assert.equal(splitFraction('transit', 'transit', 100000), 0.5);
  assert.ok(splitFraction('bike', 'car', 100000) < 0.2);
  assert.ok(splitFraction('car', 'transit', 100000) > 0.5);
  assert.deepEqual(timeMidpoint([[0, 0], [10, 0]], [100], 0.2), { lat: 0, lon: 2 });
  const pts = [{ lat: 52, lon: 5 }, { lat: 52, lon: 6 }, { lat: 52.6, lon: 5.5 }];
  const same = weightedCenter(pts, ['car', 'car', 'car']);
  const d = pts.map(p => haversine(same, p));
  assert.ok(Math.max(...d) - Math.min(...d) < 1500);
  const c = weightedCenter(pts, ['bike', 'car', 'car']);
  assert.ok(haversine(c, pts[0]) < haversine(c, pts[1]) / 3);
});

test('zakelijk: afrit telt voor de automobilist, station voor de OV-reiziger', async () => {
  const { businessScore } = await import('../src/core.js');
  const v = { kind: 'hotel', name: 'x', access: ['Snelweg vlakbij', 'Station op loopafstand'] };
  assert.ok(businessScore(v, ['car', 'transit']) > businessScore(v, ['car', 'car']));
  assert.ok(businessScore(v, ['car', 'transit']) > businessScore(v, ['transit', 'transit']));
});

test('afhaalzaken vallen af, ook als OpenStreetMap ze restaurant noemt', async () => {
  const { isTakeaway, normalizeVenue } = await import('../src/core.js');
  const osm = (tags) => normalizeVenue({ type: 'node', id: 1, lat: 52, lon: 5, tags: { name: 'Amigo', amenity: 'restaurant', ...tags } });
  const eet = normalizeEetVenue({ id: 9, name: 'Amigo', category: 'Takeaway', rating: 79, counters: { reviews: 45 }, geolocation: { latitude: 52, longitude: 5 } });
  assert.equal(isTakeaway(osm({})), false);
  assert.equal(isTakeaway(mergeSources([osm({})], [eet])[0]), true);
  assert.equal(isTakeaway(osm({ takeaway: 'only' })), true);
  assert.equal(isTakeaway(osm({ takeaway: 'yes' })), false);
  assert.equal(isTakeaway(osm({ cuisine: 'kebab' })), true);
  assert.equal(isTakeaway(osm({ cuisine: 'turkish;kebab' })), false);
  assert.equal(isTakeaway(osm({ name: 'Afhaalcentrum De Muur' })), true);
});

test('kidsproof: er moet een speelplek zijn', async () => {
  const { kidScore } = await import('../src/core.js');
  const pass = (kids, extra = {}, relaxRating = false) => passesFilters({ kind: 'restaurant', kids, ...extra }, new Set(relaxRating ? ['topRated'] : []), new Date(), { kids: true, relaxRating });
  assert.equal(pass(['Speeltuin vlakbij']), false);
  assert.equal(pass(['Kindvriendelijk', 'Kinderstoel', 'Pannenkoeken']), false);
  for (const play of ['Vermaak voor kinderen', 'Kinderhoek', 'Speeltuin naast de deur']) assert.equal(pass([play]), true);
  assert.equal(pass(['Kinderhoek'], { rating: 41, reviews: 22 }, true), false);
  assert.equal(pass(['Kinderhoek'], { rating: 70, reviews: 22 }, true), true);
  assert.ok(kidScore({ kids: ['Kinderhoek', 'Kinderstoel'] }) > kidScore({ kids: ['Kinderhoek'] }));
  const v = { lat: 52, lon: 5 };
  assert.deepEqual(kidSignals(v, [{ lat: 52.0004, lon: 5 }]), ['Speeltuin naast de deur']);
  assert.deepEqual(kidSignals(v, [{ lat: 52.001, lon: 5 }]), ['Speeltuin vlakbij']);
});

test('bekende ketens uit Eet.nu worden herkend', () => {
  const chain = name => normalizeEetVenue({ id: 1, name, category: 'Lunchroom', geolocation: { latitude: 52, longitude: 5 } }).chain;
  assert.equal(chain('Subway'), true);
  assert.equal(chain('Bagels & Beans'), true);
  assert.equal(chain('De Berenkuil'), false);
});

test('walkEstimate: 1 km hemelsbreed is ruim een kwartier lopen', async () => {
  const { walkEstimate } = await import('../src/core.js');
  const min = walkEstimate({ lat: 52, lon: 5 }, { lat: 52.009, lon: 5 }) / 60;
  assert.ok(min > 15 && min < 18, String(min));
});

test('midden voor een groep: de langste reis zo kort mogelijk, ook bij gelijk vervoer', async () => {
  const { groupCenter, haversine } = await import('../src/core.js');
  // Vijf mensen in de Randstad en één in Maastricht.
  const pts = [[52.374, 4.89], [52.158, 4.493], [51.922, 4.479], [52.09, 5.122], [52.381, 4.637], [50.848, 5.689]].map(([lat, lon]) => ({ lat, lon }));
  const c = groupCenter(pts, pts.map(() => 'car'));
  const d = pts.map(p => haversine(c, p));
  assert.ok(Math.max(...d) < 100000, `verste reis ${Math.round(Math.max(...d) / 1000)} km`);
});

test('afhaalketens en snackzaken zijn altijd afhaal, cafés met een gelijkende naam niet', async () => {
  const { isTakeaway } = await import('../src/core.js');
  for (const name of ["Domino's", 'Domino’s Pizza Zwolle', 'New York Pizza', 'FEBO', 'Kwalitaria De Hoek', 'Snack Point', 'Patatzaak Jan', 'Frites Atelier']) {
    assert.equal(isTakeaway({ name, category: 'Pizza' }), true, name);
    assert.equal(isTakeaway({ name, cuisine: 'kebab, pizza' }), true, name);
  }
  for (const name of ['Café Domino', 'Domino', 'Restaurant New York', 'Pizzeria Napoli']) assert.equal(isTakeaway({ name, category: 'Pizza' }), false, name);
});

test('samenvoegen: elke zaak houdt zijn eigen cijfer', () => {
  const e = (id, name, rating, dlat, category = 'Dutch') => normalizeEetVenue({ id, name, category, rating, counters: { reviews: 50 }, geolocation: { latitude: 52.5 + dlat, longitude: 6 } });
  const osm = [{ id: 'node/1', name: 'Eetcafé De Markt', lat: 52.5, lon: 6 }];
  const rating = (list, name) => list.find(v => v.name === name)?.rating;
  for (const order of [l => l, l => [...l].reverse()]) {
    const a = mergeSources(osm, order([e(1, 'Eetcafé De Markt', 88, 0.0001), e(2, 'Marktzicht', 60, 0.0002)]));
    assert.equal(rating(a, 'Eetcafé De Markt'), 88);
    assert.equal(rating(a, 'Marktzicht'), 60);
    const b = mergeSources(osm, order([e(1, 'Eetcafé De Markt', 88, 0.0001), e(3, 'Cafetaria De Markt', 60, 0.0002, 'Snackbar')]));
    assert.equal(rating(b, 'Eetcafé De Markt'), 88);
    assert.equal(b.find(v => v.name === 'Eetcafé De Markt').category, 'Dutch');
  }
  // Los woord in een langere naam blijft dezelfde zaak; een stuk van een woord niet.
  assert.equal(mergeSources([{ id: 'n', name: 'Loetje aan de Haven', lat: 52.5, lon: 6 }], [e(4, 'Loetje', 80, 0.0001)]).length, 1);
  assert.equal(mergeSources([{ id: 'n', name: 'Marktzicht', lat: 52.5, lon: 6 }], [e(5, 'De Markt', 80, 0.0001)]).length, 2);
  // Twee vermeldingen van dezelfde zaak op Eet.nu geven geen dubbele kaart.
  assert.equal(mergeSources(osm, [e(1, 'Eetcafé De Markt', 88, 0.0001), e(6, 'Eetcafé De Markt', 70, 0.0002)]).length, 1);
});
