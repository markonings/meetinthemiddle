// Pure functies zonder DOM of netwerk, zodat ze met `node --test` te testen zijn.

export const VENUE_TYPES = {
  cafe:       { label: 'Café',       amenity: 'cafe' },
  restaurant: { label: 'Restaurant', amenity: 'restaurant' },
  bar:        { label: 'Bar',        amenity: 'bar' },
  pub:        { label: 'Kroeg',      amenity: 'pub' },
  biergarten: { label: 'Biertuin',   amenity: 'biergarten' },
  ice_cream:  { label: 'IJssalon',   amenity: 'ice_cream' },
  conference: { label: 'Congrescentrum', amenity: 'conference_centre' },
  hotel:      { label: 'Hotel',      amenity: 'hotel' } // in OSM: tourism=hotel, zie normalizeVenue
};

/** Wat: bepaalt de soort zaak en een logisch tijdstip. */
export const OCCASIONS = {
  breakfast: { label: 'Ontbijt', plural: 'Ontbijtplekken',   types: ['cafe'],               eet: /lunchroom|sandwich|bakery|coffee|koffie|breakfast|ontbijt|brunch/i, time: '09:00' },
  coffee:    { label: 'Koffie', plural: 'Koffieplekken',    types: ['cafe'],               eet: /lunchroom|sandwich|bakery|coffee|koffie|pancake|\btea/i, time: '10:30' },
  lunch:     { label: 'Lunch', plural: 'Lunchplekken',     types: ['cafe', 'restaurant'], eet: /./, time: '12:30' },
  hightea:   { label: 'High tea', plural: 'High-teaplekken', types: ['cafe', 'restaurant'], eet: /./, time: '14:30' },
  terrace:   { label: 'Terras', plural: 'Terrassen',    types: ['cafe', 'restaurant', 'bar', 'pub', 'biergarten'], eet: /./, time: '15:00' },
  drinks:    { label: 'Borrel', plural: 'Borrelplekken',    types: ['bar', 'pub', 'biergarten'], eet: /tapas|wine|wijn|beer|bier|grand caf|eetcaf|bistro/i, time: '17:00' },
  dinner:    { label: 'Diner', plural: 'Restaurants',     types: ['restaurant'],         eet: /^(?!.*(lunchroom|sandwich|bakery|coffee|koffie|\btea|\bice|\bijs|gelato))/i, time: '18:30' },
  cocktails: { label: 'Cocktails', plural: 'Cocktailbars', types: ['bar', 'pub'],         eet: /cocktail|wine|wijn|tapas|\bbar\b/i, time: '20:30' },
  activity:  { label: 'Uitje', plural: 'Uitjes',       types: [],                     eet: /^$/, time: '13:00' }
};

/** Combinaties die niet samengaan: gelegenheid → gezelschap. */
export const CLASHES = { cocktails: 'kids', activity: 'business' };

/** Met wie: optioneel, stelt extra eisen aan de plek. */
export const COMPANY = {
  business: { label: 'Zakelijk' },
  kids:     { label: 'Kidsproof' },
  adults:   { label: 'Zonder kids' }
};

/** Keuzes uit oude deellinks. */
const OLD_OCCASIONS = { food: ['dinner'], kids: ['lunch', 'kids'], icecream: ['coffee'] };

/** Combineer wat en met wie tot één zoekopdracht. */
export function composeOccasion(what, who = null) {
  const o = OCCASIONS[what];
  const title = who === 'business' ? `${['breakfast', 'dinner', 'terrace', 'activity'].includes(what) ? 'Zakelijk' : 'Zakelijke'} ${o.label.toLowerCase()}`
    : who === 'kids' ? `Kidsproof ${o.label.toLowerCase()}`
    : who === 'adults' ? `${o.label} zonder kids` : o.label;
  // Met kinderen overdag zijn een ijssalon en een biertuin ook goede plekken.
  const extra = who !== 'kids' ? [] : ['coffee', 'lunch'].includes(what) ? ['biergarten', 'ice_cream'] : what === 'drinks' ? ['cafe', 'restaurant'] : [];
  const types = [...o.types, ...extra];
  return { ...o, what, types, title, business: who === 'business', kids: who === 'kids', adults: who === 'adults' };
}

/** Eet.nu-categorieën die we nooit voorstellen voor een afspraak. */
export const EET_EXCLUDE = /snack|fast ?food|food vendor|kebab|shoarma|friet|frites|take ?away|afhaal|delivery|bezorg|hamburger restaurant|home dinner|catering/i;

export const EXTRA_FILTERS = {
  topRated:   { label: 'Goed beoordeeld' },
  noChains:   { label: 'Geen ketens' },
  terrace:    { label: 'Terras' },
  veg:        { label: 'Vegetarisch' },
  vegan:      { label: 'Veganistisch' },
  glutenfree: { label: 'Glutenvrij' },
  halal:      { label: 'Halal' },
  wheelchair: { label: 'Rolstoeltoegankelijk' },
  dogs:       { label: 'Hond mee' },
  romantic:   { label: 'Romantisch' },
  openOnly:   { label: 'Open op dat moment' },
  price1:     { label: '€', price: 1 },
  price2:     { label: '€€', price: 2 },
  price3:     { label: '€€€ of meer', price: 3 }
};

