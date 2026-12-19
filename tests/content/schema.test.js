import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validateContent, normalizeContent, collectImages, serializeContent,
  SECTION_TYPES, SETTINGS_FIELDS, IMAGE_PATH, PROGRAM_ICONS, STAT_ICONS
} from '../../src/content/schema.js';
import { loadSite, section, sectionIndex } from '../helpers.js';

const paths = (issues) => issues.map((issue) => issue.path);

test('el contenido actual del sitio es válido y sin advertencias', () => {
  const { errors, warnings } = validateContent(loadSite());
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
});

test('un campo obligatorio vacío es un error con su ruta', () => {
  const content = loadSite();
  section(content, 'programs').items[1].name = '   ';
  const { errors } = validateContent(content);
  assert.ok(paths(errors).includes(`sections.${sectionIndex(content, 'programs')}.items.1.name`));
});

test('un campo opcional puede quedar vacío', () => {
  const content = loadSite();
  section(content, 'stats').items[0].prefix = '';
  content.settings.social.youtube = '';
  assert.deepEqual(validateContent(content).errors, []);
});

test('un campo de una línea no admite saltos de línea', () => {
  const content = loadSite();
  section(content, 'hero').titleLine1 = 'Haz del\nagua';
  assert.ok(paths(validateContent(content).errors).includes('sections.0.titleLine1'));
});

test('un texto más largo que el máximo es un error', () => {
  const content = loadSite();
  section(content, 'hero').titleLine1 = 'x'.repeat(200);
  assert.ok(paths(validateContent(content).errors).includes('sections.0.titleLine1'));
});

test('los enlaces deben ser https o un ancla', () => {
  const index = sectionIndex(loadSite(), 'programs');
  for (const bad of ['javascript:alert(1)', 'http://ejemplo.com', 'ejemplo.com', '#Mayúsculas']) {
    const content = loadSite();
    section(content, 'programs').items[0].formUrl = bad;
    assert.ok(paths(validateContent(content).errors).includes(`sections.${index}.items.0.formUrl`), bad);
  }
  const content = loadSite();
  section(content, 'programs').items[0].formUrl = '#inscripciones';
  assert.deepEqual(validateContent(content).errors, []);
});

test('las imágenes deben ser rutas de media o uploads', () => {
  for (const bad of ['/../secreto.webp', 'https://otro.com/a.webp', '/media/a.gif', "/media/a'.webp", '/media/sub/a.webp']) {
    const content = loadSite();
    section(content, 'hero').image = bad;
    assert.ok(paths(validateContent(content).errors).includes('sections.0.image'), bad);
  }
  const content = loadSite();
  section(content, 'hero').image = '/uploads/3f9a1c2b7d.webp';
  assert.deepEqual(validateContent(content).errors, []);
});

test('el ícono debe estar en la lista', () => {
  const content = loadSite();
  section(content, 'programs').items[0].icon = 'cohete';
  const index = sectionIndex(content, 'programs');
  assert.ok(paths(validateContent(content).errors).includes(`sections.${index}.items.0.icon`));
});

test('respeta el mínimo y el máximo de cada lista', () => {
  const content = loadSite();
  section(content, 'stats').items.pop();
  const programs = section(content, 'programs');
  programs.items.push(programs.items[0], programs.items[1]);
  const errorPaths = paths(validateContent(content).errors);
  assert.ok(errorPaths.includes(`sections.${sectionIndex(content, 'stats')}.items`));
  assert.ok(errorPaths.includes(`sections.${sectionIndex(content, 'programs')}.items`));
});

test('el código del reel debe ser solo el código, no la URL', () => {
  const content = loadSite();
  section(content, 'reels').items[0].code = 'https://www.instagram.com/reel/DbUTPzYRWLS/';
  const index = sectionIndex(content, 'reels');
  assert.ok(paths(validateContent(content).errors).includes(`sections.${index}.items.0.code`));
});

test('la portada va primero y no se puede ocultar', () => {
  const swapped = loadSite();
  [swapped.sections[0], swapped.sections[1]] = [swapped.sections[1], swapped.sections[0]];
  assert.ok(paths(validateContent(swapped).errors).includes('sections.0'));

  const hidden = loadSite();
  section(hidden, 'hero').visible = false;
  assert.ok(paths(validateContent(hidden).errors).includes('sections.0.visible'));
});

