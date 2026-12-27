# Meet in the Middle

Webapp om af te spreken met mensen die ver weg wonen. Vul in waar iedereen vandaan komt (2 tot 6 personen), kies per persoon auto, fiets of OV en waarvoor je afspreekt. De app zoekt een **plaats** waar iedereen ongeveer even lang onderweg is, en daar de best beoordeelde plekken.

## Wat het doet

- **Plaatsen in het midden.** Eerst een ruw middelpunt: halverwege de reistijd (twee personen) of het punt waar de langste reis het kortst is (groep). Daaromheen zoekt de app steden en dorpen, berekent ieders reistijd en kiest op kortste maximale reistijd, gelijke verdeling en grootte van de plaats. Bij OV telt ook de halte halverwege de reis mee. Je kunt een andere plaats kiezen of het midden op de kaart verslepen.
- **Vervoer per persoon:** de een met de auto, de ander met OV of fiets. Het zoekgebied schuift naar wie langzamer reist; "eerlijk" betekent gelijke reistijd, niet gelijke afstand of kosten.
- **Wat:** ontbijt, koffie, lunch, high tea, terras, borrel, diner, cocktails of een uitje, elk met een passend standaardtijdstip.
- **Uitje:** dierentuinen, musea, pretparken, bioscopen en dergelijke uit OpenStreetMap, tot 10 km rond de plaats. Met kinderen ook speeltuinen en kinderboerderijen, en geen musea of escaperooms. Er zijn geen cijfers of prijzen van bekend.
- **High tea:** alleen zaken met het label high tea op Eet.nu, of die het in hun naam of omschrijving hebben.
- **Met wie (optioneel):** zakelijk, kidsproof of zonder kids. Zonder kids laat zaken weg die zich op kinderen richten; een garantie is het niet.
- **Zakelijk:** hotels en congrescentra, en horeca dichter bij het centrum, binnen 5 tot 10 km van de plaats (reist er iemand met OV: op loopafstand), met voorrang voor een snelwegafrit (auto) of station (OV) vlakbij. Hotelketens zoals Van der Valk tellen gewoon mee. Of er een vergaderruimte vrij is, weet de app niet.
- **Kwaliteit:** cijfers van Eet.nu, gecorrigeerd voor het aantal reviews. De wens "Goed beoordeeld" (standaard aan) toont alleen zaken vanaf een 7,5. Snackbars en afhaal vallen weg, ook als OSM ze restaurant noemt, ketens staan standaard uit. Zaken zonder cijfer worden geschat op OSM-gegevens (lokale zaak, website, openingstijden, levendig centrum).
- **Kidsproof:** er moet een speelplek zijn: vermaak voor kinderen (Eet.nu), een kinderhoek (OSM) of een speeltuin binnen 60 meter (OSM). Kinderstoelen, verschoonplek, pannenkoeken en het label kindvriendelijk tellen alleen mee in de volgorde. Omdat dit schaars is, zoekt de app zo nodig tot 5 km. Kroegen en bars vallen weg.
- **Wensen:** goed beoordeeld, geen ketens, terras, vegetarisch, veganistisch, glutenvrij, halal, rolstoeltoegankelijk, hond mee, romantisch, prijsklasse en open op dat moment (standaard aan).
- **Openingstijden en prijs:** van de beste kandidaten haalt de app de details bij Eet.nu op, tot er 18 over zijn. Wat dan zeker dicht is, valt af. Spreken Eet.nu en OSM elkaar tegen, ontbreken de tijden of is het een feestdag zonder eigen regel, dan staat er "Tijden onbekend, bel even".
- **Langste reistijd per persoon:** plaatsen binnen ieders grens gaan voor. Lukt dat niet, dan toont de app de plaats die er het dichtst bij komt en zegt hoeveel hij erboven zit.
- **Laatste OV-reis naar huis:** per OV-reiziger vanaf een uur na de afspraak tot vier uur 's nachts, volgens Transitous.
- **Sorteren:** aanbevolen (kwaliteit tegen extra reistijd), eerlijkst, snelst.
- **Delen en afspreken:** een plek voorstellen (de link opent precies die plek), de top 3 naar de groep sturen (stemmen via de link; je stem gaat als bericht naar je eigen chat, er is geen server die telt), de ander zelf laten invullen via een uitnodigingslink, en een agenda-item (.ics) downloaden.
- **Zoeken:** een overlay toont vijf stappen met echte tussenstanden (gevonden plaatsen, aantal zaken, hoeveel er aan de wensen voldoen); met "Stoppen" of Esc breek je af.
- **Robuust:** route- en OV-verzoeken worden bij een storing opnieuw geprobeerd; de routeserver krijgt hooguit één verzoek per seconde en Eet.nu hooguit vier tegelijk; "Stoppen" breekt lopende verzoeken af; mislukt het wisselen van plaats, dan blijft de vorige staan; een foutmelding noemt de dienst. Werkt de Overpass-server niet, dan gaat de app na 8 seconden (kroegen en hotels: 15) door met Eet.nu en meldt dat.

