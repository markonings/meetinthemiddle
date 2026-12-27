import {
  VENUE_TYPES, OCCASIONS, COMPANY, composeOccasion, CLASHES, EXTRA_FILTERS, EET_TAGS, setTag, MODES, LIMITS, PERSON_COLORS, MAX_PERSONS, FAIR_THRESHOLD_MIN,
  haversine, splitFraction, weightedCenter, maxSpread, fmtDist, fmtMin, timeMidpoint, transitHub, decodePolyline,
  venueOpen, applyDetail, overLimit, nightEnd, pickLast, qualityScore, kidSignals, accessSignals, businessScore, passesFilters, fairness, rankTowns, recommendScore, sortVenues, normalizeVenue,
  buildIcs, encodeState, decodeState, mergeSources, arcPoints, adjustedRating, fmtGrade, isTakeaway, kidScore, walkEstimate, driveEstimate, groupCenter
} from './core.js?v=7d6a76b9';
import { ServiceError, Cancelled, cancelPending, geocode, reverseGeocode, osrmRoute, osrmTable, transitPlan, transitBefore, fetchVenues, fetchBusiness, fetchActivities, fetchTowns, fetchEetnu, fetchDetail, pool } from './api.js?v=7d6a76b9';

const L = window.L;
const $ = id => document.getElementById(id);
// Metingen lopen via /meten.js van de hoofdsite, alleen na akkoord. Nooit plaatsen, namen of links meesturen.
const meet = (naam, data) => window.meet?.(naam, data);
const VENUE_RADII = [1500, 3000];  // rond het centrum van de gekozen plaats
const KIDS_RADII = [1500, 3000, 5000]; // kidsproof is schaars: liever iets verder dan een matige gok
const BUSINESS_RADII = [5000, 10000]; // hotels liggen vaak buiten de stad, bij een afrit
const ACTIVITY_RADII = [5000, 10000]; // een dierentuin of museum ligt zelden om de hoek
const MAX_CANDIDATES = 40;         // van hooguit zoveel plekken zoeken we openingstijden en prijs op
const ENOUGH = 18;                 // zoveel plekken die open (kunnen) zijn is genoeg
const PAGE_SIZE = 6;
const MIN_RESULTS = 5;
const LETTERS = 'ABCDEF';

/* ── Toestand ── */
const state = {
  persons: [null, null],   // { lat, lon, label }
  modes: ['car', 'car'],   // vervoer per persoon, zelfde volgorde als persons
  limits: [null, null],    // langste reistijd in minuten per persoon, of geen grens
  occasion: 'dinner',
  who: null,               // met wie: zakelijk, kids, zonder kids, of geen voorkeur
  whenTouched: false,      // zelf een tijdstip gekozen? Dan passen we het niet meer aan
  link: null,              // plaats en zaak uit een deellink, voor de eerste zoekopdracht
  skipped: [],             // plaatsen waar niets te vinden was
  stale: false,            // vertrekpunt of vervoer gewijzigd tijdens het zoeken
  again: false,            // keuze gewijzigd tijdens het zoeken: daarna opnieuw zoeken
  filters: new Set(['topRated', 'noChains', 'openOnly']),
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
const occasion = () => composeOccasion(state.occasion, state.who);
const occasionTitle = () => occasion().title;
const mixed = () => new Set(state.modes).size > 1;
const anyTransit = () => state.modes.includes('transit');
/** Namen van de gebruikte vervoermiddelen: "Auto" of "Auto en OV". */
const modesLabel = () => Object.keys(MODES).filter(m => state.modes.includes(m)).map((m, i) => (i && m !== 'transit' ? MODES[m].label.toLowerCase() : MODES[m].label)).join(' en ').replace(/ en (?=.* en )/, ', ');
// Met OV moet je de zaak lopend kunnen bereiken, dus dan blijft het zoekgebied klein.
const searchRadii = () => (anyTransit() ? VENUE_RADII : state.occasion === 'activity' ? ACTIVITY_RADII : occasion().business ? BUSINESS_RADII : occasion().kids ? KIDS_RADII : VENUE_RADII);
/** "in Zwolle", of "bij Zwolle" als het zoekgebied ruimer is dan de plaats zelf. */
const whereText = () => `${occasion().business || state.occasion === 'activity' ? 'bij' : 'in'} ${state.town.name}`;

/* ── Iconen: lijntekeningen op een raster van 24 ── */
const ICONS = {
  car: '<path d="M5 11l1.6-4.2A2 2 0 0 1 8.5 5.5h7a2 2 0 0 1 1.9 1.3L19 11M5 11h14a2 2 0 0 1 2 2v4H3v-4a2 2 0 0 1 2-2zM5 17v2M19 17v2M7 14h.01M17 14h.01"/>',
  bike: '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5L9 9h6.5l3 7.5M9 9l3 7.5L15.5 9M12 16.5H5.5M8 6.5h2.5M15.5 9l-1-3H17"/>',
  transit: '<rect x="5.5" y="3.5" width="13" height="13.5" rx="3"/><path d="M5.5 11h13M9 14h.01M15 14h.01M8.5 17L6.5 20.5M15.5 17l2 3.5M10 3.5h4"/>',
  coffee: '<path d="M4 9h13v5.5a4.5 4.5 0 0 1-4.5 4.5h-4A4.5 4.5 0 0 1 4 14.5zM17 10.5h1.2a2.5 2.5 0 0 1 0 5H17M8 3v2.5M12.5 3v2.5"/>',
  breakfast: '<path d="M12 3.5v3M4.8 7.3l2 2M19.2 7.3l-2 2M2.5 15.5h3M18.5 15.5h3M7.5 15.5a4.5 4.5 0 0 1 9 0M3.5 19.5h17"/>',
  terrace: '<path d="M3 10.5a9 7 0 0 1 18 0zM12 3.5v17M7.5 20.5h9"/>',
  drinks: '<path d="M5.5 8.5h10v10a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2zM15.5 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2M9 12v5M12 12v5M5.5 8.5a2.5 2.5 0 0 1 2.2-3.7 3.3 3.3 0 0 1 6 0 2.5 2.5 0 0 1 1.8 3.7"/>',
  lunch: '<path d="M4 11.5a8 6.5 0 0 1 16 0zM3.5 14.8c1.5 0 1.5-1 2.8-1s1.4 1 2.8 1 1.5-1 2.9-1 1.4 1 2.9 1 1.4-1 2.8-1 1.3 1 2.8 1M4.5 17.5h15a2.5 2.5 0 0 1-2.5 2.5H7a2.5 2.5 0 0 1-2.5-2.5z"/>',
  dinner: '<path d="M7 3v18M4 3v4.5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2 0-3-1.5-3-5 0-3.5 1.5-6 3-6z"/>',
  cocktails: '<path d="M4 5h16l-8 8.5zM12 13.5V20M8.5 20.5h7M7 8h10M15.5 5L18 2.5"/>',
  hightea: '<path d="M5 10h12v4.5a4.5 4.5 0 0 1-4.5 4.5h-3A4.5 4.5 0 0 1 5 14.5zM17 11.5h1a2.3 2.3 0 0 1 0 4.6h-1M11 7.5c-3-1.6-2.3-4 0-3 2.3-1 3 1.4 0 3z"/>',
  activity: '<path d="M4 7.5h16v3a1.8 1.8 0 0 0 0 3.5v3H4v-3a1.8 1.8 0 0 0 0-3.5zM14.5 7.5v1.5M14.5 11.5v1.5M14.5 15.5v1.5"/>',
  adults: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M15.5 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  kids: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14a4 4 0 0 0 7 0M9 9.8h.01M15 9.8h.01M12 3.5c-1.5 1-1.2 3 .6 2.8"/>',
  business: '<rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17M12 11.5v2"/>',
  route: '<path d="M20.5 3.5L3.5 10.8l7 2.7 2.7 7z"/>',
  web: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="15" rx="3"/><path d="M4 10.5h16M8.5 3v4M15.5 3v4M12 13v4.5M9.8 15.2h4.4"/>',
  share: '<path d="M12 14.5V3.5M8.5 6.5L12 3l3.5 3.5M8 10H6.5A1.5 1.5 0 0 0 5 11.5v7.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-7.5a1.5 1.5 0 0 0-1.5-1.5H16"/>'
};
function icon(name) {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  return t.content.firstChild;
}

/* ── Kaart ── */
const desktop = window.matchMedia('(min-width: 900px)');
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const map = L.map('map', { zoomControl: false });
L.control.zoom({ position: 'topright', zoomInTitle: 'Inzoomen', zoomOutTitle: 'Uitzoomen' }).addTo(map);
function fitMap(points) {
  if (!map.getSize().x) return; // op mobiel is de kaart verborgen tot de eerste zoekopdracht
  map.fitBounds(points, desktop.matches
    ? { padding: [90, 90] }
    : { paddingTopLeft: [40, 60], paddingBottomRight: [40, 60] });
}
map.setView([52.2, 5.3], 7);
// Uitgezoomd liggen alle plekken op één hoop bovenop het midden; toon ze pas van dichtbij.
const markZoom = () => map.getContainer().classList.toggle('far', map.getZoom() < 12);
map.on('zoomend', markZoom);
markZoom();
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
  className: `icon-${cls.split(' ')[0]}`,
  html: `<div class="pin ${cls}" style="width:${size}px;height:${size}px;${style}">${html}</div>`,
  iconSize: [size, size], iconAnchor: [size / 2, size / 2]
});

