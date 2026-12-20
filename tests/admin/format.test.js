import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changesLabel, formatDate, draftFileName } from '../../admin/src/lib/format.js';

test('changesLabel cuenta los cambios en singular y plural', () => {
  assert.equal(changesLabel(0), 'Todo publicado');
  assert.equal(changesLabel(1), '1 cambio sin publicar');
  assert.equal(changesLabel(4), '4 cambios sin publicar');
});

test('formatDate muestra la fecha en español', () => {
  const text = formatDate('2026-12-18T15:30:00Z');
  assert.match(text, /2026/);
  assert.match(text, /dic/);
});

test('draftFileName usa la fecha del día', () => {
  assert.equal(draftFileName(new Date('2026-12-18T10:00:00Z')), 'borrador-aquaswim-2026-12-18.json');
});
