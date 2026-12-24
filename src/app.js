import {
  VENUE_TYPES, OCCASIONS, EXTRA_FILTERS, MODES, PERSON_COLORS, MAX_PERSONS, FAIR_THRESHOLD_MIN,
  haversine, centroid, maxSpread, fmtDist, fmtMin, timeMidpoint, transitHub, decodePolyline,
  isOpenAt, qualityScore, kidSignals, passesFilters, fairness, rankTowns, recommendScore, sortVenues,
  buildIcs, encodeState, decodeState, mergeSources, adjustedRating, fmtGrade, EET_EXCLUDE
} from './core.js';
import { geocode, reverseGeocode, osrmRoute, osrmTable, transitPlan, fetchVenues, fetchTowns, fetchEetnu, pool } from './api.js';

const L = window.L;
const $ = id => document.getElementById(id);
const VENUE_RADII = [1500, 3000];  // rond het centrum van de gekozen plaats
const MAX_CANDIDATES = 30;         // zoveel plekken krijgen een reistijdberekening
const PAGE_SIZE = 6;
const MIN_RESULTS = 5;
const LETTERS = 'ABCDEF';

/* ── Toestand ── */
const state = {
  persons: [null, null],   // { lat, lon, label }
  mode: 'car',
  occasion: 'food',
  filters: new Set(['topRated', 'noChains']),
  relaxed: false,          // te weinig goed beoordeelde plekken: ook onbeoordeelde tonen
  invite: false,
  sort: 'recommended',
  shown: PAGE_SIZE,
  towns: [],               // plaatsen om uit te kiezen, met reistijden
  town: null,              // gekozen plaats
  venues: [],
  usedRadius: VENUE_RADII[0],
  activeId: null,
  busy: false
};

// Eet.nu vraagt een gewone link (zonder nofollow) op elke pagina met hun gegevens; die staat in de footer.
const short = l => (l?.label || '').split(',')[0];
const personName = i => short(state.persons[i]) || `Persoon ${LETTERS[i]}`;
const occasion = () => OCCASIONS[state.occasion];

/* ── Kaart ── */
const map = L.map('map', { zoomControl: true }).setView([52.2, 5.3], 7);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);

const layers = {
  people: L.layerGroup().addTo(map),
  routes: L.layerGroup().addTo(map),
  towns: L.layerGroup().addTo(map),
  venues: L.layerGroup().addTo(map),
  mid: L.layerGroup().addTo(map)
};
const venueMarkers = new Map();

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pin = (cls, html, size, style = '') => L.divIcon({
  className: '',
  html: `<div class="pin ${cls}" style="width:${size}px;height:${size}px;${style}">${html}</div>`,
  iconSize: [size, size], iconAnchor: [size / 2, size / 2]
});

function drawPeople({ fit = true } = {}) {
  layers.people.clearLayers();
  const pts = [];
  state.persons.forEach((p, i) => {
    if (!p) return;
    pts.push([p.lat, p.lon]);
    L.marker([p.lat, p.lon], { icon: pin('pin-person', LETTERS[i], 26, `background:${PERSON_COLORS[i]}`), title: personName(i), zIndexOffset: 500 })
      .bindTooltip(p.label).addTo(layers.people);
  });
  if (!fit) return;
  if (pts.length >= 2) map.fitBounds(pts, { padding: [50, 50] });
  else if (pts.length === 1) map.setView(pts[0], 11);
}

/** Andere kandidaat-plaatsen als blauwe plaatsnaamborden, klikbaar. */
function drawTowns() {
  layers.towns.clearLayers();
  state.towns.forEach(t => {
    if (t === state.town) return;
    L.marker([t.lat, t.lon], {
      icon: L.divIcon({ className: 'town-sign-wrap', html: `<span class="town-sign">${esc(t.name)}</span>`, iconSize: null, iconAnchor: [0, 12] }),
      title: `Bekijk ${t.name}`, keyboard: true
    }).on('click', () => chooseTown(t)).addTo(layers.towns);
  });
}

function drawMid() {
  layers.mid.clearLayers();
  if (!state.town) return;
  const m = L.marker([state.town.lat, state.town.lon], {
    icon: L.divIcon({ className: '', html: '<div class="pin-meet" aria-hidden="true"></div>', iconSize: [30, 30], iconAnchor: [15, 15] }),
    draggable: true, title: 'Ontmoetingspunt, sleep om ergens anders te zoeken', zIndexOffset: 50, keyboard: true
  });
  m.bindTooltip(state.town.name, { permanent: true, direction: 'top', offset: [0, -14], className: 'meet-label' });
  m.on('dragend', () => {
    const { lat, lng } = m.getLatLng();
    customPoint({ lat, lon: lng });
  });
  m.addTo(layers.mid);
  $('mapHint').hidden = false;
}

function drawLine(coordsLatLon, color, dashed = false) {
  L.polyline(coordsLatLon, { color, weight: 4, opacity: .75, dashArray: dashed ? '4 7' : null }).addTo(layers.routes);
}

function drawItinerary(it, color) {
  for (const leg of it?.legs || []) {
    if (!leg.legGeometry?.points) continue;
    drawLine(decodePolyline(leg.legGeometry.points, leg.legGeometry.precision ?? 6), color, leg.mode === 'WALK');
  }
}

