import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTION_TYPES, PROGRAM_ICONS, validateContent } from '../../src/content/schema.js';
import { newItem, indexIssues, errorsUnder, selectionFor } from '../../admin/src/lib/content-tools.js';
import { loadSite, section, sectionIndex } from '../helpers.js';

const programFields = SECTION_TYPES.programs.fields.find((field) => field.key === 'items').fields;

test('newItem arma un elemento vacío con la forma del esquema', () => {
  assert.deepEqual(newItem(programFields), {
    name: '', tagline: '', description: '', image: '', imageAlt: '',
    icon: Object.keys(PROGRAM_ICONS)[0], formUrl: '', actionLabel: ''
  });
});

test('newItem llena grupos y casillas', () => {
  const item = newItem(SECTION_TYPES.hero.fields);
  assert.deepEqual(item.nav, { label: '', main: false, footer: false });
  assert.deepEqual(item.primaryCta, { label: '', href: '' });
});

test('un programa nuevo no es válido hasta completarlo', () => {
  const content = loadSite();
  section(content, 'programs').items.push(newItem(programFields));
  const index = sectionIndex(content, 'programs');
  const last = section(content, 'programs').items.length - 1;
  const paths = validateContent(content).errors.map((issue) => issue.path);
  assert.ok(paths.includes(`sections.${index}.items.${last}.name`));
  assert.ok(paths.includes(`sections.${index}.items.${last}.image`));
});

test('indexIssues agrupa errores y advertencias por ruta', () => {
  const issues = indexIssues({
    errors: [{ path: 'a.b', message: 'x' }, { path: 'a.b', message: 'y' }],
    warnings: [{ path: 'a.c', message: 'z' }]
  });
  assert.deepEqual(issues.get('a.b'), { errors: ['x', 'y'], warnings: [] });
  assert.deepEqual(issues.get('a.c'), { errors: [], warnings: ['z'] });
});

test('errorsUnder cuenta los errores de una ruta y de lo que tiene dentro', () => {
  const issues = indexIssues({
    errors: [
      { path: 'sections.2', message: '1' },
      { path: 'sections.2.items.0.name', message: '2' },
      { path: 'sections.20.title', message: '3' }
    ],
    warnings: [{ path: 'sections.2.title', message: 'advertencia' }]
  });
  assert.equal(errorsUnder(issues, ['sections', 2]), 2);
  assert.equal(errorsUnder(issues, ['sections', 20]), 1);
  assert.equal(errorsUnder(issues, ['settings']), 0);
});

test('selectionFor dice qué sección o grupo de ajustes abrir para una ruta', () => {
  const content = loadSite();
  assert.deepEqual(selectionFor(content, 'sections.2.items.0.name'), { kind: 'section', type: content.sections[2].type });
  assert.deepEqual(selectionFor(content, 'settings.seo.description'), { kind: 'settings', key: 'seo' });
  assert.equal(selectionFor(content, ''), null);
  assert.equal(selectionFor(content, 'sections'), null);
  assert.equal(selectionFor(content, 'sections.99.title'), null);
});
