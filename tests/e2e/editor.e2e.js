/* Clics reales en Chrome, con un servidor y datos de prueba exclusivos del archivo. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { BASE, ROOT, openPanel, waitForText } from './panel-helper.js';
import { loadSite } from '../helpers.js';
import { sectionLabel, SETTINGS_FIELDS } from '../../src/content/schema.js';
import { DRAFT_KEY } from '../../admin/src/lib/draft.js';
import { DEV_USERS } from '../fakes/backend.js';

const site = loadSite();
const sections = site.sections.map(sectionLabel);
const groups = SETTINGS_FIELDS.map(({ label }) => label);
const button = (parent, name) => parent.getByRole('button', { name, exact: true });
const mobile = { width: 390, height: 844 };
const photo = join(ROOT, 'public/media/pool.webp');
const draft = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key))?.content, DRAFT_KEY);

async function panel(t, viewport) {
  const { context, page } = await openPanel({ viewport });
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(60000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  return page;
}

async function selected(page, title) {
  await waitForText(page.locator('.form-title'), title);
  assert.equal(await page.locator('.section-name[aria-current]').getAttribute('aria-label'), title);
}

async function openSection(page, title) {
  await button(page.locator('.pane-sections'), title).click();
  await selected(page, title);
}

async function createSection(page, title) {
  await button(page, 'Agregar sección').click();
  await page.getByLabel('Nombre de la sección').fill(title);
  await button(page, 'Crear sección').click();
  await selected(page, title);
  await page.locator('[id$=".body"]:focus').waitFor();
}

test('escritorio y celular abren y editan cada sección y cada ajuste, incluso después de recargar', async (t) => {
  for (const viewport of [undefined, mobile]) {
    const page = await panel(t, viewport);
    const expected = new Map();
    for (const title of [...sections, ...groups]) {
      await openSection(page, title);
      if (title === 'Cifras') await page.locator('.list-item-title').first().click();
      const field = page.locator('.pane-form input[type="text"]:visible,.pane-form textarea:visible').first();
      const id = await field.getAttribute('id');
      const value = id.endsWith('.whatsappPhone') ? '573000001234' :
        title === 'Redes sociales' ? 'https://example.org/test' : 'QA';
      await field.click();
      await field.fill(value);
      expected.set(id, value);
      if (viewport) await button(page, 'Volver a las secciones').click();
    }
    await page.reload();
    await page.locator('.topbar-status.has-changes').waitFor();
    const content = await draft(page);
    for (const [id, value] of expected) {
      const actual = id.slice(6).split('.').reduce((object, key) => object[key], content);
      assert.equal(actual, value, id);
    }
    assert.equal(expected.size, sections.length + groups.length);
    assert.equal(await page.locator('.topbar-errors').count(), 0);
  }
});

test('la vista previa selecciona la sección y abre la tarjeta o campo que recibió el clic', async (t) => {
  const page = await panel(t);
  const preview = page.frameLocator('.preview-frame');
  const cases = [
    ['.main-nav a[href="#programas"]', 'Programas'],
    ['.stat:nth-child(3) strong', 'Cifras', 'items.2.value'],
    ['.program-card:nth-child(2) h3', 'Programas', 'items.1.name'],
    ['.identity-card:nth-child(2) h3', 'Quiénes somos', 'identity.1.title'],
    ['.value-entry:nth-child(2)', 'Quiénes somos', 'values.1.name'],
    ['.objectives summary', 'Quiénes somos', 'objectivesTitle'],
    ['.objectives li:first-child', 'Quiénes somos', 'objectives.0.text'],
    ['.recognition p:last-child', 'Quiénes somos', 'recognitions.2.title'],
    ['.method-principle:nth-child(2)', 'Metodología', 'principles.1.title'],
    ['.coach-commitments li:first-child', 'Equipo', 'commitments.0.text'],
    ['.reel-card:nth-child(2) .reel-trigger', 'Videos', 'items.1.code'],
    ['.resource-links a:first-child', 'Información oficial', 'items.0.label'],
    ['.location-map', 'Sede', 'mapQuery'],
    ['.signup-form .field', 'Inscripciones', 'selectLabel'],
    ['.signup-form button', 'Inscripciones', 'submitLabel'],
    ['.floating-whatsapp', 'Contacto'],
    ['.footer-social .social-links a:first-child', 'Redes sociales'],
    ['.site-footer .legal', 'Pie de página'],
    ['.footer-navigation a[href="#sede"]', 'Sede'],
    ['.nav-cta', 'Encabezado'],
    ['.site-header .brand', 'Portada'],
    ['#hero-title .line:last-child', 'Portada', 'titleLine2']
  ];
  for (const [selector, title, field] of cases) {
    await preview.locator(selector).click();
    await selected(page, title);
    if (field) await page.locator(`[id$=".${field}"]:focus`).waitFor();
  }
  await button(page, 'Celular').click();
  await preview.locator('.reel-card:nth-child(2) .reel-trigger').click();
  await page.locator('[id$=".items.1.code"]:focus').waitFor();
  await button(page, 'Escritorio').click();
  await button(page, 'Ampliar vista previa').click();
  await button(page, 'Reducir vista previa').click();
  await button(page, 'Ampliar vista previa').click();
  await preview.locator('#coach-title').click();
  await button(preview, 'Editar').click();
  await selected(page, 'Equipo');
  await button(page, 'Ampliar vista previa').waitFor();
  assert.equal(await page.evaluate(() => Boolean(document.fullscreenElement)), false);
  assert.equal(page.url(), BASE + '/admin/');
});

test('se puede editar todo el formulario con un borrador incompleto y varias secciones nuevas', async (t) => {
  const page = await panel(t);
  const preview = page.frameLocator('.preview-frame');
  await button(page, 'Agregar sección').click();
  await button(page, 'Cancelar').click();
  await createSection(page, 'Eventos');
  await preview.getByRole('heading', { name: 'Eventos' }).waitFor();
  await preview.locator('#hero-title .line:first-child').click();
  await selected(page, 'Portada');
  await page.getByLabel('Antetítulo', { exact: true }).fill('');
  await createSection(page, 'Noticias');
  await page.getByLabel('Texto de la sección').fill('Noticias del club');
  await button(page, 'Ir al primero').click();
  await page.locator('[id="campo-sections.0.eyebrow"]:focus').fill('Club de natación');
  await preview.getByRole('heading', { name: 'Eventos' }).click();
  await selected(page, 'Eventos');
  await page.getByLabel('Texto de la sección').fill('Próximos eventos');
  await page.getByLabel('Mostrar en el menú principal').check();
  await page.getByLabel('Mostrar en el pie de página').check();
  await page.locator('.image-picker input').setInputFiles(photo);
  await page.getByLabel('Descripción de la foto').fill('Piscina del club');
  await button(page, 'Quitar foto').click();
  await page.locator('.image-picker input').setInputFiles(photo);
  await page.getByLabel('Descripción de la foto').fill('Piscina de entrenamiento');
  await preview.locator('.custom-section img[src^="blob:"]').waitFor();
  await button(page, 'Ordenar').click();
  await button(page, 'Bajar Eventos').click();
  await waitForText(preview.locator('.custom-section').last(), 'Próximos eventos');
  await button(page, 'Listo').click();
  await page.reload();
  await openSection(page, 'Noticias');
  await preview.locator('.main-nav a').filter({ hasText: 'Eventos' }).click();
  await selected(page, 'Eventos');
  assert.equal(await page.getByLabel('Texto de la sección').inputValue(), 'Próximos eventos');
  await page.getByLabel('Título', { exact: true }).fill('Encuentros');
  await button(page, 'Ocultar Encuentros').click();
  await preview.locator('.custom-section img').waitFor({ state: 'detached' });
  await button(page, 'Mostrar Encuentros').click();
  await preview.locator('.custom-section img').waitFor();
  await openSection(page, 'Noticias');
  await button(page, 'Eliminar sección').click();
  await button(page, 'Cancelar').click();
  await button(page, 'Eliminar sección').click();
  await button(page.getByRole('dialog'), 'Eliminar sección').click();
  await selected(page, 'Portada');
  await openSection(page, 'Encuentros');
  await button(page, 'Descartar cambios').click();
  await button(page.getByRole('dialog'), 'Descartar cambios').click();
  await selected(page, 'Portada');
  await preview.locator('.custom-section').waitFor({ state: 'detached' });
});

test('ocultar, mostrar y ordenar cada sección desde la lista y el formulario', async (t) => {
  const page = await panel(t);
  const preview = page.frameLocator('.preview-frame');
  const list = page.locator('.pane-sections ol');
  for (const item of site.sections.slice(1)) {
    const label = sectionLabel(item);
    const block = preview.locator('section[data-section="' + item.type + '"]');
    await openSection(page, label);
    await button(list, 'Ocultar ' + label).click();
    await block.waitFor({ state: 'detached' });
    await button(page, 'Oculta').click();
    await block.waitFor({ state: 'attached' });
    await button(page, 'Visible').click();
    await button(list, 'Mostrar ' + label).click();
    await block.waitFor({ state: 'attached' });
  }
  await button(page, 'Ordenar').click();
  for (const label of sections.slice(2)) {
    const expected = sections.indexOf(label) - 1;
    await button(list, 'Subir ' + label).click();
    assert.equal(await list.locator('.section-name').nth(expected).getAttribute('aria-label'), label);
    await button(list, 'Bajar ' + label).click();
  }
  const order = list.locator('.section-row');
  await order.nth(2).dragTo(order.nth(4));
  assert.equal(await order.nth(4).locator('.section-name').getAttribute('aria-label'), 'Programas');
  await button(page, 'Listo').click();
  await preview.locator('[data-section="programs"][data-section-index="4"]').waitFor();
  await preview.locator('.program-card').first().click();
  await selected(page, 'Programas');
  await page.locator('[id="campo-sections.4.items.0.name"]:focus').fill('Prueba de orden');
  await waitForText(preview.locator('.program-card').first(), 'Prueba de orden');
});

test('un aviso nuevo no reinicia la lista ni el formulario', async (t) => {
  const page = await panel(t);
  const list = page.locator('.pane-sections ol');
  const feedback = page.locator('.feedback');
  // Sin aviso en pantalla: el primer movimiento hace aparecer uno.
  await button(page, 'Ordenar').click();
  await button(list, 'Bajar Programas').click();
  await feedback.waitFor();
  await button(page, 'Listo').waitFor({ timeout: 2000 });
  await button(list, 'Subir Programas').click();
  await button(page, 'Listo').click();
  // Una foto que se procesa mientras el aviso desaparece y aparece otro sigue llegando al borrador.
  await openSection(page, 'Programas');
  await feedback.waitFor({ state: 'detached', timeout: 6000 });
  await button(page, 'Agregar a Programas').click();
  await feedback.waitFor();
  const item = page.locator('.list-item').last();
  await item.getByLabel('Foto', { exact: true }).setInputFiles(photo);
  await item.locator('.image-thumb[src^="blob:"]').waitFor();
  await feedback.waitFor({ state: 'detached', timeout: 6000 });
  await button(list, 'Ocultar Programas').click();
  await feedback.waitFor();
  await item.locator('.image-thumb[src^="blob:"]').waitFor({ timeout: 2000 });
});

test('todos los campos del esquema admiten cambios y se conservan en el borrador', async (t) => {
  const page = await panel(t);
  const expected = new Map();
  await page.route('**/api/reel-cover', (route) => route.fulfill({ path: photo, contentType: 'image/webp' }));
  for (const title of sections.concat(groups)) {
    await openSection(page, title);
    const form = page.locator('.pane-form');
    for (const expand of await form.locator('.list-item-title').all()) await expand.click();
    const controls = await form.locator('input, textarea, select').evaluateAll((nodes) =>
      nodes.filter((node) => node.id && !node.closest('.block-style')).map(({ id, type, value, checked }) => ({ id, type, value, checked })));
    for (const { id, type, value, checked } of controls) {
      const field = form.locator('[id="' + id + '"]');
      const path = id.slice(6);
      if (type === 'file') {
        const chooser = page.waitForEvent('filechooser');
        await form.locator('label[for="' + id + '"]').click();
        await (await chooser).setFiles(photo);
        await field.locator('..').locator('img[src^="blob:"]').waitFor();
        expected.set(path, 'image');
      } else if (type === 'checkbox') {
        await field.click();
        expected.set(path, !checked);
      } else if (type === 'select-one') {
        const other = (await field.locator('option').evaluateAll((nodes) => nodes.map((node) => node.value))).find((key) => key !== value);
        await field.selectOption(other);
        expected.set(path, other);
      } else {
        const code = 'TestReel' + expected.size;
        const replacement = path.endsWith('.code') ? 'https://instagram.com/reel/' + code + '/'
          : path.endsWith('.whatsappPhone') ? '573021111111'
          : await field.getAttribute('inputmode') === 'url' ? 'https://example.org/' + expected.size
          : path.endsWith('.prefix') ? 'x' : 'QA' + expected.size;
        await field.click();
        await field.fill(replacement);
        expected.set(path, path.endsWith('.code') ? code : replacement);
      }
    }
  }
  await page.locator('.topbar-errors').waitFor({ state: 'detached' });
  await page.reload();
  await page.locator('.topbar-status.has-changes').waitFor();
  const content = await draft(page);
  for (const [path, value] of expected) {
    const actual = path.split('.').reduce((object, key) => object[key], content);
    if (value === 'image') assert.match(actual, /^\/uploads\//, path);
    else assert.equal(actual, value, path);
  }
  t.diagnostic(expected.size + ' campos comprobados');
});