/** Labels van Eet.nu bij onze kenmerken; de sleutel is het veld op een zaak (en meestal ook de wens). */
export const EET_TAGS = { terrace: 'terrace', veg: 'vegetarian', vegan: 'vegan', glutenfree: 'glutenfree', halal: 'halal', wheelchair: 'accessible', dogs: 'allows-dogs', romantic: 'romantic', highTea: 'high-tea', breakfast: 'breakfast' };
const YES = { wheelchair: 'yes' }; // OSM kent ook "limited", daarom is dit veld tekst
export const setTag = (v, key) => { if (v[key] !== 'no') v[key] = YES[key] || true; }; // zegt OSM uitdrukkelijk nee, dan blijft dat staan

export const MODES = {
  car:     { label: 'Auto',  icon: '🚗', osrm: 'car',  gmaps: 'driving' },
  bike:    { label: 'Fiets', icon: '🚲', osrm: 'bike', gmaps: 'bicycling' },
  transit: { label: 'OV',    icon: '🚆', osrm: null,   gmaps: 'transit' }
};

export const PERSON_COLORS = ['#d63a0f', '#b5179e', '#0a7a50', '#8f5600', '#6a35d9', '#00738a'];
export const MAX_PERSONS = 6;
export const LIMITS = [30, 45, 60, 90, 120]; // minuten
export const FAIR_THRESHOLD_MIN = 10;

/* ── Geo ── */
/** Punten [lat, lon] op een boog van a naar b die naar het noorden (of oosten) buigt. */
export function arcPoints(a, b, bend = 0.18, n = 40) {
  const k = Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180) || 1; // lengtegraden zijn korter dan breedtegraden
  const dx = (b.lon - a.lon) * k, dy = b.lat - a.lat;
  const side = dx > 0 || (dx === 0 && dy < 0) ? 1 : -1;
  const cx = (a.lon + b.lon) / 2 - (side * dy * bend * 2) / k;
  const cy = (a.lat + b.lat) / 2 + side * dx * bend * 2;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return [u * u * a.lat + 2 * u * t * cy + t * t * b.lat, u * u * a.lon + 2 * u * t * cx + t * t * b.lon];
  });
}

export function haversine(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function fmtDist(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m / 10) * 10} m`;
}

/** Ruwe snelheid ten opzichte van de auto; alleen om te bepalen waar we gaan zoeken. Op korte afstand scheelt fietsen minder. */
const speed = (mode, dist) => (mode === 'bike' ? (dist < 15000 ? 0.45 : 0.2) : mode === 'transit' ? 0.7 : 1);

/** Geschatte autorit in minuten: hemelsbreed plus 30% omweg, gemiddeld 85 km/u. */
export const driveEstimate = (a, b) => haversine(a, b) * 1.3 / 85000 * 60;

/** Hoeveel minuten de reistijden samen boven ieders eigen grens uitkomen. */
export const overLimit = (times, limits = []) => times.reduce((s, t, i) => s + (limits[i] ? Math.max(0, (t ?? 0) - limits[i]) : 0), 0);

/** Geschatte looptijd in seconden: hemelsbreed plus 30% omweg, 4,8 km/u. */
export const walkEstimate = (a, b) => Math.round(haversine(a, b) * 1.3 / (4800 / 3600));

/** Welk deel van de route (in autotijd) persoon A aflegt als beiden even lang onderweg zijn. */
export function splitFraction(modeA, modeB, dist) {
  const a = speed(modeA, dist), b = speed(modeB, dist);
  return a / (a + b);
}

/** Punt met de kortste langste reis, hemelsbreed geschat. Een reistijdgrens (minuten) trekt het punt naar die persoon toe. */
export function weightedCenter(points, modes, limits = []) {
  const spread = maxSpread(points);
  const worst = c => {
    const min = points.map((p, i) => driveEstimate(c, p) / speed(modes[i], spread));
    return Math.max(...min) + 5 * overLimit(min, limits);
  };
  let best = centroid(points), cost = worst(best);
  for (let step = 1; step > 0.001;) {
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
      .map(([y, x]) => ({ lat: best.lat + y * step, lon: best.lon + x * step }))
      .map(c => ({ c, w: worst(c) })).sort((x, y) => x.w - y.w)[0];
    if (next.w < cost) { best = next.c; cost = next.w; } else step /= 2;
  }
  return best;
}

/** Zoekgebied voor een groep: daar waar de langste reis het kortst is. Het gemiddelde zou één verre reiziger benadelen. */
export const groupCenter = (points, modes, limits) => weightedCenter(points, modes, limits);

export function centroid(points) {
  const n = points.length;
  return { lat: points.reduce((s, p) => s + p.lat, 0) / n, lon: points.reduce((s, p) => s + p.lon, 0) / n };
}

export function maxSpread(points) {
  let m = 0;
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) m = Math.max(m, haversine(points[i], points[j]));
  return m;
}

export function fmtMin(min) {
  if (min == null) return '–';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} u ${m} min` : `${h} u`;
}

/**
 * Punt op de route waar een deel (standaard de helft) van de reistijd verstreken is.
 * coords: [[lon, lat], ...] (GeoJSON), durations: seconden per segment (lengte coords - 1).
 */
