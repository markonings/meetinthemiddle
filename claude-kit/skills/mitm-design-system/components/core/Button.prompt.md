**Button**: de belangrijkste handeling in beeld. Eén hoofdknop per scherm.

```jsx
<Button arrow>Start het plan</Button>
<Button variant="secondary">Meer tonen</Button>
<Button variant="ghost">Persoon toevoegen</Button>
<Button variant="inverse" size="lg" fullWidth>Start het plan</Button>   {/* op blauw */}
```

Varianten: `primary` (blauw, op licht), `secondary` (lila), `ghost` (onderstreept), `inverse` (roze, op blauw). Maten `sm|md|lg` (44, 54, 66px). Verder `arrow`, `fullWidth`, `disabled`, `href`. De tekst zegt wat er gebeurt: "Stuur het voorstel", niet "Verzenden".

```html
<button class="mitm-btn mitm-btn--primary mitm-btn--md"><span>Start het plan</span></button>
```