test('controles de todas las listas, nuevos elementos, corrección de errores y confirmaciones', async (t) => {
  const page = await panel(t);
  for (const title of sections) {
    await openSection(page, title);
    for (const list of await page.locator('.pane-form .list').all()) {
      const rows = list.locator('.list-item');
      const count = await rows.count();
      const first = rows.first().locator('.list-item-title');
      const initial = await first.innerText();
      if (count > 1) {
        await rows.first().locator('[aria-label^="Bajar "]').click();
        assert.equal(await rows.nth(1).locator('.list-item-title').innerText(), initial);
        await rows.nth(1).locator('[aria-label^="Subir "]').click();
        assert.equal(await first.innerText(), initial);
      }
      if (await list.locator('.add-item').isVisible()) {
        await list.locator('.add-item').click();
        assert.equal(await rows.count(), count + 1);
        await rows.last().locator('.list-item-title').click();
        await rows.last().locator('.list-item-body').waitFor({ state: 'detached' });
        await button(page, 'Ir al primero').click();
        await rows.last().locator('[aria-invalid="true"]:focus').waitFor();
        await rows.last().locator('.remove').click();
        await button(page, 'Cancelar').click();
        await rows.last().locator('.remove').click();
        await button(page.getByRole('dialog'), 'Eliminar').click();
        assert.equal(await rows.count(), count);
      }
    }
  }
  await waitForText(page.locator('.topbar-status'), 'Todo publicado');
});

