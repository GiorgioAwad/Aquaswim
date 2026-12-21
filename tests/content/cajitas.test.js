import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSite, section } from '../helpers.js';
import { GOOGLE_FONTS } from '../../src/content/google-fonts.js';
import { LIMITS, blockInlineStyle, googleFontsHref, usedFonts } from '../../src/content/block-style.js';
import { defaultPieces } from '../../src/content/pieces.js';
import { normalizeContent, validateContent } from '../../src/content/schema.js';
import { richParagraphs } from '../../src/render/escape.js';
import { renderPage } from '../../src/render/index.js';

const withBlocks = (blocks, extra = {}) => {
  const site = loadSite();
  const team = section(site, 'team');
  delete team.pieces; // sin pieces, normalizeContent migra blocks/blocksAt
  Object.assign(team, { blocks, ...extra });
  return site;
};
const errorsOf = (site) => validateContent(normalizeContent(site)).errors;
const pathOf = (site) => errorsOf(site).map((error) => error.path);
// withBlocks usa el formato antiguo (blocks); normalizeContent lo migra a piezas libres tras las de plantilla.
const T = 'sections.' + loadSite().sections.findIndex((item) => item.type === 'team') + '.pieces.' + defaultPieces('team').length;

test('catálogo de fuentes', () => {
  assert.ok(Object.keys(GOOGLE_FONTS).length > 1000);
  assert.deepEqual(GOOGLE_FONTS.Manrope.slice(0, 2), [200, 300]);
  assert.ok(GOOGLE_FONTS['DM Sans'].includes(400));
});

test('estilo y ubicación válidos sobreviven a la normalización', () => {
  const style = { font: 'Manrope', size: 18, weight: 600, color: '#123247', background: '#FFFFFF', align: 'center',
    lineHeight: 1.5, letterSpacing: 0.07, uppercase: true, padding: 12, radius: 8 };
  const site = withBlocks([{ text: 'Hola **mundo**', style, layout: { width: '1/2', valign: 'center' } },
    { image: '/logo.png', imageAlt: 'x', style: { radius: 12, fit: 'cover' }, layout: { width: '1/3' } }], { blocksAt: 'start' });
  const content = normalizeContent(site);
  assert.deepEqual(errorsOf(site), []);
  const team = section(content, 'team');
  assert.deepEqual(team.pieces[0].style, style);
  assert.deepEqual(team.pieces[1].style, { radius: 12, fit: 'cover' });
  assert.equal(team.pieces[2].ref, 'photo');
  assert.ok(!('blocks' in team) && !('blocksAt' in team));
});

test('cada límite y clave desconocida da un error con ruta', () => {
  const bad = (style, key, kind = 'text') => {
    const block = kind === 'text' ? { text: 'a', style } : { image: '/logo.png', imageAlt: 'x', style };
    assert.deepEqual(pathOf(withBlocks([block])), [`${T}.style.${key}`], JSON.stringify(style));
  };
  bad({ size: 9 }, 'size'); bad({ size: 121 }, 'size'); bad({ size: 12.5 }, 'size');
  bad({ weight: 450 }, 'weight'); bad({ font: 'Manrope', weight: 900 }, 'weight');
  bad({ font: 'Inventada' }, 'font');
  bad({ color: 'red' }, 'color'); bad({ background: '#fff' }, 'background');
  bad({ align: 'top' }, 'align');
  bad({ lineHeight: 0.7 }, 'lineHeight'); bad({ lineHeight: 3.1 }, 'lineHeight'); bad({ lineHeight: 1.55 }, 'lineHeight');
  bad({ letterSpacing: -0.2 }, 'letterSpacing'); bad({ letterSpacing: 0.6 }, 'letterSpacing'); bad({ letterSpacing: 0.123 }, 'letterSpacing');
  bad({ uppercase: 'si' }, 'uppercase');
  bad({ padding: 81 }, 'padding'); bad({ padding: -1 }, 'padding');
  bad({ radius: 61 }, 'radius');
  bad({ rarita: 1 }, 'rarita');
  bad({ fit: 'cover' }, 'fit', 'text');
  bad({ fit: 'fill' }, 'fit', 'image'); bad({ size: 12 }, 'size', 'image');
  assert.equal(LIMITS.size.max, 120);
  assert.deepEqual(pathOf(withBlocks([{ text: 'a', layout: { width: '3/4' } }])), [`${T}.layout.width`]);
  assert.deepEqual(pathOf(withBlocks([{ text: 'a', layout: { valign: 'abajo' } }])), [`${T}.layout.valign`]);
  assert.deepEqual(pathOf(withBlocks([{ text: 'a', layout: { x: 1 } }])), [`${T}.layout.x`]);
});

