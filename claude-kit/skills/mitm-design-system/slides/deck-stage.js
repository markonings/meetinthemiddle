/* <deck-stage>: presenteer een rij <section>'s als slides. Geen afhankelijkheden, werkt ook via file://.
 *
 *   <deck-stage width="1920" height="1080">
 *     <section data-label="Titel" data-speaker-notes="Welkom">…</section>
 *   </deck-stage>
 *   <script src="deck-stage.js"></script>
 *
 * Attributen   width, height (ontwerpmaat, standaard 1920 × 1080), noscale (ware grootte), no-rail (geen miniaturen).
 * Toetsen      ← → PgUp PgDn spatie, Home, End, 1-9 en 0 (tiende), R (terug naar 1), M (miniaturen aan/uit), F (volledig scherm).
 * Aanraken     tik links of rechts. Links, knoppen en velden op de slide houden hun eigen tik.
 * Miniaturen   klik, ↑ ↓, slepen om te ordenen, rechtermuisknop of menutoets voor overslaan, verplaatsen, dupliceren,
 *              verwijderen. Sleep de rand voor de breedte. Wijzigingen gelden tot je de pagina herlaadt.
 * Printen      één slide per pagina op ontwerpmaat; overgeslagen slides vallen weg.
 * Notities     data-speaker-notes per slide, of <script type="application/json" id="speaker-notes">["…"]</script>.
 * API          index, length, goTo(i), next(), prev(), reset().
 * Events       slidechange { index, previousIndex, total, slide, previousSlide, reason, notes }
 *              reason: init | keyboard | click | tap | api | mutation
 *              deckchange  { op: move | duplicate | remove | skip, index, to? }
 *              Naar window (en een venster eromheen) gaat ook postMessage({ slideIndexChanged, deckTotal, deckSkipped }).
 *
 * Slides krijgen data-deck-active als ze in beeld zijn. Maak de eindstand de gewone stijl en animeer vanuit verborgen:
 *   @media (prefers-reduced-motion: no-preference) { [data-deck-active] .x { animation: op .4s both } }
 * Schrijf stijlen op klassen, niet op "deck-stage > section": miniaturen zijn kopieën buiten dit element.
 */
