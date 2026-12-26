---
name: mitm-design-system
description: "Gebruik voor alles in de stijl van Meet in the Middle: interfaces, webpagina's, prototypes, documenten, slides en losse beelden. Bevat de gids, tokens voor licht en donker, lettertypen, componenten (knop, label, tag, veld, kaart, cijfer) en elementen als tabellen, grafieken, kaders en citaten."
user-invocable: true
---

# Meet in the Middle: design system

Lees eerst `readme.md` (de hele gids). `brand-brief.md` is dezelfde stijl in één plakbaar bestand. Voor rapporten: skill `mitm-report`. Voor presentaties: `mitm-slides`.

## Wat er is
- `styles.css`: het enige bestand dat je linkt; laadt tokens, lettertypen en alle elementen.
- `tokens/`: kleur (licht en donker), typografie, ruimte, vorm en beweging.
- `components/`: Button, Pill, Tag, Input, Card, StatBlock, MiddleWord en Logo, in React én als gewone klassen. Per component een `.prompt.md` met de opties.
- `components/document.css`: tabellen, kerncijfers, grafieken, kaders, citaat, lijsten, beeld. Opties in `document.prompt.md`, alles in beeld in `document.card.html`.
- `slides/`: negen indelingen en `<deck-stage>`. `report/`: A4-opmaak en een voorbeeldrapport.
- `assets/`: lettertypen (webfont en `.ttf`), beeld en optioneel het logo.

## De stijl in het kort (geldt altijd)
- **Kleur:** felblauw `#2b36ff` op lichtlila `#eceeff`, met witte vlakken. Roze `#ffb0e0` is het zwaartepunt: het ene ding waar het om draait, één keer per beeld. Tekst is inkt `#0b0d2e` (tweede tekst `#50547f`), nooit zuiver zwart. Geen verloop, gloed, glas of schaduw.
- **Letter:** Anybody voor koppen en grote cijfers (gewicht 850 tot 900, breedte 78 tot 122%), Hanken Grotesk voor al het andere (400 tot 800). Nadruk: kleur een paar woorden, blauw op licht, en roze op blauw vanaf 24px.
- **Het middenwoord:** één woord waarvan de letters naar het midden toe breder worden, veel groter dan de rest. Eén per compositie.
- **Vorm:** alles is een vol vlak. Wat bij elkaar hoort, staat 4px uit elkaar: buitenhoeken 32px, binnenhoeken 10px. Knoppen en gekozen dingen zijn helemaal rond.
- **Kapitalen:** alleen aan het begin van een zin. Ook labels zijn gewone letters, zonder extra spatiëring.
- **Toon:** Nederlands, kort en direct, "je" en "jullie". Zeg wat iets doet. Geen emoji, geen jargon, geen verzonnen cijfers.
- **Iconen:** liever geen. Moet het, dan lijniconen op een raster van 24 met lijn 2 en ronde uiteinden. De pijl → hoort bij knoppen en kaarten.
- **Logo:** optioneel. De stijl draagt zichzelf; zet het merkteken er alleen bij als de afzender anders onduidelijk is.

## Zo werk je
- Kopieer wat je nodig hebt naar het project; verwijs niet naar deze map.
- Gebruik de variabelen (`--mitm-blue`, `--surface-card`, `--text-accent`, `--radius-xl`), geen losse waarden.
- Zet een blauw vlak altijd met `.mitm-on-blue`: accent, focus en velden draaien dan mee.
- Donker volgt het systeem. Zet `data-theme="light"` op `<html>` voor alles wat geprint of gepresenteerd wordt.
- Beweging: hoeken en breedte veren met `var(--ease-spring)`, 200 tot 350ms. Aanwijzen maakt ronde dingen hoekiger en hoekige dingen ronder. Focus: lijn van 3px.
- Controleer het resultaat in de browser: past de tekst, is er één zwaartepunt, werkt het in donker en op 360px breed?
- Geen opdracht meegekregen? Vraag wat er gemaakt moet worden.