/* ── Status en meldingen ── */
function setStatus(msg, { error = false } = {}) {
  const box = $('status');
  box.replaceChildren();
  box.hidden = !msg;
  box.classList.toggle('bad', error);
  if (!msg) return;
  if (!error) box.append(el('span', 'spin'));
  box.append(document.createTextNode(msg));
}

function formError(msg) {
  $('formError').textContent = msg || '';
  $('formError').hidden = !msg;
}

let toastTimer;
function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = el('div', 'toast', msg);
  t.setAttribute('role', 'status');
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 2600);
}

function el(tag, cls = '', text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function link(cls, text, href) {
  const a = el('a', cls, text);
  a.href = href; a.target = '_blank'; a.rel = 'noopener';
  a.addEventListener('click', e => e.stopPropagation());
  return a;
}

/* ── Personen ── */
function renderPersons() {
  $('persons').replaceChildren(...state.persons.map((p, i) => {
    const wrap = el('div', 'person');
    wrap.style.setProperty('--c', PERSON_COLORS[i]);
    // Bij een uitnodiging ben jij het lege veld; de afzender staat al ingevuld.
    const me = state.invite ? Math.max(0, state.persons.findIndex(x => !x)) : 0;
    const lbl = el('label', 'lbl', i === me ? 'Jij vertrekt uit' : state.persons.length === 2 ? 'De ander vertrekt uit' : `Persoon ${LETTERS[i]} vertrekt uit`);
    lbl.htmlFor = `addr${i}`;

    const row = el('div', 'addr');
    const letter = el('span', 'letter', LETTERS[i]);
    letter.setAttribute('aria-hidden', 'true');
    const input = el('input');
    Object.assign(input, { id: `addr${i}`, type: 'text', autocomplete: 'off', value: p?.label || '' });
    input.placeholder = i === 0 ? 'Plaats of adres' : 'Plaats of adres';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', `sug${i}`);
    input.classList.toggle('ok', !!p);

    const loc = el('button', 'icon-btn');
    loc.type = 'button'; loc.title = 'Gebruik mijn locatie';
    loc.setAttribute('aria-label', 'Gebruik mijn huidige locatie');
    loc.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
    loc.addEventListener('click', () => locate(i));

    const list = el('ul', 'suggestions');
    list.id = `sug${i}`; list.setAttribute('role', 'listbox'); list.hidden = true;

    row.append(letter, input, loc);
    if (state.persons.length > 2) {
      const rm = el('button', 'icon-btn rm', '×');
      rm.type = 'button'; rm.title = 'Verwijder';
      rm.setAttribute('aria-label', `Verwijder persoon ${LETTERS[i]}`);
      rm.addEventListener('click', () => { state.persons.splice(i, 1); renderPersons(); drawPeople(); markStale(); });
      row.append(rm);
    }
    row.append(list);
    wrap.append(lbl, row);
    setupAutocomplete(i, input, list);
    return wrap;
  }));
  $('addPerson').hidden = state.persons.length >= MAX_PERSONS;
}

function setPerson(i, loc) {
  state.persons[i] = loc;
  $(`addr${i}`)?.classList.toggle('ok', !!loc);
  formError('');
  drawPeople();
  if (loc) markStale();
}

function setupAutocomplete(i, input, list) {
  let items = [], active = -1, timer, ctrl;
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
  const choose = k => {
    const it = items[k];
    if (!it) return;
    setPerson(i, { lat: it.lat, lon: it.lon, label: it.label });
    input.value = it.label;
    close();
    const next = state.persons.findIndex(p => !p); // door naar het volgende lege veld
    if (next >= 0) $(`addr${next}`)?.focus();
  };
  const highlight = k => {
    active = k;
    [...list.children].forEach((li, j) => li.setAttribute('aria-selected', String(j === k)));
    if (k >= 0) input.setAttribute('aria-activedescendant', `sug${i}-${k}`);
  };

  input.addEventListener('input', () => {
    if (state.persons[i]) setPerson(i, null);
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) { close(); return; }
    timer = setTimeout(async () => {
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        const other = state.persons.find((p, j) => p && j !== i);
        const c = map.getCenter();
        items = await geocode(q, other || { lat: c.lat, lon: c.lng }, ctrl.signal);
      } catch (err) {
        if (err.name !== 'AbortError') console.warn(err);
        return;
      }
      list.replaceChildren(...items.map((it, k) => {
        const li = el('li', '', it.title);
        li.id = `sug${i}-${k}`; li.setAttribute('role', 'option');
        if (it.subtitle) li.append(el('small', '', it.subtitle));
        li.addEventListener('mousedown', e => { e.preventDefault(); choose(k); });
        return li;
      }));
      list.hidden = !items.length;
      input.setAttribute('aria-expanded', String(!!items.length));
      highlight(items.length ? 0 : -1);
    }, 250);
  });

  input.addEventListener('keydown', e => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(Math.min(active + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(Math.max(active - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(active < 0 ? 0 : active); }
    else if (e.key === 'Escape') close();
  });
  input.addEventListener('blur', () => setTimeout(close, 120));
}

function locate(i) {
  if (!navigator.geolocation) { toast('Je browser kan je locatie niet bepalen'); return; }
  const input = $(`addr${i}`);
  input.value = 'Locatie bepalen…';
  navigator.geolocation.getCurrentPosition(async pos => {
    const { latitude: lat, longitude: lon } = pos.coords;
    let label = 'Mijn locatie';
    try { label = await reverseGeocode(lat, lon); } catch { /* label blijft generiek */ }
    input.value = label;
    setPerson(i, { lat, lon, label });
  }, () => { input.value = ''; toast('Geen toegang tot je locatie. Typ je plaats in.'); }, { timeout: 10000 });
}

/* ── Overige bediening ── */
function toggleGroup(container, entries, isOn, onClick) {
  container.replaceChildren(...entries.map(([key, cfg]) => {
    const btn = el('button', '', cfg.label);
    btn.type = 'button';
    btn.dataset.key = key;
    btn.setAttribute('aria-pressed', String(isOn(key)));
    btn.addEventListener('click', () => { onClick(key); refreshGroups(); });
    return btn;
  }));
}

function refreshGroups() {
  const set = (sel, on) => document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', String(on(b.dataset.key))));
  set('#modeGroup button', k => k === state.mode);
  set('#occasionGroup button', k => k === state.occasion);
  set('#filterGroup button', k => state.filters.has(k));
  set('#sortGroup button', k => k === state.sort);
  const extras = [...state.filters].map(f => EXTRA_FILTERS[f].label.toLowerCase());
  $('optSummary').textContent = [fmtWhenShort(getWhen()), ...extras].join(', ');
}

const SORTS = { recommended: { label: 'Aanbevolen' }, fair: { label: 'Eerlijkst' }, fast: { label: 'Snelst' } };

function buildControls() {
  toggleGroup($('modeGroup'), Object.entries(MODES), k => k === state.mode, k => { state.mode = k; markStale(); });
  toggleGroup($('occasionGroup'), Object.entries(OCCASIONS), k => k === state.occasion, k => { state.occasion = k; research(); });
  toggleGroup($('filterGroup'), Object.entries(EXTRA_FILTERS), k => state.filters.has(k), k => {
    state.filters.has(k) ? state.filters.delete(k) : state.filters.add(k);
    research();
  });
  toggleGroup($('sortGroup'), Object.entries(SORTS), k => k === state.sort, k => { state.sort = k; state.shown = PAGE_SIZE; renderVenues(); });

  // Standaard: eerstvolgende hele uur, of 19:00 als het nacht is.
  const d = new Date();
  d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1);
  if (d.getHours() >= 23 || d.getHours() < 8) { if (d.getHours() >= 23) d.setDate(d.getDate() + 1); d.setHours(19); }
  setWhen(d);
  $('whenDate').addEventListener('change', onWhenChange);
  $('whenTime').addEventListener('change', onWhenChange);
}

