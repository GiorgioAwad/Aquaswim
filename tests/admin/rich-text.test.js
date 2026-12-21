import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toHtml } from '../../admin/src/lib/rich-text.js';

test('toHtml escapa el texto y convierte ** en negrita', () => {
  assert.equal(toHtml('Hola **mundo**'), 'Hola <strong>mundo</strong>');
  assert.equal(toHtml('<b>x</b> & **y'), '&lt;b&gt;x&lt;/b&gt; &amp; **y');
});
