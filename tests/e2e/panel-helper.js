import { after, before } from 'node:test';

import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { DEV_USERS } from '../fakes/backend.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CHROME = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
let BASE;

let server;
let browser;

before(async () => {
  server = await createServer({ root: ROOT, logLevel: 'error', server: { host: 'localhost', port: 5199 } });
  await server.listen();
  BASE = server.resolvedUrls.local[0].replace(/\/$/, '');
  browser = await chromium.launch({ headless: true, executablePath: CHROME });
  // Vite compila el panel en la primera visita. Con varios archivos e2e en paralelo eso puede
  // pasar de 30 s, así que se hace aquí, antes de que corra el reloj de cada prueba.
  const context = await browser.newContext();
  await context.route('https://**', (route) => route.abort());
  const warm = await context.newPage();
  await warm.goto(`${BASE}/admin/`, { timeout: 180000 });
  await warm.getByLabel('Usuario').waitFor({ timeout: 180000 });
  await warm.goto(`${BASE}/admin/preview.html`, { timeout: 180000 });
  await context.close();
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
  await context.route('https://**', (route) => route.abort());
  const page = await context.newPage();
  await page.goto(`${BASE}/admin/`);
  await login(page, user);
  await page.locator('.topbar-status').waitFor();
  return { context, page };
}

const waitForText = (locator, text) => locator.filter({ hasText: text }).first().waitFor({ timeout: 15000 });

export { BASE, ROOT, browser, login, openPanel, waitForText };
