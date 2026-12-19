import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeSummary, countChanges } from '../../src/content/changes.js';
import { loadSite, section } from '../helpers.js';

test('countChanges da 0 si el contenido es el mismo', () => {
  assert.equal(countChanges(loadSite(), loadSite()), 0);
});

test('countChanges ignora espacios sobrantes y saltos de línea de Windows', () => {
  const draft = loadSite();
  section(draft, 'hero').eyebrow += '   ';
  section(draft, 'hero').lead = section(draft, 'hero').lead.replace(/\n/g, '\r\n');
  assert.equal(countChanges(loadSite(), draft), 0);
});

test('countChanges cuenta ajustes, cada sección cambiada y el orden', () => {
  const draft = loadSite();
  draft.settings.footer.tagline = 'Otra frase';
  section(draft, 'team').subtitle = 'Otro subtítulo';
  section(draft, 'reels').visible = false;
  const [hero, ...rest] = draft.sections;
  draft.sections = [hero, ...rest.reverse()];
  const summary = changeSummary(loadSite(), draft);
  assert.equal(countChanges(loadSite(), draft), 4);
  for (const label of ['Ajustes generales', 'Equipo', 'Videos', 'Orden de las secciones']) {
    assert.ok(summary.includes(label), label);
  }
});

test('changeSummary sin versión anterior nombra todo lo que hay', () => {
  const summary = changeSummary(null, loadSite());
  assert.equal(summary[0], 'Ajustes generales');
  assert.ok(summary.includes('Portada'));
  assert.ok(summary.includes('Orden de las secciones'));
});
