/*
  Pruebas de punta a punta del panel: Vite en modo desarrollo con la API
  simulada (vite-plugin-panel-dev.js) y Chrome con playwright-core.
  Ejecutar con `npm run test:e2e`. El estado de la API simulada se comparte
  entre pruebas del archivo, así que las que publican van al final.
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { DEV_USERS } from '../fakes/backend.js';
import { BASE, ROOT, browser, login, openPanel, waitForText } from './panel-helper.js';

test('rechaza una contraseña incorrecta sin decir si el usuario existe', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${BASE}/admin/`);
  await login(page, { username: 'admin', password: 'no-es-la-clave' });
  await waitForText(page.getByRole('alert'), 'Usuario o contraseña incorrectos.');
  await context.close();
});

test('entra al editor, que muestra que todo está publicado, y cierra sesión', async () => {
  const { context, page } = await openPanel();
  await waitForText(page.locator('.topbar-status'), 'Todo publicado');
  await page.locator('.menu > button').click();
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
  await page.getByRole('button', { name: 'Entrar' }).waitFor();
  await page.reload();
  await page.getByRole('button', { name: 'Entrar' }).waitFor();
  await context.close();
});

test('edita un campo, lo guarda en el navegador y lo descarta', async () => {
  const { context, page } = await openPanel();
  const eyebrow = page.getByLabel('Antetítulo', { exact: true });
  const original = await eyebrow.inputValue();
  await eyebrow.fill('Clases para todas las edades');
  await waitForText(page.locator('.topbar-status'), '1 cambio sin publicar');
  await page.reload();
  await waitForText(page.locator('.topbar-status'), '1 cambio sin publicar');
  assert.equal(await page.getByLabel('Antetítulo', { exact: true }).inputValue(), 'Clases para todas las edades');
  await page.getByRole('button', { name: 'Descartar cambios' }).click();
  await page.getByRole('dialog', { name: 'Descartar cambios' }).getByRole('button', { name: 'Descartar cambios' }).click();
  await waitForText(page.locator('.topbar-status'), 'Todo publicado');
  assert.equal(await page.getByLabel('Antetítulo', { exact: true }).inputValue(), original);
  await context.close();
});

test('un campo obligatorio vacío muestra su error y la barra lo cuenta', async () => {
  const { context, page } = await openPanel();
  await page.getByLabel('Antetítulo', { exact: true }).fill('');
  await waitForText(page.locator('.field-error'), 'Este campo es obligatorio.');
  await waitForText(page.locator('.topbar-errors'), 'Hay 1 error que corregir antes de publicar.');
  await waitForText(page.locator('.section-row.is-selected .badge-error'), '1');
  await context.close();
});

test('oculta una sección y agrega un programa con foto que sigue ahí al recargar', async () => {
  const { context, page } = await openPanel();
  await page.getByRole('button', { name: 'Ocultar Programas' }).click();
  await page.getByRole('button', { name: 'Mostrar Programas' }).waitFor();
  await page.getByRole('button', { name: 'Programas', exact: true }).click();
  await waitForText(page.locator('.form-title'), 'Programas');

  await page.getByRole('button', { name: 'Agregar a Programas' }).click();
  const item = page.locator('.list-item').last();
  await item.getByLabel('Nombre', { exact: true }).fill('Natación para adultos');
  await item.getByLabel('Antetítulo', { exact: true }).fill('Adultos');
  await item.getByLabel('Descripción corta', { exact: true }).fill('Técnica y resistencia a tu ritmo.');
  await item.getByLabel('Foto', { exact: true }).setInputFiles(join(ROOT, 'public/media/pool.webp'));
  await item.locator('.image-thumb[src^="blob:"]').waitFor();
  await item.getByLabel('Descripción de la foto (para accesibilidad)', { exact: true }).fill('Adultos nadando en la piscina');
  await item.getByLabel('Enlace al formulario de inscripción', { exact: true }).fill('https://forms.gle/prueba');
  await item.getByLabel('Texto del botón', { exact: true }).fill('Inscribirme');
  await page.locator('.topbar-errors').waitFor({ state: 'detached' });

  await page.reload();
  await page.getByRole('button', { name: 'Mostrar Programas' }).waitFor();
  await page.getByRole('button', { name: 'Programas', exact: true }).click();
  const items = page.locator('.list-item');
  await items.nth(5).waitFor();
  assert.equal(await items.count(), 6);
  await items.last().locator('.list-item-title').click();
  await items.last().locator('.image-thumb[src^="blob:"]').waitFor();
  await context.close();
});

test('la vista previa muestra los cambios y saca del menú una sección oculta', async () => {
  const { context, page } = await openPanel();
  const preview = page.frameLocator('.preview-frame');
  await page.getByLabel('Título, primera línea', { exact: true }).fill('Nadamos contigo');
  await waitForText(preview.locator('#hero-title'), 'Nadamos contigo');
  const navLink = preview.locator('.main-nav a[href="#programas"]').first();
  await navLink.waitFor();
  await page.getByRole('button', { name: 'Ocultar Programas' }).click();
  await navLink.waitFor({ state: 'detached' });
  await context.close();
});

test('un clic en la vista previa abre el formulario de esa sección', async () => {
  const { context, page } = await openPanel();
  const team = page.frameLocator('.preview-frame').locator('#equipo');
  await team.waitFor();
  await team.locator('h2').click();
  await waitForText(page.locator('.form-title'), 'Equipo');
  await context.close();
});

test('en el celular, editar y la vista previa van en pestañas', async () => {
  const { context, page } = await openPanel({ viewport: { width: 390, height: 844 } });
  const list = page.locator('.pane-sections');
  const form = page.locator('.pane-form');
  await list.waitFor();
  assert.equal(await form.isVisible(), false);
  await page.getByRole('button', { name: 'Equipo', exact: true }).click();
  await waitForText(page.locator('.form-title'), 'Equipo');
  assert.equal(await list.isVisible(), false);
  await page.getByRole('button', { name: 'Volver a las secciones' }).click();
  await list.waitFor();
  await page.getByRole('tab', { name: 'Vista previa' }).click();
  await page.frameLocator('.preview-frame').locator('#hero-title').waitFor();
  assert.equal(await list.isVisible(), false);
  await page.getByRole('tab', { name: 'Editar' }).click();
  await list.waitFor();
  await context.close();
});

test('importa la portada desde un enlace y permite reemplazarla o recuperarla', async () => {
  const { context, page } = await openPanel();
  const codes = [];
  await page.route('**/api/reel-cover', async (route) => {
    const { code } = route.request().postDataJSON();
    codes.push(code);
    if (code === 'Oculto123') {
      return route.fulfill({ status: 422, json: { error: 'Instagram no entregó la portada. Sube una imagen.' } });
    }
    return route.fulfill({ path: join(ROOT, 'public/media/reel-2.webp'), contentType: 'image/webp' });
  });
  await page.getByRole('button', { name: 'Videos', exact: true }).click();
  await page.locator('.list-item-title').first().click();
  const link = page.getByLabel('Enlace del reel');
  const cover = page.locator('.reel-cover');
  await link.fill('https://www.instagram.com/reel/Nuevo123/?igsh=abc');
  await waitForText(cover, 'Portada importada');
  const automatic = await cover.locator('img').getAttribute('src');
  assert.ok(automatic.startsWith('blob:'));
  await cover.locator('input[type=file]').setInputFiles(join(ROOT, 'public/media/pool.webp'));
  await waitForText(cover, 'imagen que elegiste');
  assert.notEqual(await cover.locator('img').getAttribute('src'), automatic);
  await cover.getByText('Usar portada de Instagram').click();
  await waitForText(cover, 'Portada importada');
  assert.equal(await cover.locator('img').getAttribute('src'), automatic);
  await link.fill('https://example.com/reel/NoValido/');
  await waitForText(cover, 'Pega el enlace completo');
  await link.fill('https://instagram.com/reel/Oculto123/');
  await waitForText(cover, 'Instagram no entregó');
  assert.equal(await cover.locator('img').count(), 0);
  await cover.locator('input[type=file]').setInputFiles(join(ROOT, 'public/media/pool.webp'));
  await waitForText(cover, 'imagen que elegiste');
  assert.deepEqual(codes, ['Nuevo123', 'Nuevo123', 'Oculto123']);
  await page.reload();
  await page.getByRole('button', { name: 'Videos', exact: true }).click();
  await page.locator('.list-item-title').first().click();
  assert.equal(await link.inputValue(), 'https://www.instagram.com/reel/Oculto123/');
  await cover.locator('img[src^="blob:"]').waitFor();
  await context.close();
});