test('en el celular se vuelve al formulario desde una tarjeta o una sección nueva', async (t) => {
  const page = await panel(t, mobile);
  const preview = page.frameLocator('.preview-frame');
  const previewTab = page.getByRole('tab', { name: 'Vista previa' });
  await createSection(page, 'Agenda');
  await previewTab.click();
  await preview.locator('.custom-section h2').click();
  await button(preview, 'Editar').click();
  await selected(page, 'Agenda');
  await page.getByLabel('Texto de la sección').fill('Torneo juvenil');
  await previewTab.click();
  await waitForText(preview.locator('.custom-section'), 'Torneo juvenil');
  await button(preview, 'Abrir menú').click();
  await button(preview, 'Cerrar menú').click();
  await button(preview, 'Abrir menú').click();
  await preview.locator('.main-nav a[href="#programas"]').click();
  await button(preview, 'Editar').click();
  await selected(page, 'Programas');
  await previewTab.click();
  await preview.locator('.program-card').nth(2).click();
  await button(preview, 'Editar').click();
  await selected(page, 'Programas');
  await page.locator('[id$=".items.2.name"]:focus').fill('Nado en equipo');
  await previewTab.click();
  await waitForText(preview.locator('.program-card').nth(2), 'Nado en equipo');
  await preview.locator('.custom-section p').click();
  await button(preview, 'Editar').click();
  await selected(page, 'Agenda');
  await page.locator('[id$=".body"]:focus').fill('Torneo de mayores');
  await button(page, 'Volver a las secciones').click();
  await openSection(page, 'Agenda');
  assert.equal(await page.getByLabel('Texto de la sección').inputValue(), 'Torneo de mayores');
});

