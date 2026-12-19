import { useEffect, useRef } from 'preact/hooks';

/** Ventana modal con <dialog>. Esc o el botón Cerrar llaman a onClose; sin onClose no se puede cerrar. */
export function Dialog({ title, onClose, wide = false, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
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
    >
      <header class="dialog-header">
        <h2>{title}</h2>
        {onClose && <button class="button button-ghost" type="button" aria-label="Cerrar" onClick={onClose}>✕</button>}
      </header>
      <div class="dialog-body">{children}</div>
    </dialog>
  );
}
