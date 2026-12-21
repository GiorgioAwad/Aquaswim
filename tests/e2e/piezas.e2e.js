import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE, openPanel, waitForText } from './panel-helper.js';
import { loadSite, sectionIndex } from '../helpers.js';
import { DRAFT_KEY } from '../../admin/src/lib/draft.js';

const button = (parent, name) => parent.getByRole('button', { name, exact: true });
const site = loadSite();

test('arrastra cajas y tarjetas desde la vista previa y reordena secciones con el teclado', async (t) => {
  const { page, context } = await openPanel({ viewport: { width: 1600, height: 1200 } });
  t.after(() => context.close());
  const preview = page.frameLocator('.preview-frame');
  const hero = preview.locator('#inicio');
  const title = hero.locator('.piece-title');
  const lead = hero.locator('.piece-lead');
  const center = async (locator, x = .5, y = .5) => {
    const rect = await locator.boundingBox();
    return [rect.x + rect.width * x, rect.y + rect.height * y];
  };
  const drag = async (from, to, x, y) => {
    await page.mouse.move(...await center(from));
    await page.mouse.down();
    await page.mouse.move(...await center(to, x, y), { steps: 12 });
    // Cerca del borde la vista previa se desplaza sola y el destino cambia de lugar:
    // como haría una persona, se vuelve a apuntar al destino hasta ver la línea.
    const line = preview.locator('.preview-drop-line');
    for (let tries = 0; !(await line.isVisible()); tries += 1) {
      assert.ok(tries < 20, 'no aparece la línea para soltar');
      await page.waitForTimeout(150);
      await page.mouse.move(...await center(to, x, y), { steps: 2 });
    }
    await page.mouse.up();
  };

  await title.waitFor();
  await drag(title, lead, .5, .85);
  await hero.locator('.piece-lead + .piece-title.preview-selected').waitFor();
  await title.locator('.line').first().click();
  await page.getByLabel('Título, primera línea', { exact: true }).fill('Edición desde la vista previa');
  await waitForText(title, 'Edición desde la vista previa');

  const stats = preview.locator('[data-section="stats"]').first();
  await stats.scrollIntoViewIfNeeded();
  await lead.scrollIntoViewIfNeeded();
  await drag(lead, stats.locator('.stats-card'), .5, .15);
  await stats.locator('.piece-text + .piece-figures').waitFor();

  const programs = preview.locator('#programas');
  const cards = programs.locator('.program-card');
  await cards.first().scrollIntoViewIfNeeded();
  const first = await cards.first().getAttribute('data-edit');
  assert.equal(first, 'items.0.name');
  const name = site.sections.find(({ type }) => type === 'programs').items[0].name;
  await drag(cards.first(), cards.nth(1), .9, .85);
  await waitForText(cards.nth(1), name);
  await button(preview, 'Grupo').click();
  await button(preview, 'Sección').click();
  await button(preview, 'Mover selección').press('ArrowUp');
  await preview.locator('main > section[data-section="programs"] + section[data-section="stats"]').waitFor();

  const draft = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).content, DRAFT_KEY);
  assert.deepEqual(draft.sections.slice(0, 3).map(({ type }) => type), ['hero', 'programs', 'stats']);
  assert.equal(draft.sections[1].items[1].name, name);
  assert.equal(draft.sections[2].pieces[0].text, site.sections[0].lead);
});

test('en el celular una caja se selecciona, se arrastra con el tirador y se edita desde la vista previa', async (t) => {
  const { page, context } = await openPanel({ viewport: { width: 390, height: 900 } });
  t.after(() => context.close());
  await page.getByRole('tab', { name: 'Vista previa' }).click();
  const preview = page.frameLocator('.preview-frame');
  await preview.locator('#hero-title').click();
  const handle = button(preview, 'Mover selección');
  await handle.waitFor();
  const from = await handle.boundingBox();
  const to = await preview.locator('#inicio .piece-lead').boundingBox();
  const cdp = await context.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y) }]
  });
  await touch('touchStart', from.x + from.width / 2, from.y + from.height / 2);
  await touch('touchMove', to.x + to.width / 2, to.y + to.height * .85);
  await preview.locator('.preview-drop-line').waitFor();
  await touch('touchEnd');
  await preview.locator('#inicio .piece-lead + .piece-title.preview-selected').waitFor();
  assert.equal(await page.locator('.pane-form').isVisible(), false);
  await button(preview, 'Editar').click();
  await page.getByLabel('Título, primera línea', { exact: true }).waitFor();
});

