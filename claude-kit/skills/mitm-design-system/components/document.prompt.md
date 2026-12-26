**Documentelementen**: tabel, kerncijfers, grafieken, kaders, citaat, lijsten en beeld. Gewone HTML met klassen uit `document.css`; voorbeelden van alles in `document.card.html`.

| Element | Klasse | Opties |
|---|---|---|
| Tabel | `.mitm-table` in `.mitm-table-wrap` | `caption`, `th[scope]`, `.num` (rechts uitgelijnd), `tr.is-focus` (roze rij, hooguit één), `tfoot` (totaal), `.mitm-table--dense` |
| Kerncijfers | `.mitm-figures` met 2 tot 4 × `.mitm-stat` | `.is-focus` op hét cijfer |
| Balken | `dl.mitm-bars` in `figure.mitm-chart` | `--v` van 0 tot 100 op één schaal, `.is-focus` |
| Kolommen | `ul.mitm-columns` | `--v`, `.is-focus`, `<small>` als aslabel |
| Verdeling | `ul.mitm-share` met `ul.mitm-legend` | `--v` telt op tot 100, `--c` per deel |
| Lijn | `svg.mitm-line` | `.grid`, `.series`, `.dot`, `.end`, `--c` |
| Kader | `.mitm-callout` | `--focus`, `--blue`, `--bad` |
| Citaat | `figure.mitm-quote` | `<em>` kleurt één stuk roze |
| Lijst, stappen | `.mitm-list.mitm-group`, `+ .mitm-list--steps` | |
| Beeld | `figure.mitm-figure` | `figcaption` |
| Tekst | `.mitm-heading`, `.mitm-lead`, `.mitm-label`, `.mitm-caption`, `.mitm-link`, `.mitm-numeral` | |

```html
<table class="mitm-table">
  <caption>Samen bouwen is de beste ruil</caption>
  <thead><tr><th scope="col">Aanpak</th><th scope="col" class="num">Weken</th></tr></thead>
  <tbody>
    <tr><th scope="row">Zelf doen</th><td class="num">16</td></tr>
    <tr class="is-focus"><th scope="row">Samen bouwen</th><td class="num">8</td></tr>
  </tbody>
</table>

<figure class="mitm-chart">
  <figcaption>Samen bouwen halveert de tijd<small>Weken per aanpak</small></figcaption>
  <dl class="mitm-bars">
    <dt>Zelf doen</dt><dd style="--v:100" data-tip="Zelf doen: 16 weken" tabindex="0"><span>16</span></dd>
    <dt>Samen bouwen</dt><dd class="is-focus" style="--v:50" data-tip="Samen bouwen: 8 weken" tabindex="0"><span>8</span></dd>
  </dl>
  <p class="source">Bron, datum.</p>
</figure>
```

Regels
- Tabelrijen zijn vlakken met een kier van 4px: geen lijnen, geen zebra. Vergelijk je meer dan zeven kolommen, splits dan.
- De titel van een grafiek is de conclusie; de regel eronder zegt wat je meet. Altijd een bron.
- Balken en kolommen beginnen bij nul. Eén waarde is blauw, de rest lichtlila. Nooit twee assen.
- Reeksen krijgen `--chart-1` tot `--chart-4` in vaste volgorde. Een reeks houdt zijn kleur, ook als er één wegvalt. Meer dan vier: voeg samen tot "Overig".
- Noem reeksen altijd bij naam (legenda of bij de lijn), nooit alleen op kleur. Een lijngrafiek op papier krijgt ook een tabel als de losse waarden ertoe doen.
- `data-tip` met `tabindex="0"` toont uitleg op scherm; laad daarvoor `components/tip.js`.
- Maten staan in em: zet de `font-size` op de omhullende om alles mee te schalen.