test('agrega y revisa una sección personalizada y confirma antes de quitarla', async () => {
  const { context, page } = await openPanel();
  await page.getByRole('button', { name: 'Agregar sección' }).click();
  await page.getByLabel('Nombre de la sección').fill('Eventos');
  await page.getByRole('button', { name: 'Crear sección' }).click();
  await page.getByLabel('Texto de la sección').fill('Calendario de natación');
  await waitForText(page.frameLocator('.preview-frame').locator('.custom-section'), 'Calendario de natación');
  await page.locator('.topbar-status').click();
  await waitForText(page.locator('.review'), 'Nueva sección');
  await page.locator('.review').getByText('Eventos').click();
  await page.getByRole('button', { name: 'Eliminar sección' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar sección' }).click();
  await waitForText(page.locator('.topbar-status'), 'Todo publicado');
  await context.close();
});

test('en el celular agrega un reel y conserva la foto elegida aunque Instagram responda tarde', async () => {
  const { context, page } = await openPanel({ viewport: { width: 390, height: 844 } });
  let release;
  const hold = new Promise((resolve) => { release = resolve; });
  await page.route('**/api/reel-cover', async (route) => {
    await hold;
    await route.fulfill({ path: join(ROOT, 'public/media/reel-2.webp'), contentType: 'image/webp' });
  });
  await page.getByRole('button', { name: 'Videos', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar reel' }).click();
  const item = page.locator('.list-item').last();
  const request = page.waitForRequest('**/api/reel-cover');
  await item.getByLabel('Enlace del reel').fill('https://instagram.com/reel/Prueba123/');
  await request;
  await item.locator('input[type=file]').setInputFiles(join(ROOT, 'public/media/pool.webp'));
  await waitForText(item, 'imagen que elegiste');
  const url = await item.locator('.image-thumb').getAttribute('src');
  release();
  await item.getByLabel('Antetítulo', { exact: true }).fill('Invitación');
  await item.getByLabel('Título', { exact: true }).fill('Clase de prueba');
  await item.getByLabel('Descripción de la portada').fill('Piscina');
  await page.getByRole('tab', { name: 'Vista previa' }).click();
  const video = page.frameLocator('.preview-frame').locator('[data-reel="Prueba123"] img');
  await video.waitFor();
  assert.equal(await video.getAttribute('src'), url);
  await context.close();
});

async function publishAndWait(page) {
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  const done = page.getByRole('dialog', { name: 'Publicado', exact: true });
  await done.waitFor({ timeout: 30000 });
  await done.getByRole('button', { name: 'Listo' }).click();
}

test('un editor no ve la gestión de usuarios', async () => {
  const { context, page } = await openPanel({ user: DEV_USERS.editor });
  await page.locator('.menu > button').click();
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).waitFor();
  assert.equal(await page.getByRole('menuitem', { name: 'Usuarios' }).count(), 0);
  await context.close();
});

test('un administrador crea un usuario, que cambia su contraseña al entrar', async () => {
  const admin = await openPanel();
  await admin.page.locator('.menu > button').click();
  await admin.page.getByRole('menuitem', { name: 'Usuarios' }).click();
  const dialog = admin.page.getByRole('dialog', { name: 'Usuarios' });
  await dialog.getByLabel('Usuario', { exact: true }).fill('ana');
  await dialog.getByLabel('Nombre', { exact: true }).fill('Ana Prueba');
  await dialog.getByRole('button', { name: 'Crear usuario' }).click();
  const password = (await dialog.locator('.temp-password').textContent()).trim();
  await waitForText(dialog.locator('.user-item'), 'Ana Prueba');
  await admin.context.close();

  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${BASE}/admin/`);
  await login(page, { username: 'ana', password });
  await page.getByLabel('Contraseña actual', { exact: true }).fill(password);
  await page.getByLabel('Contraseña nueva', { exact: true }).fill('ana-clave-segura-1');
  await page.getByLabel('Repite la contraseña nueva', { exact: true }).fill('ana-clave-segura-1');
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await waitForText(page.locator('.topbar-status'), 'Todo publicado');
  await context.close();
});

test('si alguien publicó mientras editabas, ofrece descargar el borrador o cargar la versión nueva', async () => {
  const first = await openPanel();
  const second = await openPanel();
  await first.page.getByLabel('Antetítulo', { exact: true }).fill('Publicado por la primera persona');
  await publishAndWait(first.page);

  await second.page.getByLabel('Antetítulo', { exact: true }).fill('Cambio de la segunda persona');
  await second.page.getByRole('button', { name: 'Publicar', exact: true }).click();
  const dialog = second.page.getByRole('dialog', { name: 'Alguien publicó cambios' });
  await waitForText(dialog, 'mientras editabas');
  const download = second.page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Descargar mi borrador' }).click();
  assert.match((await download).suggestedFilename(), /^borrador-aquaswim-\d{4}-\d{2}-\d{2}\.json$/);
  await dialog.getByRole('button', { name: 'Descartar mi borrador y cargar la versión nueva' }).click();
  await waitForText(second.page.locator('.topbar-status'), 'Todo publicado');
  assert.equal(await second.page.getByLabel('Antetítulo', { exact: true }).inputValue(), 'Publicado por la primera persona');
  await first.context.close();
  await second.context.close();
});

test('publica una imagen nueva aunque la sesión venza en medio', async () => {
  const { context, page } = await openPanel();
  await page.getByLabel('Imagen de fondo', { exact: true }).setInputFiles(join(ROOT, 'public/media/pool.webp'));
  await page.locator('.image-thumb[src^="blob:"]').waitFor();
  await context.clearCookies();
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  const relogin = page.getByRole('dialog', { name: 'Tu sesión venció' });
  await relogin.getByLabel('Contraseña', { exact: true }).fill(DEV_USERS.admin.password);
  await relogin.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('dialog', { name: 'Publicado', exact: true }).waitFor({ timeout: 30000 });

  const { content } = await (await page.request.get(`${BASE}/api/content`)).json();
  const image = content.sections.find((item) => item.type === 'hero').image;
  assert.match(image, /^\/uploads\/[0-9a-f]{32}\.webp$/);
  const served = await page.request.get(`${BASE}${image}`);
  assert.equal(served.status(), 200);
  assert.equal(served.headers()['content-type'], 'image/webp');
  await context.close();
});

test('Esc en «Tu sesión venció» equivale a Cancelar, y si Chrome cierra el diálogo por su cuenta pasa lo mismo', async () => {
  const { context, page } = await openPanel();
  await page.getByLabel('Antetítulo', { exact: true }).fill('Cambio con la sesión vencida');
  for (const close of ['escape', 'native']) {
    await context.clearCookies();
    await page.getByRole('button', { name: 'Publicar', exact: true }).click();
    const relogin = page.getByRole('dialog', { name: 'Tu sesión venció' });
    await relogin.waitFor();
    // Chrome cierra el <dialog> sin pasar por «cancel» cuando se pulsa Esc por segunda vez.
    if (close === 'escape') await page.keyboard.press('Escape');
    else await page.locator('dialog[aria-label="Tu sesión venció"]').evaluate((dialog) => dialog.close());
    await relogin.waitFor({ state: 'hidden' });
    const failed = page.getByRole('dialog', { name: 'No se pudo publicar' });
    await failed.waitFor();
    await failed.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
    await failed.waitFor({ state: 'hidden' });
    assert.equal(await page.getByRole('button', { name: 'Publicar', exact: true }).isEnabled(), true);
  }
  assert.equal(await page.getByLabel('Antetítulo', { exact: true }).inputValue(), 'Cambio con la sesión vencida');
  await context.close();
});

test('el historial restaura una versión anterior en el borrador', async () => {
  const { context, page } = await openPanel();
  await page.getByRole('button', { name: 'Historial' }).click();
  const dialog = page.getByRole('dialog', { name: 'Historial de publicaciones' });
  const items = dialog.locator('.history-item');
  await items.nth(1).waitFor();
  await items.last().getByRole('button', { name: 'Restaurar' }).click();
  await waitForText(page.locator('.notice'), 'Se cargó en tu borrador');
  await waitForText(page.locator('.topbar-status'), '1 cambio sin publicar');
  await context.close();
});