const pad = n => String(n).padStart(2, '0');
function setWhen(d) {
  $('whenDate').value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  $('whenTime').value = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function getWhen() {
  const [y, mo, da] = ($('whenDate').value || '').split('-').map(Number);
  const [h, mi] = ($('whenTime').value || '19:00').split(':').map(Number);
  const d = y ? new Date(y, mo - 1, da, h, mi) : new Date();
  return Number.isNaN(d.getTime()) ? new Date() : d;
}
const whenString = () => `${$('whenDate').value}T${$('whenTime').value}`;
const fmtWhenShort = d => d.toLocaleString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtWhen = d => d.toLocaleString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function onWhenChange() {
  refreshGroups();
  if (state.mode === 'transit') markStale();           // OV-tijden hangen af van het tijdstip
  else if (state.filters.has('openOnly')) research();   // andere set open plekken
  else if (state.venues.length) renderVenues();         // alleen open/dicht verversen
}

function markStale() {
  if (!state.town) return;
  setStatus('');
  $('resList').replaceChildren();
  $('moreBtn').hidden = true;
  $('empty').hidden = false;
  $('empty').textContent = 'Je hebt iets gewijzigd. Klik op “Zoek een plek in het midden” voor nieuwe resultaten.';
}

/** Opnieuw zoeken in de gekozen plaats (na een andere gelegenheid of wens). */
function research() {
  if (state.town && !state.busy) runBusy(() => loadVenues(state.town));
}

async function runBusy(fn) {
  if (state.busy) return;
  setBusy(true);
  try { await fn(); }
  catch (err) { console.error(err); setStatus(err.message || 'Er ging iets mis. Probeer het opnieuw.', { error: true }); }
  finally { setBusy(false); }
}

function setBusy(b) {
  state.busy = b;
  $('findBtn').disabled = b;
  $('findBtn').textContent = b ? 'Zoeken…' : 'Zoek een plek in het midden';
}

/* ── Zoeken: stap 1, plaatsen in het midden ── */
async function onSubmit(e) {
  e?.preventDefault();
  const filled = state.persons.filter(Boolean);
  if (filled.length < 2) {
    formError(state.persons[0] && state.persons.length === 2
      ? 'Vul ook de plaats van de ander in, of stuur een uitnodiging zodat die het zelf doet.'
      : 'Kies voor iedereen een plaats uit de suggesties.');
    return;
  }
  if (state.persons.some(p => !p)) { formError('Er is nog een lege regel. Vul die in of verwijder hem.'); return; }
  if (maxSpread(filled) < 1000) { formError('Deze plaatsen liggen vrijwel op dezelfde plek.'); return; }
  formError('');
  state.invite = false;
  $('inviteBanner').hidden = true;
  saveHash();
  document.body.classList.add('has-results');
  map.invalidateSize();

  await runBusy(async () => {
    clearSearch();
    const seed = await computeSeed();
    setStatus('Plaatsen in het midden zoeken…');
    const radius = Math.min(35000, Math.max(12000, maxSpread(state.persons) * 0.2));
    let towns = (await fetchTowns(seed, radius, { onRetry })).map(t => ({ ...t, dist: haversine(seed, t) }));
    // Steden altijd meenemen, verder de dichtstbijzijnde plaatsen.
    const big = towns.filter(t => t.kind === 'city');
    const rest = towns.filter(t => t.kind === 'town').sort((a, b) => a.dist - b.dist);
    const small = towns.filter(t => t.kind === 'village').sort((a, b) => a.dist - b.dist);
    towns = [...big, ...rest, ...(big.length + rest.length < 4 ? small : [])].slice(0, 12);
    if (seed.station) towns.unshift({ name: seed.name, lat: seed.lat, lon: seed.lon, kind: 'station' });
    if (!towns.length) towns.push({ name: 'Midden op de route', lat: seed.lat, lon: seed.lon, kind: 'route' });

    setStatus(`Reistijden naar ${towns.length} plaatsen berekenen…`);
    await addTimesToPoints(towns);
    state.towns = rankTowns(towns, 4);
    if (!state.towns.length) throw new Error('Geen plaats gevonden die voor iedereen bereikbaar is. Kies een ander vervoermiddel.');
    await loadVenues(state.towns[0], { fit: true });
  });
}

const onRetry = (round, wait) => setStatus(`De kaartdatabase is druk. Nieuwe poging ${round} van 2 over ${wait / 1000} seconden…`);

function clearSearch() {
  Object.values(layers).forEach(l => l !== layers.people && l.clearLayers());
  venueMarkers.clear();
  Object.assign(state, { towns: [], town: null, venues: [], activeId: null, shown: PAGE_SIZE });
  $('results').hidden = true;
  $('mapHint').hidden = true;
}

/** Ruw middelpunt: halverwege de reistijd bij twee personen, anders het zwaartepunt. */
async function computeSeed() {
  const [a, b] = state.persons;
  if (state.persons.length > 2) return centroid(state.persons);
  if (state.mode === 'transit') {
    setStatus('OV-reis tussen jullie plannen…');
    const it = await transitPlan(a, b, getWhen(), true);
    const hub = transitHub(it);
    if (!hub) throw new Error('Geen overstappunt halverwege gevonden. Probeer auto of fiets.');
    return { ...hub, station: true };
  }
  setStatus('Route tussen jullie berekenen…');
  const route = await osrmRoute(MODES[state.mode].osrm, a, b);
  return timeMidpoint(route.coords, route.durations);
}

/** Reistijd (minuten) van iedere persoon naar elk punt; zet `times` op elk punt. */
async function addTimesToPoints(points) {
  if (state.mode !== 'transit') {
    const rows = await osrmTable(MODES[state.mode].osrm, state.persons, points);
    points.forEach((pt, j) => { pt.times = rows.map(r => (r[j] == null ? null : Math.round(r[j] / 60))); });
    return;
  }
  // OV: eerst met de auto voorsorteren, dan echte OV-reizen voor de beste vijf plaatsen.
  let shortlist = points;
  if (points.length > 5) {
    const rows = await osrmTable('car', state.persons, points);
    shortlist = points
      .map((pt, j) => ({ pt, max: Math.max(...rows.map(r => r[j] ?? Infinity)) }))
      .sort((x, y) => x.max - y.max).slice(0, 5).map(x => x.pt);
    points.forEach(pt => { pt.times = null; });
  }
  const when = getWhen();
  const jobs = shortlist.flatMap(pt => state.persons.map((p, i) => ({ pt, p, i })));
  const results = await pool(jobs, 4, async ({ pt, p }) => {
    try { return await transitPlan(p, pt, when, true); } catch { return null; }
  });
  shortlist.forEach(pt => { pt.times = state.persons.map(() => null); pt.itineraries = []; });
  jobs.forEach((job, k) => {
    const it = results[k];
    job.pt.times[job.i] = it ? Math.round(it.duration / 60) : null;
    job.pt.itineraries[job.i] = it;
  });
}

async function chooseTown(t) {
  if (state.busy || t === state.town) return;
  await runBusy(() => loadVenues(t, { fit: true }));
}

async function customPoint(point) {
  await runBusy(async () => {
    const pt = { name: 'Zelf gekozen plek', lat: point.lat, lon: point.lon, kind: 'custom' };
    setStatus('Reistijden naar deze plek berekenen…');
    await addTimesToPoints([pt]);
    state.towns = [...state.towns.filter(t => t.kind !== 'custom').slice(0, 3), pt];
    await loadVenues(pt);
  });
}

/* ── Zoeken: stap 2, plekken in de gekozen plaats ── */
async function loadVenues(town, { fit = false } = {}) {
  state.town = town;
  state.shown = PAGE_SIZE;
  state.activeId = null;
  drawMid();
  drawTowns();
  layers.routes.clearLayers();
  town.itineraries?.forEach((it, i) => drawItinerary(it, PERSON_COLORS[i]));

  const when = getWhen();
  const occ = occasion();
  let radius = VENUE_RADII[0], list = [], all = [];
  state.relaxed = false;
  for (radius of VENUE_RADII) {
    setStatus(`${occ.label} zoeken in ${town.name}…`);
    all = await gatherVenues(town, radius, occ);
    list = all.filter(v => passesFilters(v, state.filters, when, { kids: !!occ.kids }));
    if (list.length >= MIN_RESULTS) break;
  }
  // Te weinig goed beoordeelde plekken? Dan ook plekken zonder (goede) beoordeling tonen.
  if (list.length < 3 && state.filters.has('topRated')) {
    const wider = all.filter(v => passesFilters(v, state.filters, when, { kids: !!occ.kids, relaxRating: true }));
    if (wider.length > list.length) { list = wider; state.relaxed = true; }
  }
  state.usedRadius = radius;

  // Voorselectie op kwaliteit en nabijheid, daarna echte reistijden.
  const pre = v => v.quality - v.distToMid / 400;
  list = list.sort((x, y) => pre(y) - pre(x)).slice(0, MAX_CANDIDATES);
  if (list.length) {
    setStatus(`Reistijden berekenen voor ${list.length} plekken…`);
    await addVenueTimes(list, town);
  }
  const bestMax = Math.min(...list.map(v => v.fair?.max ?? Infinity));
  list.forEach(v => { v.rec = recommendScore(v, bestMax); });
  state.venues = list;
  setStatus('');
  renderTowns();
  renderVenues({ fit });
  saveHash();
}

/**
 * OSM (alle horeca, speeltuinen) en Eet.nu (beoordelingen, labels) samen ophalen,
 * samenvoegen en verrijken met kwaliteit, kindvriendelijkheid en afstand.
 */
async function gatherVenues(town, radius, occ) {
  const tag = (on, name) => (on ? fetchEetnu(town, radius, name) : Promise.resolve([]));
  // Overpass is soms overbelast; dan gaan we door met alleen Eet.nu.
  // Na een mislukte poging een minuut lang niet opnieuw wachten op Overpass.
  const empty = { venues: [], playgrounds: [], petZoos: [] };
  const skipOsm = state.osmDownSince && Date.now() - state.osmDownSince < 60000;
  const osmOrEmpty = skipOsm ? Promise.resolve(empty) : fetchVenues(occ.types, town, radius, { deadline: 15000 })
    .then(r => { state.osmDown = false; state.osmDownSince = 0; return r; })
    .catch(err => { console.warn(err); state.osmDown = true; state.osmDownSince = Date.now(); return empty; });
  const [osm, eetAll, eetKids, eetFun, eetTerrace, eetVeg] = await Promise.all([
    osmOrEmpty,
    fetchEetnu(town, radius),
    tag(occ.kids, 'child-friendly'),
    tag(occ.kids, 'child-entertainment'),
    tag(state.filters.has('terrace'), 'terrace'),
    tag(state.filters.has('veg'), 'vegetarian')
  ]);
  const ids = list => new Set(list.map(v => v.eetId));
  const kidIds = ids(eetKids), funIds = ids(eetFun), terraceIds = ids(eetTerrace), vegIds = ids(eetVeg);
  const seen = new Set();
  const eet = [...eetAll, ...eetKids, ...eetFun]
    .filter(v => !seen.has(v.eetId) && seen.add(v.eetId))
    .filter(v => !EET_EXCLUDE.test(v.category) && (occ.eet.test(v.category) || kidIds.has(v.eetId)));
  const venues = mergeSources(osm.venues, eet);
  return venues.map(v => {
    const density = venues.reduce((n, o) => n + (o !== v && haversine(o, v) < 250 ? 1 : 0), 0);
    const out = { ...v, density, distToMid: haversine(town, v) };
    if (terraceIds.has(v.eetId)) out.terrace = true;
    if (vegIds.has(v.eetId)) out.veg = true;
    out.kids = kidSignals(out, osm.playgrounds, osm.petZoos, kidIds, funIds);
    out.quality = qualityScore(out, density);
    return out;
  });
}

async function addVenueTimes(venues, town) {
  let perPerson;
  if (state.mode === 'transit') {
    // OV naar het centrum van de plaats, plus lopen naar de zaak.
    const [walk] = await osrmTable('foot', [town], venues);
    perPerson = state.persons.map((_, i) => walk.map(s => (s == null || town.times[i] == null ? null : town.times[i] + Math.round(s / 60))));
  } else {
    const rows = await osrmTable(MODES[state.mode].osrm, state.persons, venues);
    perPerson = rows.map(r => r.map(s => (s == null ? null : Math.round(s / 60))));
  }
  venues.forEach((v, j) => {
    v.times = perPerson.map(r => r[j]);
    v.fair = fairness(v.times);
  });
}

/* ── Weergave ── */
function renderTowns() {
  $('results').hidden = false;
  $('townGroup').replaceChildren(...state.towns.map((t, k) => {
    const b = el('button', 'town');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(t === state.town));
    b.append(el('b', '', t.name));
    const f = fairness(t.times);
    b.append(el('small', '', k === 0 && t.kind !== 'custom' ? `Beste balans, max. ${fmtMin(f?.max)}` : `Max. ${fmtMin(f?.max)}, verschil ${fmtMin(f?.diff)}`));
    b.addEventListener('click', () => chooseTown(t));
    return b;
  }));
}