test('cada tipo de sección aparece exactamente una vez', () => {
  const repeated = loadSite();
  repeated.sections.push(structuredClone(section(repeated, 'stats')));
  assert.ok(paths(validateContent(repeated).errors).includes(`sections.${repeated.sections.length - 1}.type`));

  const missing = loadSite();
  missing.sections = missing.sections.filter((item) => item.type !== 'team');
  assert.ok(validateContent(missing).errors.some((issue) => issue.path === 'sections' && issue.message.includes('Equipo')));
});

test('un tipo de sección desconocido es un error', () => {
  const content = loadSite();
  content.sections.push({ type: 'blog', visible: true });
  assert.ok(paths(validateContent(content).errors).includes(`sections.${content.sections.length - 1}.type`));
});

test('un ancla hacia una sección oculta es una advertencia, no un error', () => {
  const content = loadSite();
  section(content, 'signup').visible = false;
  const { errors, warnings } = validateContent(content);
  assert.deepEqual(errors, []);
  assert.ok(paths(warnings).includes('settings.header.ctaHref'));
  assert.ok(paths(warnings).includes('sections.0.secondaryCta.href'));
});

test('la descripción SEO fuera de 70 a 160 caracteres es una advertencia', () => {
  const content = loadSite();
  content.settings.seo.description = 'Muy corta.';
  const { errors, warnings } = validateContent(content);
  assert.deepEqual(errors, []);
  assert.ok(paths(warnings).includes('settings.seo.description'));
});

test('una cantidad de reels que no es múltiplo de 3 es una advertencia', () => {
  const content = loadSite();
  const reels = section(content, 'reels');
  reels.items.push(structuredClone(reels.items[0]));
  const { errors, warnings } = validateContent(content);
  assert.deepEqual(errors, []);
  assert.ok(paths(warnings).includes(`sections.${sectionIndex(content, 'reels')}.items`));
});

test('cada tipo de sección y cada ajuste tiene etiqueta y campos', () => {
  for (const [type, definition] of Object.entries(SECTION_TYPES)) {
    assert.equal(typeof definition.label, 'string', type);
    assert.ok(Array.isArray(definition.fields) && definition.fields.length, type);
  }
  assert.ok(SETTINGS_FIELDS.every((field) => field.type === 'group' && field.label));
});

test('validateContent no lanza con tipos de sección que coinciden con el prototipo', () => {
  for (const type of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    const content = loadSite();
    content.sections.push({ type, visible: true });
    let result;
    assert.doesNotThrow(() => { result = validateContent(content); }, type);
    const path = `sections.${content.sections.length - 1}.type`;
    assert.ok(result.errors.some((e) => e.path === path), `${type}: falta error en ${path}`);
  }
});

test('validateContent tolera secciones nulas y ajustes que no son objetos', () => {
  const content = loadSite();
  content.sections.push(null, 5, 'x');
  assert.doesNotThrow(() => validateContent(content));
  const bad = loadSite();
  bad.settings.seo = 'texto';
  let result;
  assert.doesNotThrow(() => { result = validateContent(bad); });
  assert.ok(result.errors.some((e) => e.path.startsWith('settings.seo')));
});

test('normalizeContent deja igual el contenido actual', () => {
  const site = loadSite();
  assert.deepEqual(normalizeContent(site), site);
});

