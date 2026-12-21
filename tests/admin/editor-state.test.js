import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTION_TYPES } from '../../src/content/schema.js';
import { editorReducer, initialState, pendingChanges } from '../../admin/src/lib/editor-state.js';
import { loadSite, sectionIndex } from '../helpers.js';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const C = 'c'.repeat(40);
const programsList = SECTION_TYPES.programs.fields.find((field) => field.key === 'items');
const loaded = (stored = null) => editorReducer(initialState, { type: 'loaded', content: loadSite(), commit: A, stored });
const edit = (state, path, value) => editorReducer(state, { type: 'edit', path, value });

test('al cargar sin borrador guardado, el borrador es lo publicado', () => {
  const state = loaded();
  assert.deepEqual(state.draft, state.published.content);
  assert.equal(state.published.commit, A);
  assert.equal(state.baseCommit, A);
  assert.equal(pendingChanges(state), 0);
});

test('un borrador guardado igual a lo publicado parte de la versión publicada', () => {
  const state = loaded({ content: loadSite(), baseCommit: B });
  assert.equal(state.baseCommit, A);
  assert.equal(pendingChanges(state), 0);
});

test('un borrador guardado sin lista de secciones se ignora', () => {
  const state = loaded({ content: { sections: null }, baseCommit: B });
  assert.deepEqual(state.draft, state.published.content);
  assert.equal(state.baseCommit, A);
});

test('al cargar con un borrador guardado, se recupera con su versión de partida', () => {
  const content = loadSite();
  content.sections[0].eyebrow = 'Guardado';
  const state = loaded({ content, baseCommit: B });
  assert.equal(state.draft.sections[0].eyebrow, 'Guardado');
  assert.equal(state.baseCommit, B);
  assert.equal(pendingChanges(state), 1);
});

test('edit cambia un campo del borrador sin tocar lo publicado', () => {
  const state = edit(loaded(), ['sections', 0, 'eyebrow'], 'Nuevo');
  assert.equal(state.draft.sections[0].eyebrow, 'Nuevo');
  assert.notEqual(state.published.content.sections[0].eyebrow, 'Nuevo');
  assert.equal(pendingChanges(state), 1);
});

test('las listas respetan su mínimo y su máximo', () => {
  let state = loaded();
  const index = sectionIndex(state.draft, 'programs');
  const path = ['sections', index, 'items'];
  const count = () => state.draft.sections[index].items.length;
  while (count() < programsList.max) state = editorReducer(state, { type: 'listAdd', path, field: programsList });
  assert.equal(editorReducer(state, { type: 'listAdd', path, field: programsList }), state);
  while (count() > programsList.min) state = editorReducer(state, { type: 'listRemove', path, field: programsList, index: 0 });
  assert.equal(editorReducer(state, { type: 'listRemove', path, field: programsList, index: 0 }), state);
});

test('listAdd agrega un elemento vacío al final y listMove reordena', () => {
  let state = loaded();
  const index = sectionIndex(state.draft, 'programs');
  const path = ['sections', index, 'items'];
  const before = state.draft.sections[index].items.map((item) => item.name);
  state = editorReducer(state, { type: 'listAdd', path, field: programsList });
  assert.equal(state.draft.sections[index].items.at(-1).name, '');
  state = editorReducer(loaded(), { type: 'listMove', path, from: 0, to: 1 });
  assert.deepEqual(state.draft.sections[index].items.map((item) => item.name), [before[1], before[0], ...before.slice(2)]);
});

test('la portada no se mueve ni se oculta; las demás secciones sí', () => {
  const state = loaded();
  assert.equal(editorReducer(state, { type: 'sectionMove', from: 0, to: 2 }), state);
  assert.equal(editorReducer(state, { type: 'sectionMove', from: 2, to: 0 }), state);
  assert.equal(editorReducer(state, { type: 'sectionToggle', index: 0 }), state);
  const moved = editorReducer(state, { type: 'sectionMove', from: 1, to: 3 });
  assert.equal(moved.draft.sections[3].type, state.draft.sections[1].type);
  const hidden = editorReducer(state, { type: 'sectionToggle', index: 2 });
  assert.equal(hidden.draft.sections[2].visible, false);
  assert.equal(editorReducer(hidden, { type: 'sectionToggle', index: 2 }).draft.sections[2].visible, true);
});

test('descartar vuelve a lo publicado y a su versión', () => {
  const content = loadSite();
  content.sections[0].eyebrow = 'Guardado';
  const state = editorReducer(loaded({ content, baseCommit: B }), { type: 'discard' });
  assert.equal(state.draft, state.published.content);
  assert.equal(state.baseCommit, A);
});

test('restaurar reemplaza el borrador y mantiene la versión de partida', () => {
  const old = loadSite();
  old.sections[0].eyebrow = 'De antes';
  const state = editorReducer(loaded(), { type: 'restore', content: old });
  assert.equal(state.draft.sections[0].eyebrow, 'De antes');
  assert.equal(state.baseCommit, A);
  assert.equal(pendingChanges(state), 1);
});

test('accepted toma lo enviado como publicado y su commit como versión de partida', () => {
  let state = edit(loaded(), ['sections', 0, 'eyebrow'], 'Nuevo');
  const sent = state.draft;
  state = edit(state, ['sections', 0, 'lead'], 'Editado mientras se publicaba');
  state = editorReducer(state, { type: 'accepted', content: sent, commit: C });
  assert.equal(state.published.content, sent);
  assert.equal(state.published.commit, C);
  assert.equal(state.baseCommit, C);
  assert.equal(state.draft.sections[0].lead, 'Editado mientras se publicaba');
  assert.equal(pendingChanges(state), 1);
});

test('reloaded reemplaza lo publicado y el borrador por la versión nueva', () => {
  const fresh = loadSite();
  fresh.sections[0].eyebrow = 'Versión de otra persona';
  const state = editorReducer(edit(loaded(), ['sections', 0, 'eyebrow'], 'Mío'), { type: 'reloaded', content: fresh, commit: C });
  assert.equal(state.draft, fresh);
  assert.equal(state.published.commit, C);
  assert.equal(state.baseCommit, C);
  assert.equal(pendingChanges(state), 0);
});

test('una acción desconocida es un error de programación', () => {
  assert.throws(() => editorReducer(loaded(), { type: 'otra' }), /Acción desconocida: otra/);
});

test('deshacer revierte una edición de texto como un paso y omite movimientos sin efecto', () => {
  const first = loaded();
  const path = ['sections', 0, 'lead'];
  const undoGroup = {};
  const typing = (state, value) => editorReducer(state, { type: 'edit', path, value, undoGroup });
  let state = typing(first, 'Uno');
  state = typing(state, 'Uno dos');
  assert.equal(editorReducer(state, { type: 'sectionMove', from: 2, to: 2 }), state);
  assert.equal(state.undo.length, 1);
  assert.equal(editorReducer(state, { type: 'undo' }).draft, first.draft);
  assert.equal(typing(state, first.draft.sections[0].lead).undo.length, 0);
});

test('publicar conserva los pasos de deshacer hechos después de enviar el borrador', () => {
  const initial = loaded();
  const sent = edit(initial, ['sections', 0, 'eyebrow'], 'Publicado');
  let state = edit(sent, ['sections', 0, 'lead'], 'Cambio posterior');
  state = editorReducer(state, { type: 'accepted', content: sent.draft, commit: C });
  assert.equal(state.undo.length, 1);
  state = editorReducer(state, { type: 'undo' });
  assert.equal(state.draft, sent.draft);
  assert.equal(state.undo.length, 0);
  assert.equal(state.baseCommit, C);
});
