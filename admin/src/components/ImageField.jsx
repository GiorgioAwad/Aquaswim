/*
  Campo de imagen. La foto elegida se reduce (o se recorta, si el campo lo
  pide) y se convierte en el navegador. Queda guardada en este navegador con
  la ruta que tendrá al publicarse, y el borrador apunta a esa ruta. Si la
  foto no sirve, el error aparece aquí y el borrador no cambia.
*/
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { processImage, ImageError, ACCEPTED_TYPES } from '../lib/images.js';
import { Issues } from './Issues.jsx';

export function ImageField({ field, id, value = '', issue, imageUrls, onImageAdded, onChange, onStart, children, transfer }) {
  const request = useRef(0);
  useLayoutEffect(() => () => { request.current++; }, [id, value]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const labelId = `${id}-etiqueta`;
  const problemsId = `${id}-problemas`;
  const src = value ? (imageUrls[value] ?? value) : '';

  const choose = async (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const number = ++request.current;
    onStart?.();
    setBusy(true);
    setError('');
    try {
      const { blob, path } = await processImage(file, { crop: field.crop ?? null });
      await onImageAdded(path, blob);
      if (number === request.current) onChange(path);
    } catch (failure) {
      setError(failure instanceof ImageError ? failure.message : 'No se pudo usar esta imagen. Prueba con otra.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="field">
      <div class="image-label"><span class="field-label" id={labelId}>{field.label}</span>{!busy && transfer}</div>
      <div class="image-picker">
        {src ? <img class="image-thumb" src={src} alt="" /> : <span class="image-thumb image-empty">Sin imagen</span>}
        <input
          class="visually-hidden"
          type="file"
          id={id}
          accept={ACCEPTED_TYPES.join(',')}
          aria-labelledby={labelId}
          aria-describedby={problemsId}
          aria-invalid={issue?.errors.length ? 'true' : undefined}
          disabled={busy}
          onChange={choose}
        />
        <div class="image-actions">
          <label class="button" for={id}><Icon name="upload" />{busy ? 'Preparando…' : value ? 'Cambiar imagen' : 'Subir imagen'}</label>
          <span class="field-hint">JPG, PNG o WebP{field.crop && ' · Recorte central de ' + field.crop.join(' × ') + ' px'}</span>
          {!busy && children}
          {!field.required && value && !busy && <button type="button" class="button-link" onClick={() => onChange('')}>Quitar foto</button>}
        </div>
      </div>
      {error && <p class="field-error" role="alert">{error}</p>}
      <Issues issue={issue} id={problemsId} />
    </div>
  );
}