export function timeMidpoint(coords, durations, fraction = 0.5) {
  if (!coords?.length) return null;
  if (coords.length === 1 || !durations?.length) return { lat: coords[0][1], lon: coords[0][0] };
  const total = durations.reduce((s, d) => s + d, 0);
  if (!total) return { lat: coords[0][1], lon: coords[0][0] };
  const half = total * fraction;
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
  if (s === 'unknown') return [[0, 1440, true]]; // open, maar niet bekend hoe laat (zie eetHours)
  const spans = [];
  for (const piece of s.split(',')) {
    const p = piece.trim();
    const plus = /^(\d{1,2}:\d{2})\+$/.exec(p);
    if (plus) { const st = toMin(plus[1]); spans.push([st, st + 240], [st + 240, 1440, true]); continue; }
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
  if (text === '24/7') return Object.assign(Array.from({ length: 7 }, () => [[0, 1440]]), { ph: [[0, 1440]] });
  if (UNSUPPORTED_RE.test(text)) return null;
  const week = Array.from({ length: 7 }, () => null);
  // Een puntkomma vervangt eerdere tijden voor die dagen, een komma vult ze aan.
  const rules = text.split(/\s*(?:;|\|\|)\s*/)
    .flatMap(r => r.split(/(?<=\d|off|closed)\s*,\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)\b)/).map((rule, i) => ({ rule, add: i > 0 })))
    .filter(r => r.rule);
  let touched = false, ph;
  for (const { rule, add } of rules) {
    let rest = rule.trim(), holiday = false;
    let days = new Set(DAYS.keys());
    const dm = DAYSEL_RE.exec(rest);
    if (dm) {
      days = parseDays(dm[1].replace(/\s+/g, ''));
      if (!days) return null;
      holiday = /\bPH\b/.test(dm[1]);
      rest = rest.slice(dm[0].length);
      if (!days.size && !holiday) continue; // alleen schoolvakanties: negeren
    }
    const spans = parseSpans(rest);
    if (!spans) return null;
    if (holiday) ph = spans;
    days.forEach(d => { week[d] = add && week[d] ? [...week[d], ...spans] : spans; });
    if (days.size) touched = true;
  }
  if (!touched) return null;
  // Dagen die niet genoemd worden zijn dicht (OSM-conventie).
  return Object.assign(week.map(d => d || []), { ph });
}

/** Nederlandse feestdagen, waarop gewone openingstijden vaak niet gelden. */
export function isHoliday(date) {
  const y = date.getFullYear(), key = (m, d) => new Date(y, m - 1, d).toDateString();
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114, em = Math.floor(n / 31), ed = (n % 31) + 1; // Eerste Paasdag
  const king = new Date(y, 3, 27).getDay() === 0 ? 26 : 27;
  return [key(1, 1), key(em, ed), key(em, ed + 1), key(4, king), key(em, ed + 39), key(em, ed + 49), key(em, ed + 50), key(12, 25), key(12, 26)].includes(date.toDateString());
}

const EET_DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']; // dag 0 is maandag bij Eet.nu
/** Openingstijden van Eet.nu als opening_hours-tekst, of '' als ze ontbreken. */
export function eetHours(list) {
  if (!Array.isArray(list) || !list.length) return '';
  const span = (from, till) => (from ? (till ? `${from}-${till}` : `${from}+`) : '');
  return list.filter(d => EET_DAYS[d.day]).map(d => `${EET_DAYS[d.day]} ${d.closed ? 'off'
    : [span(d.lunch_from, d.lunch_till), span(d.dinner_from, d.dinner_till)].filter(Boolean).join(',') || 'unknown'}`).join('; ');
}

/** true = open, false = dicht, null = onbekend. */
export function isOpenAt(raw, date) {
  const week = parseOpeningHours(raw);
  if (!week) return null;
  const day = (date.getDay() + 6) % 7; // ma = 0
  const min = date.getHours() * 60 + date.getMinutes();
  const holiday = isHoliday(date);
  const look = (spans, t) => {
    const hit = spans.filter(([a, b]) => t >= a && t < b);
    return hit.some(x => !x[2]) ? true : hit.length ? null : false;
  };
  if (holiday && week.ph) return look(week.ph, min);
  const today = look(week[day], min);
  // Van gisteren over middernacht heen.
  const late = look(week[(day + 6) % 7].filter(([, b]) => b > 1440), min + 1440);
  const open = today === true || late === true ? true : today === null || late === null ? null : false;
  return holiday && open ? null : open; // een feestdag zonder eigen regel: niet te zeggen
}

/** Open volgens OSM en Eet.nu samen; spreken ze elkaar tegen, dan weten we het niet. */
export function venueOpen(v, date) {
  const [a, b] = [isOpenAt(v.openingHours, date), isOpenAt(v.eetHours, date)];
  return a === null ? b : b === null || a === b ? a : null;
}

/* ── Horeca uit OpenStreetMap ── */
const yes = v => v === 'yes' || v === 'only';

