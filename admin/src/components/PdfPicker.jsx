import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { hasPdfMarkers, INVALID_PDF, MAX_PDF_BYTES, PDF_TOO_LARGE } from '../../../src/content/pdf.js';
import { uploadPathFor } from '../lib/images.js';
import { Icon } from './Icon.jsx';
import { Issues } from './Issues.jsx';

export function PdfPicker({ id, value, label, disabled, issue, onFileAdded, onPick, url }) {
  const input = useRef(null);
  const latestPick = useRef(onPick);
  latestPick.current = onPick;
  const request = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const action = label ?? (value ? 'Cambiar PDF' : 'Subir PDF');
  const problemsId = id ? `${id}-problemas` : undefined;

  useLayoutEffect(() => {
    setBusy(false);
    setError('');
    return () => { request.current++; };
  }, [id, value]);

  const choose = async (event) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setError('');
    if (file.size > MAX_PDF_BYTES) return setError(PDF_TOO_LARGE);

    const number = ++request.current;
    setBusy(true);
    try {
      const bytes = await file.arrayBuffer();
      if (number !== request.current) return;
      if (!hasPdfMarkers(new Uint8Array(bytes))) return setError(INVALID_PDF);
      const path = await uploadPathFor(bytes, 'application/pdf');
      if (number !== request.current) return;
      await onFileAdded(path, new Blob([bytes], { type: 'application/pdf' }));
      if (number !== request.current) return;
      const name = file.name.replace(/\.pdf$/i, '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Documento';
      latestPick.current(path, name);
    } catch {
      if (number === request.current) setError('No se pudo guardar el PDF. Inténtalo de nuevo.');
    } finally {
      if (number === request.current) setBusy(false);
    }
  };

  return (
    <div class="pdf-picker">
      <div class="pdf-actions">
        <input ref={input} type="file" accept=".pdf,application/pdf" aria-label={action} onChange={choose} hidden />
        <button class="button" type="button" id={id} disabled={disabled || busy}
          title="PDF de hasta 4 MB" aria-invalid={issue?.errors.length ? 'true' : undefined}
          aria-describedby={issue ? problemsId : undefined} onClick={() => input.current.click()}>
          <Icon name="resources" />{busy ? 'Guardando PDF…' : action}
        </button>
        {url && <a class="button-link" href={url} download>Descargar PDF</a>}
      </div>
      {error && <p class="field-error" role="alert">{error}</p>}
      <Issues issue={issue} id={problemsId} />
    </div>
  );
}
