/*
  Regresión visual por secciones.

  capture <dir>: no compila; sirve el dist/ existente con vite preview, recorre la página
  para disparar el reveal y los contadores, congela animaciones y guarda una
  captura por sección en escritorio y celular.

  compare <base> <nuevo> [--allow footer,otra]: compara píxel a píxel. Falla si
  una sección no permitida difiere en más de 0,2 % de sus píxeles o cambia de
  tamaño. Deja diff-<archivo>.png en <nuevo> para cada sección distinta.
*/
import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const HOST = '127.0.0.1';
const PORT = 4174;
const THRESHOLD = 0.002;

const VIEWPORTS = [
  { name: 'desktop', viewport: { width: 1440, height: 1000 } },
  { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
];

const SECTIONS = [
  ['header', '.site-header'],
  ['hero', '.hero'],
  ['stats', '.stats-card'],
  ['programs', '.programs'],
  ['institutional', '.institutional'],
  ['method', '.method'],
  ['team', '.coach-section'],
  ['reels', '.reels'],
  ['resources', '.official-resources'],
  ['location', '.location'],
  ['signup', '.signup'],
  ['footer', '.site-footer']
];

const FREEZE = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }';

async function capture(dir) {
  mkdirSync(dir, { recursive: true });
  const server = await preview({ preview: { host: HOST, port: PORT, strictPort: true }, logLevel: 'silent' });
  const browser = await chromium.launch({ headless: true, executablePath: CHROME });
  try {
    for (const { name, viewport, isMobile = false, hasTouch = false } of VIEWPORTS) {
      const context = await browser.newContext({ viewport, isMobile, hasTouch, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      const page = await context.newPage();
      // Instagram y el mapa embebido dependen de la red de terceros.
      await page.route(/instagram\.com|google\.com\/maps/, (route) => route.abort());
      await page.goto(`http://${HOST}:${PORT}/`, { waitUntil: 'networkidle' });
      await page.addStyleTag({ content: FREEZE });

      const height = await page.evaluate(() => document.body.scrollHeight);
      for (let y = 0; y < height; y += viewport.height / 2) {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(120);
      }
      await page.waitForTimeout(1600);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(300);

      for (const [section, selector] of SECTIONS) {
        await page.locator(selector).first().screenshot({ path: join(dir, `${name}-${section}.png`) });
      }
      await context.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  console.log(`Capturas guardadas en ${dir}`);
}

const readRaw = (file) => sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

async function compare(baseDir, newDir, allowed) {
  let failed = false;
  const files = readdirSync(baseDir).filter((file) => file.endsWith('.png'));
  for (const file of files) {
    const name = file.replace(/\.png$/, '');
    const section = name.split('-').slice(1).join('-');
    const tolerated = allowed.includes(section);
    const [a, b] = await Promise.all([readRaw(join(baseDir, file)), readRaw(join(newDir, file))]);

    if (a.info.width !== b.info.width || a.info.height !== b.info.height) {
      console.log(`${tolerated ? 'PERMITIDO' : 'FALLA'}  ${name}: tamaño ${a.info.width}x${a.info.height} → ${b.info.width}x${b.info.height}`);
      if (!tolerated) failed = true;
      continue;
    }

    let different = 0;
    const diff = Buffer.alloc(a.data.length);
    for (let i = 0; i < a.data.length; i += 4) {
      const changed = Math.abs(a.data[i] - b.data[i]) > 16
        || Math.abs(a.data[i + 1] - b.data[i + 1]) > 16
        || Math.abs(a.data[i + 2] - b.data[i + 2]) > 16;
      if (changed) {
        different += 1;
        diff[i] = 255; diff[i + 1] = 0; diff[i + 2] = 0;
      } else {
        const gray = ((b.data[i] + b.data[i + 1] + b.data[i + 2]) / 3) * 0.3;
        diff[i] = gray; diff[i + 1] = gray; diff[i + 2] = gray;
      }
      diff[i + 3] = 255;
    }

    const ratio = different / (a.data.length / 4);
    const ok = ratio <= THRESHOLD;
    if (!ok) {
      await sharp(diff, { raw: { width: b.info.width, height: b.info.height, channels: 4 } })
        .png()
        .toFile(join(newDir, `diff-${file}`));
    }
    console.log(`${ok ? 'OK' : tolerated ? 'PERMITIDO' : 'FALLA'}  ${name}: ${(ratio * 100).toFixed(3)} %`);
    if (!ok && !tolerated) failed = true;
  }
  if (failed) process.exit(1);
}

const [mode, ...args] = process.argv.slice(2);
if (mode === 'capture' && args[0]) {
  await capture(args[0]);
} else if (mode === 'compare' && args[0] && args[1]) {
  const allowAt = args.indexOf('--allow');
  const allowed = allowAt >= 0 ? args[allowAt + 1].split(',') : [];
  await compare(args[0], args[1], allowed);
} else {
  console.error('Uso: node scripts/visual-diff.mjs capture <dir> | compare <base> <nuevo> [--allow seccion,otra]');
  process.exit(2);
}
