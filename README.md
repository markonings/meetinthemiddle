# Meet in the Middle

Webapp om af te spreken met iemand die ver weg woont. Je vult twee adressen in en kiest auto, fiets of OV. De app zoekt het punt halverwege de **reistijd** (niet de afstand) en stelt daar horeca voor: café, restaurant, bar, kroeg, biertuin, snackbar of ijssalon.

## Wat het doet

- **Middelpunt op reistijd.** Voor auto en fiets is dat het punt op de route A→B waar de helft van de reistijd om is. Voor OV is het de halte in de reis waar de helft van de reistijd om is; vaak een groot station.
- **Reistijd per plek, voor allebei.** Daarna sorteren op *eerlijkst* (kleinste verschil), *snelst samen* of *dichtst bij het midden*.
- **Wensen.** Terras, vegetarisch, rolstoeltoegankelijk en *open op dat moment*, op basis van de opgegeven datum en tijd.
- **OV op tijdstip.** De OV-reis wordt gepland met aankomst op het gekozen tijdstip.
- **Middelpunt verslepen.** Sleep 🤝 naar een stad in de buurt om daar te zoeken.
- **Delen.** Deel een plek (met reistijden en routelink) of de hele zoekopdracht als link. De link bevat de zoekopdracht en start die direct.
- Zoekgebied wordt automatisch vergroot als er te weinig plekken zijn.

## Databronnen (gratis, geen API-sleutel)

| Wat | Dienst |
| --- | --- |
| Kaart | OpenStreetMap-tegels via Leaflet |
| Adressen zoeken | [Photon](https://photon.komoot.io) |
| Routes auto/fiets/lopen | [FOSSGIS OSRM](https://routing.openstreetmap.de) |
| Openbaar vervoer | [Transitous](https://transitous.org) (MOTIS) |
| Horeca en kenmerken | OpenStreetMap via Overpass API |

Beperkingen: er zijn geen Google-sterren. Openingstijden en kenmerken zoals terras zijn zo compleet als OpenStreetMap is. De publieke Overpass-servers zijn soms kort overbelast; de app probeert dan opnieuw. De openingstijdenparser kent de gangbare notaties; seizoenen en zonsondergang tonen als "onbekend".

## Online

Live op **https://marcogamers.nl/meetinthemiddle/**, via GitHub Pages van deze repo (`main`, map `/`). Elke push naar `main` staat binnen een minuut online. Het eigen domein komt van `markonings.github.io`; deze repo heeft daarom geen eigen `CNAME`.

Deze repo is de bron. Het eerdere werk staat in de privé-repo `spotmeisterfun/meetinthemiddle`; die geschiedenis bevat een oude Google-sleutel en is daarom niet meegenomen.

## Draaien

Het is een statische site zonder build-stap. Draai hem via een lokale webserver (ES-modules werken niet via `file://`):

```bash
python3 -m http.server 8765
```

Open daarna http://localhost:8765.

Tests voor de rekenlogica (middelpunt, openingstijden, deellink):

```bash
node --test tests/
```

## Structuur

- `index.html`: opmaak van de pagina
- `style.css`: stijl (mobiel eerst; vanaf 900 px een zijpaneel met de kaart ernaast)
- `src/core.js`: pure functies (middelpunt, openingstijden, sorteren, URL-state)
- `src/api.js`: alle netwerkverzoeken
- `src/app.js`: kaart en interactie
- `tests/`: unit tests voor `core.js`

## Ideeën voor later

- Meer dan twee personen (middelpunt via minimale maximale reistijd).
- Per persoon een eigen vervoermiddel (A met de auto, B met de trein).
- Eigen Overpass- of OSRM-instantie bij veel gebruik.
