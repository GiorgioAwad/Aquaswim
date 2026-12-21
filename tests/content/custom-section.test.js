import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite } from '../helpers.js';
import { normalizeContent, validateContent } from '../../src/content/schema.js';
import { renderPage } from '../../src/render/index.js';
import { changeSummary } from '../../src/content/changes.js';
import { editorReducer } from '../../admin/src/lib/editor-state.js';

test('secciones libres con anclas estables, texto escapado y foto opcional', () => {
  const original = loadSite();
  const state = editorReducer({ draft: original }, { type: 'sectionAdd', id: 'extra-abcdef123456', title: 'Noticias' });
  const item = state.draft.sections.at(-1);
  item.body = 'Prueba <b>de texto</b>';
  item.nav.main = true;
  const content = normalizeContent(state.draft);
  assert.deepEqual(validateContent(content).errors, []);
  assert.deepEqual(changeSummary(original, content), ['Noticias']);
  assert.deepEqual(changeSummary(content, original), ['Eliminada · Noticias']);
  const { body } = renderPage(content);
  assert.match(body, /href="#extra-abcdef123456"/);
  assert.ok(body.includes('Prueba &lt;b&gt;de texto&lt;/b&gt;'));
  item.image = '/media/pool.webp';
  assert.match(validateContent(state.draft).errors[0].path, /imageAlt$/);
  assert.equal(editorReducer(state, { type: 'sectionRemove', index: 1 }), state);
  assert.deepEqual(editorReducer(state, { type: 'sectionRemove', index: original.sections.length }).draft, original);
});
