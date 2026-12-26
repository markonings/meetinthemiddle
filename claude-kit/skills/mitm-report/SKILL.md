---
name: mitm-report
description: "Gebruik bij het schrijven of opmaken van een rapport, voorstel, whitepaper, audit of case in de stijl van Meet in the Middle (A4, print of pdf, HTML of Markdown). Bevat regels voor opbouw, tabellen, grafieken, kaders en toon."
user-invocable: true
---

# Meet in the Middle: rapporten

Zo schrijf en maak je een rapport, voorstel, onderzoek, audit of case in deze stijl. Meestal HTML dat je als A4-pdf print; op verzoek Markdown of Word.

## De stijl in het kort (geldt altijd)
- **Kleur:** felblauw `#2b36ff` op lichtlila `#eceeff`, met witte vlakken. Roze `#ffb0e0` is het zwaartepunt: het ene ding waar het om draait, één keer per beeld. Tekst is inkt `#0b0d2e` (tweede tekst `#50547f`), nooit zuiver zwart. Geen verloop, gloed, glas of schaduw.
- **Letter:** Anybody voor koppen en grote cijfers (gewicht 850 tot 900, breedte 78 tot 122%), Hanken Grotesk voor al het andere (400 tot 800). Nadruk: kleur een paar woorden, blauw op licht, en roze op blauw vanaf 24px.
- **Het middenwoord:** één woord waarvan de letters naar het midden toe breder worden, veel groter dan de rest. Eén per compositie.
- **Vorm:** alles is een vol vlak. Wat bij elkaar hoort, staat 4px uit elkaar: buitenhoeken 32px, binnenhoeken 10px. Knoppen en gekozen dingen zijn helemaal rond.
- **Kapitalen:** alleen aan het begin van een zin. Ook labels zijn gewone letters, zonder extra spatiëring.
- **Toon:** Nederlands, kort en direct, "je" en "jullie". Zeg wat iets doet. Geen emoji, geen jargon, geen verzonnen cijfers.
- **Iconen:** liever geen. Moet het, dan lijniconen op een raster van 24 met lijn 2 en ronde uiteinden. De pijl → hoort bij knoppen en kaarten.
- **Logo:** optioneel. De stijl draagt zichzelf; zet het merkteken er alleen bij als de afzender anders onduidelijk is.

## Pagina
- **A4 staand** (210 × 297 mm). Marges: 22 mm boven, 20 mm opzij, 24 mm onder.
- Voorkant en achterkant vol blauw. Binnenpagina's lichtlila met witte vlakken. Wordt er veel geprint, zet de paginakleur dan op wit en de vlakken op lila.
- Voettekst alleen op binnenpagina's: titel links, paginanummer rechts, 8,5pt.

## Opbouw
1. **Voorkant:** label ("Adviesrapport"), titel met één middenwoord, ondertitel van één regel, klant, datum en auteur klein.
2. **Samenvatting:** hooguit één pagina. Eerst het advies, dan drie tot vijf bevindingen van één zin.
3. **Inhoudsopgave:** alleen vanaf acht pagina's.
4. **Hoofdstukken:** beginnen met een groot blauw cijfer (01, 02) en een kop. Kort houden; één gedachte per spread.
5. **Aanbevelingen:** genummerd, concreet, met wie en wanneer.
6. **Bijlage:** aanpak, bronnen, grote tabellen.
7. **Achterkant:** de volgende stap en contact.

## Letters (druk)
| Rol | Maat | Letter | Opmerking |
|---|---|---|---|
| Titel voorkant | 40-48pt | Anybody 850 | regelhoogte 1,02 |
| Middenwoord | 130-160pt | Anybody 900 | breedte 50 tot 122% |
| Hoofdstukcijfer | 72-96pt | Anybody 900, breed | blauw |
| Kop 1 | 24-28pt | Anybody 850 | hooguit twee regels |
| Kop 2 | 16-18pt | Hanken 800 | |
| Kop 3 | 12pt | Hanken 700 | |
| Tekst | 10,5-11pt | Hanken 400 | regelhoogte 1,5, hooguit 75 tekens per regel |
| Inleiding | 13-14pt | Hanken 500 | eerste alinea van een hoofdstuk |
| Label | 9pt | Hanken 700 | gewone letters |
| Bijschrift, noot | 8,5pt | Hanken 400 | tweede tekstkleur |