/**
 * Samenkomstdiagram: per persoon een lijn waarvan de lengte de reistijd is.
 * Alle lijnen eindigen bij dezelfde ruit, zodat je de verdeling in één oogopslag ziet.
 */
function renderBalance() {
  const box = $('balance');
  box.replaceChildren();
  const t = state.town;
  const times = t.times || [];
  const max = Math.max(...times.filter(x => x != null), 1);
  const head = el('div', 'bal-head');
  head.append(el('span', 'bal-town', t.name));
  const f = fairness(times);
  if (f) head.append(el('span', 'bal-note', f.diff < FAIR_THRESHOLD_MIN ? `Iedereen ongeveer even lang onderweg` : `Verschil ${fmtMin(f.diff)}`));
  box.append(head);
  const rows = el('div', 'bal-rows');
  times.forEach((m, i) => {
    const row = el('div', 'bal-row');
    row.style.setProperty('--c', PERSON_COLORS[i]);
    row.style.setProperty('--w', m == null ? '0%' : `${Math.max(8, (m / max) * 100)}%`);
    row.append(el('span', 'bal-name', personName(i)), Object.assign(el('span', 'bal-track'), { innerHTML: '<span class="bal-bar"></span>' }), el('span', 'bal-time', fmtMin(m)));
    rows.append(row);
  });
  box.append(rows);
  const notes = [MODES[state.mode].label + (state.mode === 'transit' ? `, aankomst ${$('whenTime').value}` : '')];
  if (state.usedRadius > VENUE_RADII[0]) notes.push(`zoekgebied vergroot tot ${fmtDist(state.usedRadius)}`);
  if (state.relaxed) notes.push('weinig goed beoordeelde plekken, dus ook plekken zonder beoordeling');
  if (state.osmDown) notes.push('OpenStreetMap is even onbereikbaar, dus kroegen en speeltuinen ontbreken nu');
  box.append(el('p', 'bal-foot', notes.join(', ')));
}

