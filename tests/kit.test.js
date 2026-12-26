import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { PERSON_COLORS } from '../src/core.js';

const kit = new URL('../claude-kit/', import.meta.url);
const ds = new URL('skills/mitm-design-system/', kit);
const read = (p, base = ds) => readFileSync(new URL(p, base), 'utf8');
const files = readdirSync(ds, { recursive: true }).map(String);
const colors = read('tokens/colors.css');
const block = start => Object.fromEntries([...colors.slice(colors.indexOf(start)).split('}')[0].matchAll(/(--[\w-]+): (#[0-9a-f]{6})/g)].map(m => [m[1], m[2]]));
const brand = block(':root {'), light = block(':root, [data-theme="light"]'), dark = block('[data-theme="dark"]'), auto = block(':root:not([data-theme])');

test('kit: kleuren zijn die van de app', () => {
  const app = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const [l, d] = app.split('@media (prefers-color-scheme: dark)');
  const v = (css, n) => css.match(new RegExp(`${n}: (#[0-9a-f]{6})`))[1];
  assert.deepEqual([brand['--mitm-blue'], brand['--mitm-pink'], brand['--mitm-ink']], ['--blue', '--pink', '--ink'].map(n => v(l, n)));
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(i => brand[`--mitm-block-${i}`]), PERSON_COLORS);
  for (const [css, t] of [[l, light], [d, dark]])
    for (const [a, b] of [['--bg', '--surface-page'], ['--block', '--surface-card'], ['--block-2', '--surface-card-2'], ['--text', '--text-primary'], ['--text-2', '--text-secondary'], ['--link', '--text-accent'], ['--good', '--good'], ['--bad', '--bad'], ['--bad-bg', '--bad-surface']])
      assert.equal(t[b], v(css, a), b);
  assert.deepEqual(auto, dark, 'donker via het systeem en via data-theme zijn gelijk');
});

test('kit: tekst haalt 4,5:1', () => {
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((s, c, i) => s + c * [.2126, .7152, .0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const ok = (a, b, n) => assert.ok(ratio(a, b) >= 4.5, `${n}: ${ratio(a, b).toFixed(2)}`);
  for (const [n, t] of Object.entries({ light, dark })) {
    for (const s of ['--surface-page', '--surface-card', '--surface-card-2']) for (const c of ['--text-primary', '--text-secondary', '--text-accent']) ok(t[c], t[s], `${n} ${c} op ${s}`);
    for (const i of [1, 2, 3, 4]) ok(t['--chart-on'], t[`--chart-${i}`], `${n} chart-${i}`);
    ok(t['--bad'], t['--bad-surface'], n + ' fout'); ok(t['--selected-text'], t['--selected'], n + ' gekozen');
  }
  for (const c of ['--mitm-blue', '--mitm-blue-hover', '--mitm-blue-press', 1, 2, 3, 4, 5, 6]) ok('#ffffff', brand[typeof c === 'number' ? `--mitm-block-${c}` : c], c);
  assert.ok(ratio(brand['--mitm-pink'], brand['--mitm-blue']) >= 3, 'roze op blauw, alleen voor grote tekst');
  ok(brand['--mitm-ink'], brand['--mitm-pink-hover'], 'inkt op roze');
});

test('kit: iedere variabele bestaat', () => {
  const css = files.filter(f => /\.(css|html)$/.test(f)).map(f => read(f)).join('\n');
  const set = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  for (const f of files.filter(f => /\.(css|jsx|html)$/.test(f))) for (const [, v] of read(f).matchAll(/var\((--[\w-]+)\)/g)) assert.ok(set.has(v), `${f}: ${v}`);
});

test('kit: iedere verwijzing naar een bestand klopt', () => {
  for (const f of files.filter(f => /\.(css|html)$/.test(f)))
    for (const [, p] of read(f).matchAll(/(?:src|href|url\(|@import )=?"([^"#:]+)"/g)) assert.ok(existsSync(new URL(p, new URL(f, ds))), `${f}: ${p}`);
});

test('kit: losse gidsen lopen gelijk met de skills', () => {
  for (const n of ['mitm-report', 'mitm-slides']) assert.ok(read(`skills/${n}/SKILL.md`, kit).includes(read(`${n}.md`, kit).trim()), n);
  for (const n of ['mitm-design-system', 'mitm-report', 'mitm-slides']) assert.match(read(`skills/${n}/SKILL.md`, kit), new RegExp(`^---\\nname: ${n}\\ndescription: ".{40,1000}"\\n`));
});