function drawPeople({ fit = true } = {}) {
  layers.people.clearLayers();
  const pts = [];
  state.persons.forEach((p, i) => {
    if (!p) return;
    pts.push([p.lat, p.lon]);
    L.marker([p.lat, p.lon], { icon: pin('pin-person', LETTERS[i], 30, `background:${PERSON_COLORS[i]}`), title: personName(i), zIndexOffset: 500 })
      .bindTooltip(esc(p.label)).addTo(layers.people);
  });
  if (!fit) return;
  if (pts.length >= 2) fitMap(pts);
  else if (pts.length === 1) map.setView(pts[0], 11);
}

/** Andere kandidaat-plaatsen als klikbare labels. */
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

let hintTimer;
function drawMid() {
  layers.mid.clearLayers();
  if (!state.town) return;
  const m = L.marker([state.town.lat, state.town.lon], {
    icon: L.divIcon({ className: '', html: '<div class="pin-meet" aria-hidden="true"><span class="halves"></span></div>', iconSize: [44, 44], iconAnchor: [22, 22] }),
    draggable: true, title: 'Ontmoetingspunt, sleep om ergens anders te zoeken', zIndexOffset: 50, keyboard: true
  });
  m.bindTooltip(esc(state.town.name), { permanent: true, direction: 'top', offset: [0, -22], className: 'meet-label' });
  m.on('dragend', () => {
    const { lat, lng } = m.getLatLng();
    customPoint({ lat, lon: lng });
  });
  m.addTo(layers.mid);
  $('mapHint').hidden = false;
  $('hereBtn').hidden = false;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { $('mapHint').hidden = true; }, 7000);
}

function drawLine(coordsLatLon, color, dashed = false) {
  L.polyline(coordsLatLon, { color, weight: 6, opacity: .85, dashArray: dashed ? '4 7' : null }).addTo(layers.routes);
}

/** Bogen naar het midden; wie een echte OV-reis heeft, krijgt die route in plaats van een boog. */
function drawArcs(target, include = () => true) {
  state.persons.forEach((p, i) => {
    if (!include(i)) return;
    if (drawItinerary(target.itineraries?.[i], PERSON_COLORS[i])) return;
    const line = L.polyline(arcPoints(p, target), { color: PERSON_COLORS[i], weight: 6, noClip: true, smoothFactor: 0, className: 'arc', interactive: false }).addTo(layers.routes);
    line.getElement()?.setAttribute('pathLength', '1');
  });
}

/** Tekent een OV-reis; false als de dienst geen lijn meelevert. */
function drawItinerary(it, color) {
  const legs = (it?.legs || []).filter(leg => leg.legGeometry?.points);
  for (const leg of legs) {
    drawLine(decodePolyline(leg.legGeometry.points, leg.legGeometry.precision ?? 6), color, leg.mode === 'WALK');
  }
  return legs.length > 0;
}

/* ── Status en meldingen ── */
/* Stappen in de zoek-overlay. Alles wat hier staat gebeurt echt; de aantallen komen uit de zoekopdracht. */
const STEPS = () => ['Midden bepalen', 'Plaatsen vergelijken', `${occasion().business ? 'Zakelijke plekken' : occasion().plural} zoeken`, 'Wensen toepassen', 'Reistijden berekenen'];
const progress = { first: 1, current: 0, notes: [] };

function startProgress(first) {
  Object.assign(progress, { first, current: 0, notes: [] });
  $('searchTitle').textContent = first === 1 ? 'We zoeken jullie midden' : 'We zoeken opnieuw';
  $('searchMsg').textContent = '';
  renderProgress();
}

function renderProgress() {
  $('searchSteps').replaceChildren(...STEPS().map((label, i) => {
    const n = i + 1, li = el('li', n < progress.current ? 'done' : n === progress.current ? 'now' : '');
    li.hidden = n < progress.first;
    const text = el('span', 'step-t', label);
    if (progress.notes[n]) text.append(el('small', '', progress.notes[n]));
    li.append(el('span', 'step-dot'), text);
    return li;
  }));
}

/** Een stap begint (of krijgt een tussenstand). Een lagere stap mag: dan zoeken we verder in een andere plaats. */
function setStep(step, note = '') {
  if (!state.busy) return;
  if (step < progress.current) progress.notes.length = step;
  progress.current = step;
  progress.notes[step] = note;
  renderProgress();
  $('searchMsg').textContent = `${STEPS()[step - 1]}. ${note}`; // voor schermlezers
}

function setStatus(msg, { error = false, busy = !error } = {}) {
  if (state.busy && busy) { if (msg) setStep(progress.current || progress.first, msg); return; }
  const box = $('status');
  box.replaceChildren();
  box.hidden = !msg;
  box.classList.toggle('bad', error);
  if (!msg) return;
  box.append(document.createTextNode(msg));
}

function formError(msg) {
  $('formError').textContent = msg || '';
  $('formError').hidden = !msg;
}

/** Alleen voor schermlezers. */
function announce(msg) { $('announce').textContent = msg; }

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
/** Vervoerkeuze van één persoon, onder het vertrekpunt. */
function modePicker(i) {
  const box = el('div', 'modes');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', `Vervoer van persoon ${LETTERS[i]}`);
  toggleGroup(box, Object.entries(MODES), k => k === state.modes[i], k => {
    if (state.modes[i] === k) return;
    state.modes[i] = k;
    box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.key === k)));
    markStale();
  });
  return box;
}

/** `typed`: wat er al in de velden stond maar nog niet gekozen is; dat mag niet verdwijnen. */
const typedText = () => state.persons.map((_, i) => $(`addr${i}`)?.value || '');
function renderPersons(typed = []) {
  $('persons').replaceChildren(...state.persons.map((p, i) => {
    const wrap = el('div', 'person');
    wrap.style.setProperty('--c', PERSON_COLORS[i]);
    // Bij een uitnodiging ben jij het lege veld; de afzender staat al ingevuld.
    const me = state.invite ? Math.max(0, state.persons.findIndex(x => !x)) : 0;
    const lbl = el('label', 'cap', i === me ? 'Jij vertrekt uit' : state.persons.length === 2 ? 'De ander vertrekt uit' : `Persoon ${LETTERS[i]} vertrekt uit`);
    lbl.htmlFor = `addr${i}`;

    const row = el('div', 'addr');
    const letter = el('span', 'letter', LETTERS[i]);
    letter.setAttribute('aria-hidden', 'true');
    const input = el('input');
    Object.assign(input, { id: `addr${i}`, type: 'text', autocomplete: 'off', value: p?.label || typed[i] || '' });
    input.placeholder = 'Plaats of adres';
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

    const field = el('div', 'field');
    field.append(lbl, input);
    row.append(letter, field, loc);
    if (state.persons.length > 2) {
      const rm = el('button', 'icon-btn rm', '×');
      rm.type = 'button'; rm.title = 'Verwijder';
      rm.setAttribute('aria-label', `Verwijder persoon ${LETTERS[i]}`);
      rm.addEventListener('click', () => { const typed = typedText(); [state.persons, state.modes, state.limits, typed].forEach(a => a.splice(i, 1)); renderPersons(typed); drawPeople(); markStale(); });
      row.append(rm);
    }
    row.append(list, modePicker(i));
    wrap.append(row);
    setupAutocomplete(i, input, list);
    return wrap;
  }));
  $('addPerson').hidden = state.persons.length >= MAX_PERSONS;
  renderLimits();
}

/** Langste reistijd per persoon, onder "Wanneer en wensen". */
function renderLimits() {
  $('limitGroup').replaceChildren(...state.persons.map((_, i) => {
    const row = el('label', 'limit');
    const sel = el('select');
    sel.append(new Option('Geen grens', ''), ...LIMITS.map(m => new Option(`Hooguit ${fmtMin(m)}`, m)));
    sel.value = state.limits[i] || '';
    sel.addEventListener('change', () => { state.limits[i] = Number(sel.value) || null; refreshGroups(); markStale(); });
    row.append(el('span', '', personName(i)), sel);
    return row;
  }));
}

function setPerson(i, loc) {
  state.persons[i] = loc;
  $(`addr${i}`)?.classList.toggle('ok', !!loc);
  formError('');
  drawPeople();
  refreshTrip();
  renderLimits();
  markStale();
}

function setupAutocomplete(i, input, list) {
  let items = [], active = -1, timer, ctrl;
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
  const note = msg => {
    if (document.activeElement !== input) return;
    const li = el('li', 'none', msg);
    li.setAttribute('role', 'option'); li.setAttribute('aria-disabled', 'true');
    list.replaceChildren(li);
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    announce(msg);
  };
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
        if (err.name === 'AbortError') return;
        console.warn(err);
        items = [];
        note('De adreszoeker reageert niet. Controleer je verbinding en typ verder om het opnieuw te proberen.');
        return;
      }
      if (!items.length) { note(`Niets gevonden voor “${q}”. Probeer een plaatsnaam.`); return; }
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
  const before = input.value;
  input.value = 'Locatie bepalen…';
  navigator.geolocation.getCurrentPosition(async pos => {
    const { latitude: lat, longitude: lon } = pos.coords;
    let label = 'Mijn locatie';
    try { label = await reverseGeocode(lat, lon); } catch { /* label blijft generiek */ }
    input.value = label;
    setPerson(i, { lat, lon, label });
  }, () => { input.value = before; toast('Geen toegang tot je locatie. Typ je plaats in.'); }, { timeout: 10000 });
}

