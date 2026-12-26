**MiddleWord**: één woord waarvan de letters naar het midden toe breder worden. Het herkenbare gebaar van deze stijl; precies één per compositie.

```jsx
<h1 className="mitm-heading">Alles draait om <MiddleWord style={{ fontSize: "2.6em", display: "flex" }}>focus</MiddleWord></h1>
```

Het best met 4 tot 8 letters, in één kleur (`--text-accent`: blauw op licht, roze op blauw), veel groter dan de tekst eromheen. Nooit voor een hele zin. De maat stel je in met `font-size`.

```html
<span class="mitm-middle" role="img" aria-label="focus"><i style="--w:50%">f</i><i style="--w:91%">o</i><i style="--w:122%">c</i><i style="--w:91%">u</i><i style="--w:50%">s</i></span>
```
