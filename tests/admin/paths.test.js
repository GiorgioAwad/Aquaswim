import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathKey, parsePath, getIn, setIn, updateIn, moveItem, removeAt } from '../../admin/src/lib/paths.js';

test('pathKey y parsePath convierten entre arreglo y texto con puntos', () => {
  assert.equal(pathKey(['sections', 2, 'items', 0, 'name']), 'sections.2.items.0.name');
  assert.deepEqual(parsePath('sections.2.items.0.name'), ['sections', 2, 'items', 0, 'name']);
  assert.deepEqual(parsePath(''), []);
});

test('getIn lee una ruta y devuelve undefined si no existe', () => {
  const value = { a: [{ b: 1 }] };
  assert.equal(getIn(value, ['a', 0, 'b']), 1);
  assert.equal(getIn(value, ['a', 3, 'b']), undefined);
});

test('setIn devuelve una copia, no toca el original y comparte lo que no cambió', () => {
  const original = { a: [{ b: 1 }, { b: 2 }], c: { d: 3 } };
  const next = setIn(original, ['a', 1, 'b'], 5);
  assert.deepEqual(next, { a: [{ b: 1 }, { b: 5 }], c: { d: 3 } });
  assert.equal(original.a[1].b, 2);
  assert.ok(Array.isArray(next.a));
  assert.equal(next.c, original.c);
  assert.equal(next.a[0], original.a[0]);
});

test('updateIn aplica una función al valor de la ruta', () => {
  assert.deepEqual(updateIn({ n: [1, 2] }, ['n'], (list) => [...list, 3]), { n: [1, 2, 3] });
});

test('moveItem mueve sin modificar e ignora movimientos fuera de rango', () => {
  const list = ['a', 'b', 'c'];
  assert.deepEqual(moveItem(list, 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(moveItem(list, 2, 1), ['a', 'c', 'b']);
  assert.equal(moveItem(list, 0, 3), list);
  assert.equal(moveItem(list, 1, 1), list);
  assert.deepEqual(list, ['a', 'b', 'c']);
});

test('removeAt quita un elemento por posición', () => {
  assert.deepEqual(removeAt(['a', 'b', 'c'], 1), ['a', 'c']);
});
