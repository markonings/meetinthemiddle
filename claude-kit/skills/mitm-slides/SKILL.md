---
name: mitm-slides
description: "Gebruik bij het maken van een presentatie of slides in de stijl van Meet in the Middle (HTML, PowerPoint of Keynote). Bevat negen slide-indelingen, waaronder tabel en grafiek, en de regels voor letter, kleur en toon."
user-invocable: true
---

# Meet in the Middle: slides

Zo maak je een presentatie in deze stijl (HTML, PowerPoint of Keynote). Eén boodschap per slide, heel grote letters, volle vlakken.

## De stijl in het kort (geldt altijd)
- **Kleur:** felblauw `#2b36ff` op lichtlila `#eceeff`, met witte vlakken. Roze `#ffb0e0` is het zwaartepunt: het ene ding waar het om draait, één keer per beeld. Tekst is inkt `#0b0d2e` (tweede tekst `#50547f`), nooit zuiver zwart. Geen verloop, gloed, glas of schaduw.
- **Letter:** Anybody voor koppen en grote cijfers (gewicht 850 tot 900, breedte 78 tot 122%), Hanken Grotesk voor al het andere (400 tot 800). Nadruk: kleur een paar woorden, blauw op licht, en roze op blauw vanaf 24px.
- **Het middenwoord:** één woord waarvan de letters naar het midden toe breder worden, veel groter dan de rest. Eén per compositie.
- **Vorm:** alles is een vol vlak. Wat bij elkaar hoort, staat 4px uit elkaar: buitenhoeken 32px, binnenhoeken 10px. Knoppen en gekozen dingen zijn helemaal rond.
- **Kapitalen:** alleen aan het begin van een zin. Ook labels zijn gewone letters, zonder extra spatiëring.
- **Toon:** Nederlands, kort en direct, "je" en "jullie". Zeg wat iets doet. Geen emoji, geen jargon, geen verzonnen cijfers.
- **Iconen:** liever geen. Moet het, dan lijniconen op een raster van 24 met lijn 2 en ronde uiteinden. De pijl → hoort bij knoppen en kaarten.
- **Logo:** optioneel. De stijl draagt zichzelf; zet het merkteken er alleen bij als de afzender anders onduidelijk is.

## Doek
- **16:9**, ontwerp op 1920 × 1080 (of 1280 × 720). Schalen tot het past.
- Basis: **lichtlila `#eceeff`**.
- Accent: **vol blauw** voor de titel, een citaat, cijfers en de slotslide. Hooguit een op de drie slides.
- Marges 108px op 1920 breed (72px op 1280).

## Vaste plekken
- Label linksboven, wit op blauw en blauw op licht. Gewone letters.
- Eventueel een taalcode rechtsboven.
- Verder niets in de hoeken: geen voettekst. Logo rechtsonder (`.logo`) alleen als het nodig is.

## Letters (op 1920 breed)
| Rol | Maat | Letter | Opmerking |
|---|---|---|---|
| Titel | 110px | Anybody 850 | regel boven het middenwoord |
| Middenwoord | 400-500px | Anybody 900 | breedte 50 tot 122%, roze op blauw |
| Uitspraak | 130-150px | Anybody 850 | gecentreerd, één gedachte |
| Kop | 84-92px | Anybody 850 | ongeveer 16 tekens per regel |
| Tekst, lijst, tabel | 34-44px | Hanken 500 | nooit kleiner dan 26px |
| Label | 28px | Hanken 700 | |
| Hoofdstukcijfer | 440-620px | Anybody 900, breed | blauw |

## Negen indelingen
1. **Titel** (`title`): vol blauw, korte regel, reusachtig middenwoord in roze.
2. **Hoofdstuk** (`section`): reuzencijfer, korte regel erboven, roze halve cirkel die van de rand loopt.
3. **Inhoud** (`content`): label, kop, hooguit vier punten als groep vlakken.
4. **Cijfers en beeld** (`stat`): twee tot vier grote cijfers naast een beeld. Hét cijfer is roze.
5. **Uitspraak** (`statement`): één zin in het midden, een paar woorden in kleur.
6. **Tekst en beeld** (`image`): uitleg links, beeld rechts met hoeken van 64px.
7. **Tabel** (`table`): de kop is de conclusie, hooguit zes rijen, één roze rij.
8. **Grafiek** (`chart`): de kop is de conclusie, één grafiek, één blauwe waarde.
9. **Citaat** (`quote`): vol blauw, een paar woorden roze.

Wissel af: niet meer dan twee inhoudslides achter elkaar.

## Beeld
- Vlakke vormen uit `assets/imagery/`: `beeld-*` (abstract), `scene-*` en `persoon-*`.
- Foto's mogen als de inhoud erom vraagt: in een rond vlak, zonder filter of tekst eroverheen.
- Nooit uitrekken of herhalen.

## Beweging (HTML)
- Opkomen met een kleine veer: 24px omhoog, `cubic-bezier(.3, 1.5, .5, 1)`, 500ms, als de slide in beeld komt (klasse `.in`).
- Geen draaiende of eindeloze beweging. In print en bij minder beweging staat alles er meteen.

## Schrijven
- Eén boodschap per slide; de kop zegt hem.
- Hooguit vier punten van ongeveer tien woorden. De rest gaat naar de notities.
- Geen punt achter een kop.
- Eindig met een volgende stap, niet met "Vragen?".

## Eén slide
```html
<section class="slide slide-content" data-label="Aanpak" data-speaker-notes="Noem één voorbeeld.">
  <span class="mitm-pill mitm-pill--blue">Aanpak</span>
  <h2 class="mitm-heading">Eerst kiezen, <em>dan bouwen</em></h2>
  <ul class="mitm-list mitm-group">
    <li class="in"><b>Doel:</b> één zin die iedereen kan navertellen</li>
  </ul>
</section>
```

## Niet doen
- Geen verloop, gloed, schaduw, emoji of clipart.
- Vul een slide niet. Voelt het druk, splits dan.
- Niet twee roze dingen op één slide.

## Meer
- `deck-style-guide.md` in deze map: dezelfde gids met maten voor 1280 breed, plus PowerPoint.
- Losse slides en een compleet deck: `../mitm-design-system/slides/` (begin bij `voorbeeld-deck.html`). De bediening staat bovenin `deck-stage.js`.
- Kopieer `styles.css`, `tokens/`, `components/`, `assets/` en `slides/` naar het project.
