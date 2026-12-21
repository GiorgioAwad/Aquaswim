import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE, openPanel, waitForText } from './panel-helper.js';

const button = (parent, name) => parent.getByRole('button', { name, exact: true });
const addText = async (page) => {
  await button(page, 'Agregar pieza').click();
  await button(page, 'Agregar texto').click();
};

test('crea un texto libre, lo pone en negrita, cambia su estilo y ancho, lo arrastra y se publica', async (t) => {
  const { context, page } = await openPanel({ viewport: { width: 1440, height: 2400 } });
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(60000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  t.after(async () => { await context.close(); assert.deepEqual(errors, []); });
  const preview = page.frameLocator('.preview-frame');
  const first = preview.locator('#inicio .piece-text').first();

  await addText(page);
  const editor = page.getByRole('textbox', { name: 'Texto del bloque' });
  await editor.fill('Hola mundo');
  await waitForText(first, 'Hola mundo');
  // Negrita por palabra: se selecciona «mundo» y se usa el botón B.
  await editor.evaluate((node) => {
    const text = node.firstChild;
    const range = document.createRange();
    range.setStart(text, 5);
    range.setEnd(text, 10);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await button(page, 'Negrita (Ctrl+B)').click();
  await first.locator('strong', { hasText: 'mundo' }).waitFor();
  assert.equal(await editor.evaluate((node) => node.innerHTML.includes('<b>') || node.innerHTML.includes('<strong>')), true);
  // El cursor no salta al escribir al final.
  await editor.press('End');
  await page.keyboard.type('!');
  await waitForText(first, 'Hola mundo!');

  await page.locator('.piece-card[data-piece="libre"] .block-style summary').click();
  const styled = page.locator('.piece-card[data-piece="libre"]').first();
  const font = styled.getByRole('combobox', { name: 'Fuente' });
  await font.fill('Lora');
  await font.press('Enter');
  await styled.getByLabel('Tamaño (px)', { exact: true }).fill('34');
  await styled.getByLabel('Color del texto (hex)').fill('#ff0000');
  await styled.getByLabel('Ancho: 1/2').click();
  await styled.getByLabel('Alineación del texto: Centro').click();
  await styled.locator('.block-style input[type="checkbox"]').last().check();
  const read = () => first.evaluate((node) => {
    const style = getComputedStyle(node);
    return { family: style.fontFamily, size: style.fontSize, color: style.color, align: style.textAlign, transform: style.textTransform, width: node.getBoundingClientRect().width, parent: node.parentElement.getBoundingClientRect().width };
  });
  // La vista previa se vuelve a dibujar con cada cambio: se espera al estado final antes de leerlo.
  await page.waitForFunction(() => {
    const node = document.querySelector('.preview-frame').contentDocument.querySelector('#inicio .piece-text');
    const style = node && node.ownerDocument.defaultView.getComputedStyle(node);
    return style && /Lora/.test(style.fontFamily) && style.fontSize === '34px' && style.textTransform === 'uppercase';
  });
  const style = await read();
  assert.match(style.family, /Lora/);
  assert.equal(style.size, '34px');
  assert.equal(style.color, 'rgb(255, 0, 0)');
  assert.equal(style.align, 'center');
  assert.equal(style.transform, 'uppercase');
  assert.ok(style.width < style.parent * 0.6, `ancho ${style.width} de ${style.parent}`);
  const link = await preview.locator('#preview-fonts').getAttribute('href');
  assert.match(link, /Lora/);

  // Segunda cajita y arrastre para reordenar.
  await addText(page);
  await page.getByRole('textbox', { name: 'Texto del bloque' }).last().fill('Segunda');
  await waitForText(preview.locator('#inicio .piece-text').nth(1), 'Segunda');
  const from = await page.getByRole('img', { name: 'Arrastrar Texto 2' }).boundingBox();
  const to = await page.locator('.piece-card[data-piece="libre"]').first().boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 20, from.y - 20, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + 20, { steps: 10 });
  await page.mouse.up();
  await waitForText(preview.locator('#inicio .piece-text').first(), 'Segunda');

  // Un texto libre puede ir antes del antetítulo: se sube hasta el inicio de la sección.
  const seg = page.locator('.piece-card[data-piece="libre"]').first();
  for (let i = 0; i < 4; i++) {
    if (await button(seg, 'Subir Texto 1').isDisabled()) break;
    await button(seg, 'Subir Texto 1').click();
  }
  await preview.locator('#inicio .piece:first-child.piece-text').waitFor();

  await page.reload();
  await page.locator('.topbar-status').waitFor();
  const card = page.locator('.piece-card[data-piece="libre"]').nth(1);
  await card.locator('.block-style summary').click();
  assert.equal(await card.getByLabel('Tamaño (px)', { exact: true }).inputValue(), '34');

  await button(page, 'Publicar').click();
  await button(page.getByRole('dialog'), 'Listo').click();
  const { content } = await (await page.request.get(BASE + '/api/content')).json();
  const hero = content.sections[0];
  const free = hero.pieces.filter((piece) => piece.text !== undefined);
  assert.equal(hero.pieces[0].text, 'Segunda');
  assert.equal(hero.blocks, undefined);
  const lora = free.find((block) => block.text?.startsWith('Hola'));
  assert.equal(lora.text, 'Hola **mundo!**');
  assert.deepEqual(lora.layout, { width: '1/2' });
  assert.equal(lora.style.font, 'Lora');
  assert.equal(lora.style.size, 34);
  assert.equal(lora.style.color, '#ff0000');
});
