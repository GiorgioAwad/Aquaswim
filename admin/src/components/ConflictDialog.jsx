import { useState } from 'preact/hooks';
import { Dialog } from './Dialog.jsx';

/** Otra persona publicó desde que se cargó este borrador: no se pisa su trabajo. */
export function ConflictDialog({ onDownload, onReload, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reload = async () => {
    setBusy(true);
    setError('');
    try {
      await onReload();
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <Dialog title="Alguien publicó cambios" onClose={onClose}>
      <p>Alguien publicó cambios mientras editabas. Para no borrar su trabajo, tu borrador no se publicó.</p>
      <p>Descarga tu borrador como archivo para no perderlo. Luego carga la versión nueva y repite tus cambios.</p>
      {error && <p class="alert alert-error" role="alert">{error}</p>}
      <div class="dialog-actions dialog-actions-column">
        <button class="button" type="button" onClick={onDownload}>Descargar mi borrador</button>
        <button class="button button-danger" type="button" disabled={busy} onClick={reload}>
          Descartar mi borrador y cargar la versión nueva
        </button>
      </div>
    </Dialog>
  );
}
