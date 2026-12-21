import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { BASE, ROOT, openPanel, waitForText } from './panel-helper.js';
import { loadSite, sectionIndex } from '../helpers.js';

const button = (parent, name) => parent.getByRole('button', { name, exact: true });
const site = loadSite();
async function editor(t, viewport) {
  const { context, page } = await openPanel({ viewport });
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(60000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  t.after(async () => { await context.close(); assert.deepEqual(errors, []); });
  return page;
}
async function transfer(page, source, type, action, place = 'end') {
  await source.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Sección de destino').selectOption(String(typeof type === 'number' ? type : sectionIndex(site, type)));
  await dialog.getByLabel('Dónde colocarla').selectOption(place);
  await button(dialog, action).click();
  await dialog.waitFor({ state: 'detached' });
}
const addPiece = async (page, name) => {
  await button(page, 'Agregar pieza').click();
  await button(page, name).click();
};

test('inserta, ordena, copia y mueve piezas libres entre secciones y publica las imágenes una sola vez', async (t) => {
  const page = await editor(t);
  const preview = page.frameLocator('.preview-frame');
  const free = page.locator('.piece-card[data-piece="libre"]');
  const heroText = preview.locator('.piece-text[data-section="hero"]');
  const team = preview.locator('[data-section="team"]');
  await addPiece(page, 'Agregar texto');
  await page.getByLabel('Texto del bloque').fill('Inicio de la temporada');
  await waitForText(heroText, 'Inicio de la temporada');
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  await addPiece(page, 'Agregar imagen');
  await free.last().locator('input[type="file"]').setInputFiles(join(ROOT, 'public/media/pool.webp'));
  await free.last().getByLabel('Descripción de la imagen').fill('Piscina olímpica');
  await preview.locator('.piece-image[data-section="hero"] img[src^="blob:"]').waitFor();
  await button(page, 'Subir Imagen 1').click();
  await page.waitForFunction(() => {
    const kinds = [...document.querySelector('.preview-frame').contentDocument.querySelectorAll('#inicio .piece')].map((node) => node.className.match(/piece-(\S+)/)[1]);
    return kinds.indexOf('image') >= 0 && kinds.indexOf('image') < kinds.indexOf('text');
  });
  await button(page, 'Bajar Imagen 1').click();
  await page.waitForFunction(() => {
    const kinds = [...document.querySelector('.preview-frame').contentDocument.querySelectorAll('#inicio .piece')].map((node) => node.className.match(/piece-(\S+)/)[1]);
    return kinds.indexOf('text') >= 0 && kinds.indexOf('text') < kinds.indexOf('image');
  });
  await transfer(page, button(page, 'Mover a otra sección · Imagen 1'), 'team', 'Mover');
  await waitForText(page.locator('.form-title'), 'Equipo');
  assert.equal(await page.locator('.piece-card[data-piece="libre"]').getByRole('textbox', { name: 'Descripción de la imagen' }).inputValue(), 'Piscina olímpica');
  await team.locator('.piece-image img[alt="Piscina olímpica"]').waitFor();
  assert.equal(await preview.locator('.piece-image[data-section="hero"]').count(), 0);
  await button(page, 'Portada').click();
  await transfer(page, button(page, 'Mover a otra sección · Texto 1'), 'team', 'Copiar', '0');
  await waitForText(team.locator('.piece-text').first(), 'Inicio de la temporada');
  await page.locator('.piece-card[data-piece="libre"]').first().getByLabel('Texto del bloque').fill('Solo en equipo');
  await waitForText(team, 'Solo en equipo');
  await waitForText(heroText, 'Inicio de la temporada');
  await button(page, 'Portada').click();
  await heroText.locator('p').click();
  await page.locator('[id$=".pieces.4.text"]:focus').waitFor();
  await button(page, 'Eliminar Texto 1').click();
  await button(page.getByRole('dialog'), 'Eliminar').click();
  await heroText.first().waitFor({ state: 'detached' });
  await page.reload();
  await button(page, 'Equipo').click();
  await waitForText(team, 'Solo en equipo');
  // La foto libre usa carga diferida y mide 0×0 hasta cargar, y un repintado puede cambiar
  // el elemento: se busca la imagen vigente hasta que el archivo guardado vuelva a cargar.
  await page.waitForFunction(() => {
    const img = document.querySelector('.preview-frame').contentDocument.querySelector('[data-section="team"] img[src^="blob:"]');
    if (!img) return false;
    img.scrollIntoView({ block: 'center' });
    return img.complete && img.naturalWidth > 0;
  }, null, { timeout: 15000, polling: 250 });
  await preview.locator('#videos .reel-trigger').first().click();
  await waitForText(page.locator('.form-title'), 'Videos');
  await button(page, 'Publicar').click();
  await button(page.getByRole('dialog'), 'Listo').click();
  const { content } = await (await page.request.get(BASE + '/api/content')).json();
  const items = content.sections.find((item) => item.type === 'team').pieces.filter((piece) => !piece.ref);
  assert.equal(items[0].text, 'Solo en equipo');
  assert.equal(items[1].imageAlt, 'Piscina olímpica');
  assert.equal((await page.request.get(BASE + items[1].image)).status(), 200);
});

test('en celular mueve piezas de plantilla a texto e imagen libres y las vuelve a agregar', async (t) => {
  const page = await editor(t, { width: 360, height: 780 });
  await button(page, 'Portada').click();
  const lead = await page.getByRole('textbox', { name: 'Texto de entrada', exact: true }).inputValue();
  await transfer(page, button(page, 'Mover a otra sección · Texto de entrada'), 'programs', 'Mover');
  assert.equal(await page.getByLabel('Texto del bloque').textContent(), lead);
  assert.equal(await page.getByLabel('Tipo de texto').inputValue(), 'paragraph');
  assert.equal(await button(page, 'Publicar').isEnabled(), true);
  await button(page, 'Volver a las secciones').click();
  await button(page, 'Portada').click();
  assert.equal(await page.locator('.piece-card[data-piece="lead"]').count(), 0);
  await addPiece(page, 'Agregar «Texto de entrada»');
  assert.equal(await page.getByRole('textbox', { name: 'Texto de entrada', exact: true }).inputValue(), lead);
  await button(page, 'Volver a las secciones').click();
  await button(page, 'Sede').click();
  const alt = await page.getByLabel('Descripción de la foto', { exact: false }).inputValue();
  await transfer(page, button(page, 'Mover a otra sección · Foto'), 'team', 'Mover');
  await waitForText(page.locator('.form-title'), 'Equipo');
  assert.equal(await page.locator('.piece-card[data-piece="libre"]').last().getByRole('textbox', { name: 'Descripción de la imagen' }).last().inputValue(), alt);
  await button(page, 'Volver a las secciones').click();
  await button(page, 'Agregar sección').click();
  await page.getByLabel('Nombre de la sección').fill('Horarios');
  await button(page, 'Crear sección').click();
  await page.getByLabel('Texto de la sección').fill('Clases el lunes');
  await button(page, 'Volver a las secciones').click();
  await button(page, 'Portada').click();
  await transfer(page, button(page, 'Mover a otra sección · Antetítulo'), site.sections.length, 'Mover');
  await waitForText(page.locator('.form-title'), 'Horarios');
  assert.ok((await page.getByLabel('Texto del bloque').textContent()).length > 0);
});
