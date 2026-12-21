import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite, section } from '../helpers.js';
import { renderPieces } from '../../src/render/pieces.js';
import { renderPage } from '../../src/render/index.js';
import { normalizeContent } from '../../src/content/schema.js';

const RENDERERS = { eyebrow: () => '<p>E</p>', title: () => '<h1>T</h1>', lead: () => '<p>L</p>', buttons: () => '<a>B</a>' };
const hero = (pieces) => ({ type: 'hero', pieces });

test('renderPieces respeta el orden, envuelve cada pieza y no añade nada sin ajustes', () => {
  const html = renderPieces(hero([{ ref: 'lead' }, { ref: 'title' }, { text: 'Hola **x**' }, { ref: 'buttons' }]), RENDERERS, {});
  assert.equal(html, [
    '<div class="piece piece-lead"><p>L</p></div>',
    '<div class="piece piece-title"><h1>T</h1></div>',
    '<div class="piece piece-text"><p>Hola <strong>x</strong></p></div>',
    '<div class="piece piece-buttons"><a>B</a></div>'
  ].join('\n'));
});

test('una pieza quitada no se dibuja; una sin renderer o sin contenido se omite', () => {
  assert.equal(renderPieces(hero([{ ref: 'title' }]), RENDERERS, {}), '<div class="piece piece-title"><h1>T</h1></div>');
  assert.equal(renderPieces(hero([{ ref: 'lead' }, { ref: 'nada' }]), { lead: () => '' }, {}), '');
});

test('layout, estilo y rol de texto libre', () => {
  const html = renderPieces(hero([
    { ref: 'title', layout: { width: '1/2', valign: 'end' }, style: { size: 20, color: '#112233', align: 'center' } },
    { text: 'Un <título>', role: 'heading' },
    { text: 'Sub', role: 'subheading' },
    { image: '/logo.png', imageAlt: 'L', style: { radius: 5 } }
  ]), RENDERERS, {});
  assert.match(html, /class="piece piece-title w-1-2 v-end has-size has-color has-align" style="font-size:20px;color:#112233;text-align:center"/);
  assert.match(html, /<h2>Un &lt;título&gt;<\/h2>/);
  assert.match(html, /<h3>Sub<\/h3>/);
  assert.match(html, /class="piece piece-image" style="--block-radius:5px"><img src="\/logo.png"/);
});

test('la portada reordena, quita y estiliza piezas en la página', () => {
  const site = loadSite();
  const pieces = section(site, 'hero').pieces;
  const by = (ref) => pieces.find((piece) => piece.ref === ref);
  section(site, 'hero').pieces = [by('title'), by('eyebrow'), { text: 'Libre' }];
  const { body } = renderPage(normalizeContent(site));
  const h1 = body.indexOf('id="hero-title"');
  assert.ok(h1 > 0 && h1 < body.indexOf('class="eyebrow"') && body.indexOf('class="eyebrow"') < body.indexOf('Libre'));
  assert.ok(!body.includes('hero-actions') && !body.includes('hero-lead'));
  section(site, 'hero').pieces = [by('eyebrow')];
  assert.ok(!renderPage(normalizeContent(site)).body.includes('aria-labelledby="hero-title"'));
});