/* ── Overige bediening ── */
function toggleGroup(container, entries, isOn, onClick) {
  container.replaceChildren(...entries.map(([key, cfg]) => {
    const btn = el('button');
    if (ICONS[key]) btn.append(icon(key));
    btn.append(el('span', '', cfg.label));
    btn.type = 'button';
    btn.dataset.key = key;
    btn.setAttribute('aria-pressed', String(isOn(key)));
    btn.addEventListener('click', () => { onClick(key); refreshGroups(); });
    return btn;
  }));
}

const ACTIVITY_FILTERS = ['wheelchair', 'dogs', 'openOnly'];
/** De wensen die bij deze gelegenheid tellen. */
const activeFilters = () => [...state.filters].filter(f => (state.occasion === 'activity' ? ACTIVITY_FILTERS.includes(f) : f !== 'terrace' || state.occasion !== 'terrace'));

function refreshGroups() {
  const set = (sel, on) => document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', String(on(b.dataset.key))));
  set('#occasionGroup button', k => k === state.occasion);
  set('#whoGroup button', k => k === state.who);
  document.querySelectorAll('#whoGroup button').forEach(b => {
    b.disabled = CLASHES[state.occasion] === b.dataset.key;
    b.title = b.disabled ? `Gaat niet samen met ${OCCASIONS[state.occasion].label.toLowerCase()}` : '';
  });
  set('#filterGroup button', k => state.filters.has(k));
  set('#sortGroup button', k => k === state.sort);
  refreshTrip();
  // Bij "Terras" is een terras al vereist; de wens is dan dubbelop.
  const terraceBtn = document.querySelector('#filterGroup [data-key=terrace]');
  if (terraceBtn) terraceBtn.hidden = state.occasion === 'terrace';
  // Van een uitje zijn cijfers, prijs en keuken niet bekend.
  if (state.occasion === 'activity') document.querySelectorAll('#filterGroup button').forEach(b => { b.hidden = !ACTIVITY_FILTERS.includes(b.dataset.key); });
  else document.querySelectorAll('#filterGroup button').forEach(b => { if (b !== terraceBtn) b.hidden = false; });
  const extras = activeFilters().map(f => EXTRA_FILTERS[f].label.toLowerCase());
  if (state.limits.some(Boolean)) extras.push('reistijdgrens');
  $('optSummary').textContent = [fmtWhenShort(getWhen()), ...extras].join(', ');
}

/** Samenvatting van de zoekopdracht, zichtbaar zodra het formulier is ingeklapt. */
function refreshTrip() {
  $('tripTitle').textContent = state.persons.map((p, i) => short(p) || `Persoon ${LETTERS[i]}`).join(' en ').replace(/ en (?=.* en )/g, ', ');
  $('tripSub').textContent = `${modesLabel()}, ${occasionTitle().toLowerCase()}, ${fmtWhenShort(getWhen())}`;
}

function setEditing(on) {
  const hadFocus = $('searchForm').contains(document.activeElement);
  document.body.classList.toggle('collapsed', !on);
  $('tripBar').hidden = !document.body.classList.contains('has-results');
  $('editBtn').textContent = on ? 'Klaar' : 'Wijzig';
  $('editBtn').setAttribute('aria-expanded', String(on));
  refreshTrip();
  if (!on && hadFocus) $('editBtn').focus({ preventScroll: true });
}

/** Mobiel: terug naar de kaart met het begin van de resultaten eronder. */
function scrollToTop() {
  if (!desktop.matches) window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
  else document.querySelector('.side').scrollTop = 0;
}

const SORTS = { recommended: { label: 'Aanbevolen' }, fair: { label: 'Eerlijkst' }, fast: { label: 'Snelst' } };

function pickOccasion(k) {
  state.occasion = k;
  if (state.who && CLASHES[k] === state.who) { toast(`${COMPANY[state.who].label} en ${OCCASIONS[k].label.toLowerCase()} gaan niet samen, dus ${COMPANY[state.who].label} staat nu uit.`); state.who = null; }
  if (!state.whenTouched) {
    suggestTime();
    if (anyTransit() && state.town) { markStale(); return; } // OV-tijden hangen af van het tijdstip
  }
  research();
}

/** Logisch tijdstip bij de gelegenheid; vandaag, of morgen als dat te krap wordt. */
function suggestTime() {
  const [h, m] = OCCASIONS[state.occasion].time.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  if (d - Date.now() < 2 * 3600000) d.setDate(d.getDate() + 1);
  setWhen(d);
}

function buildControls() {
  toggleGroup($('occasionGroup'), Object.entries(OCCASIONS), k => k === state.occasion, pickOccasion);
  toggleGroup($('whoGroup'), Object.entries(COMPANY), k => k === state.who, k => { state.who = state.who === k ? null : k; research(); });
  toggleGroup($('filterGroup'), Object.entries(EXTRA_FILTERS), k => state.filters.has(k), k => {
    state.filters.has(k) ? state.filters.delete(k) : state.filters.add(k);
    research();
  });
  toggleGroup($('sortGroup'), Object.entries(SORTS), k => k === state.sort, k => { state.sort = k; state.shown = PAGE_SIZE; renderVenues(); });

  suggestTime();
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
  state.whenTouched = true;
  refreshGroups();
  if (anyTransit()) markStale();           // OV-tijden hangen af van het tijdstip
  else if (state.filters.has('openOnly')) research();   // andere set open plekken
  else if (state.venues.length) renderVenues();         // alleen open/dicht verversen
}

/** Vertrekpunt, vervoer of OV-tijd gewijzigd: de resultaten kloppen niet meer, dus haal ze weg. */
function markStale() {
  if (state.busy) { state.stale = true; return; }
  if (!state.town) return;
  clearSearch();
  setEditing(true);
  setStatus('Je hebt iets gewijzigd. Tik op “Zoek het midden” voor nieuwe resultaten.', { busy: false });
}

/** Opnieuw zoeken in de gekozen plaats (na een andere gelegenheid of wens). */
function research() {
  if (state.busy) state.again = true;
  else if (state.town) runBusy(() => loadVenues(state.town), 3);
}

function errorText(err) {
  // fetch meldt een weggevallen verbinding als (Engelse) TypeError.
  if (err instanceof TypeError || /^(HTTP \d|Time-out)/.test(err.message)) return 'Er ging iets mis bij het zoeken. Controleer je verbinding en probeer het opnieuw.';
  return err.message || 'Er ging iets mis. Probeer het opnieuw.';
}

/** Gestopt door de gebruiker. Lopende verzoeken kunnen nog binnenkomen; `alive` zorgt dat die niets meer wijzigen. */
class Stopped extends Error {}
let currentRun = 0, stopSearch = () => {};
const alive = run => { if (run !== currentRun) throw new Stopped(); };

async function runBusy(fn, firstStep = 1) {
  if (state.busy) return;
  let failed = false;
  const run = ++currentRun;
  cancelPending(); // bijvoorbeeld een route die nog getekend werd
  setBusy(true, firstStep);
  try {
    await Promise.race([fn(run), new Promise((_, reject) => { stopSearch = () => { currentRun++; cancelPending(); reject(new Stopped()); }; })]);
  } catch (err) {
    if (err instanceof Stopped) {
      setBusy(false);
      state.stale = state.again = false;
      clearSearch();
      setEditing(true);
      setStatus('Zoeken gestopt. Pas iets aan of zoek opnieuw.', { busy: false });
      return;
    }
    setBusy(false);
    console.error(err);
    setStatus(errorText(err), { error: true });
    failed = true;
  }
  setBusy(false);
  if (state.stale) { state.stale = false; state.again = false; markStale(); return; }
  if (state.again) { state.again = false; if (!failed) { research(); return; } }
  if (failed && $('results').hidden) setEditing(true); // niets gevonden: formulier weer open
  if (failed) $('status').scrollIntoView({ block: 'nearest' });
}

