/*
  Publicaciones hechas desde el panel, de la más reciente a la más antigua.
  Restaurar carga esa versión en el borrador; la web no cambia hasta publicar.
*/
import { useEffect, useState } from 'preact/hooks';
import { formatDate } from '../lib/format.js';
import { Dialog } from './Dialog.jsx';

export function HistoryDialog({ api, call, hasChanges, onRestore, onClose }) {
  const [publishes, setPublishes] = useState(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    call(() => api.history())
      .then((result) => setPublishes(result.publishes))
      .catch((failure) => setError(failure.message));
  }, []);

  const restore = async (entry) => {
    if (hasChanges && confirming !== entry.commit) {
      setConfirming(entry.commit);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { content } = await call(() => api.historyContent(entry.commit));
      onRestore(content, entry);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <Dialog title="Historial de publicaciones" onClose={onClose} wide>
      {error && <p class="alert alert-error" role="alert">{error}</p>}
      {!publishes && !error && <p>Cargando…</p>}
      {publishes?.length === 0 && <p>Todavía no hay publicaciones hechas desde el panel.</p>}
      {publishes?.length > 0 && (
        <>
          <p>Restaurar carga esa versión en tu borrador. La web no cambia hasta que publiques.</p>
          <ul class="history">
            {publishes.map((entry) => (
              <li class="history-item" key={entry.commit}>
                <div>
                  <strong>{formatDate(entry.date)}</strong> · {entry.name}
                  <p class="history-summary">{entry.summary.length ? entry.summary.join(', ') : 'Sin cambios en el contenido'}</p>
                  {confirming === entry.commit && <p class="field-warning">Tus cambios sin publicar se reemplazarán por esta versión.</p>}
                </div>
                <button class="button" type="button" disabled={busy} onClick={() => restore(entry)}>
                  {confirming === entry.commit ? 'Sí, restaurar' : 'Restaurar'}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  );
}