/** Afhaal-, bezorg- en snackzaken: daar spreek je niet af. Kijkt naar de Eet.nu-categorie, de naam en de OSM-gegevens. */
const TAKEAWAY_NAME = /afhaal|bezorg|take ?-?away|\bto go\b|cafetaria|\bsnack|\bpatat|\bfrites\b|friet|frituur|shoarma|d[öo]ner|kebab|^(domino['’]s|new york pizza|febo|kwalitaria)(?![a-z])/i;
const SNACK_CUISINE = /^(friture|snack|kebab|fast food|chips|fries|doner|shawarma)$/;
export function isTakeaway(v) {
  if (v.takeawayOnly || EET_EXCLUDE.test(v.category || '') || TAKEAWAY_NAME.test(v.name)) return true;
  const kinds = v.category ? [] : (v.cuisine || '').split(', ').filter(Boolean);
  return kinds.length > 0 && kinds.every(k => SNACK_CUISINE.test(k));
}

export function normalizeVenue(el) {
  const t = el.tags || {};
  const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
  if (lat == null || lon == null || !t.name) return null;
  const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
  const cuisine = (t.cuisine || '').toLowerCase();
  return {
    id: `${el.type}/${el.id}`,
    name: t.name,
    kind: t.amenity || t.tourism,
    hotel: t.tourism === 'hotel',
    stars: parseInt(t.stars, 10) || 0,
    meetingRooms: t.amenity === 'conference_centre' || t.conference_centre === 'yes' || /congres|conferen|vergader/i.test(t.name),
    lat, lon,
    cuisine: cuisine ? cuisine.split(';').map(c => c.trim().replace(/_/g, ' ')).slice(0, 3).join(', ') : '',
    address: [street, t['addr:city']].filter(Boolean).join(', '),
    website: t.website || t['contact:website'] || '',
    phone: t.phone || t['contact:phone'] || '',
    terrace: t.amenity === 'biergarten' || !['', 'no'].includes(t.outdoor_seating || ''),
    hasTerraceInfo: t.outdoor_seating != null,
    takeawayOnly: t.takeaway === 'only' || t.delivery === 'only' || (t.indoor_seating === 'no' && (t.outdoor_seating || 'no') === 'no'),
    cocktails: yes(t.cocktails) || yes(t['drink:cocktail']) || /cocktail/i.test(`${t.name} ${t.bar || ''} ${cuisine}`),
    breakfast: yes(t.breakfast) || /breakfast|ontbijt|brunch/i.test(`${t.name} ${cuisine}`),
    veg: yes(t['diet:vegetarian']) || yes(t['diet:vegan']),
    vegan: yes(t['diet:vegan']), glutenfree: yes(t['diet:gluten_free']), halal: yes(t['diet:halal']),
    dogs: yes(t.dog), highTea: /high[ -]?tea/i.test(`${t.name} ${t.description || ''}`),
    wheelchair: t.wheelchair || '',
    openingHours: t.opening_hours || '',
    chain: !!(t.brand || t['brand:wikidata']),
    notable: !!(t.wikidata || t.wikipedia),
    description: t.description || '',
    kidsArea: ['yes', 'indoor', 'outdoor'].includes(t.kids_area),
    highchair: t.highchair === 'yes',
    changingTable: t.changing_table === 'yes',
    pancake: /pancake|pannenkoek/.test(cuisine) || /pannenkoek/i.test(t.name)
  };
}

/* ── Uitjes uit OpenStreetMap ── */
/** Soort uitje: [tag, waarde, naam, met kinderen, zonder kinderen]. */
export const ACTIVITIES = [
  ['tourism', 'zoo', 'Dierentuin', 1, 1], ['tourism', 'aquarium', 'Aquarium', 1, 1], ['tourism', 'theme_park', 'Pretpark', 1, 1], ['tourism', 'museum', 'Museum', 0, 1],
  ['zoo', 'petting_zoo', 'Kinderboerderij', 1, 0], ['leisure', 'playground', 'Speeltuin', 1, 0], ['leisure', 'indoor_play', 'Binnenspeeltuin', 1, 0],
  ['leisure', 'trampoline_park', 'Trampolinepark', 1, 1], ['leisure', 'water_park', 'Zwemparadijs', 1, 1], ['leisure', 'miniature_golf', 'Midgetgolf', 1, 1],
  ['leisure', 'bowling_alley', 'Bowlingbaan', 1, 1], ['leisure', 'escape_game', 'Escaperoom', 0, 1], ['amenity', 'cinema', 'Bioscoop', 1, 1]
];
export function normalizeActivity(el) {
  const t = el.tags || {}, kind = ACTIVITIES.find(([k, val]) => t[k] === val);
  const v = kind && !['private', 'no'].includes(t.access) ? normalizeVenue(el) : null;
  return v && { ...v, kind: 'activity', sub: kind[2], forKids: !!kind[3], forAll: !!kind[4] };
}

/* ── Eet.nu ── */
const EET_KIND = c => (/\bice|\bijs|gelato/i.test(c) ? 'ice_cream' : /lunchroom|sandwich|coffee|bakery|\btea/i.test(c) ? 'cafe' : 'restaurant');

/** Eet.nu vermeldt niet of een zaak een keten is; de bekendste herkennen we aan de naam. */
const KNOWN_CHAIN = /^(subway|bagels ?(&|en|and) ?beans|la place|de beren|mcdonald|burger king|kfc|domino|new york pizza|starbucks|coffee ?company|happy italy|vapiano|la cubanita|loetje|spare ?rib express|five guys|taco bell|anne ?(&|en|and) ?max|backwerk|kwalitaria|febo|wagamama|sumo)\b/i;

const webUrl = u => (/^https?:\/\//i.test(u || '') ? u : '');

export function normalizeEetVenue(r) {
  const g = r.geolocation || {};
  if (g.latitude == null || g.longitude == null || !r.name) return null;
  const a = r.address || {};
  return {
    id: `eet/${r.id}`,
    eetId: r.id,
    name: r.name,
    kind: EET_KIND(r.category || ''),
    lat: g.latitude, lon: g.longitude,
    cuisine: (r.category || '').toLowerCase(),
    category: r.category || '',
    address: [a.street, a.city].filter(Boolean).join(', '),
    website: webUrl(r.website_url),
    phone: r.telephone || r.mobile || '',
    rating: typeof r.rating === 'number' ? r.rating : null,
    reviews: r.counters?.reviews ?? 0,
    eetUrl: webUrl(r.url),
    terrace: false, hasTerraceInfo: false, veg: false, wheelchair: '', openingHours: '', eetHours: '', price: '',
    vegan: false, glutenfree: false, halal: false, dogs: false, romantic: false, highTea: /high[ -]?tea/i.test(r.name),
    chain: KNOWN_CHAIN.test(r.name), notable: false, description: '',
    kidsArea: false, highchair: false, changingTable: false,
    pancake: /pancake|pannenkoek/i.test(`${r.category} ${r.name}`)
  };
}

/** Vul een zaak aan met de detailgegevens van Eet.nu (`null` als die niet op te halen waren). */
export function applyDetail(v, d) {
  if (!d) return v;
  v.detailed = true;
  if (d.status && d.status !== 'active') v.gone = true;
  v.eetHours = eetHours(d.opening_hours);
  v.price = d.prices?.price_range || '';
  const labels = new Set(d.tags || []);
  for (const [key, label] of Object.entries(EET_TAGS)) if (labels.has(label)) setTag(v, key);
  return v;
}

const NAME_NOISE = /\b(restaurant|eetcaf[eé]|grand caf[eé]|caf[eé]|brasserie|bistro|lunchroom|de|het|'t|the|bar)\b|[^a-z0-9]/g;
export const normName = n => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(NAME_NOISE, '');

/** Zelfde zaak? 3 = zelfde naam, 2 = zelfde kernnaam, 1 = de ene naam staat als hele woorden in de andere, 0 = nee. */
function nameMatch(a, b) {
  const words = n => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
  const wa = words(a), wb = words(b);
  if (wa.join(' ') === wb.join(' ')) return 3;
  const ka = normName(a), kb = normName(b);
  if (!ka || !kb) return 0;
  if (ka === kb) return 2;
  const core = list => list.filter(w => normName(w));
  const [short, long] = [core(wa), core(wb)].sort((x, y) => x.length - y.length);
  return short.join('').length > 4 && ` ${long.join(' ')} `.includes(` ${short.join(' ')} `) ? 1 : 0;
}

/**
 * Voeg Eet.nu-zaken samen met OSM: dezelfde zaak (gelijkende naam binnen 150 m) krijgt de beoordeling en link
 * van Eet.nu; nieuwe zaken komen erbij. De beste overeenkomst gaat voor en elke zaak wordt één keer gekoppeld,
 * zodat een buurman met een gelijkende naam geen cijfer overschrijft.
 */
export function mergeSources(osm, eet) {
  const out = osm.map(v => ({ ...v }));
  const pairs = [];
  for (const e of eet) for (const v of out) {
    const dist = haversine(v, e), score = dist < 150 ? nameMatch(v.name, e.name) : 0;
    if (score) pairs.push({ v, e, score, dist });
  }
  pairs.sort((x, y) => y.score - x.score || x.dist - y.dist);
  const taken = new Set(), done = new Set();
  for (const { v, e, score } of pairs) {
    if (done.has(e)) continue;
    if (taken.has(v)) { if (score === 3) done.add(e); continue; } // dubbele vermelding op Eet.nu
    taken.add(v); done.add(e);
    Object.assign(v, { rating: e.rating, reviews: e.reviews, eetUrl: e.eetUrl, eetId: e.eetId, category: e.category });
    if (!v.website) v.website = e.website;
    if (!v.address) v.address = e.address;
    if (e.pancake) v.pancake = true;
    if (e.chain) v.chain = true;
    if (e.highTea) v.highTea = true;
  }
  return [...out, ...eet.filter(e => !done.has(e)).map(e => ({ ...e }))];
}

/** Beoordeling gecorrigeerd voor weinig reviews (Bayesiaans gemiddelde rond 65). */
export function adjustedRating(v, prior = 65, weight = 4) {
  if (v.rating == null || !v.reviews) return null;
  return (v.rating * v.reviews + prior * weight) / (v.reviews + weight);
}
export const TOP_RATED_MIN = 75;
export const fmtGrade = r => (r / 10).toFixed(1).replace('.', ',');

/** OSM kent één zaak soms als punt én als gebouw: ontdubbel op naam binnen 80 m. */
export function dedupeVenues(list) {
  const out = [];
  for (const v of list) {
    const key = v.name.trim().toLowerCase();
    const dup = out.find(o => o.name.trim().toLowerCase() === key && haversine(o, v) < 80);
    if (!dup) { out.push(v); continue; }
    if (infoScore(v) > infoScore(dup)) out[out.indexOf(dup)] = v;
  }
  return out;
}

const infoScore = x => [x.address, x.website, x.openingHours, x.cuisine, x.phone].filter(Boolean).length + (x.hasTerraceInfo ? 1 : 0);

/**
 * Kwaliteitsschatting zonder reviews. Signalen: de zaak is goed bijgehouden in OSM
 * (website, openingstijden, keuken), is lokaal (geen keten), is bekend (Wikidata)
 * en ligt in een levendig horecagebied. Ruwweg 0 tot 10.
 */
export function qualityScore(v, density = 0) {
  const adj = adjustedRating(v);
  const proxy = osmQuality(v, density);
  // Met een beoordeling: die telt (0 tot 10), plus een klein beetje van de rest.
  if (adj != null) return Math.round((Math.max(0, Math.min(10, (adj - 50) / 4)) + proxy * 0.15) * 10) / 10;
  // Zonder beoordeling: schatting, begrensd zodat goed beoordeelde zaken voorgaan.
  return Math.min(5, proxy);
}

function osmQuality(v, density) {
  let s = 0;
  if (v.website) s += 2;
  if (v.openingHours) s += 1;
  if (v.cuisine) s += 1;
  if (v.phone) s += 0.5;
  if (v.address) s += 0.5;
  if (v.hasTerraceInfo) s += 0.5;
  if (v.description) s += 0.5;
  if (v.notable) s += 2;
  if (v.chain) s -= 3;
  s += Math.min(2, density / 8); // aantal andere zaken binnen 250 m
  return Math.max(0, Math.round(s * 10) / 10);
}

/** Kidsproof betekent: er is een speelplek. Een kinderstoel of het label "kindvriendelijk" is alleen een pluspunt. */
const PLAY = ['Vermaak voor kinderen', 'Kinderhoek', 'Speeltuin naast de deur'];
export const hasPlay = v => !!v.kids?.some(k => PLAY.includes(k));

/** Hoe goed een zaak bij kinderen past, 0 tot 4; telt op bij de kwaliteit. */
const KID_POINTS = { 'Vermaak voor kinderen': 2, Kinderhoek: 2, Pannenkoeken: 1.5, Kindvriendelijk: 1.5, Kinderstoel: 0.5, Verschoontafel: 0.5, 'Speeltuin naast de deur': 1.5, 'Speeltuin vlakbij': 0.5, 'Kinderboerderij vlakbij': 0.5 };
export const kidScore = v => Math.min(4, (v.kids || []).reduce((s, k) => s + (KID_POINTS[k] || 0), 0));

const KIDS_FOCUS = ['Vermaak voor kinderen', 'Kindvriendelijk', 'Kinderhoek', 'Pannenkoeken'];

/** Kindvriendelijke kenmerken van een zaak en de directe omgeving. */
export function kidSignals(v, playgrounds = [], petZoos = [], eetKids = new Set(), eetFun = new Set()) {
  const out = [];
  if (eetFun.has(v.eetId)) out.push('Vermaak voor kinderen');
  if (eetKids.has(v.eetId)) out.push('Kindvriendelijk');
  if (v.kidsArea) out.push('Kinderhoek');
  const play = Math.min(Infinity, ...playgrounds.map(p => haversine(p, v)));
  if (play <= 60) out.push('Speeltuin naast de deur');
  else if (play <= 150) out.push('Speeltuin vlakbij');
  if (petZoos.some(p => haversine(p, v) <= 300)) out.push('Kinderboerderij vlakbij');
  if (v.pancake) out.push('Pannenkoeken');
  if (v.highchair) out.push('Kinderstoel');
  if (v.changingTable) out.push('Verschoontafel');
  return out;
}

const JUNCTION_NEAR = 2500, STATION_NEAR = 1000; // meter, hemelsbreed
/** Kenmerken die tellen voor een zakelijke afspraak: vergaderzalen en bereikbaarheid. */
export function accessSignals(v, junctions = [], stations = []) {
  const out = [];
  if (v.meetingRooms) out.push('Vergaderzalen');
  if (junctions.some(p => haversine(p, v) <= JUNCTION_NEAR)) out.push('Snelweg vlakbij');
  if (stations.some(p => haversine(p, v) <= STATION_NEAR)) out.push('Station op loopafstand');
  return out;
}

/** Hotels die zich op vergaderen richten; een duwtje, geen voorwaarde. */
const MEETING_HOTELS = /van der valk|postillion|bilderberg|novotel|fletcher/i;

const isMeetingPlace = v => ['hotel', 'conference_centre'].includes(v.kind);

/** Geschiktheid voor een zakelijke afspraak, 0 tot 10. Bereikbaarheid hangt af van ieders vervoer. */
export function businessScore(v, modes) {
  const has = x => v.access?.includes(x);
  let s = isMeetingPlace(v) ? 3 : 2;
  if (has('Snelweg vlakbij')) s += modes.includes('car') ? 3 : 0;
  if (has('Station op loopafstand')) s += modes.includes('transit') ? 3 : 1;
  if (has('Vergaderzalen')) s += 2;
  if (MEETING_HOTELS.test(v.name)) s += 1.5;
  if (v.stars >= 4) s += 1;
  else if (v.stars && v.stars < 3) s -= 1.5;
  if (v.website) s += 0.5;
  const adj = adjustedRating(v);
  if (adj != null) s += (adj - TOP_RATED_MIN) / 15;
  return Math.max(0, Math.min(10, Math.round(s * 10) / 10));
}

export function passesFilters(v, filters, moment, { kids = false, relaxRating = false, business = false, adults = false, what = null } = {}) {
  if (v.gone) return false; // volgens Eet.nu gestopt
  if (filters.has('wheelchair') && v.wheelchair !== 'yes') return false;
  if (filters.has('dogs') && !v.dogs) return false;
  if (filters.has('openOnly') && venueOpen(v, moment) === false) return false;
  if (what === 'activity') return kids ? !!v.forKids : !!v.forAll; // cijfers, prijs en keuken zijn hier niet bekend
  if (what === 'hightea' && !v.highTea) return false;
  if (what === 'terrace' && !v.terrace) return false;
  // Veel cafés gaan pas om tien uur open: bij ontbijt vallen zaken af die dan zeker dicht zijn.
  if (what === 'breakfast' && venueOpen(v, moment) === false) return false;
  // "Zonder kids" staat nergens geregistreerd; we laten zaken weg die zich juist op kinderen richten.
  if (adults && v.kids?.some(k => KIDS_FOCUS.includes(k))) return false;
  if (business && isMeetingPlace(v)) {
    // Hotels zijn vaak een keten en staan zelden met een cijfer op Eet.nu: alleen echt slechte cijfers vallen af.
    if (filters.has('topRated') && (adjustedRating(v) ?? 100) < 65) return false;
    filters = new Set([...filters].filter(f => f !== 'topRated' && f !== 'noChains'));
  }
  // Ook als we soepeler kijken: een zaak met een echt slecht cijfer raden we niet aan.
  if (filters.has('topRated') && relaxRating && (adjustedRating(v) ?? 100) < 65) return false;
  if (filters.has('topRated') && !relaxRating && !((adjustedRating(v) ?? 0) >= TOP_RATED_MIN)) return false;
  if (filters.has('noChains') && v.chain) return false;
  if (filters.has('terrace') && !v.terrace) return false;
  if (filters.has('veg') && !v.veg) return false;
  if (['vegan', 'glutenfree', 'halal', 'romantic'].some(k => filters.has(k) && !v[k])) return false;
  // De prijs weten we pas na het ophalen van de details; tot dan blijft een zaak meedoen.
  const prices = [...filters].map(f => EXTRA_FILTERS[f]?.price).filter(Boolean);
  if (prices.length && (v.price ? !prices.includes(Math.min(3, v.price.length)) : v.detailed)) return false;
  if (kids && (['bar', 'pub'].includes(v.kind) || !hasPlay(v))) return false;
  return true;
}

/* ── Eerlijkheid en rangschikking ── */
/** Reistijden (minuten) per persoon → kerncijfers, of null als iemand er niet komt. */
export function fairness(times) {
  if (!times?.length || times.some(t => t == null)) return null;
  const max = Math.max(...times), min = Math.min(...times);
  return { max, min, diff: max - min, total: times.reduce((s, t) => s + t, 0) };
}

const SIZE_BONUS = { city: 12, town: 6, station: 6, village: 1, custom: 0, route: 0 };

/**
 * Score voor een plaats om af te spreken: zo kort mogelijk voor wie het verst reist,
 * zo gelijk mogelijk verdeeld, en liefst een stad met een centrum. Lager is beter.
 */
export function townPenalty(town) {
  const f = fairness(town.times);
  if (!f) return Infinity;
  return f.max + 0.5 * f.diff - (SIZE_BONUS[town.kind] ?? 0);
}

/** Met een reistijdgrens gaan plaatsen voor die er (het meest) binnen blijven; `over` is de overschrijding in minuten. */
export function rankTowns(towns, limit = 4, limits = []) {
  const ranked = towns.map(t => ({ ...t, penalty: townPenalty(t), over: overLimit(t.times || [], limits) }))
    .filter(t => Number.isFinite(t.penalty))
    .sort((a, b) => a.over - b.over || a.penalty - b.penalty);
  const out = [];
  for (const t of ranked) {
    if (out.some(o => haversine(o, t) < 2500)) continue; // geen twee keuzes in dezelfde plaats
    out.push(t);
    if (out.length === limit) break;
  }
  return out;
}

/**
 * Aanbevolen = kwaliteit min extra reistijd. Eén kwaliteitspunt weegt als
 * vier minuten extra reistijd voor wie het verst reist.
 */
export function recommendScore(v, bestMax) {
  if (!v.fair) return -Infinity;
  return v.quality * 4 - (v.fair.max - bestMax) - 0.5 * v.fair.diff;
}

/** Sorteer plekken. Wat op `moment` zeker dicht is, komt onder alles wat open of onbekend is. */
export function sortVenues(list, mode, moment = null) {
  const incomplete = v => !v.fair;
  const closed = new Set(moment ? list.filter(v => venueOpen(v, moment) === false) : []);
  return list.slice().sort((a, b) => {
    if (closed.has(a) !== closed.has(b)) return closed.has(a) ? 1 : -1;
    if (incomplete(a) !== incomplete(b)) return incomplete(a) ? 1 : -1;
    if (incomplete(a)) return a.distToMid - b.distToMid;
    if (mode === 'fair') return (a.fair.diff - b.fair.diff) || (a.fair.max - b.fair.max);
    if (mode === 'fast') return (a.fair.max - b.fair.max) || (a.fair.total - b.fair.total);
    return (b.rec - a.rec) || (a.distToMid - b.distToMid);
  });
}

/** Tot hoe laat "die nacht" loopt: vier uur 's ochtends na de afspraak. */
export function nightEnd(when) {
  const d = new Date(when);
  if (d.getHours() >= 4) d.setDate(d.getDate() + 1);
  d.setHours(4, 0, 0, 0);
  return d;
}
/** Vertrektijd van de laatste OV-reis na `after`, of null. */
export function pickLast(itineraries, after) {
  const starts = itineraries.map(it => new Date(it.startTime)).filter(d => d > after);
  return starts.length ? new Date(Math.max(...starts)) : null;
}

/* ── Agenda (.ics) ── */
const icsEscape = s => String(s).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n');
const icsDate = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function buildIcs({ title, location, start, minutes = 120, description = '', uid }) {
  const end = new Date(start.getTime() + minutes * 60000);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Meet in the Middle//NL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid || `${icsDate(start)}-${Math.random().toString(36).slice(2)}`}@meetinthemiddle`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsEscape(title)}`,
    `LOCATION:${icsEscape(location)}`,
    `DESCRIPTION:${icsEscape(description)}`,
    'END:VEVENT', 'END:VCALENDAR', ''
  ].join('\r\n');
}

/* ── Deelbare zoekopdracht in de URL-hash ── */
const fmtLoc = l => `${l.lat.toFixed(5)},${l.lon.toFixed(5)},${l.label}`;
function parseLoc(v) {
  if (!v) return null;
  const [lat, lon, ...label] = v.split(',');
  const la = Number(lat), lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
  return { lat: la, lon: lo, label: label.join(',').trim().slice(0, 120) || `${la.toFixed(4)}, ${lo.toFixed(4)}` };
}

export function encodeState(s) {
  const p = new URLSearchParams();
  s.persons.forEach(l => p.append('p', l ? fmtLoc(l) : ''));
  // Reist iedereen hetzelfde, dan één waarde (zoals in oude links); anders één per persoon.
  p.set('m', new Set(s.modes).size === 1 ? s.modes[0] : s.modes.join(','));
  p.set('o', s.occasion);
  if (s.who) p.set('c', s.who);
  if (s.filters.size) p.set('f', [...s.filters].join(','));
  if (s.when) p.set('w', s.when);
  if (s.limits?.some(Boolean)) p.set('x', s.limits.map(l => l || '').join(','));
  (s.ballot || []).forEach(v => p.append('k', fmtLoc({ ...v, label: v.name })));
  if (s.invite) p.set('inv', '1');
  if (s.town) p.set('t', fmtLoc({ ...s.town, label: s.town.name }));
  if (s.venue) p.set('v', fmtLoc({ ...s.venue, label: s.venue.name }));
  return p.toString();
}

export function decodeState(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  let persons = p.getAll('p').slice(0, MAX_PERSONS).map(parseLoc);
  if (!persons.length && (p.has('a') || p.has('b'))) persons = [parseLoc(p.get('a')), parseLoc(p.get('b'))]; // oude links
  while (persons.length < 2) persons.push(null);
  const when = p.get('w');
  const m = (p.get('m') || '').split(',').map(x => (Object.hasOwn(MODES, x) ? x : null));
  const [oldWhat, oldWho] = Object.hasOwn(OLD_OCCASIONS, p.get('o')) ? OLD_OCCASIONS[p.get('o')] : [];
  const known = (set, key) => (Object.hasOwn(set, key) ? key : null);
  const x = (p.get('x') || '').split(',').map(Number);
  return {
    persons,
    modes: m.some(Boolean) ? persons.map((_, i) => (m.length === 1 ? m[0] : m[i]) || 'car') : null,
    occasion: oldWhat || known(OCCASIONS, p.get('o')),
    who: oldWho || known(COMPANY, p.get('c')),
    filters: p.has('f') ? new Set((p.get('f') || '').split(',').filter(f => known(EXTRA_FILTERS, f))) : null,
    when: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when || '') ? when : null,
    limits: persons.map((_, i) => (LIMITS.includes(x[i]) ? x[i] : null)),
    ballot: p.getAll('k').slice(0, 3).map(parseLoc).filter(Boolean), // stemlijst
    invite: p.get('inv') === '1',
    town: parseLoc(p.get('t')),   // gekozen plaats
    venue: parseLoc(p.get('v'))   // voorgestelde zaak
  };
}