let slowTimer;
function setBusy(b, firstStep) {
  state.busy = b;
  $('findBtn').disabled = b;
  $('findBtn').textContent = b ? 'Zoeken…' : 'Zoek het midden';
  const box = $('searching');
  clearTimeout(slowTimer);
  if (b) {
    startProgress(firstStep);
    $('searchSlow').hidden = true;
    slowTimer = setTimeout(() => { $('searchSlow').hidden = false; }, 10000);
    if (!box.open) box.showModal();
  } else if (box.open) box.close();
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
  const wanted = state.link; // alleen de eerste zoekopdracht volgt de deellink
  state.link = null;
  state.town = null;
  state.venues = [];
  meet('zoeken_gestart', { aantal_personen: filled.length });
  saveHash(wanted || {});
  document.body.classList.add('has-results');
  setEditing(false);
  map.invalidateSize();
  drawPeople();
  scrollToTop();

  await runBusy(async run => {
    clearSearch();
    setStep(1);
    const seed = await computeSeed();
    alive(run);
    drawArcs(seed);
    setStep(2);
    const radius = Math.min(35000, Math.max(12000, maxSpread(state.persons) * 0.2));
    let towns = (await fetchTowns(seed, radius, { onRetry })).map(t => ({ ...t, dist: haversine(seed, t) }));
    // Steden altijd meenemen, verder de dichtstbijzijnde plaatsen.
    const big = towns.filter(t => t.kind === 'city');
    const rest = towns.filter(t => t.kind === 'town').sort((a, b) => a.dist - b.dist);
    const small = towns.filter(t => t.kind === 'village').sort((a, b) => a.dist - b.dist);
    // Fietst iemand mee met automobilisten of OV-reizigers, dan telt nabijheid zwaarder dan grootte.
    towns = mixed() && state.modes.includes('bike')
      ? towns.sort((a, b) => a.dist - b.dist).slice(0, 12)
      : [...big, ...rest, ...(big.length + rest.length < 4 ? small : [])].slice(0, 12);
    if (seed.station) towns.unshift({ name: seed.name, lat: seed.lat, lon: seed.lon, kind: 'station' });
    if (!towns.length) towns.push({ name: 'Midden op de route', lat: seed.lat, lon: seed.lon, kind: 'route' });

    setStep(2, towns.length === 1 ? '1 plaats in de buurt' : `${towns.length} plaatsen in de buurt`);
    await addTimesToPoints(towns);
    alive(run);
    state.towns = rankTowns(towns, 4, state.limits);
    if (state.towns.length) setStep(2, `Beste balans: ${state.towns[0].name}`);
    if (!state.towns.length) throw new Error('Geen plaats gevonden die voor iedereen bereikbaar is. Kies een ander vervoermiddel.');
    if (wanted?.town) {
      const town = await linkedTown(wanted.town);
      alive(run);
      await loadVenues(town, { fit: true, proposal: wanted.venue });
      return;
    }
    // Niets te vinden in de beste plaats? Probeer de volgende, in plaats van dood te lopen.
    for (const town of state.towns) {
      await loadVenues(town, { fit: true });
      if (state.venues.length) return;
      state.skipped.push(town.name);
    }
    state.skipped = [];
    await loadVenues(state.towns[0], { fit: true });
  });
  if (state.venues.length) meet('resultaat_getoond', { aantal_plekken: state.venues.length });
  const proposed = state.venues.find(v => v.proposed);
  if (proposed) selectVenue(proposed.id);
}

/** De plaats uit een deellink: uit de lijst als hij erbij staat, anders toegevoegd. */
async function linkedTown(loc) {
  const known = state.towns.find(t => haversine(t, loc) < 300);
  if (known) return known;
  const pt = { name: loc.label, lat: loc.lat, lon: loc.lon, kind: 'custom' };
  const run = currentRun;
  await addTimesToPoints([pt]);
  alive(run);
  state.towns = [...state.towns.slice(0, 3), pt];
  return pt;
}

const onRetry = (round, wait) => state.busy && setStatus(`De kaartdatabase is druk. Nieuwe poging ${round} van 2 over ${wait / 1000} seconden…`);

function clearSearch() {
  selectToken++; // een route die nog binnenkomt hoort hier niet meer bij
  Object.values(layers).forEach(l => l !== layers.people && l.clearLayers());
  venueMarkers.clear();
  Object.assign(state, { towns: [], town: null, venues: [], activeId: null, shown: PAGE_SIZE, skipped: [] });
  $('results').hidden = true;
  $('mapHint').hidden = true;
  $('hereBtn').hidden = true;
}

/** Ruw middelpunt: halverwege de reistijd bij twee personen, anders waar de langste reis het kortst is. Bij verschillend vervoer dichter bij de langzaamste. */
async function computeSeed() {
  const [a, b] = state.persons, [ma, mb] = state.modes;
  if (state.persons.length > 2 || state.limits.some(Boolean)) return groupCenter(state.persons, state.modes, state.limits);
  try {
    if (!mixed() && ma === 'transit') {
      setStep(1, 'OV-reis tussen jullie plannen');
      const it = await transitPlan(a, b, getWhen(), true);
      const hub = transitHub(it);
      return hub ? { ...hub, station: true } : weightedCenter(state.persons, state.modes);
    }
    setStep(1, 'Route tussen jullie berekenen');
    const route = await osrmRoute(mixed() ? 'car' : MODES[ma].osrm, a, b, undefined, { timeout: 8000, waits: [] });
    return timeMidpoint(route.coords, route.durations, splitFraction(ma, mb, haversine(a, b)));
  } catch (err) {
    // Dit punt bepaalt alleen waar we gaan zoeken; hemelsbreed geschat kan dat ook.
    if (err instanceof Cancelled) throw err;
    console.warn(err);
    return weightedCenter(state.persons, state.modes);
  }
}

/** Reistijden in minuten per persoon, elk met het eigen vervoer. OV-reizigers krijgen null. */
async function roadTimes(points) {
  const out = state.persons.map(() => null);
  await Promise.all(Object.keys(MODES).filter(m => m !== 'transit' && state.modes.includes(m)).map(async m => {
    const who = state.persons.map((_, i) => i).filter(i => state.modes[i] === m);
    const rows = await osrmTable(MODES[m].osrm, who.map(i => state.persons[i]), points);
    who.forEach((i, k) => { out[i] = rows[k].map(s => (s == null ? null : Math.round(s / 60))); });
  }));
  return out;
}

/** Reistijd (minuten) van iedere persoon naar elk punt; zet `times` op elk punt. */
async function addTimesToPoints(points) {
  const riders = state.persons.map((_, i) => i).filter(i => state.modes[i] === 'transit');
  // OV is duur om te berekenen: eerst voorsorteren met geschatte tijden, dan echte reizen voor de beste vijf plaatsen.
  const estimate = riders.length && points.length > 5;
  const [road, asCar] = await Promise.all([
    roadTimes(points),
    // Alleen om voor te sorteren, dus een schatting volstaat als de routeserver hapert.
    estimate ? osrmTable('car', riders.map(i => state.persons[i]), points, { waits: [] }).catch(err => {
      if (err instanceof Cancelled) throw err;
      return riders.map(i => points.map(pt => driveEstimate(state.persons[i], pt) * 60));
    }) : null
  ]);
  points.forEach((pt, j) => { pt.times = road.map(r => r?.[j] ?? null); });
  if (!riders.length) return;

  let shortlist = points;
  if (estimate) {
    const worst = j => Math.max(
      ...asCar.map(r => (r[j] ?? Infinity) / 60 * 1.4), // OV duurt grofweg 1,4 keer zo lang als de auto
      ...road.filter(Boolean).map(r => r[j] ?? Infinity));
    shortlist = points.map((pt, j) => ({ pt, max: worst(j) })).sort((x, y) => x.max - y.max).slice(0, 5).map(x => x.pt);
    points.forEach(pt => { if (!shortlist.includes(pt)) pt.times = null; });
  }
  const when = getWhen();
  const jobs = shortlist.flatMap(pt => riders.map(i => ({ pt, i })));
  let down = null; // laatste storing van de OV-planner zelf, iets anders dan "geen verbinding"
  const results = await pool(jobs, 4, async ({ pt, i }) => {
    if (down) return null;
    try { return await transitPlan(state.persons[i], pt, when, true); }
    catch (err) { if (err instanceof Cancelled) throw err; if (err.outage) down = err; return null; }
  });
  if (down && !results.some(Boolean)) throw down;
  shortlist.forEach(pt => { pt.itineraries = []; });
  jobs.forEach(({ pt, i }, k) => {
    pt.times[i] = results[k] ? Math.round(results[k].duration / 60) : null;
    pt.itineraries[i] = results[k];
  });
}

async function chooseTown(t) {
  if (state.busy || t === state.town) return;
  state.skipped = [];
  const before = snapshot();
  await runBusy(() => orRestore(before, () => loadVenues(t, { fit: true })), 3);
  focusTown();
}

/* Mislukt het wisselen van plaats, dan zetten we de vorige plaats met zijn plekken terug. */
const snapshot = () => Object.fromEntries(['towns', 'town', 'venues', 'usedRadius', 'relaxed', 'skipped', 'shown'].map(k => [k, state[k]]));
async function orRestore(before, task) {
  const run = currentRun;
  try { await task(); }
  catch (err) {
    if (run === currentRun && before.town && before.venues.length) {
      Object.assign(state, before);
      drawChoice();
      renderTowns();
      renderVenues();
    }
    throw err;
  }
}
/** De knoppen zijn opnieuw getekend; geef de gekozen plaats de focus terug. */
function focusTown() {
  const now = document.activeElement;
  if (!now || now === document.body || $('searching').contains(now)) document.querySelector('#townGroup [aria-pressed=true]')?.focus({ preventScroll: true });
}

async function customPoint(point) {
  const before = snapshot();
  await runBusy(run => orRestore(before, async () => {
    const pt = { name: 'Zelf gekozen plek', lat: point.lat, lon: point.lon, kind: 'custom' };
    setStep(2, 'Reistijden naar jullie eigen plek');
    await addTimesToPoints([pt]);
    alive(run);
    state.towns = [...state.towns.filter(t => t.kind !== 'custom').slice(0, 3), pt];
    await loadVenues(pt);
  }), 2);
}

