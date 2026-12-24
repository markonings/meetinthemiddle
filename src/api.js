// Alle netwerkverzoeken. Uitsluitend open diensten zonder API-sleutel.
import { VENUE_TYPES, normalizeVenue, dedupeVenues } from './core.js';

const PHOTON = 'https://photon.komoot.io';
const OSRM = profile => `https://routing.openstreetmap.de/routed-${profile}`;
const TRANSITOUS = 'https://api.transitous.org/api/v5/plan';
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

export class ApiError extends Error {}

async function fetchJSON(url, { timeout = 20000, signal, ...opts } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new ApiError('Time-out')), timeout);
  signal?.addEventListener('abort', () => ctrl.abort(signal.reason));
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal });
    if (!res.ok) throw new ApiError(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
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
const coord = p => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`;

export async function osrmRoute(profile, from, to) {
  const url = `${OSRM(profile)}/route/v1/driving/${coord(from)};${coord(to)}?overview=full&geometries=geojson&annotations=duration`;
  const data = await fetchJSON(url);
  const route = data.routes?.[0];
  if (data.code !== 'Ok' || !route) throw new ApiError('Geen route gevonden tussen deze adressen.');
  return {
    duration: route.duration,
    coords: route.geometry.coordinates,
    durations: route.legs[0].annotation.duration
  };
}

/** Reistijden in seconden: resultaat[bron][bestemming], null als onbereikbaar. */
export async function osrmTable(profile, sources, destinations) {
  const all = [...sources, ...destinations];
  const src = sources.map((_, i) => i).join(';');
  const dst = destinations.map((_, i) => i + sources.length).join(';');
  const url = `${OSRM(profile)}/table/v1/driving/${all.map(coord).join(';')}?sources=${src}&destinations=${dst}`;
  const data = await fetchJSON(url);
  if (data.code !== 'Ok') throw new ApiError('Reistijden berekenen mislukt.');
  return data.durations;
}

/* ── Openbaar vervoer (Transitous / MOTIS) ── */
export async function transitPlan(from, to, when, arriveBy = true) {
  const p = new URLSearchParams({
    fromPlace: `${from.lat},${from.lon}`,
    toPlace: `${to.lat},${to.lon}`,
    time: when.toISOString(),
    arriveBy: String(arriveBy),
    numItineraries: '3'
  });
  const data = await fetchJSON(`${TRANSITOUS}?${p}`, { timeout: 25000 });
  const options = [...(data.itineraries || []), ...(data.direct || [])];
  if (!options.length) throw new ApiError('Geen OV-verbinding gevonden rond dit tijdstip.');
  return options.reduce((best, it) => (it.duration < best.duration ? it : best));
}

/* ── Horeca (Overpass) ── */
const venueCache = new Map(); // zelfde zoekvraag (bijv. na een andere wens) niet opnieuw ophalen
const sleep = ms => new Promise(r => setTimeout(r, ms));

/**
 * De publieke Overpass-servers zijn soms kort overbelast. We proberen alle servers,
 * en doen daarna nog twee rondes met oplopende wachttijd.
 */
export async function fetchVenues(types, center, radius, { onRetry } = {}) {
  const amenities = [...types].map(t => VENUE_TYPES[t].amenity).sort().join('|');
  const query = `[out:json][timeout:25];nwr["amenity"~"^(${amenities})$"]["name"](around:${Math.round(radius)},${center.lat.toFixed(5)},${center.lon.toFixed(5)});out center tags;`;
  if (venueCache.has(query)) return venueCache.get(query);
  for (const [round, wait] of [0, 4000, 10000].entries()) {
    if (wait) { onRetry?.(round, wait); await sleep(wait); }
    for (const endpoint of OVERPASS) {
      try {
        const data = await fetchJSON(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(query),
          timeout: 30000
        });
        const venues = dedupeVenues((data.elements || [])
          .filter(el => !el.tags?.disused && el.tags?.access !== 'private')
          .map(normalizeVenue)
          .filter(Boolean));
        venueCache.set(query, venues);
        return venues;
      } catch (err) {
        console.warn(`Overpass ${endpoint} faalde:`, err.message);
      }
    }
  }
  throw new ApiError('De horecadatabase (OpenStreetMap/Overpass) is even overbelast. Probeer het over een minuut opnieuw.');
}
