/*
  Vista previa en vivo. Un iframe del mismo origen carga /admin/preview.html,
  que dibuja el borrador con el render del sitio. Le manda el borrador 150 ms
  después del último cambio y le avisa qué sección se edita. El iframe tiene
  el ancho real (1280 px o 390 px) y se reduce con transform para caber en la
  columna.
*/
import { useEffect, useRef, useState } from 'preact/hooks';
import { MESSAGE, fromSameOrigin } from '../preview/protocol.js';

export const PREVIEW_DEBOUNCE_MS = 150;
const VIEWPORTS = {
  desktop: { label: 'Escritorio', width: 1280 },
  mobile: { label: 'Celular', width: 390 }
};
const startingViewport = () => (window.matchMedia('(max-width: 960px)').matches ? 'mobile' : 'desktop');

export function PreviewPane({ content, imageUrls, focusIndex, onPick }) {
  const frame = useRef(null);
  const box = useRef(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const [ready, setReady] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [viewport, setViewport] = useState(startingViewport);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const post = (message) => frame.current?.contentWindow?.postMessage(message, window.location.origin);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.source !== frame.current?.contentWindow || !fromSameOrigin(event)) return;
      const { type } = event.data;
      if (type === MESSAGE.ready) setReady(true);
      if (type === MESSAGE.rendered) setInvalid(false);
      if (type === MESSAGE.invalid) setInvalid(true);
      if (type === MESSAGE.pick) pickRef.current(event.data.target);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    const timer = setTimeout(() => post({ type: MESSAGE.render, content, images: imageUrls }), PREVIEW_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [ready, content, imageUrls]);

  useEffect(() => {
    if (ready) post({ type: MESSAGE.focus, index: focusIndex });
  }, [ready, focusIndex]);

  const { width } = VIEWPORTS[viewport];
  // Oculta (pestaña de edición en el celular), la columna mide 0: no se reduce.
  const scale = size.width > 0 ? Math.min(1, size.width / width) : 1;
  const style = { width: `${width}px`, height: `${size.height / scale}px`, transform: `scale(${scale})` };

  return (
    <div class="preview">
      <div class="preview-toolbar">
        {Object.entries(VIEWPORTS).map(([key, option]) => (
          <button
            key={key}
            class={`button button-ghost${viewport === key ? ' is-active' : ''}`}
            type="button"
            aria-pressed={String(viewport === key)}
            onClick={() => setViewport(key)}
          >
            {option.label}
          </button>
        ))}
        {invalid && <span class="preview-note" role="status">Corrige los errores para actualizar la vista previa.</span>}
      </div>
      <div class="preview-box" ref={box}>
        {/* load llega después de que preview.js corrió: cubre el caso en que aq:ready llegó antes de escuchar. */}
        <iframe ref={frame} class="preview-frame" title="Vista previa de la web" src="/admin/preview.html" style={style} onLoad={() => setReady(true)} />
      </div>
    </div>
  );
}
