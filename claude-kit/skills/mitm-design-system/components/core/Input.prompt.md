**Input**: tekstveld met het label ín het vlak.

```jsx
<Input label="Naam" placeholder="Voor- en achternaam" />
<Input label="E-mail" type="email" hint="Je krijgt binnen een werkdag antwoord." />
<Input label="E-mail" type="email" error="Vul een volledig e-mailadres in." />
```

Geen rand in rust; bij focus rondere hoeken en een lijn van 3px. Een foutmelding zegt wat je moet doen. Binnen `.mitm-on-blue` past het veld zich aan.

```html
<div class="mitm-field"><div class="mitm-field-box"><label for="a">Naam</label><input id="a"></div></div>
```
