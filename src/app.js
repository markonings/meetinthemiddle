import {
  VENUE_TYPES, EXTRA_FILTERS, MODES, RADIUS_STEPS, FAIR_THRESHOLD_MIN,
  haversine, fmtDist, fmtMin, timeMidpoint, transitHub, decodePolyline,
  isOpenAt, passesFilters, sortVenues, encodeState, decodeState
} from './core.js';
import { geocode, reverseGeocode, osrmRoute, osrmTable, transitPlan, fetchVenues } from './api.js';

const L = window.L;
const $ = id => document.getElementById(id);
const MAX_CANDIDATES = 25;  // zoveel plekken krijgen een reistijdberekening
const PAGE_SIZE = 8;
const MIN_RESULTS = 4;      // minder gevonden? dan zoekstraal automatisch vergroten

/* ── Toestand ── */
const state = {
  a: null, b: null,
  mode: 'car',
  types: new Set(['cafe', 'restaurant']),
  filters: new Set(),
  radius: 2000,
  usedRadius: 2000,
  sort: 'fair',
  shown: PAGE_SIZE,
  mid: null,          // { lat, lon, name? }
  hubTimes: null,     // OV: { a: min, b: min }
  venues: [],
  activeId: null,
  busy: false
};

/* ── Kaart ── */
const map = L.map('map', { zoomControl: true }).setView([52.2, 5.3], 7);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);

const layers = {
  people: L.layerGroup().addTo(map),
  routes: L.layerGroup().addTo(map),
  venues: L.layerGroup().addTo(map),
  mid: L.layerGroup().addTo(map)
};
const venueMarkers = new Map();

