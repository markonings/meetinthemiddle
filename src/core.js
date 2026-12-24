// Pure functies zonder DOM of netwerk, zodat ze met `node --test` te testen zijn.

export const VENUE_TYPES = {
  cafe:        { label: 'Café / koffie', amenity: 'cafe' },
  restaurant:  { label: 'Restaurant',    amenity: 'restaurant' },
  bar:         { label: 'Bar',           amenity: 'bar' },
  pub:         { label: 'Kroeg',         amenity: 'pub' },
  biergarten:  { label: 'Biertuin',      amenity: 'biergarten' },
  fast_food:   { label: 'Snackbar',      amenity: 'fast_food' },
  ice_cream:   { label: 'IJssalon',      amenity: 'ice_cream' }
};

export const EXTRA_FILTERS = {
  terrace:    { label: 'Terras' },
  veg:        { label: 'Vegetarisch' },
  wheelchair: { label: 'Rolstoeltoegankelijk' },
  openOnly:   { label: 'Open op dat moment' }
};

export const MODES = {
  car:     { label: 'Auto',  icon: '🚗', osrm: 'car',  gmaps: 'driving' },
  bike:    { label: 'Fiets', icon: '🚲', osrm: 'bike', gmaps: 'bicycling' },
  transit: { label: 'OV',    icon: '🚆', osrm: null,   gmaps: 'transit' }
};

export const RADIUS_STEPS = [1000, 2000, 3000, 5000, 10000];
export const FAIR_THRESHOLD_MIN = 10;

/* ── Geo ── */
export function haversine(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function fmtDist(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m / 10) * 10} m`;
}

export function fmtMin(min) {
  if (min == null) return '–';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} u ${m} min` : `${h} u`;
}

/**
 * Punt op de route waar de helft van de reistijd verstreken is.
 * coords: [[lon, lat], ...] (GeoJSON), durations: seconden per segment (lengte coords - 1).
 */
export function timeMidpoint(coords, durations) {
  if (!coords?.length) return null;
  if (coords.length === 1 || !durations?.length) return { lat: coords[0][1], lon: coords[0][0] };
  const total = durations.reduce((s, d) => s + d, 0);
  if (!total) return { lat: coords[0][1], lon: coords[0][0] };
  const half = total / 2;
  let elapsed = 0;
  for (let i = 0; i < durations.length; i++) {
    const d = durations[i];
    if (elapsed + d >= half) {
      const f = d ? (half - elapsed) / d : 0;
      const [lon1, lat1] = coords[i], [lon2, lat2] = coords[i + 1];
      return { lat: lat1 + f * (lat2 - lat1), lon: lon1 + f * (lon2 - lon1) };
    }
    elapsed += d;
  }
  const last = coords[coords.length - 1];
  return { lat: last[1], lon: last[0] };
}

/**
 * Kies in een OV-reis de halte waar de helft van de reistijd verstreken is.
 * Bij een gelijke stand wint de belangrijkste halte (groter station).
 */
export function transitHub(itinerary) {
  const start = Date.parse(itinerary.startTime);
  const end = Date.parse(itinerary.endTime);
  const half = (end - start) / 2;
  const stops = [];
  for (const leg of itinerary.legs || []) {
    if (leg.mode === 'WALK') continue;
    const add = (s, t) => { if (s?.lat != null && t) stops.push({ name: s.name, lat: s.lat, lon: s.lon, importance: s.importance || 0, elapsed: Date.parse(t) - start }); };
    add(leg.from, leg.from?.departure);
    (leg.intermediateStops || []).forEach(s => add(s, s.arrival));
    add(leg.to, leg.to?.arrival);
  }
  if (!stops.length) return null;
  const span = end - start || 1;
  let best = null, bestScore = Infinity;
  for (const s of stops) {
    // Afwijking van het midden in fracties van de reis, kleine bonus voor grote stations.
    const score = Math.abs(s.elapsed - half) / span - 0.1 * s.importance;
    if (score < bestScore) { bestScore = score; best = s; }
  }
  return { name: best.name, lat: best.lat, lon: best.lon };
}

