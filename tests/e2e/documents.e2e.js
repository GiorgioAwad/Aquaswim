import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASE, openPanel, waitForText } from './panel-helper.js';
import { renderPage } from '../../src/render/index.js';

const button = (parent, name) => parent.getByRole('button', { name, exact: true });

function samplePdf() {
  let file = '%PDF-1.4\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Resources << >> >>'
  ];
  const offsets = objects.map((body, index) => {
    const at = file.length;
    file += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return String(at).padStart(10, '0');
  });
  const xref = file.length;
  file += `xref\n0 4\n0000000000 65535 f \n${offsets.map((offset) => `${offset} 00000 n \n`).join('')}`;
  file += `trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(file);
}

test('agrega un PDF, deshace cambios, y publica un enlace que descarga el documento', async (t) => {
  const { page, context } = await openPanel();
  t.after(() => context.close());
  const preview = page.frameLocator('.preview-frame');
  const undo = button(page, 'Deshacer último cambio');
  assert.equal(await undo.isDisabled(), true);
  await button(page, 'Programas').click();
  const pdf = preview.locator('#programas .piece-pdf');
  const choose = async (name, buffer) => {
    const chooser = page.waitForEvent('filechooser');
    await button(page, 'Agregar PDF').click();
    await (await chooser).setFiles({ name, mimeType: 'application/pdf', buffer });
  };
  await choose('Falso.pdf', Buffer.from('texto'));
  await page.getByRole('alert').filter({ hasText: 'Elige un archivo PDF válido.' }).waitFor();
  assert.equal(await undo.isDisabled(), true);
  const bytes = samplePdf();
  await choose('Reglamento.pdf', bytes);
  await waitForText(pdf, 'Reglamento');
  assert.match(await pdf.locator('a').getAttribute('href'), /^blob:/);

  await pdf.locator('a').click();
  // La sección ya tenía su propio botón «Mover selección»: se espera a que pase al PDF.
  await preview.locator('#programas .piece-pdf.preview-selected').waitFor();
  await button(preview, 'Mover selección').press('ArrowUp');
  await preview.locator('#programas .piece-pdf + .piece-cards').waitFor();
  await undo.click();
  await preview.locator('#programas .piece-cards + .piece-pdf').waitFor();

  const name = page.getByLabel('Nombre del documento');
  await name.fill('Reglas');
  await name.fill('Reglas de natación');
  await waitForText(pdf, 'Reglas de natación');
  await undo.click();
  await waitForText(pdf, 'Reglamento');
  await button(page, 'Eliminar PDF 1').click();
  await button(page.getByRole('dialog'), 'Eliminar').click();
  await pdf.waitFor({ state: 'detached' });
  await undo.click();
  await waitForText(pdf, 'Reglamento');

  await page.reload();
  await waitForText(pdf, 'Reglamento');
  assert.match(await pdf.locator('a').getAttribute('href'), /^blob:/);
  await button(page, 'Publicar').click();
  await button(page.getByRole('dialog'), 'Listo').click();
  const { content } = await (await page.request.get(`${BASE}/api/content`)).json();
  const document = content.sections.find(({ type }) => type === 'programs').pieces.at(-1);
  assert.match(document.pdf, /^\/uploads\/[a-f0-9]{32}\.pdf$/);
  assert.equal(document.pdfLabel, 'Reglamento');
  assert.ok(renderPage(content).body.includes(`href="${document.pdf}" download="Reglamento.pdf"`));
  const published = await page.request.get(BASE + document.pdf);
  assert.equal(published.headers()['content-type'], 'application/pdf');
  assert.deepEqual(await published.body(), bytes);
});