/* ── Zoeken: stap 2, plekken in de gekozen plaats ── */
/** Bijvoorbeeld: "Speelplek, goed beoordeeld: 3 van 41 passen". */
function wishText(n, total) {
  const wishes = [occasion().kids && 'speelplek', occasion().adults && 'zonder kids', ...activeFilters().map(f => EXTRA_FILTERS[f].label.toLowerCase())].filter(Boolean);
  const text = `${wishes.length ? `${wishes.join(', ')}: ` : ''}${n} van ${total} ${n === 1 ? 'past' : 'passen'}`;
  return text[0].toUpperCase() + text.slice(1);
}

/** Teken de gekozen plaats, de andere plaatsen en ieders lijn ernaartoe. */
function drawChoice() {
  drawMid();
  drawTowns();
  layers.routes.clearLayers();
  drawArcs(state.town);
}

/** Zoek van de beste zaken openingstijden, prijs en labels op tot er genoeg overblijven. */
async function addDetails(list, when, fits) {
  const out = [];
  for (let i = 0; i < list.length && out.filter(v => venueOpen(v, when) !== false).length < ENOUGH; i += 9) {
    const batch = list.slice(i, i + 9);
    await Promise.all(batch.map(async v => { if (v.eetId) applyDetail(v, await fetchDetail(v.eetId)); }));
    out.push(...batch.filter(fits));
  }
  return out;
}

async function loadVenues(town, { fit = false, proposal = null } = {}) {
  const run = currentRun;
  state.town = town;
  state.shown = PAGE_SIZE;
  state.activeId = null;
  selectToken++;
  drawChoice();

  const when = getWhen();
  const occ = occasion();
  const radii = searchRadii();
  const rules = { kids: occ.kids, business: occ.business, adults: occ.adults, what: occ.what };
  // Bij kidsproof en uitjes meteen het ruimste gebied ophalen: dat scheelt trage verzoeken. Daarna filteren we op afstand.
  const once = occ.kids || occ.what === 'activity';
  let radius = radii[0], list = [], all = [], widest = null;
  state.relaxed = false;
  for (radius of radii) {
    const none = state.skipped.length ? `Niets in ${state.skipped.at(-1)}, nu ${town.name}` : whereText().replace(/^./, c => c.toUpperCase());
    setStep(3, radius === radii[0] ? none : `Verder zoeken, tot ${fmtDist(radius)} rond ${town.name}`);
    if (once) all = (widest ??= await gatherVenues(town, radii.at(-1), occ)).filter(v => v.distToMid <= radius);
    else all = await gatherVenues(town, radius, occ);
    alive(run);
    list = all.filter(v => passesFilters(v, state.filters, when, rules));
    progress.notes[3] = `${all.length} gevonden ${whereText()}`;
    setStep(4, wishText(list.length, all.length));
    if (occ.what === 'activity' && state.osmDown) throw new Error('OpenStreetMap is even niet bereikbaar, en uitjes staan alleen daar. Probeer het over een minuut opnieuw.');
    if (state.eetDown && state.osmDown) throw new Error('Eet.nu en OpenStreetMap zijn even niet bereikbaar, dus we kunnen geen plekken zoeken. Probeer het over een minuut opnieuw.');
    if (list.length >= MIN_RESULTS) break;
  }
  // Te weinig goed beoordeelde plekken? Dan ook plekken zonder (goede) beoordeling tonen.
  if (list.length < 3 && activeFilters().includes('topRated')) {
    const wider = all.filter(v => passesFilters(v, state.filters, when, { ...rules, relaxRating: true }));
    if (wider.length > list.length) { list = wider; state.relaxed = true; setStep(4, `${wishText(list.length, all.length)}, ook zonder goed cijfer`); }
  }
  state.usedRadius = radius;

  // Voorselectie op kwaliteit en nabijheid, daarna echte reistijden.
  const closedPenalty = v => (venueOpen(v, when) === false ? 100 : 0);
  const pre = v => v.quality - closedPenalty(v) - v.distToMid / (occ.business || occ.what === 'activity' ? 4000 : 400);
  list = list.sort((x, y) => pre(y) - pre(x)).slice(0, MAX_CANDIDATES);
  if (list.some(v => v.eetId)) {
    setStep(4, 'Openingstijden en prijzen opzoeken');
    list = await addDetails(list, when, v => passesFilters(v, state.filters, when, { ...rules, relaxRating: state.relaxed }));
    alive(run);
    setStep(4, wishText(list.length, all.length));
  }
  if (proposal) {
    // Een voorgestelde zaak staat er altijd bij, ook als hij door de wensen zou afvallen.
    const same = v => v.name === proposal.label && haversine(v, proposal) < 200;
    const found = list.find(same) || all.find(same)
      || { ...normalizeVenue({ type: 'voorstel', id: 1, lat: proposal.lat, lon: proposal.lon, tags: { name: proposal.label } }), kids: [], access: [], quality: 0, density: 0, distToMid: haversine(town, proposal) };
    found.proposed = true;
    if (found.eetId && !found.detailed) applyDetail(found, await fetchDetail(found.eetId));
    alive(run);
    list = [found, ...list.filter(v => v !== found)];
  }
  if (list.length) {
    setStep(5, list.length === 1 ? 'Naar 1 plek' : `Naar ${list.length} plekken`);
    await addVenueTimes(list, town);
    alive(run);
  }
  const bestMax = Math.min(...list.map(v => v.fair?.max ?? Infinity));
  list.forEach(v => { v.rec = recommendScore(v, bestMax) - 2 * overLimit(v.times || [], state.limits); });
  state.venues = list;
  setStatus('');
  renderTowns();
  renderVenues({ fit });
  saveHash();
  announce(`${list.length} ${list.length === 1 ? 'plek' : 'plekken'} gevonden ${whereText()}`);
  loadLastTrips(town);
}

/** Laatste OV-reis naar huis per OV-reiziger; komt na de resultaten binnen en houdt niets op. */
async function loadLastTrips(town) {
  if (!anyTransit()) return;
  const when = getWhen(), key = when.getTime();
  if (town.lastTrips?.key === key) return;
  const trips = { key, list: [] };
  await Promise.all(state.persons.map(async (p, i) => {
    if (state.modes[i] !== 'transit') return;
    try { trips.list[i] = { at: pickLast(await transitBefore(town, p, nightEnd(when)), new Date(key + 3600000)) }; }
    catch (err) { if (!(err instanceof Cancelled)) console.warn(err); }
  }));
  if (state.town !== town || state.busy || getWhen().getTime() !== key) return;
  town.lastTrips = trips;
  renderBalance();
}

/**
 * OSM (alle horeca, speeltuinen) en Eet.nu (beoordelingen, labels) samen ophalen,
 * samenvoegen en verrijken met kwaliteit, kindvriendelijkheid en afstand.
 */
async function gatherVenues(town, radius, occ) {
  // Eet.nu stuk? Dan door met OSM. (api.js wacht na een storing zelf even met nieuwe verzoeken.)
  const eetnu = name => fetchEetnu(town, radius, name).then(
    list => { if (!name) state.eetDown = false; return list; },
    err => { if (err instanceof Cancelled) throw err; console.warn(err); if (!name) state.eetDown = true; return []; });
  const tag = (on, name) => (on ? eetnu(name) : Promise.resolve([]));
  // Overpass is soms overbelast; dan gaan we door met alleen Eet.nu.
  // Na een mislukte poging een minuut lang niet opnieuw wachten op Overpass.
  const empty = { venues: [], playgrounds: [], petZoos: [] };
  const skipOsm = state.osmDownSince && Date.now() - state.osmDownSince < 60000;
  // Eten en koffie staan goed op Eet.nu, dus daar wachten we korter op OSM dan bij kroegen en hotels.
  const deadline = occ.business || occ.what === 'activity' || occ.types.includes('bar') ? 15000 : 8000;
  const osmOrEmpty = skipOsm ? Promise.resolve(empty) : (occ.what === 'activity' ? fetchActivities(town, radius, { deadline }).then(venues => ({ ...empty, venues }))
    : occ.business ? fetchBusiness(occ.types, town, radius, { deadline }) : fetchVenues(occ.types, town, radius, { deadline }))
    .then(r => { state.osmDown = false; state.osmDownSince = 0; return r; })
    .catch(err => { if (err instanceof Cancelled) throw err; console.warn(err); state.osmDown = true; state.osmDownSince = Date.now(); return empty; });
  if (occ.what === 'activity') {
    state.eetDown = false;
    return (await osmOrEmpty).venues.map(v => ({ ...v, kids: [], access: [], density: 0, distToMid: haversine(town, v), quality: qualityScore(v, 0) }));
  }
  // Labels die nu tellen: gekozen wensen, en wat bij de gelegenheid hoort.
  const wanted = Object.keys(EET_TAGS).filter(k => state.filters.has(k) || k === { terrace: 'terrace', breakfast: 'breakfast', hightea: 'highTea' }[occ.what]);
  const [osm, eetAll, eetKids, eetFun, eetSeats, eetChanging, ...eetWanted] = await Promise.all([
    osmOrEmpty,
    eetnu(),
    tag(occ.kids || occ.adults, 'child-friendly'),
    tag(occ.kids || occ.adults, 'child-entertainment'),
    tag(occ.kids, 'child-seats'),
    tag(occ.kids, 'baby-changing-station'),
    ...wanted.map(k => eetnu(EET_TAGS[k]))
  ]);
  const ids = list => new Set(list.map(v => v.eetId));
  const kidIds = ids(eetKids), funIds = ids(eetFun), seatIds = ids(eetSeats), changingIds = ids(eetChanging), wantedIds = eetWanted.map(ids);
  const seen = new Set();
  const kidsByDay = occ.kids && occ.what !== 'dinner';
  const hotelName = v => /\bhotel\b|van der valk|congres|conferen|vergader/i.test(v.name);
  const eet = [...eetAll, ...(occ.kids ? [...eetKids, ...eetFun, ...eetSeats] : []), ...eetWanted.flat()]
    .filter(v => !seen.has(v.eetId) && seen.add(v.eetId))
    // Afhaalzaken blijven hier nog staan, zodat we ze ook in de OSM-lijst herkennen; daarna vallen ze af.
    .filter(v => isTakeaway(v) || (occ.eet.test(v.category) || (kidsByDay && kidIds.has(v.eetId)) || (occ.business && hotelName(v))));
  const venues = mergeSources(osm.venues, eet)
    .filter(v => !isTakeaway(v))
    // Een kroeg zonder cocktails is geen cocktailplek.
    .filter(v => occ.what !== 'cocktails' || v.kind !== 'pub' || v.cocktails);
  return venues.map(v => {
    const density = venues.reduce((n, o) => n + (o !== v && haversine(o, v) < 250 ? 1 : 0), 0);
    const out = { ...v, density, distToMid: haversine(town, v) };
    wanted.forEach((k, i) => { if (wantedIds[i].has(v.eetId)) setTag(out, k); });
    if (seatIds.has(v.eetId)) out.highchair = true;
    if (changingIds.has(v.eetId)) out.changingTable = true;
    out.kids = kidSignals(out, osm.playgrounds, osm.petZoos, kidIds, funIds);
    out.access = occ.business ? accessSignals(out, osm.junctions, osm.stations) : [];
    if (occ.business && out.kind !== 'conference_centre' && (out.hotel || hotelName(out))) out.kind = 'hotel';
    out.quality = occ.business ? businessScore(out, state.modes) : qualityScore(out, density);
    if (occ.kids) out.quality += kidScore(out);
    if ((occ.what === 'cocktails' && out.cocktails) || (occ.what === 'breakfast' && out.breakfast)) out.quality += 2;
    return out;
  });
}

