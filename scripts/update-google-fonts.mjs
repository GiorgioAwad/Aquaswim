// Regenera src/content/google-fonts.js a partir del catálogo público de Google Fonts.
// Uso: node scripts/update-google-fonts.mjs
import { writeFileSync } from 'node:fs';

const URL_META = 'https://fonts.google.com/metadata/fonts';
const OUT = new URL('../src/content/google-fonts.js', import.meta.url);

const response = await fetch(URL_META);
if (!response.ok) throw new Error(`No se pudo leer ${URL_META}: ${response.status}`);
const json = JSON.parse((await response.text()).replace(/^\)\]\}'\s*/, ''));
const families = json.familyMetadataList ?? json.fonts ?? [];
const entries = [];
for (const family of families) {
  const name = family.family;
  const fonts = family.fonts ?? {};
  const weights = Object.keys(fonts).filter((key) => /^[1-9]00$/.test(key)).map(Number).sort((a, b) => a - b);
  if (name && /^[A-Za-z0-9 ]+$/.test(name) && weights.length) entries.push([name, weights]);
}
entries.sort((a, b) => a[0].localeCompare(b[0], 'en'));
const lines = entries.map(([name, weights]) => `  ${JSON.stringify(name)}: [${weights.join(',')}]`);
writeFileSync(OUT, `// Generado por scripts/update-google-fonts.mjs. No editar a mano.\nexport const GOOGLE_FONTS = {\n${lines.join(',\n')}\n};\n`);
console.log(`${entries.length} familias`);