test('richParagraphs escapa primero y respeta ** sin cierre', () => {
  assert.equal(richParagraphs('Hola **<b>mundo</b>** y más'), '<p>Hola <strong>&lt;b&gt;mundo&lt;/b&gt;</strong> y más</p>');
  assert.equal(richParagraphs('a **sin cierre'), '<p>a **sin cierre</p>');
  assert.equal(richParagraphs('uno\n\ndos\ntres'), '<p>uno</p>\n<p>dos<br />tres</p>');
  assert.equal(richParagraphs('"x" **a**'), '<p>&quot;x&quot; <strong>a</strong></p>');
});

test('usedFonts y googleFontsHref', () => {
  const site = withBlocks([
    { text: 'a **b**', style: { font: 'Lobster' } },
    { text: 'c', style: { font: 'Roboto', weight: 300 } },
    { text: 'd', style: { font: 'Manrope' } },
    { text: 'e' }
  ]);
  const fonts = usedFonts(site);
  assert.deepEqual([...fonts.get('Lobster')], [400]);
  assert.deepEqual([...fonts.get('Roboto')], [300]);
  assert.equal(googleFontsHref(site), 'https://fonts.googleapis.com/css2?family=Lobster:wght@400&family=Roboto:wght@300&display=swap');
  section(site, 'team').visible = false;
  assert.equal(googleFontsHref(site), '');
  assert.equal(googleFontsHref(loadSite()), '');
  const bold = withBlocks([{ text: 'a **b**', style: { font: 'Roboto' } }]);
  assert.deepEqual([...usedFonts(bold).get('Roboto')], [400, 700]);
});

test('renderiza la cuadrícula, el estilo, blocksAt y el <link> de fuentes', () => {
  const site = withBlocks([
    { text: 'Hola **mundo** <x>', style: { font: 'Lobster', size: 20, color: '#112233' }, layout: { width: '1/2', valign: 'end' } },
    { image: '/logo.png', imageAlt: 'Logo', style: { radius: 10, fit: 'cover' }, layout: { width: '1/3' } }
  ]);
  const { head, body } = renderPage(normalizeContent(site));
  assert.match(body, /class="piece piece-text w-1-2 v-end has-font has-size has-color"/);
  assert.match(body, /style="font-family:&#39;Lobster&#39;,sans-serif;font-size:20px;color:#112233"/);
  assert.ok(body.includes('<strong>mundo</strong> &lt;x&gt;'));
  assert.match(body, /class="piece piece-image w-1-3"[^>]*style="--block-radius:10px;--block-fit:cover"/);
  assert.match(head, /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?family=Lobster:wght@400&amp;display=swap" \/>/);
  const after = renderPage(normalizeContent(site)).body;
  assert.ok(after.indexOf('Hola') > after.indexOf('id="equipo"'));
  site.sections.find((item) => item.type === 'team').blocksAt = 'start';
  const before = renderPage(normalizeContent(site)).body;
  // El equipo dibuja sus piezas: las cajitas de inicio van dentro de la sección, antes de la primera pieza de plantilla.
  assert.ok(before.indexOf('Hola') > before.indexOf('id="equipo"'));
  assert.ok(before.indexOf('Hola') < before.indexOf('id="coach-title"'));
});

test('un bloque sin estilo se ve como antes y el CSS en línea es sólo de valores validados', () => {
  const { body } = renderPage(normalizeContent(withBlocks([{ text: 'Hola' }, { image: '/logo.png', imageAlt: 'L' }])));
  assert.ok(body.includes('<div class="piece piece-text"><p>Hola</p></div>'));
  assert.ok(body.includes('<div class="piece piece-image"><img src="/logo.png" alt="L" loading="lazy" /></div>'));
  assert.equal(blockInlineStyle({ style: { color: 'red;}x{', font: "x';a:b" } }, 'text'), '');
});
