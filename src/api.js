// Alle netwerkverzoeken. Uitsluitend open diensten zonder API-sleutel.
import { VENUE_TYPES, ACTIVITIES, haversine, normalizeVenue, normalizeActivity, dedupeVenues, normalizeEetVenue } from './core.js?v=7d6a76b9';

const PHOTON = 'https://photon.komoot.io';
const OSRM = profile => `https://routing.openstreetmap.de/routed-${profile}`;
const TRANSITOUS = 'https://api.transitous.org/api/v5/plan';
const EETNU = 'https://api.eet.nu/venues';
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

export class ApiError extends Error {}

/** Een dienst reageert niet of weigert. Noemt de dienst en de oorzaak, zodat een melding te herleiden is. */
export class ServiceError extends ApiError {
  constructor(service, cause) {
    const status = Number(/^HTTP (\d+)/.exec(cause?.message)?.[1]) || 0;
    const why = status === 429 ? 'is even te druk' : status ? `geeft een fout (${status})` : /Time-out/.test(cause?.message) ? 'reageert te traag' : 'is niet bereikbaar';
    super(`${service} ${why}. Probeer het over een minuut opnieuw.`);
    this.status = status;
    this.outage = !(status >= 400 && status < 500 && status !== 429); // storing, in plaats van een inhoudelijke weigering
  }
}

/** Het verzoek hoort bij een zoekopdracht die gestopt is. */
export class Cancelled extends Error {}
let work = new AbortController();
/** Breek alle lopende en wachtende verzoeken van de vorige zoekopdracht af, zodat de volgende er niet op hoeft te wachten. */
export function cancelPending() {
  work.abort(new Cancelled('Gestopt'));
  work = new AbortController();
}

async function fetchJSON(url, { timeout = 20000, signal, ...opts } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new ApiError('Time-out')), timeout);
  const stop = () => ctrl.abort(signal.reason);
  if (signal?.aborted) stop();
  signal?.addEventListener('abort', stop);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal });
    if (!res.ok) throw new ApiError(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});

/** Ophalen met nieuwe pogingen bij een hapering; een inhoudelijke weigering (4xx, behalve 429) proberen we niet opnieuw. */
export async function fetchRetry(service, url, { waits = [1500, 4000], signal = work.signal, ...opts } = {}) {
  for (let attempt = 0; ; attempt++) {
    try { return await fetchJSON(url, { ...opts, signal }); }
    catch (err) {
      if (signal?.aborted) throw signal.reason;
      const status = Number(/^HTTP (\d+)/.exec(err.message)?.[1]) || 0;
      const final = status >= 400 && status < 500 && status !== 429;
      if (final || attempt >= waits.length) throw new ServiceError(service, err);
      console.warn(`${service} faalde, nieuwe poging:`, err.message);
      await sleep(waits[attempt], signal);
    }
  }
}

/** Laat taken één voor één lopen, met minstens `gap` ms tussen de starts. */
export function makeQueue(gap) {
  let tail = Promise.resolve(), last = -Infinity;
  return (task, signal) => {
    const run = tail.then(async () => {
      signal?.throwIfAborted();
      const wait = last + gap - Date.now();
      if (wait > 0) await sleep(wait, signal);
      last = Date.now();
      return task();
    });
    tail = run.catch(() => {});
    return run;
  };
}

/** Laat hooguit `max` taken tegelijk lopen. */
export function makeLimiter(max) {
  let busy = 0;
  const waiting = [];
  return async (task, signal) => {
    if (busy >= max) await new Promise(r => waiting.push(r)); else busy++;
    try { signal?.throwIfAborted(); return await task(); }
    finally { if (waiting.length) waiting.shift()(); else busy--; } // plek doorgeven
  };
}

