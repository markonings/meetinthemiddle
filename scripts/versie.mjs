// Zet één versienummer (hash van de inhoud) achter alle eigen bestanden, zodat browsers na een update nooit
// oud en nieuw mengen. Draai `npm run versie` na elke wijziging; de tests controleren of dat gebeurd is.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const FILES = ['index.html', 'style.css', 'src/core.js', 'src/api.js', 'src/app.js'];
const read = f => readFileSync(new URL(f, root), 'utf8');
const strip = s => s.replace(/\?v=[0-9a-f]{8}/g, '').replace(/data-versie="[0-9a-f]*"/, 'data-versie=""');

export function expected() {
  const clean = FILES.map(f => [f, strip(read(f))]);
  const v = createHash('sha256').update(clean.map(([, s]) => s).join('\0')).digest('hex').slice(0, 8);
  return clean.map(([f, s]) => [f, s
    .replace('data-versie=""', `data-versie="${v}"`)
    .replace(/(href="style\.css|src="src\/app\.js|'\.\/(?:core|api)\.js)(?=["'])/g, `$1?v=${v}`)]);
}
export const outdated = () => expected().filter(([f, s]) => s !== read(f)).map(([f]) => f);

if (process.argv[1]?.endsWith('versie.mjs')) for (const [f, s] of expected()) writeFileSync(new URL(f, root), s);
