import { useState } from 'preact/hooks';
import { Dialog } from './Dialog.jsx';
import { Icon } from './Icon.jsx';

export function NewSectionDialog({ onAdd, onClose }) {
  const [title, setTitle] = useState('');
  return (
    <Dialog title="Agregar sección" onClose={onClose}>
      <form class="stack" onSubmit={(event) => {
        event.preventDefault();
        if (title.trim()) onAdd(title.trim());
      }}>
        <label class="field">
          <span class="field-label">Nombre de la sección</span>
          <input required maxLength={30} placeholder="Por ejemplo, Próximos eventos"
            value={title} onInput={(event) => setTitle(event.currentTarget.value)} />
        </label>
        <span>Se agregará al final del borrador. Podrás escribir un texto, incluir una foto y cambiar su posición.</span>
        <div class="dialog-actions">
          <button class="button" type="button" onClick={onClose}>Cancelar</button>
          <button class="button button-primary" type="submit" disabled={!title.trim()}>Crear sección</button>
        </div>
      </form>
    </Dialog>
  );
}

export function ReviewDialog({ details, onSelect, onClose, saved }) {
  return (
    <Dialog title="Cambios sin publicar" onClose={onClose}>
      <p>{saved ? 'El borrador está guardado en este navegador.' : 'No pudimos guardar el borrador en este navegador.'} Pulsa «Publicar» para actualizar la web.</p>
      <ul class="review">
        {details.map(({ id, label, detail, selection }) => (
          <li key={id}>
            <button type="button" disabled={!selection} onClick={() => onSelect(selection)}>
              <span><strong>{label}</strong><small>{detail}</small></span>
              {selection && <Icon name="back" />}
            </button>
          </li>
        ))}
      </ul>
      <div class="dialog-actions"><button class="button" type="button" onClick={onClose}>Volver al editor</button></div>
    </Dialog>
  );
}