/** Looptijd vanaf het centrum. Is de server traag of weg, dan een schatting: dit stukje mag de zoekopdracht niet ophouden. */
async function walkTimes(town, venues) {
  state.walkEstimated = false;
  try {
    return (await osrmTable('foot', [town], venues, { timeout: 2500, waits: [] }))[0];
  } catch (err) {
    if (err instanceof Cancelled) throw err;
    console.warn(err);
    state.walkEstimated = true;
    return venues.map(v => walkEstimate(town, v));
  }
}

async function addVenueTimes(venues, town) {
  // OV-reizigers: naar het centrum van de plaats, plus lopen naar de zaak.
  const [road, walk] = await Promise.all([roadTimes(venues), anyTransit() ? walkTimes(town, venues) : null]);
  const perPerson = state.persons.map((_, i) => (state.modes[i] === 'transit'
    ? walk.map(s => (s == null || town.times[i] == null ? null : town.times[i] + Math.round(s / 60)))
    : road[i]));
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
    const min = m => fmtMin(m).replace(/ /g, '\u00a0'); // tijden niet afbreken
    b.append(el('small', '', k === 0 && t.kind !== 'custom' ? `${state.limits.some(Boolean) ? (t.over ? 'Dichtst bij de grens' : 'Binnen de grens') : 'Beste balans'}, max.\u00a0${min(f?.max)}` : `Max.\u00a0${min(f?.max)}, verschil\u00a0${min(f?.diff)}`));
    b.addEventListener('click', () => chooseTown(t));
    return b;
  }));
}

/**
 * Samenkomstdiagram: per persoon een lijn waarvan de lengte de reistijd is.
 * Alle lijnen eindigen bij dezelfde ruit, zodat je de verdeling in één oogopslag ziet.
 */
/** Laat de plaatsnaam de volle breedte vullen: korte namen breed, lange namen smal. */
function fitTown() {
  const name = document.querySelector('.bal-town span');
  const width = name?.parentElement.clientWidth;
  if (!width) return;
  const n = name.textContent.length;
  name.style.fontStretch = `${n <= 6 ? 130 : n <= 9 ? 100 : n <= 13 ? 75 : 55}%`;
  name.style.fontSize = '100px';
  name.style.whiteSpace = 'nowrap';
  const size = Math.min(104, Math.floor(100 * width / name.getBoundingClientRect().width));
  name.style.fontSize = `${Math.max(size, 36)}px`;
  if (size < 36) name.style.whiteSpace = 'normal'; // te lang voor één regel
}
window.addEventListener('resize', fitTown);
document.fonts?.ready.then(fitTown);

function renderBalance() {
  const box = $('balance');
  box.replaceChildren();
  const t = state.town;
  const times = t.times || [];
  const max = Math.max(...times.filter(x => x != null), 1);
  const head = el('div', 'bal-head');
  const town = el('span', 'bal-town');
  town.append(el('span', '', t.name));
  head.append(town);
  const f = fairness(times);
  if (f) head.append(el('span', 'bal-note', f.diff < FAIR_THRESHOLD_MIN ? `Iedereen ongeveer even lang onderweg` : `Verschil ${fmtMin(f.diff)}`));
  box.append(head);
  const rows = el('div', 'bal-rows');
  times.forEach((m, i) => {
    const row = el('div', 'bal-row');
    row.style.setProperty('--c', PERSON_COLORS[i]);
    row.style.setProperty('--w', m == null ? '0%' : `${Math.max(8, (m / max) * 100)}%`);
    const name = el('span', 'bal-name');
    name.append(icon(state.modes[i]), el('span', 'sr-only', `${MODES[state.modes[i]].label}, `), personName(i));
    row.append(name, Object.assign(el('span', 'bal-track'), { innerHTML: '<span class="bal-bar"></span>' }), el('span', 'bal-time', fmtMin(m)));
    rows.append(row);
  });
  box.append(rows);
  const last = (t.lastTrips?.list || []).map((x, i) => (x ? `${personName(i)} ${x.at ? x.at.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) : 'geen reis gevonden'}` : '')).filter(Boolean);
  if (last.length) {
    const p = el('p', 'bal-last');
    p.append(icon('transit'), el('span', '', `Laatste reis naar huis: ${last.join(', ')}. Controleer het op de dag zelf.`));
    box.append(p);
  }
  const notes = [modesLabel() + (anyTransit() ? `, aankomst ${$('whenTime').value}` : '')];
  state.limits.forEach((m, i) => { if (m && times[i] > m) notes.push(`${personName(i)} zit ${fmtMin(times[i] - m)} boven de grens van ${fmtMin(m)}, dichterbij lukte niet`); });
  if (state.skipped.length) notes.push(`niets gevonden in ${state.skipped.join(' en ')}`);
  if (state.usedRadius > searchRadii()[0]) notes.push(`zoekgebied vergroot tot ${fmtDist(state.usedRadius)}`);
  if (state.occasion === 'activity') notes.push('uitjes komen uit OpenStreetMap, zonder beoordelingen');
  if (state.eetDown) notes.push('Eet.nu is even onbereikbaar, dus beoordelingen en veel plekken ontbreken nu');
  else if (state.relaxed) notes.push('weinig goed beoordeelde plekken, dus ook plekken zonder beoordeling');
  if (state.osmDown) notes.push(`OpenStreetMap is even onbereikbaar, dus ${occasion().business ? 'de meeste hotels' : 'bars en speeltuinen'} ontbreken nu`);
  if (occasion().kids && state.venues.length && state.occasion !== 'activity') notes.push('elke plek heeft volgens Eet.nu of OpenStreetMap iets om te spelen; bel even wat er precies is');
  if (state.occasion === 'breakfast') notes.push('vraag na of ze ontbijt serveren, dat is zelden vastgelegd');
  if (occasion().adults) notes.push('zaken die zich op kinderen richten zijn weggelaten, maar kinderen kunnen er wel komen');
  if (occasion().business) notes.push('vraag de locatie zelf of er een vergaderruimte vrij is');
  if (state.walkEstimated && anyTransit()) notes.push('looptijden geschat');
  box.append(el('p', 'bal-foot', notes.join(', ')));
  fitTown();
}

/** Volgorde in de lijst: een voorstel uit een deellink eerst, daarna de gekozen sortering. */
function orderedVenues() {
  const sorted = sortVenues(state.venues, state.sort, getWhen());
  return [...sorted.filter(v => v.proposed), ...sorted.filter(v => !v.proposed)];
}