test('portada: reordena, estila, quita y vuelve a agregar piezas, mueve el título a Metodología y publica', async (t) => {
  const { context, page } = await openPanel({ viewport: { width: 1440, height: 1600 } });
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(60000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  t.after(async () => { await context.close(); assert.deepEqual(errors, []); });
  const preview = page.frameLocator('.preview-frame');
  const hero = site.sections[0];
  const order = (type, wanted) => page.waitForFunction(({ type, wanted }) => {
    const doc = document.querySelector('.preview-frame').contentDocument;
    const got = [...new Set([...doc.querySelectorAll(`.piece[data-section="${type}"]`)])]
      .map((node) => node.className.match(/piece-(\S+)/)[1]).join(',');
    return got === wanted;
  }, { type, wanted });

  // Una tarjeta por pieza de plantilla, en el orden de la web.
  await order('hero', 'eyebrow,title,lead,buttons');
  for (const name of ['Antetítulo', 'Título', 'Texto de entrada', 'Botones']) {
    await page.getByRole('img', { name: 'Arrastrar ' + name }).waitFor();
  }

  // Arrastrar el título debajo del texto de entrada.
  const from = await page.getByRole('img', { name: 'Arrastrar Título' }).boundingBox();
  const to = await page.locator('.piece-card[data-piece="lead"]').boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 20, from.y + 20, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + 20, { steps: 10 });
  await page.mouse.up();
  await order('hero', 'eyebrow,lead,title,buttons');

  // Cambiarle el color desde su tarjeta.
  await page.locator('.piece-card[data-piece="title"] .block-style summary').click();
  await page.locator('.piece-card[data-piece="title"]').getByLabel('Color del texto (hex)').fill('#ff0000');
  await page.waitForFunction(() => {
    const doc = document.querySelector('.preview-frame').contentDocument;
    const node = doc.querySelector('.piece-title');
    return node && node.ownerDocument.defaultView.getComputedStyle(node).color === 'rgb(255, 0, 0)';
  });

  // Quitar el antetítulo y volver a agregarlo en su lugar.
  await button(page, 'Eliminar Antetítulo').click();
  await button(page.getByRole('dialog'), 'Eliminar').click();
  await order('hero', 'lead,title,buttons');
  await page.locator('.topbar-errors').waitFor({ state: 'detached' });
  await button(page, 'Agregar pieza').click();
  await button(page, 'Agregar «Antetítulo»').click();
  await order('hero', 'eyebrow,lead,title,buttons');

  // Mover el título a Metodología: pasa a texto libre con su estilo.
  await button(page, 'Mover a otra sección · Título').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Sección de destino').selectOption(String(sectionIndex(site, 'method')));
  await button(dialog, 'Mover').click();
  await dialog.waitFor({ state: 'detached' });
  await waitForText(page.locator('.form-title'), 'Metodología');
  await order('hero', 'eyebrow,lead,buttons');
  await preview.locator('.piece-text[data-section="method"] h2', { hasText: hero.titleLine1 }).waitFor();
  assert.equal(await page.getByLabel('Tipo de texto').inputValue(), 'heading');

  // Recargar conserva el borrador; publicar lo deja en la web.
  await page.reload();
  await page.locator('.topbar-status').waitFor();
  await button(page, 'Metodología').click();
  await preview.locator('.piece-text[data-section="method"] h2', { hasText: hero.titleLine1 }).waitFor();
  await button(page, 'Publicar').click();
  await button(page.getByRole('dialog'), 'Listo').click();
  const { content } = await (await page.request.get(BASE + '/api/content')).json();
  assert.deepEqual(content.sections[0].pieces.map((piece) => piece.ref), ['eyebrow', 'lead', 'buttons']);
  const moved = content.sections.find((item) => item.type === 'method').pieces.at(-1);
  assert.equal(moved.role, 'heading');
  assert.match(moved.text, new RegExp(hero.titleLine1));
  assert.equal(moved.style.color, '#ff0000');
});
