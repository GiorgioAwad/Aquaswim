import { useEffect, useRef } from 'preact/hooks';
import { Icon } from './Icon.jsx';

/** Ventana modal con <dialog>. Esc o el botón Cerrar llaman a onClose; sin onClose no se puede cerrar. */
export function Dialog({ title, onClose, wide = false, children }) {
  const ref = useRef(null);
  const unmounting = useRef(false);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => {
      unmounting.current = true;
      dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      class={`dialog${wide ? ' dialog-wide' : ''}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      // Chrome cierra el <dialog> en un segundo Esc aunque se cancele el primero: se reabre o se cierra como si fuera Cerrar.
      onClose={() => {
        if (unmounting.current) return;
        if (onClose) onClose();
        else ref.current.showModal();
      }}
    >
      <header class="dialog-header">
        <h2>{title}</h2>
        {onClose && <button class="button button-ghost" type="button" aria-label="Cerrar" onClick={onClose}><Icon name="close" /></button>}
      </header>
      <div class="dialog-body">{children}</div>
    </dialog>
  );
}