/* ── Polyline (Google-formaat, precisie variabel) ── */
export function decodePolyline(str, precision = 5) {
  const factor = 10 ** precision;
  const out = [];
  let i = 0, lat = 0, lon = 0;
  while (i < str.length) {
    for (const which of [0, 1]) {
      let shift = 0, result = 0, byte;
      do { byte = str.charCodeAt(i++) - 63; result |= (byte & 0x1f) << shift; shift += 5; } while (byte >= 0x20);
      const delta = (result & 1) ? ~(result >> 1) : (result >> 1);
      if (which === 0) lat += delta; else lon += delta;
    }
    out.push([lat / factor, lon / factor]);
  }
  return out;
}

/* ── Openingstijden (subset van de OSM-syntax) ── */
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const DAY_RE = '(?:Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)';
const DAYSEL_RE = new RegExp(`^(${DAY_RE}(?:\\s*-\\s*${DAY_RE})?(?:\\s*,\\s*${DAY_RE}(?:\\s*-\\s*${DAY_RE})?)*)(?:\\s+|$|(?=\\d))`);
const UNSUPPORTED_RE = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|week|sunrise|sunset|dawn|dusk|easter)\b|"|\[/i;

function toMin(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function parseDays(sel) {
  const days = new Set();
  for (const part of sel.split(',').map(s => s.trim())) {
    const [from, to] = part.split('-').map(s => s.trim());
    if (from === 'PH' || from === 'SH') continue;
    const a = DAYS.indexOf(from);
    if (a < 0) return null;
    if (!to) { days.add(a); continue; }
    const b = DAYS.indexOf(to);
    if (b < 0) return null;
    for (let d = a; ; d = (d + 1) % 7) { days.add(d); if (d === b) break; }
  }
  return days;
}

function parseSpans(str) {
  const s = str.trim().toLowerCase();
  if (s === 'off' || s === 'closed') return [];
  if (s === '' || s === 'open') return [[0, 1440]];
  const spans = [];
  for (const piece of s.split(',')) {
    const p = piece.trim();
    const plus = /^(\d{1,2}:\d{2})\+$/.exec(p);
    if (plus) { const st = toMin(plus[1]); spans.push([st, st + 240]); continue; }
    const m = /^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\+?$/.exec(p);
    if (!m) return null;
    const st = toMin(m[1]);
    let en = toMin(m[2]);
    if (st == null || en == null) return null;
    if (en <= st) en += 1440; // over middernacht
    spans.push([st, en]);
  }
  return spans;
}

/** Zet een opening_hours-string om naar een weekschema, of null als de syntax niet ondersteund wordt. */
export function parseOpeningHours(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const text = raw.trim();
  if (text === '24/7') return Array.from({ length: 7 }, () => [[0, 1440]]);
  if (UNSUPPORTED_RE.test(text)) return null;
  const week = Array.from({ length: 7 }, () => null);
  const rules = text.split(/\s*(?:;|\|\|)\s*/)
    .flatMap(r => r.split(/(?<=\d|off|closed)\s*,\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)\b)/))
    .filter(Boolean);
  let touched = false;
  for (const rule of rules) {
    let rest = rule.trim();
    let days = new Set(DAYS.keys());
    const dm = DAYSEL_RE.exec(rest);
    if (dm) {
      days = parseDays(dm[1].replace(/\s+/g, ''));
      if (!days) return null;
      if (!days.size) continue; // alleen feestdagen: negeren
      rest = rest.slice(dm[0].length);
    }
    const spans = parseSpans(rest);
    if (!spans) return null;
    days.forEach(d => { week[d] = spans; });
    touched = true;
  }
  if (!touched) return null;
  // Dagen die niet genoemd worden zijn dicht (OSM-conventie).
  return week.map(d => d || []);
}

/** true = open, false = dicht, null = onbekend. */
export function isOpenAt(raw, date) {
  const week = parseOpeningHours(raw);
  if (!week) return null;
  const day = (date.getDay() + 6) % 7; // ma = 0
  const min = date.getHours() * 60 + date.getMinutes();
  if (week[day].some(([s, e]) => min >= s && min < e)) return true;
  const prev = (day + 6) % 7;
  if (week[prev].some(([, e]) => e > 1440 && min + 1440 < e)) return true;
  return false;
}

