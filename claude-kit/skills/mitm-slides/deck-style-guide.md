# Meet in the Middle: maten voor 1280 × 720 en PowerPoint

Hoort bij `SKILL.md`; hier staan alleen de afwijkende maten. Marges 72px, label op 72px van links en boven.

| Rol | Maat op 1280 | In PowerPoint (13,33 × 7,5 inch) | Lettertype in PowerPoint |
|---|---|---|---|
| Titel | 73px | 55pt | Anybody Kop |
| Middenwoord | 270-330px | 200-250pt | per letter: Anybody Smal, Breed, Smal |
| Uitspraak | 87-100px | 65-75pt | Anybody Kop |
| Kop | 56-61px | 42-46pt | Anybody Kop |
| Tekst, lijst, tabel | 23-29px | 17-22pt | Hanken Grotesk Medium |
| Label | 19px | 14pt | Hanken Grotesk Bold |
| Hoofdstukcijfer | 290-410px | 220-310pt | Anybody Breed |

## PowerPoint en Keynote
- Installeer eerst de `.ttf`-bestanden uit `assets/fonts/`; PowerPoint kan geen variabele breedte aan, daarom zijn er drie vaste snedes. Wie de letters niet heeft, ziet een vervanger: stuur dan een pdf mee.
- Themakleuren in volgorde: inkt `0B0D2E`, wit `FFFFFF`, lila `ECEEFF`, blauw `2B36FF`, accenten `2B36FF`, `D63A0F`, `0A7A50`, `B5179E`, `FFB0E0`, `B9BEFF`.
- Vlakken: afgeronde rechthoek zonder lijn en zonder schaduw, 0,04 inch (4px op 1280) uit elkaar.
- Tabel: maak rijen wit met een lila rand van 3pt tussen de rijen; dat oogt als de kier.
- Grafieken: één reeks in `B9BEFF`, het ene punt in blauw, geen rasterlijnen als de waarde bij de balk staat.
- Beeld: gebruik de `.png` uit `assets/imagery/`.

## Presenteren en uitvoer
- **HTML:** `voorbeeld-deck.html` werkt zonder server en zonder internet. Pijltjes, `M` voor miniaturen, `F` voor volledig scherm.
- **Pdf:** print vanuit Chrome; één slide per pagina.
