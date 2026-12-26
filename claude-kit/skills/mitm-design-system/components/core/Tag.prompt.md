**Tag**: kenmerk of filter. Rustiger dan een Pill.

```jsx
<Tag>Strategie</Tag>
<Tag active={aan} onClick={() => zetAan(!aan)}>Ontwerp</Tag>
<Tag onRemove={weg} removeLabel="Verwijder strategie">Strategie</Tag>
```

Zonder `onClick` is het tekst; met `onClick` een knop van 44px. Gekozen is ronder én donkerder, dus nooit alleen kleur. Zet ze in een rij met 4 tot 6px ertussen.

```html
<button class="mitm-tag is-active" aria-pressed="true">Strategie</button>
```
