/*
  Progreso de una publicación. Mientras la web se actualiza, se puede cerrar
  con «Seguir editando»: el editor avisa con una nota cuando termina.
*/
import { Dialog } from './Dialog.jsx';

const WORKING = {
  uploading: 'Subiendo las imágenes…',
  publishing: 'Guardando los cambios…',
  deploying: 'Actualizando la web. Suele tardar uno o dos minutos.'
};

export function PublishDialog({ publishing, onHide, onClose, onHistory }) {
  const { step, message } = publishing;

  if (WORKING[step]) {
    return (
      <Dialog title="Publicando">
        <p class="publish-progress" role="status"><span class="spinner" aria-hidden="true" />{WORKING[step]}</p>
        {step === 'deploying' && (
          <>
            <p>Puedes seguir editando mientras tanto: te avisaremos cuando la web esté al día.</p>
            <div class="dialog-actions">
              <button class="button" type="button" onClick={onHide}>Seguir editando</button>
            </div>
          </>
        )}
      </Dialog>
    );
  }

  if (step === 'ready') {
    return (
      <Dialog title="Publicado" onClose={onClose}>
        <p class="alert alert-success">Los cambios ya están en la web.</p>
        <div class="dialog-actions">
          <a class="button" href="/" target="_blank" rel="noopener">Ver la web</a>
          <button class="button button-primary" type="button" onClick={onClose}>Listo</button>
        </div>
      </Dialog>
    );
  }

  if (step === 'failed' || step === 'timeout') {
    const failed = step === 'failed';
    return (
      <Dialog title={failed ? 'La web no se actualizó' : 'La web sigue actualizándose'} onClose={onClose}>
        <p class={`alert ${failed ? 'alert-error' : 'alert-info'}`}>
          {failed
            ? 'Los cambios se guardaron, pero la web no se pudo actualizar. Sigue en línea la versión anterior.'
            : 'Está tardando más de lo normal. Revisa el historial en unos minutos.'}
        </p>
        <div class="dialog-actions">
          <button class="button" type="button" onClick={onHistory}>Ver historial</button>
          <button class="button button-primary" type="button" onClick={onClose}>Cerrar</button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title="No se pudo publicar" onClose={onClose}>
      <p class="alert alert-error" role="alert">{message}</p>
      <p>Tu borrador sigue guardado en este navegador.</p>
      <div class="dialog-actions">
        <button class="button button-primary" type="button" onClick={onClose}>Cerrar</button>
      </div>
    </Dialog>
  );
}