function renderVenues({ fit = false } = {}) {
  $('results').hidden = false;
  $('empty').hidden = true;
  $('resTitle').textContent = `${occasion().label} in ${state.town.name}`;
  renderBalance();
  refreshGroups();
  const when = getWhen();
  const sorted = sortVenues(state.venues, state.sort);
  const visible = sorted.slice(0, state.shown);

  layers.venues.clearLayers();
  venueMarkers.clear();
  $('resList').replaceChildren(...visible.map((v, i) => renderItem(v, i, when)));
  visible.forEach((v, i) => {
    const mk = L.marker([v.lat, v.lon], { icon: pin(`pin-v${i === 0 ? ' top' : ''}`, String(i + 1), i === 0 ? 28 : 24), title: v.name, zIndexOffset: i === 0 ? 400 : 100 - i })
      .on('click', () => selectVenue(v.id, { scroll: true }))
      .addTo(layers.venues);
    venueMarkers.set(v.id, { mk, index: i });
  });

  $('moreBtn').hidden = sorted.length <= state.shown;
  $('shareBar').hidden = !sorted.length;
  if (!sorted.length) {
    $('empty').hidden = false;
    $('empty').textContent = occasion().kids
      ? `Geen kindvriendelijke plekken gevonden in ${state.town.name}. Kies hierboven een andere plaats, of zet wensen uit.`
      : `Geen plekken gevonden in ${state.town.name}. Kies hierboven een andere plaats, zet “Geen ketens” uit of sleep de gele ruit op de kaart.`;
  }

  if (fit) {
    map.fitBounds([...state.persons.map(p => [p.lat, p.lon]), [state.town.lat, state.town.lon]], { padding: [40, 40] });
    if (window.matchMedia('(max-width: 899px)').matches) $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function openState(v, when) {
  const o = isOpenAt(v.openingHours, when);
  if (o === true) return { cls: 't-ok', txt: 'Open op dat moment' };
  if (o === false) return { cls: 't-bad', txt: 'Dicht op dat moment' };
  return { cls: 't-unknown', txt: 'Openingstijden onbekend' };
}

function whyText(v) {
  const bits = [];
  const adj = adjustedRating(v);
  if (adj != null && adj >= 80) bits.push(`een ${fmtGrade(v.rating)} op Eet.nu`);
  if (v.fair && v.fair.diff < FAIR_THRESHOLD_MIN) bits.push('iedereen reist ongeveer even lang');
  if (v.kids.length) bits.push(v.kids.slice(0, 2).join(' en ').toLowerCase());
  if (v.density >= 8) bits.push('midden in het centrum');
  if (v.notable) bits.push('bekende plek');
  if (!v.chain && v.website) bits.push('lokale zaak');
  if (!bits.length) return '';
  const s = bits.join(', ');
  return s[0].toUpperCase() + s.slice(1) + '.';
}

function tags(v, when) {
  const out = [];
  const o = openState(v, when);
  if (o.cls !== 't-unknown') out.push([o.cls, o.txt]); // 'onbekend' bij elke zaak is ruis
  v.kids.forEach(k => out.push(['t-kids', k]));
  if (v.terrace) out.push(['', 'Terras']);
  if (v.veg) out.push(['', 'Vegetarisch']);
  if (v.wheelchair === 'yes') out.push(['', 'Rolstoeltoegankelijk']);
  if (v.chain) out.push(['', 'Keten']);
  return out;
}

function renderItem(v, i, when) {
  const featured = i === 0;
  const li = el('li', 'item' + (featured ? ' featured' : '') + (v.id === state.activeId ? ' active' : ''));
  li.dataset.id = v.id;
  li.tabIndex = 0;
  li.setAttribute('aria-label', `${i + 1}. ${v.name}. ${(v.times || []).map((t, k) => `${personName(k)} ${fmtMin(t)}`).join(', ')}`);

  if (featured && state.sort === 'recommended') li.append(el('p', 'pick', 'Onze keuze'));
  const head = el('div', 'item-h');
  head.append(el('span', 'num', String(i + 1)));
  const title = el('div', 'item-t');
  const kind = VENUE_TYPES[Object.keys(VENUE_TYPES).find(k => VENUE_TYPES[k].amenity === v.kind)]?.label;
  title.append(el('h3', 'name', v.name), el('p', 'sub', [kind, v.cuisine].filter(Boolean).join(', ') + (v.address ? ` in ${v.address}` : '')));
  head.append(title);
  const adj = adjustedRating(v);
  if (v.rating != null && v.reviews) {
    const g = el('span', 'grade' + (adj >= 75 ? ' good' : ''), fmtGrade(v.rating));
    g.title = `${fmtGrade(v.rating)} op Eet.nu, ${v.reviews} reviews`;
    g.setAttribute('aria-label', g.title);
    head.append(g);
  }
  li.append(head);

  const times = el('p', 'times');
  (v.times || []).forEach((t, k) => {
    const s = el('span', 'time');
    s.style.setProperty('--c', PERSON_COLORS[k]);
    s.append(el('b', '', fmtMin(t)), document.createTextNode(` ${personName(k)}`));
    times.append(s);
  });
  if (!v.fair) times.append(el('span', 'time muted', 'Reistijd niet voor iedereen te berekenen'));
  li.append(times);

  if (v.rating != null && v.reviews) {
    const src = el('p', 'source');
    src.append(document.createTextNode(`${v.reviews} ${v.reviews === 1 ? 'review' : 'reviews'} op `), link('src-link', 'Eet.nu', v.eetUrl || 'https://www.eet.nu'));
    li.append(src);
  }
  const tagList = el('ul', 'tags');
  tags(v, when).slice(0, featured ? 8 : 3).forEach(([cls, txt]) => tagList.append(el('li', cls, txt)));
  li.append(tagList);

  if (featured) {
    const why = whyText(v);
    if (why) li.append(el('p', 'why', why));
  }

  const actions = el('div', 'actions');
  actions.append(link('act', 'Route', gmapsUrl(v)));
  if (v.website && /^https?:\/\//i.test(v.website)) actions.append(link('act', 'Website', v.website));
  const cal = el('button', 'act', 'In agenda');
  cal.type = 'button';
  cal.addEventListener('click', e => { e.stopPropagation(); downloadIcs(v); });
  const share = el('button', 'act act-main', 'Voorstellen');
  share.type = 'button';
  share.addEventListener('click', e => { e.stopPropagation(); shareVenue(v); });
  actions.append(cal, share);
  li.append(actions);

  li.addEventListener('click', () => selectVenue(v.id));
  li.addEventListener('keydown', e => { if (e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectVenue(v.id); } });
  return li;
}

let selectToken = 0;
async function selectVenue(id, { scroll = false } = {}) {
  const v = state.venues.find(x => x.id === id);
  if (!v) return;
  state.activeId = id;
  document.querySelectorAll('.item').forEach(c => c.classList.toggle('active', c.dataset.id === id));
  venueMarkers.forEach(({ mk, index }, key) => {
    mk.getElement()?.firstElementChild?.classList.toggle('active', key === id);
    mk.setZIndexOffset(key === id ? 900 : 100 - index);
  });
  const item = document.querySelector(`.item[data-id="${CSS.escape(id)}"]`);
  if (scroll && item) item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  map.setView([v.lat, v.lon], Math.max(map.getZoom(), 14));
  const pop = el('div');
  pop.append(el('strong', '', v.name));
  if (v.address) pop.append(el('div', '', v.address));
  pop.append(el('div', '', (v.times || []).map((t, k) => `${personName(k)} ${fmtMin(t)}`).join(', ')));
  venueMarkers.get(id)?.mk.bindPopup(pop, { autoPan: false }).openPopup();

  // Auto/fiets: laat ieders route naar deze plek zien.
  if (state.mode !== 'transit') {
    const token = ++selectToken;
    try {
      const profile = MODES[state.mode].osrm;
      const routes = await Promise.all(state.persons.map(p => osrmRoute(profile, p, v)));
      if (token !== selectToken) return;
      layers.routes.clearLayers();
      routes.forEach((r, i) => drawLine(r.coords.map(([lon, lat]) => [lat, lon]), PERSON_COLORS[i]));
    } catch (err) { console.warn(err); }
  }
}

/* ── Delen, uitnodigen, agenda ── */
function gmapsUrl(v) {
  const p = new URLSearchParams({ api: '1', destination: `${v.lat},${v.lon}`, travelmode: MODES[state.mode].gmaps });
  return `https://www.google.com/maps/dir/?${p}`;
}

function currentHash(extra = {}) {
  return encodeState({ persons: state.persons, mode: state.mode, occasion: state.occasion, filters: state.filters, when: whenString(), invite: false, ...extra });
}
function saveHash() { history.replaceState(null, '', '#' + currentHash()); }
const appUrl = hash => `${location.origin}${location.pathname}#${hash}`;

async function share({ title, text, url }) {
  const full = url ? `${text}\n\n${url}` : text;
  if (navigator.share) {
    try { await navigator.share({ title, text: full }); return; } catch (err) { if (err.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(full);
    toast('Gekopieerd. Plak het in je chat.');
  } catch {
    window.open(`https://wa.me/?text=${encodeURIComponent(full)}`, '_blank', 'noopener');
  }
}

function timesLine(v) {
  return (v.times || []).map((t, k) => `${personName(k)}: ${fmtMin(t)}`).join('\n');
}

function shareVenue(v) {
  const text = [
    `Zullen we afspreken bij ${v.name} in ${state.town.name}?`,
    v.address,
    fmtWhen(getWhen()),
    '',
    `Reistijd (${MODES[state.mode].label.toLowerCase()}):`,
    timesLine(v),
    '',
    `Route: ${gmapsUrl(v)}`
  ].filter(x => x != null).join('\n');
  share({ title: `Afspreken bij ${v.name}`, text, url: appUrl(currentHash()) });
}

function shareTop3() {
  const top = sortVenues(state.venues, state.sort).slice(0, 3);
  if (!top.length) return;
  const lines = top.map((v, k) => `${k + 1}. ${v.name}${v.address ? `, ${v.address}` : ''}\n   ${(v.times || []).map((t, i) => `${personName(i)} ${fmtMin(t)}`).join(', ')}`);
  const text = [`Waar spreken we af in ${state.town.name}? ${fmtWhen(getWhen())}.`, 'Antwoord met 1, 2 of 3.', '', ...lines].join('\n');
  share({ title: 'Waar spreken we af?', text, url: appUrl(currentHash()) });
}

function invite() {
  const me = state.persons[0];
  if (!me) { formError('Vul eerst je eigen plaats in, dan maken we de uitnodiging.'); $('addr0').focus(); return; }
  const persons = [...state.persons.filter(Boolean), null];
  const text = `Zullen we afspreken, ergens halverwege? Ik kom uit ${short(me)}. Vul via deze link je eigen plaats in, dan zie je meteen waar we kunnen afspreken.`;
  share({ title: 'Afspreken in het midden', text, url: appUrl(currentHash({ persons, invite: true })) });
}

function downloadIcs(v) {
  const ics = buildIcs({
    title: `Afspraak bij ${v.name}`,
    location: [v.name, v.address || state.town.name].join(', '),
    start: getWhen(),
    description: `${timesLine(v)}\nRoute: ${gmapsUrl(v)}`,
    uid: `${v.id.replace('/', '-')}-${whenString()}`
  });
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = el('a');
  a.href = url; a.download = `afspraak-${v.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.ics`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast('Afspraak gedownload. Open het bestand om hem in je agenda te zetten.');
}

/* ── Opstarten ── */
function applyHash() {
  const s = decodeState(location.hash);
  if (s.mode) state.mode = s.mode;
  if (s.occasion) state.occasion = s.occasion;
  if (s.filters) state.filters = s.filters;
  if (s.when) { const [d, t] = s.when.split('T'); $('whenDate').value = d; $('whenTime').value = t; }
  if (s.persons.some(Boolean)) state.persons = s.persons;
  state.invite = s.invite;
  renderPersons();
  refreshGroups();
  drawPeople();
  if (s.invite) {
    const from = state.persons.filter(Boolean).map(short).join(', ');
    $('inviteBanner').textContent = `Je bent uitgenodigd om af te spreken${from ? ` met iemand uit ${from}` : ''}. Vul je eigen plaats in en klik op zoeken.`;
    $('inviteBanner').hidden = false;
    $('intro').hidden = true;
    setTimeout(() => $(`addr${state.persons.findIndex(p => !p)}`)?.focus(), 300);
    return false;
  }
  return state.persons.length >= 2 && state.persons.every(Boolean);
}

buildControls();
$('searchForm').addEventListener('submit', onSubmit);
$('addPerson').addEventListener('click', () => {
  if (state.persons.length >= MAX_PERSONS) return;
  state.persons.push(null);
  renderPersons();
  $(`addr${state.persons.length - 1}`).focus();
});
$('inviteBtn').addEventListener('click', invite);
$('exampleBtn').addEventListener('click', () => {
  state.persons = [
    { lat: 53.2194, lon: 6.5665, label: 'Groningen' },
    { lat: 51.9244, lon: 4.4777, label: 'Rotterdam' }
  ];
  renderPersons();
  drawPeople();
  onSubmit();
});
$('moreBtn').addEventListener('click', () => { state.shown += PAGE_SIZE; renderVenues(); });
$('shareTop3').addEventListener('click', shareTop3);
$('shareSearchBtn').addEventListener('click', () => share({ title: 'Meet in the Middle', text: 'Waar spreken we af? Hier zie je de opties halverwege:', url: appUrl(currentHash()) }));

if (applyHash()) onSubmit();