function renderVenues({ fit = false } = {}) {
  $('results').hidden = false;
  $('empty').hidden = true;
  $('resTitle').textContent = `${occasionTitle()} ${whereText()}`;
  renderBalance();
  refreshGroups();
  const when = getWhen();
  const sorted = orderedVenues();
  const visible = sorted.slice(0, state.shown);

  layers.venues.clearLayers();
  venueMarkers.clear();
  $('resList').replaceChildren(...visible.map((v, i) => renderItem(v, i, when)));
  visible.forEach((v, i) => {
    const mk = L.marker([v.lat, v.lon], { icon: pin(`pin-v${i === 0 ? ' top' : ''}`, String(i + 1), i === 0 ? 34 : 28), title: v.name, zIndexOffset: i === 0 ? 400 : 100 - i })
      .on('click', () => { meet('plek_aangeklikt', { via: 'kaart' }); selectVenue(v.id, { scroll: true }); })
      .addTo(layers.venues);
    venueMarkers.set(v.id, { mk, index: i });
  });

  $('moreBtn').hidden = sorted.length <= state.shown;
  $('shareBar').hidden = !sorted.length;
  if (!sorted.length) {
    $('empty').hidden = false;
    const strict = activeFilters().filter(f => !['topRated', 'noChains', 'openOnly'].includes(f)).map(f => EXTRA_FILTERS[f].label);
    $('empty').textContent = state.occasion === 'activity'
      ? `Geen uitjes gevonden bij ${state.town.name}${activeFilters().length ? ` met “${activeFilters().map(f => EXTRA_FILTERS[f].label).join('”, “')}”` : ''}. Kies hierboven een andere plaats of zet wensen uit.`
      : state.occasion === 'hightea'
      ? `Geen plekken met high tea gevonden in ${state.town.name}. Kies hierboven een andere plaats, of zet wensen uit.`
      : strict.length
      ? `Geen plekken gevonden in ${state.town.name} met “${strict.join('”, “')}”. Zet een wens uit of kies hierboven een andere plaats.`
      : occasion().kids
      ? `Geen zaken met een speelplek gevonden in ${state.town.name}. Kies hierboven een andere plaats, of zet wensen uit.`
      : occasion().business
      ? `Geen zakelijke plekken gevonden bij ${state.town.name}. Kies hierboven een andere plaats of versleep het midden op de kaart.`
      : `Geen plekken gevonden in ${state.town.name}. Kies hierboven een andere plaats, zet “Geen ketens” uit of versleep het midden op de kaart.`;
  }

  if (fit) {
    fitMap([...state.persons.map(p => [p.lat, p.lon]), [state.town.lat, state.town.lon]]);
    scrollToTop();
  }
}

function openState(v, when) {
  const o = venueOpen(v, when);
  if (o === true) return { cls: 't-ok', txt: 'Open op dat moment' };
  if (o === false) return { cls: 't-bad', txt: 'Dicht op dat moment' };
  return { cls: 't-unknown', txt: 'Tijden onbekend, bel even' };
}

function whyText(v) {
  const bits = [];
  const adj = adjustedRating(v);
  if (adj != null && adj >= 80) bits.push(`een ${fmtGrade(v.rating)} op Eet.nu`);
  if (v.fair && v.fair.diff < FAIR_THRESHOLD_MIN) bits.push('iedereen reist ongeveer even lang');
  if (occasion().kids && v.kids.length) bits.push(v.kids.slice(0, 2).join(' en ').toLowerCase());
  if (v.access.length) bits.push(v.access.join(', ').toLowerCase());
  if (v.density >= 8 && !occasion().business) bits.push('midden in het centrum');
  if (v.notable) bits.push('bekende plek');
  if (!v.chain && v.website && !occasion().business) bits.push('lokale zaak');
  if (!bits.length) return '';
  const s = bits.join(', ');
  return s[0].toUpperCase() + s.slice(1) + '.';
}

function tags(v, when) {
  const out = [];
  const o = openState(v, when);
  out.push([o.cls, o.txt]);
  if (v.cocktails) out.push(['', 'Cocktails']);
  if (v.breakfast) out.push(['', 'Ontbijt']);
  if (occasion().kids) v.kids.forEach(k => out.push(['t-kids', k]));
  v.access.forEach(a => out.push(['', a]));
  if (v.highTea && state.occasion === 'hightea') out.push(['', 'High tea']);
  // Gekozen wensen eerst.
  ['terrace', 'veg', 'vegan', 'glutenfree', 'halal', 'wheelchair', 'dogs', 'romantic'].filter(k => v[k] === true || (k === 'wheelchair' && v[k] === 'yes'))
    .sort((a, b) => state.filters.has(b) - state.filters.has(a)).forEach(k => out.push(['', EXTRA_FILTERS[k].label]));
  if (v.chain) out.push(['', 'Keten']);
  return out;
}

function action(node, name, label) {
  node.append(icon(name), el('span', '', label));
  node.title = label;
  return node;
}

function renderItem(v, i, when) {
  const featured = i === 0;
  const li = el('li', 'item' + (featured ? ' featured' : '') + (v.id === state.activeId ? ' active' : ''));
  li.dataset.id = v.id;
  li.tabIndex = 0;
  li.setAttribute('aria-label', `${i + 1}. ${v.name}. ${(v.times || []).map((t, k) => `${personName(k)} ${fmtMin(t)}`).join(', ')}`);

  if (v.proposed) li.append(el('p', 'pick', 'Voorgesteld aan jou'));
  else if (featured && state.sort === 'recommended') li.append(el('p', 'pick', 'Onze keuze'));
  const head = el('div', 'item-h');
  head.append(el('span', 'num', String(i + 1)));
  const title = el('div', 'item-t');
  const kind = v.sub || VENUE_TYPES[Object.keys(VENUE_TYPES).find(k => VENUE_TYPES[k].amenity === v.kind)]?.label;
  title.append(el('h3', 'name', v.name), el('p', 'sub', [kind, v.cuisine, v.price].filter(Boolean).join(', ')));
  if (v.address) title.append(el('p', 'sub', v.address));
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
  tags(v, when).slice(0, featured ? 8 : Math.max(3, activeFilters().filter(f => v[f]).length + 1)).forEach(([cls, txt]) => tagList.append(el('li', cls, txt)));
  if (tagList.children.length) li.append(tagList);

  if (featured) {
    const why = whyText(v);
    if (why) li.append(el('p', 'why', why));
  }

  const actions = el('div', 'actions');
  actions.append(action(link('act', '', gmapsUrl(v)), 'route', 'Route'));
  if (v.website && /^https?:\/\//i.test(v.website)) actions.append(action(link('act', '', v.website), 'web', 'Website'));
  const cal = action(el('button', 'act'), 'calendar', 'Agenda');
  cal.type = 'button';
  cal.addEventListener('click', e => { e.stopPropagation(); downloadIcs(v); });
  const share = action(el('button', 'act act-main'), 'share', 'Voorstellen');
  share.type = 'button';
  share.addEventListener('click', e => { e.stopPropagation(); shareVenue(v); });
  actions.append(cal, share);
  li.append(actions);

  li.addEventListener('click', () => { meet('plek_aangeklikt', { via: 'lijst' }); selectVenue(v.id); scrollToMap(); });
  li.addEventListener('keydown', e => { if (e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); meet('plek_aangeklikt', { via: 'lijst' }); selectVenue(v.id); scrollToMap(); } });
  return li;
}

/** Mobiel: de kaart ligt onder de lijst, dus breng hem in beeld als je een plek aantikt. */
function scrollToMap() { if (!desktop.matches) scrollToTop(); }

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
  if (scroll && item) item.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
  // Mobiel: de plek iets onder het midden, zodat de ballon erboven past en naast de zoomknoppen blijft.
  const zoom = Math.max(map.getZoom(), 14);
  const spot = map.project([v.lat, v.lon], zoom);
  if (!desktop.matches) spot.y -= 45;
  map.setView(map.unproject(spot, zoom), zoom);
  $('mapHint').hidden = true;
  const pop = el('div');
  pop.append(el('strong', '', v.name));
  if (v.address) pop.append(el('div', '', v.address));
  pop.append(el('div', '', (v.times || []).map((t, k) => `${personName(k)} ${fmtMin(t)}`).join(', ')));
  if (!desktop.matches && item) {
    const back = el('button', 'text-btn', v.proposed ? 'Bekijk het voorstel' : 'Terug naar de lijst');
    back.type = 'button';
    back.addEventListener('click', () => item.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' }));
    pop.append(back);
  }
  venueMarkers.get(id)?.mk.bindPopup(pop, { autoPan: false, offset: [0, -18], ...(desktop.matches ? {} : { maxWidth: map.getSize().x - 180, maxHeight: map.getSize().y / 2 - 35 }) }).openPopup();

  // Auto/fiets: laat ieders route naar deze plek zien. Wie met OV reist, houdt de route naar de plaats.
  if (state.modes.some(m => m !== 'transit')) {
    const token = ++selectToken;
    try {
      const routes = await Promise.all(state.persons.map((p, i) => (state.modes[i] === 'transit' ? null : osrmRoute(MODES[state.modes[i]].osrm, p, v, () => token === selectToken))));
      if (token !== selectToken) return;
      layers.routes.clearLayers();
      drawArcs(state.town, i => !routes[i]);
      routes.forEach((r, i) => { if (r) drawLine(r.coords.map(([lon, lat]) => [lat, lon]), PERSON_COLORS[i]); });
    } catch (err) { console.warn(err); }
  }
}

/* ── Delen, uitnodigen, agenda ── */
function gmapsUrl(v) {
  const p = new URLSearchParams({ api: '1', destination: `${v.lat},${v.lon}` });
  if (!mixed()) p.set('travelmode', MODES[state.modes[0]].gmaps); // anders kiest de ontvanger zelf
  return `https://www.google.com/maps/dir/?${p}`;
}

