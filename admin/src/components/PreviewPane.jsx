/*
  Vista previa en vivo. Un iframe del mismo origen carga /admin/preview.html,
  que dibuja el borrador con el render del sitio. Le manda el borrador 150 ms
  después del último cambio y le avisa qué sección se edita. El iframe tiene
  el ancho real (1280 px o 390 px) y se reduce con transform para caber en la
  columna.
*/
import { useEffect, useRef, useState } from 'preact/hooks';
import { MESSAGE, fromSameOrigin } from '../preview/protocol.js';
import { Icon } from './Icon.jsx';

export const PREVIEW_DEBOUNCE_MS = 150;
const VIEWPORTS = {
  desktop: { label: 'Escritorio', width: 1280 },
  mobile: { label: 'Celular', width: 390 }
};
const startingViewport = () => (window.matchMedia('(max-width: 960px)').matches ? 'mobile' : 'desktop');

export function PreviewPane({ content, published, imageUrls, selection, onPick, onMove }) {
  const frame = useRef(null);
  const preview = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const box = useRef(null);
  const current = useRef(null);
  current.current = { content, onPick, onMove };
  const sent = useRef({ version: 0 });
  const [ready, setReady] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [incomplete, setIncomplete] = useState(false);
  const [viewport, setViewport] = useState(startingViewport);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const post = (message) => frame.current?.contentWindow?.postMessage(message, window.location.origin);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.source !== frame.current?.contentWindow || !fromSameOrigin(event)) return;
      const { type } = event.data;
      if (type === MESSAGE.ready) setReady(true);
      if (type === MESSAGE.rendered) {
        setInvalid(false);
        setIncomplete(event.data.incomplete);
      }
      if (type === MESSAGE.invalid) setInvalid(true);
      if (type === MESSAGE.pick) {
        const selectOnly = !event.data.edit && (event.data.selectOnly || document.fullscreenElement ||
          window.matchMedia('(max-width: 960px)').matches);
        if (!selectOnly && document.fullscreenElement) document.exitFullscreen();
        current.current.onPick(event.data.target, selectOnly);
      }
      if (type === MESSAGE.move && event.data.version === sent.current.version && current.current.content === sent.current.content) {
        current.current.onMove(event.data.move);
      }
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
    const timer = setTimeout(() => {
      const version = sent.current.version + 1;
      sent.current = { version, content };
      post({ type: MESSAGE.render, version, content, published, images: imageUrls });
    }, PREVIEW_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [ready, content, published, imageUrls]);

  const { width } = VIEWPORTS[viewport];
  // Oculta (pestaña de edición en el celular), la columna mide 0: no se reduce.
  const scale = size.width > 0 ? Math.min(1, size.width / width) : 1;
  const style = { width: `${width}px`, height: `${size.height / scale}px`, transform: `scale(${scale})` };
  useEffect(() => {
    if (ready && size.width) post({ type: MESSAGE.focus, selection, scale });
  }, [ready, selection, viewport, size.width]);

  return (
    <div class="preview" ref={preview} onFullscreenChange={() => setExpanded(Boolean(document.fullscreenElement))}>
      <div class="preview-toolbar">
        <strong>Vista previa</strong>
        <div class="devices">
        {Object.entries(VIEWPORTS).map(([key, option]) => (
          <button
            key={key}
            class={`button button-ghost${viewport === key ? ' is-active' : ''}`}
            type="button"
            aria-pressed={String(viewport === key)}
            aria-label={option.label}
            title={option.label}
            onClick={() => setViewport(key)}
          >
            <Icon name={key} /><span>{option.label}</span>
          </button>
        ))}
        </div>
        {document.fullscreenEnabled &&
          <button class="icon-button" type="button" aria-label={expanded ? 'Reducir vista previa' : 'Ampliar vista previa'}
            title={expanded ? 'Reducir vista previa' : 'Ampliar vista previa'}
            onClick={() => expanded ? document.exitFullscreen() : preview.current.requestFullscreen()}>
            <Icon name={expanded ? 'close' : 'expand'} />
          </button>}
      </div>
      <div class="preview-box" ref={box}>
        {/* load llega después de que preview.js corrió: cubre el caso en que aq:ready llegó antes de escuchar. */}
        <iframe ref={frame} class="preview-frame" title="Vista previa de la web" src="/admin/preview.html" style={style} onLoad={() => setReady(true)} />
      </div>
      <p class={`preview-note${invalid ? ' invalid' : ''}`} role="status">
        <Icon name={invalid ? 'institutional' : 'eye'} />
        {invalid ? 'Mostramos la última versión disponible. Revisa los campos marcados.'
          : incomplete ? 'Los campos incompletos se muestran con ejemplos. Selecciónalos para editarlos.'
          : 'Selecciona para editar. Arrastra las cajas para moverlas.'}
      </p>
    </div>
  );
}
