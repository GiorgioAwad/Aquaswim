/*
  Pruebas de punta a punta del panel: Vite en modo desarrollo con la API
  simulada (vite-plugin-panel-dev.js) y Chrome con playwright-core.
  Ejecutar con `npm run test:e2e`. El estado de la API simulada se comparte
  entre pruebas del archivo, así que las que publican van al final.
*/
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { DEV_USERS } from '../fakes/backend.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CHROME = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 5199;
const BASE = `http://localhost:${PORT}`;

let server;
let browser;

before(async () => {
  server = await createServer({ root: ROOT, logLevel: 'error', server: { host: 'localhost', port: PORT, strictPort: true } });
  await server.listen();
  browser = await chromium.launch({ headless: true, executablePath: CHROME });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function login(page, { username, password }) {
  await page.getByLabel('Usuario').fill(username);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

async function openPanel({ viewport = { width: 1440, height: 900 }, user = DEV_USERS.admin } = {}) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await page.goto(`${BASE}/admin/`);
  await login(page, user);
  await page.locator('.topbar-status').waitFor();
  return { context, page };
}

const waitForText = (locator, text) => locator.filter({ hasText: text }).first().waitFor({ timeout: 15000 });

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
  await team.dispatchEvent('click');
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
