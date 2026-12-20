import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDraftStore, DRAFT_KEY } from '../../admin/src/lib/draft.js';
import { loadSite } from '../helpers.js';

const memoryStorage = () => {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    map
  };
};

test('guarda, recupera y borra el borrador', () => {
  const storage = memoryStorage();
  const drafts = createDraftStore(storage);
  assert.equal(drafts.load(), null);
  drafts.save({ content: loadSite(), baseCommit: 'a'.repeat(40) });
  assert.ok(storage.map.has(DRAFT_KEY));
  const stored = drafts.load();
  assert.deepEqual(stored.content, loadSite());
  assert.equal(stored.baseCommit, 'a'.repeat(40));
  assert.match(stored.savedAt, /^\d{4}-\d{2}-\d{2}T/);
  drafts.clear();
  assert.equal(drafts.load(), null);
});

test('un borrador dañado o incompleto se ignora', () => {
  const storage = memoryStorage();
  const drafts = createDraftStore(storage);
  storage.setItem(DRAFT_KEY, '{no es json');
  assert.equal(drafts.load(), null);
  storage.setItem(DRAFT_KEY, JSON.stringify({ content: loadSite() }));
  assert.equal(drafts.load(), null);
  storage.setItem(DRAFT_KEY, JSON.stringify({ baseCommit: 'a' }));
  assert.equal(drafts.load(), null);
});

test('un borrador sin lista de secciones se ignora', () => {
  const storage = memoryStorage();
  const drafts = createDraftStore(storage);
  storage.setItem(DRAFT_KEY, JSON.stringify({ content: { sections: 'x' }, baseCommit: 'a' }));
  assert.equal(drafts.load(), null);
  storage.setItem(DRAFT_KEY, JSON.stringify({ content: { title: 'viejo' }, baseCommit: 'a' }));
  assert.equal(drafts.load(), null);
});

test('la clave es la del panel de Aquaswim', () => {
  assert.equal(DRAFT_KEY, 'aquaswim-panel-borrador');
});