test('content/site.json está guardado con el formato de serializeContent', () => {
  // Con core.autocrlf, Git puede dejar CRLF en la copia de trabajo; en el repositorio queda LF.
  const text = readFileSync(new URL('../../content/site.json', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(serializeContent(normalizeContent(JSON.parse(text))), text);
});

test('normalizeContent quita las claves que no están en el esquema', () => {
  const content = loadSite();
  content.extra = 1;
  content.settings.otro = {};
  content.settings.seo.extra = 'x';
  section(content, 'hero').html = '<b>hola</b>';
  section(content, 'programs').items[0].onclick = 'alert(1)';
  assert.deepEqual(normalizeContent(content), loadSite());
});

test('normalizeContent recorta espacios y unifica los saltos de línea', () => {
  const content = loadSite();
  section(content, 'hero').titleLine1 = '  Haz del agua  ';
  section(content, 'hero').lead = '  Primera\r\nsegunda\rtercera  ';
  const hero = section(normalizeContent(content), 'hero');
  assert.equal(hero.titleLine1, 'Haz del agua');
  assert.equal(hero.lead, 'Primera\nsegunda\ntercera');
});

test('normalizeContent deja las formas inválidas para validateContent', () => {
  const content = loadSite();
  section(content, 'stats').items[0].icon = ['people'];
  content.sections.push(null);
  const result = normalizeContent(content);
  assert.deepEqual(section(result, 'stats').items[0].icon, ['people']);
  assert.equal(result.sections.at(-1), null);
  assert.equal(normalizeContent('texto'), 'texto');
  assert.equal(normalizeContent({ sections: 'no' }).sections, 'no');
});

test('el ícono debe ser un texto de la lista, no una lista', () => {
  const content = loadSite();
  section(content, 'stats').items[0].icon = ['people'];
  const index = sectionIndex(content, 'stats');
  assert.ok(paths(validateContent(content).errors).includes(`sections.${index}.items.0.icon`));
});

test('cada ícono es válido en su lista y no en la otra', () => {
  for (const icon of Object.keys(PROGRAM_ICONS)) {
    const content = loadSite();
    section(content, 'programs').items[0].icon = icon;
    assert.deepEqual(validateContent(content).errors, [], icon);
  }
  for (const icon of Object.keys(STAT_ICONS)) {
    const content = loadSite();
    section(content, 'stats').items[0].icon = icon;
    assert.deepEqual(validateContent(content).errors, [], icon);
  }
  const content = loadSite();
  section(content, 'programs').items[0].icon = 'people';
  const index = sectionIndex(content, 'programs');
  assert.ok(paths(validateContent(content).errors).includes(`sections.${index}.items.0.icon`));
});

test('una cifra no puede empezar con 0', () => {
  const index = sectionIndex(loadSite(), 'stats');
  const content = loadSite();
  section(content, 'stats').items[0].value = '015';
  assert.ok(paths(validateContent(content).errors).includes(`sections.${index}.items.0.value`));
  for (const value of ['0', '15', 'Bogotá']) {
    const valid = loadSite();
    section(valid, 'stats').items[0].value = value;
    assert.deepEqual(validateContent(valid).errors, [], value);
  }
});

test('la descripción SEO de más de 160 caracteres es una advertencia', () => {
  const content = loadSite();
  content.settings.seo.description = 'a'.repeat(161);
  const { errors, warnings } = validateContent(content);
  assert.deepEqual(errors, []);
  assert.ok(paths(warnings).includes('settings.seo.description'));
  content.settings.seo.description = 'a'.repeat(160);
  assert.ok(!paths(validateContent(content).warnings).includes('settings.seo.description'));
});

test('el menú de cada sección exige texto y valores sí o no', () => {
  const index = sectionIndex(loadSite(), 'programs');
  const content = loadSite();
  section(content, 'programs').nav.label = '';
  section(content, 'programs').nav.main = 'sí';
  const errorPaths = paths(validateContent(content).errors);
  assert.ok(errorPaths.includes(`sections.${index}.nav.label`));
  assert.ok(errorPaths.includes(`sections.${index}.nav.main`));
  const missing = loadSite();
  delete section(missing, 'programs').nav;
  assert.ok(paths(validateContent(missing).errors).includes(`sections.${index}.nav`));
});

test('collectImages devuelve cada imagen con la ruta de su campo', () => {
  const content = loadSite();
  const images = collectImages(content);
  const programs = section(content, 'programs').items.length;
  const reels = section(content, 'reels').items.length;
  // ogImage + portada + programas + metodología + equipo + reels + sede
  assert.equal(images.length, 1 + 1 + programs + 1 + 1 + reels + 1);
  assert.ok(images.every(({ value }) => IMAGE_PATH.test(value)));
  assert.deepEqual(
    images.find(({ path }) => path === 'settings.seo.ogImage'),
    { path: 'settings.seo.ogImage', value: content.settings.seo.ogImage }
  );
  const index = sectionIndex(content, 'programs');
  assert.deepEqual(
    images.find(({ path }) => path === `sections.${index}.items.1.image`),
    { path: `sections.${index}.items.1.image`, value: section(content, 'programs').items[1].image }
  );
});

test('collectImages incluye secciones ocultas y tolera contenido inválido', () => {
  const content = loadSite();
  section(content, 'team').visible = false;
  const index = sectionIndex(content, 'team');
  assert.ok(collectImages(content).some(({ path }) => path === `sections.${index}.image`));
  assert.deepEqual(collectImages(null), []);
  assert.deepEqual(collectImages({ sections: [null, { type: 'nada' }] }), []);
});

test('la imagen al compartir se recorta a 1200 × 630', () => {
  const seo = SETTINGS_FIELDS.find((field) => field.key === 'seo');
  const ogImage = seo.fields.find((field) => field.key === 'ogImage');
  assert.deepEqual(ogImage.crop, [1200, 630]);
  assert.equal(ogImage.type, 'image');
  assert.equal(ogImage.required, true);
});