Zie [docs/review-2026-12.md](docs/review-2026-12.md) voor de review van techniek, conversie en vormgeving, en het vervolgplan.

## Databronnen (gratis, geen API-sleutel)

| Wat | Dienst | Voorwaarde |
| --- | --- | --- |
| Beoordelingen en restaurantlabels | [Eet.nu](https://www.eet.nu) | Gewone link naar Eet.nu op elke pagina met hun gegevens |
| Kroegen, cafés, speeltuinen | OpenStreetMap via Overpass | Bronvermelding (ODbL) |
| Plaatsen met inwonertal (NL, BE, LU) | [GeoNames](https://www.geonames.org), in `data/places.json` | CC BY 4.0 |
| Kaart | OpenStreetMap-tegels via Leaflet 1.9.4 (meegeleverd in `vendor/`) | Bronvermelding |
| Adressen | [Photon](https://photon.komoot.io) | Fair use |
| Routes auto, fiets, lopen | [FOSSGIS OSRM](https://routing.openstreetmap.de) | Fair use |
| Openbaar vervoer | [Transitous](https://transitous.org) | Fair use |

Lettertypen: Anybody en Hanken Grotesk (SIL Open Font License), zelf gehost in `fonts/`.

## Online

Live op **https://marcogamers.nl/meetinthemiddle/**, via GitHub Pages van deze repo (`main`, map `/`). Elke push naar `main` staat binnen een minuut online. Het eigen domein komt van `markonings.github.io`; deze repo heeft daarom geen eigen `CNAME`.

Deze repo is de bron. Het eerdere werk staat in de privé-repo `spotmeisterfun/meetinthemiddle`; die geschiedenis bevat een oude Google-sleutel en is daarom niet meegenomen.

## Draaien

Het is een statische site zonder build-stap. Draai hem via een lokale webserver (ES-modules werken niet via `file://`):

```bash
python3 -m http.server 8765
```

Open daarna http://localhost:8765.

Tests voor de rekenlogica (middelpunt, plaatskeuze, kwaliteit, kindvriendelijk, openingstijden, samenvoegen met Eet.nu, agenda, deellink):

```bash
node --test
```

Draai `npm run versie` voor elke commit die `index.html`, `style.css` of `src/` wijzigt. Dat zet een nieuw versienummer achter de bestanden, zodat bezoekers na een update niet met oude bestanden uit hun cache blijven zitten. De tests falen als je het vergeet.

## Structuur

- `index.html`: opmaak van de pagina
- `style.css`: stijl (mobiel eerst; vanaf 900 px een vast paneel met de kaart ernaast; licht en donker volgen het systeem)
- `src/core.js`: pure functies (middelpunt, plaatskeuze, kwaliteit, filters, openingstijden, agenda, URL-state)
- `src/api.js`: alle netwerkverzoeken
- `src/app.js`: kaart en interactie
- `data/places.json`: plaatsen in NL, BE en LU vanaf 5.000 inwoners
- `docs/`: review en vervolgplan
- `tests/`: unit tests voor `core.js`

## Metingen

Na akkoord meet de app met Google Analytics via `/meten.js` uit `markonings.github.io`: `zoeken_gestart`, `resultaat_getoond`, `plek_aangeklikt`, `gedeeld`, `uitnodiging_geopend`. Nooit plaatsen, namen of deellinks meesturen: vertrekplaatsen staan achter het # in het adres. Lokaal ontbreekt `/meten.js` en meet de app niets.