test('usuarios, cambio de contraseña y cierre de sesión solo con cuentas locales', async (t) => {
  const page = await panel(t);
  const menu = page.locator('.menu > button');
  await menu.click();
  await page.keyboard.press('Escape');
  await menu.click();
  await page.getByRole('menuitem', { name: 'Usuarios' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Usuario', { exact: true }).fill('localqa');
  await dialog.getByLabel('Nombre', { exact: true }).fill('Cuenta QA');
  await dialog.getByLabel('Rol').selectOption('admin');
  await button(dialog, 'Crear usuario').click();
  const row = page.locator('.user-item').filter({ hasText: 'Cuenta QA' });
  await row.waitFor();
  const password = await page.locator('.temp-password').innerText();
  await button(row, 'Nueva contraseña').click();
  await button(row, 'Sí, crear contraseña').click();
  await page.waitForFunction((previous) => document.querySelector('.temp-password')?.innerText !== previous, password);
  await button(row, 'Eliminar').click();
  await button(row, 'Sí, eliminar').click();
  await row.waitFor({ state: 'detached' });
  await page.locator('.temp-password').waitFor({ state: 'detached' });
  await button(dialog, 'Cerrar').click();
  await menu.click();
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
  await page.getByLabel('Usuario').fill(DEV_USERS.editor.username);
  await page.getByLabel('Contraseña', { exact: true }).fill(DEV_USERS.editor.password);
  await button(page, 'Entrar').click();
  await menu.click();
  await page.getByRole('menuitem', { name: 'Cambiar contraseña' }).click();
  await dialog.getByLabel('Contraseña actual').fill(DEV_USERS.editor.password);
  await dialog.getByLabel('Contraseña nueva', { exact: true }).fill('clave-editor-qa-123');
  await dialog.getByLabel('Repite la contraseña nueva').fill('clave-editor-qa-123');
  await button(dialog, 'Guardar contraseña').click();
  await waitForText(page.locator('.notice'), 'Tu contraseña se cambió');
  await button(page.locator('.notice'), 'Cerrar').click();
});

test('publica secciones nuevas con foto, edita después de recargar y restaura desde el historial local', async (t) => {
  const page = await panel(t);
  const dialog = page.getByRole('dialog');
  await createSection(page, 'Campus');
  await page.getByLabel('Texto de la sección').fill('Primer turno');
  await page.locator('.image-picker input').setInputFiles(photo);
  await page.getByLabel('Descripción de la foto').fill('Piscina del campus');
  await createSection(page, 'Competencia');
  await page.getByLabel('Texto de la sección').fill('Inscríbete este viernes');
  await page.locator('.topbar-status').click();
  await button(dialog, 'Volver al editor').click();
  await button(page, 'Publicar').click();
  await button(dialog, 'Seguir editando').click();
  await openSection(page, 'Campus');
  await page.getByLabel('Texto de la sección').fill('Segundo turno');
  await waitForText(page.locator('.notice'), 'Publicado');
  await page.reload();
  await openSection(page, 'Campus');
  assert.equal(await page.getByLabel('Texto de la sección').inputValue(), 'Segundo turno');
  const { content } = await (await page.request.get(BASE + '/api/content')).json();
  assert.equal(content.sections.at(-2).body, 'Primer turno');
  assert.equal(content.sections.at(-1).title, 'Competencia');
  const image = content.sections.at(-2).image;
  assert.match(image, /^\/uploads\//);
  assert.equal((await page.request.get(BASE + image)).status(), 200);
  await button(page, 'Historial').click();
  await button(dialog, 'Restaurar').click();
  await button(dialog, 'Sí, restaurar').click();
  await waitForText(page.locator('.notice'), 'Se cargó en tu borrador');
  assert.equal(await page.getByLabel('Texto de la sección').inputValue(), 'Primer turno');
  await button(page, 'Eliminar sección').click();
  await button(dialog, 'Eliminar sección').click();
  await button(page, 'Publicar').click();
  await button(dialog, 'Listo').click();
  await page.reload();
  await openSection(page, 'Competencia');
  assert.equal(await button(page, 'Campus').count(), 0);
});