const pin = (cls, html, size) => L.divIcon({ className: '', html: `<div class="pin ${cls}" style="width:${size}px;height:${size}px">${html}</div>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });

function drawPeople() {
  layers.people.clearLayers();
  if (state.a) L.marker([state.a.lat, state.a.lon], { icon: pin('pin-a', 'A', 28), title: 'Persoon A', zIndexOffset: 500 }).bindTooltip(`A: ${state.a.label}`).addTo(layers.people);
  if (state.b) L.marker([state.b.lat, state.b.lon], { icon: pin('pin-b', 'B', 28), title: 'Persoon B', zIndexOffset: 500 }).bindTooltip(`B: ${state.b.label}`).addTo(layers.people);
  const pts = [state.a, state.b].filter(Boolean).map(p => [p.lat, p.lon]);
  if (pts.length === 2) map.fitBounds(pts, { padding: [50, 50] });
  else if (pts.length === 1) map.setView(pts[0], 12);
}

function drawMid() {
  layers.mid.clearLayers();
  if (!state.mid) return;
  const m = L.marker([state.mid.lat, state.mid.lon], { icon: pin('pin-mid', '🤝', 40), draggable: true, title: 'Middelpunt (sleepbaar)', zIndexOffset: 50, keyboard: true });
  m.bindTooltip(state.mid.name ? `Middelpunt: ${state.mid.name}` : 'Middelpunt');
  m.on('dragend', () => {
    const { lat, lng } = m.getLatLng();
    searchAround({ lat, lon: lng }, { dragged: true });
  });
  m.addTo(layers.mid);
  $('mapHint').hidden = false;
}

function drawLine(coordsLatLon, color, dashed = false) {
  L.polyline(coordsLatLon, { color, weight: 5, opacity: .6, dashArray: dashed ? '6 8' : null }).addTo(layers.routes);
}

function drawItinerary(it, color) {
  for (const leg of it.legs || []) {
    if (!leg.legGeometry?.points) continue;
    drawLine(decodePolyline(leg.legGeometry.points, leg.legGeometry.precision ?? 6), color, leg.mode === 'WALK');
  }
}

/* ── Status en meldingen ── */
function setStatus(msg, { error = false } = {}) {
  const el = $('status');
  el.replaceChildren();
  el.hidden = !msg;
  el.classList.toggle('bad', error);
  if (!msg) return;
  if (!error) { const s = document.createElement('span'); s.className = 'spin'; el.append(s); }
  el.append(document.createTextNode(msg));
}

function formError(msg) {
  $('formError').textContent = msg || '';
  $('formError').hidden = !msg;
}

let toastTimer;
function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 2600);
}

/* ── Formulierbesturing ── */
function toggleGroup(container, entries, isOn, onClick) {
  container.replaceChildren(...entries.map(([key, cfg]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.key = key;
    btn.textContent = cfg.icon ? `${cfg.icon} ${cfg.label}` : cfg.label;
    btn.setAttribute('aria-pressed', String(isOn(key)));
    btn.addEventListener('click', () => { onClick(key); refreshGroups(); });
    return btn;
  }));
}

function refreshGroups() {
  document.querySelectorAll('#modeGroup button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.key === state.mode)));
  document.querySelectorAll('#typeGroup button').forEach(b => b.setAttribute('aria-pressed', String(state.types.has(b.dataset.key))));
  document.querySelectorAll('#filterGroup button').forEach(b => b.setAttribute('aria-pressed', String(state.filters.has(b.dataset.key))));
  document.querySelectorAll('#sortGroup button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.key === state.sort)));
}

function buildControls() {
  toggleGroup($('modeGroup'), Object.entries(MODES), k => k === state.mode, k => { state.mode = k; markStale(); });
  toggleGroup($('typeGroup'), Object.entries(VENUE_TYPES), k => state.types.has(k), k => {
    if (state.types.has(k) && state.types.size === 1) { toast('Kies minstens één soort plek'); return; }
    state.types.has(k) ? state.types.delete(k) : state.types.add(k);
    markStale();
  });
  toggleGroup($('filterGroup'), Object.entries(EXTRA_FILTERS), k => state.filters.has(k), k => {
    state.filters.has(k) ? state.filters.delete(k) : state.filters.add(k);
    research();
  });
  const SORTS = { fair: { label: '⚖️ Eerlijkst' }, fast: { label: '⏱ Snelst samen' }, distance: { label: '📍 Dichtst bij midden' } };
  toggleGroup($('sortGroup'), Object.entries(SORTS), k => k === state.sort, k => { state.sort = k; state.shown = PAGE_SIZE; renderResults(); });

  const sel = $('radiusSel');
  sel.replaceChildren(...RADIUS_STEPS.map(r => new Option(fmtDist(r), r)));
  sel.value = state.radius;
  sel.addEventListener('change', () => { state.radius = Number(sel.value); markStale(); });

  // Standaard: eerstvolgende hele uur, of morgen 19:00 als het al laat is.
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
function whenString() { return `${$('whenDate').value}T${$('whenTime').value}`; }
function onWhenChange() {
  if (state.mode === 'transit') markStale();          // OV-tijden hangen af van het tijdstip
  else if (state.filters.has('openOnly')) research();  // andere set open plekken
  else if (state.venues.length) renderResults();       // alleen de open/dicht-labels verversen
}

function markStale() {
  if (!state.venues.length && !state.mid) return;
  setStatus('');
  const el = $('empty');
  $('resList').replaceChildren();
  $('moreBtn').hidden = true;
  el.hidden = false;
  el.textContent = 'Instellingen gewijzigd. Klik op “Zoek een plek in het midden” voor nieuwe resultaten.';
}

/* ── Adres-autocomplete (Photon) ── */
function setupAutocomplete(who) {
  const input = $(`addr${who}`);
  const list = $(`sug${who}`);
  let items = [], active = -1, timer, ctrl;

  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
  const choose = i => {
    const it = items[i];
    if (!it) return;
    setPerson(who, { lat: it.lat, lon: it.lon, label: it.label });
    input.value = it.label;
    close();
  };
  const highlight = i => {
    active = i;
    [...list.children].forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    if (i >= 0) input.setAttribute('aria-activedescendant', `sug${who}-${i}`);
  };

  input.addEventListener('input', () => {
    if (state[who.toLowerCase()]) { setPerson(who, null); }
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 3) { close(); return; }
    timer = setTimeout(async () => {
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        const other = state[who === 'A' ? 'b' : 'a'];
        const c = map.getCenter();
        items = await geocode(q, other || { lat: c.lat, lon: c.lng }, ctrl.signal);
      } catch (err) {
        if (err.name !== 'AbortError') console.warn(err);
        return;
      }
      list.replaceChildren(...items.map((it, i) => {
        const li = document.createElement('li');
        li.id = `sug${who}-${i}`; li.setAttribute('role', 'option');
        li.append(document.createTextNode(it.title));
        if (it.subtitle) { const s = document.createElement('small'); s.textContent = it.subtitle; li.append(s); }
        li.addEventListener('mousedown', e => { e.preventDefault(); choose(i); });
        return li;
      }));
      list.hidden = !items.length;
      input.setAttribute('aria-expanded', String(!!items.length));
      highlight(items.length ? 0 : -1);
    }, 280);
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

function setPerson(who, loc) {
  state[who.toLowerCase()] = loc;
  $(`addr${who}`).classList.toggle('ok', !!loc);
  formError('');
  drawPeople();
  if (loc) markStale();
}

function locate(who) {
  if (!navigator.geolocation) { toast('Je browser ondersteunt geen locatiebepaling'); return; }
  const input = $(`addr${who}`);
  input.value = 'Locatie bepalen…';
  navigator.geolocation.getCurrentPosition(async pos => {
    const { latitude: lat, longitude: lon } = pos.coords;
    let label = 'Mijn locatie';
    try { label = await reverseGeocode(lat, lon); } catch { /* label blijft generiek */ }
    input.value = label;
    setPerson(who, { lat, lon, label });
  }, () => { input.value = ''; toast('Locatie niet beschikbaar of geen toestemming'); }, { enableHighAccuracy: false, timeout: 10000 });
}

/* ── Zoeken ── */
async function onSubmit(e) {
  e?.preventDefault();
  if (state.busy) return;
  if (!state.a || !state.b) { formError('Kies voor allebei een adres uit de suggesties.'); return; }
  if (haversine(state.a, state.b) < 500) { formError('De twee adressen liggen vrijwel op dezelfde plek.'); return; }
  formError('');
  history.replaceState(null, '', '#' + currentHash());

  setBusy(true);
  clearSearchLayers();
  try {
    const when = getWhen();
    if (state.mode === 'transit') {
      setStatus('OV-reis tussen A en B plannen…');
      const it = await transitPlan(state.a, state.b, when, true);
      const hub = transitHub(it);
      if (!hub) throw new Error('Kon geen overstappunt halverwege vinden. Probeer auto of fiets.');
      await searchAround(hub, { name: hub.name, keepBusy: true });
    } else {
      setStatus('Route tussen A en B berekenen…');
      const route = await osrmRoute(MODES[state.mode].osrm, state.a, state.b);
      drawLine(route.coords.map(([lon, lat]) => [lat, lon]), '#6366f1');
      const mid = timeMidpoint(route.coords, route.durations);
      await searchAround(mid, { keepBusy: true });
    }
  } catch (err) {
    console.error(err);
    setStatus(err.message || 'Er ging iets mis.', { error: true });
  } finally {
    setBusy(false);
  }
}

function setBusy(b) {
  state.busy = b;
  $('findBtn').disabled = b;
  $('findBtn').textContent = b ? 'Bezig met zoeken…' : 'Zoek een plek in het midden';
}

function clearSearchLayers() {
  layers.routes.clearLayers();
  layers.venues.clearLayers();
  layers.mid.clearLayers();
  venueMarkers.clear();
  state.venues = []; state.mid = null; state.hubTimes = null; state.activeId = null;
  $('results').hidden = true;
  $('mapHint').hidden = true;
}

/**
 * Zoek horeca rond een punt en bereken per plek de reistijd voor A en B.
 * Wordt ook aangeroepen als iemand het middelpunt versleept.
 */
async function searchAround(point, { name = null, dragged = false, keepBusy = false } = {}) {
  if (!keepBusy) { if (state.busy) return; setBusy(true); }
  const when = getWhen();
  try {
    state.mid = { lat: point.lat, lon: point.lon, name: dragged ? null : name, dragged };
    state.shown = PAGE_SIZE;
    state.activeId = null;
    if (dragged) layers.routes.clearLayers();
    drawMid();
    history.replaceState(null, '', '#' + currentHash());

    // OV: reistijd naar het middelpunt per persoon, daarna lopen naar de plek.
    if (state.mode === 'transit') {
      setStatus('OV-reistijden naar het middelpunt plannen…');
      const [itA, itB] = await Promise.all([transitPlan(state.a, point, when), transitPlan(state.b, point, when)]);
      state.hubTimes = { a: Math.round(itA.duration / 60), b: Math.round(itB.duration / 60) };
      layers.routes.clearLayers();
      drawItinerary(itA, getCss('--a'));
      drawItinerary(itB, getCss('--b'));
    }

    // Horeca ophalen; bij te weinig resultaten de straal stapsgewijs vergroten.
    let radius = state.radius, candidates = [];
    for (;;) {
      setStatus(`Horeca zoeken binnen ${fmtDist(radius)}…`);
      const found = await fetchVenues(state.types, point, radius, {
        onRetry: (round, wait) => setStatus(`Horecadatabase is druk, nieuwe poging ${round} van 2 over ${wait / 1000} s…`)
      });
      candidates = found
        .map(v => ({ ...v, distToMid: haversine(point, v) }))
        .filter(v => passesFilters(v, state.filters, when));
      const next = RADIUS_STEPS.find(r => r > radius);
      if (candidates.length >= MIN_RESULTS || !next) break;
      radius = next;
    }
    state.usedRadius = radius; // kan groter zijn dan de gekozen straal; de keuze zelf blijft staan

    candidates.sort((x, y) => x.distToMid - y.distToMid);
    candidates = candidates.slice(0, MAX_CANDIDATES);

    if (candidates.length) {
      setStatus(`Reistijden berekenen voor ${candidates.length} plekken…`);
      await addTravelTimes(candidates, point);
    }
    state.venues = candidates;
    setStatus('');
    renderResults({ fit: true });
  } catch (err) {
    console.error(err);
    setStatus(err.message || 'Er ging iets mis.', { error: true });
  } finally {
    if (!keepBusy) setBusy(false);
  }
}

async function addTravelTimes(venues, point) {
  let timesA, timesB;
  if (state.mode === 'transit') {
    // Loopafstand vanaf het OV-middelpunt naar elke plek.
    const [walk] = await osrmTable('foot', [point], venues);
    timesA = walk.map(s => (s == null ? null : state.hubTimes.a + Math.round(s / 60)));
    timesB = walk.map(s => (s == null ? null : state.hubTimes.b + Math.round(s / 60)));
  } else {
    const [rowA, rowB] = await osrmTable(MODES[state.mode].osrm, [state.a, state.b], venues);
    timesA = rowA.map(s => (s == null ? null : Math.round(s / 60)));
    timesB = rowB.map(s => (s == null ? null : Math.round(s / 60)));
  }
  venues.forEach((v, i) => {
    v.timeA = timesA[i]; v.timeB = timesB[i];
    const ok = v.timeA != null && v.timeB != null;
    v.diff = ok ? Math.abs(v.timeA - v.timeB) : Infinity;
    v.total = ok ? v.timeA + v.timeB : Infinity;
  });
}

/** Opnieuw zoeken rond het huidige middelpunt (na een andere wens of een ander tijdstip). */
function research() {
  if (state.mid && !state.busy) searchAround(state.mid, { name: state.mid.name, dragged: state.mid.dragged });
}

/* ── Resultaten tonen ── */
const getCss = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

function openState(v, when) {
  const o = isOpenAt(v.openingHours, when);
  if (o === true) return { cls: 'b-open', txt: 'Open' };
  if (o === false) return { cls: 'b-closed', txt: 'Dicht op dat moment' };
  return { cls: 'b-unknown', txt: v.openingHours ? 'Openingstijden: zie site' : 'Openingstijden onbekend' };
}

function renderSummary() {
  const el = $('summary');
  el.replaceChildren();
  const m = MODES[state.mode];
  const strong = t => { const s = document.createElement('strong'); s.textContent = t; return s; };
  const fair = state.venues.filter(v => v.diff < FAIR_THRESHOLD_MIN).length;
  el.append(
    strong(state.mid?.name ? `Middelpunt: ${state.mid.name}` : state.mid?.dragged ? 'Zelf gekozen middelpunt' : 'Middelpunt: halverwege de reistijd'),
    document.createElement('br'),
    document.createTextNode(`${m.icon} ${m.label} · ${state.venues.length} plekken gevonden binnen ${fmtDist(state.usedRadius)}${state.usedRadius > state.radius ? ' (zoekgebied automatisch vergroot)' : ''}` + (state.venues.length ? ` · ${fair} met minder dan ${FAIR_THRESHOLD_MIN} min verschil` : ''))
  );
  if (state.hubTimes) {
    el.append(document.createElement('br'), document.createTextNode(`Naar het station: A ${fmtMin(state.hubTimes.a)}, B ${fmtMin(state.hubTimes.b)} (aankomst ${$('whenTime').value})`));
  }
}

function renderResults({ fit = false } = {}) {
  $('results').hidden = false;
  $('empty').hidden = true;
  renderSummary();
  refreshGroups();
  const when = getWhen();
  const sorted = sortVenues(state.venues, state.sort);
  const visible = sorted.slice(0, state.shown);

  layers.venues.clearLayers();
  venueMarkers.clear();

  $('resList').replaceChildren(...visible.map((v, i) => renderCard(v, i, when)));
  visible.forEach((v, i) => {
    const mk = L.marker([v.lat, v.lon], { icon: pin(`pin-v${i === 0 ? ' top' : ''}`, String(i + 1), i === 0 ? 30 : 26), title: v.name, zIndexOffset: i === 0 ? 400 : 100 - i })
      .on('click', () => selectVenue(v.id, { scroll: true }))
      .addTo(layers.venues);
    venueMarkers.set(v.id, { mk, index: i });
  });

  $('moreBtn').hidden = sorted.length <= state.shown;
  if (!sorted.length) {
    $('empty').hidden = false;
    $('empty').textContent = `Geen plekken gevonden binnen ${fmtDist(state.usedRadius)}. Kies meer soorten plekken, zet wensen uit of sleep het middelpunt naar een stad in de buurt.`;
  }

  if (fit) {
    const pts = [[state.a.lat, state.a.lon], [state.b.lat, state.b.lon], [state.mid.lat, state.mid.lon], ...visible.map(v => [v.lat, v.lon])];
    map.fitBounds(pts, { padding: [40, 40] });
    // Mobiel: resultaten staan onder het formulier, dus daarheen scrollen.
    if (window.matchMedia('(max-width: 899px)').matches) $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function renderCard(v, i, when) {
  const li = document.createElement('li');
  li.className = 'card' + (i === 0 ? ' top' : '') + (v.id === state.activeId ? ' active' : '');
  li.dataset.id = v.id;
  li.tabIndex = 0;
  li.setAttribute('aria-label', `${i + 1}. ${v.name}, A ${fmtMin(v.timeA)}, B ${fmtMin(v.timeB)}`);

  const head = el('div', 'card-h');
  const titleBox = el('div');
  titleBox.append(el('div', 'name', v.name), el('div', 'sub', [VENUE_TYPES[Object.keys(VENUE_TYPES).find(k => VENUE_TYPES[k].amenity === v.kind)]?.label, v.cuisine, v.address].filter(Boolean).join(' · ')));
  head.append(el('span', 'num', String(i + 1)), titleBox);

  const body = el('div', 'body');
  const badges = el('div', 'badges');
  if (v.diff < FAIR_THRESHOLD_MIN) badges.append(el('span', 'badge b-fair', '⚖️ Eerlijk'));
  const o = openState(v, when);
  badges.append(el('span', `badge ${o.cls}`, o.txt));
  if (v.terrace) badges.append(el('span', 'badge b-feat', '☀️ Terras'));
  if (v.veg) badges.append(el('span', 'badge b-feat', '🌱 Vega'));
  if (v.wheelchair === 'yes') badges.append(el('span', 'badge b-feat', '♿ Toegankelijk'));
  badges.append(el('span', 'badge', `↔ ${fmtDist(v.distToMid)} van midden`));

  const icon = MODES[state.mode].icon;
  const times = el('div', 'times');
  const chip = (cls, t, who) => { const c = el('div', `tchip ${cls}`); c.append(el('b', '', fmtMin(t)), document.createTextNode(`${icon} ${who}`)); return c; };
  times.append(chip('a', v.timeA, 'Persoon A'), chip('b', v.timeB, 'Persoon B'));

  body.append(badges, times);
  if (Number.isFinite(v.diff)) body.append(el('div', 'diff', `Verschil ${fmtMin(v.diff)} · samen ${fmtMin(v.total)}`));
  else body.append(el('div', 'diff', 'Reistijd niet voor allebei te berekenen'));

  const actions = el('div', 'actions');
  const route = link('act-route', '🧭 Route', gmapsUrl(v));
  actions.append(route);
  if (v.website && /^https?:\/\//i.test(v.website)) actions.append(link('act-web', '🌐 Website', v.website));
  const share = el('button', 'act-share', '📤 Deel');
  share.type = 'button';
  share.addEventListener('click', e => { e.stopPropagation(); shareVenue(v); });
  actions.append(share);
  body.append(actions);

  li.append(head, body);
  li.addEventListener('click', () => selectVenue(v.id));
  li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectVenue(v.id); } });
  return li;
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

let selectToken = 0;
async function selectVenue(id, { scroll = false } = {}) {
  const v = state.venues.find(x => x.id === id);
  if (!v) return;
  state.activeId = id;
  document.querySelectorAll('.card').forEach(c => c.classList.toggle('active', c.dataset.id === id));
  venueMarkers.forEach(({ mk, index }, key) => {
    mk.getElement()?.firstElementChild?.classList.toggle('active', key === id);
    mk.setZIndexOffset(key === id ? 900 : 100 - index);
  });
  const card = document.querySelector(`.card[data-id="${CSS.escape(id)}"]`);
  if (scroll && card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  map.setView([v.lat, v.lon], Math.max(map.getZoom(), 14));
  venueMarkers.get(id)?.mk.bindPopup(popupNode(v), { autoPan: false }).openPopup();

  // Auto/fiets: laat beide routes naar deze plek zien.
  if (state.mode !== 'transit') {
    const token = ++selectToken;
    try {
      const profile = MODES[state.mode].osrm;
      const [ra, rb] = await Promise.all([osrmRoute(profile, state.a, v), osrmRoute(profile, state.b, v)]);
      if (token !== selectToken) return;
      layers.routes.clearLayers();
      drawLine(ra.coords.map(([lon, lat]) => [lat, lon]), getCss('--a'));
      drawLine(rb.coords.map(([lon, lat]) => [lat, lon]), getCss('--b'));
    } catch (err) { console.warn(err); }
  }
}

function popupNode(v) {
  const root = el('div');
  root.append(el('strong', '', v.name));
  if (v.address) root.append(el('div', 'sub', v.address));
  root.append(el('div', '', `A ${fmtMin(v.timeA)} · B ${fmtMin(v.timeB)}`));
  return root;
}

/* ── Delen ── */
function gmapsUrl(v) {
  const p = new URLSearchParams({ api: '1', destination: `${v.lat},${v.lon}`, travelmode: MODES[state.mode].gmaps });
  return `https://www.google.com/maps/dir/?${p}`;
}

function currentHash() {
  return encodeState({ a: state.a, b: state.b, mode: state.mode, types: state.types, filters: state.filters, radius: state.radius, when: whenString() });
}
function searchUrl() { return `${location.origin}${location.pathname}#${currentHash()}`; }

function fmtWhen(d) {
  return d.toLocaleString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

async function share({ title, text, url }) {
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return; } catch (err) { if (err.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
    toast('Gekopieerd naar het klembord');
  } catch {
    window.open(`https://wa.me/?text=${encodeURIComponent(url ? `${text}\n${url}` : text)}`, '_blank', 'noopener');
  }
}

function shareVenue(v) {
  const icon = MODES[state.mode].icon;
  const text = [
    `Zullen we afspreken bij ${v.name}?`,
    v.address,
    `🗓 ${fmtWhen(getWhen())}`,
    `${icon} ${state.a.label}: ${fmtMin(v.timeA)}`,
    `${icon} ${state.b.label}: ${fmtMin(v.timeB)}`,
    `Route: ${gmapsUrl(v)}`
  ].filter(Boolean).join('\n');
  share({ title: `Afspreken bij ${v.name}`, text });
}

/* ── Opstarten ── */
function applyHash() {
  const s = decodeState(location.hash);
  if (s.mode) state.mode = s.mode;
  if (s.types.size) state.types = s.types;
  state.filters = s.filters;
  if (s.radius) { state.radius = s.radius; $('radiusSel').value = s.radius; }
  if (s.when) { const [d, t] = s.when.split('T'); $('whenDate').value = d; $('whenTime').value = t; }
  for (const [who, loc] of [['A', s.a], ['B', s.b]]) {
    if (!loc) continue;
    state[who.toLowerCase()] = loc;
    $(`addr${who}`).value = loc.label;
    $(`addr${who}`).classList.add('ok');
  }
  refreshGroups();
  drawPeople();
  return !!(s.a && s.b);
}

buildControls();
setupAutocomplete('A');
setupAutocomplete('B');
document.querySelectorAll('[data-locate]').forEach(b => b.addEventListener('click', () => locate(b.dataset.locate)));
$('swapBtn').addEventListener('click', () => {
  [state.a, state.b] = [state.b, state.a];
  [$('addrA').value, $('addrB').value] = [$('addrB').value, $('addrA').value];
  $('addrA').classList.toggle('ok', !!state.a);
  $('addrB').classList.toggle('ok', !!state.b);
  drawPeople();
  markStale();
});
$('searchForm').addEventListener('submit', onSubmit);
$('moreBtn').addEventListener('click', () => { state.shown += PAGE_SIZE; renderResults(); });
$('shareSearchBtn').addEventListener('click', () => share({ title: 'Meet in the Middle', text: 'Waar spreken we af? Bekijk de opties halverwege:', url: searchUrl() }));

if (applyHash()) onSubmit();
