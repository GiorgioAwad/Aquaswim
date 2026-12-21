import { useLayoutEffect, useState } from 'preact/hooks';
import { parseReel, reelLink, REEL_CODE } from '../../../src/content/reel.js';
import { processImage } from '../lib/images.js';
import { pathKey } from '../lib/paths.js';
import { Icon } from './Icon.jsx';
import { Issues } from './Issues.jsx';
import { ImageField } from './ImageField.jsx';

export function ReelCover({ item, path, field, ctx }) {
  const { code, image } = item;
  const key = pathKey(path);
  const id = 'campo-' + key;
  const valid = REEL_CODE.test(code);
  const [inputValue, setInputValue] = useState(null);
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(0);
  const [manual, setManual] = useState(false);
  const linkIssue = ctx.issues.get(key + '.code');
  const imageIssue = ctx.issues.get(key + '.image');
  const setImage = (value) => ctx.dispatch({ type: 'edit', path: [...path, 'image'], value });

  useLayoutEffect(() => {
    if (!valid || manual || (image && !retry)) return;
    const controller = new AbortController();
    const { signal } = controller;
    setStatus('loading');
    const timer = setTimeout(async () => {
      try {
        const file = await ctx.fetchCover(code, signal);
        if (signal.aborted) return;
        const result = await processImage(file, { crop: field.crop });
        if (signal.aborted) return;
        await ctx.onImageAdded(result.path, result.blob);
        if (signal.aborted) return;
        setStatus('ready');
        setRetry(0);
        setImage(result.path);
      } catch (error) {
        if (signal.aborted) return;
        setMessage(error.message || 'No se pudo obtener la portada. Sube una imagen.');
        setStatus('error');
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [code, key, image, retry, manual]);

  function updateLink(event) {
    const input = event.currentTarget.value.trim();
    setInputValue(input);
    const next = parseReel(input) ?? input;
    if (next === code) return;
    setStatus('');
    setManual(false);
    setRetry(0);
    // Al reemplazar un reel, su antigua portada no debe publicarse con el nuevo enlace.
    ctx.dispatch({ type: 'edit', path, value: { ...item, code: next, image: valid ? '' : image } });
  }

  return (
    <div class="reel-cover">
      <div class="field">
        <label class="field-label" for={id + '.code'}>Enlace del reel</label>
        <input id={id + '.code'} type="text" inputMode="url" spellcheck="false"
          placeholder="https://www.instagram.com/reel/…"
          value={inputValue ?? (valid ? reelLink(code) : code)} onBlur={() => setInputValue(null)}
          aria-invalid={linkIssue?.errors.length ? 'true' : undefined}
          aria-describedby={id + '-help'} onInput={updateLink} />
        <div id={id + '-help'}>
          <span class="field-hint">Pega el enlace de Instagram para importar la portada. Si cambias el reel, se reemplazará la imagen.</span>
          <Issues issue={linkIssue} />
        </div>
        {valid && <a class="external" target="_blank" rel="noreferrer" href={reelLink(code)}>Abrir reel <Icon name="external" /></a>}
      </div>
      <ImageField key={code} field={field} id={id + '.image'} value={image}
        issue={status === 'loading' ? null : imageIssue}
        imageUrls={ctx.imageUrls} onImageAdded={ctx.onImageAdded}
        onStart={() => { setManual(true); setRetry(0); setStatus(''); }}
        onChange={(value) => { setImage(value); setStatus('manual'); }}>
        {valid && (image || manual || status === 'error') && status !== 'loading' &&
          <button class="button-link" type="button" onClick={() => { setManual(false); setRetry(retry + 1); }}>
            {status === 'error' ? 'Reintentar' : 'Usar portada de Instagram'}
          </button>}
      </ImageField>
      <div role="status">
        {status === 'loading' && <p class="publish-progress"><span class="spinner" />Buscando la portada en Instagram…</p>}
        {status === 'error' && <p class="field-warning">{message} {image && 'Conservamos tu imagen.'}</p>}
        {status === 'ready' && <p class="success">Portada importada. Revisa el recorte, el título y la descripción antes de publicar.</p>}
        {status === 'manual' && <p class="success">Usaremos la imagen que elegiste.</p>}
      </div>
    </div>
  );
}
