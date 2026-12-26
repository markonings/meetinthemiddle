# Stijlkit Meet in the Middle voor Claude Code

De stijl van de app als drie skills, bruikbaar voor ieder onderwerp.

- `skills/mitm-design-system/`: gids, tokens, lettertypen, componenten, tabellen, grafieken, beeld, slides en rapportopmaak.
- `skills/mitm-report/`: rapporten en documenten.
- `skills/mitm-slides/`: presentaties.
- `mitm-report.md` en `mitm-slides.md`: dezelfde gidsen als los bestand, om ergens in te plakken.

## Installeren
Zet de drie mappen naast elkaar; ze verwijzen naar elkaar.

```bash
mkdir -p ~/.claude/skills && cp -R claude-kit/skills/* ~/.claude/skills/     # voor al je projecten
mkdir -p .claude/skills && cp -R claude-kit/skills/* .claude/skills/         # alleen dit project
```

Claude kiest de skill zelf, of je typt `/mitm-design-system`, `/mitm-report` of `/mitm-slides`.

## Bekijken
Open in `skills/mitm-design-system/`: `components/document.card.html` (tabellen, grafieken, kaders), `components/core/core.card.html` (knoppen, velden, kaarten), `slides/voorbeeld-deck.html` en `report/voorbeeld-rapport.html`.

## Herkomst
Opgezet naar de indeling van een bestaande huisstijlkit. Er zit geen logo, beeld, tekst of code van een ander merk in. Lettertypen: SIL Open Font License.
