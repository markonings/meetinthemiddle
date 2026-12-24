# Redesign in Apple-stijl

> Vervallen: dezelfde dag vervangen door [het expressieve ontwerp](2026-12-24-redesign-expressief-design.md). De indeling (inklappend formulier, lijnen naar het midden) is gebleven.

**Waarom.** Het beginscherm was een formulier; het idee (samenkomen in het midden) zag je pas na het zoeken. De app moet er mooi en verzorgd uitzien.

**Besloten door Marco:** de verkeersbordenstijl loslaten en een Apple-ontwerpstijl gebruiken.

## Aanpak
- Overwogen: bordenstijl verfijnen (herkenbaar, minder fris) of loslaten (grotere verandering, risico op inwisselbaar). Gekozen: loslaten.
- Techniek: de bestaande statische site herstijlen, zonder framework of build-stap.

## Ontwerp
- **Merk:** twee overlappende cirkels; de overlap is het midden. Vervangt de gele ruit, ook op de kaart.
- **Letter:** systeemletter (San Francisco op Apple-apparaten), Inter als zelf gehoste terugval. San Francisco mag niet als webfont worden meegeleverd.
- **Kleur:** neutrale grijzen, blauw alleen voor acties en het midden. Eigen kleur per persoon. Lichte en donkere modus volgen het systeem.
- **Start:** grote kop, vertrekpunten in één kaart met een verbindingslijn, vervoer als schuifschakelaar, gelegenheden als ronde iconen.
- **Desktop:** kaart vult het scherm, paneel van matglas zweeft erboven.
- **Mobiel:** na het zoeken kaart bovenaan, resultaten schuiven er als vel overheen; zoekknop blijft in beeld.
- **Zoeken:** het formulier klapt in tot een samenvatting met "Wijzig". Lijnen groeien van ieders vertrekpunt naar het midden. Bij `prefers-reduced-motion` direct het eindbeeld.
- **Resultaten:** plaatsnaam groot met ieders reistijd, één topkeuze, compacte kaarten voor de rest. "Voorstellen" is overal de hoofdknop.
- **Kaart:** dezelfde OSM-tegels, rustiger gekleurd met CSS.

## Blijft gelijk
Zoeklogica, databronnen, deellinks, bronvermelding en toetsenbordbediening.

## Niet in deze ronde
Vectorkaart, foto's van zaken, statistieken.