(() => {
  const CONTROLS = 'a[href], button, input, select, textarea, summary, label, video[controls], audio[controls], [role="button"], [onclick], [tabindex]:not([tabindex="-1"])';
  const NARROW = matchMedia('(max-width: 640px)');
  const FINE = matchMedia('(hover: hover) and (pointer: fine)');
  const store = {
    get(k) { try { return localStorage.getItem('deck-stage.' + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('deck-stage.' + k, v); } catch { /* privémodus */ } }
  };
  const chevron = d => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  const CSS = `
    :host { position: fixed; inset: 0; display: block; overflow: hidden; background: #0b0d2e; color: #fff; font: 600 13px/1.3 "Hanken Grotesk", system-ui, sans-serif; -webkit-tap-highlight-color: transparent; }
    :host([data-pending]) :is(.stage, .rail) { opacity: 0; }
    button { font: inherit; color: inherit; border: 0; background: none; cursor: pointer; }
    button:focus-visible, .thumb:focus-visible .frame { outline: 3px solid #fff; outline-offset: 2px; }
    .stage { position: absolute; inset: 0 0 0 var(--rail, 0px); display: flex; align-items: center; justify-content: center; }
    .canvas { position: relative; flex: none; background: #fff; }
    ::slotted(*) { position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important; margin: 0 !important; box-sizing: border-box !important; overflow: hidden; visibility: hidden; }
    ::slotted([data-deck-active]) { visibility: visible; }

    .bar { position: fixed; z-index: 3; left: calc(50% + var(--rail, 0px) / 2); bottom: 20px; display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 99px; background: #0b0d2e; box-shadow: 0 0 0 2px #4a54ff; opacity: 0; pointer-events: none; transform: translate(-50%, 10px); transition: opacity .2s, transform .35s cubic-bezier(.3, 1.5, .5, 1); }
    .bar[data-on], .bar:focus-within { opacity: 1; pointer-events: auto; transform: translate(-50%, 0); }
    .bar button { display: grid; place-items: center; min-width: 40px; height: 40px; padding: 0 12px; border-radius: 14px; background: #2a2e66; transition: border-radius .35s cubic-bezier(.3, 1.5, .5, 1); }
    .bar button:hover { border-radius: 99px; }
    .bar svg { width: 16px; height: 16px; }
    .count { min-width: 58px; text-align: center; font-variant-numeric: tabular-nums; }

    .rail { position: fixed; z-index: 2; inset: 0 auto 0 0; width: var(--rail, 0px); box-sizing: border-box; padding: 14px 14px 14px 8px; display: flex; flex-direction: column; gap: 12px; overflow: hidden auto; background: #1b1e4b; scrollbar-width: thin; scrollbar-color: #4a54ff transparent; }
    .grip { position: fixed; z-index: 2; top: 0; bottom: 0; left: calc(var(--rail, 0px) - 4px); width: 8px; cursor: col-resize; touch-action: none; }
    .grip:hover, .grip[data-drag] { background: #4a54ff; }
    :host(:not([data-rail])) :is(.rail, .grip) { display: none; }
    .thumb { position: relative; display: flex; gap: 8px; outline: none; cursor: pointer; user-select: none; }
    .no { width: 20px; flex: none; text-align: right; color: #b4b8e6; font-variant-numeric: tabular-nums; }
    .frame { position: relative; flex: 1; min-width: 0; aspect-ratio: var(--aspect); overflow: hidden; border-radius: 8px; background: #fff; }
    .thumb:hover .frame { box-shadow: 0 0 0 3px #4a54ff; }
    .thumb[aria-current] .no { color: #fff; }
    .thumb[aria-current] .frame { box-shadow: 0 0 0 4px #ffb0e0; }
    .thumb[data-drag] { opacity: .35; }
    .thumb::before { content: ''; position: absolute; left: 28px; right: 0; height: 4px; border-radius: 2px; background: #ffb0e0; opacity: 0; }
    .thumb[data-drop=before]::before { top: -8px; opacity: 1; }
    .thumb[data-drop=after]::before { bottom: -8px; opacity: 1; }
    .thumb[data-skip] .frame::after { content: 'Overgeslagen'; position: absolute; inset: 0; display: grid; place-items: center; background: rgba(11, 13, 46, .75); color: #fff; }

    .menu { position: fixed; z-index: 4; min-width: 180px; padding: 6px; border-radius: 20px; background: #fff; color: #0b0d2e; box-shadow: 0 10px 30px rgba(11, 13, 46, .35); }
    .menu button { display: block; width: 100%; padding: 9px 14px; border-radius: 14px; text-align: left; }
    .menu button:is(:hover, :focus-visible):not(:disabled) { background: #ffb0e0; outline: none; }
    .menu button:disabled { opacity: .4; cursor: default; }
    [hidden] { display: none !important; }
    dialog { width: min(320px, calc(100vw - 48px)); box-sizing: border-box; padding: 26px; border: 0; border-radius: 32px; background: #fff; color: #0b0d2e; font-size: 16px; font-weight: 500; }
    dialog::backdrop { background: rgba(11, 13, 46, .6); }
    dialog b { display: block; margin-bottom: 6px; font-size: 20px; font-weight: 800; }
    dialog div { display: flex; gap: 4px; margin-top: 20px; }
    dialog button { flex: 1; min-height: 48px; border-radius: 99px; background: #dfe2ff; font-weight: 700; }
    dialog button:focus-visible { outline-color: #0b0d2e; }
    dialog .yes { background: #b8230a; color: #fff; }

    @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
    @media print {
      :host { position: static; overflow: visible; background: none; }
      .stage { position: static; display: block; }
      .canvas { width: auto !important; height: auto !important; transform: none !important; }
      ::slotted(*) { position: relative !important; inset: auto !important; width: var(--w) !important; height: var(--h) !important; visibility: visible !important; break-after: page; break-inside: avoid; }
      ::slotted([data-deck-last]) { break-after: auto; }
      ::slotted([data-deck-skip]) { display: none !important; }
      .bar, .rail, .grip, .menu, dialog { display: none !important; }
    }`;

  class DeckStage extends HTMLElement {
    static observedAttributes = ['width', 'height', 'noscale', 'no-rail'];
    #i = 0; #prev = -1; #slides = []; #thumbs = new Map(); #ready = false; #dragging = null; #menuAt = -1;
    #abort = null; #observer = null; #barTimer = 0; #dirty = new Set();

    get index() { return this.#i; }
    get length() { return this.#slides.length; }
    get designWidth() { return parseInt(this.getAttribute('width'), 10) || 1920; }
    get designHeight() { return parseInt(this.getAttribute('height'), 10) || 1080; }
    goTo(i) { this.#go(i, 'api'); }
    next() { this.#step(1, 'api'); }
    prev() { this.#step(-1, 'api'); }
    reset() { this.#go(0, 'api'); }

    connectedCallback() {
      if (!this.shadowRoot) this.#build();
      this.#abort = new AbortController();
      const opt = { signal: this.#abort.signal };
      addEventListener('keydown', e => this.#key(e), opt);
      addEventListener('resize', () => this.#fit(), opt);
      addEventListener('mousemove', () => this.#showBar(), { ...opt, passive: true });
      addEventListener('hashchange', () => { const i = this.#hash(); if (i != null) this.#go(i, 'api'); }, opt);
      addEventListener('pointerdown', e => { if (!e.composedPath().includes(this.$menu)) this.#closeMenu(); }, { ...opt, capture: true });
      addEventListener('beforeprint', () => { this.#pageRule(); this.#slides.forEach(s => s.setAttribute('data-deck-active', '')); }, opt);
      addEventListener('afterprint', () => this.#mark(), opt);
      this.addEventListener('click', e => this.#tap(e), opt);
      this.#observer = new MutationObserver(r => this.#mutated(r));
      this.#observer.observe(this, { subtree: true, childList: true, characterData: true, attributes: true });

      // Pas tonen als de letters er zijn, met een grens van 2 seconden.
      this.setAttribute('data-pending', '');
      const show = () => { this.removeAttribute('data-pending'); this.#fit(); };
      setTimeout(show, 2000);
      requestAnimationFrame(() => (document.fonts?.ready ?? Promise.resolve()).then(show));

      if (!document.getElementById('deck-stage-wrap')) {
        const s = document.createElement('style');
        s.id = 'deck-stage-wrap';
        s.textContent = ':where(h1,h2,h3,h4,h5,h6){text-wrap:balance}:where(p,li,blockquote,figcaption){text-wrap:pretty}';
        document.head.prepend(s);
      }
      this.#pageRule();
      this.#fit();
    }
    disconnectedCallback() { this.#abort?.abort(); this.#observer?.disconnect(); clearTimeout(this.#barTimer); }
    attributeChangedCallback() { if (this.shadowRoot) { this.#pageRule(); this.#fit(); } }

    #build() {
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>
        <div class="rail" role="listbox" aria-label="Slides"></div><div class="grip"></div>
        <div class="stage"><div class="canvas"><slot></slot></div></div>
        <div class="bar" role="toolbar" aria-label="Bediening">
          <button data-do="prev" aria-label="Vorige slide" title="Vorige (←)">${chevron('M10 3L5 8l5 5')}</button>
          <span class="count" aria-live="polite"></span>
          <button data-do="next" aria-label="Volgende slide" title="Volgende (→)">${chevron('M6 3l5 5-5 5')}</button>
          <button data-do="reset" title="Terug naar slide 1 (R)">Begin</button>
        </div>
        <div class="menu" role="menu" hidden>
          <button role="menuitem" data-act="skip"></button><button role="menuitem" data-act="up">Omhoog</button>
          <button role="menuitem" data-act="down">Omlaag</button><button role="menuitem" data-act="duplicate">Dupliceren</button>
          <button role="menuitem" data-act="remove">Verwijderen</button>
        </div>
        <dialog aria-labelledby="t"><b id="t"></b>De slide verdwijnt uit deze presentatie tot je de pagina herlaadt.
          <div><button class="no-btn">Annuleren</button><button class="yes">Verwijderen</button></div></dialog>`;
      const $ = s => root.querySelector(s);
      [this.$rail, this.$grip, this.$canvas, this.$bar, this.$count, this.$menu, this.$dialog] = ['.rail', '.grip', '.canvas', '.bar', '.count', '.menu', 'dialog'].map($);
      this.railPx = Math.min(360, Math.max(120, parseInt(store.get('railWidth'), 10) || 200));
      this.railOn = store.get('railVisible') !== '0';

      $('slot').addEventListener('slotchange', () => this.#collect());
      this.$bar.addEventListener('click', e => {
        const d = e.target.closest('button')?.dataset.do;
        if (d === 'reset') this.#go(0, 'click'); else if (d) this.#step(d === 'next' ? 1 : -1, 'click');
      });
      this.$menu.addEventListener('contextmenu', e => e.preventDefault());
      this.$menu.addEventListener('click', e => {
        const act = e.target.dataset.act, i = this.#menuAt;
        if (!act) return;
        this.#closeMenu();
        if (act === 'skip') this.#skip(i);
        if (act === 'up') this.#move(i, i - 1);
        if (act === 'down') this.#move(i, i + 1);
        if (act === 'duplicate') this.#duplicate(i);
        if (act === 'remove') { this.removeAt = i; $('#t').textContent = `Slide ${i + 1} verwijderen?`; this.$dialog.showModal(); }
      });
      $('.no-btn').addEventListener('click', () => this.$dialog.close());
      $('.yes').addEventListener('click', () => { this.$dialog.close(); this.#remove(this.removeAt); });
      this.$grip.addEventListener('pointerdown', e => {
        e.preventDefault();
        this.$grip.setPointerCapture(e.pointerId);
        this.$grip.dataset.drag = '';
        const move = m => { this.railPx = Math.min(360, Math.max(120, Math.round(m.clientX))); this.#fit(); };
        this.$grip.addEventListener('pointermove', move);
        this.$grip.addEventListener('lostpointercapture', () => {
          this.$grip.removeEventListener('pointermove', move);
          delete this.$grip.dataset.drag;
          store.set('railWidth', this.railPx);
        }, { once: true });
      });
      this.$rail.addEventListener('dragover', e => {   // meeschuiven aan de randen
        if (!this.#dragging) return;
        if (e.clientY < 40) this.$rail.scrollTop -= 12; else if (e.clientY > innerHeight - 40) this.$rail.scrollTop += 12;
      });
    }

    /* ── Slides ── */
    #collect() {
      const active = this.#slides[this.#i];
      this.#slides = [...this.children].filter(e => !/^(SCRIPT|STYLE|TEMPLATE|LINK)$/.test(e.tagName));
      let json = [];
      try { json = JSON.parse(document.getElementById('speaker-notes')?.textContent || '[]'); } catch { console.warn('[deck-stage] #speaker-notes is geen geldige JSON'); }
      if (!this.#ready) this.#slides.forEach((s, i) => { if (!s.hasAttribute('data-speaker-notes') && typeof json[i] === 'string') s.setAttribute('data-speaker-notes', json[i]); });
      this.#slides.forEach((s, i) => {
        const name = s.dataset.label || s.querySelector('h1, h2, h3')?.textContent.trim().slice(0, 40) || 'Slide';
        s.setAttribute('data-screen-label', `${String(i + 1).padStart(2, '0')} ${name}`);
      });
      if (!this.#slides.length) return;
      const kept = this.#slides.indexOf(active);
      this.#i = !this.#ready ? this.#hash() ?? 0 : kept >= 0 ? kept : Math.min(this.#i, this.#slides.length - 1);
      this.#rail();
      if (!this.#ready) { this.#ready = true; this.#apply('init'); } else { this.#prev = -1; this.#apply('mutation'); }
    }
    #hash() { const n = +(location.hash.match(/^#(\d+)$/)?.[1] ?? 0) - 1; return n >= 0 && n < this.#slides.length ? n : null; }
    #mark() {
      const last = this.#slides.findLast(s => !s.hasAttribute('data-deck-skip'));
      this.#slides.forEach((s, i) => { s.toggleAttribute('data-deck-active', i === this.#i); s.toggleAttribute('data-deck-last', s === last); });
    }
    #apply(reason) {
      const i = this.#i, s = this.#slides, previousIndex = this.#prev;
      this.#mark();
      try { history.replaceState(null, '', '#' + (i + 1)); } catch { /* srcdoc */ }
      this.$count.textContent = `${i + 1} / ${s.length}`;
      s.forEach((slide, n) => {
        const t = this.#thumbs.get(slide)?.el;
        if (!t) return;
        if (n === i) { t.setAttribute('aria-current', 'true'); t.scrollIntoView({ block: 'nearest' }); } else t.removeAttribute('aria-current');
      });
      this.dispatchEvent(new CustomEvent('slidechange', { bubbles: true, composed: true, detail: {
        index: i, previousIndex, total: s.length, slide: s[i], previousSlide: s[previousIndex] ?? null, reason, notes: s[i]?.dataset.speakerNotes ?? '' } }));
      this.#broadcast();
      this.#prev = i;
      if (reason !== 'init') this.#showBar();
    }
    #broadcast() {
      const msg = { slideIndexChanged: this.#i, deckTotal: this.length, deckSkipped: this.#slides.flatMap((s, i) => s.hasAttribute('data-deck-skip') ? [i] : []) };
      postMessage(msg, '*');
      if (parent !== window) parent.postMessage(msg, '*');
    }
    #go(i, reason) {
      const n = Math.max(0, Math.min(this.length - 1, i));
      if (!this.length || n === this.#i) return this.#showBar();
      this.#i = n;
      this.#apply(reason);
    }
    #step(d, reason) {
      let i = this.#i + d;
      while (this.#slides[i]?.hasAttribute('data-deck-skip')) i += d;
      if (this.#slides[i]) this.#go(i, reason); else this.#showBar();
    }

    /* ── Bediening ── */
    #key(e) {
      const t = e.composedPath()[0];
      if (e.metaKey || e.ctrlKey || e.altKey || this.$dialog.open || t?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName)) return;
      if (!this.$menu.hidden) {
        if (e.key === 'Escape') this.#closeMenu(true);
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          const b = [...this.$menu.querySelectorAll('button:not(:disabled)')], at = b.indexOf(this.shadowRoot.activeElement);
          b.at((at + (e.key === 'ArrowDown' ? 1 : -1)) % b.length).focus();
        } else return;
        return e.preventDefault();
      }
      if (e.key === ' ' && t?.closest?.('button, a, summary')) return;   // spatie bedient de knop zelf
      const k = e.key, go = {
        ArrowRight: () => this.#step(1, 'keyboard'), PageDown: () => this.#step(1, 'keyboard'), ' ': () => this.#step(1, 'keyboard'),
        ArrowLeft: () => this.#step(-1, 'keyboard'), PageUp: () => this.#step(-1, 'keyboard'),
        Home: () => this.#go(0, 'keyboard'), End: () => this.#go(this.length - 1, 'keyboard'), r: () => this.#go(0, 'keyboard'),
        m: () => { this.railOn = !this.railOn; store.set('railVisible', this.railOn ? '1' : '0'); this.#fit(); },
        f: () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
      }[k.length === 1 ? k.toLowerCase() : k];
      if (go) go();
      else if (/^\d$/.test(k)) { const n = k === '0' ? 9 : k - 1; if (n < this.length) this.#go(n, 'keyboard'); }
      else return;
      e.preventDefault();
    }
    #tap(e) {
      const path = e.composedPath();
      if (FINE.matches || e.defaultPrevented || !path.includes(this.$canvas)) return;
      for (const n of path) { if (n === this.$canvas) break; if (n.matches?.(CONTROLS)) return; }
      const rail = this.#railWidth();
      this.#step(e.clientX < rail + (innerWidth - rail) / 2 ? -1 : 1, 'tap');
    }
    #showBar() {
      this.$bar.dataset.on = '';
      clearTimeout(this.#barTimer);
      this.#barTimer = setTimeout(() => delete this.$bar.dataset.on, 1800);
    }

    /* ── Maat ── */
    #railWidth() { return this.railOn && !this.hasAttribute('no-rail') && !this.hasAttribute('noscale') && !NARROW.matches && !document.fullscreenElement ? this.railPx : 0; }
    #fit() {
      const w = this.designWidth, h = this.designHeight, rail = this.#railWidth();
      this.toggleAttribute('data-rail', rail > 0);
      this.style.setProperty('--rail', rail + 'px');
      Object.entries({ width: w + 'px', height: h + 'px', '--w': w + 'px', '--h': h + 'px' }).forEach(([k, v]) => this.$canvas.style.setProperty(k, v));
      this.$canvas.style.transform = this.hasAttribute('noscale') ? 'none' : `scale(${Math.min((innerWidth - rail) / w, innerHeight / h)})`;
      this.$rail.style.setProperty('--aspect', `${w} / ${h}`);
      this.#thumbs.forEach(t => this.#scale(t));
    }
    #pageRule() {   // @page werkt niet vanuit een shadow root
      let s = document.getElementById('deck-stage-page');
      if (!s) { s = document.createElement('style'); s.id = 'deck-stage-page'; }
      s.textContent = `@page { size: ${this.designWidth}px ${this.designHeight}px; margin: 0; }
        @media print { html, body { margin: 0 !important; background: none !important; overflow: visible !important; height: auto !important; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          *, *::before, *::after { animation-delay: -99s !important; animation-duration: .001s !important; animation-iteration-count: 1 !important; animation-fill-mode: both !important; transition: none !important; } }`;
      document.head.append(s);
    }

    /* ── Miniaturen ── */
    #rail() {
      for (const [s, t] of this.#thumbs) if (!this.#slides.includes(s)) { t.el.remove(); this.#thumbs.delete(s); }
      this.#slides.forEach((s, i) => {
        if (!this.#thumbs.has(s)) { const t = this.#thumb(s); this.#thumbs.set(s, t); this.#paint(t); }
        const { el } = this.#thumbs.get(s);
        if (this.$rail.children[i] !== el) this.$rail.insertBefore(el, this.$rail.children[i] ?? null);
        el.querySelector('.no').textContent = i + 1;
        el.setAttribute('aria-label', s.dataset.screenLabel);
        el.toggleAttribute('data-skip', s.hasAttribute('data-deck-skip'));
      });
    }
    #thumb(slide) {
      const el = document.createElement('div');
      el.className = 'thumb'; el.tabIndex = 0; el.draggable = true;
      el.setAttribute('role', 'option');
      el.innerHTML = '<span class="no"></span><div class="frame"></div>';
      const at = () => this.#slides.indexOf(slide);
      const half = e => { const r = el.getBoundingClientRect(); return e.clientY < r.top + r.height / 2 ? 'before' : 'after'; };
      const clear = () => this.#thumbs.forEach(t => delete t.el.dataset.drop);
      el.addEventListener('click', () => this.#go(at(), 'click'));
      el.addEventListener('keydown', e => {
        if (e.key === 'Enter') return this.#go(at(), 'keyboard');
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown' || !this.$menu.hidden) return;
        e.preventDefault(); e.stopPropagation();
        this.#go(at() + (e.key === 'ArrowDown' ? 1 : -1), 'keyboard');
        this.#thumbs.get(this.#slides[this.#i]).el.focus({ preventScroll: true });
      });
      el.addEventListener('contextmenu', e => {
        e.preventDefault();
        const r = el.getBoundingClientRect(), mouse = e.clientX || e.clientY;
        this.#openMenu(at(), mouse ? e.clientX : r.left + 40, mouse ? e.clientY : r.top + 20);
      });
      el.addEventListener('dragstart', e => { this.#dragging = slide; el.dataset.drag = ''; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); });
      el.addEventListener('dragend', () => { this.#dragging = null; delete el.dataset.drag; clear(); });
      el.addEventListener('dragover', e => { if (this.#dragging) { e.preventDefault(); clear(); el.dataset.drop = half(e); } });
      el.addEventListener('drop', e => {
        if (!this.#dragging) return;
        e.preventDefault();
        const from = this.#slides.indexOf(this.#dragging);
        let to = at() + (half(e) === 'after' ? 1 : 0);
        if (from < to) to--;
        this.#move(from, to);
      });
      return { el, slide, clone: null };
    }
    /* Kopie in een eigen shadow root met de stijlen van de pagina; CSS-variabelen erven vanzelf. */
    #paint(t) {
      const host = document.createElement('div');
      host.inert = true;
      const root = host.attachShadow({ mode: 'open' });
      document.querySelectorAll('link[rel~=stylesheet], style').forEach(s => root.append(s.cloneNode(true)));
      const c = t.slide.cloneNode(true);
      const live = t.slide.querySelectorAll('canvas');
      c.querySelectorAll('canvas').forEach((cv, i) => {
        try { const img = new Image(); img.src = live[i].toDataURL(); img.className = cv.className; img.style.cssText = `width:${live[i].clientWidth}px;height:${live[i].clientHeight}px;${cv.style.cssText}`; cv.replaceWith(img); } catch { /* beveiligd canvas */ }
      });
      c.querySelectorAll('script, iframe, audio, object, embed, dialog').forEach(e => e.remove());
      c.querySelectorAll('video').forEach(v => { v.removeAttribute('autoplay'); v.preload = 'none'; });
      [c, ...c.querySelectorAll('*')].forEach(e => { e.removeAttribute('id'); e.removeAttribute('data-deck-active'); for (const a of [...e.attributes]) if (a.name.startsWith('on')) e.removeAttribute(a.name); });
      c.style.cssText += `;position:absolute;top:0;left:0;margin:0;box-sizing:border-box;overflow:hidden;transform-origin:0 0;width:${this.designWidth}px;height:${this.designHeight}px`;
      root.append(c);
      t.clone = c;
      t.el.querySelector('.frame').replaceChildren(host);
      this.#scale(t);
    }
    #scale(t) { const w = t.el.querySelector('.frame').offsetWidth; if (t.clone && w) t.clone.style.transform = `scale(${w / this.designWidth})`; }
    #mutated(records) {
      for (const r of records) {
        if (r.target === this || /^data-(deck-|screen-label|speaker-notes)/.test(r.attributeName ?? '')) {
          if (r.attributeName === 'data-deck-skip' && r.target !== this) { this.#rail(); this.#mark(); this.#broadcast(); }
          continue;
        }
        const s = this.#slides.find(x => x.contains(r.target));
        if (s) this.#dirty.add(s);
      }
      if (this.#dirty.size) { clearTimeout(this.paintTimer); this.paintTimer = setTimeout(() => { this.#dirty.forEach(s => { const t = this.#thumbs.get(s); if (t) this.#paint(t); }); this.#dirty.clear(); }, 200); }
    }

    /* ── Wijzigen ── */
    #openMenu(i, x, y) {
      const m = this.$menu, b = a => m.querySelector(`[data-act=${a}]`);
      this.#menuAt = i;
      b('skip').textContent = this.#slides[i].hasAttribute('data-deck-skip') ? 'Weer tonen' : 'Overslaan';
      b('up').disabled = i === 0;
      b('down').disabled = i === this.length - 1;
      b('remove').disabled = this.length < 2;
      m.hidden = false;
      m.style.left = Math.max(4, Math.min(x, innerWidth - m.offsetWidth - 4)) + 'px';
      m.style.top = Math.max(4, Math.min(y, innerHeight - m.offsetHeight - 4)) + 'px';
      b('skip').focus();
    }
    #closeMenu(refocus) {
      if (this.$menu.hidden) return;
      this.$menu.hidden = true;
      if (refocus) this.#thumbs.get(this.#slides[this.#menuAt])?.el.focus();
    }
    #changed(detail) { this.dispatchEvent(new CustomEvent('deckchange', { bubbles: true, composed: true, detail })); }
    // De volgorde zelf wordt door slotchange opgepikt.
    #move(i, to) {
      if (i === to || !this.#slides[to]) return;
      this.insertBefore(this.#slides[i], to < i ? this.#slides[to] : this.#slides[to].nextSibling);
      this.#changed({ op: 'move', index: i, to });
    }
    #duplicate(i) {
      const c = this.#slides[i].cloneNode(true);
      [c, ...c.querySelectorAll('[id]')].forEach(e => e.removeAttribute('id'));
      c.removeAttribute('data-deck-active');
      this.#slides[i].after(c);
      this.#changed({ op: 'duplicate', index: i });
      setTimeout(() => this.#go(i + 1, 'mutation'));
    }
    #remove(i) { if (this.length > 1) { this.#slides[i].remove(); this.#changed({ op: 'remove', index: i }); } }
    #skip(i) { this.#slides[i].toggleAttribute('data-deck-skip'); this.#changed({ op: 'skip', index: i }); }
  }
  if (!customElements.get('deck-stage')) customElements.define('deck-stage', DeckStage);
})();
