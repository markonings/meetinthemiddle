**Card**: vlak voor één onderwerp.

```jsx
<Card tone="pink" eyebrow="Ons advies" title="Begin klein" footer="Start in maart" href="#" arrow />
<div className="mitm-group">
  <Card tone="paper" title="Fase 1">Eén team, één doel.</Card>
  <Card tone="paper" title="Fase 2">Uitbreiden wat werkt.</Card>
</div>
```

Tonen: `light` (lila), `paper` (wit, op lila), `pink` (alleen het zwaartepunt, één per scherm), `blue`, `ink`. Verder `image`, `imageAlt`, `eyebrow`, `footer`, `href`, `interactive`, `arrow`. Geen schaduw: aanwijzen maakt de hoeken strakker. `.mitm-group` maakt van losse kaarten één blok. Gebruik je `interactive` zonder `href`, zet dan zelf `role="button"`, `tabIndex` en de toetsen Enter en spatie.