/* ── Adressen ── */
function photonLabel(p) {
  const street = [p.street, p.housenumber].filter(Boolean).join(' ');
  const place = p.city || p.town || p.village || p.locality || p.district;
  const title = p.name || street || place || 'Onbekende plek';
  const parts = [p.name && street && street !== p.name ? street : '', place && place !== title ? place : '', p.state && p.state !== title ? p.state : '', p.country];
  const subtitle = [...new Set(parts.filter(Boolean))].join(', ');
  // Korte naam voor in het invoerveld en in deelteksten: "Stationsplein 1, Utrecht" of "Zwolle".
  const label = place && place !== title ? `${title}, ${place}` : title;
  return { title, subtitle, label };
}

export async function geocode(q, bias, signal) {
  const p = new URLSearchParams({ q, limit: '8', bbox: '-11,34,32,71' }); // Europa
  if (bias) { p.set('lat', bias.lat); p.set('lon', bias.lon); }
  const data = await fetchJSON(`${PHOTON}/api/?${p}`, { signal, timeout: 8000 });
  const seen = new Set();
  return (data.features || []).map(f => ({
    lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], ...photonLabel(f.properties || {})
  })).filter(r => {
    const key = `${r.title}|${r.subtitle}`;
    return !seen.has(key) && seen.add(key);
  }).slice(0, 6);
}

export async function reverseGeocode(lat, lon) {
  const data = await fetchJSON(`${PHOTON}/reverse?lat=${lat}&lon=${lon}`, { timeout: 8000 });
  const f = data.features?.[0];
  if (!f) return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  return photonLabel(f.properties || {}).label;
}

/* ── Auto en fiets (OSRM) ── */
// De gratis routeserver wil niet meer dan ongeveer één verzoek per seconde; eerdere antwoorden bewaren we.
const osrmQueue = makeQueue(1000);
const osrmCache = new Map();
async function osrm(url, wanted = () => true, opts = {}) {
  if (osrmCache.has(url)) return osrmCache.get(url);
  const { signal } = work;
  const data = await osrmQueue(() => (wanted() ? fetchRetry('De routeserver', url, { timeout: 12000, signal, ...opts }) : null), signal);
  if (data) osrmCache.set(url, data);
  return data;
}

