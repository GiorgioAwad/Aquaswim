/*
  Campo de imagen. La foto elegida se reduce (o se recorta, si el campo lo
  pide) y se convierte en el navegador. Queda guardada en este navegador con
  la ruta que tendrá al publicarse, y el borrador apunta a esa ruta. Si la
  foto no sirve, el error aparece aquí y el borrador no cambia.
*/
import { useState } from 'preact/hooks';
import { processImage, ImageError, ACCEPTED_TYPES } from '../lib/images.js';
import { Issues } from './Issues.jsx';

export function ImageField({ field, id, value = '', issue, imageUrls, onImageAdded, onChange }) {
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
    setBusy(true);
    setError('');
    try {
      const { blob, path } = await processImage(file, { crop: field.crop ?? null });
      await onImageAdded(path, blob);
      onChange(path);
    } catch (failure) {
      setError(failure instanceof ImageError ? failure.message : 'No se pudo usar esta imagen. Prueba con otra.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="field">
      <span class="field-label" id={labelId}>{field.label}</span>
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
        <label class="button" for={id}>{busy ? 'Preparando la imagen…' : value ? 'Cambiar imagen' : 'Elegir imagen'}</label>
      </div>
      {field.crop && <span class="field-hint">Se recorta al centro a {field.crop[0]} × {field.crop[1]} px.</span>}
      {error && <p class="field-error" role="alert">{error}</p>}
      <Issues issue={issue} id={problemsId} />
    </div>
  );
}
