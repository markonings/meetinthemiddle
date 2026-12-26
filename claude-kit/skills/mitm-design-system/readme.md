# Meet in the Middle: design system

De stijl van de app Meet in the Middle, losgemaakt van het onderwerp. Bruikbaar voor een webpagina, rapport, presentatie of app over iets heel anders.

## 1. Het idee
**Volle vlakken, letters die meebewegen, één zwaartepunt.** Expressief, maar streng: weinig middelen, groot ingezet.

- **Wees duidelijk:** er is per beeld één ding waar het om draait, en dat is roze.
- **Wees groot:** contrast komt van maat en breedte, niet van extra kleuren of effecten.
- **Laat weg:** geen lijnen, schaduwen, iconen of versiering die niets zegt.

## 2. Toon
- Nederlands, kort en direct. "Je" en "jullie", en "we" als het over de makers gaat.
- Zeg wat iets doet of betekent. "Stuur het voorstel", niet "Verzenden".
- Eerlijk over grenzen: "Of er plek is, weten we niet."
- Een foutmelding zegt wat er mis is en wat je kunt doen.
- Hoofdletter alleen aan het begin van een zin. Geen emoji, geen uitroeptekens, geen jargon.
- Getallen op zijn Nederlands: 8,4 en 1.200. Nooit verzonnen cijfers.
- Andere taal gevraagd? Zelfde toon, regels van die taal.

## 3. Beeldtaal

### Kleur
| Token | Waarde | Gebruik |
|---|---|---|
| `--mitm-blue` | `#2b36ff` | het merk: groot vlak, hoofdknop, accent op licht |
| `--mitm-blue-hover` / `-press` | `#4a54ff` / `#1c26d9` | aangewezen, vlak op blauw / ingedrukt |
| `--mitm-pink` / `-hover` | `#ffb0e0` / `#ff94d5` | het zwaartepunt |
| `--mitm-ink` | `#0b0d2e` | tekst, gekozen, donker vlak |
| `--mitm-ink-soft` | `#50547f` | tweede tekst |
| `--mitm-ink-faint` | `#8a8eb8` | alleen uitgeschakeld of versiering |
| `--mitm-lilac` / `-2` | `#eceeff` / `#dfe2ff` | pagina / vlak op wit |
| `--mitm-block-1` t/m `6` | oranje, magenta, groen, bruin, paars, petrol | een vol vlak per onderdeel, persoon of hoofdstuk |
| `--chart-1` t/m `4`, `-rest` | blauw, oranje, groen, magenta, lichtlila | grafieken |
| `--good`, `--bad`, `--bad-surface` | groen, rood | alleen voor een oordeel, altijd met tekst |

Gebruik in de opmaak de rollen: `--surface-page`, `--surface-card`, `--surface-card-2`, `--text-primary`, `--text-secondary`, `--text-accent`, `--selected`. Die wisselen mee in donker. Roze tekst mag alleen op inkt, of op blauw vanaf 24px (4,1:1); kleinere tekst op blauw is wit. Op licht is roze een vlak met inkt erop. Onderdeelkleuren krijgen altijd een naam erbij: ze zijn niet voor iedereen te onderscheiden.

### Letter
- **Anybody**, variabel in gewicht en breedte: koppen (850, breedte 88%), namen en cijfers (900, 78%), reuzencijfers (900, 122%), hoofdknop.
- **Hanken Grotesk**: tekst 400, inleiding 500, labels 700, namen 800.
- Schaal in px: 13, 14, 15, 16, 18, 22, 28, 36, 48, 64, 88, 128. Een middenwoord mag veel groter.
- Nadruk: kleur een paar woorden met `<em>` in `.mitm-heading`. Niet onderstrepen.

### Het middenwoord
Eén woord waarvan de letters van smal (50%) naar breed (122%) en weer terug gaan. Vier tot acht letters, vier keer zo groot als de regel erboven, één per compositie. Component `MiddleWord`.

### Vorm
- Alles is een vol vlak; geen randen. Witruimte is lila.
- **Groep** (`.mitm-group`): 4px ertussen, buitenhoeken 32px, binnenhoeken 10px. Zo zie je zonder lijnen wat bij elkaar hoort.
- Hoeken: 10 binnen een groep, 14 knop of veld in rust, 24 los paneel, 32 kaart of beeld, 44 dialoog, helemaal rond voor gekozen en hoofdknop.
- Halve cirkels en afgeronde vierkanten zijn de vormen voor beeld. Laat er gerust één van de rand lopen.
- Schaduw alleen onder een menu of keuzelijst (`--shadow-float`).

### Ruimte
Raster van 4px. 4 binnen een groep, 24 of meer tussen groepen, marges ruim. Raakvlak minstens 44px.

### Beweging en toestanden
- Vorm is gedrag: aanwijzen maakt een ronde knop hoekiger en een hoekige knop ronder, met een lichte veer. Gekozen is rond én gevuld.
- Kleur 200ms, hoeken 350ms, middenwoord 900ms. Balken groeien zonder veer.
- Alleen iets dat echt bezig is, mag blijven bewegen.
- Focus: lijn van 3px, 2px los van het element. Bij `prefers-reduced-motion` staat alles stil.

### Beeld
Vlakke vormen in de merkkleuren, zonder contour of verloop. Foto's mogen als de inhoud erom vraagt, in een vlak met hoeken van 32px.

## 4. Iconen
Liever tekst. Nodig? Lijniconen op een raster van 24, lijn 2, ronde uiteinden, in de tekstkleur. Een algemene set die past is Lucide. De pijl → zit in Button en Card.

## 5. Inhoud
- `styles.css`: startpunt.
- `tokens/`: `colors`, `typography`, `spacing`, `radius` (ook schaduw en beweging), `fonts`.
- `components/core/`: Button, Pill, Tag, Input, Card. `data/`: StatBlock. `brand/`: MiddleWord, Logo.
- `components/document.css`: tabel, kerncijfers, balken, kolommen, verdeling, lijn, kader, citaat, lijsten, beeld.
- `components/*/*.card.html` en `components/document.card.html`: alles in beeld. De React-voorbeelden laden React van unpkg; de documentelementen werken zonder internet.
- `_ds_bundle.js`: alle React-componenten als `window.MitmDesignSystem`, voor een pagina zonder bouwstap.
- `slides/`: negen indelingen, `slides.css`, `deck-stage.js`, `voorbeeld-deck.html`.
- `report/`: `report.css` en `voorbeeld-rapport.html`.
- `assets/fonts/`: twee variabele webfonts, zeven `.ttf`-snedes voor kantoorprogramma's, licentie.
- `assets/imagery/`: zes abstracte beelden, vier scènes, drie personen (svg en png).
- `assets/logos/`: merkteken, woordmerk en avatar. Optioneel.

Na een wijziging in `components/` maak je de bundel opnieuw, vanuit deze map:

```bash
npx esbuild@0.25 components/index.js --bundle --format=iife --global-name=MitmDesignSystem --alias:react=./components/react-global.cjs --banner:js="/* Gemaakt uit components/ met esbuild. Niet met de hand wijzigen; zie readme.md. */" --outfile=_ds_bundle.js
```

## 6. Bronnen
Kleuren, letters, hoeken en beweging komen uit `style.css` en `src/core.js` van de app. Nieuw voor deze kit: `--mitm-blue-press`, `--mitm-ink-faint`, de grafiekkleuren in donker, de documentelementen, de slides en het beeld. Lettertypen: SIL Open Font License, zie `assets/fonts/OFL.txt`.