/* ── Horeca uit OpenStreetMap ── */
export function normalizeVenue(el) {
  const t = el.tags || {};
  const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
  if (lat == null || lon == null || !t.name) return null;
  const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
  const veg = ['yes', 'only'].includes(t['diet:vegetarian']) || ['yes', 'only'].includes(t['diet:vegan']);
  return {
    id: `${el.type}/${el.id}`,
    name: t.name,
    kind: t.amenity,
    lat, lon,
    cuisine: t.cuisine ? t.cuisine.split(';').map(c => c.trim().replace(/_/g, ' ')).slice(0, 3).join(', ') : '',
    address: [street, t['addr:city']].filter(Boolean).join(', '),
    website: t.website || t['contact:website'] || '',
    phone: t.phone || t['contact:phone'] || '',
    terrace: t.outdoor_seating === 'yes',
    veg,
    wheelchair: t.wheelchair || '',
    openingHours: t.opening_hours || ''
  };
}

/** OSM kent één zaak soms als punt én als gebouw: ontdubbel op naam binnen 80 m. */
export function dedupeVenues(list) {
  const out = [];
  for (const v of list) {
    const key = v.name.trim().toLowerCase();
    const dup = out.find(o => o.name.trim().toLowerCase() === key && haversine(o, v) < 80);
    if (!dup) { out.push(v); continue; }
    // Bewaar de variant met de meeste gegevens.
    const score = x => [x.address, x.website, x.openingHours, x.cuisine].filter(Boolean).length + (x.terrace ? 1 : 0);
    if (score(v) > score(dup)) out[out.indexOf(dup)] = v;
  }
  return out;
}

export function passesFilters(v, filters, moment) {
  if (filters.has('terrace') && !v.terrace) return false;
  if (filters.has('veg') && !v.veg) return false;
  if (filters.has('wheelchair') && v.wheelchair !== 'yes') return false;
  if (filters.has('openOnly') && isOpenAt(v.openingHours, moment) === false) return false;
  return true;
}

/* ── Sorteren ── */
export function sortVenues(list, mode) {
  const incomplete = v => v.timeA == null || v.timeB == null;
  return list.slice().sort((a, b) => {
    if (mode !== 'distance' && incomplete(a) !== incomplete(b)) return incomplete(a) ? 1 : -1;
    if (mode === 'fair') return (a.diff - b.diff) || (a.total - b.total);
    if (mode === 'fast') return (a.total - b.total) || (a.diff - b.diff);
    return a.distToMid - b.distToMid;
  });
}

/* ── Deelbare zoekopdracht in de URL-hash ── */
export function encodeState(s) {
  const p = new URLSearchParams();
  const loc = l => `${l.lat.toFixed(5)},${l.lon.toFixed(5)},${l.label}`;
  if (s.a) p.set('a', loc(s.a));
  if (s.b) p.set('b', loc(s.b));
  p.set('m', s.mode);
  p.set('t', [...s.types].join(','));
  if (s.filters.size) p.set('f', [...s.filters].join(','));
  p.set('r', String(s.radius));
  if (s.when) p.set('w', s.when);
  return p.toString();
}

export function decodeState(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const loc = v => {
    if (!v) return null;
    const [lat, lon, ...label] = v.split(',');
    const la = Number(lat), lo = Number(lon);
    if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
    return { lat: la, lon: lo, label: label.join(',').slice(0, 120) || `${la.toFixed(4)}, ${lo.toFixed(4)}` };
  };
  const list = (v, allowed) => new Set((v || '').split(',').filter(x => x in allowed));
  const radius = Number(p.get('r'));
  const when = p.get('w');
  return {
    a: loc(p.get('a')),
    b: loc(p.get('b')),
    mode: p.get('m') in MODES ? p.get('m') : null,
    types: list(p.get('t'), VENUE_TYPES),
    filters: list(p.get('f'), EXTRA_FILTERS),
    radius: RADIUS_STEPS.includes(radius) ? radius : null,
    when: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when || '') ? when : null
  };
}
