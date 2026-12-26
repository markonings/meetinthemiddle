# Meet in the Middle: stijl in één bestand

Plak dit in een chat of ander programma om in deze stijl te ontwerpen.

> Volle vlakken · felblauw op lila · één roze zwaartepunt · letters die naar het midden breder worden · geen lijnen, schaduw of verloop.

## De stijl in het kort (geldt altijd)
- **Kleur:** felblauw `#2b36ff` op lichtlila `#eceeff`, met witte vlakken. Roze `#ffb0e0` is het zwaartepunt: het ene ding waar het om draait, één keer per beeld. Tekst is inkt `#0b0d2e` (tweede tekst `#50547f`), nooit zuiver zwart. Geen verloop, gloed, glas of schaduw.
- **Letter:** Anybody voor koppen en grote cijfers (gewicht 850 tot 900, breedte 78 tot 122%), Hanken Grotesk voor al het andere (400 tot 800). Nadruk: kleur een paar woorden, blauw op licht, en roze op blauw vanaf 24px.
- **Het middenwoord:** één woord waarvan de letters naar het midden toe breder worden, veel groter dan de rest. Eén per compositie.
- **Vorm:** alles is een vol vlak. Wat bij elkaar hoort, staat 4px uit elkaar: buitenhoeken 32px, binnenhoeken 10px. Knoppen en gekozen dingen zijn helemaal rond.
- **Kapitalen:** alleen aan het begin van een zin. Ook labels zijn gewone letters, zonder extra spatiëring.
- **Toon:** Nederlands, kort en direct, "je" en "jullie". Zeg wat iets doet. Geen emoji, geen jargon, geen verzonnen cijfers.
- **Iconen:** liever geen. Moet het, dan lijniconen op een raster van 24 met lijn 2 en ronde uiteinden. De pijl → hoort bij knoppen en kaarten.
- **Logo:** optioneel. De stijl draagt zichzelf; zet het merkteken er alleen bij als de afzender anders onduidelijk is.

## Maten
- Letters (px): 13, 14, 15, 16, 18, 22, 28, 36, 48, 64, 88, 128.
- Ruimte (px): 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 128.
- Hoeken (px): 10 binnen een groep, 14 knop of veld, 24 paneel, 32 kaart en beeld, 44 dialoog, 999 gekozen.
- Beweging: `cubic-bezier(.3, 1.5, .5, 1)`, 350ms voor hoeken; kleur 200ms.

## Elementen
- **Knop:** 54px hoog, helemaal rond, Anybody 850. Blauw op licht, roze op blauw. Aanwijzen: hoeken 18px.
- **Label:** rond, 15px, gewicht 700, gewone letters.
- **Tag en filter:** lila vlak; gekozen is rond en inkt.
- **Veld:** wit vlak, label erin, geen rand; focus rondere hoeken met een lijn van 3px.
- **Kaart:** vol vlak, 32px, titel in Anybody 900 op 78% breedte. Roze voor hooguit één kaart.
- **Tabel:** iedere rij een wit vlak, 4px ertussen, geen lijnen, getallen rechts, hooguit één roze rij, totaal in inkt.
- **Kerncijfers:** twee tot vier vlakken naast elkaar, hét cijfer roze.
- **Grafiek:** wit vlak, titel is de conclusie, één waarde blauw en de rest `#b9beff`, waarde erbij, bron eronder. Reeksen: `#2b36ff`, `#d63a0f`, `#0a7a50`, `#b5179e`.
- **Kader:** lila; roze voor het advies. **Citaat:** blauw vlak, een paar woorden roze.

## Donker
Pagina `#0b0d2e`, vlak `#1b1e4b`, tweede vlak `#2a2e66`, tekst `#f3f4ff`, tweede tekst `#b4b8e6`, accent `#b9beff`. Blauw en roze blijven gelijk.

## Losse CSS
```css
@import url("https://fonts.googleapis.com/css2?family=Anybody:wdth,wght@50..150,100..900&family=Hanken+Grotesk:wght@400..800&display=swap");
:root {
  --blue: #2b36ff; --pink: #ffb0e0; --ink: #0b0d2e; --soft: #50547f;
  --page: #eceeff; --card: #fff; --card-2: #dfe2ff;
}
body { background: var(--page); color: var(--ink); font-family: "Hanken Grotesk", sans-serif; }
h1, h2 { font: 850 3rem/1.02 "Anybody", sans-serif; font-stretch: 88%; letter-spacing: -.02em; }
.group { display: grid; gap: 4px; }
.group > * { padding: 20px 24px; border-radius: 10px; background: var(--card); }
.group > :first-child { border-radius: 32px 32px 10px 10px; }
.group > :last-child { border-radius: 10px 10px 32px 32px; }
.focus { background: var(--pink); }
```