## Elementen
- **Kerncijfers** (`.mitm-figures`): twee tot vier vlakken naast elkaar. Hét cijfer is roze.
- **Tabel** (`.mitm-table`): iedere rij een wit vlak met een kier van 4px. Geen lijnen, geen zebra. Getallen rechts, even brede cijfers. Hooguit één roze rij: die waar de tekst over gaat. Totaalrij in inkt.
- **Grafiek** (`.mitm-chart`): balken, kolommen, verdeling of lijn, in een wit vlak. De titel is de conclusie, met daaronder wat je meet en onderaan de bron. De belangrijkste waarde is blauw, de rest lichtlila. Vlak, geen 3D, waarde bij de balk.
- **Kader** (`.mitm-callout`): lila vlak. Roze alleen voor het advies, blauw om lange tekst te onderbreken, rood voor een echt risico.
- **Citaat** (`.mitm-quote`): blauw vlak, Anybody, een paar woorden roze. Geen aanhalingstekens als versiering, geen streep ernaast.
- **Stappen** (`.mitm-list--steps`): genummerde vlakken voor aanbevelingen.
- **Beeld** (`.mitm-figure`): 32px ronde hoeken, nooit uitgerekt, bijschrift eronder.
- **Links** (`.mitm-link`): blauw en onderstreept.

## Schrijven
- Conclusie eerst, dan het bewijs.
- Alinea's van twee tot vier zinnen. Gewone woorden.
- Een kop zegt wat het hoofdstuk concludeert ("Afrekenen kost een derde van de mobiele kopers"), niet het onderwerp ("Analyse afrekenen").
- Ieder cijfer heeft een bron en een datum. Voorbeeldcijfers noem je voorbeeldcijfers.
- Getallen op zijn Nederlands: 8,4 en 1.200 en € 14.500.

## Beginnen in HTML
```html
<html lang="nl" data-theme="light">
<link rel="stylesheet" href="mitm/styles.css">
<link rel="stylesheet" href="mitm/report/report.css">
<section class="page cover mitm-on-blue">
  <span class="mitm-pill mitm-pill--light">Adviesrapport</span>
  <h1 class="mitm-heading">Kiezen voor <span class="mitm-middle" role="img" aria-label="tempo"><i style="--w:50%">t</i><i style="--w:91%">e</i><i style="--w:122%">m</i><i style="--w:91%">p</i><i style="--w:50%">o</i></span></h1>
  <p class="sub">Ondertitel van één regel</p>
  <p class="meta">Klant · auteur · datum</p>
</section>
<section class="page opener">
  <p class="mitm-numeral">01</p>
  <h2 class="mitm-heading">De kop is de conclusie</h2>
  <p class="mitm-lead">Eerste alinea.</p>
  <footer><span>Titel</span><span>2</span></footer>
</section>
```
Ieder `.page` is één vel met vaste hoogte: controleer dat niets onder de voettekst doorloopt, en splits als het vol is. Print via Chrome met "Achtergrond afdrukken" aan.

## Niet doen
- Geen verloop, schaduw, emoji, clipart of sierranden.
- Vul niet iedere pagina. Voelt het druk, splits dan.
- Geen roze voor versiering, geen roze tekst op een lichte achtergrond en geen kleine roze tekst op blauw.
- Geen lange tekst in Anybody.

## Bestanden
Stijlen, lettertypen, beeld en elementen staan in de skill `mitm-design-system` ernaast (`../mitm-design-system/`). Een compleet voorbeeld: `../mitm-design-system/report/voorbeeld-rapport.html`. Opties per element: `../mitm-design-system/components/document.prompt.md`. Kopieer `styles.css`, `tokens/`, `components/`, `assets/` en `report/` naar het project; verwijs tijdens gebruik niet naar de skillmap.