function currentHash(extra = {}) {
  return encodeState({ persons: state.persons, modes: state.modes, limits: state.limits, occasion: state.occasion, who: state.who, filters: state.filters, when: whenString(), invite: false, town: state.town, venue: state.venues.find(v => v.proposed), ...extra });
}
function saveHash(link) {
  const extra = link?.town ? { town: { ...link.town, name: link.town.label }, venue: link.venue && { ...link.venue, name: link.venue.label } } : {};
  history.replaceState(null, '', '#' + currentHash(extra));
}
const appUrl = hash => `${location.origin}${location.pathname}#${hash}`;

async function share({ title, text, url, soort }) {
  meet('gedeeld', { soort });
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
  return (v.times || []).map((t, k) => `${personName(k)}${mixed() ? ` (${MODES[state.modes[k]].label.toLowerCase().replace('ov', 'OV')})` : ''}: ${fmtMin(t)}`).join('\n');
}

function shareVenue(v) {
  const text = [
    `Zullen we afspreken bij ${v.name}${occasion().business ? '' : ` in ${state.town.name}`}?`,
    v.address,
    fmtWhen(getWhen()),
    '',
    mixed() ? 'Reistijd:' : `Reistijd (${modesLabel().toLowerCase().replace('ov', 'OV')}):`,
    timesLine(v),
    '',
    `Route: ${gmapsUrl(v)}`
  ].filter(x => x != null).join('\n');
  share({ soort: 'plek', title: `Afspreken bij ${v.name}`, text, url: appUrl(currentHash({ venue: v })) });
}

function shareTop3() {
  const top = orderedVenues().slice(0, 3);
  if (!top.length) return;
  const lines = top.map((v, k) => `${k + 1}. ${v.name}${v.address ? `, ${v.address}` : ''}\n   ${(v.times || []).map((t, i) => `${personName(i)} ${fmtMin(t)}`).join(', ')}`);
  const text = [`Waar spreken we af ${whereText()}? ${fmtWhen(getWhen())}.`, top.length > 1 ? 'Stem via de link, of antwoord met het nummer.' : '', '', ...lines].join('\n');
  share({ soort: 'top3', title: 'Waar spreken we af?', text, url: appUrl(currentHash({ ballot: top })) });
}

/** Stemmen: de lijst uit de link, je keuze gaat als bericht terug naar de groep. Er wordt niets opgeslagen. */
function showBallot(list, when) {
  const picked = new Set();
  $('ballotWhen').textContent = when;
  $('ballotList').replaceChildren(...list.map((v, i) => {
    const b = el('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    b.append(el('span', 'num', String(i + 1)), el('span', '', v.label));
    b.addEventListener('click', () => {
      picked.has(i) ? picked.delete(i) : picked.add(i);
      b.setAttribute('aria-pressed', String(picked.has(i)));
      $('ballotSend').disabled = !picked.size;
    });
    return b;
  }));
  $('ballotSend').disabled = true;
  $('ballotSend').onclick = () => share({ soort: 'stem', title: 'Mijn stem', text: `Mijn stem: ${[...picked].sort().map(i => `${i + 1}. ${list[i].label}`).join(' en ')}` });
  $('ballotAll').onclick = () => { hideBallot(); onSubmit(); };
  $('ballot').hidden = false;
  document.body.classList.add('voting');
}
function hideBallot() {
  $('ballot').hidden = true;
  document.body.classList.remove('voting');
}

function invite() {
  const me = state.persons[0];
  if (state.persons.filter(Boolean).length >= MAX_PERSONS) { formError(`Er staan al ${MAX_PERSONS} personen in. Verwijder er een om iemand uit te nodigen.`); return; }
  if (!me) { formError('Vul eerst je eigen plaats in, dan maken we de uitnodiging.'); $('addr0').focus(); return; }
  const persons = [...state.persons.filter(Boolean), null];
  const own = state.modes.filter((_, i) => state.persons[i]);
  const modes = [...own, own[0]]; // de ander kan het eigen vervoer nog kiezen
  const limits = [...state.limits.filter((_, i) => state.persons[i]), null];
  const text = `Zullen we afspreken, ergens halverwege? Ik kom uit ${short(me)}. Vul via deze link in waar je vandaan komt en hoe je reist, dan zie je meteen waar we kunnen afspreken.`;
  share({ soort: 'uitnodiging', title: 'Afspreken in het midden', text, url: appUrl(currentHash({ persons, modes, limits, invite: true, town: null, venue: null })) });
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
  if (s.occasion) { state.occasion = s.occasion; suggestTime(); }
  if (!s.who || CLASHES[state.occasion] !== s.who) state.who = s.who;
  if (s.filters) state.filters = s.filters;
  if (s.when) { state.whenTouched = true; const [d, t] = s.when.split('T'); $('whenDate').value = d; $('whenTime').value = t; }
  if (s.when && getWhen() < new Date()) {
    state.whenTouched = false;
    suggestTime();
    toast(`De datum in deze link is voorbij. We rekenen nu met ${fmtWhenShort(getWhen())}.`);
  }
  if (s.persons.some(Boolean)) { state.persons = s.persons; state.modes = s.persons.map(() => 'car'); state.limits = s.limits; }
  if (s.modes) state.modes = s.modes.slice(0, state.persons.length);
  state.invite = s.invite;
  if (s.town && !s.invite) state.link = { town: s.town, venue: s.venue };
  renderPersons();
  refreshGroups();
  drawPeople();
  if (s.invite) {
    meet('uitnodiging_geopend');
    const from = state.persons.filter(Boolean).map(short).join(', ');
    $('inviteBanner').textContent = `Je bent uitgenodigd om af te spreken${from ? ` met iemand uit ${from}` : ''}. Vul je eigen plaats in, kies hoe je reist en klik op zoeken.`;
    $('inviteBanner').hidden = false;
    $('intro').hidden = true;
    setTimeout(() => $(`addr${state.persons.findIndex(p => !p)}`)?.focus(), 300);
    return false;
  }
  if (s.ballot.length > 1) { showBallot(s.ballot, fmtWhen(getWhen())); return false; }
  return state.persons.length >= 2 && state.persons.every(Boolean);
}

buildControls();
$('stopBtn').addEventListener('click', () => stopSearch());
$('searching').addEventListener('cancel', e => { e.preventDefault(); stopSearch(); }); // Esc
$('searchForm').addEventListener('submit', e => { state.link = null; onSubmit(e); });
$('addPerson').addEventListener('click', () => {
  if (state.persons.length >= MAX_PERSONS) return;
  const typed = typedText();
  state.persons.push(null);
  state.modes.push(state.modes.at(-1));
  state.limits.push(null);
  renderPersons(typed);
  $(`addr${state.persons.length - 1}`).focus();
  markStale();
});
$('inviteBtn').addEventListener('click', invite);
$('editBtn').addEventListener('click', () => setEditing(document.body.classList.contains('collapsed')));
$('exampleBtn').addEventListener('click', () => {
  state.persons = [
    { lat: 53.2194, lon: 6.5665, label: 'Groningen' },
    { lat: 51.9244, lon: 4.4777, label: 'Rotterdam' }
  ];
  state.modes = state.modes.slice(0, 2);
  state.limits = [null, null];
  renderPersons();
  drawPeople();
  onSubmit();
});
$('moreBtn').addEventListener('click', () => {
  const first = state.shown;
  state.shown += PAGE_SIZE;
  renderVenues();
  document.querySelectorAll('.item')[first]?.focus({ preventScroll: true });
});
$('hereBtn').addEventListener('click', () => { const c = map.getCenter(); customPoint({ lat: c.lat, lon: c.lng }); });
// Een andere deellink in hetzelfde tabblad: opnieuw beginnen met die link.
window.addEventListener('hashchange', () => { if (/[#&]p=/.test(location.hash)) location.reload(); });
$('shareTop3').addEventListener('click', shareTop3);
$('shareSearchBtn').addEventListener('click', () => share({ soort: 'zoekopdracht', title: 'Meet in the Middle', text: 'Waar spreken we af? Hier zie je de opties halverwege:', url: appUrl(currentHash()) }));

/** Komt deze pagina uit de cache terwijl er een nieuwere is? Dan één keer verversen, zolang er nog niets is ingevuld. */
async function checkVersion() {
  const own = document.documentElement.dataset.versie;
  const fresh = () => state.busy || state.persons.every(p => !p) && ![...document.querySelectorAll('.field input')].some(i => i.value);
  try {
    const html = await (await fetch(location.pathname, { cache: 'no-cache' })).text();
    const latest = /data-versie="([0-9a-f]{8})"/.exec(html)?.[1];
    if (!latest || latest === own || sessionStorage.getItem('ververst') === latest || !fresh()) return;
    sessionStorage.setItem('ververst', latest); // nooit in een lus
    location.reload();
  } catch { /* geen verbinding of opslag: gewoon doorgaan */ }
}
checkVersion();
let ready = false;
try { ready = applyHash(); }
catch (err) { console.warn(err); renderPersons(); refreshGroups(); } // een kapotte link mag de app niet blokkeren
if (ready) onSubmit();