const coord = p => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`;

/** `wanted` false zodra het verzoek aan de beurt is? Dan slaan we het over en komt er null terug. */
export async function osrmRoute(profile, from, to, wanted, opts) {
  const url = `${OSRM(profile)}/route/v1/driving/${coord(from)};${coord(to)}?overview=full&geometries=geojson&annotations=duration`;
  const data = await osrm(url, wanted, opts);
  if (!data) return null;
  const route = data.routes?.[0];
  if (data.code !== 'Ok' || !route) throw new ApiError('Geen route gevonden tussen deze adressen.');
  return {
    duration: route.duration,
    coords: route.geometry.coordinates,
    durations: route.legs[0].annotation.duration
  };
}

/** Reistijden in seconden: resultaat[bron][bestemming], null als onbereikbaar. */
export async function osrmTable(profile, sources, destinations, opts) {
  const all = [...sources, ...destinations];
  const src = sources.map((_, i) => i).join(';');
  const dst = destinations.map((_, i) => i + sources.length).join(';');
  const url = `${OSRM(profile)}/table/v1/driving/${all.map(coord).join(';')}?sources=${src}&destinations=${dst}`;
  const data = await osrm(url, undefined, opts);
  if (data.code !== 'Ok') throw new ApiError('Reistijden berekenen mislukt.');
  return data.durations;
}

/* ── Openbaar vervoer (Transitous / MOTIS) ── */
async function transitOptions(from, to, when, arriveBy) {
  const p = new URLSearchParams({
    fromPlace: `${from.lat},${from.lon}`,
    toPlace: `${to.lat},${to.lon}`,
    time: when.toISOString(),
    arriveBy: String(arriveBy),
    numItineraries: '3'
  });
  const data = await fetchRetry('De OV-planner', `${TRANSITOUS}?${p}`, { timeout: 25000, waits: [2000] });
  return [...(data.itineraries || []), ...(data.direct || [])];
}

/** Snelste reis rond een tijdstip. */
export async function transitPlan(from, to, when, arriveBy = true) {
  const options = await transitOptions(from, to, when, arriveBy);
  if (!options.length) throw new ApiError('Geen OV-verbinding gevonden rond dit tijdstip.');
  return options.reduce((best, it) => (it.duration < best.duration ? it : best));
}

/** Reizen die uiterlijk om `until` aankomen, de laatste eerst van belang. */
export const transitBefore = (from, to, until) => transitOptions(from, to, until, true);

/* ── Overpass (OpenStreetMap-data) ── */
const overpassCache = new Map(); // zelfde vraag (bijv. na een andere wens) niet opnieuw ophalen

/**
 * De publieke Overpass-servers zijn soms kort overbelast. We proberen alle servers,
 * en doen daarna nog twee rondes met oplopende wachttijd.
 */
async function overpass(query, { onRetry, deadline = 45000, signal: stopped = work.signal } = {}) {
  if (overpassCache.has(query)) return overpassCache.get(query);
  const stop = Date.now() + deadline;
  for (const [round, wait] of [0, 3000, 8000].entries()) {
    if (wait) {
      if (Date.now() + wait > stop) break;
      onRetry?.(round, wait);
      await sleep(wait, stopped);
    }
    const left = () => stop - Date.now();
    if (left() < 1500) break;
    try {
      const data = await hedged(OVERPASS, 4000, (endpoint, signal) => (left() < 500 ? Promise.reject(new ApiError('Time-out')) : overpassJSON(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query),
        timeout: Math.min(15000, left()),
        signal: AbortSignal.any ? AbortSignal.any([signal, stopped]) : signal
      })));
      const elements = data.elements || [];
      overpassCache.set(query, elements);
      return elements;
    } catch (err) {
      if (stopped.aborted) throw stopped.reason;
      console.warn('Overpass faalde:', err.message);
    }
  }
  throw new ApiError('De kaartdatabase (OpenStreetMap/Overpass) is even overbelast. Probeer het over een minuut opnieuw.');
}

/** Overpass meldt een afgebroken zoekopdracht met status 200 en een opmerking; dat is geen (leeg) antwoord. */
async function overpassJSON(url, opts) {
  const data = await fetchJSON(url, opts);
  if (/runtime error|timed out|out of memory/i.test(data.remark || '')) throw new ApiError(data.remark);
  return data;
}

/** Vraag de eerste server; komt er na `gap` ms niets of faalt hij, dan ook de volgende. Het eerste antwoord wint. */
export function hedged(servers, gap, attempt) {
  return new Promise((resolve, reject) => {
    const ctrl = new AbortController();
    let i = 0, pending = 0, timer;
    const next = () => {
      clearTimeout(timer);
      if (i >= servers.length) { if (!pending) reject(new ApiError('Geen enkele server gaf antwoord')); return; }
      pending++;
      timer = setTimeout(next, gap);
      attempt(servers[i++], ctrl.signal).then(
        v => { clearTimeout(timer); resolve(v); ctrl.abort(); },
        () => { pending--; if (!ctrl.signal.aborted) next(); });
    };
    next();
  });
}

const around = (r, c) => `(around:${Math.round(r)},${c.lat.toFixed(5)},${c.lon.toFixed(5)})`;

/** Hotels, congrescentra en (dichter bij het centrum) horeca, met afritten en stations in de buurt (voor een zakelijke afspraak). */
export async function fetchBusiness(types, center, radius, opts) {
  const amenities = types.map(t => VENUE_TYPES[t].amenity).join('|');
  const a = around(radius, center), wide = around(radius + 2500, center);
  const query = `[out:json][timeout:25];(nwr["tourism"="hotel"]["name"]${a};nwr["amenity"="conference_centre"]["name"]${a};nwr["amenity"~"^(${amenities})$"]["name"]${around(Math.min(radius, 3000), center)};node["highway"="motorway_junction"]${wide};nwr["railway"="station"]["station"!~"subway|light_rail"]${wide};);out center tags;`;
  const elements = await overpass(query, opts);
  const point = el => ({ lat: el.lat ?? el.center?.lat, lon: el.lon ?? el.center?.lon });
  const isVenue = t => t && (t.tourism === 'hotel' || t.amenity) && !t.disused && t.access !== 'private';
  return {
    venues: dedupeVenues(elements.filter(el => isVenue(el.tags)).map(normalizeVenue).filter(Boolean)),
    junctions: elements.filter(el => el.tags?.highway === 'motorway_junction').map(point),
    stations: elements.filter(el => el.tags?.railway === 'station').map(point),
    playgrounds: [], petZoos: []
  };
}

/** Horeca plus speeltuinen en kinderboerderijen in de buurt (voor het kindvriendelijk-filter). */
export async function fetchVenues(types, center, radius, opts) {
  const amenities = [...new Set([...types].map(t => VENUE_TYPES[t].amenity))].sort().join('|');
  const a = around(radius, center);
  const kidsR = around(radius + 300, center);
  const query = `[out:json][timeout:25];(nwr["amenity"~"^(${amenities})$"]["name"]${a};nwr["leisure"="playground"]${kidsR};nwr["zoo"="petting_zoo"]${kidsR};);out center tags;`;
  const elements = await overpass(query, opts);
  const point = el => ({ lat: el.lat ?? el.center?.lat, lon: el.lon ?? el.center?.lon });
  return {
    venues: dedupeVenues(elements
      .filter(el => el.tags?.amenity && !el.tags.disused && el.tags.access !== 'private')
      .map(normalizeVenue)
      .filter(Boolean)),
    playgrounds: elements.filter(el => el.tags?.leisure === 'playground' && el.tags?.access !== 'private').map(point),
    petZoos: elements.filter(el => el.tags?.zoo === 'petting_zoo').map(point)
  };
}

/** Uitjes: dierentuinen, musea, speeltuinen en dergelijke, alleen met een naam. */
export async function fetchActivities(center, radius, opts) {
  const a = around(radius, center);
  const keys = [...new Set(ACTIVITIES.map(([k]) => k))];
  const parts = keys.map(k => `nwr["${k}"~"^(${ACTIVITIES.filter(x => x[0] === k).map(x => x[1]).join('|')})$"]["name"]${a};`).join('');
  const elements = await overpass(`[out:json][timeout:25];(${parts});out center tags;`, opts);
  return dedupeVenues(elements.map(normalizeActivity).filter(Boolean));
}

/* ── Plaatsen ── */
let placesPromise;
const BENELUX = c => c.lat > 49.4 && c.lat < 53.7 && c.lon > 2.4 && c.lon < 7.3;
const ABROAD = 8000; // meter
const kindFor = pop => (pop >= 60000 ? 'city' : pop >= 15000 ? 'town' : 'village');

/**
 * Steden en dorpen rond een punt. Binnen Nederland, België en Luxemburg uit de
 * meegeleverde lijst (snel, werkt ook als Overpass druk is); daarbuiten via Overpass.
 */
export async function fetchTowns(center, radius, opts) {
  if (BENELUX(center)) {
    placesPromise ??= fetchRetry('De plaatsenlijst', new URL('../data/places.json', import.meta.url), { signal: null }).catch(err => { placesPromise = null; throw err; });
    const { places } = await placesPromise;
    const all = places
      .map(([name, lat, lon, population]) => ({ name, lat, lon, population, kind: kindFor(population), dist: haversine(center, { lat, lon }) }));
    const near = all.filter(t => t.dist <= radius);
    // Ligt zelfs de dichtstbijzijnde plaats uit de lijst ver weg, dan zitten we over de grens: ook OpenStreetMap vragen.
    if (near.length && Math.min(...near.map(t => t.dist)) <= ABROAD) return near;
    try { return [...near, ...await osmTowns(center, radius, { deadline: 10000, ...opts })]; }
    catch (err) { if (near.length && !(err instanceof Cancelled)) return near; throw err; }
  }
  return osmTowns(center, radius, opts);
}

async function osmTowns(center, radius, opts) {
  const query = `[out:json][timeout:25];node["place"~"^(city|town)$"]["name"]${around(radius, center)};out tags;`;
  const elements = await overpass(query, opts);
  return elements.map(el => {
    const population = Number(String(el.tags.population || '').replace(/\D/g, '')) || 0;
    return { name: el.tags.name, lat: el.lat, lon: el.lon, population, kind: population ? kindFor(population) : el.tags.place };
  });
}

/** Voer async taken uit met een maximum aantal tegelijk (spaart de gratis diensten). */
export async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); }
  }));
  return out;
}

/* ── Eet.nu (beoordelingen en labels; bronvermelding verplicht) ── */
const eetCache = new Map();
const MAX_EET_PAGES = 4;
const eetLimiter = makeLimiter(4);
let eetFails = 0, eetPause = 0;
/** Eén verzoek aan Eet.nu: hooguit vier tegelijk, en na twee storingen op rij een halve minuut rust. */
function eetJSON(url, timeout) {
  const { signal } = work;
  return eetLimiter(async () => {
    if (Date.now() < eetPause) throw new ApiError('Eet.nu heeft even rust');
    try {
      const data = await fetchJSON(url, { timeout, signal, headers: { Accept: 'application/json' } });
      eetFails = 0;
      return data;
    } catch (err) {
      if (signal.aborted) throw signal.reason;
      if (new ServiceError('', err).outage && ++eetFails >= 2) { eetPause = Date.now() + 30000; eetFails = 0; }
      throw err;
    }
  }, signal);
}

/** Voor de tests: begin met schone caches. */
export function resetNetwork() {
  cancelPending();
  [osrmCache, overpassCache, eetCache, detailCache].forEach(c => c.clear());
  eetFails = eetPause = 0;
  placesPromise = null;
}

const detailCache = new Map();
/** Openingstijden, prijsklasse en labels van één zaak; null als dat niet lukt. */
export async function fetchDetail(id) {
  if (detailCache.has(id)) return detailCache.get(id);
  try {
    const d = await eetJSON(`${EETNU}/${id}`, 4000);
    detailCache.set(id, d);
    return d;
  } catch (err) {
    if (err instanceof Cancelled) throw err;
    return null;
  }
}

/**
 * Eet.nu-zaken rond een punt (hooguit 400), best beoordeeld eerst. Met `tag` (bijv. "terrace")
 * alleen zaken met dat label. Faalt stil: Eet.nu is een aanvulling, geen voorwaarde.
 */
export async function fetchEetnu(center, radius, tag = null) {
  const url = page => {
    const p = new URLSearchParams({
      geolocation: `${center.lat.toFixed(5)},${center.lon.toFixed(5)}`,
      max_distance: (radius / 1000).toFixed(1), // kilometers
      sort_by: 'rating',
      per_page: '100'
    });
    if (tag) p.set('tags', tag);
    if (page > 1) p.set('page', page);
    return `${EETNU}?${p}`;
  };
  if (eetCache.has(url(1))) return eetCache.get(url(1));
  const get = page => eetJSON(url(page), 8000);
  try {
    const first = await get(1);
    // Een stad heeft er al snel meer dan honderd; zonder de rest missen we zaken én herkennen we afhaalzaken niet.
    const pages = Math.min(MAX_EET_PAGES, first.pagination?.total_pages || 1);
    const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => get(i + 2).catch(err => { if (err instanceof Cancelled) throw err; return null; })));
    const list = [first, ...rest].flatMap(d => d?.results || []).map(normalizeEetVenue).filter(Boolean);
    if (!rest.includes(null)) eetCache.set(url(1), list);
    return list;
  } catch (err) {
    if (err instanceof Cancelled) throw err;
    throw new ServiceError('Eet.nu', err);
  }
}
