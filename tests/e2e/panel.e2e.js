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
