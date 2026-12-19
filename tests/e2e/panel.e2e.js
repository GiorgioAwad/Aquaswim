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
